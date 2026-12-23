import { supabase } from '../lib/supabase'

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

  async confirmAttendance(reservaId: string): Promise<{ success: boolean; error: string | null }> {
    const { error } = await supabase
      .from('reservas')
      .update({ asistencia_confirmada: true, estado: 'finalizada' })
      .eq('id', reservaId)

    if (error) {
      return { success: false, error: error.message }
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