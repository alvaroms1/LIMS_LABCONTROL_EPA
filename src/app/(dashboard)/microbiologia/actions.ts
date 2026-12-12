'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { registrarDecisionDirector } from '@/utils/auditLogger'
import {
  getAnalysisDateSegment,
  detectLotCategory,
} from '@/utils/limsCodes'
import { estimateMicrobiologySupplies } from '@/modules/colony-counter/data/labInventoryCatalog'
import {
  mapEquipmentFromSupabase,
  mapInventoryFromSupabase,
  mapStationsFromSupabase,
  mapTestItemsFromSupabase,
  type MicrobiologyCatalogBundle,
  type SupabaseEquipoRow,
  type SupabaseInventarioRow,
  type SupabaseMuestraRow,
  type SupabaseStationRow,
} from '@/modules/colony-counter/data/supabaseCatalogs'
import type { MicrobiologyMethodId, SampleMetadata } from '@/modules/colony-counter/types'

function extractConsumedAnalysisIds(kardexRows: Array<{ proposito: string | null }>): string[] {
  const ids = new Set<string>()
  for (const row of kardexRows) {
    const prop = row.proposito || ''
    const match = prop.match(/\[MIC:([^\]]+)\]/)
    if (match?.[1]) {
      ids.add(match[1])
    }
  }
  return Array.from(ids)
}

export async function getMicrobiologyBootstrapData(): Promise<MicrobiologyCatalogBundle> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [
    profileRes,
    reviewersRes,
    stationsRes,
    muestrasRes,
    equiposRes,
    inventarioRes,
    kardexRes,
    todayAnalysesRes,
  ] = await Promise.all([
    user
      ? supabase
          .from('usuarios')
          .select('id, nombre_completo, rol, email')
          .eq('id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('usuarios')
      .select('id, nombre_completo, rol')
      .in('rol', ['admin', 'director', 'coordinador', 'Admin', 'Director', 'Coordinador'])
      .order('nombre_completo', { ascending: true }),
    supabase
      .from('estaciones_monitoreo')
      .select('id, nombre, codigo_estacion, tipo_matriz, categoria_estacion, zona')
      .order('codigo_estacion', { ascending: true }),
    supabase
      .from('muestras')
      .select('id, codigo_interno, id_monitoreo, estacion_id, fecha_recoleccion, hora_monitoreo, nombre_muestra, metricas')
      .order('created_at', { ascending: false }),
    supabase
      .from('equipos')
      .select('id, codigo_interno, codigo_calibracion, nombre, tipo, marca, modelo, estado_calibracion, proxima_calibracion')
      .order('nombre', { ascending: true }),
    supabase
      .from('inventario')
      .select('id, codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento, estado, en_uso, categoria_micro, parametros_calidad, ensayo_destinado, notas')
      .order('codigo_interno', { ascending: true }),
    supabase
      .from('inventario_kardex')
      .select('proposito')
      .ilike('proposito', '%[MIC:%'),
    supabase
      .from('microbiology_analyses')
      .select('analysis_code')
      .ilike('analysis_code', `A-MIC-${getAnalysisDateSegment(new Date())}-%`)
      .is('deleted_at', null),
  ])

  const reviewers = (reviewersRes.data || []).map((r: any) => ({
    id: r.id,
    fullName: r.nombre_completo || 'Director Técnico',
    role: (r.rol || 'director').toLowerCase(),
  }))

  const stations = mapStationsFromSupabase((stationsRes.data || []) as SupabaseStationRow[])
  const testItems = mapTestItemsFromSupabase(
    (muestrasRes.data || []) as SupabaseMuestraRow[],
    stations
  )
  const equipment = mapEquipmentFromSupabase((equiposRes.data || []) as SupabaseEquipoRow[])
  const consumedIds = extractConsumedAnalysisIds((kardexRes.data || []) as Array<{ proposito: string | null }>)
  const inventory = mapInventoryFromSupabase(
    (inventarioRes.data || []) as SupabaseInventarioRow[],
    consumedIds
  )

  const todayAnalysisCodes = (todayAnalysesRes.data || [])
    .map((a: any) => a.analysis_code)
    .filter((c: unknown): c is string => typeof c === 'string')

  const profileData = profileRes.data as any
  return {
    user: {
      id: user?.id || '',
      email: profileData?.email || user?.email || '',
      fullName:
        profileData?.nombre_completo ||
        user?.user_metadata?.nombre_completo ||
        user?.email ||
        'Analista Control-Lab',
      role: (profileData?.rol || 'analista').toLowerCase(),
      reviewers,
    },
    stations,
    testItems,
    thermometers: equipment.thermometers,
    incubators: equipment.incubators,
    vacuumPumps: equipment.vacuumPumps,
    inventory,
    todayAnalysisCodes,
  }
}

