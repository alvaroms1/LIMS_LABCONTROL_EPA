'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRoleContext } from '@/contexts/UserRoleContext'
import {
  getInventario,
  crearArticulo,
  actualizarArticulo,
  eliminarArticulo,
  getKardex,
  solicitarSalida,
  obtenerSalidasPendientes,
  getHistorialSalidas,
  uploadInventarioFoto,
  aprobarRechazarSalida,
  getRecetas,
  crearReceta,
  actualizarReceta,
  aprobarReceta,
  getUsuariosParaKardex,
  ArticuloInventario,
  MovimientoKardex,
  Receta,
  RecetaComponente,
  Retesteo,
  obtenerRetesteos,
  solicitarRetesteo,
  aprobarRechazarRetesteo,
  obtenerEnsayosCatalogo,
  obtenerHistorialPreparaciones,
  HistorialPreparacion
} from './actions'
import LimsCrudModule from '@/components/LimsCrudModule'

type TipoFiltro = 'todos' | 'reactivo' | 'solucion_stock' | 'solucion_estandar' | 'consumible' | 'epp' | 'vidreria' | 'instrumento' | 'esterilizacion'
type DetailTab = 'info' | 'kardex' | 'receta' | 'foto'

const TIPO_LABELS: Record<string, string> = {
  reactivo: 'Reactivo (REA)',
  solucion_stock: 'Solución Stock (SOL)',
  solucion_estandar: 'Solución Estándar (SOL)',
  consumible: 'Consumible (CNS)',
  epp: 'EPP',
  vidreria: 'Vidriería (VID)',
  instrumento: 'Instrumento (INS)',
  esterilizacion: 'Esterilización (EST)',
  otro: 'Otro'
}

const FILTROS: { key: TipoFiltro; label: string; icon: string }[] = [
  { key: 'todos', label: 'Todos', icon: 'apps' },
  { key: 'reactivo', label: 'Reactivo (REA)', icon: 'science' },
  { key: 'solucion_stock', label: 'Solución Stock (SOL)', icon: 'water_drop' },
  { key: 'solucion_estandar', label: 'Solución Estándar (SOL)', icon: 'biotech' },
  { key: 'consumible', label: 'Consumible (CNS)', icon: 'inventory_2' },
  { key: 'epp', label: 'EPP', icon: 'health_and_safety' },
  { key: 'vidreria', label: 'Vidriería (VID)', icon: 'local_bar' },
  { key: 'instrumento', label: 'Instrumento (INS)', icon: 'straighten' },
  { key: 'esterilizacion', label: 'Esterilización (EST)', icon: 'heat_pump' },
]

const UNIDADES = ['g', 'mg', 'kg', 'mL', 'L', 'µL', 'unidades', 'amp.', 'und.', 'tubos', 'bolsas', 'proceso']

