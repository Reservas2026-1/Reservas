import { supabase } from '../lib/supabase'
import type { TablesInsert } from '../types/database'

export interface AlumnoAsistencia {
  reservaId: string
  clienteId: string | null
  clienteNombre: string
  clienteDocumento: string
  clienteTelefono: string
  clienteEmail: string
  bicicletaNumero: number
  bicicletaCodigo: string
  estado: string
  asistenciaConfirmada: boolean
  noAsistio: boolean
  codigoQr: string | null
  pagoPendiente: boolean
  montoReserva: number
}

export interface ClaseAsistencia {
  id: string
  titulo: string
  fecha: string
  horaInicio: string
  horaFin: string
  capacidad: number
  estado: string
  instructorNombre: string
  alumnos: AlumnoAsistencia[]
}

export const attendanceService = {
  async getAttendanceByDate(
    empresaId: string,
    fecha: string,
    instructorId?: string | null
  ): Promise<ClaseAsistencia[]> {
    let clasesQuery = supabase
      .from('clases')
      .select(`
        id,
        titulo,
        fecha,
        hora_inicio,
        hora_fin,
        capacidad,
        estado,
        instructor:perfiles!clases_instructor_id_fkey(nombre_completo)
      `)
      .eq('empresa_id', empresaId)
      .eq('fecha', fecha)
      .neq('estado', 'cancelada')

    if (instructorId) {
      clasesQuery = clasesQuery.eq('instructor_id', instructorId)
    }

    const { data: clases, error: clasesErr } = await clasesQuery.order('hora_inicio', { ascending: true })

    if (clasesErr || !clases || clases.length === 0) {
      return []
    }

    const claseIds = clases.map((c) => c.id)

    const { data: reservas } = await supabase
      .from('reservas')
      .select(`
        id,
        clase_id,
        cliente_id,
        cliente_nombre,
        cliente_documento,
        cliente_telefono,
        cliente_email,
        estado,
        asistencia_confirmada,
        total,
        notas,
        codigo_qr,
        bicicleta:bicicletas!reservas_bicicleta_id_fkey(numero, codigo)
      `)
      .in('clase_id', claseIds)
      .neq('estado', 'cancelada')

    return clases.map((clase) => {
      const instructor = clase.instructor as unknown as { nombre_completo?: string } | null
      const reservasClase = (reservas || []).filter((r) => r.clase_id === clase.id)

      const alumnos: AlumnoAsistencia[] = reservasClase.map((r) => {
        const bici = r.bicicleta as unknown as { numero?: number; codigo?: string } | null
        return {
          reservaId: r.id,
          clienteId: r.cliente_id,
          clienteNombre: r.cliente_nombre || 'Cliente',
          clienteDocumento: r.cliente_documento || '',
          clienteTelefono: r.cliente_telefono || '',
          clienteEmail: r.cliente_email || '',
          bicicletaNumero: bici?.numero || 0,
          bicicletaCodigo: bici?.codigo || '',
          estado: r.estado,
          asistenciaConfirmada: Boolean(r.asistencia_confirmada),
          noAsistio: Boolean(
            (r.estado === 'finalizada' && !r.asistencia_confirmada) ||
              (r.notas && r.notas.includes('[NO_SHOW]'))
          ),
          codigoQr: r.codigo_qr || null,
          pagoPendiente: Boolean(r.notas && r.notas.includes('[PAGO_PENDIENTE]')),
          montoReserva: Number(r.total || 0),
        }
      })

      return {
        id: clase.id,
        titulo: clase.titulo,
        fecha: clase.fecha,
        horaInicio: clase.hora_inicio,
        horaFin: clase.hora_fin,
        capacidad: clase.capacidad || 15,
        estado: clase.estado,
        instructorNombre: instructor?.nombre_completo || 'Profesional asignado',
        alumnos,
      }
    })
  },

  async getPendingPastDates(
    empresaId: string,
    hoy: string,
    instructorId?: string | null
  ): Promise<{ totalSinCerrar: number; fechasSinCerrar: string[] }> {
    let clasesQuery = supabase
      .from('clases')
      .select('id, fecha')
      .eq('empresa_id', empresaId)
      .lt('fecha', hoy)
      .neq('estado', 'cancelada')

    if (instructorId) {
      clasesQuery = clasesQuery.eq('instructor_id', instructorId)
    }

    const { data: clases, error: clasesErr } = await clasesQuery
    if (clasesErr || !clases || clases.length === 0) {
      return { totalSinCerrar: 0, fechasSinCerrar: [] }
    }

    const claseFechaMap = new Map<string, string>()
    const claseIds: string[] = []
    for (const c of clases) {
      claseIds.push(c.id)
      claseFechaMap.set(c.id, c.fecha)
    }

    const { data: reservas, error: resErr } = await supabase
      .from('reservas')
      .select('id, clase_id, notas')
      .in('clase_id', claseIds)
      .eq('asistencia_confirmada', false)
      .in('estado', ['confirmada', 'pendiente'])

    if (resErr || !reservas || reservas.length === 0) {
      return { totalSinCerrar: 0, fechasSinCerrar: [] }
    }

    const pendientes = reservas.filter((r) => !(r.notas && r.notas.includes('[NO_SHOW]')))
    const fechasSet = new Set<string>()
    for (const r of pendientes) {
      const f = r.clase_id ? claseFechaMap.get(r.clase_id) : undefined
      if (f) fechasSet.add(f)
    }

    const fechasSinCerrar = Array.from(fechasSet).sort((a, b) => b.localeCompare(a))
    return {
      totalSinCerrar: pendientes.length,
      fechasSinCerrar,
    }
  },

  async confirmAttendance(
    reservaId: string,
    pagoEnSitio?: {
      empresaId: string
      monto: number
      metodo: 'efectivo' | 'transferencia' | 'tarjeta'
      clienteNombre: string
      usuarioId?: string | null
      concepto?: string
    }
  ): Promise<{ success: boolean; error: string | null }> {
    const { data: reservaActual } = await supabase
      .from('reservas')
      .select('notas, cliente_id')
      .eq('id', reservaId)
      .maybeSingle()

    const notasActuales = reservaActual?.notas || ''
    const hasPagoEnSitio = Boolean(pagoEnSitio && pagoEnSitio.monto > 0)
    const updatePayload: {
      asistencia_confirmada: boolean
      estado: 'finalizada'
      notas?: string | null
      total?: number
    } = {
      asistencia_confirmada: true,
      estado: 'finalizada',
    }

    if (hasPagoEnSitio && pagoEnSitio) {
      updatePayload.notas = '[PAGO_EN_LOCAL_CONFIRMADO]'
      updatePayload.total = pagoEnSitio.monto
    } else if (notasActuales.includes('[PAGO_PENDIENTE]')) {
      const limpias = notasActuales
        .replace('[PAGO_PENDIENTE]', '[PAGO_EN_LOCAL_CONFIRMADO]')
        .trim()
      updatePayload.notas = limpias || null
    }

    const { error } = await supabase
      .from('reservas')
      .update(updatePayload)
      .eq('id', reservaId)

    if (error) {
      return { success: false, error: error.message }
    }

    if (hasPagoEnSitio && pagoEnSitio) {
      const fechaAhora = new Date().toISOString()

      const pagoPayload: TablesInsert<'pagos'> = {
        empresa_id: pagoEnSitio.empresaId,
        cliente_id: reservaActual?.cliente_id ?? null,
        reserva_id: reservaId,
        plan_id: null,
        monto: pagoEnSitio.monto,
        metodo: pagoEnSitio.metodo,
        estado: 'aprobado',
        validado_por: pagoEnSitio.usuarioId || null,
        notas: '[RESERVA_SUELTA] Pago confirmado en recepción',
        fecha_pago: fechaAhora,
      }

      const { data: pagoInsertado, error: pagoErr } = await supabase
        .from('pagos')
        .insert(pagoPayload)
        .select('id')
        .single()

      if (pagoErr) {
        return { success: false, error: pagoErr.message }
      }

      const movimiento: TablesInsert<'movimientos_caja'> = {
        empresa_id: pagoEnSitio.empresaId,
        tipo: 'ingreso',
        monto: pagoEnSitio.monto,
        metodo: pagoEnSitio.metodo,
        concepto:
          pagoEnSitio.concepto ||
          `Pago en sitio - ${pagoEnSitio.clienteNombre || 'Cliente'}`,
        usuario_id: pagoEnSitio.usuarioId ?? null,
        reserva_id: reservaId,
        pago_id: pagoInsertado?.id ?? null,
        responsable: pagoEnSitio.clienteNombre || 'Recepción',
        fecha: fechaAhora,
      }

      const { error: movErr } = await supabase
        .from('movimientos_caja')
        .insert(movimiento)

      if (movErr) {
        return { success: false, error: movErr.message }
      }
    }

    return { success: true, error: null }
  },

  async markNoShow(reservaId: string): Promise<{ success: boolean; error: string | null }> {
    const { error } = await supabase
      .from('reservas')
      .update({ asistencia_confirmada: false, estado: 'finalizada', notas: '[NO_SHOW]' })
      .eq('id', reservaId)

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true, error: null }
  },

  async confirmAttendanceByQr(
    empresaId: string,
    codigoQr: string
  ): Promise<{ success: boolean; clienteNombre?: string; error: string | null }> {
    const limpio = codigoQr.trim()
    if (!limpio) {
      return { success: false, error: 'Ingresa un código QR o ID de reserva válido.' }
    }

    const { data: reserva, error: findErr } = await supabase
      .from('reservas')
      .select('id, cliente_nombre, asistencia_confirmada')
      .eq('empresa_id', empresaId)
      .or(`codigo_qr.eq.${limpio},id.eq.${limpio}`)
      .maybeSingle()

    if (findErr || !reserva) {
      return { success: false, error: 'No se encontró ninguna reserva con ese código.' }
    }

    const { error: updErr } = await supabase
      .from('reservas')
      .update({ asistencia_confirmada: true, estado: 'finalizada' })
      .eq('id', reserva.id)

    if (updErr) {
      return { success: false, error: updErr.message }
    }

    return { success: true, clienteNombre: reserva.cliente_nombre, error: null }
  },
}