export async function consumeMicrobiologyInventoryAction(params: {
  analysisId: string
  analysisCode: string
  methodId: MicrobiologyMethodId
  metadata: SampleMetadata
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: 'Sesión no autenticada en Supabase.' }
  }

  const markerTag = `[MIC:${params.analysisId}]`

  // Idempotencia: verificar en Kardex y en microbiology_analyses
  const [{ data: existingKardex }, { data: existingAnalysis }] = await Promise.all([
    supabase
      .from('inventario_kardex')
      .select('id')
      .ilike('proposito', `%${markerTag}%`)
      .limit(1),
    supabase
      .from('microbiology_analyses')
      .select('id, inventory_consumed')
      .eq('id', params.analysisId)
      .maybeSingle(),
  ])

  const alreadyConsumed =
    (existingKardex && existingKardex.length > 0) ||
    existingAnalysis?.inventory_consumed === true

  if (!alreadyConsumed) {
    const supplies = estimateMicrobiologySupplies(params.methodId, params.metadata.dilutions)
    const targetLots: Array<{ code: string; qty: number; desc: string }> = [
      { code: params.metadata.mediaLot, qty: supplies.mediaAmpoules, desc: 'Medio de cultivo' },
      { code: params.metadata.filterLotId, qty: supplies.membraneFilters47mm, desc: 'Filtros membrana 0.45 µm' },
      { code: params.metadata.absorbentPadLotId, qty: supplies.absorbentPads, desc: 'Pads absorbentes' },
      { code: params.metadata.peptoneWaterLotId, qty: Math.max(1, supplies.dilutionTubes10ml), desc: 'Agua peptonada 0.1%' },
      { code: params.metadata.whirlpakLotId, qty: 1, desc: 'Bolsa Whirl-Pak' },
    ]

    const now = new Date()
    const fecha = now.toISOString().split('T')[0]
    const hora = now.toTimeString().split(' ')[0]

    for (const target of targetLots) {
      const code = (target.code || '').trim().toUpperCase()
      if (!code) continue
      // Proceso de esterilización (EST) NO genera Kardex ni se descuenta
      if (detectLotCategory(code) === 'EST') continue

      const { data: invRow } = await supabase
        .from('inventario')
        .select('id, codigo_interno, tipo, cantidad_stock, lote')
        .or(`codigo_interno.eq.${code},lote.eq.${code}`)
        .limit(1)
        .maybeSingle()

      if (!invRow || invRow.tipo === 'esterilizacion') continue

      const currentStock = Number(invRow.cantidad_stock ?? 0)
      const nextStock = Math.max(0, currentStock - target.qty)

      const updatePayload: Record<string, any> = {
        cantidad_stock: nextStock,
      }
      if (nextStock <= 0) {
        updatePayload.estado = 'agotado'
        updatePayload.en_uso = false
      }

      const { error: updErr } = await supabase
        .from('inventario')
        .update(updatePayload)
        .eq('id', invRow.id)

      if (!updErr) {
        await supabase.from('inventario_kardex').insert({
          inventario_id: invRow.id,
          tipo_movimiento: 'salida',
          cantidad: target.qty,
          fecha,
          hora,
          proposito: `${target.desc} — Análisis ${params.analysisCode} ${markerTag}`,
          solicitante_id: user.id,
          aprobado_por_id: user.id,
          estado: 'aprobada',
          notas: `Descuento automático Control Microbiológico (${params.methodId})`,
        })
      }
    }

    if (existingAnalysis?.id) {
      await supabase
        .from('microbiology_analyses')
        .update({ inventory_consumed: true })
        .eq('id', existingAnalysis.id)
    }
  }

  // Retornar estado fresco de inventario desde Supabase
  const [{ data: invRows }, { data: kardexRows }] = await Promise.all([
    supabase
      .from('inventario')
      .select('id, codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento, estado, en_uso, categoria_micro, parametros_calidad, ensayo_destinado, notas')
      .order('codigo_interno', { ascending: true }),
    supabase
      .from('inventario_kardex')
      .select('proposito')
      .ilike('proposito', '%[MIC:%'),
  ])

  const consumedIds = extractConsumedAnalysisIds((kardexRows || []) as Array<{ proposito: string | null }>)
  const refreshedInventory = mapInventoryFromSupabase(
    (invRows || []) as SupabaseInventarioRow[],
    consumedIds
  )

  revalidatePath('/inventario')
  revalidatePath('/microbiologia')

  return {
    success: true,
    alreadyConsumed,
    inventory: refreshedInventory,
  }
}

