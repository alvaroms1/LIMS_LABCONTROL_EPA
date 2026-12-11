import { createClient } from "@/utils/supabase/client";
import { validateAnalysisCode } from "../../../utils/limsCodes";
import type { AnalysisRecord, AuditEvent, FilterAnalysisSlot } from "../types";
import type { ColonyStorageAdapter } from "./indexedDbStore";
import { getNormalizedFilterSlots } from "../utils/filterSlots";

const BUCKET_NAME = "microbiology-plates";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(val?: string | null): val is string {
  return typeof val === "string" && UUID_REGEX.test(val.trim());
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } {
  const [header, base64Data] = dataUrl.split(",");
  const mimeMatch = header?.match(/^data:([^;]+);base64$/i);
  const mime = mimeMatch?.[1] || "image/jpeg";
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const binary = atob(base64Data || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mime }), ext, mime };
}

function extractBucketPathFromUrl(url: string): string | null {
  if (!url) return null;
  if (!url.startsWith("http") && !url.startsWith("data:") && !url.startsWith("blob:")) {
    return url;
  }
  const marker = `/microbiology-plates/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const after = url.slice(idx + marker.length);
  const clean = after.split("?")[0];
  return clean ? decodeURIComponent(clean) : null;
}

class SupabaseColonyStore implements ColonyStorageAdapter {
  private pathCache = new Map<string, string>();

  private cacheKey(
    analysisId: string,
    slotIndex: number,
    kind: "original" | "enhanced" | "thumb"
  ): string {
    return `${analysisId}:${slotIndex}:${kind}`;
  }

  private async uploadOrResolvePath(
    userId: string,
    analysisId: string,
    slotIndex: number,
    kind: "original" | "enhanced" | "thumb",
    value?: string | null
  ): Promise<string | null> {
    if (!value) return null;

    const key = this.cacheKey(analysisId, slotIndex, kind);
    if (value.startsWith("data:")) {
      const supabase = createClient();
      const { blob, ext, mime } = dataUrlToBlob(value);
      const storagePath = `${userId}/${analysisId}/slot-${slotIndex}-${kind}.${ext}`;
      const { error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, blob, { upsert: true, contentType: mime });

      if (error) {
        throw new Error(`Error al subir fotografía (${kind}): ${error.message}`);
      }
      this.pathCache.set(key, storagePath);
      return storagePath;
    }

    const cached = this.pathCache.get(key);
    if (cached) return cached;

    const extracted = extractBucketPathFromUrl(value);
    if (extracted) {
      this.pathCache.set(key, extracted);
      return extracted;
    }

    return null;
  }

  private async resolveSignedUrlMap(paths: Array<string | null | undefined>): Promise<Map<string, string>> {
    const unique = Array.from(
      new Set(paths.filter((p): p is string => typeof p === "string" && p.length > 0))
    );
    const result = new Map<string, string>();
    if (unique.length === 0) return result;

    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrls(unique, 3600);

    if (error || !data) {
      console.error("Error generating signed URLs:", error);
      return result;
    }

    data.forEach((item, i) => {
      const path = item.path || unique[i];
      if (path && item.signedUrl) {
        result.set(path, item.signedUrl);
      }
    });
    return result;
  }

  private mapRowsToRecords(
    analysesRows: any[],
    slotsRows: any[],
    auditRows: any[],
    signedUrls: Map<string, string>
  ): AnalysisRecord[] {
    const slotsByAnalysis = new Map<string, FilterAnalysisSlot[]>();
    for (const s of slotsRows) {
      const origUrl = s.original_image_path
        ? signedUrls.get(s.original_image_path) || ""
        : "";
      const enhUrl = s.enhanced_image_path
        ? signedUrls.get(s.enhanced_image_path) || ""
        : "";
      const thumbUrl = s.thumbnail_path ? signedUrls.get(s.thumbnail_path) || "" : "";

      if (s.original_image_path) {
        this.pathCache.set(
          this.cacheKey(s.analysis_id, s.slot_index, "original"),
          s.original_image_path
        );
      }
      if (s.enhanced_image_path) {
        this.pathCache.set(
          this.cacheKey(s.analysis_id, s.slot_index, "enhanced"),
          s.enhanced_image_path
        );
      }
      if (s.thumbnail_path) {
        this.pathCache.set(
          this.cacheKey(s.analysis_id, s.slot_index, "thumb"),
          s.thumbnail_path
        );
      }

      const slot: FilterAnalysisSlot = {
        index: s.slot_index,
        dilutionIndex: s.dilution_index,
        factor: Number(s.factor),
        volumeMl: Number(s.volume_ml),
        originalImageDataUrl: origUrl,
        enhancedImageDataUrl: enhUrl,
        thumbnailDataUrl: thumbUrl,
        imageWidth: s.image_width || 0,
        imageHeight: s.image_height || 0,
        roi: s.roi,
        exclusionZones: s.exclusion_zones || [],
        enhancements: s.enhancements,
        detectionParams: s.detection_params,
        markers: s.markers || [],
        autoSnapshot: s.auto_snapshot || null,
        calculation: s.calculation,
        editSaved: Boolean(s.edit_saved),
        humanConfirmed: Boolean(s.human_confirmed),
        humanConfirmedAt: s.human_confirmed_at || null,
      };

      const list = slotsByAnalysis.get(s.analysis_id) || [];
      list.push(slot);
      slotsByAnalysis.set(s.analysis_id, list);
    }

    const auditsByAnalysis = new Map<string, AuditEvent[]>();
    for (const a of auditRows) {
      const evt: AuditEvent = {
        id: a.client_event_id || a.id,
        timestampIso: a.timestamp_iso,
        actor: a.actor_name,
        action: a.action,
        details: a.details,
        previousValue: a.previous_value ?? undefined,
        newValue: a.new_value ?? undefined,
        reason: a.reason ?? undefined,
      };
      const list = auditsByAnalysis.get(a.analysis_id) || [];
      list.push(evt);
      auditsByAnalysis.set(a.analysis_id, list);
    }

    return analysesRows.map((row) => {
      const origUrl = row.original_image_path
        ? signedUrls.get(row.original_image_path) || ""
        : "";
      const enhUrl = row.enhanced_image_path
        ? signedUrls.get(row.enhanced_image_path) || ""
        : "";
      const thumbUrl = row.thumbnail_path
        ? signedUrls.get(row.thumbnail_path) || ""
        : "";

      if (row.original_image_path) {
        this.pathCache.set(this.cacheKey(row.id, 0, "original"), row.original_image_path);
      }
      if (row.enhanced_image_path) {
        this.pathCache.set(this.cacheKey(row.id, 0, "enhanced"), row.enhanced_image_path);
      }
      if (row.thumbnail_path) {
        this.pathCache.set(this.cacheKey(row.id, 0, "thumb"), row.thumbnail_path);
      }

      const slots = (slotsByAnalysis.get(row.id) || []).sort(
        (a, b) => a.index - b.index
      );
      const audits = auditsByAnalysis.get(row.id) || [];

      return {
        id: row.id,
        analysisCreated: Boolean(row.analysis_created),
        methodId: row.method_id,
        status: row.status,
        originalImageDataUrl: origUrl,
        enhancedImageDataUrl: enhUrl,
        thumbnailDataUrl: thumbUrl,
        imageWidth: row.image_width || 0,
        imageHeight: row.image_height || 0,
        roi: row.roi,
        exclusionZones: row.exclusion_zones || [],
        enhancements: row.enhancements,
        detectionParams: row.detection_params,
        markers: row.markers || [],
        autoSnapshot: row.auto_snapshot || null,
        metadata: row.metadata,
        calculation: row.calculation,
        filterSlots: slots.length > 0 ? slots : undefined,
        activeFilterIndex: row.active_filter_index ?? 0,
        auditTrail: audits,
        integrityHash: row.integrity_hash || "pendiente",
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        approvedAt: row.approved_at || null,
      };
    });
  }

  async list(): Promise<AnalysisRecord[]> {
    const supabase = createClient();
    const { data: analyses, error } = await supabase
      .from("microbiology_analyses")
      .select("*")
      .is("deleted_at", null)
      .order("updated_at", { ascending: false });

    if (error || !analyses || analyses.length === 0) {
      if (error) console.error("Error listing microbiology_analyses:", error);
      return [];
    }

    const analysisIds = analyses.map((a) => a.id);
    const [{ data: slots }, { data: audits }] = await Promise.all([
      supabase
        .from("microbiology_filter_slots")
        .select("*")
        .in("analysis_id", analysisIds)
        .order("slot_index", { ascending: true }),
      supabase
        .from("microbiology_audit_trail")
        .select("*")
        .in("analysis_id", analysisIds)
        .order("timestamp_iso", { ascending: true }),
    ]);

    const allPaths: Array<string | null> = [];
    for (const a of analyses) {
      allPaths.push(a.original_image_path, a.enhanced_image_path, a.thumbnail_path);
    }
    for (const s of slots || []) {
      allPaths.push(s.original_image_path, s.enhanced_image_path, s.thumbnail_path);
    }

    const signedUrlMap = await this.resolveSignedUrlMap(allPaths);
    return this.mapRowsToRecords(analyses, slots || [], audits || [], signedUrlMap);
  }

  async get(id: string): Promise<AnalysisRecord | null> {
    if (!isUuid(id)) return null;
    const supabase = createClient();
    const { data: row, error } = await supabase
      .from("microbiology_analyses")
      .select("*")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();

    if (error || !row) return null;

    const [{ data: slots }, { data: audits }] = await Promise.all([
      supabase
        .from("microbiology_filter_slots")
        .select("*")
        .eq("analysis_id", id)
        .order("slot_index", { ascending: true }),
      supabase
        .from("microbiology_audit_trail")
        .select("*")
        .eq("analysis_id", id)
        .order("timestamp_iso", { ascending: true }),
    ]);

    const allPaths: Array<string | null> = [
      row.original_image_path,
      row.enhanced_image_path,
      row.thumbnail_path,
    ];
    for (const s of slots || []) {
      allPaths.push(s.original_image_path, s.enhanced_image_path, s.thumbnail_path);
    }
    const signedUrlMap = await this.resolveSignedUrlMap(allPaths);
    return this.mapRowsToRecords([row], slots || [], audits || [], signedUrlMap)[0] || null;
  }

  async save(record: AnalysisRecord): Promise<void> {
    const supabase = createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      throw new Error("Debe iniciar sesión para guardar análisis en Supabase.");
    }

    if (!validateAnalysisCode(record.metadata.analysisCode, "MIC")) {
      throw new Error(
        "Debe presionar «Crear Análisis» para asignar un código válido A-MIC-DDMMYY-XXX antes de guardar."
      );
    }

    const analysisId = isUuid(record.id) ? record.id : crypto.randomUUID();
    const normalizedSlots = getNormalizedFilterSlots(record);

    // 1. Subir / resolver imágenes de cada slot al bucket privado microbiology-plates
    const slotPayloads: any[] = [];
    for (const slot of normalizedSlots) {
      const [origPath, enhPath, thumbPath] = await Promise.all([
        this.uploadOrResolvePath(
          user.id,
          analysisId,
          slot.index,
          "original",
          slot.originalImageDataUrl
        ),
        this.uploadOrResolvePath(
          user.id,
          analysisId,
          slot.index,
          "enhanced",
          slot.enhancedImageDataUrl
        ),
        this.uploadOrResolvePath(
          user.id,
          analysisId,
          slot.index,
          "thumb",
          slot.thumbnailDataUrl
        ),
      ]);

      slotPayloads.push({
        analysis_id: analysisId,
        slot_index: slot.index,
        dilution_index: slot.dilutionIndex,
        factor: slot.factor,
        volume_ml: slot.volumeMl,
        original_image_path: origPath,
        enhanced_image_path: enhPath,
        thumbnail_path: thumbPath,
        image_width: slot.imageWidth || 0,
        image_height: slot.imageHeight || 0,
        roi: slot.roi,
        exclusion_zones: slot.exclusionZones,
        enhancements: slot.enhancements,
        detection_params: slot.detectionParams,
        markers: slot.markers,
        auto_snapshot: slot.autoSnapshot,
        calculation: slot.calculation,
        edit_saved: slot.editSaved,
        human_confirmed: slot.humanConfirmed,
        human_confirmed_at: slot.humanConfirmedAt,
      });
    }

    const activeIdx = Math.max(
      0,
      Math.min(Math.max(0, slotPayloads.length - 1), record.activeFilterIndex ?? 0)
    );
    const activePaths = slotPayloads[activeIdx];
    const mainOrigPath =
      activePaths?.original_image_path ??
      (await this.uploadOrResolvePath(
        user.id,
        analysisId,
        0,
        "original",
        record.originalImageDataUrl
      ));
    const mainEnhPath =
      activePaths?.enhanced_image_path ??
      (await this.uploadOrResolvePath(
        user.id,
        analysisId,
        0,
        "enhanced",
        record.enhancedImageDataUrl
      ));
    const mainThumbPath =
      activePaths?.thumbnail_path ??
      (await this.uploadOrResolvePath(
        user.id,
        analysisId,
        0,
        "thumb",
        record.thumbnailDataUrl
      ));

    // 2. Upsert del registro principal en microbiology_analyses
    const analysisRow = {
      id: analysisId,
      analysis_code: record.metadata.analysisCode.trim().toUpperCase(),
      method_id: record.methodId,
      status: record.status,
      analysis_created: Boolean(record.analysisCreated),
      estacion_id: isUuid(record.metadata.stationId) ? record.metadata.stationId : null,
      muestra_id: isUuid(record.metadata.testItemId) ? record.metadata.testItemId : null,
      sample_code: record.metadata.sampleCode || "",
      monitoring_id: record.metadata.monitoringId || "",
      station_unique_code: record.metadata.monitoringUniqueCode || "",
      station_name: record.metadata.stationName || "",
      active_filter_index: record.activeFilterIndex ?? 0,
      metadata: record.metadata,
      calculation: record.calculation,
      roi: record.roi,
      exclusion_zones: record.exclusionZones,
      enhancements: record.enhancements,
      detection_params: record.detectionParams,
      markers: record.markers,
      auto_snapshot: record.autoSnapshot,
      image_width: record.imageWidth || 0,
      image_height: record.imageHeight || 0,
      original_image_path: mainOrigPath,
      enhanced_image_path: mainEnhPath,
      thumbnail_path: mainThumbPath,
      primary_result_ufc: record.calculation?.primaryResultValue ?? null,
      secondary_result_ufc: record.calculation?.secondaryResultValue ?? null,
      validity_status: record.calculation?.validityStatus ?? null,
      integrity_hash: record.integrityHash || "pendiente",
      approved_at: record.approvedAt,
    };

    const { error: upsertErr } = await supabase
      .from("microbiology_analyses")
      .upsert(analysisRow, { onConflict: "id" });

    if (upsertErr) {
      throw new Error(`Error al guardar análisis: ${upsertErr.message}`);
    }

    // 3. Upsert de filter slots (si el análisis aún no está bloqueado)
    if (record.status !== "approved" && slotPayloads.length > 0) {
      const { error: slotsErr } = await supabase
        .from("microbiology_filter_slots")
        .upsert(slotPayloads, { onConflict: "analysis_id,slot_index" });
      if (slotsErr) {
        throw new Error(`Error al guardar filtros del análisis: ${slotsErr.message}`);
      }
    }

    // 4. Append-only insert en bitácora inmutable ISO/IEC 17025 (NUNCA upsert/update)
    if (record.auditTrail.length > 0) {
      const { data: existingEvents } = await supabase
        .from("microbiology_audit_trail")
        .select("client_event_id")
        .eq("analysis_id", analysisId);

      const knownIds = new Set(
        (existingEvents || [])
          .map((e: any) => e.client_event_id)
          .filter((id: unknown): id is string => typeof id === "string")
      );

      const newEvents = record.auditTrail
        .filter((evt) => !knownIds.has(evt.id))
        .map((evt) => ({
          client_event_id: evt.id,
          analysis_id: analysisId,
          analysis_code: record.metadata.analysisCode.trim().toUpperCase(),
          timestamp_iso: evt.timestampIso,
          actor_id: user.id,
          actor_name: evt.actor || record.metadata.analystName || "Analista EPA",
          action: evt.action,
          details: evt.details,
          previous_value: evt.previousValue ?? null,
          new_value: evt.newValue ?? null,
          reason: evt.reason ?? null,
        }));

      if (newEvents.length > 0) {
        const { error: auditErr } = await supabase
          .from("microbiology_audit_trail")
          .insert(newEvents);
        if (auditErr) {
          console.error("Error inserting audit trail events:", auditErr);
        }
      }
    }
  }

  async remove(id: string): Promise<void> {
    if (!isUuid(id)) return;
    const supabase = createClient();
    const { data: row } = await supabase
      .from("microbiology_analyses")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();

    if (!row) return;
    if (row.status !== "draft") {
      throw new Error(
        "Solo los borradores pueden retirarse; los registros en revisión o aprobados son inmutables bajo ISO/IEC 17025."
      );
    }

    const { error } = await supabase
      .from("microbiology_analyses")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "draft");

    if (error) {
      throw new Error(`No se pudo eliminar el borrador: ${error.message}`);
    }
  }

  async clearAll(): Promise<void> {
    // ISO/IEC 17025: Los registros analíticos persistidos en Supabase no admiten borrado masivo.
    return;
  }
}

export const supabaseColonyStorage: ColonyStorageAdapter = new SupabaseColonyStore();
