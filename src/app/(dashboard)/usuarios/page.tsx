import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { authorizeUser, suspendUser, updateRole } from './actions'
import RoleSelector from './RoleSelector'
import DeleteUserButton from './DeleteUserButton'
import ConfirmActionForm from './ConfirmActionForm'

export default async function UsuariosPage() {
  const supabase = await createClient()
  
  // Protect route: Ensure only Admin can see this page
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  
  const { data: profile } = await supabase.from('usuarios').select('rol').eq('id', user.id).single()
  
  if (profile?.rol !== 'admin') {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-4 bg-error-container text-on-error-container p-8 rounded-xl">
          <span className="material-symbols-outlined text-5xl">gpp_bad</span>
          <h1 className="text-headline-sm font-bold">Acceso Denegado</h1>
          <p>No tienes los permisos necesarios para gestionar usuarios.</p>
        </div>
      </div>
    )
  }

  // Fetch all users
  const { data: users, error } = await supabase
    .from('usuarios')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    return <div>Error al cargar usuarios: {error.message}</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-headline-md text-on-surface font-bold">Accesos y Usuarios</h1>
          <p className="text-body-md text-on-surface-variant">
            Administra las cuentas de la plataforma. Autoriza nuevos ingresos o modifica roles.
          </p>
        </div>
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container text-label-sm text-on-surface-variant">
              <tr>
                <th className="px-4 py-3 font-semibold uppercase">Nombre</th>
                <th className="px-4 py-3 font-semibold uppercase">Correo</th>
                <th className="px-4 py-3 font-semibold uppercase">Rol</th>
                <th className="px-4 py-3 font-semibold uppercase">Estado</th>
                <th className="px-4 py-3 font-semibold uppercase text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {users?.map((u) => (
                <tr key={u.id} className="hover:bg-surface-container-highest transition-colors">
                  <td className="px-4 py-4 text-body-md font-medium text-on-surface">{u.nombre_completo || 'Sin nombre'}</td>
                  <td className="px-4 py-4 text-body-md text-on-surface-variant">{u.email}</td>
                  <td className="px-4 py-4">
                    <RoleSelector userId={u.id} currentRole={u.rol} />
                  </td>
                  <td className="px-4 py-4">
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border ${
                      u.estado === 'autorizado' ? 'bg-primary-container text-on-primary-container border-primary' :
                      u.estado === 'pendiente' ? 'bg-tertiary-container text-on-tertiary-container border-tertiary' :
                      'bg-error-container text-on-error-container border-error'
                    }`}>
                      {u.estado}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right flex justify-end items-center gap-2">
                    {u.estado === 'pendiente' && (
                      <ConfirmActionForm action={async () => {
                        'use server'
                        await authorizeUser(u.id)
                      }}>
                        <button type="submit" className="bg-primary text-on-primary px-3 py-1.5 rounded-md text-label-sm font-bold flex items-center gap-1 hover:opacity-90">
                          <span className="material-symbols-outlined text-[16px]">check_circle</span>
                          Aprobar
                        </button>
                      </ConfirmActionForm>
                    )}
                    
                    {u.estado === 'autorizado' && (
                      <ConfirmActionForm action={async () => {
                        'use server'
                        await suspendUser(u.id)
                      }}>
                        <button type="submit" className="bg-error text-on-error px-3 py-1.5 rounded-md text-label-sm font-bold flex items-center gap-1 hover:opacity-90">
                          <span className="material-symbols-outlined text-[16px]">block</span>
                          Suspender
                        </button>
                      </ConfirmActionForm>
                    )}
                    
                    {u.estado === 'suspendido' && (
                      <ConfirmActionForm action={async () => {
                        'use server'
                        await authorizeUser(u.id)
                      }}>
                        <button type="submit" className="bg-secondary text-on-secondary px-3 py-1.5 rounded-md text-label-sm font-bold flex items-center gap-1 hover:opacity-90">
                          <span className="material-symbols-outlined text-[16px]">restore</span>
                          Restaurar
                        </button>
                      </ConfirmActionForm>
                    )}

                    <DeleteUserButton userId={u.id} userName={u.nombre_completo} />
                  </td>
                </tr>
              ))}
              
              {users?.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-on-surface-variant">
                    No hay usuarios registrados en el sistema.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