export async function approveMicrobiologyAnalysisAction(analysisId: string, reason?: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'No autenticado.' }
  }

  const { data: profile } = await supabase
    .from('usuarios')
    .select('nombre_completo, rol')
    .eq('id', user.id)
    .single()

  const role = (profile?.rol || '').toLowerCase()
  if (!['admin', 'director'].includes(role)) {
    return {
      success: false,
      error: 'Solo los roles Admin y Director pueden aprobar y bloquear un análisis microbiológico.',
    }
  }

  const { data: analysis, error: fetchErr } = await supabase
    .from('microbiology_analyses')
    .select('id, analysis_code, sample_code, monitoring_id, primary_result_ufc, secondary_result_ufc, method_id, status')
    .eq('id', analysisId)
    .is('deleted_at', null)
    .single()

  if (fetchErr || !analysis) {
    return { success: false, error: 'Análisis microbiológico no encontrado.' }
  }

  const nowIso = new Date().toISOString()
  const { error: updErr } = await supabase
    .from('microbiology_analyses')
    .update({
      status: 'approved',
      approved_at: nowIso,
      approved_by: user.id,
    })
    .eq('id', analysisId)

  if (updErr) {
    return { success: false, error: updErr.message }
  }

  const actorName = profile?.nombre_completo || user.email || 'Director Técnico'

  await supabase.from('microbiology_audit_trail').insert({
    client_event_id: `approve-${analysisId}-${Date.now()}`,
    analysis_id: analysisId,
    analysis_code: analysis.analysis_code,
    timestamp_iso: nowIso,
    actor_id: user.id,
    actor_name: actorName,
    action: 'APPROVED_LOCKED',
    details: reason?.trim()
      ? `Análisis aprobado y sellado ISO/IEC 17025. Nota: ${reason.trim()}`
      : 'Análisis microbiológico aprobado y bloqueado definitivamente bajo ISO/IEC 17025.',
    previous_value: analysis.status,
    new_value: 'approved',
    reason: reason?.trim() || null,
  })

  if (role === 'admin' || role === 'director') {
    await registrarDecisionDirector({
      id_monitoreo: analysis.monitoring_id || analysis.analysis_code,
      usuario_id: user.id,
      usuario_nombre: actorName,
      usuario_rol: role,
      accion: 'APROBACION_ANALISIS_MICROBIOLOGIA',
      detalles: {
        modulo: 'MICROBIOLOGIA',
        tipo_decision: 'APROBACION',
        entidad_codigo: `${analysis.analysis_code} (${analysis.sample_code || 'Sin ítem'})`,
        entidad_id: analysis.id,
        justificacion:
          reason?.trim() ||
          `Aprobación oficial ${analysis.method_id} — Resultado: ${analysis.primary_result_ufc ?? 0} UFC/100 mL`,
        es_simulacion: false,
        normativa: 'ISO/IEC 17025:2017 Cláusula 7.8 + Standard Methods APHA SM 9222',
      },
    })
  }

  revalidatePath('/microbiologia')
  revalidatePath('/revision')
  revalidatePath('/reportes')
  revalidatePath('/auditoria')
  return { success: true, approvedAt: nowIso }
}

