import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Bell,
  CalendarCheck,
  CreditCard,
  AlertTriangle,
  Info,
  CheckCheck,
  Check,
  ChevronRight,
  Clock,
  Loader2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useBranding } from '@/context/BrandingContext'
import {
  notificacionesService,
  type NotificacionItem,
} from '@/services/notificacionesService'
import type { Tables } from '@/types/database'

export interface NotificacionesViewProps {
  mode?: 'admin' | 'cliente'
  currentUser: Tables<'perfiles'> | null
  onNavigateTab?: (tabId: string) => void
}

type FiltroNotificacion = 'todas' | 'sin-leer' | 'reservas' | 'pagos'

const FILTROS: { id: FiltroNotificacion; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'sin-leer', label: 'Sin leer' },
  { id: 'reservas', label: 'Reservas' },
  { id: 'pagos', label: 'Pagos' },
]

function esNotificacionReserva(notif: NotificacionItem): boolean {
  if (notif.tipo === 'reserva') return true
  const texto = `${notif.titulo} ${notif.mensaje}`.toLowerCase()
  const tab = (notif.tab_destino || '').toLowerCase()
  return (
    /reserva|turno|clase|sesi[oó]n|cupo|agenda/.test(texto) ||
    /reserva|calendario|mapa/.test(tab)
  )
}

function esNotificacionPago(notif: NotificacionItem): boolean {
  if (notif.tipo === 'pago') return true
  const texto = `${notif.titulo} ${notif.mensaje}`.toLowerCase()
  const tab = (notif.tab_destino || '').toLowerCase()
  return (
    /pago|comprobante|transferencia|wompi|nequi|plin|yape|plan|bono|tiquetera|caja/.test(texto) ||
    /pago|planes|caja/.test(tab)
  )
}

function getTipoVisual(tipo?: NotificacionItem['tipo']) {
  switch (tipo) {
    case 'reserva':
      return {
        label: 'Reserva',
        Icon: CalendarCheck,
        iconBoxClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
        badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20',
      }
    case 'pago':
      return {
        label: 'Pago',
        Icon: CreditCard,
        iconBoxClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
      }
    case 'alerta':
      return {
        label: 'Alerta',
        Icon: AlertTriangle,
        iconBoxClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
      }
    case 'info':
    default:
      return {
        label: 'Aviso',
        Icon: Info,
        iconBoxClass: 'bg-primary/10 text-primary border-primary/20',
        badgeClass: 'bg-primary/10 text-primary border-primary/20',
      }
  }
}

function formatearHoraBogota(isoDate?: string): string | null {
  if (!isoDate) return null
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  })
}

function perteneceAModo(notif: NotificacionItem, mode: 'admin' | 'cliente'): boolean {
  const tab = notif.tab_destino || ''
  if (mode === 'admin') {
    return tab.startsWith('admin-') || tab === 'AsistenciasView' || !tab.startsWith('cliente-')
  }
  return tab.startsWith('cliente-') || (!tab.startsWith('admin-') && tab !== 'AsistenciasView')
}

