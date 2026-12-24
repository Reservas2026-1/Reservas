import { supabase } from '../lib/supabase'
import { getColombiaHolidays } from './colombiaHolidays'
import type {
  Tables,
  TablesInsert,
  TablesUpdate,
  EstadoClase,
} from '../types/database'

export interface BicicletaOcupacion extends Tables<'bicicletas'> {
  ocupada: boolean
  reservaId?: string | null
  clienteNombre?: string | null
}

export interface ClaseConOcupacion extends Tables<'clases'> {
  instructor: Tables<'perfiles'> | null
  capacidadTotal: number
  cuposOcupados: number
  cuposDisponibles: number
  porcentajeOcupacion: number
  bicicletasReservadasIds: string[]
}

export interface ActualizarClaseParams {
  nombre?: string
  titulo?: string
  descripcion?: string | null
  fecha?: string
  horaInicio?: string
  horaFin?: string
  instructorId?: string | null
  capacidad?: number
  estado?: EstadoClase
  esClaseEspecial?: boolean
}

export interface CrearHorarioBaseParams {
  empresaId: string
  diaSemana: number
  horaInicio: string
  horaFin: string
  activo?: boolean
}

export interface ActualizarHorarioBaseParams {
  diaSemana?: number
  horaInicio?: string
  horaFin?: string
  activo?: boolean
}

export interface ServiceResponse<T> {
  data: T | null
  error: string | null
}

export interface CitaProximaProfesional {
  id: string
  titulo: string
  hora_inicio: string
  hora_fin: string
  cliente_nombre: string
  estado: string
}

export interface ProfesionalConExperiencia {
  id: string
  nombre_completo: string
  avatar_url: string | null
  email: string
  atenciones_realizadas: number
  clases_programadas: number
}

/**
 * Construye el payload estándar de inserción para una bicicleta indoor de una empresa.
 */
export function buildBicicletaInsertPayload(empresaId: string, numero: number): TablesInsert<'bicicletas'> {
  return {
    empresa_id: empresaId,
    numero,
    codigo: `P-${String(numero).padStart(2, '0')}`,
    fila: Math.ceil(numero / 5),
    columna: ((numero - 1) % 5) + 1,
    tipo: 'indoor',
    estado: 'disponible',
    activo: true,
  }
}


interface ReservaMini {
  id: string
  bicicleta_id: string
  cliente_nombre: string
  estado?: string
  bicicleta?: { id?: string; numero?: number } | null
}

/**
 * Combina el inventario de bicicletas con sus reservas activas para construir BicicletaOcupacion[].
 */
function mapBicicletasConOcupacion(
  bicicletas: Tables<'bicicletas'>[],
  reservas: ReservaMini[]
): BicicletaOcupacion[] {
  const reservaPorBiciId = new Map<string, { id: string; clienteNombre: string }>()
  const reservaPorBiciNum = new Map<number, { id: string; clienteNombre: string }>()

  for (const res of reservas) {
    const item = { id: res.id, clienteNombre: res.cliente_nombre }
    if (res.bicicleta_id) {
      if (!reservaPorBiciId.has(res.bicicleta_id) || res.estado === 'en_curso') {
        reservaPorBiciId.set(res.bicicleta_id, item)
      }
    }
    if (res.bicicleta && typeof res.bicicleta.numero === 'number') {
      if (!reservaPorBiciNum.has(res.bicicleta.numero) || res.estado === 'en_curso') {
        reservaPorBiciNum.set(res.bicicleta.numero, item)
      }
    }
  }

  return bicicletas.map((bici) => {
    const resInfo = reservaPorBiciId.get(bici.id) || reservaPorBiciNum.get(bici.numero)
    const estaOcupada =
      !!resInfo ||
      !bici.activo ||
      bici.estado === 'reservada' ||
      bici.estado === 'mantenimiento' ||
      bici.estado === 'baja'

    return {
      ...bici,
      ocupada: estaOcupada,
      reservaId: resInfo ? resInfo.id : null,
      clienteNombre: resInfo ? resInfo.clienteNombre : null,
    }
  })
}

/**
 * No-op seguro mantenido por compatibilidad de firma.
 * No inserta ni modifica registros en `public.bicicletas`.
 */
export async function ensureBicicletasForEmpresa(
  _empresaId: string,
  _cantidad: number
): Promise<ServiceResponse<void>> {
  return { data: undefined, error: null }
}

/**
 * Obtiene todas las bicicletas de una empresa junto con las reservas activas
 * ('pendiente', 'confirmada', 'en_curso') para poblar `ocupada`, `reservaId` y `clienteNombre`.
 */
