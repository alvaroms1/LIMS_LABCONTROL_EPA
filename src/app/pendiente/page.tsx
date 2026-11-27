import { signout } from '../login/actions'

export default function PendientePage() {
  return (
    <div className="flex min-h-screen bg-surface items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden">
        
        <div className="bg-tertiary px-6 py-8 text-center">
          <div className="flex justify-center mb-4 text-on-tertiary">
            <span className="material-symbols-outlined text-5xl">hourglass_empty</span>
          </div>
          <h1 className="text-headline-md text-on-tertiary font-bold">Cuenta en Revisión</h1>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-center">
          <p className="text-body-lg text-on-surface">
            Tu cuenta ha sido creada exitosamente pero se encuentra en estado <strong>Pendiente</strong>.
          </p>
          <p className="text-body-md text-on-surface-variant">
            Por motivos de seguridad, un Administrador o Coordinador debe autorizar tu acceso y asignar tu rol definitivo en el sistema antes de que puedas ingresar al LIMS.
          </p>
          
          <div className="pt-6">
            <form action={signout}>
              <button
                type="submit"
                className="w-full bg-surface-container-high text-on-surface py-3.5 rounded-full font-bold text-body-lg shadow-sm hover:bg-surface-dim active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined">logout</span>
                Cerrar Sesión
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
