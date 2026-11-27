'use server'

import { createClient } from '@/utils/supabase/server'

/**
 * Obtiene las muestras que tienen resultados aprobados para generar el informe.
 */
export async function getMuestrasParaReporte() {
  const supabase = await createClient()

  // Muestras que tengan estado aprobada = true
  const { data, error } = await supabase
    .from('muestras')
    .select(`
      *,
      estaciones_monitoreo (id, nombre, latitud, longitud, tipo_matriz),
      clientes (id, nombre_empresa, nit, direccion, telefono, email, contacto),
      usuarios!muestras_analista_id_fkey (id, nombre_completo, rol)
    `)
    .eq('aprobada', true)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al obtener muestras para reporte:', error)
    return []
  }

  return data || []
}