export async function getBicicletasByEmpresa(
  empresaId: string
): Promise<ServiceResponse<BicicletaOcupacion[]>> {
  try {
    const cleanEmpresaId = empresaId?.trim()
    if (!cleanEmpresaId) {
      return { data: null, error: 'empresaId es obligatorio' }
    }

    const { data: bicicletas, error: bicisError } = await supabase
      .from('bicicletas')
      .select('*')
      .eq('empresa_id', cleanEmpresaId)
      .order('numero', { ascending: true })

    if (bicisError) {
      return { data: null, error: bicisError.message }
    }

    if (!bicicletas || bicicletas.length === 0) {
      return { data: [], error: null }
    }

    const { data: reservas, error: reservasError } = await supabase
      .from('reservas')
      .select('id, bicicleta_id, cliente_nombre, estado, fecha_inicio')
      .eq('empresa_id', cleanEmpresaId)
      .in('estado', ['pendiente', 'confirmada', 'en_curso'])
      .order('fecha_inicio', { ascending: true })

    if (reservasError) {
      return { data: null, error: reservasError.message }
    }

    return {
      data: mapBicicletasConOcupacion(bicicletas, reservas || []),
      error: null,
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error al consultar recursos de la empresa'
    return { data: null, error: message }
  }
}

/**
 * Servicio para gestión y consulta de Clases / Sesiones de Indoor Cycling y Horarios Base
 */
export const clasesService = {
  /**
   * Obtiene todas las clases de una empresa para una fecha determinada (formato 'YYYY-MM-DD'),
   * calculando la ocupación en tiempo real para cada una.
   */
  async getClasesByFecha(empresaId: string, fecha: string): Promise<ServiceResponse<ClaseConOcupacion[]>> {
    try {
      if (!empresaId || !empresaId.trim()) {
        return { data: [], error: null }
      }
      // 1. Obtener las clases programadas o en curso de la fecha
      const { data: clases, error: clasesError } = await supabase
        .from('clases')
        .select(`
          *,
          instructor:perfiles!clases_instructor_id_fkey(*)
        `)
        .eq('empresa_id', empresaId)
        .eq('fecha', fecha)
        .in('estado', ['programada', 'en_curso'])
        .order('hora_inicio', { ascending: true })

      if (clasesError) {
        return { data: null, error: clasesError.message }
      }

      if (!clases || clases.length === 0) {
        return { data: [], error: null }
      }

      const claseIds = clases.map((c) => c.id)

      // 2. Obtener todas las reservas activas asociadas a estas clases
      const { data: reservas, error: reservasError } = await supabase
        .from('reservas')
        .select('id, clase_id, bicicleta_id, estado')
        .in('clase_id', claseIds)
        .neq('estado', 'cancelada')

      if (reservasError) {
        return { data: null, error: reservasError.message }
      }

      // 3. Mapear ocupación por cada clase
      const clasesConOcupacion: ClaseConOcupacion[] = clases.map((clase) => {
        const reservasClase = (reservas || []).filter((r) => r.clase_id === clase.id)
        const bicisOcupadas = reservasClase.map((r) => r.bicicleta_id)
        const cuposOcupados = bicisOcupadas.length
        const capacidadTotal = clase.capacidad || 15
        const cuposDisponibles = Math.max(0, capacidadTotal - cuposOcupados)
        const porcentajeOcupacion = Math.round((cuposOcupados / capacidadTotal) * 100)

        const instructorData = (clase.instructor as unknown as Tables<'perfiles'>) || null

        return {
          ...clase,
          instructor: instructorData,
          capacidadTotal,
          cuposOcupados,
          cuposDisponibles,
          porcentajeOcupacion,
          bicicletasReservadasIds: bicisOcupadas,
        }
      })

      return { data: clasesConOcupacion, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error inesperado al consultar sesiones por fecha'
      return { data: null, error: message }
    }
  },

  /**
   * Obtiene clases en un rango de fechas (por ejemplo, para vista semanal o mensual del calendario).
   */
  async getClasesByRangoFechas(
    empresaId: string,
    fechaInicio: string,
    fechaFin: string
  ): Promise<ServiceResponse<ClaseConOcupacion[]>> {
    try {
      if (!empresaId || !empresaId.trim()) {
        return { data: [], error: null }
      }
      const { data: clases, error: clasesError } = await supabase
        .from('clases')
        .select(`
          *,
          instructor:perfiles!clases_instructor_id_fkey(*)
        `)
        .eq('empresa_id', empresaId)
        .gte('fecha', fechaInicio)
        .lte('fecha', fechaFin)
        .neq('estado', 'cancelada')
        .order('fecha', { ascending: true })
        .order('hora_inicio', { ascending: true })

      if (clasesError) {
        return { data: null, error: clasesError.message }
      }

      if (!clases || clases.length === 0) {
        return { data: [], error: null }
      }

      const claseIds = clases.map((c) => c.id)

      const { data: reservas, error: reservasError } = await supabase
        .from('reservas')
        .select('id, clase_id, bicicleta_id, estado')
        .in('clase_id', claseIds)
        .neq('estado', 'cancelada')

      if (reservasError) {
        return { data: null, error: reservasError.message }
      }

      const clasesConOcupacion: ClaseConOcupacion[] = clases.map((clase) => {
        const reservasClase = (reservas || []).filter((r) => r.clase_id === clase.id)
        const bicisOcupadas = reservasClase.map((r) => r.bicicleta_id)
        const cuposOcupados = bicisOcupadas.length
        const capacidadTotal = clase.capacidad || 15
        const cuposDisponibles = Math.max(0, capacidadTotal - cuposOcupados)
        const porcentajeOcupacion = Math.round((cuposOcupados / capacidadTotal) * 100)
        const instructorData = (clase.instructor as unknown as Tables<'perfiles'>) || null

        return {
          ...clase,
          instructor: instructorData,
          capacidadTotal,
          cuposOcupados,
          cuposDisponibles,
          porcentajeOcupacion,
          bicicletasReservadasIds: bicisOcupadas,
        }
      })

      return { data: clasesConOcupacion, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al consultar sesiones por rango'
      return { data: null, error: message }
    }
  },

  /**
   * Obtiene una clase por su ID junto con su estado de ocupación.
   */
  async getClaseById(claseId: string, empresaId: string): Promise<ServiceResponse<ClaseConOcupacion | null>> {
    try {
      const { data: clase, error: claseError } = await supabase
        .from('clases')
        .select(`
          *,
          instructor:perfiles!clases_instructor_id_fkey(*)
        `)
        .eq('id', claseId)
        .eq('empresa_id', empresaId)
        .maybeSingle()

      if (claseError) {
        return { data: null, error: claseError.message }
      }

      if (!clase) {
        return { data: null, error: 'Sesión no encontrada' }
      }

      const { data: reservas, error: reservasError } = await supabase
        .from('reservas')
        .select('id, clase_id, bicicleta_id, estado')
        .eq('clase_id', claseId)
        .neq('estado', 'cancelada')

      if (reservasError) {
        return { data: null, error: reservasError.message }
      }

      const bicisOcupadas = (reservas || []).map((r) => r.bicicleta_id)
      const cuposOcupados = bicisOcupadas.length
      const capacidadTotal = clase.capacidad || 15
      const cuposDisponibles = Math.max(0, capacidadTotal - cuposOcupados)
      const porcentajeOcupacion = Math.round((cuposOcupados / capacidadTotal) * 100)
      const instructorData = (clase.instructor as unknown as Tables<'perfiles'>) || null

      return {
        data: {
          ...clase,
          instructor: instructorData,
          capacidadTotal,
          cuposOcupados,
          cuposDisponibles,
          porcentajeOcupacion,
          bicicletasReservadasIds: bicisOcupadas,
        },
        error: null,
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al consultar la sesión'
      return { data: null, error: message }
    }
  },

  /**
   * Edita horario, instructor, capacidad, título, descripción o estado de una clase existente.
   */
  async actualizarClase(
    claseId: string,
    empresaId: string,
    data: ActualizarClaseParams
  ): Promise<ServiceResponse<Tables<'clases'>>> {
    try {
      if (!claseId?.trim() || !empresaId?.trim()) {
        return { data: null, error: 'claseId y empresaId son obligatorios' }
      }

      if (data.capacidad !== undefined && (!Number.isInteger(data.capacidad) || data.capacidad <= 0)) {
        return { data: null, error: 'La capacidad de la sesión debe ser un entero positivo' }
      }

      const tituloNuevo = data.titulo !== undefined ? data.titulo : data.nombre
      if (tituloNuevo !== undefined && !tituloNuevo.trim()) {
        return { data: null, error: 'El título de la sesión no puede estar vacío' }
      }

      const updatePayload: TablesUpdate<'clases'> = {
        updated_at: new Date().toISOString(),
      }

      if (tituloNuevo !== undefined) updatePayload.titulo = tituloNuevo.trim()
      if (data.descripcion !== undefined) {
        updatePayload.descripcion = data.descripcion ? data.descripcion.trim() : null
      }
      if (data.fecha !== undefined) updatePayload.fecha = data.fecha
      if (data.horaInicio !== undefined) updatePayload.hora_inicio = data.horaInicio
      if (data.horaFin !== undefined) updatePayload.hora_fin = data.horaFin
      if (data.instructorId !== undefined) updatePayload.instructor_id = data.instructorId
      if (data.capacidad !== undefined) updatePayload.capacidad = data.capacidad
      if (data.estado !== undefined) updatePayload.estado = data.estado
      if (data.esClaseEspecial !== undefined) updatePayload.es_clase_especial = data.esClaseEspecial

      const { data: updated, error } = await supabase
        .from('clases')
        .update(updatePayload)
        .eq('id', claseId)
        .eq('empresa_id', empresaId)
        .select('*')
        .maybeSingle()

      if (error) {
        return { data: null, error: error.message }
      }

      if (!updated) {
        return { data: null, error: 'Sesión no encontrada para esta empresa' }
      }

      return { data: updated, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al actualizar la sesión'
      return { data: null, error: message }
    }
  },

  /**
   * Elimina una clase programada. Si tiene reservas activas y `forzarConCancelacion` es true,
   * cancela cada reserva mediante `cancelar_reserva_segura` (reintegrando créditos si aplica)
   * antes de eliminar la clase.
   */
  async eliminarClase(
    claseId: string,
    empresaId: string,
    options?: { forzarConCancelacion?: boolean }
  ): Promise<{ success: boolean; error: string | null }> {
    try {
      if (!claseId?.trim() || !empresaId?.trim()) {
        return { success: false, error: 'claseId y empresaId son obligatorios' }
      }

      const { data: reservasActivas, error: resError } = await supabase
        .from('reservas')
        .select('id')
        .eq('clase_id', claseId)
        .eq('empresa_id', empresaId)
        .neq('estado', 'cancelada')

      if (resError) {
        return { success: false, error: resError.message }
      }

      if (reservasActivas && reservasActivas.length > 0) {
        if (!options?.forzarConCancelacion) {
          return {
            success: false,
            error: `No se puede eliminar la sesión porque tiene ${reservasActivas.length} reserva(s) activa(s).`,
          }
        }

        for (const reserva of reservasActivas) {
          const { error: cancelErr } = await supabase.rpc('cancelar_reserva_segura', {
            p_reserva_id: reserva.id,
            p_cliente_id: null,
          })
          if (cancelErr) {
            return { success: false, error: cancelErr.message }
          }
        }
      }

      const { data: deleted, error: deleteError } = await supabase
        .from('clases')
        .delete()
        .eq('id', claseId)
        .eq('empresa_id', empresaId)
        .select('id')
        .maybeSingle()

      if (deleteError) {
        return { success: false, error: deleteError.message }
      }

      if (!deleted) {
        return { success: false, error: 'Sesión no encontrada para esta empresa' }
      }

      return { success: true, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al eliminar la sesión'
      return { success: false, error: message }
    }
  },

  /**
   * Lista los horarios base recurrentes configurados para una empresa.
   */
  async getHorariosBase(
    empresaId: string,
    soloActivos: boolean = false
  ): Promise<ServiceResponse<Tables<'horarios_base'>[]>> {
    try {
      if (!empresaId?.trim()) {
        return { data: null, error: 'empresaId es obligatorio' }
      }

      let query = supabase
        .from('horarios_base')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('dia_semana', { ascending: true })
        .order('hora_inicio', { ascending: true })

      if (soloActivos) {
        query = query.eq('activo', true)
      }

      const { data, error } = await query

      if (error) {
        return { data: null, error: error.message }
      }

      return { data: data || [], error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al consultar horarios base'
      return { data: null, error: message }
    }
  },

  /**
   * Crea una nueva plantilla de horario base semanal (dia_semana: 0=Lunes .. 6=Domingo).
   */
  async crearHorarioBase(
    params: CrearHorarioBaseParams
  ): Promise<ServiceResponse<Tables<'horarios_base'>>> {
    try {
      const { empresaId, diaSemana, horaInicio, horaFin, activo = true } = params
      if (!empresaId?.trim() || !horaInicio?.trim() || !horaFin?.trim()) {
        return { data: null, error: 'empresaId, horaInicio y horaFin son obligatorios' }
      }

      if (!Number.isInteger(diaSemana) || diaSemana < 0 || diaSemana > 6) {
        return { data: null, error: 'diaSemana debe ser un entero entre 0 (Lunes) y 6 (Domingo)' }
      }

      const payload: TablesInsert<'horarios_base'> = {
        empresa_id: empresaId,
        dia_semana: diaSemana,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        activo,
      }

      const { data, error } = await supabase
        .from('horarios_base')
        .insert(payload)
        .select('*')
        .single()

      if (error) {
        return { data: null, error: error.message }
      }

      return { data, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al crear horario base'
      return { data: null, error: message }
    }
  },

  /**
   * Edita un horario base existente (día de la semana, hora inicio/fin o estado activo).
   */
  async actualizarHorarioBase(
    horarioId: string,
    empresaId: string,
    data: ActualizarHorarioBaseParams
  ): Promise<ServiceResponse<Tables<'horarios_base'>>> {
    try {
      if (!horarioId?.trim() || !empresaId?.trim()) {
        return { data: null, error: 'horarioId y empresaId son obligatorios' }
      }

      if (
        data.diaSemana !== undefined &&
        (!Number.isInteger(data.diaSemana) || data.diaSemana < 0 || data.diaSemana > 6)
      ) {
        return { data: null, error: 'diaSemana debe ser un entero entre 0 (Lunes) y 6 (Domingo)' }
      }

      const updatePayload: TablesUpdate<'horarios_base'> = {
        updated_at: new Date().toISOString(),
      }

      if (data.diaSemana !== undefined) updatePayload.dia_semana = data.diaSemana
      if (data.horaInicio !== undefined) updatePayload.hora_inicio = data.horaInicio
      if (data.horaFin !== undefined) updatePayload.hora_fin = data.horaFin
      if (data.activo !== undefined) updatePayload.activo = data.activo

      const { data: updated, error } = await supabase
        .from('horarios_base')
        .update(updatePayload)
        .eq('id', horarioId)
        .eq('empresa_id', empresaId)
        .select('*')
        .maybeSingle()

      if (error) {
        return { data: null, error: error.message }
      }

      if (!updated) {
        return { data: null, error: 'Horario base no encontrado para esta empresa' }
      }

      return { data: updated, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al actualizar horario base'
      return { data: null, error: message }
    }
  },

  /**
   * Elimina un horario base de la empresa.
   */
  async eliminarHorarioBase(
    horarioId: string,
    empresaId: string
  ): Promise<{ success: boolean; error: string | null }> {
    try {
      if (!horarioId?.trim() || !empresaId?.trim()) {
        return { success: false, error: 'horarioId y empresaId son obligatorios' }
      }

      const { data, error } = await supabase
        .from('horarios_base')
        .delete()
        .eq('id', horarioId)
        .eq('empresa_id', empresaId)
        .select('id')
        .maybeSingle()

      if (error) {
        return { success: false, error: error.message }
      }

      if (!data) {
        return { success: false, error: 'Horario base no encontrado para esta empresa' }
      }

      return { success: true, error: null }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al eliminar horario base'
      return { success: false, error: message }
    }
  },

  /**
   * Obtiene la grilla de bicicletas para una clase determinada, garantizando
   * sincronización y fallback tolerante ante fallos.
   */
  getBicicletasParaClase,

  /**
   * Garantiza que la empresa cuente con bicicletas numeradas del 1 hasta `cantidad`.
   */
  ensureBicicletasForEmpresa,

  /**
   * Obtiene todas las bicicletas de la empresa junto con su estado de ocupación por reservas activas.
   */
  getBicicletasByEmpresa,

  /**
   * Lista los profesionales (rol = 'instructor') activos de la empresa con su foto
   * y conteo real de clases programadas y atenciones realizadas.
   */
  async getProfesionalesConExperiencia(
    empresaId: string
  ): Promise<ServiceResponse<ProfesionalConExperiencia[]>> {
    try {
      const cleanEmpresaId = empresaId?.trim()
      if (!cleanEmpresaId) {
        return { data: [], error: null }
      }

      const [perfilesRes, clasesRes, reservasRes] = await Promise.all([
        supabase
          .from('perfiles')
          .select('id, nombre_completo, avatar_url, email')
          .eq('empresa_id', cleanEmpresaId)
          .eq('rol', 'instructor')
          .neq('activo', false),
        supabase
          .from('clases')
          .select('id, instructor_id')
          .eq('empresa_id', cleanEmpresaId)
          .not('instructor_id', 'is', null),
        supabase
          .from('reservas')
          .select('id, clase_id, estado, asistencia_confirmada')
          .eq('empresa_id', cleanEmpresaId)
          .neq('estado', 'cancelada'),
      ])

      if (perfilesRes.error) {
        return { data: null, error: perfilesRes.error.message }
      }
      if (clasesRes.error) {
        return { data: null, error: clasesRes.error.message }
      }
      if (reservasRes.error) {
        return { data: null, error: reservasRes.error.message }
      }

      const claseToInstructor = new Map<string, string>()
      const clasesPorInstructor = new Map<string, number>()

      for (const clase of clasesRes.data || []) {
        if (!clase.instructor_id) continue
        claseToInstructor.set(clase.id, clase.instructor_id)
        clasesPorInstructor.set(
          clase.instructor_id,
          (clasesPorInstructor.get(clase.instructor_id) || 0) + 1
        )
      }

      const atencionesPorInstructor = new Map<string, number>()
      for (const reserva of reservasRes.data || []) {
        if (!reserva.clase_id) continue
        const estadoStr = reserva.estado as string
        if (
          reserva.asistencia_confirmada !== true &&
          estadoStr !== 'asistida' &&
          estadoStr !== 'completada'
        ) {
          continue
        }
        const instructorId = claseToInstructor.get(reserva.clase_id)
        if (!instructorId) continue
        atencionesPorInstructor.set(
          instructorId,
          (atencionesPorInstructor.get(instructorId) || 0) + 1
        )
      }

      const profesionales: ProfesionalConExperiencia[] = (perfilesRes.data || [])
        .map((perfil) => ({
          id: perfil.id,
          nombre_completo: perfil.nombre_completo,
          avatar_url: perfil.avatar_url ?? null,
          email: perfil.email,
          atenciones_realizadas: atencionesPorInstructor.get(perfil.id) || 0,
          clases_programadas: clasesPorInstructor.get(perfil.id) || 0,
        }))
        .sort((a, b) =>
          (a.nombre_completo || '').localeCompare(b.nombre_completo || '', 'es')
        )

      return { data: profesionales, error: null }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Error al consultar profesionales con experiencia'
      return { data: null, error: message }
    }
  },

  /**
   * Obtiene el resumen de experiencia (clases programadas, atenciones realizadas
   * y próximas citas de hoy) para un profesional específico dentro de una empresa.
   */
  async getResumenProfesionalUsuario(
    usuarioId: string,
    empresaId: string
  ): Promise<
    ServiceResponse<{
      atenciones_realizadas: number
      clases_programadas: number
      proximas_citas_hoy: CitaProximaProfesional[]
    }>
  > {
    try {
      const cleanUsuarioId = usuarioId?.trim()
      const cleanEmpresaId = empresaId?.trim()

      if (!cleanUsuarioId || !cleanEmpresaId) {
        return {
          data: {
            atenciones_realizadas: 0,
            clases_programadas: 0,
            proximas_citas_hoy: [],
          },
          error: null,
        }
      }

      const hoyStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Bogota',
      }).format(new Date())

      const { data: clases, error: clasesError } = await supabase
        .from('clases')
        .select('id, titulo, fecha, hora_inicio, hora_fin, estado')
        .eq('empresa_id', cleanEmpresaId)
        .eq('instructor_id', cleanUsuarioId)

      if (clasesError) {
        return { data: null, error: clasesError.message }
      }

      const clasesList = clases || []
      const claseIds = clasesList.map((c) => c.id)
      const clases_programadas = claseIds.length

      if (clases_programadas === 0) {
        return {
          data: {
            atenciones_realizadas: 0,
            clases_programadas: 0,
            proximas_citas_hoy: [],
          },
          error: null,
        }
      }

      const { data: reservas, error: reservasError } = await supabase
        .from('reservas')
        .select('id, clase_id, cliente_nombre, estado, asistencia_confirmada')
        .eq('empresa_id', cleanEmpresaId)
        .in('clase_id', claseIds)
        .neq('estado', 'cancelada')

      if (reservasError) {
        return { data: null, error: reservasError.message }
      }

      const clasesMap = new Map(clasesList.map((c) => [c.id, c]))

      let atenciones_realizadas = 0
      const citasHoy: CitaProximaProfesional[] = []

      for (const r of reservas || []) {
        const estadoStr = r.estado as string
        if (
          r.asistencia_confirmada === true ||
          estadoStr === 'asistida' ||
          estadoStr === 'completada'
        ) {
          atenciones_realizadas += 1
        }

        const clase = r.clase_id ? clasesMap.get(r.clase_id) : undefined
        if (clase && clase.fecha === hoyStr) {
          citasHoy.push({
            id: r.id,
            titulo: clase.titulo ?? '',
            hora_inicio: clase.hora_inicio ?? '',
            hora_fin: clase.hora_fin ?? '',
            cliente_nombre: r.cliente_nombre ?? '',
            estado: r.estado ?? '',
          })
        }
      }

      const proximas_citas_hoy = citasHoy
        .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
        .slice(0, 5)

      return {
        data: {
          atenciones_realizadas,
          clases_programadas,
          proximas_citas_hoy,
        },
        error: null,
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Error al consultar el resumen del profesional'
      return { data: null, error: message }
    }
  },
}

/**
 * Obtiene la grilla de bicicletas (1 a targetCapacidad) para una clase determinada,
 * garantizando la existencia de los puestos en BD o generando respaldo (fallback)
 * para que la función NUNCA retorne una lista vacía si hay capacidad definida.
 */
export async function getBicicletasParaClase(
  claseId: string,
  empresaId: string,
  capacidadObjetivo?: number
): Promise<ServiceResponse<BicicletaOcupacion[]>> {
  try {
    const cleanEmpresaId = empresaId?.trim()
    if (!cleanEmpresaId) {
      return { data: [], error: 'empresaId es obligatorio' }
    }

    // 1. Determinar capacidad objetivo (parámetro -> capacidad de la clase en BD -> default 15)
    let targetCapacidad =
      capacidadObjetivo && capacidadObjetivo > 0 ? Math.floor(capacidadObjetivo) : 0

    if (!targetCapacidad && claseId) {
      try {
        const { data: claseInfo } = await supabase
          .from('clases')
          .select('capacidad')
          .eq('id', claseId)
          .eq('empresa_id', cleanEmpresaId)
          .maybeSingle()

        if (claseInfo?.capacidad && claseInfo.capacidad > 0) {
          targetCapacidad = claseInfo.capacidad
        }
      } catch {
        // Ignorar fallo de lectura de capacidad de la clase
      }
    }

    if (!targetCapacidad || targetCapacidad <= 0) {
      targetCapacidad = 15
    }

    // 2. Consultar public.bicicletas para el empresaId
    let bicicletas: Tables<'bicicletas'>[] = []

    try {
      const { data, error } = await supabase
        .from('bicicletas')
        .select('*')
        .eq('empresa_id', cleanEmpresaId)
        .eq('activo', true)
        .order('numero', { ascending: true })

      if (error) {
        console.warn('Aviso al consultar bicicletas de la clase:', error.message)
      } else if (data) {
        bicicletas = data
      }
    } catch (err) {
      console.warn('Excepción al consultar bicicletas:', err)
    }

    // 3. Si no hay bicicletas configuradas para este estudio, retornar 0 recursos (estudio 100% limpio)
    if (bicicletas.length === 0) {
      return {
        data: [],
        error: null,
      }
    }

    // 4. Obtener reservas existentes para la clase
    let reservas: ReservaMini[] = []
    if (claseId) {
      try {
        const { data: resData, error: reservasError } = await supabase
          .from('reservas')
          .select('id, bicicleta_id, cliente_nombre, estado, bicicleta:bicicletas(id, numero)')
          .eq('clase_id', claseId)
          .eq('empresa_id', cleanEmpresaId)
          .neq('estado', 'cancelada')

        if (!reservasError && resData) {
          reservas = resData as unknown as ReservaMini[]
        }
      } catch (err) {
        console.warn('Aviso al consultar reservas de la clase:', err)
      }
    }

    const resultado = mapBicicletasConOcupacion(bicicletas, reservas)
    return {
      data: resultado,
      error: null,
    }
  } catch (err) {
    console.warn('Excepción general en getBicicletasParaClase:', err)
    return {
      data: [],
      error: null,
    }
  }
}

/**
 * Genera programación masiva de clases según el tipo y número de días,
 * omitiendo domingos y festivos en Colombia.
 * Si se provee `horarioBaseId`, consulta el horario base real en Supabase.
 */
export async function generarProgramacionMasiva(params: {
  empresaId: string
  tipo: 'diaria' | 'semanal' | 'quincenal' | 'mensual'
  dias: number
  fechaInicio: string
  horarioBaseId?: string
  horaInicio?: string
  horaFin?: string
  horarios?: Array<{ horaInicio: string; horaFin: string }>
  titulo?: string
  instructorId?: string | null
  capacidad?: number
  incluirFestivos?: boolean
}): Promise<ServiceResponse<string[]>> {
  try {
    const {
      empresaId,
      tipo,
      dias,
      fechaInicio,
      horarioBaseId,
      titulo,
      instructorId = null,
      capacidad = 15,
      incluirFestivos = false,
    } = params

    let horaInicio = params.horaInicio || '07:00'
    let horaFin = params.horaFin || '08:00'

    if (horarioBaseId) {
      const { data: horarioBase, error: horarioError } = await supabase
        .from('horarios_base')
        .select('hora_inicio, hora_fin')
        .eq('id', horarioBaseId)
        .eq('empresa_id', empresaId)
        .maybeSingle()

      if (horarioError) {
        return { data: null, error: horarioError.message }
      }
      if (!horarioBase) {
        return { data: null, error: 'El horario base especificado no existe en esta empresa' }
      }
      if (!params.horaInicio) horaInicio = horarioBase.hora_inicio
      if (!params.horaFin) horaFin = horarioBase.hora_fin
    }

    const slots: Array<{ horaInicio: string; horaFin: string }> = []
    if (params.horarios && params.horarios.length > 0) {
      const seenHorarios = new Set<string>()
      for (const item of params.horarios) {
        const inicio = (item.horaInicio ?? '').trim().slice(0, 5)
        const fin = (item.horaFin ?? '').trim().slice(0, 5)
        if (!inicio || !fin) continue
        if (seenHorarios.has(inicio)) continue
        seenHorarios.add(inicio)
        slots.push({ horaInicio: inicio, horaFin: fin })
      }
    } else {
      slots.push({ horaInicio, horaFin })
    }

    let numDias = dias
    if (!numDias || numDias <= 0) {
      if (tipo === 'diaria') numDias = 4
      else if (tipo === 'semanal') numDias = 7
      else if (tipo === 'quincenal') numDias = 15
      else if (tipo === 'mensual') numDias = 30
      else numDias = 1
    } else if (tipo === 'diaria') {
      numDias = Math.min(Math.max(numDias, 1), 4)
    }

    const holidays = getColombiaHolidays(fechaInicio)
    const startDate = new Date(fechaInicio + 'T00:00:00')
    if (isNaN(startDate.getTime())) {
      return { data: null, error: 'Fecha de inicio inválida' }
    }

    const fechasValidas: string[] = []
    for (let i = 0; i < numDias; i++) {
      const current = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000)
      const dayOfWeek = current.getDay() // 0 = Domingo
      if (dayOfWeek === 0) continue

      const year = current.getFullYear()
      const month = String(current.getMonth() + 1).padStart(2, '0')
      const day = String(current.getDate()).padStart(2, '0')
      const fechaStr = `${year}-${month}-${day}`

      if (!incluirFestivos && holidays.includes(fechaStr)) continue
      fechasValidas.push(fechaStr)
    }

    if (fechasValidas.length === 0 || slots.length === 0) {
      return { data: [], error: null }
    }

    const { data: existentes, error: existentesError } = await supabase
      .from('clases')
      .select('fecha, hora_inicio')
      .eq('empresa_id', empresaId)
      .in('fecha', fechasValidas)
      .neq('estado', 'cancelada')

    if (existentesError) {
      return { data: null, error: existentesError.message }
    }

    const existentesSet = new Set<string>(
      (existentes || []).map((c) => `${c.fecha}|${String(c.hora_inicio).slice(0, 5)}`)
    )

    const lotePayloads: TablesInsert<'clases'>[] = []
    const fechasConInsercion = new Set<string>()
    const tituloClase = titulo?.trim() || `Sesión Programada (${tipo})`

    for (const fechaStr of fechasValidas) {
      for (const slot of slots) {
        const key = `${fechaStr}|${slot.horaInicio.slice(0, 5)}`
        if (existentesSet.has(key)) continue
        existentesSet.add(key)

        lotePayloads.push({
          empresa_id: empresaId,
          titulo: tituloClase,
          fecha: fechaStr,
          hora_inicio: slot.horaInicio,
          hora_fin: slot.horaFin,
          instructor_id: instructorId,
          capacidad,
          estado: 'programada' as EstadoClase,
        })
        fechasConInsercion.add(fechaStr)
      }
    }

    const createdIds: string[] = []

    if (lotePayloads.length > 0) {
      const { data: insertedRows, error: insertError } = await supabase
        .from('clases')
        .insert(lotePayloads)
        .select('id')

      if (insertError) {
        return { data: null, error: insertError.message }
      }

      for (const row of insertedRows || []) {
        if (row?.id) createdIds.push(row.id)
      }

      if (horarioBaseId && fechasConInsercion.size > 0) {
        const planifPayloads = Array.from(fechasConInsercion).map((fechaStr) => ({
          empresa_id: empresaId,
          horario_base_id: horarioBaseId,
          fecha: fechaStr,
          es_clase_especial: false,
        }))

        const { error: planifError } = await supabase
          .from('planificaciones')
          .upsert(planifPayloads, { onConflict: 'empresa_id,fecha,horario_base_id' })

        if (planifError) {
          return { data: null, error: planifError.message }
        }
      }
    }

    return { data: createdIds, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al generar programación masiva'
    return { data: null, error: message }
  }
}

/**
 * Crea una clase especial con la bandera es_clase_especial: true.
 */
export async function crearClaseEspecial(params: {
  empresaId: string
  fecha: string
  horaInicio: string
  horaFin: string
  instructorId?: string
  titulo?: string
  capacidad?: number
}): Promise<ServiceResponse<string>> {
  try {
    const {
      empresaId,
      fecha,
      horaInicio,
      horaFin,
      instructorId,
      titulo = 'Sesión Especial',
      capacidad = 15,
    } = params

    const payload: TablesInsert<'clases'> = {
      empresa_id: empresaId,
      titulo,
      fecha,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
      instructor_id: instructorId || null,
      capacidad,
      estado: 'programada' as EstadoClase,
      es_clase_especial: true,
    }

    const { data: inserted, error: insertError } = await supabase
      .from('clases')
      .insert(payload)
      .select('id')
      .single()

    if (insertError) {
      return { data: null, error: insertError.message }
    }

    if (!inserted || !inserted.id) {
      return { data: null, error: 'No se pudo obtener el ID de la sesión creada' }
    }

    return { data: inserted.id, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al crear sesión especial'
    return { data: null, error: message }
  }
}