export function NotificacionesView({
  mode = 'cliente',
  currentUser,
  onNavigateTab,
}: NotificacionesViewProps) {
  const { currentPalette, studioName, verticalConfig } = useBranding()
  const [notificaciones, setNotificaciones] = useState<NotificacionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [procesandoTodas, setProcesandoTodas] = useState(false)
  const [filtroActivo, setFiltroActivo] = useState<FiltroNotificacion>('todas')

  // Soporte táctil de swipe horizontal para descartar en móvil
  const [swipingId, setSwipingId] = useState<string | null>(null)
  const [swipeOffset, setSwipeOffset] = useState<number>(0)
  const touchStartXRef = useRef<number>(0)
  const touchCurrentXRef = useRef<number>(0)

  const cargarNotificaciones = useCallback(async () => {
    if (!currentUser?.id) {
      setNotificaciones([])
      setLoading(false)
      return
    }
    try {
      const lista = await notificacionesService.obtenerNotificacionesHoy(currentUser.id)
      setNotificaciones(lista.filter((n) => perteneceAModo(n, mode)))
    } finally {
      setLoading(false)
    }
  }, [currentUser?.id, mode])

  useEffect(() => {
    setLoading(true)
    void cargarNotificaciones()
  }, [cargarNotificaciones])

  useEffect(() => {
    const handleUpdated = () => {
      void cargarNotificaciones()
    }
    window.addEventListener('reserly:notificaciones-updated', handleUpdated)
    return () => {
      window.removeEventListener('reserly:notificaciones-updated', handleUpdated)
    }
  }, [cargarNotificaciones])

  const handleDescartar = useCallback(
    async (notifId: string) => {
      setNotificaciones((prev) => prev.filter((n) => n.id !== notifId))
      if (!currentUser?.id) return
      await notificacionesService.descartarNotificacion(currentUser.id, notifId)
    },
    [currentUser?.id]
  )

  const handleDescartarTodas = useCallback(async () => {
    if (!currentUser?.id || notificaciones.length === 0) return
    const ids = notificaciones.map((n) => n.id)
    setProcesandoTodas(true)
    setNotificaciones([])
    try {
      await notificacionesService.descartarTodas(currentUser.id, ids)
    } finally {
      setProcesandoTodas(false)
    }
  }, [currentUser?.id, notificaciones])

  const conteos = useMemo(() => {
    return {
      todas: notificaciones.length,
      'sin-leer': notificaciones.filter((n) => !n.descartada).length,
      reservas: notificaciones.filter(esNotificacionReserva).length,
      pagos: notificaciones.filter(esNotificacionPago).length,
    }
  }, [notificaciones])

  const notificacionesFiltradas = useMemo(() => {
    switch (filtroActivo) {
      case 'sin-leer':
        return notificaciones.filter((n) => !n.descartada)
      case 'reservas':
        return notificaciones.filter(esNotificacionReserva)
      case 'pagos':
        return notificaciones.filter(esNotificacionPago)
      case 'todas':
      default:
        return notificaciones
    }
  }, [notificaciones, filtroActivo])

  const handleTouchStart = (id: string, e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX
    touchCurrentXRef.current = e.touches[0].clientX
    setSwipingId(id)
    setSwipeOffset(0)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!swipingId) return
    touchCurrentXRef.current = e.touches[0].clientX
    const diff = touchCurrentXRef.current - touchStartXRef.current
    setSwipeOffset(diff)
  }

  const handleTouchEnd = (id: string) => {
    if (swipingId === id && Math.abs(swipeOffset) > 70) {
      void handleDescartar(id)
    }
    setSwipingId(null)
    setSwipeOffset(0)
  }

  return (
    <div className="w-full max-w-5xl mx-auto space-y-5 min-w-0">
      {/* Encabezado estándar de página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border/70">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${currentPalette.bgClass} text-white shadow-xs`}
          >
            <Bell className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                Notificaciones
              </h1>
              {notificaciones.length > 0 && (
                <Badge variant="secondary" className="text-[11px] font-mono font-bold">
                  {notificaciones.length}{' '}
                  {notificaciones.length === 1 ? 'pendiente' : 'pendientes'}
                </Badge>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              {mode === 'admin'
                ? `Alertas operativas de ${studioName || verticalConfig.espacio}: nuevas reservas, comprobantes por aprobar y cancelaciones`
                : 'Avisos personales sobre tus reservas, pagos aprobados y puntos'}
            </p>
          </div>
        </div>

        {notificaciones.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={procesandoTodas}
            onClick={() => void handleDescartarTodas()}
            className="h-9 text-xs font-semibold gap-1.5 self-start sm:self-auto shrink-0"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Marcar todas como leídas</span>
          </Button>
        )}
      </div>

      {/* Filtros rápidos en pills (scroll horizontal limpio en móvil) */}
      <div
        role="tablist"
        aria-label="Filtrar notificaciones"
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar"
      >
        {FILTROS.map((filtro) => {
          const isActive = filtroActivo === filtro.id
          const count = conteos[filtro.id]
          return (
            <button
              key={filtro.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setFiltroActivo(filtro.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all border ${
                isActive
                  ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                  : 'bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground'
              }`}
            >
              <span>{filtro.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Listado de tarjetas o estados vacíos / carga */}
      {loading ? (
        <Card className="border-border/70">
          <CardContent className="py-14 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
            <p className="text-xs font-medium">Cargando notificaciones...</p>
          </CardContent>
        </Card>
      ) : notificacionesFiltradas.length === 0 ? (
        <Card className="border-dashed border-border/80 bg-card/60">
          <CardContent className="py-14 px-6 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Check className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h2 className="text-sm sm:text-base font-bold text-foreground">
                No tienes notificaciones por ahora
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Estás al día con tus reservas y avisos
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {notificacionesFiltradas.map((notif) => {
            const visual = getTipoVisual(notif.tipo)
            const TipoIcon = visual.Icon
            const horaFormateada = formatearHoraBogota(notif.created_at)
            const isSwiping = swipingId === notif.id
            const offset = isSwiping ? swipeOffset : 0
            const opacity = isSwiping ? Math.max(0.25, 1 - Math.abs(offset) / 160) : 1
            const tieneDestino = Boolean(notif.tab_destino && onNavigateTab)

            return (
              <Card
                key={notif.id}
                onTouchStart={(e) => handleTouchStart(notif.id, e)}
                onTouchMove={handleTouchMove}
                onTouchEnd={() => handleTouchEnd(notif.id)}
                onClick={() => {
                  if (notif.tab_destino && onNavigateTab) {
                    onNavigateTab(notif.tab_destino)
                  }
                }}
                style={{
                  transform: `translateX(${offset}px)`,
                  opacity,
                  transition: isSwiping ? 'none' : 'transform 0.2s ease, opacity 0.2s ease',
                }}
                className={`w-full border-border/80 transition-colors touch-pan-y ${
                  tieneDestino
                    ? 'cursor-pointer hover:bg-muted/40 hover:border-border'
                    : ''
                }`}
              >
                <CardContent className="p-3.5 sm:p-4 flex items-start gap-3 sm:gap-4 min-w-0">
                  {/* Icono de categoría */}
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${visual.iconBoxClass}`}
                  >
                    <TipoIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>

                  {/* Contenido principal */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-semibold px-2 py-0 h-5 ${visual.badgeClass}`}
                      >
                        {visual.label}
                      </Badge>
                      {horaFormateada && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
                          <Clock className="w-3 h-3 shrink-0" />
                          {horaFormateada}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-foreground leading-snug break-words">
                      {notif.titulo}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed break-words">
                      {notif.mensaje}
                    </p>

                    {tieneDestino && (
                      <div className="pt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        <span>Abrir sección</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>

                  {/* Botón discreto para marcar como leída / descartar */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleDescartar(notif.id)
                    }}
                    className="h-8 w-8 rounded-lg text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10 shrink-0"
                    title="Marcar como leída"
                    aria-label="Marcar notificación como leída"
                  >
                    <Check className="w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default NotificacionesView
