import { supabase } from '../lib/supabase'

export interface NotificacionItem {
  id: string
  usuario_id?: string
  titulo: string
  mensaje: string
  tipo?: 'info' | 'reserva' | 'pago' | 'alerta'
  fecha_dia?: string
  descartada?: boolean
  created_at?: string
  tab_destino?: string
}

const EVENTO_ACTUALIZACION = 'reserly:notificaciones-updated'

export function getHoyBogotaISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
  }).format(new Date())
}

function getDescartadasKey(usuarioId: string, hoyLocal: string): string {
  return `reserly_notifs_descartadas_${usuarioId}_${hoyLocal}`
}

function getFallbackNotifsKey(usuarioId: string, hoyLocal: string): string {
  return `reserly_notificaciones_${usuarioId}_${hoyLocal}`
}

function leerIdsDescartados(usuarioId: string, hoyLocal: string): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(getDescartadasKey(usuarioId, hoyLocal))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function guardarIdsDescartados(
  usuarioId: string,
  hoyLocal: string,
  nuevosIds: string[]
): void {
  if (typeof window === 'undefined' || !window.localStorage || nuevosIds.length === 0) {
    return
  }
  try {
    const existentes = leerIdsDescartados(usuarioId, hoyLocal)
    const combinados = Array.from(new Set([...existentes, ...nuevosIds]))
    window.localStorage.setItem(
      getDescartadasKey(usuarioId, hoyLocal),
      JSON.stringify(combinados)
    )
  } catch {
    // Ignorar errores de cuota o acceso a localStorage
  }
}

function leerFallbackLocal(usuarioId: string, hoyLocal: string): NotificacionItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(getFallbackNotifsKey(usuarioId, hoyLocal))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as NotificacionItem[]) : []
  } catch {
    return []
  }
}

function emitirActualizacionNotificaciones(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(EVENTO_ACTUALIZACION))
}

function filtrarNoDescartadas(
  items: NotificacionItem[],
  descartadasSet: Set<string>
): NotificacionItem[] {
  return items.filter((item) => item && !item.descartada && !descartadasSet.has(item.id))
}

export const notificacionesService = {
  async obtenerNotificacionesHoy(usuarioId: string): Promise<NotificacionItem[]> {
    if (!usuarioId) return []

    const hoyLocal = getHoyBogotaISO()
    const descartadasSet = new Set(leerIdsDescartados(usuarioId, hoyLocal))

    try {
      const { data, error } = await supabase
        .from('notificaciones' as any)
        .select('*')
        .eq('usuario_id', usuarioId)
        .eq('descartada', false)
        .eq('fecha_dia', hoyLocal)
        .order('created_at', { ascending: false })

      if (error) {
        throw error
      }

      const items = Array.isArray(data) ? (data as unknown as NotificacionItem[]) : []
      return filtrarNoDescartadas(items, descartadasSet)
    } catch {
      const fallbackItems = leerFallbackLocal(usuarioId, hoyLocal)
      return filtrarNoDescartadas(fallbackItems, descartadasSet)
    }
  },

  async descartarNotificacion(usuarioId: string, notifId: string): Promise<void> {
    if (!usuarioId || !notifId) return

    const hoyLocal = getHoyBogotaISO()
    guardarIdsDescartados(usuarioId, hoyLocal, [notifId])

    try {
      await supabase
        .from('notificaciones' as any)
        .update({ descartada: true })
        .eq('id', notifId)
    } catch {
      // El descarte local ya fue persistido como respaldo
    }

    emitirActualizacionNotificaciones()
  },

  async descartarTodas(usuarioId: string, ids: string[]): Promise<void> {
    if (!usuarioId || ids.length === 0) return

    const hoyLocal = getHoyBogotaISO()
    guardarIdsDescartados(usuarioId, hoyLocal, ids)

    try {
      await supabase
        .from('notificaciones' as any)
        .update({ descartada: true })
        .in('id', ids)
    } catch {
      // El descarte local ya fue persistido como respaldo
    }

    emitirActualizacionNotificaciones()
  },
}
