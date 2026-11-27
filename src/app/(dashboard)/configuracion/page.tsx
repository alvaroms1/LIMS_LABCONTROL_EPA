import { createClient } from '@/utils/supabase/server'
import { getBrandingConfig } from '@/utils/brandingServer'
import ConfiguracionClient from './ConfiguracionClient'

export default async function ConfiguracionPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user?.id)
    .single()

  const isAdmin = (profile?.rol || '').toLowerCase() === 'admin'
  let logs: any[] = []
  const branding = await getBrandingConfig()

  if (isAdmin) {
    const { data: auditData } = await supabase
      .from('auditoria_eliminaciones')
      .select('*')
      .order('fecha_eliminacion', { ascending: false })
      .limit(100)

    const { data: usersData } = await supabase.from('usuarios').select('id, nombre, nombre_completo, rol')
    const userMap = new Map(
      (usersData || []).map((u: any) => [
        u.id,
        { nombre: u.nombre_completo || u.nombre || 'Desconocido', rol: u.rol || 'N/A' },
      ])
    )

    logs = (auditData || []).map((log: any) => ({
      ...log,
      usuario_info: userMap.get(log.eliminado_por) || { nombre: 'Desconocido', rol: 'N/A' },
    }))
  }

  const initialTab = params?.tab === 'auditoria' ? 'auditoria' : 'marca-blanca'

  return (
    <div className="flex flex-col gap-unit-md h-full pb-unit-2xl">
      <header className="flex justify-between items-end gap-unit-md mb-unit-sm">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface">Configuración del Sistema</h1>
          <p className="text-body-md text-on-surface-variant">
            Marca Blanca, Identidad Visual y Auditoría ISO 17025 (Exclusivo Administrador)
          </p>
        </div>
      </header>

      {isAdmin ? (
        <ConfiguracionClient
          initialBranding={branding}
          initialLogs={logs}
          initialTab={initialTab}
        />
      ) : (
        <div className="flex flex-col items-center justify-center bg-surface-container-low rounded-2xl border border-outline-variant p-unit-2xl min-h-[50vh]">
          <span className="material-symbols-outlined text-[64px] text-outline-variant mb-4">
            admin_panel_settings
          </span>
          <h3 className="font-bold text-headline-sm text-on-surface text-center">Acceso Restringido</h3>
          <p className="text-body-md text-on-surface-variant text-center max-w-md mt-2">
            Esta sección contiene la configuración de Marca Blanca, identidad corporativa y la bitácora de auditoría crítica. Solo el Administrador tiene acceso.
          </p>
        </div>
      )}
    </div>
  )
}