export async function getMicrobiologyForRevisionAction() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  const role = (profile?.rol || '').toLowerCase()
  if (!['admin', 'director'].includes(role)) {
    return []
  }

  const { data, error } = await supabase
    .from('microbiology_analyses')
    .select(
      'id, analysis_code, method_id, status, sample_code, monitoring_id, station_unique_code, station_name, primary_result_ufc, secondary_result_ufc, validity_status, integrity_hash, metadata, calculation, created_at, updated_at'
    )
    .eq('status', 'review')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })

  if (error || !data) {
    console.error('Error fetching microbiology for revision:', error)
    return []
  }
  return data
}

export async function rejectMicrobiologyAnalysisAction(
  analysisId: string,
  reason: string
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'No autenticado.' }
  }

  const { data: profile } = await supabase
    .from('usuarios')
    .select('nombre_completo, rol')
    .eq('id', user.id)
    .single()

  const role = (profile?.rol || '').toLowerCase()
  if (!['admin', 'director'].includes(role)) {
    return {
      success: false,
      error: 'Solo los roles Admin y Director pueden devolver un análisis microbiológico.',
    }
  }

  if (!reason?.trim()) {
    return { success: false, error: 'Debe indicar el motivo de la devolución.' }
  }

  const { data: analysis, error: fetchErr } = await supabase
    .from('microbiology_analyses')
    .select('id, analysis_code, sample_code, monitoring_id, status')
    .eq('id', analysisId)
    .is('deleted_at', null)
    .single()

  if (fetchErr || !analysis) {
    return { success: false, error: 'Análisis microbiológico no encontrado.' }
  }

  const nowIso = new Date().toISOString()
  const { error: updErr } = await supabase
    .from('microbiology_analyses')
    .update({ status: 'draft' })
    .eq('id', analysisId)

  if (updErr) {
    return { success: false, error: updErr.message }
  }

  const actorName = profile?.nombre_completo || user.email || 'Director Técnico'

  await supabase.from('microbiology_audit_trail').insert({
    client_event_id: `reopen-${analysisId}-${Date.now()}`,
    analysis_id: analysisId,
    analysis_code: analysis.analysis_code,
    timestamp_iso: nowIso,
    actor_id: user.id,
    actor_name: actorName,
    action: 'REOPENED',
    details: `Análisis devuelto a borrador desde Revisión de Resultados. Motivo: ${reason.trim()}`,
    previous_value: analysis.status,
    new_value: 'draft',
    reason: reason.trim(),
  })

  await registrarDecisionDirector({
    id_monitoreo: analysis.monitoring_id || analysis.analysis_code,
    usuario_id: user.id,
    usuario_nombre: actorName,
    usuario_rol: role,
    accion: 'DEVOLUCION_ANALISIS_MICROBIOLOGIA',
    detalles: {
      modulo: 'MICROBIOLOGIA',
      tipo_decision: 'RECHAZO',
      entidad_codigo: `${analysis.analysis_code} (${analysis.sample_code || 'Sin ítem'})`,
      entidad_id: analysis.id,
      justificacion: reason.trim(),
      es_simulacion: false,
      normativa: 'ISO/IEC 17025:2017 Cláusula 7.8',
    },
  })

  revalidatePath('/microbiologia')
  revalidatePath('/revision')
  revalidatePath('/auditoria')
  return { success: true }
}

export async function getApprovedMicrobiologyForReportesAction() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  const role = (profile?.rol || '').toLowerCase()
  if (!['admin', 'director'].includes(role)) {
    return []
  }

  const { data, error } = await supabase
    .from('microbiology_analyses')
    .select(
      'id, analysis_code, method_id, status, sample_code, monitoring_id, station_unique_code, station_name, primary_result_ufc, secondary_result_ufc, validity_status, integrity_hash, metadata, calculation, approved_at, created_at'
    )
    .eq('status', 'approved')
    .is('deleted_at', null)
    .order('approved_at', { ascending: false })

  if (error || !data) {
    console.error('Error fetching approved microbiology reports:', error)
    return []
  }
  return data
}
