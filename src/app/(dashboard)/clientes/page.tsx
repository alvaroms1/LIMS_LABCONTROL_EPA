'use client'

import { useState, useEffect } from 'react'
import { getClientes, createCliente, deleteCliente, Cliente } from './actions'
import { motion, AnimatePresence } from 'framer-motion'
import LimsCrudModule from '@/components/LimsCrudModule'

export default function ClientesPage() {
  const [activeTab, setActiveTab] = useState<'directorio' | 'sucursales' | 'contactos' | 'listas_precios' | 'paquetes'>('directorio')
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // form state
  const [nombreEmpresa, setNombreEmpresa] = useState('')
  const [nit, setNit] = useState('')
  const [direccion, setDireccion] = useState('')
  const [email, setEmail] = useState('')
  const [telefono, setTelefono] = useState('')
  const [contacto, setContacto] = useState('')

  useEffect(() => {
    loadClientes()
  }, [])

  const loadClientes = async () => {
    setLoading(true)
    const data = await getClientes()
    setClientes(data)
    setLoading(false)
  }

  const handleCloseModal = () => {
    if (confirm("¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.")) {
      setShowModal(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!confirm("¿Está seguro de que desea guardar la información registrada?")) {
      return
    }
    setIsSubmitting(true)

    const result = await createCliente({
      nombre_empresa: nombreEmpresa,
      nit,
      direccion,
      email,
      telefono,
      contacto
    })

    if (result.success) {
      setShowModal(false)
      resetForm()
      loadClientes()
    } else {
      alert('Error: ' + result.error)
    }
    setIsSubmitting(false)
  }

  const resetForm = () => {
    setNombreEmpresa('')
    setNit('')
    setDireccion('')
    setEmail('')
    setTelefono('')
    setContacto('')
  }

  const handleDelete = async (id: string, nombre: string) => {
    if (window.confirm(`¿Estás seguro de eliminar el cliente ${nombre}?`)) {
      const result = await deleteCliente(id)
      if (result.success) {
        loadClientes()
      } else {
        alert('Error al eliminar: ' + result.error)
      }
    }
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-6rem)] animate-fade-in pb-20 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-display-sm font-bold text-on-surface mb-2">Directorio de Clientes</h1>
          <p className="text-body-lg text-on-surface-variant">Gestiona las empresas, sucursales, contactos, listas de precios y paquetes normativos (ISO/IEC 17025)</p>
        </div>
        {activeTab === 'directorio' && (
          <button 
            onClick={() => setShowModal(true)}
            className="bg-primary hover:bg-primary-container text-on-primary font-bold py-3 px-6 rounded-2xl shadow-sm hover:shadow-md transition-all active:scale-95 flex items-center gap-2"
          >
            <span className="material-symbols-outlined">add_business</span>
            Nuevo Cliente
          </button>
        )}
      </div>

      {/* BARRA DE PESTAÑAS ISO/IEC 17025 */}
      <div className="flex flex-wrap border-b border-outline-variant/40 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('directorio')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'directorio'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">corporate_fare</span>
          <span>Registro Clientes y Directorio</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sucursales')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'sucursales'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">store</span>
          <span>Sucursales por Cliente</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('contactos')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'contactos'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">contact_mail</span>
          <span>Contactos por Área</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('listas_precios')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'listas_precios'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">price_Check</span>
          <span>Listas de Precios</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('paquetes')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'paquetes'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">inventory</span>
          <span>Paquetes y Ensayos</span>
        </button>
      </div>

      {activeTab === 'directorio' && (
      <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant shadow-sm flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
          </div>
        ) : clientes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-on-surface-variant">
            <span className="material-symbols-outlined text-6xl mb-4 opacity-50">domain_disabled</span>
            <p className="text-title-lg font-medium">No hay clientes registrados</p>
            <p className="text-body-md mt-1">Agrega tu primer cliente para comenzar</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {clientes.map(cliente => (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                key={cliente.id} 
                className="bg-surface-container-low border border-outline-variant rounded-2xl p-5 hover:shadow-md transition-all hover:border-primary/30 flex flex-col group"
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="bg-primary/10 text-primary p-3 rounded-xl">
                    <span className="material-symbols-outlined">corporate_fare</span>
                  </div>
                  <button 
                    onClick={() => handleDelete(cliente.id, cliente.nombre_empresa)}
                    className="text-error/50 hover:text-error hover:bg-error/10 p-2 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    title="Eliminar"
                  >
                    <span className="material-symbols-outlined text-[20px]">delete</span>
                  </button>
                </div>
                
                <h3 className="text-title-lg font-bold text-on-surface mb-1 line-clamp-1" title={cliente.nombre_empresa}>
                  {cliente.nombre_empresa}
                </h3>
                <p className="text-label-md text-on-surface-variant mb-4 font-mono">
                  NIT: {cliente.nit || 'N/A'}
                </p>

                <div className="space-y-2 mt-auto text-body-sm text-on-surface-variant">
                  {cliente.email && (
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">mail</span>
                      <span className="truncate">{cliente.email}</span>
                    </div>
                  )}
                  {cliente.telefono && (
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">call</span>
                      <span>{cliente.telefono}</span>
                    </div>
                  )}
                  {cliente.contacto && (
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">person</span>
                      <span className="truncate">{cliente.contacto}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      )}

      {activeTab === 'sucursales' && (
        <LimsCrudModule
          collectionName="clientes_sucursales"
          title="Registro de Sucursales por Cliente"
          subtitle="Sedes operativas, plantas de tratamiento, puntos de descarga y coordenadas georreferenciadas por cliente."
          isoClause="ISO/IEC 17025 Cláusula 7.1"
          createButtonLabel="Registrar Sucursal"
          fields={[
            { name: 'codigo', label: 'Código Sucursal', placeholder: 'Ej: SUC-CLI-004', required: true },
            { name: 'cliente', label: 'Empresa / Cliente', placeholder: 'Ej: Aguas de Cartagena S.A. E.S.P.', required: true },
            { name: 'nit', label: 'NIT Cliente', placeholder: 'Ej: 800.252.396-4' },
            { name: 'sucursal', label: 'Nombre de la Sucursal / Sede', placeholder: 'Ej: Planta El Bosque / PTAR', required: true },
            { name: 'direccion', label: 'Dirección Física', placeholder: 'Ej: Diagonal 21 # 49-120', required: true },
            { name: 'municipio', label: 'Municipio / Departamento', placeholder: 'Ej: Cartagena D.T. y C. (Bolívar)' },
            { name: 'coordenadas', label: 'Coordenadas GPS', placeholder: 'Ej: 10.3910° N, 75.5144° W' },
            { name: 'telefono', label: 'Teléfono Sucursal', placeholder: 'Ej: (605) 6930000' },
            { name: 'estado', label: 'Estado', type: 'select', options: ['Activa', 'En Revisión', 'Inactiva'], required: true },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'cliente', label: 'Cliente / NIT' },
            { key: 'sucursal', label: 'Sucursal / Sede' },
            { key: 'direccion', label: 'Dirección / Municipio' },
            { key: 'coordenadas', label: 'Coordenadas' },
            { key: 'telefono', label: 'Teléfono' },
            { key: 'estado', label: 'Estado' },
          ]}
        />
      )}

      {activeTab === 'contactos' && (
        <LimsCrudModule
          collectionName="clientes_contactos"
          title="Contactos Principal, Sucursales y por Área (Comercial / Facturación / Técnico)"
          subtitle="Directorio de responsables autorizados para recepción de informes oficiales, cotizaciones y facturación electrónica."
          isoClause="ISO/IEC 17025 Cláusula 7.1 / 7.8"
          createButtonLabel="Nuevo Contacto"
          fields={[
            { name: 'codigo', label: 'Código Contacto', placeholder: 'Ej: CNT-004', required: true },
            { name: 'cliente', label: 'Empresa / Cliente', placeholder: 'Ej: Refinería de Cartagena S.A.S.', required: true },
            { name: 'nombre', label: 'Nombre Completo del Contacto', placeholder: 'Ej: Ing. Carlos Mendoza', required: true },
            { name: 'cargo', label: 'Cargo / Área (Comercial, Facturación, Técnico)', placeholder: 'Ej: Jefe de Control de Calidad - Área Técnica', required: true },
            { name: 'email', label: 'Correo Electrónico Oficial', type: 'email', placeholder: 'contacto@empresa.com', required: true },
            { name: 'telefono', label: 'Teléfono / Celular', placeholder: 'Ej: 310-632-4412' },
            { name: 'autorizado_informes', label: 'Autorización Recepción Informes', type: 'select', options: ['Sí (Recepción Oficial)', 'Sí (Firma Digital)', 'Solo Comercial / Facturación', 'No Autorizado'] },
            { name: 'estado', label: 'Estado', type: 'select', options: ['Activo', 'Inactivo'], required: true },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'cliente', label: 'Cliente' },
            { key: 'nombre', label: 'Nombre Contacto' },
            { key: 'cargo', label: 'Cargo / Área' },
            { key: 'email', label: 'Correo Electrónico' },
            { key: 'telefono', label: 'Teléfono' },
            { key: 'autorizado_informes', label: 'Autorizado Informes' },
            { key: 'estado', label: 'Estado' },
          ]}
        />
      )}

      {activeTab === 'listas_precios' && (
        <LimsCrudModule
          collectionName="clientes_listas_precios"
          title="Administración de Clientes — Creación y Consulta de Listas de Precios"
          subtitle="Tarifarios oficiales UVT EPA Cartagena y listas corporativas por sector productivo y vigencia anual."
          isoClause="ISO/IEC 17025 Cláusula 7.1"
          createButtonLabel="Nueva Lista de Precios"
          fields={[
            { name: 'codigo', label: 'Código Tarifario', placeholder: 'Ej: TAR-2026-003', required: true },
            { name: 'nombre', label: 'Nombre de la Lista de Precios', placeholder: 'Ej: Tarifario Oficial EPA Cartagena 2026', required: true, fullWidth: true },
            { name: 'tipo_cliente', label: 'Segmento / Tipo de Cliente', placeholder: 'Ej: Sector Industrial Mamonal / Entidad Pública', required: true },
            { name: 'moneda', label: 'Moneda', type: 'select', options: ['COP', 'USD', 'UVT'] },
            { name: 'descuento_maximo_pct', label: 'Descuento Máximo Autorizado (%)', type: 'number', placeholder: '0' },
            { name: 'ensayos_incluidos', label: 'N° de Ensayos Incluidos', type: 'number', placeholder: '36' },
            { name: 'valor_base_promedio', label: 'Valor Base Promedio (COP)', type: 'number', placeholder: '125000' },
            { name: 'vigencia_desde', label: 'Vigencia Desde', type: 'date' },
            { name: 'vigencia_hasta', label: 'Vigencia Hasta', type: 'date' },
            { name: 'estado', label: 'Estado', type: 'select', options: ['Vigente', 'En Revisión', 'Vencida'], required: true },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Lista de Precios' },
            { key: 'tipo_cliente', label: 'Tipo de Cliente' },
            { key: 'ensayos_incluidos', label: 'Ensayos' },
            { key: 'valor_base_promedio', label: 'Valor Base COP' },
            { key: 'vigencia_hasta', label: 'Vigencia Hasta' },
            { key: 'estado', label: 'Estado' },
          ]}
        />
      )}

      {activeTab === 'paquetes' && (
        <LimsCrudModule
          collectionName="clientes_paquetes"
          title="Creación de Paquetes, Paquetes por Cliente y Asignación de Ensayos a Paquetes y Listas"
          subtitle="Configuración de combos analíticos por matriz ambiental y norma de referencia (Res. 0631, Res. 0883, Res. 2115)."
          isoClause="ISO/IEC 17025 Cláusula 7.1.1"
          createButtonLabel="Crear Paquete Analítico"
          fields={[
            { name: 'codigo', label: 'Código Paquete', placeholder: 'Ej: PAQ-AMB-004', required: true },
            { name: 'nombre', label: 'Nombre del Paquete / Combo Analítico', placeholder: 'Ej: Paquete Vertimientos Industriales Res. 0631', required: true },
            { name: 'matriz', label: 'Matriz Ambiental Aplicable', placeholder: 'Ej: Agua Residual / Agua Marina / Agua Potable', required: true },
            { name: 'norma_referencia', label: 'Norma de Referencia Asociada', placeholder: 'Ej: Resolución 0631 de 2015 MADS', required: true },
            { name: 'tiempo_entrega_dias', label: 'Tiempo de Entrega (Días Hábiles)', type: 'number', placeholder: '8' },
            { name: 'valor_paquete_cop', label: 'Valor Total Paquete (COP)', type: 'number', placeholder: '985000', required: true },
            { name: 'parametros', label: 'Ensayos / Parámetros Asignados al Paquete y Lista', type: 'textarea', placeholder: 'pH, Temperatura, DBO5, DQO, SST, SSED, Aceites y Grasas, Coliformes...', required: true, fullWidth: true },
            { name: 'estado', label: 'Estado', type: 'select', options: ['Activo', 'En Revisión', 'Inactivo'], required: true },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Nombre del Paquete' },
            { key: 'matriz', label: 'Matriz' },
            { key: 'norma_referencia', label: 'Norma Asociada' },
            { key: 'parametros', label: 'Ensayos Incluidos' },
            { key: 'valor_paquete_cop', label: 'Valor Paquete' },
            { key: 'estado', label: 'Estado' },
          ]}
        />
      )}

      <AnimatePresence>
        {showModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-surface-container-lowest rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-outline-variant"
            >
              <div className="p-6 border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 text-primary p-2 rounded-xl">
                    <span className="material-symbols-outlined">add_business</span>
                  </div>
                  <h2 className="text-title-lg font-bold text-on-surface">Nuevo Cliente</h2>
                </div>
                <button 
                  onClick={handleCloseModal}
                  className="text-on-surface-variant hover:text-on-surface bg-surface-container hover:bg-surface-container-high p-2 rounded-full transition-colors"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-5">
                  <div className="col-span-2">
                    <label className="text-label-sm text-on-surface-variant font-medium uppercase">Nombre de la Empresa *</label>
                    <input 
                      type="text" 
                      required
                      value={nombreEmpresa}
                      onChange={e => setNombreEmpresa(e.target.value)}
                      className="w-full mt-1.5 bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="Ej: EPA Cartagena"
                    />
                  </div>

                  <div>
                    <label className="text-label-sm text-on-surface-variant font-medium uppercase">NIT</label>
                    <input 
                      type="text" 
                      value={nit}
                      onChange={e => setNit(e.target.value)}
                      className="w-full mt-1.5 bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono text-sm"
                      placeholder="800.123.456-7"
                    />
                  </div>

                  <div>
                    <label className="text-label-sm text-on-surface-variant font-medium uppercase">Teléfono</label>
                    <input 
                      type="tel" 
                      value={telefono}
                      onChange={e => setTelefono(e.target.value)}
                      className="w-full mt-1.5 bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="300 123 4567"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-label-sm text-on-surface-variant font-medium uppercase">Correo Electrónico</label>
                    <input 
                      type="email" 
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full mt-1.5 bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="contacto@empresa.com"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-label-sm text-on-surface-variant font-medium uppercase">Dirección</label>
                    <input 
                      type="text" 
                      value={direccion}
                      onChange={e => setDireccion(e.target.value)}
                      className="w-full mt-1.5 bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="Manga 4ta Avenida..."
                    />
                  </div>
                  
                  <div className="col-span-2">
                    <label className="text-label-sm text-on-surface-variant font-medium uppercase">Persona de Contacto</label>
                    <input 
                      type="text" 
                      value={contacto}
                      onChange={e => setContacto(e.target.value)}
                      className="w-full mt-1.5 bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="Nombre del responsable"
                    />
                  </div>
                </div>

                <div className="pt-6 border-t border-outline-variant flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={handleCloseModal}
                    className="px-4 py-2 text-on-surface-variant hover:bg-surface-container rounded-xl font-medium transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold shadow-md hover:shadow-lg transition-all active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Guardando...' : 'Guardar Cliente'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