export default function InventarioPage() {
  // Data
  const [articulos, setArticulos] = useState<ArticuloInventario[]>([])
  const [selectedItem, setSelectedItem] = useState<ArticuloInventario | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Auth & Role
  const { effectiveRole: userRole } = useRoleContext()
  const [userId, setUserId] = useState<string>('')
  const [authLoading, setAuthLoading] = useState(true)
  const [accesoDenegado, setAccesoDenegado] = useState(false)

  // Filters & tabs
  const [filtroTipo, setFiltroTipo] = useState<TipoFiltro>('todos')
  const [busqueda, setBusqueda] = useState('')
  const [activeTab, setActiveTab] = useState<DetailTab>('info')
  const [activeMainTab, setActiveMainTab] = useState<'general' | 'retesteos' | 'preparaciones' | 'autorizaciones' | 'controlados'>('general')

  const [retesteos, setRetesteos] = useState<any[]>([])
  const [retesteosLoading, setRetesteosLoading] = useState(false)
  const [retesteoFormArticulo, setRetesteoFormArticulo] = useState('')
  const [retesteoFormDesc, setRetesteoFormDesc] = useState('')
  const [retesteoFormFecha, setRetesteoFormFecha] = useState('')
  const [retesteoFormEjecutor, setRetesteoFormEjecutor] = useState('')

  const [salidasPendientes, setSalidasPendientes] = useState<any[]>([])
  const [salidasLoading, setSalidasLoading] = useState(false)
  const [historialSalidas, setHistorialSalidas] = useState<any[]>([])
  const [historialSalidasLoading, setHistorialSalidasLoading] = useState(false)
  const [activeAutorizacionesTab, setActiveAutorizacionesTab] = useState<'pendientes' | 'historial'>('pendientes')

  const [historialPreparaciones, setHistorialPreparaciones] = useState<HistorialPreparacion[]>([])
  const [historialLoading, setHistorialLoading] = useState(false)

  // Modals
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ArticuloInventario | null>(null)
  const [kardexModalOpen, setKardexModalOpen] = useState(false)
  const [recetaModalOpen, setRecetaModalOpen] = useState(false)

  // Kardex data
  const [kardexData, setKardexData] = useState<MovimientoKardex[]>([])
  const [kardexLoading, setKardexLoading] = useState(false)

  // Receta data
  const [recetasData, setRecetasData] = useState<Receta[]>([])
  const [recetasLoading, setRecetasLoading] = useState(false)

  // Users for dropdowns
  const [usuariosList, setUsuariosList] = useState<{ id: string; nombre_completo: string; rol: string }[]>([])

  // Article form fields
  const [formNombre, setFormNombre] = useState('')
  const [formTipo, setFormTipo] = useState('reactivo')
  const [formCantidad, setFormCantidad] = useState<number | string>(0)
  const [formUnidad, setFormUnidad] = useState('g')
  const [formLote, setFormLote] = useState('')
  const [formVencimiento, setFormVencimiento] = useState('')
  const [formRetesteo, setFormRetesteo] = useState('')
  const [formProveedor, setFormProveedor] = useState('')
  const [formUbicacion, setFormUbicacion] = useState('')
  const [formStockMinimo, setFormStockMinimo] = useState<number | string>(0)
  const [formConcentracion, setFormConcentracion] = useState('')
  const [formNumeroCas, setFormNumeroCas] = useState('')
  const [formNotas, setFormNotas] = useState('')
  const [formAnalistaPreparador, setFormAnalistaPreparador] = useState('')
  const [formEnsayoDestinado, setFormEnsayoDestinado] = useState('')
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [ensayosList, setEnsayosList] = useState<{id: string, nombre: string}[]>([])
  const [formRegistradoPorId, setFormRegistradoPorId] = useState('')

  // Proveedor dropdown
  const [showProveedorDropdown, setShowProveedorDropdown] = useState(false)

  // Kardex form fields
  const [kfCantidad, setKfCantidad] = useState<number>(0)
  const [kfProposito, setKfProposito] = useState('')
  const [kfSolicitanteId, setKfSolicitanteId] = useState('')

  // Receta form fields
  const [rfNombre, setRfNombre] = useState('')
  const [rfNotas, setRfNotas] = useState('')
  const [rfComponentes, setRfComponentes] = useState<{ nombre: string; cantidad: number; unidad: string; inventario_id: string | null }[]>([
    { nombre: '', cantidad: 0, unidad: 'g', inventario_id: null }
  ])

  // ================== AUTH ==================

  useEffect(() => {
    async function checkAuth() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          setUserId(user.id)
        }
      } catch (err) {
        console.error('Error al validar sesión:', err)
      } finally {
        setAuthLoading(false)
      }
    }
    checkAuth()
  }, [])

  useEffect(() => {
    const allowedRoles = ['admin', 'director', 'coordinador', 'lider', 'analista']
    if (!allowedRoles.includes(userRole)) {
      setAccesoDenegado(true)
    } else {
      setAccesoDenegado(false)
    }
  }, [userRole])

  // Clear retesteo form when leaving the tab
  useEffect(() => {
    if (activeMainTab === 'retesteos') {
      cargarRetesteosData()
    } else if (activeMainTab === 'autorizaciones' && (userRole === 'admin' || userRole === 'director')) {
      cargarSalidasPendientes()
      cargarHistorialSalidas()
    } else if (activeMainTab === 'preparaciones') {
      cargarHistorialPreparaciones()
    }
  }, [activeMainTab])

  // ================== DATA LOADING ==================

  async function cargarDatos() {
    setLoading(true)
    setError(null)
    try {
      const data = await getInventario()
      setArticulos(data)
      if (selectedItem) {
        const actualizada = data.find(e => e.id === selectedItem.id)
        if (actualizada) {
          setSelectedItem(actualizada)
        }
      }
    } catch (err: any) {
      console.error(err)
      setError('Error al conectar con la base de datos.')
    } finally {
      setLoading(false)
    }
  }

  async function cargarRetesteosData() {
    setRetesteosLoading(true)
    try {
      const data = await obtenerRetesteos()
      setRetesteos(data)
    } catch (err) {
      console.error(err)
    } finally {
      setRetesteosLoading(false)
    }
  }

  async function cargarSalidasPendientes() {
    setSalidasLoading(true)
    try {
      const data = await obtenerSalidasPendientes()
      setSalidasPendientes(data)
    } catch (err) {
      console.error(err)
    } finally {
      setSalidasLoading(false)
    }
  }

  async function cargarHistorialSalidas() {
    setHistorialSalidasLoading(true)
    try {
      const data = await getHistorialSalidas()
      setHistorialSalidas(data)
    } catch (err) {
      console.error(err)
    } finally {
      setHistorialSalidasLoading(false)
    }
  }

  async function cargarHistorialPreparaciones() {
    setHistorialLoading(true)
    try {
      const data = await obtenerHistorialPreparaciones()
      setHistorialPreparaciones(data)
    } catch (err) {
      console.error(err)
    } finally {
      setHistorialLoading(false)
    }
  }

  async function cargarEnsayos() {
    try {
      const data = await obtenerEnsayosCatalogo()
      setEnsayosList(data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (!authLoading && !accesoDenegado) {
      cargarDatos()
      cargarRetesteosData()
      cargarEnsayos()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, accesoDenegado])

  async function cargarKardex(itemId: string) {
    setKardexLoading(true)
    try {
      const data = await getKardex(itemId)
      setKardexData(data)
    } catch (err) {
      console.error(err)
    } finally {
      setKardexLoading(false)
    }
  }

  async function cargarRecetas(itemId: string) {
    setRecetasLoading(true)
    try {
      const data = await getRecetas(itemId)
      setRecetasData(data)
    } catch (err) {
      console.error(err)
    } finally {
      setRecetasLoading(false)
    }
  }

  async function cargarUsuarios() {
    try {
      const data = await getUsuariosParaKardex()
      setUsuariosList(data)
    } catch (err) {
      console.error(err)
    }
  }

  // Load tab data when selectedItem or tab changes
  useEffect(() => {
    if (selectedItem) {
      if (activeTab === 'kardex') {
        cargarKardex(selectedItem.id)
        cargarUsuarios()
      }
      if (activeTab === 'receta' || (activeTab === 'info' && isSolucion(selectedItem.tipo))) {
        cargarRecetas(selectedItem.id)
        cargarUsuarios()
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItem?.id, activeTab])

  // ================== ARTICLE MODAL HANDLERS ==================

  function handleAbrirCrear() {
    setEditingItem(null)
    setFormNombre('')
    setFormTipo('reactivo')
    setFormCantidad(0)
    setFormUnidad('g')
    setFormLote('')
    setFormVencimiento('')
    setFormRetesteo('')
    setFormProveedor('')
    setFormUbicacion('')
    setFormStockMinimo(0)
    setFormConcentracion('')
    setFormNumeroCas('')
    setFormNotas('')
    setFormRegistradoPorId('')
    setFormAnalistaPreparador('')
    setFormEnsayoDestinado('')
    setFotoFile(null)
    if (usuariosList.length === 0) cargarUsuarios()
    setModalOpen(true)
  }

  function handleAbrirEditar(item: ArticuloInventario, e: React.MouseEvent) {
    e.stopPropagation()
    setEditingItem(item)
    setFormNombre(item.nombre)
    setFormTipo(item.tipo)
    setFormCantidad(item.cantidad_stock)
    setFormUnidad(item.unidad_medida)
    setFormLote(item.lote || '')
    setFormVencimiento(item.fecha_vencimiento ? item.fecha_vencimiento.split('T')[0] : '')
    setFormRetesteo(item.fecha_retesteo ? item.fecha_retesteo.split('T')[0] : '')
    setFormProveedor(item.proveedor || '')
    setFormUbicacion(item.ubicacion || '')
    setFormStockMinimo(item.stock_minimo)
    setFormConcentracion(item.concentracion || '')
    setFormNumeroCas(item.numero_cas || '')
    setFormNotas(item.notas || '')
    // @ts-ignore
    setFormRegistradoPorId(item.registrado_por_id || '')
    // @ts-ignore
    setFormAnalistaPreparador(item.analista_preparador || '')
    // @ts-ignore
    setFormEnsayoDestinado(item.ensayo_destinado || '')
    setFotoFile(null)
    if (usuariosList.length === 0) cargarUsuarios()
    setModalOpen(true)
  }

  function handleCancelarArticulo() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setModalOpen(false)
    }
  }

  function handleCancelarKardex() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setKardexModalOpen(false)
    }
  }

  function handleCancelarReceta() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setRecetaModalOpen(false)
    }
  }

  async function handleSolicitarRetesteo(e: React.FormEvent) {
    e.preventDefault()
    if (!retesteoFormArticulo || !retesteoFormDesc || !retesteoFormFecha) {
      alert('Por favor complete todos los campos.')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    let ejecutorNombre = ''
    let ejecutorRol = ''
    
    if (retesteoFormEjecutor === '') {
      const currentUser = usuariosList.find(u => u.id === userId)
      if (currentUser) {
        ejecutorNombre = currentUser.nombre_completo
        ejecutorRol = currentUser.rol
      }
    } else {
      const selectedUser = usuariosList.find(u => u.id === retesteoFormEjecutor)
      if (selectedUser) {
        ejecutorNombre = selectedUser.nombre_completo
        ejecutorRol = selectedUser.rol
      }
    }

    setIsSubmitting(true)
    const res = await solicitarRetesteo({
      inventario_id: retesteoFormArticulo,
      solicitado_por_id: userId,
      descripcion_proceso: retesteoFormDesc,
      fecha_ensayo: retesteoFormFecha,
      ejecutor_nombre: ejecutorNombre,
      ejecutor_rol: ejecutorRol
    })
    setIsSubmitting(false)

    if (res.success) {
      alert('Ensayo de re-testeo registrado. Pendiente de aprobación.')
      setRetesteoFormArticulo('')
      setRetesteoFormDesc('')
      setRetesteoFormFecha('')
      cargarRetesteosData()
    } else {
      alert('Error: ' + res.error)
    }
  }

  async function handleAprobarRetesteo(retesteoId: string, aprobar: boolean, inventarioId: string) {
    if (!window.confirm(`¿Desea ${aprobar ? 'aprobar' : 'rechazar'} este ensayo de re-testeo?`)) return
    
    const res = await aprobarRechazarRetesteo(retesteoId, aprobar ? 'aprobado' : 'rechazado', userId, inventarioId)
    if (res.success) {
      cargarRetesteosData()
      cargarDatos()
    } else {
      alert('Error: ' + res.error)
    }
  }

  async function handleGuardarArticulo(e: React.FormEvent) {
    e.preventDefault()
    if (!formNombre) {
      alert('El nombre del artículo es obligatorio.')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    if (isSolucion(formTipo)) {
      if (!formAnalistaPreparador || !formEnsayoDestinado || !formConcentracion) {
        alert('Para registrar una solución, es obligatorio proveer la Concentración, el Analista Preparador y el Ensayo Destinado.')
        return
      }
      if (!formVencimiento) {
        alert('Para registrar una solución, es obligatorio establecer una Fecha de Vencimiento.')
        return
      }
    }

    setIsSubmitting(true)
    try {
      let analistaName = formAnalistaPreparador
      if (isSolucion(formTipo)) {
        if (formAnalistaPreparador === '' || formAnalistaPreparador === 'PREPARADO POR MÍ') {
          const currentUser = usuariosList.find(u => u.id === userId)
          if (currentUser) analistaName = currentUser.nombre_completo
        }
      }

      let uploadedFotoUrl: string | undefined = undefined
      if (fotoFile) {
        const formData = new FormData()
        formData.append('file', fotoFile)
        const uploadRes = await uploadInventarioFoto(formData)
        if (uploadRes.success && uploadRes.url) {
          uploadedFotoUrl = uploadRes.url
        } else {
          alert('Error subiendo foto: ' + uploadRes.error)
          setIsSubmitting(false)
          return
        }
      }

      const payload: Partial<ArticuloInventario> = {
        nombre: formNombre,
        tipo: formTipo,
        cantidad_stock: Number(formCantidad) || 0,
        unidad_medida: formUnidad,
        lote: formLote || null,
        fecha_vencimiento: formVencimiento || null,
        fecha_retesteo: formRetesteo || null,
        proveedor: formProveedor || null,
        ubicacion: formUbicacion || null,
        stock_minimo: Number(formStockMinimo) || 0,
        concentracion: formConcentracion || null,
        numero_cas: formNumeroCas || null,
        notas: formNotas || null,
        registrado_por_id: formRegistradoPorId || userId,
        analista_preparador: isSolucion(formTipo) ? analistaName : null,
        ensayo_destinado: isSolucion(formTipo) ? formEnsayoDestinado : null
      }

      if (uploadedFotoUrl) {
        payload.foto_url = uploadedFotoUrl
      }

      if (editingItem) {
        const res = await actualizarArticulo(editingItem.id, payload)
        if (res.success) {
          setModalOpen(false)
          await cargarDatos()
        } else {
          alert('Error al actualizar: ' + res.error)
        }
      } else {
        const res = await crearArticulo(payload)
        if (res.success) {
          setModalOpen(false)
          await cargarDatos()
        } else {
          alert('Error al crear: ' + res.error)
        }
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleEliminarArticulo() {
    if (!selectedItem) return
    if (!confirm(`¿Seguro que deseas eliminar "${selectedItem.nombre}"? Esta acción no se puede deshacer.`)) return

    setIsSubmitting(true)
    try {
      const res = await eliminarArticulo(selectedItem.id)
      if (res.success) {
        setSelectedItem(null)
        await cargarDatos()
      } else {
        alert('Error al eliminar: ' + res.error)
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // ================== KARDEX MODAL HANDLERS ==================

  function handleAbrirKardexModal() {
    setKfCantidad(0)
    setKfProposito('')
    setKfSolicitanteId(userId)
    if (usuariosList.length === 0) cargarUsuarios()
    setKardexModalOpen(true)
  }

  async function handleGuardarMovimiento(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedItem) return
    if (kfCantidad <= 0) {
      alert('La cantidad debe ser mayor a cero.')
      return
    }
    if (!kfSolicitanteId) {
      alert('Debes seleccionar solicitante.')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const res = await solicitarSalida({
        inventario_id: selectedItem.id,
        cantidad: kfCantidad,
        proposito: kfProposito,
        solicitante_id: kfSolicitanteId,
        notas: ''
      })
      if (res.success) {
        setKardexModalOpen(false)
        await cargarDatos()
        await cargarKardex(selectedItem.id)
      } else {
        alert('Error: ' + res.error)
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleAprobarRechazarSalida(movimientoId: string, aprobar: boolean) {
    setIsSubmitting(true)
    try {
      const res = await aprobarRechazarSalida(movimientoId, userId, aprobar)
      if (res.success) {
        if (selectedItem) await cargarKardex(selectedItem.id)
      } else {
        alert('Error: ' + res.error)
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // ================== RECETA MODAL HANDLERS ==================

  function handleAbrirRecetaModal() {
    setRfNombre('')
    setRfNotas('')
    setRfComponentes([{ nombre: '', cantidad: 0, unidad: 'g', inventario_id: null }])
    setRecetaModalOpen(true)
  }

  function handleAbrirEditarReceta() {
    if (recetasData.length > 0) {
      const r = recetasData[0]
      setRfNombre(r.nombre)
      setRfNotas(r.notas || '')
      if (r.componentes && r.componentes.length > 0) {
        setRfComponentes(r.componentes.map(c => ({
          nombre: c.nombre_componente,
          cantidad: c.cantidad,
          unidad: c.unidad,
          inventario_id: c.inventario_id
        })))
      } else {
        setRfComponentes([{ nombre: '', cantidad: 0, unidad: 'g', inventario_id: null }])
      }
      setRecetaModalOpen(true)
    }
  }

  function handleAddComponenteRow() {
    setRfComponentes(prev => [...prev, { nombre: '', cantidad: 0, unidad: 'g', inventario_id: null }])
  }

  function handleRemoveComponenteRow(index: number) {
    setRfComponentes(prev => prev.filter((_, i) => i !== index))
  }

  function handleComponenteChange(index: number, field: string, value: any) {
    setRfComponentes(prev => prev.map((c, i) => {
      if (i !== index) return c
      if (field === 'nombre') {
        const match = articulos.find(a => a.nombre === value)
        return { ...c, nombre: value, inventario_id: match ? match.id : null }
      }
      return { ...c, [field]: value }
    }))
  }

  async function handleGuardarReceta(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedItem || !rfNombre) {
      alert('El nombre de la receta es obligatorio.')
      return
    }
    const componentesValidos = rfComponentes.filter(c => c.nombre.trim() !== '')
    const tieneAgua = componentesValidos.some(c => 
      c.nombre.toLowerCase().includes("agua pura tipo 1") || 
      c.nombre.toLowerCase().includes("agua pura tipo 2")
    )

    if (componentesValidos.length === 0 || !tieneAgua) {
      alert('La receta debe contener al menos 1 componente y obligatoriamente "Agua Pura Tipo 1" o "Agua Pura Tipo 2".')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        nombre: rfNombre,
        inventario_id: selectedItem.id,
        creado_por_id: userId,
        notas: rfNotas || undefined,
        componentes: componentesValidos.map(c => ({
          inventario_id: c.inventario_id,
          nombre_componente: c.nombre,
          cantidad: c.cantidad,
          unidad: c.unidad,
        })),
      }

      if (recetasData.length > 0) {
        const res = await actualizarReceta(recetasData[0].id, payload)
        if (res.success) {
          setRecetaModalOpen(false)
          await cargarRecetas(selectedItem.id)
        } else {
          alert('Error: ' + res.error)
        }
      } else {
        const res = await crearReceta(payload)
        if (res.success) {
          setRecetaModalOpen(false)
          await cargarRecetas(selectedItem.id)
        } else {
          alert('Error: ' + res.error)
        }
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleAprobarReceta(recetaId: string, aprobar: boolean) {
    setIsSubmitting(true)
    try {
      const res = await aprobarReceta(recetaId, userId, aprobar)
      if (res.success) {
        if (selectedItem) await cargarRecetas(selectedItem.id)
      } else {
        alert('Error: ' + res.error)
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // ================== HELPERS ==================

  const getDiasFaltantes = (item: ArticuloInventario) => {
    // Priorizar fecha_retesteo, sino usar fecha_vencimiento
    const targetDate = item.fecha_retesteo || item.fecha_vencimiento
    if (!targetDate) return null
    
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    // Add T00:00:00 to prevent UTC shift
    const target = new Date(targetDate + 'T00:00:00')
    target.setHours(0, 0, 0, 0)
    
    const diffTime = target.getTime() - today.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }

  const getDiasFaltantesBadge = (item: ArticuloInventario) => {
    const dias = getDiasFaltantes(item)
    if (dias === null || item.estado === 'agotado') return null
    
    let isRed = false
    if (isSolucion(item.tipo) && dias < 6) isRed = true
    if (!isSolucion(item.tipo) && dias < 30) isRed = true

    const colorClasses = isRed 
      ? 'bg-error-container text-on-error-container border-error' 
      : 'bg-surface-container-high text-on-surface-variant border-outline-variant'

    return (
      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ml-2 ${colorClasses}`}>
        {dias < 0 ? `+${Math.abs(dias)} DÍAS` : `-${dias} DÍAS`}
      </span>
    )
  }

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'vigente': return 'bg-status-success/10 text-status-success border-status-success'
      case 'por_vencer': return 'bg-status-warning/10 text-status-warning border-status-warning'
      case 'vencido': return 'bg-error-container text-on-error-container border-error animate-pulse'
      case 'agotado': return 'bg-surface-container-high text-on-surface-variant border-outline-variant'
      case 'inhabilitado': return 'bg-error-container text-on-error-container border-error'
      default: return 'bg-surface-container text-on-surface'
    }
  }

  const getTipoIcon = (tipo: string) => {
    switch (tipo) {
      case 'reactivo': return 'science'
      case 'solucion_stock': return 'water_drop'
      case 'solucion_estandar': return 'biotech'
      case 'consumible': return 'inventory_2'
      case 'epp': return 'health_and_safety'
      case 'vidreria': return 'local_bar'
      case 'instrumento': return 'straighten'
      case 'esterilizacion': return 'heat_pump'
      default: return 'category'
    }
  }

  const filteredArticulos = filtroTipo === 'todos'
    ? articulos
    : articulos.filter(a => a.tipo === filtroTipo)

  const proveedoresUnicos = Array.from(new Set(articulos.map(a => a.proveedor).filter(Boolean))) as string[]

  const isSolucion = (tipo: string) => tipo === 'solucion_stock' || tipo === 'solucion_estandar'

  const canDelete = (item: ArticuloInventario) => {
    if (userRole !== 'director') return false
    if (item.estado !== 'vencido') return false
    const createdAt = new Date(item.created_at)
    const oneYearAgo = new Date()
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
    return createdAt < oneYearAgo
  }

  // ================== RENDER ==================

  if (authLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (accesoDenegado) {
    return (
      <div className="flex flex-col h-full items-center justify-center p-8 text-center animate-fade-in">
        <span className="material-symbols-outlined text-[80px] text-error mb-4">gpp_bad</span>
        <h1 className="text-display-sm font-black text-on-surface mb-2">Acceso Denegado</h1>
        <p className="text-body-lg text-on-surface-variant max-w-md">
          El módulo de Inventario contiene información sobre reactivos, soluciones y materiales del laboratorio. Solo los roles autorizados tienen permiso para acceder a esta área.
        </p>
      </div>
    )
  }

  const directoresParaAprobacion = usuariosList.filter(u => u.rol.toLowerCase() === 'director')

  return (
    <div className="flex flex-col h-full space-y-unit-md animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-headline-md font-bold text-on-surface">Módulo de Inventario</h1>
            <p className="text-body-md text-on-surface-variant mt-1">
              Gestión de reactivos, soluciones, consumibles y materiales del laboratorio.
            </p>
          </div>
          <button
            onClick={handleAbrirCrear}
            className="bg-primary hover:bg-primary-container text-on-primary font-bold px-5 py-2.5 rounded-xl transition-colors shadow-sm flex items-center gap-2"
          >
            <span className="material-symbols-outlined">add</span>
            Registrar Artículo
          </button>
        </div>

        {/* Main Tabs */}
        <div className="flex flex-wrap items-center gap-4 border-b border-outline-variant/30 pb-2">
          <button
            onClick={() => setActiveMainTab('general')}
            className={`font-bold pb-2 border-b-2 transition-colors cursor-pointer ${activeMainTab === 'general' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
          >
            Inventario General
          </button>
          {(userRole === 'admin' || userRole === 'director' || userRole === 'coordinador') && (
            <>
              <button
                onClick={() => setActiveMainTab('retesteos')}
                className={`font-bold pb-2 border-b-2 transition-colors cursor-pointer ${activeMainTab === 'retesteos' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
              >
                Re-testeo de Reactivos y Soluciones
              </button>
              <button
                onClick={() => setActiveMainTab('preparaciones')}
                className={`font-bold pb-2 border-b-2 transition-colors cursor-pointer ${activeMainTab === 'preparaciones' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
              >
                Historial de Preparaciones
              </button>
            </>
          )}
          {(userRole === 'admin' || userRole === 'director') && (
            <button
              onClick={() => setActiveMainTab('autorizaciones')}
              className={`font-bold pb-2 border-b-2 transition-colors cursor-pointer ${activeMainTab === 'autorizaciones' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
            >
              Autorización e Historial de Salidas
            </button>
          )}
          <button
            onClick={() => setActiveMainTab('controlados')}
            className={`font-bold pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${activeMainTab === 'controlados' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-[18px]">shield_lock</span>
            Sustancias Controladas y Control de Stock Mín / Máx
          </button>
        </div>
      </div>

      {/* Main View Area */}
      {activeMainTab === 'general' ? (
          <>
            {/* Filter chips */}
        <div className="flex flex-wrap gap-2">
          {FILTROS.map(f => (
            <button
              key={f.key}
              onClick={() => setFiltroTipo(f.key)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-label-md font-bold border transition-all ${
                filtroTipo === f.key
                  ? 'bg-primary text-on-primary border-primary shadow-sm'
                  : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-primary hover:text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{f.icon}</span>
              {f.label}
            </button>
          ))}
        </div>

      {/* Main Layout */}
      <div className="flex flex-col lg:flex-row gap-unit-md flex-grow min-h-0">

        {/* LEFT — Item List */}
        <div className="lg:w-2/3 flex flex-col bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="p-unit-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
            <h3 className="font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">inventory</span>
              Inventario de Artículos
            </h3>
            <span className="text-label-sm font-bold bg-primary/10 text-primary px-3 py-1 rounded-full">
              {filteredArticulos.length} Registrados
            </span>
          </div>

          <div className="flex-grow overflow-y-auto p-unit-md space-y-3">
            {loading ? (
              <p className="text-center text-on-surface-variant py-8">Cargando inventario...</p>
            ) : error ? (
              <div className="text-center py-12 text-error">
                <span className="material-symbols-outlined text-[48px] mb-2">error</span>
                <p>{error}</p>
              </div>
            ) : filteredArticulos.length === 0 ? (
              <div className="text-center py-12 opacity-60">
                <span className="material-symbols-outlined text-[48px] mb-2">inventory_2</span>
                <p>No hay artículos registrados con este filtro.</p>
              </div>
            ) : (
              filteredArticulos.map((item) => (
                <div
                  key={item.id}
                  onClick={() => { setSelectedItem(item); setActiveTab('info'); }}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedItem?.id === item.id
                      ? 'bg-primary-container/20 border-primary shadow-sm'
                      : 'bg-white border-outline-variant hover:border-outline hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-surface-container flex items-center justify-center rounded-lg border border-outline-variant/50 shrink-0">
                      <span className="material-symbols-outlined text-on-surface-variant opacity-70">{getTipoIcon(item.tipo)}</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-body-lg text-on-surface leading-tight">{item.nombre}</h4>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[10px] font-mono bg-surface-container-high px-1.5 py-0.5 rounded text-on-surface-variant border border-outline-variant">
                          {item.codigo_interno || 'N/A'}
                        </span>
                        <span className="text-[10px] font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
                          {TIPO_LABELS[item.tipo] || item.tipo}
                        </span>
                        <span className="text-xs text-on-surface-variant">
                          Stock: <span className="font-mono font-bold">{item.cantidad_stock} {item.unidad_medida}</span>
                        </span>
                        {item.lote && (
                          <span className="text-xs text-on-surface-variant truncate max-w-[120px]">Lote: {item.lote}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 sm:mt-0 flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${getEstadoColor(item.estado)}`}>
                      {item.estado.replace('_', ' ')}
                    </span>
                    {getDiasFaltantesBadge(item)}
                    {(userRole === 'admin' || userRole === 'director') && (
                      <button
                        onClick={(e) => handleAbrirEditar(item, e)}
                        className="p-2 text-on-surface-variant hover:bg-surface-container-high rounded-full transition-colors shrink-0"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* RIGHT — Detail Panel */}
        <div className="lg:w-1/3 flex flex-col bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="p-unit-md border-b border-outline-variant bg-surface-container-low">
            <h3 className="font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">info</span>
              Detalles del Artículo
            </h3>
          </div>

          {!selectedItem ? (
            <div className="flex-grow flex flex-col items-center justify-center text-center p-unit-lg gap-unit-sm opacity-60">
              <span className="material-symbols-outlined text-[64px] text-outline-variant">touch_app</span>
              <p className="text-body-sm font-medium text-on-surface-variant max-w-xs">Selecciona un artículo de la lista para ver su información, kardex y recetas.</p>
            </div>
          ) : (
            <div className="flex-grow flex flex-col overflow-hidden">
              {/* Tabs */}
              <div className="flex border-b border-outline-variant bg-surface-container-low">
                {(['info', 'kardex', ...(isSolucion(selectedItem.tipo) ? ['receta'] : []), ...(['reactivo', 'consumible', 'epp', 'vidrieria'].includes(selectedItem.tipo) ? ['foto'] : [])] as DetailTab[]).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-2.5 text-label-md font-bold transition-colors relative ${
                      activeTab === tab
                        ? 'text-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab === 'info' ? 'Info' : tab === 'kardex' ? 'Historial de Consumo' : tab === 'receta' ? 'Receta' : 'Foto'}
                    {activeTab === tab && (
                      <div className="absolute bottom-0 left-2 right-2 h-[3px] bg-primary rounded-full" />
                    )}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="flex-grow overflow-y-auto p-unit-md">

                {/* ========== INFO TAB ========== */}
                {activeTab === 'info' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="flex justify-between items-start">
                      <div>
                        <h2 className="text-title-lg font-bold text-on-surface leading-tight">{selectedItem.nombre}</h2>
                        <p className="text-label-md text-primary font-mono mt-1">{selectedItem.codigo_interno}</p>
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${getEstadoColor(selectedItem.estado)}`}>
                        {selectedItem.estado.replace('_', ' ').toUpperCase()}
                      </span>
                      {getDiasFaltantesBadge(selectedItem)}
                    </div>

                    <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 space-y-2">
                      {[
                        { label: 'Tipo', value: TIPO_LABELS[selectedItem.tipo] || selectedItem.tipo },
                        { label: 'Registrado por', value: usuariosList.find(u => u.id === selectedItem.registrado_por_id)?.nombre_completo || 'Desconocido' },
                        { label: 'Stock', value: `${selectedItem.cantidad_stock} ${selectedItem.unidad_medida}` },
                        { label: 'Lote', value: selectedItem.lote },
                        { label: 'Proveedor', value: selectedItem.proveedor },
                        { label: 'Ubicación', value: selectedItem.ubicacion },
                        { label: 'N° CAS', value: selectedItem.numero_cas },
                        ...(isSolucion(selectedItem.tipo) ? [
                          { label: 'Concentración', value: selectedItem.concentracion },
                          { label: 'Analista Preparador', value: selectedItem.analista_preparador },
                          { label: 'Ensayo Destinado', value: selectedItem.ensayo_destinado },
                          { label: 'Receta Modificada por', value: recetasData.length > 0 ? `${recetasData[0].creador?.nombre_completo || 'Desconocido'} el ${new Date((recetasData[0] as any).fecha_actualizacion || (recetasData[0] as any).created_at || new Date()).toLocaleDateString()}` : 'N/A' }
                        ] : []),
                        { label: 'Fecha Vencimiento', value: selectedItem.fecha_vencimiento ? new Date(selectedItem.fecha_vencimiento).toLocaleDateString() : null },
                        { label: 'Fecha Re-testeo', value: selectedItem.fecha_retesteo ? new Date(selectedItem.fecha_retesteo).toLocaleDateString() : null },
                      ].map((row, i) => (
                        <div key={i} className="flex justify-between border-b border-outline-variant/50 pb-1 last:border-b-0">
                          <span className="text-xs text-on-surface-variant font-bold">{row.label}</span>
                          <span className="text-xs font-mono text-right max-w-[55%] truncate">{row.value || 'N/A'}</span>
                        </div>
                      ))}
                    </div>

                    {selectedItem.notas && (
                      <div>
                        <h4 className="text-xs uppercase font-bold text-on-surface-variant mb-1">Notas</h4>
                        <div className="bg-white p-3 rounded-xl border border-outline-variant min-h-[60px] text-sm text-on-surface whitespace-pre-wrap">
                          {selectedItem.notas}
                        </div>
                      </div>
                    )}

                    {canDelete(selectedItem) && (
                      <button
                        onClick={handleEliminarArticulo}
                        disabled={isSubmitting}
                        className="w-full bg-error-container text-on-error-container font-bold py-2.5 rounded-xl border border-error hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-sm">delete_forever</span>
                        {isSubmitting ? 'Eliminando...' : 'Eliminar Artículo'}
                      </button>
                    )}
                  </div>
                )}

                {/* ========== FOTO TAB ========== */}
                {activeTab === 'foto' && (
                  <div className="animate-fade-in flex flex-col h-full items-center p-4">
                    {selectedItem.foto_url ? (
                      <div className="relative w-full max-w-sm rounded-xl overflow-hidden shadow-sm bg-white border border-outline-variant">
                        <img 
                          src={selectedItem.foto_url} 
                          alt={`Fotografía de ${selectedItem.nombre}`}
                          className="w-full h-auto object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center p-8 opacity-60">
                        <span className="material-symbols-outlined text-[48px] text-outline-variant mb-2">image_not_supported</span>
                        <p className="text-body-sm font-medium text-on-surface-variant">Este artículo no tiene fotografía.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* ========== KARDEX TAB ========== */}
                {activeTab === 'kardex' && (
                  <div className="space-y-4 animate-fade-in">
                    {selectedItem.tipo === 'esterilizacion' ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                        <p className="font-bold">Proceso de Esterilización (LOTE-EST-MMYY-XXX)</p>
                        <p className="mt-1">Los lotes de esterilización representan ciclos de autoclave para implementos reutilizables y no generan movimientos de descuento en Kardex.</p>
                      </div>
                    ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAbrirKardexModal()}
                        className="flex-1 bg-error-container text-on-error-container font-bold py-2 rounded-xl border border-error hover:opacity-90 transition-colors flex items-center justify-center gap-1.5 text-sm"
                      >
                        <span className="material-symbols-outlined text-sm">remove_circle</span>
                        Solicitar Salida de ITEM
                      </button>
                    </div>
                    )}

                    {kardexLoading ? (
                      <p className="text-center text-on-surface-variant py-6">Cargando movimientos...</p>
                    ) : kardexData.length === 0 ? (
                      <div className="text-center py-8 opacity-60">
                        <span className="material-symbols-outlined text-[40px] mb-2">receipt_long</span>
                        <p className="text-body-sm">No hay movimientos registrados.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {kardexData.map(mov => (
                          <div key={mov.id} className="bg-white p-3 rounded-xl border border-outline-variant space-y-1">
                            <div className="flex justify-between items-center">
                              {/* @ts-ignore */}
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                                mov.estado === 'aprobada'
                                  ? 'bg-status-success/10 text-status-success border-status-success'
                                  : mov.estado === 'rechazada'
                                  ? 'bg-error-container text-on-error-container border-error'
                                  : 'bg-status-warning/10 text-status-warning border-status-warning'
                              }`}>
                                {/* @ts-ignore */}
                                {mov.estado || 'pendiente'}
                              </span>
                              <span className="text-[10px] text-on-surface-variant font-mono">{mov.fecha} — {mov.hora}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-title-lg font-bold text-on-surface">
                                -{mov.cantidad} {selectedItem.unidad_medida}
                              </span>
                            </div>
                            {mov.proposito && (
                              <p className="text-[11px] text-on-surface-variant">
                                <span className="font-bold">Propósito:</span> {mov.proposito}
                              </p>
                            )}
                            <div className="flex gap-4 text-[10px] text-on-surface-variant">
                              <span>Solicitante: <span className="font-bold text-on-surface">{mov.solicitante?.nombre_completo || 'N/A'}</span></span>
                              <span>Aprobado por: <span className="font-bold text-on-surface">{mov.aprobador?.nombre_completo || 'Pendiente'}</span></span>
                            </div>
                            {/* @ts-ignore */}
                            {userRole === 'director' && mov.estado === 'pendiente' && (
                              <div className="flex gap-2 pt-1">
                                <button
                                  onClick={() => handleAprobarRechazarSalida(mov.id, true)}
                                  disabled={isSubmitting}
                                  className="flex-1 bg-status-success/10 text-status-success font-bold py-1.5 rounded-lg border border-status-success hover:bg-status-success/20 transition-colors text-xs flex items-center justify-center gap-1 disabled:opacity-50"
                                >
                                  <span className="material-symbols-outlined text-[14px]">check_circle</span>
                                  Aprobar
                                </button>
                                <button
                                  onClick={() => handleAprobarRechazarSalida(mov.id, false)}
                                  disabled={isSubmitting}
                                  className="flex-1 bg-error-container text-on-error-container font-bold py-1.5 rounded-lg border border-error hover:opacity-90 transition-colors text-xs flex items-center justify-center gap-1 disabled:opacity-50"
                                >
                                  <span className="material-symbols-outlined text-[14px]">cancel</span>
                                  Rechazar
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ========== RECETA TAB ========== */}
                {activeTab === 'receta' && isSolucion(selectedItem.tipo) && (
                  <div className="space-y-4 animate-fade-in">
                    {recetasLoading ? (
                      <p className="text-center text-on-surface-variant py-6">Cargando recetas...</p>
                    ) : (
                      <>
                        {recetasData.length > 0 ? (
                          <div className="space-y-3">
                            <h4 className={`text-xs uppercase font-bold flex items-center gap-1 ${
                              recetasData[0].estado === 'aprobada' ? 'text-status-success' : 
                              recetasData[0].estado === 'pendiente' ? 'text-status-warning' : 'text-error'
                            }`}>
                              <span className="material-symbols-outlined text-[14px]">
                                {recetasData[0].estado === 'aprobada' ? 'verified' : recetasData[0].estado === 'pendiente' ? 'hourglass_top' : 'block'}
                              </span>
                              {recetasData[0].estado === 'aprobada' ? 'Receta Aprobada' : recetasData[0].estado === 'pendiente' ? 'Pendiente de Aprobación' : 'Rechazada'}
                            </h4>
                            <div className={`p-3 rounded-xl border space-y-2 ${
                              recetasData[0].estado === 'aprobada' ? 'bg-status-success/10 border-status-success' : 
                              recetasData[0].estado === 'pendiente' ? 'bg-status-warning/10 border-status-warning' : 'bg-surface-container-high/50 border-outline-variant opacity-70'
                            }`}>
                              <div className="flex justify-between items-center">
                                <span className="font-bold text-body-sm text-on-surface">{recetasData[0].nombre}</span>
                                <span className="text-[10px] text-on-surface-variant">
                                  {recetasData[0].estado === 'aprobada' && recetasData[0].aprobador ? `Aprobada por: ${recetasData[0].aprobador.nombre_completo}` : 
                                   recetasData[0].creador ? `Creada por: ${recetasData[0].creador.nombre_completo}` : ''}
                                </span>
                              </div>
                              {recetasData[0].componentes && recetasData[0].componentes.length > 0 && (
                                <div className="space-y-1">
                                  {recetasData[0].componentes.map(comp => (
                                    <div key={comp.id} className="flex justify-between text-xs bg-white/70 px-2 py-1 rounded-lg">
                                      <span className="text-on-surface">{comp.nombre_componente}</span>
                                      <span className="font-mono font-bold">{comp.cantidad} {comp.unidad}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {recetasData[0].notas && (
                                <p className="text-[11px] text-on-surface-variant italic">{recetasData[0].notas}</p>
                              )}
                              {userRole === 'director' && recetasData[0].estado === 'pendiente' && (
                                <div className="flex gap-2 pt-1">
                                  <button
                                    onClick={() => handleAprobarReceta(recetasData[0].id, true)}
                                    disabled={isSubmitting}
                                    className="flex-1 bg-status-success/10 text-status-success font-bold py-1.5 rounded-lg border border-status-success hover:bg-status-success/20 transition-colors text-xs flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">check_circle</span>
                                    Aprobar
                                  </button>
                                  <button
                                    onClick={() => handleAprobarReceta(recetasData[0].id, false)}
                                    disabled={isSubmitting}
                                    className="flex-1 bg-error-container text-on-error-container font-bold py-1.5 rounded-lg border border-error hover:opacity-90 transition-colors text-xs flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">cancel</span>
                                    Rechazar
                                  </button>
                                </div>
                              )}
                            </div>
                            {(userRole === 'admin' || userRole === 'director') && (
                              <button
                                onClick={handleAbrirEditarReceta}
                                className="w-full border-2 border-dashed border-primary/40 hover:border-primary text-primary font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
                              >
                                <span className="material-symbols-outlined">edit</span>
                                Editar Receta
                              </button>
                            )}
                          </div>
                        ) : (
                          <>
                            {(userRole === 'admin' || userRole === 'director') && (
                              <button
                                onClick={handleAbrirRecetaModal}
                                className="w-full border-2 border-dashed border-primary/40 hover:border-primary text-primary font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
                              >
                                <span className="material-symbols-outlined">add_circle</span>
                                Crear Receta
                              </button>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
          </>
        ) : activeMainTab === 'retesteos' ? (
          <div className="space-y-6">
            <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/50">
              <h2 className="text-headline-sm font-bold text-on-surface mb-4">Registrar Nuevo Ensayo de Re-testeo</h2>
              <form onSubmit={handleSolicitarRetesteo} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Artículo (Reactivo/Solución)</label>
                    <select
                      value={retesteoFormArticulo}
                      onChange={e => setRetesteoFormArticulo(e.target.value)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary"
                    >
                      <option value="">Seleccione un artículo...</option>
                      {articulos
                        .filter(a => {
                          if (a.tipo !== 'reactivo' && a.tipo !== 'solucion_stock' && a.tipo !== 'solucion_estandar') return false;
                          if (!a.fecha_retesteo) return false;
                          const d = getDiasFaltantes(a);
                          return d !== null && d <= 3;
                        })
                        .map(a => (
                          <option key={a.id} value={a.id}>{a.nombre} (Lote: {a.lote || 'S/L'})</option>
                        ))}
                    </select>
                    {retesteoFormArticulo && (
                      <div className="mt-2 p-2 bg-surface-container-highest rounded text-xs text-on-surface-variant flex justify-between items-center">
                        <span><strong className="uppercase">Fecha de Re-testeo:</strong> {(() => {
                          const f = articulos.find(a => a.id === retesteoFormArticulo)?.fecha_retesteo;
                          if (!f) return '';
                          const [year, month, day] = f.split('-');
                          return `${day}/${month}/${year}`;
                        })()}</span>
                        <span><strong className="uppercase">Faltan:</strong> {(() => {
                          const article = articulos.find(a => a.id === retesteoFormArticulo)
                          if (!article) return ''
                          const df = getDiasFaltantes(article)
                          return df !== null ? (df < 0 ? `Vencido hace ${Math.abs(df)} días` : `${df} días`) : 'N/A'
                        })()}</span>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Fecha de Realización del Ensayo</label>
                    <input
                      type="date"
                      value={retesteoFormFecha}
                      onChange={e => setRetesteoFormFecha(e.target.value)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Analista que Ejecutó el Ensayo</label>
                    <select
                      value={retesteoFormEjecutor}
                      onChange={e => setRetesteoFormEjecutor(e.target.value)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      <option value="">ENSAYO REALIZADO POR MÍ</option>
                      {usuariosList.filter(u => u.rol.toLowerCase() === 'analista').map(u => (
                        <option key={u.id} value={u.id}>{u.nombre_completo} (Analista)</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Descripción del Proceso Realizado</label>
                  <textarea
                    value={retesteoFormDesc}
                    onChange={e => setRetesteoFormDesc(e.target.value)}
                    rows={4}
                    className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2 text-sm outline-none focus:border-primary"
                    placeholder="Describa los detalles del ensayo..."
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary-container text-on-primary font-bold px-5 py-2.5 rounded-xl transition-colors shadow-sm disabled:opacity-50">
                    Guardar Re-testeo (Enviar a Aprobación)
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-6">
              <h2 className="text-headline-sm font-bold text-on-surface mb-4">Historial de Re-testeos</h2>
              {retesteosLoading ? (
                <p className="text-sm text-on-surface-variant">Cargando...</p>
              ) : retesteos.length === 0 ? (
                <p className="text-sm text-on-surface-variant">No hay re-testeos registrados.</p>
              ) : (
                <div className="space-y-4">
                  {retesteos.map(ret => (
                    <div key={ret.id} className="p-4 border border-outline-variant/50 rounded-xl bg-surface-container-lowest flex flex-col md:flex-row gap-4 justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            ret.estado === 'pendiente' ? 'bg-status-warning/10 text-status-warning' :
                            ret.estado === 'aprobado' ? 'bg-status-success/10 text-status-success' :
                            'bg-error-container text-on-error-container'
                          }`}>
                            {ret.estado}
                          </span>
                          <span className="text-sm font-bold text-on-surface">{ret.articulo?.nombre}</span>
                          <span className="text-xs text-on-surface-variant bg-surface-container py-0.5 px-2 rounded-md">Lote: {ret.articulo?.lote || 'S/L'}</span>
                        </div>
                        <p className="text-sm text-on-surface">{ret.descripcion_proceso}</p>
                        <div className="text-[11px] text-on-surface-variant flex gap-4">
                          <span>Realizado: {new Date(ret.fecha_ensayo).toLocaleDateString()}</span>
                          <span>Por: {ret.solicitante?.nombre_completo}</span>
                          {ret.aprobador && <span>Revisado por: {ret.aprobador.nombre_completo}</span>}
                        </div>
                      </div>
                      
                      {ret.estado === 'pendiente' && (userRole === 'admin' || userRole === 'director') && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleAprobarRetesteo(ret.id, true, ret.inventario_id)}
                            className="bg-status-success/10 hover:bg-status-success/20 text-status-success border border-status-success/20 p-2 rounded-xl transition-colors font-bold text-sm flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[18px]">check_circle</span>
                            Aprobar
                          </button>
                          <button
                            onClick={() => handleAprobarRetesteo(ret.id, false, ret.inventario_id)}
                            className="bg-error-container hover:bg-error border border-error/20 p-2 rounded-xl transition-colors font-bold text-sm text-error hover:text-white flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[18px]">cancel</span>
                            Rechazar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeMainTab === 'preparaciones' ? (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/50">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-primary text-3xl bg-primary/10 p-2 rounded-xl">science</span>
                  <h2 className="text-headline-sm font-bold text-on-surface">Historial de Preparaciones</h2>
                </div>
                <div className="relative w-full md:w-96">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
                  <input
                    type="text"
                    placeholder="Buscar solución, analista o ensayo..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full bg-white border border-outline-variant rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  />
                </div>
              </div>
              <div className="bg-white rounded-xl border border-outline-variant/50 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse whitespace-nowrap">
                    <thead>
                      <tr className="bg-surface-container-lowest border-b border-outline-variant/50 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">
                        <th className="py-4 px-5 font-bold">Fecha</th>
                        <th className="py-4 px-5 font-bold">Solución</th>
                        <th className="py-4 px-5 font-bold">Tipo</th>
                        <th className="py-4 px-5 font-bold">Estado</th>
                        <th className="py-4 px-5 font-bold">Volumen</th>
                        <th className="py-4 px-5 font-bold">Analista Preparador</th>
                        <th className="py-4 px-5 font-bold">Ensayo Destinado</th>
                      </tr>
                    </thead>
                    <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/20">
                      {historialLoading ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-on-surface-variant">Cargando historial...</td>
                        </tr>
                      ) : historialPreparaciones
                        .filter(a =>
                          a.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                          (a.analista_preparador && a.analista_preparador.toLowerCase().includes(busqueda.toLowerCase())) ||
                          (a.ensayo_destinado && a.ensayo_destinado.toLowerCase().includes(busqueda.toLowerCase()))
                        )
                        .map(a => {
                          let estado = 'Vigente';
                          if (a.fecha_vencimiento) {
                            const hoy = new Date();
                            hoy.setHours(0, 0, 0, 0);
                            const fv = new Date(a.fecha_vencimiento + 'T00:00:00');
                            fv.setHours(0, 0, 0, 0);
                            if (fv.getTime() < hoy.getTime()) {
                              estado = 'Vencida';
                            }
                          }

                          return (
                          <tr 
                            key={a.id} 
                            className="hover:bg-surface-container-lowest/50 transition-colors group"
                          >
                            <td className="py-4 px-5">{new Date(a.created_at).toLocaleDateString()}</td>
                            <td className="py-4 px-5 font-bold text-on-surface">{a.nombre}</td>
                            <td className="py-4 px-5">
                              <span className="bg-primary/10 text-primary px-3 py-1.5 rounded-lg text-xs font-bold border border-primary/20">
                                {TIPO_LABELS[a.tipo] || a.tipo}
                              </span>
                            </td>
                            <td className="py-4 px-5">
                              <span className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${estado === 'Vigente' ? 'bg-status-success/10 text-status-success border-status-success/20' : 'bg-status-error/10 text-status-error border-status-error/20'}`}>
                                {estado}
                              </span>
                            </td>
                            <td className="py-4 px-5 font-mono bg-surface-container-lowest/50">{a.cantidad_stock} {a.unidad_medida}</td>
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-[16px] text-on-surface-variant group-hover:text-primary transition-colors">person</span>
                                {a.analista_preparador || <span className="text-on-surface-variant/50 italic">No registrado</span>}
                              </div>
                            </td>
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-[16px] text-on-surface-variant group-hover:text-primary transition-colors">biotech</span>
                                {a.ensayo_destinado || <span className="text-on-surface-variant/50 italic">No asignado</span>}
                              </div>
                            </td>
                          </tr>
                          )
                        })}
                      {!historialLoading && historialPreparaciones.filter(a =>
                          a.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                          (a.analista_preparador && a.analista_preparador.toLowerCase().includes(busqueda.toLowerCase())) ||
                          (a.ensayo_destinado && a.ensayo_destinado.toLowerCase().includes(busqueda.toLowerCase()))
                        ).length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-on-surface-variant">
                            <span className="material-symbols-outlined text-[48px] opacity-20 block mb-2">science</span>
                            No hay preparaciones registradas en el historial.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : activeMainTab === 'autorizaciones' && (userRole === 'admin' || userRole === 'director') ? (
          <div className="space-y-6 animate-fade-in">
            
            {/* Sub-tabs for Autorizaciones */}
            <div className="flex gap-4 border-b border-outline-variant">
              <button
                onClick={() => setActiveAutorizacionesTab('pendientes')}
                className={`font-bold pb-2 border-b-2 transition-colors flex items-center gap-2 ${activeAutorizacionesTab === 'pendientes' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
              >
                <span className="material-symbols-outlined text-[20px]">assignment_turned_in</span>
                Pendientes
              </button>
              <button
                onClick={() => setActiveAutorizacionesTab('historial')}
                className={`font-bold pb-2 border-b-2 transition-colors flex items-center gap-2 ${activeAutorizacionesTab === 'historial' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
              >
                <span className="material-symbols-outlined text-[20px]">history</span>
                Historial
              </button>
            </div>

            {activeAutorizacionesTab === 'pendientes' && (
              <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/50 w-full">
                <div className="flex items-center gap-3 mb-6">
                  <span className="material-symbols-outlined text-primary text-3xl bg-primary/10 p-2 rounded-xl">assignment_turned_in</span>
                  <h2 className="text-headline-sm font-bold text-on-surface">Autorización de Salidas Pendientes</h2>
                </div>
                
                <div className="bg-white rounded-xl border border-outline-variant/50 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse whitespace-nowrap">
                      <thead>
                        <tr className="bg-surface-container-lowest border-b border-outline-variant/50 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">
                          <th className="py-4 px-5 font-bold">Fecha / Hora</th>
                          <th className="py-4 px-5 font-bold">Artículo</th>
                          <th className="py-4 px-5 font-bold">Cantidad Solicitada</th>
                          <th className="py-4 px-5 font-bold">Propósito</th>
                          <th className="py-4 px-5 font-bold">Solicitante</th>
                          <th className="py-4 px-5 font-bold text-center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/20">
                        {salidasLoading ? (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-on-surface-variant">Cargando autorizaciones pendientes...</td>
                          </tr>
                        ) : salidasPendientes.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-on-surface-variant">
                              <span className="material-symbols-outlined text-[48px] opacity-20 block mb-2">assignment_turned_in</span>
                              No hay solicitudes de salida pendientes.
                            </td>
                          </tr>
                        ) : (
                          salidasPendientes.map(salida => (
                            <tr key={salida.id} className="hover:bg-surface-container-lowest/50 transition-colors group">
                              <td className="py-4 px-5">
                                {new Date(salida.fecha).toLocaleDateString()} <span className="text-on-surface-variant">{salida.hora}</span>
                              </td>
                              <td className="py-4 px-5">
                                <div className="font-bold text-on-surface">{salida.inventario?.nombre}</div>
                                <div className="text-xs text-on-surface-variant">Cod: {salida.inventario?.codigo_interno} • {TIPO_LABELS[salida.inventario?.tipo as keyof typeof TIPO_LABELS]}</div>
                              </td>
                              <td className="py-4 px-5 font-mono font-bold text-error">
                                -{salida.cantidad} {salida.inventario?.unidad_medida}
                              </td>
                              <td className="py-4 px-5 truncate max-w-[200px]" title={salida.proposito || 'N/A'}>
                                {salida.proposito || <span className="italic opacity-50">Sin especificar</span>}
                              </td>
                              <td className="py-4 px-5">
                                <div className="flex items-center gap-2">
                                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">person</span>
                                  {salida.solicitante?.nombre_completo || 'Desconocido'}
                                </div>
                              </td>
                              <td className="py-4 px-5">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    onClick={async () => {
                                      if (confirm('¿Aprobar esta salida de inventario? Esto descontará el stock.')) {
                                        setSalidasLoading(true)
                                        const res = await aprobarRechazarSalida(salida.id, userId, true)
                                        if (!res.success) alert(res.error)
                                        cargarSalidasPendientes()
                                        cargarHistorialSalidas()
                                        cargarDatos() // Refresca el inventario general
                                      }
                                    }}
                                    className="bg-status-success/10 hover:bg-status-success/20 text-status-success border border-status-success/20 p-2 rounded-xl transition-colors font-bold text-sm flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                                    Aprobar
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (confirm('¿Rechazar esta solicitud de salida?')) {
                                        setSalidasLoading(true)
                                        const res = await aprobarRechazarSalida(salida.id, userId, false)
                                        if (!res.success) alert(res.error)
                                        cargarSalidasPendientes()
                                        cargarHistorialSalidas()
                                      }
                                    }}
                                    className="bg-error-container hover:bg-error border border-error/20 p-2 rounded-xl transition-colors font-bold text-sm text-error hover:text-white flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[18px]">cancel</span>
                                    Rechazar
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeAutorizacionesTab === 'historial' && (
              <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant shadow-sm w-full">
                <h3 className="font-bold text-on-surface flex items-center gap-2 mb-6">
                  <span className="material-symbols-outlined text-primary text-3xl bg-primary/10 p-2 rounded-xl">history</span>
                  Historial de Salidas
                </h3>
                <div className="w-full">
                  {historialSalidasLoading ? (
                    <p className="text-center text-on-surface-variant py-8">Cargando historial...</p>
                  ) : historialSalidas.length === 0 ? (
                    <div className="text-center py-10 opacity-60">
                      <span className="material-symbols-outlined text-[48px] block mb-2 text-on-surface-variant">inbox</span>
                      <p className="text-on-surface-variant">No hay salidas procesadas aún.</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded-xl border border-outline-variant/50 overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse whitespace-nowrap">
                          <thead>
                            <tr className="bg-surface-container-lowest border-b border-outline-variant/50 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">
                              <th className="py-4 px-5 font-bold">Fecha / Hora</th>
                              <th className="py-4 px-5 font-bold">Artículo</th>
                              <th className="py-4 px-5 font-bold">Cantidad Solicitada</th>
                              <th className="py-4 px-5 font-bold">Propósito</th>
                              <th className="py-4 px-5 font-bold">Solicitante</th>
                              <th className="py-4 px-5 font-bold text-center">Estado</th>
                            </tr>
                          </thead>
                          <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/20">
                            {historialSalidas.map(salida => (
                              <tr key={salida.id} className="hover:bg-surface-container-lowest/50 transition-colors group">
                                <td className="py-4 px-5">
                                  {new Date(salida.fecha).toLocaleDateString()} <span className="text-on-surface-variant">{salida.hora}</span>
                                </td>
                                <td className="py-4 px-5">
                                  <div className="font-bold text-on-surface">{salida.inventario?.nombre}</div>
                                  <div className="text-xs text-on-surface-variant">Cod: {salida.inventario?.codigo_interno} • {TIPO_LABELS[salida.inventario?.tipo as keyof typeof TIPO_LABELS]}</div>
                                </td>
                                <td className="py-4 px-5 font-mono font-bold text-error">
                                  -{salida.cantidad} {salida.inventario?.unidad_medida}
                                </td>
                                <td className="py-4 px-5 truncate max-w-[200px]" title={salida.proposito || 'N/A'}>
                                  {salida.proposito || <span className="italic opacity-50">Sin especificar</span>}
                                </td>
                                <td className="py-4 px-5">
                                  <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">person</span>
                                    {salida.solicitante?.nombre_completo || 'Desconocido'}
                                  </div>
                                </td>
                                <td className="py-4 px-5 text-center">
                                  <div className="flex flex-col items-center justify-center gap-1">
                                    <span className={`text-[11px] font-bold px-3 py-1 rounded-full border uppercase tracking-wider ${salida.estado === 'aprobada' ? 'bg-status-success/10 text-status-success border-status-success/20' : 'bg-error-container/30 text-error border-error/20'}`}>
                                      {salida.estado}
                                    </span>
                                    {salida.aprobador && (
                                      <span className="text-[10px] text-on-surface-variant" title="Aprobado/Rechazado por">
                                        por {salida.aprobador.nombre_completo}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        ) : activeMainTab === 'controlados' ? (
          <LimsCrudModule
            collectionName="inventario_controlados"
            title="Sustancias Controladas y Control de Stock Mínimo / Máximo"
            subtitle="Libro de control de precursores químicos regulados (CCITE / Ministerio de Justicia), consumo mensual, gabinete bajo llave y umbrales críticos de reabastecimiento"
            isoClause="ISO/IEC 17025:2017 Numeral 6.4 & 6.6"
            createButtonLabel="Registrar Sustancia Controlada / Stock"
            fields={[
              { name: 'codigo', label: 'Código Control', required: true, placeholder: 'Ej. SCTL-001' },
              { name: 'sustancia', label: 'Sustancia Química / Reactivo Controlado', required: true, placeholder: 'Ej. Ácido Sulfúrico Concentrado 98% G.R. ACS' },
              { name: 'cas', label: 'Número CAS', required: true, placeholder: 'Ej. 7664-93-9' },
              { name: 'tipo_control', label: 'Régimen de Control / Alerta Stock', type: 'select', required: true, options: ['Precursor Controlado CCITE', 'Sustancia Peligrosa SGA Clase 8', 'Material de Referencia Certificado (MRC)', 'Alerta Stock Mínimo Crítico'] },
              { name: 'uso_analitico', label: 'Uso Analítico Exclusivo', required: true, placeholder: 'Ej. Digestión DQO (SM 5220 D) y Preservación de Muestras' },
              { name: 'lote', label: 'Lote del Fabricante', required: true, placeholder: 'Ej. K54129883' },
              { name: 'stock_disponible_ml', label: 'Stock Disponible Actual (mL o g / Mín-Máx)', required: true, placeholder: 'Ej. 4,250 mL (Mín: 1,000 / Máx: 10,000)' },
              { name: 'consumo_mes_ml', label: 'Consumo Reportado del Mes (mL o g)', required: true, placeholder: 'Ej. 620 mL' },
              { name: 'ubicacion_segura', label: 'Ubicación de Custodia Segura', required: true, placeholder: 'Ej. Gabinete Ácidos Corrosivos #1 (Bajo Llave)' },
              { name: 'responsable_custodia', label: 'Responsable de Custodia (SICOQ)', required: true, placeholder: 'Ej. Qco. Carlos Andrés Mejía' },
              { name: 'estado', label: 'Estado de Stock y Custodia', type: 'select', required: true, options: ['Stock Óptimo (Auditado)', 'Alerta Stock Mínimo', 'En Trámite Cupo CCITE', 'Agotado / Cuarentena'] },
            ]}
            columns={[
              { key: 'codigo', label: 'Código' },
              { key: 'sustancia', label: 'Sustancia / Reactivo' },
              { key: 'cas', label: 'CAS' },
              { key: 'tipo_control', label: 'Tipo Control' },
              { key: 'uso_analitico', label: 'Uso Analítico' },
              { key: 'lote', label: 'Lote' },
              { key: 'stock_disponible_ml', label: 'Stock Actual (Mín/Máx)' },
              { key: 'consumo_mes_ml', label: 'Consumo Mes' },
              { key: 'ubicacion_segura', label: 'Ubicación Custodia' },
            ]}
          />
        ) : null}

      {/* ==================== MODAL: CREAR/EDITAR ARTÍCULO ==================== */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[95vh] animate-scale-up">

            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">inventory</span>
                <h4 className="font-bold text-on-surface">
                  {editingItem ? `Editar: ${editingItem.codigo_interno}` : 'Registrar Nuevo Artículo'}
                </h4>
              </div>
              <button onClick={handleCancelarArticulo} className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleGuardarArticulo} className="flex-grow overflow-y-auto p-unit-lg space-y-4">

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Nombre *</label>
                  <input type="text" value={formNombre} onChange={e => setFormNombre(e.target.value)} required className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Ácido Clorhídrico" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Tipo (Genera LOTE-SIGLA-MMYY-XXX)</label>
                  <select
                    value={formTipo}
                    onChange={e => {
                      const nextTipo = e.target.value
                      setFormTipo(nextTipo)
                      if (nextTipo === 'esterilizacion') {
                        setFormUnidad('proceso')
                        setFormCantidad(0)
                      }
                    }}
                    className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary"
                  >
                    <option value="reactivo">Reactivo (REA)</option>
                    <option value="solucion_stock">Solución Stock (SOL)</option>
                    <option value="solucion_estandar">Solución Estándar (SOL)</option>
                    <option value="consumible">Consumible (CNS)</option>
                    <option value="epp">EPP (EPP)</option>
                    <option value="vidreria">Vidriería (VID)</option>
                    <option value="instrumento">Instrumento (INS)</option>
                    <option value="esterilizacion">Esterilización de Implementos (EST — Sin Kardex)</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-surface-container-low rounded-xl border border-outline-variant/50">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Cantidad Stock</label>
                  <input type="number" min="0" step="any" value={formCantidad} onChange={e => setFormCantidad(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none font-mono" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Unidad de Medida</label>
                  <select value={formUnidad} onChange={e => setFormUnidad(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none">
                    {UNIDADES.map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Stock Mínimo</label>
                  <input type="number" min="0" step="any" value={formStockMinimo} onChange={e => setFormStockMinimo(Number(e.target.value))} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Lote</label>
                  <input type="text" value={formLote} onChange={e => setFormLote(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="N° de lote" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">N° CAS</label>
                  <input type="text" value={formNumeroCas} onChange={e => setFormNumeroCas(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. 7647-01-0" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">
                    Fecha de Vencimiento {isSolucion(formTipo) && <span className="text-error">*</span>}
                  </label>
                  <input type="date" required={isSolucion(formTipo)} value={formVencimiento} onChange={e => setFormVencimiento(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Fecha de Re-testeo</label>
                  <input type="date" value={formRetesteo} onChange={e => setFormRetesteo(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 relative">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Proveedor</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={formProveedor}
                      onChange={e => {
                        setFormProveedor(e.target.value)
                        setShowProveedorDropdown(true)
                      }}
                      onFocus={() => setShowProveedorDropdown(true)}
                      onBlur={() => setTimeout(() => setShowProveedorDropdown(false), 200)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary pr-10"
                      placeholder="Escribe o selecciona..."
                    />
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none">arrow_drop_down</span>
                  </div>
                  {showProveedorDropdown && proveedoresUnicos.filter(p => p.toLowerCase().includes(formProveedor.toLowerCase())).length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-outline-variant rounded-xl shadow-lg z-50 max-h-40 overflow-y-auto">
                      {proveedoresUnicos
                        .filter(p => p.toLowerCase().includes(formProveedor.toLowerCase()))
                        .map(prov => (
                          <button
                            key={prov}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setFormProveedor(prov)
                              setShowProveedorDropdown(false)
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 hover:text-primary transition-colors flex items-center gap-2 border-b border-outline-variant/20 last:border-b-0"
                          >
                            <span className="material-symbols-outlined text-[16px] text-primary/60">history</span>
                            {prov}
                          </button>
                        ))
                      }
                    </div>
                  )}
                  {proveedoresUnicos.length > 0 && (
                    <p className="text-[10px] text-on-surface-variant mt-0.5">💡 {proveedoresUnicos.length} proveedor(es) registrado(s).</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Ubicación</label>
                  <input type="text" value={formUbicacion} onChange={e => setFormUbicacion(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Estante A-3" />
                </div>
              </div>

              {(formTipo === 'solucion_stock' || formTipo === 'solucion_estandar') && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-primary/5 rounded-xl border border-primary/20">
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-primary">Concentración</label>
                    <input type="text" value={formConcentracion} onChange={e => setFormConcentracion(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2 text-sm outline-none focus:border-primary" placeholder="Ej. 0.1 M, 1000 ppm" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-primary">Analista Preparador</label>
                    <select value={formAnalistaPreparador} onChange={e => setFormAnalistaPreparador(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none focus:border-primary">
                      <option value="">Seleccione un analista...</option>
                      <option value="PREPARADO POR MÍ">PREPARADO POR MÍ</option>
                      {usuariosList.filter(u => u.rol === 'analista' || u.rol === 'coordinador').map(u => (
                        <option key={u.id} value={u.nombre_completo}>{u.nombre_completo}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-primary">Ensayo Destinado</label>
                    <select value={formEnsayoDestinado} onChange={e => setFormEnsayoDestinado(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none focus:border-primary">
                      <option value="">Seleccione un ensayo...</option>
                      {ensayosList.map(ensayo => (
                        <option key={ensayo.id} value={ensayo.nombre}>{ensayo.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Notas</label>
                  <textarea value={formNotas} onChange={e => setFormNotas(e.target.value)} rows={2} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary resize-none" placeholder="Observaciones adicionales..." />
                </div>
                {['reactivo', 'consumible', 'epp', 'vidrieria'].includes(formTipo) && 
                  (!editingItem || (userRole === 'admin' || userRole === 'director')) && (
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Fotografía del Artículo</label>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={e => {
                        if (e.target.files && e.target.files.length > 0) {
                          setFotoFile(e.target.files[0])
                        } else {
                          setFotoFile(null)
                        }
                      }} 
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2 text-sm outline-none file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-primary/10 file:text-primary hover:file:bg-primary/20" 
                    />
                    {editingItem && editingItem.foto_url && !fotoFile && (
                      <p className="text-xs text-on-surface-variant mt-1 italic">
                        Este artículo ya tiene una foto subida. Subir una nueva la reemplazará.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button type="button" onClick={handleCancelarArticulo} className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2">
                  {isSubmitting ? 'Guardando...' : 'Guardar Artículo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: REGISTRAR MOVIMIENTO KARDEX ==================== */}
      {kardexModalOpen && selectedItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[90vh] animate-scale-up">

            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-error">
                  remove_circle
                </span>
                <h4 className="font-bold text-on-surface">
                  Solicitar Salida de ITEM
                </h4>
              </div>
              <button onClick={handleCancelarKardex} className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleGuardarMovimiento} className="flex-grow overflow-y-auto p-unit-lg space-y-4">

              <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 text-center">
                <p className="text-body-sm text-on-surface-variant">Artículo:</p>
                <p className="font-bold text-on-surface">{selectedItem.nombre}</p>
                <p className="text-[10px] font-mono text-primary">{selectedItem.codigo_interno} — Stock actual: {selectedItem.cantidad_stock} {selectedItem.unidad_medida}</p>
              </div>

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Cantidad</label>
                <input type="number" min="0.01" step="any" value={kfCantidad || ''} onChange={e => setKfCantidad(Number(e.target.value))} required className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary font-mono" placeholder="0" />
              </div>

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Propósito</label>
                <input type="text" value={kfProposito} onChange={e => setKfProposito(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Análisis de muestra M-045" />
              </div>

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Solicitante</label>
                <select value={kfSolicitanteId} onChange={e => setKfSolicitanteId(e.target.value)} required className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary">
                  <option value="">Seleccionar solicitante...</option>
                  {usuariosList.map(u => (
                    <option key={u.id} value={u.id}>{u.nombre_completo} ({u.rol})</option>
                  ))}
                </select>
              </div>



              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button type="button" onClick={handleCancelarKardex} className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="bg-error hover:bg-error-container text-white hover:text-on-error-container text-sm font-bold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2">
                  {isSubmitting ? 'Guardando...' : 'Solicitar Salida de ITEM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CREAR RECETA ==================== */}
      {recetaModalOpen && selectedItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[95vh] animate-scale-up">

            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">receipt</span>
                <h4 className="font-bold text-on-surface">Crear Receta para {selectedItem.nombre}</h4>
              </div>
              <button onClick={handleCancelarReceta} className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleGuardarReceta} className="flex-grow overflow-y-auto p-unit-lg space-y-4">

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Nombre de la Receta *</label>
                <input type="text" value={rfNombre} onChange={e => setRfNombre(e.target.value)} required className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Preparación HCl 0.1M" />
              </div>

              {/* Components */}
              <div className="space-y-2">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Componentes</label>
                <datalist id="reactivos-list">
                  {articulos.filter(item => item.tipo === 'reactivo').map(item => (
                    <option key={item.id} value={item.nombre} />
                  ))}
                </datalist>
                <div className="space-y-2">
                  {rfComponentes.map((comp, index) => (
                    <div key={index} className="flex gap-2 items-start bg-surface-container-low p-3 rounded-xl border border-outline-variant/50 relative">
                      <div className="flex-grow space-y-1 relative">
                        <input
                          type="text"
                          value={comp.nombre}
                          onChange={e => handleComponenteChange(index, 'nombre', e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              if (comp.nombre.trim() !== '') handleAddComponenteRow()
                            }
                          }}
                          list="reactivos-list"
                          className="w-full bg-white border border-outline-variant rounded-lg px-3 py-2 text-sm outline-none focus:border-primary"
                          placeholder="Nombre del componente"
                        />
                      </div>
                      <div className="w-20 space-y-1">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={comp.cantidad || ''}
                          onChange={e => handleComponenteChange(index, 'cantidad', Number(e.target.value))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              if (comp.nombre.trim() !== '') handleAddComponenteRow()
                            }
                          }}
                          className="w-full bg-white border border-outline-variant rounded-lg px-2 py-2 text-sm outline-none focus:border-primary font-mono"
                          placeholder="Cant."
                        />
                      </div>
                      <div className="w-20 space-y-1">
                        <select
                          value={comp.unidad}
                          onChange={e => handleComponenteChange(index, 'unidad', e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              if (comp.nombre.trim() !== '') handleAddComponenteRow()
                            }
                          }}
                          className="w-full bg-white border border-outline-variant rounded-lg px-1 py-2 text-sm outline-none"
                        >
                          {UNIDADES.map(u => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      {rfComponentes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveComponenteRow(index)}
                          className="p-1.5 text-error hover:bg-error-container rounded-full transition-colors shrink-0 mt-0.5"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleAddComponenteRow}
                  className="w-full border border-dashed border-primary/40 hover:border-primary text-primary font-bold py-2 rounded-xl transition-colors flex items-center justify-center gap-1.5 text-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  Agregar Componente
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Notas</label>
                <textarea value={rfNotas} onChange={e => setRfNotas(e.target.value)} rows={2} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary resize-none" placeholder="Instrucciones de preparación, observaciones..." />
              </div>

              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button type="button" onClick={handleCancelarReceta} className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2">
                  {isSubmitting ? 'Guardando...' : 'Crear Receta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
