import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  CalendarCheck,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Users,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Package,
  AlertTriangle,
  Flame,
  Award,
  Zap,
  Clock,
  Calendar,
  ChevronRight,
  MessageCircle,
  Snowflake,
  Play,
  ArrowRight,
  Wallet,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import { useBranding, getConfiguracionVertical } from '@/context/BrandingContext'
import { getVerticalConfig, getVerticalIcon } from '@/config/verticalsConfig'
import {
  adminService,
  type PeriodoDashboard,
  type MetricasDashboardEjecutivo,
  type PuntoGraficaIngresosReservas,
  type BalanceFinancieroMensual,
  type PuntoBalanceMensual,
  type TiqueteraSeguimientoItem,
} from '@/services/adminService'
import type { Tables } from '@/types/database'

export interface AdminDashboardProps {
  onNavigateTab?: (
    tab:
      | 'admin-calendario'
      | 'admin-pagos'
      | 'admin-caja'
      | 'admin-clientes'
      | 'admin-branding'
      | 'admin-planes'
      | 'admin-reservas'
  ) => void
  currentUser?: Tables<'perfiles'> | null
}

const PERIODOS_CONFIG: { id: PeriodoDashboard; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
]

type FiltroTiquetera = 'todas' | 'por_vencer' | 'congeladas' | 'vencidas'

const BOGOTA_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
})

export function extraerFechaLocal(fechaStr: string): string {
  const trimmed = fechaStr.trim()
  if (!trimmed) {
    return BOGOTA_DATE_FORMATTER.format(new Date())
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T12:00:00`)
    : new Date(trimmed)
  if (Number.isNaN(date.getTime())) {
    return BOGOTA_DATE_FORMATTER.format(new Date())
  }
  return BOGOTA_DATE_FORMATTER.format(date)
}

export function toLocalDateKey(input: string | Date): string {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      return BOGOTA_DATE_FORMATTER.format(new Date())
    }
    return BOGOTA_DATE_FORMATTER.format(input)
  }
  return extraerFechaLocal(input)
}

function getHoyLocalISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
}

function limpiarTelefonoWhatsApp(telefono: string | null): string | null {
  if (!telefono) return null
  const digits = telefono.replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10) return `57${digits}`
  return digits
}

type MetodoPagoFiltro = 'todos' | 'efectivo' | 'transferencia' | 'wompi'

const METODOS_PAGO_CONFIG: { id: MetodoPagoFiltro; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'efectivo', label: 'Efectivo' },
  { id: 'transferencia', label: 'Transferencia' },
  { id: 'wompi', label: 'Wompi' },
]

const PALETA_DONA = [
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#64748b', // Slate
]

function formatCOP(valor: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor)
}

function formatFechaEspanol(date: Date = new Date()): string {
  const formatted = date.toLocaleDateString('es-CO', {
    timeZone: 'America/Bogota',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigateTab,
  currentUser,
}) => {
  const { currentPalette, empresaId, studioName, estudioActivo, customPrimaryHex } = useBranding()
  const verticalConfig = getConfiguracionVertical(estudioActivo?.tipo_negocio)
  const vertical = getVerticalConfig(estudioActivo?.tipo_negocio)
  const VerticalIcon = getVerticalIcon(vertical.iconName)
  const colorPrimarioHex = customPrimaryHex || estudioActivo?.color_primario || '#dc2626'

  const filtrosTiqueteraConfig = useMemo<{ id: FiltroTiquetera; label: string }[]>(
    () => [
      { id: 'todas', label: 'Todas' },
      {
        id: 'por_vencer',
        label: `Por Vencer (≤ 7 días o ≤ 2 ${vertical.sesionPlural.toLowerCase()})`,
      },
      { id: 'congeladas', label: 'Congeladas' },
      { id: 'vencidas', label: 'Vencidas' },
    ],
    [vertical.sesionPlural]
  )

  const [periodo, setPeriodo] = useState<PeriodoDashboard>('semanal')
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(() => getHoyLocalISO())
  const [metricas, setMetricas] = useState<MetricasDashboardEjecutivo | null>(null)
  const [balanceAnual, setBalanceAnual] = useState<BalanceFinancieroMensual | null>(null)
  const [tiqueteras, setTiqueteras] = useState<TiqueteraSeguimientoItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [metodoPagoFiltro, setMetodoPagoFiltro] = useState<
    'todos' | 'efectivo' | 'transferencia' | 'wompi'
  >('todos')
  const [hoveredChartPoint, setHoveredChartPoint] = useState<PuntoGraficaIngresosReservas | null>(null)
  const [hoveredBalanceMes, setHoveredBalanceMes] = useState<PuntoBalanceMensual | null>(null)
  const [filtroTiquetera, setFiltroTiquetera] = useState<FiltroTiquetera>('todas')
  const [togglingTiqueteraId, setTogglingTiqueteraId] = useState<string | null>(null)

  const tiqueterasSectionRef = useRef<HTMLDivElement | null>(null)

  const nombreUsuario = currentUser?.nombre_completo?.split(' ')[0] || 'Administrador'

  const anioSeleccionado = useMemo(() => {
    const fechaObj = new Date(`${fechaSeleccionada}T12:00:00`)
    if (!Number.isNaN(fechaObj.getTime())) {
      const anio = Number(extraerFechaLocal(fechaObj.toISOString()).slice(0, 4))
      if (Number.isFinite(anio) && anio > 2000) return anio
    }
    return Number(getHoyLocalISO().slice(0, 4))
  }, [fechaSeleccionada])

  const cargarMetricas = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const [dataMetricas, dataBalance, respTiqueteras] = await Promise.all([
          adminService.obtenerMetricasDashboardEjecutivo(empresaId, periodo, fechaSeleccionada),
          adminService.obtenerBalanceFinancieroAnual(empresaId, anioSeleccionado),
          adminService.obtenerTiqueterasSeguimiento(empresaId),
        ])
        setMetricas(dataMetricas)
        setBalanceAnual(dataBalance)
        if (!respTiqueteras.error && respTiqueteras.data) {
          setTiqueteras(respTiqueteras.data)
        }
      } catch (err) {
        console.error('Error cargando métricas ejecutivas:', err)
        toast({
          variant: 'destructive',
          title: 'Error al actualizar métricas',
          description: 'No se pudieron sincronizar las estadísticas ejecutivas.',
        })
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [empresaId, periodo, fechaSeleccionada, anioSeleccionado]
  )

  useEffect(() => {
    void cargarMetricas()
  }, [cargarMetricas])

  const handleRefreshManual = () => {
    setRefreshing(true)
    void cargarMetricas(true)
  }

  const handleScrollToTiqueteras = () => {
    tiqueterasSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleToggleCongelamiento = async (item: TiqueteraSeguimientoItem) => {
    const nuevoEstado: 'activa' | 'congelada' = item.estado === 'congelada' ? 'activa' : 'congelada'
    const accionLabel = nuevoEstado === 'congelada' ? 'congelar' : 'reactivar'
    const confirmado = window.confirm(
      `¿Deseas ${accionLabel} la tiquetera "${item.planNombre}" de ${item.clienteNombre}?`
    )
    if (!confirmado) return

    setTogglingTiqueteraId(item.id)
    try {
      const resp = await adminService.alternarCongelamientoTiquetera(item.id, nuevoEstado, empresaId)
      if (resp.error) {
        toast({
          variant: 'destructive',
          title: 'No se pudo actualizar la tiquetera',
          description: resp.error,
        })
        return
      }
      setTiqueteras((prev) =>
        prev.map((t) => (t.id === item.id ? { ...t, estado: nuevoEstado } : t))
      )
      toast({
        title: nuevoEstado === 'congelada' ? 'Tiquetera congelada' : 'Tiquetera reactivada',
        description: `El plan de ${item.clienteNombre} ahora está ${nuevoEstado === 'congelada' ? 'congelado' : 'activo'}.`,
      })
    } catch (err) {
      console.error('Error al alternar congelamiento:', err)
      toast({
        variant: 'destructive',
        title: 'Error inesperado',
        description: 'No se pudo cambiar el estado de la tiquetera.',
      })
    } finally {
      setTogglingTiqueteraId(null)
    }
  }

  const kpis = metricas?.kpis || {
    ingresosTotal: 0,
    ingresosVariacion: 0,
    reservasTotal: 0,
    tasaAsistencia: 0,
    ocupacionPromedio: 0,
    clientesActivos: 0,
    tiqueterasVigentes: 0,
    planesPorVencer: 0,
    clasesProgramadas: 0,
    planesActivos: 0,
  }

  const filteredGrafica = useMemo(() => {
    if (!metricas?.graficaIngresosReservas) return []
    return metricas.graficaIngresosReservas.map((p) => ({
      ...p,
      ingresos:
        metodoPagoFiltro === 'efectivo'
          ? (p.ingresosEfectivo ?? 0)
          : metodoPagoFiltro === 'transferencia'
            ? (p.ingresosTransferencia ?? 0)
            : metodoPagoFiltro === 'wompi'
              ? (p.ingresosWompi ?? 0)
              : p.ingresos,
    }))
  }, [metricas?.graficaIngresosReservas, metodoPagoFiltro])

  const ingresosMostrados =
    metodoPagoFiltro === 'efectivo'
      ? (metricas?.resumenPorMetodo?.efectivo.total ?? 0)
      : metodoPagoFiltro === 'transferencia'
        ? (metricas?.resumenPorMetodo?.transferencia.total ?? 0)
        : metodoPagoFiltro === 'wompi'
          ? (metricas?.resumenPorMetodo?.wompi.total ?? 0)
          : kpis.ingresosTotal

  const variacionMostrada =
    metodoPagoFiltro === 'efectivo'
      ? (metricas?.resumenPorMetodo?.efectivo.variacion ?? 0)
      : metodoPagoFiltro === 'transferencia'
        ? (metricas?.resumenPorMetodo?.transferencia.variacion ?? 0)
        : metodoPagoFiltro === 'wompi'
          ? (metricas?.resumenPorMetodo?.wompi.variacion ?? 0)
          : kpis.ingresosVariacion

  const maxIngresoPunto = useMemo(() => {
    if (!filteredGrafica.length) return 1
    return Math.max(1, ...filteredGrafica.map((p) => p.ingresos))
  }, [filteredGrafica])

  const canalSeleccionadoLabel =
    METODOS_PAGO_CONFIG.find((m) => m.id === metodoPagoFiltro)?.label ?? 'Todos'

  // Cálculos auxiliares para Gráfica 2 (Horas Pico)
  const maxReservasHora = useMemo(() => {
    if (!metricas?.horasPico?.length) return 1
    return Math.max(1, ...metricas.horasPico.map((h) => h.reservas))
  }, [metricas?.horasPico])

  // Cálculos auxiliares para Gráfica 3 (Donut SVG de Planes)
  const totalIngresosPlanes = useMemo(() => {
    if (!metricas?.rendimientoPlanes?.length) return 0
    return metricas.rendimientoPlanes.reduce((acc, p) => acc + p.ingresos, 0)
  }, [metricas?.rendimientoPlanes])

  const totalVentasPlanes = useMemo(() => {
    if (!metricas?.rendimientoPlanes?.length) return 0
    return metricas.rendimientoPlanes.reduce((acc, p) => acc + p.ventas, 0)
  }, [metricas?.rendimientoPlanes])

  // Donut SVG Slices
  const donutSlices = useMemo(() => {
    if (!metricas?.rendimientoPlanes?.length) return []
    const radio = 50
    const circunferencia = 2 * Math.PI * radio
    let acumuladoPct = 0

    return metricas.rendimientoPlanes.map((plan, idx) => {
      const pct = (plan.porcentaje || 0) / 100
      const strokeDasharray = `${pct * circunferencia} ${circunferencia}`
      const strokeDashoffset = -acumuladoPct * circunferencia
      acumuladoPct += pct
      const color = PALETA_DONA[idx % PALETA_DONA.length]

      return {
        ...plan,
        color,
        strokeDasharray,
        strokeDashoffset,
      }
    })
  }, [metricas?.rendimientoPlanes])

  // Cálculos para Gráfica 4 (Desglose de Estados)
  const totalEstados = useMemo(() => {
    if (!metricas?.desgloseEstados) return 0
    const { confirmadas, asistidas, pendientes, canceladas } = metricas.desgloseEstados
    return confirmadas + asistidas + pendientes + canceladas
  }, [metricas?.desgloseEstados])

  // Cálculos para Balance Financiero Anual (Ingresos vs Egresos)
  const maxValorBalance = useMemo(() => {
    if (!balanceAnual?.meses?.length) return 1
    return Math.max(
      1,
      ...balanceAnual.meses.flatMap((m) => [m.ingresos, m.egresos])
    )
  }, [balanceAnual])

  // Conteos y filtrado de Tiqueteras
  const tiqueterasConteo = useMemo(() => {
    let porVencer = 0
    let congeladas = 0
    let vencidas = 0
    for (const t of tiqueteras) {
      if (t.estado === 'congelada') {
        congeladas += 1
      } else if (t.estado === 'vencida' || (t.estado === 'activa' && t.diasRestantes < 0)) {
        vencidas += 1
      } else if (t.estado === 'activa' && (t.diasRestantes <= 7 || t.creditosDisponibles <= 2)) {
        porVencer += 1
      }
    }
    return {
      todas: tiqueteras.length,
      por_vencer: porVencer,
      congeladas,
      vencidas,
    }
  }, [tiqueteras])

  const tiqueterasFiltradas = useMemo(() => {
    if (filtroTiquetera === 'todas') return tiqueteras
    if (filtroTiquetera === 'congeladas') {
      return tiqueteras.filter((t) => t.estado === 'congelada')
    }
    if (filtroTiquetera === 'vencidas') {
      return tiqueteras.filter(
        (t) => t.estado === 'vencida' || (t.estado === 'activa' && t.diasRestantes < 0)
      )
    }
    return tiqueteras.filter(
      (t) =>
        t.estado === 'activa' &&
        t.diasRestantes >= 0 &&
        (t.diasRestantes <= 7 || t.creditosDisponibles <= 2)
    )
  }, [tiqueteras, filtroTiquetera])


  return (
    <div className="space-y-6 w-full animate-in fade-in duration-200">
      {/* =========================================================================
          1. ENCABEZADO EJECUTIVO Y SELECTOR GLOBAL DE PERÍODO
      ========================================================================= */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              Hola, {nombreUsuario} 👋
            </h1>
            <Badge
              variant="secondary"
              className="text-xs font-semibold px-2.5 py-0.5 bg-primary/10 text-primary border-primary/20"
            >
              {studioName}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span>{formatFechaEspanol()}</span>
            <span>•</span>
            <span>Rendimiento ejecutivo y control operativo en tiempo real.</span>
          </p>
        </div>

        {/* Controles de Período, Calendario y Refresco */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-muted/70 p-1 rounded-xl border border-border/70 shadow-2xs flex-wrap gap-0.5">
            {PERIODOS_CONFIG.map((p) => {
              const isSelected = periodo === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriodo(p.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${isSelected
                    ? `${currentPalette.bgClass} text-white shadow-xs`
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    }`}
                >
                  {p.label}
                </button>
              )
            })}
          </div>

          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 pointer-events-none" />
            <input
              type="date"
              aria-label="Fecha de referencia del dashboard"
              value={fechaSeleccionada}
              onChange={(e) => setFechaSeleccionada(e.target.value || getHoyLocalISO())}
              className="h-9 pl-8 pr-2.5 text-xs font-semibold rounded-xl border border-border/80 bg-background text-foreground shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefreshManual}
            disabled={refreshing || loading}
            className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-xl border-border/80 shadow-2xs cursor-pointer"
            title="Sincronizar métricas"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing || loading ? 'animate-spin text-primary' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </Button>
        </div>
      </div>

      {/* =========================================================================
          2. FILA DE 4 TARJETAS KPI CON TENDENCIAS
      ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* KPI 1: Ingresos Recaudados */}
        <Card className="relative overflow-hidden border-border/80 shadow-xs hover:border-emerald-500/40 transition-colors">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Ingresos Recaudados
            </CardTitle>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <DollarSign className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            ) : (
              <>
                <div className="text-2xl font-black text-foreground">
                  {formatCOP(ingresosMostrados)}
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <Badge
                    variant="secondary"
                    className={`text-[10px] font-bold px-1.5 py-0 h-4.5 gap-1 ${variacionMostrada >= 0
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                      }`}
                  >
                    {variacionMostrada >= 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    <span>
                      {variacionMostrada >= 0 ? '+' : ''}
                      {variacionMostrada}%
                    </span>
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">vs período anterior</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* KPI 2: Reservas y Tasa de Asistencia */}
        <Card className="relative overflow-hidden border-border/80 shadow-xs hover:border-blue-500/40 transition-colors">
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Reservas & Asistencia
            </CardTitle>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            ) : (
              <>
                <div className="text-2xl font-black text-foreground">
                  {kpis.reservasTotal}{' '}
                  <span className="text-xs font-semibold text-muted-foreground">reservas</span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-blue-500" />
                      Asistencia efectiva:
                    </span>
                    <span className="font-bold text-foreground font-mono">
                      {kpis.tasaAsistencia}%
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-500"
                      style={{ width: `${Math.min(100, kpis.tasaAsistencia)}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* KPI 3: Clases / Sesiones Programadas */}
        <Card className="relative overflow-hidden border-border/80 shadow-xs hover:border-indigo-500/40 transition-colors">
          <div className="absolute top-0 left-0 right-0 h-1 bg-indigo-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {vertical.sesionPlural} Programadas
            </CardTitle>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
              <Calendar className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            ) : (
              <>
                <div className="text-2xl font-black text-foreground">
                  {kpis.clasesProgramadas}{' '}
                  <span className="text-xs font-semibold text-muted-foreground">
                    {vertical.sesionPlural.toLowerCase()}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {vertical.sesionPlural} activas programadas en el período
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* KPI 4: Ocupación de Capacidad */}
        <Card className="relative overflow-hidden border-border/80 shadow-xs hover:border-purple-500/40 transition-colors">
          <div className="absolute top-0 left-0 right-0 h-1 bg-purple-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Ocupación de Capacidad
            </CardTitle>
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
              <VerticalIcon className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            ) : (
              <>
                <div className="text-2xl font-black text-foreground">
                  {kpis.ocupacionPromedio}%
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-bold px-1.5 py-0 h-4.5 ${kpis.ocupacionPromedio >= 75
                      ? 'border-emerald-500/30 text-emerald-600 bg-emerald-500/10'
                      : kpis.ocupacionPromedio >= 40
                        ? 'border-amber-500/30 text-amber-600 bg-amber-500/10'
                        : 'border-blue-500/30 text-blue-600 bg-blue-500/10'
                      }`}
                  >
                    {kpis.ocupacionPromedio >= 75
                      ? 'Alta Demanda'
                      : kpis.ocupacionPromedio >= 40
                        ? 'Ocupación Media'
                        : 'Capacidad Disponible'}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground truncate">
                    aforo por sesión
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* KPI 5: Planes Activos */}
        <Card className="relative overflow-hidden border-border/80 shadow-xs hover:border-cyan-500/40 transition-colors">
          <div className="absolute top-0 left-0 right-0 h-1 bg-cyan-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Planes Activos
            </CardTitle>
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold">
              <Package className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            ) : (
              <>
                <div className="text-2xl font-black text-foreground">
                  {kpis.planesActivos}{' '}
                  <span className="text-xs font-semibold text-muted-foreground">planes</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Paquetes disponibles en el catálogo ({totalVentasPlanes} vendidos)
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* KPI 6: Tiqueteras Vigentes & Renovaciones */}
        <Card
          role="button"
          tabIndex={0}
          onClick={handleScrollToTiqueteras}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              handleScrollToTiqueteras()
            }
          }}
          title="Haz clic para ver el seguimiento de tiqueteras, congelamientos y vencimientos"
          className="relative overflow-hidden border-border/80 shadow-xs hover:border-amber-500/60 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Tiqueteras Vigentes & Renovaciones
            </CardTitle>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            ) : (
              <>
                <div className="text-2xl font-black text-foreground">
                  {kpis.tiqueterasVigentes}{' '}
                  <span className="text-xs font-semibold text-muted-foreground">vigentes</span>
                </div>
                <div className="flex items-center justify-between gap-1 text-[11px] flex-wrap">
                  <span className="text-muted-foreground">
                    {kpis.clientesActivos} {verticalConfig.clientePlural.toLowerCase()}
                  </span>
                  {kpis.planesPorVencer > 0 ? (
                    <Badge
                      variant="destructive"
                      className="text-[10px] font-bold px-1.5 py-0 h-4.5 gap-1 animate-pulse"
                      title="Planes con 2 créditos o menos restantes"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>{kpis.planesPorVencer} por vencer</span>
                    </Badge>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                      Saldos al día
                    </span>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* =========================================================================
          3. SECCIÓN DE 4 GRÁFICAS VISUALES INTERACTIVAS (SIEMPRE VISIBLES)
      ========================================================================= */}
      <div className="space-y-6">
        {/* FILA SUPERIOR DE GRÁFICAS: 1 (Ingresos & Reservas en el Tiempo) + 2 (Horarios de Demanda) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* GRÁFICA 1: Evolución de Ingresos (7 cols) */}
          <Card className="lg:col-span-7 border-border/80 shadow-xs flex flex-col justify-between">
            <CardHeader className="p-5 pb-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  Evolución de Ingresos
                </CardTitle>
                <CardDescription className="text-xs">
                  Recaudo aprobado por fecha y canal de pago en el período seleccionado.
                </CardDescription>
              </div>

              {/* Selector de canal de pago */}
              <div
                className="bg-muted/80 p-1 rounded-xl border border-border/60 flex items-center gap-1 self-start sm:self-auto shrink-0 flex-wrap"
                role="group"
                aria-label="Filtrar ingresos por canal de pago"
              >
                {METODOS_PAGO_CONFIG.map((opt) => {
                  const isSel = metodoPagoFiltro === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMetodoPagoFiltro(opt.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        isSel
                          ? `${currentPalette.bgClass} text-white shadow-2xs`
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </CardHeader>

            <CardContent className="p-5 pt-4 flex-1 flex flex-col justify-between">
              {/* Barra de detalle / estado activo */}
              <div className="min-h-7 mb-3 flex items-center justify-between text-xs">
                {hoveredChartPoint ? (
                  <div className="inline-flex items-center gap-2 flex-wrap rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 animate-in fade-in duration-150">
                    <span className="font-bold text-foreground">
                      {periodo === 'mensual'
                        ? `${hoveredChartPoint.label} ${hoveredChartPoint.fecha.slice(0, 4)}`
                        : hoveredChartPoint.fecha !== hoveredChartPoint.label &&
                            !hoveredChartPoint.fecha.includes(' ')
                          ? `${hoveredChartPoint.label} (${hoveredChartPoint.fecha})`
                          : hoveredChartPoint.label}
                    </span>
                    <span className="text-muted-foreground">•</span>
                    <span className="font-semibold text-muted-foreground">
                      {canalSeleccionadoLabel}
                    </span>
                    <span className="text-muted-foreground">•</span>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatCOP(hoveredChartPoint.ingresos)} COP
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] text-muted-foreground italic">
                    Pasa el cursor o toca una barra para ver el detalle por fecha
                  </span>
                )}
              </div>

              {/* Área de Gráfica de Barras */}
              {!filteredGrafica.length ? (
                <div className="h-56 flex items-center justify-center border-b border-border/60">
                  <Badge variant="secondary" className="text-xs text-muted-foreground">
                    Sin movimientos en este período
                  </Badge>
                </div>
              ) : (
                <div className="w-full">
                  <div className="flex items-stretch">
                    {/* Eje Y: 3 referencias formateadas en COP */}
                    <div className="w-20 sm:w-24 shrink-0 h-56 flex flex-col justify-between items-end pr-2.5 text-[10px] font-medium text-muted-foreground tabular-nums select-none">
                      <span className="-translate-y-1.5">{formatCOP(maxIngresoPunto)}</span>
                      <span>{formatCOP(Math.round(maxIngresoPunto / 2))}</span>
                      <span className="translate-y-1.5">{formatCOP(0)}</span>
                    </div>

                    {/* Contenedor responsive de barras + eje X (sin scroll horizontal) */}
                    <div className="flex-1 min-w-0 pb-1">
                      <div className="w-full">
                        {/* Zona de barras y líneas guía */}
                        <div className="relative h-56 w-full flex items-end justify-between gap-1.5">
                          {/* 3 líneas guía horizontales punteadas */}
                          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                            <div className="w-full border-t border-dashed border-border/70" />
                            <div className="w-full border-t border-dashed border-border/70" />
                            <div className="w-full border-t border-dashed border-border/80" />
                          </div>

                          {filteredGrafica.map((punto, idx) => {
                            const alturaIngresoPct =
                              punto.ingresos > 0
                                ? Math.max(4, Math.round((punto.ingresos / maxIngresoPunto) * 100))
                                : 0
                            const isHovered = hoveredChartPoint?.fecha === punto.fecha
                            const tooltipAlignClass =
                              idx <= 1
                                ? 'left-0'
                                : idx >= filteredGrafica.length - 2
                                  ? 'right-0'
                                  : 'left-1/2 -translate-x-1/2'

                            return (
                              <div
                                key={punto.fecha || idx}
                                role="button"
                                tabIndex={0}
                                aria-label={`${punto.label}: ${formatCOP(punto.ingresos)} COP`}
                                onMouseEnter={() => setHoveredChartPoint(punto)}
                                onMouseLeave={() => setHoveredChartPoint(null)}
                                onFocus={() => setHoveredChartPoint(punto)}
                                onClick={() =>
                                  setHoveredChartPoint((prev) =>
                                    prev?.fecha === punto.fecha ? null : punto
                                  )
                                }
                                className="relative z-10 min-w-0 flex-1 h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none"
                              >
                                {/* Tooltip flotante */}
                                {isHovered && (
                                  <div
                                    className={`pointer-events-none absolute bottom-full mb-2 z-30 w-max max-w-[200px] rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[11px] shadow-md ${tooltipAlignClass}`}
                                  >
                                    <p className="font-bold text-foreground leading-tight">
                                      {periodo === 'mensual'
                                        ? `${punto.label} ${punto.fecha.slice(0, 4)}`
                                        : punto.fecha !== punto.label &&
                                            !punto.fecha.includes(' ')
                                          ? `${punto.label} · ${punto.fecha}`
                                          : punto.label}
                                    </p>
                                    <p className="text-muted-foreground text-[10px] leading-tight mt-0.5">
                                      Canal: <span className="font-semibold text-foreground">{canalSeleccionadoLabel}</span>
                                    </p>
                                    <p className="font-extrabold text-emerald-600 dark:text-emerald-400 leading-tight mt-0.5">
                                      {formatCOP(punto.ingresos)} COP
                                    </p>
                                  </div>
                                )}

                                <div
                                  className={`w-full max-w-[32px] rounded-t-md transition-all duration-300 ${
                                    isHovered
                                      ? 'bg-emerald-600 shadow-md shadow-emerald-500/25 ring-2 ring-emerald-400/50'
                                      : 'bg-emerald-500 hover:bg-emerald-600'
                                  }`}
                                  style={{
                                    height: `${alturaIngresoPct}%`,
                                    minHeight: punto.ingresos > 0 ? '4px' : undefined,
                                  }}
                                />
                              </div>
                            )
                          })}
                        </div>

                        {/* Eje X: Fechas / Meses / Horas debajo de cada barra */}
                        <div className="w-full flex items-start justify-between gap-1.5 pt-2">
                          {filteredGrafica.map((punto, idx) => {
                            const len = filteredGrafica.length
                            const isDense = len > 12
                            const showAlways = !isDense || idx === 0 || idx === len - 1 || (idx % 3 === 0 && len - 1 - idx >= 2)
                            const showSmOnly = isDense && !showAlways && idx % 2 === 0 && len - 1 - idx >= 2

                            return (
                              <div
                                key={`xlabel-${punto.fecha || idx}`}
                                className="min-w-0 flex-1 flex justify-center"
                              >
                                {showAlways && (
                                  <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium whitespace-nowrap truncate">
                                    {punto.label}
                                  </span>
                                )}
                                {showSmOnly && (
                                  <span className="hidden sm:inline text-[10px] text-muted-foreground font-medium whitespace-nowrap truncate">
                                    {punto.label}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>


          {/* GRÁFICA 2: Horarios de Mayor Demanda / Horas Pico (5 cols) */}
          <Card className="lg:col-span-5 border-border/80 shadow-xs flex flex-col justify-between">
            <CardHeader className="p-5 pb-3 border-b flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  Horarios de Mayor Demanda
                </CardTitle>
                <CardDescription className="text-xs">
                  Distribución de cupos reservados por franja horaria.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <Flame className="w-3.5 h-3.5 text-red-500" />
                <span className="text-[11px] font-bold text-red-500">Horas Pico</span>
              </div>
            </CardHeader>

            <CardContent className="p-5 pt-4 flex-1 flex flex-col justify-between">
              {metricas?.horasPico?.length === 0 ? (
                <div className="h-48 flex flex-col items-center justify-center text-xs text-muted-foreground">
                  <Clock className="w-8 h-8 opacity-20 mb-2" />
                  <span>Sin registros de asistencia en los horarios</span>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-48 w-full flex items-end gap-1.5 sm:gap-2 border-b border-border/60 pb-1">
                    {metricas?.horasPico?.map((franja, idx) => {
                      const alturaPct = Math.max(
                        8,
                        Math.round((franja.reservas / maxReservasHora) * 100)
                      )
                      return (
                        <div
                          key={idx}
                          className="flex-1 h-full flex flex-col justify-end items-center group relative cursor-pointer"
                          title={`${franja.hora} - ${franja.reservas} reservas${franja.esPico ? ' (Hora Pico)' : ''
                            }`}
                        >
                          {franja.esPico && (
                            <div className="mb-1 text-red-500 animate-bounce">
                              <Flame className="w-3 h-3 fill-red-500" />
                            </div>
                          )}

                          <div
                            className={`w-full max-w-[24px] rounded-t-md transition-all duration-300 ${franja.esPico
                              ? `${currentPalette.bgClass} shadow-md`
                              : 'bg-muted hover:bg-muted-foreground/30'
                              }`}
                            style={{
                              height: `${alturaPct}%`,
                              backgroundColor: franja.esPico ? colorPrimarioHex : undefined,
                            }}
                          />
                          <span className="text-[9px] text-muted-foreground mt-1 font-mono">
                            {franja.hora.slice(0, 2)}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Franja mañana (06:00 - 11:00)</span>
                    <span>Franja tarde (17:00 - 21:00)</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* FILA INFERIOR DE GRÁFICAS: 3 (Rendimiento por Plan Donut) + 4 (Estados & Top Clientes) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* GRÁFICA 3: Rendimiento por Plan / Servicio (5 cols) */}
          <Card className="lg:col-span-5 border-border/80 shadow-xs flex flex-col justify-between">
            <CardHeader className="p-5 pb-3 border-b flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Package className="w-4 h-4 text-purple-500" />
                  Ventas por Plan / Tiquetera
                </CardTitle>
                <CardDescription className="text-xs">
                  Contribución porcentual de cada plan a los ingresos ({formatCOP(totalIngresosPlanes)} recaudados).
                </CardDescription>
              </div>
              {onNavigateTab && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigateTab('admin-planes')}
                  className="h-8 text-xs font-semibold gap-1 text-primary cursor-pointer"
                >
                  <span>Planes</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              )}
            </CardHeader>

            <CardContent className="p-5 pt-4 flex-1">
              {donutSlices.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-xs text-muted-foreground">
                  <Package className="w-8 h-8 opacity-20 mb-2" />
                  <span>No hay ventas de planes en este período</span>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Donut SVG con Centro Informativo */}
                  <div className="relative w-40 h-40 shrink-0">
                    <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                      {donutSlices.map((slice, idx) => (
                        <circle
                          key={idx}
                          cx="70"
                          cy="70"
                          r="50"
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth="20"
                          strokeDasharray={slice.strokeDasharray}
                          strokeDashoffset={slice.strokeDashoffset}
                          className="transition-all duration-500 hover:opacity-80"
                        />
                      ))}
                    </svg>
                    {/* Centro del Anillo */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">
                        Total Ventas
                      </span>
                      <span className="text-base font-black text-foreground">
                        {totalVentasPlanes}
                      </span>
                    </div>
                  </div>

                  {/* Leyenda de Planes */}
                  <div className="flex-1 w-full space-y-2.5 max-h-52 overflow-y-auto pr-1">
                    {donutSlices.map((plan, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs p-1.5 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: plan.color }}
                          />
                          <span className="font-semibold text-foreground truncate max-w-[130px]" title={plan.nombre}>
                            {plan.nombre}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-right shrink-0">
                          <Badge variant="outline" className="text-[10px] py-0 h-4 font-bold">
                            {plan.porcentaje}%
                          </Badge>
                          <span className="font-bold text-foreground text-xs">
                            {formatCOP(plan.ingresos)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* GRÁFICA 4: Desglose de Estados & Top 5 Clientes (7 cols) */}
          <Card className="lg:col-span-7 border-border/80 shadow-xs flex flex-col justify-between">
            <CardHeader className="p-5 pb-3 border-b flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  Estado de Reservas & Top {verticalConfig.clientePlural}
                </CardTitle>
                <CardDescription className="text-xs">
                  Cumplimiento de reservas y clientes más activos con más asistencias del período.
                </CardDescription>
              </div>
              {onNavigateTab && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigateTab('admin-clientes')}
                  className="h-8 text-xs font-semibold gap-1 text-primary cursor-pointer"
                >
                  <span>Ver Todos</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              )}
            </CardHeader>

            <CardContent className="p-5 pt-4 space-y-5 flex-1">
              {/* A. Micro Barras de Estados de Reserva */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <span>Desglose Operativo ({totalEstados} reservas)</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold lowercase">
                    {kpis.tasaAsistencia}% validadas
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {/* Confirmadas */}
                  <div className="p-2.5 rounded-xl border border-blue-500/20 bg-blue-500/5 text-left">
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold block uppercase">
                      Confirmadas
                    </span>
                    <span className="text-lg font-black text-foreground">
                      {metricas?.desgloseEstados.confirmadas || 0}
                    </span>
                  </div>

                  {/* Asistidas */}
                  <div className="p-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-left">
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold block uppercase">
                      Asistidas (QR)
                    </span>
                    <span className="text-lg font-black text-foreground">
                      {metricas?.desgloseEstados.asistidas || 0}
                    </span>
                  </div>

                  {/* Pendientes */}
                  <div className="p-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 text-left">
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold block uppercase">
                      Pendientes
                    </span>
                    <span className="text-lg font-black text-foreground">
                      {metricas?.desgloseEstados.pendientes || 0}
                    </span>
                  </div>

                  {/* Canceladas */}
                  <div className="p-2.5 rounded-xl border border-rose-500/20 bg-rose-500/5 text-left">
                    <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold block uppercase">
                      Canceladas
                    </span>
                    <span className="text-lg font-black text-foreground">
                      {metricas?.desgloseEstados.canceladas || 0}
                    </span>
                  </div>
                </div>
              </div>

              {/* B. Ranking Top 5 Clientes */}
              <div className="space-y-2 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <span>Ranking de Asistencias del Período</span>
                  <span className="text-amber-500 flex items-center gap-1 font-semibold">
                    <Zap className="w-3 h-3" /> PREMIOS Y PUNTOS
                  </span>
                </div>

                {metricas?.topClientes?.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    No hay clientes con asistencias validadas en este período.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {metricas?.topClientes?.slice(0, 5).map((cliente, idx) => (
                      <div
                        key={cliente.usuarioId || idx}
                        className="flex items-center justify-between p-2 rounded-xl hover:bg-muted/50 transition-colors text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Posición Medalla */}
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${idx === 0
                              ? 'bg-amber-400 text-slate-950 shadow-xs'
                              : idx === 1
                                ? 'bg-slate-300 dark:bg-slate-700 text-foreground'
                                : idx === 2
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                          >
                            {idx + 1}
                          </span>

                          {/* Avatar */}
                          {cliente.avatarUrl ? (
                            <img
                              src={cliente.avatarUrl}
                              alt={cliente.nombre}
                              className="w-7 h-7 rounded-full object-cover shrink-0 border"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-[11px] shrink-0">
                              {cliente.nombre.charAt(0)}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="font-bold text-foreground truncate max-w-[140px] sm:max-w-[200px]">
                              {cliente.nombre}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate font-mono">
                              {cliente.email}
                            </p>
                          </div>
                        </div>

                        {/* Asistencias y XP */}
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge
                            variant="secondary"
                            className="text-[10px] font-bold px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 border-0"
                          >
                            {cliente.asistencias} asistencias
                          </Badge>
                          {cliente.xpTotal > 0 && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-bold px-2 py-0.5 text-amber-600 dark:text-amber-400 border-amber-500/30 font-mono"
                            >
                              {cliente.xpTotal} pts
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* =========================================================================
            4. NUEVA GRÁFICA: BALANCE FINANCIERO: INGRESOS VS. EGRESOS
        ========================================================================= */}
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="p-5 pb-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-extrabold flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-500" />
                Balance Financiero: Ingresos vs. Egresos ({anioSeleccionado})
              </CardTitle>
              <CardDescription className="text-xs">
                Comparativa mensual de recaudo operativo frente a gastos registrados en caja.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* KPIs rápidos del Balance */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 block">
                    Total Ingresos
                  </span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCOP(balanceAnual?.totalIngresos ?? 0)}
                  </span>
                </div>

                <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400 block">
                    Gastos Operativos
                  </span>
                  <span className="font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                    {formatCOP(balanceAnual?.totalEgresos ?? 0)}
                  </span>
                </div>

                <div className="px-2.5 py-1.5 rounded-xl bg-muted/70 border border-border/80">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                    Utilidad Neta Real
                  </span>
                  <span
                    className={`font-black tabular-nums ${
                      (balanceAnual?.utilidadNeta ?? 0) >= 0
                        ? 'text-foreground'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatCOP(balanceAnual?.utilidadNeta ?? 0)}
                  </span>
                </div>
              </div>

              {onNavigateTab && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigateTab('admin-caja')}
                  className="h-9 px-3 text-xs font-bold gap-1.5 rounded-xl border-border/80 cursor-pointer shrink-0"
                >
                  <span>Ir a Caja</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-5 pt-4 space-y-3">
            {/* Leyenda y estado hover */}
            <div className="flex flex-wrap items-center justify-between gap-2 min-h-7 text-xs">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                  Ingresos
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
                  Egresos
                </span>
              </div>

              {hoveredBalanceMes ? (
                <div className="inline-flex items-center gap-2 flex-wrap rounded-lg bg-muted/70 border border-border px-2.5 py-1 text-[11px] animate-in fade-in duration-150">
                  <span className="font-bold text-foreground">
                    {hoveredBalanceMes.label} {anioSeleccionado}
                  </span>
                  <span className="text-muted-foreground">•</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    Ingresos: {formatCOP(hoveredBalanceMes.ingresos)}
                  </span>
                  <span className="text-muted-foreground">•</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    Egresos: {formatCOP(hoveredBalanceMes.egresos)}
                  </span>
                  <span className="text-muted-foreground">•</span>
                  <span className="font-extrabold text-foreground">
                    Margen neto: {formatCOP(hoveredBalanceMes.utilidadNeta)}
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-muted-foreground italic">
                  Pasa el cursor o toca un mes para ver el margen neto
                </span>
              )}
            </div>

            {/* Gráfica comparativa de barras agrupadas Ene..Dic sin scroll horizontal */}
            {!balanceAnual?.meses?.length ? (
              <div className="h-56 flex items-center justify-center border-b border-border/60">
                <Badge variant="secondary" className="text-xs text-muted-foreground">
                  Sin movimientos financieros registrados en {anioSeleccionado}
                </Badge>
              </div>
            ) : (
              <div className="w-full">
                <div className="flex items-stretch">
                  {/* Eje Y */}
                  <div className="w-18 sm:w-24 shrink-0 h-56 flex flex-col justify-between items-end pr-2.5 text-[10px] font-medium text-muted-foreground tabular-nums select-none">
                    <span className="-translate-y-1.5">{formatCOP(maxValorBalance)}</span>
                    <span>{formatCOP(Math.round(maxValorBalance / 2))}</span>
                    <span className="translate-y-1.5">{formatCOP(0)}</span>
                  </div>

                  {/* Contenedor 100% responsivo sin overflow-x-auto */}
                  <div className="flex-1 min-w-0 pb-1">
                    <div className="relative h-56 w-full flex items-end justify-between gap-1">
                      {/* Líneas guía horizontales */}
                      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                        <div className="w-full border-t border-dashed border-border/70" />
                        <div className="w-full border-t border-dashed border-border/70" />
                        <div className="w-full border-t border-dashed border-border/80" />
                      </div>

                      {balanceAnual.meses.map((mesItem, idx) => {
                        const pctIng =
                          mesItem.ingresos > 0
                            ? Math.max(4, Math.round((mesItem.ingresos / maxValorBalance) * 100))
                            : 0
                        const pctEgr =
                          mesItem.egresos > 0
                            ? Math.max(4, Math.round((mesItem.egresos / maxValorBalance) * 100))
                            : 0
                        const isHovered = hoveredBalanceMes?.mes === mesItem.mes
                        const tooltipAlignClass =
                          idx <= 1
                            ? 'left-0'
                            : idx >= balanceAnual.meses.length - 2
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2'

                        return (
                          <div
                            key={mesItem.mes}
                            role="button"
                            tabIndex={0}
                            aria-label={`${mesItem.label}: Ingresos ${formatCOP(mesItem.ingresos)}, Egresos ${formatCOP(mesItem.egresos)}`}
                            onMouseEnter={() => setHoveredBalanceMes(mesItem)}
                            onMouseLeave={() => setHoveredBalanceMes(null)}
                            onFocus={() => setHoveredBalanceMes(mesItem)}
                            onClick={() =>
                              setHoveredBalanceMes((prev) =>
                                prev?.mes === mesItem.mes ? null : mesItem
                              )
                            }
                            className={`relative z-10 min-w-0 flex-1 h-full flex items-end justify-center gap-0.5 sm:gap-1 px-0.5 rounded-t-md cursor-pointer focus:outline-none transition-colors ${
                              isHovered ? 'bg-muted/40' : 'hover:bg-muted/25'
                            }`}
                          >
                            {/* Tooltip flotante */}
                            {isHovered && (
                              <div
                                className={`pointer-events-none absolute bottom-full mb-2 z-30 w-max max-w-[220px] rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[11px] shadow-md ${tooltipAlignClass}`}
                              >
                                <p className="font-bold text-foreground leading-tight mb-1">
                                  {mesItem.label} {anioSeleccionado}
                                </p>
                                <p className="text-emerald-600 dark:text-emerald-400 font-semibold leading-tight">
                                  Ingresos: {formatCOP(mesItem.ingresos)}
                                </p>
                                <p className="text-rose-600 dark:text-rose-400 font-semibold leading-tight mt-0.5">
                                  Egresos: {formatCOP(mesItem.egresos)}
                                </p>
                                <p className="font-extrabold text-foreground leading-tight mt-1 pt-1 border-t border-border/60">
                                  Margen neto: {formatCOP(mesItem.utilidadNeta)}
                                </p>
                              </div>
                            )}

                            {/* Barra Ingresos */}
                            <div
                              className="min-w-0 flex-1 max-w-[16px] rounded-t-sm bg-emerald-500 transition-all duration-300"
                              style={{
                                height: `${pctIng}%`,
                                minHeight: mesItem.ingresos > 0 ? '4px' : undefined,
                              }}
                            />
                            {/* Barra Egresos */}
                            <div
                              className="min-w-0 flex-1 max-w-[16px] rounded-t-sm bg-rose-500 transition-all duration-300"
                              style={{
                                height: `${pctEgr}%`,
                                minHeight: mesItem.egresos > 0 ? '4px' : undefined,
                              }}
                            />
                          </div>
                        )
                      })}
                    </div>

                    {/* Eje X: Ene..Dic */}
                    <div className="w-full flex items-start justify-between gap-1 pt-2">
                      {balanceAnual.meses.map((mesItem) => (
                        <div
                          key={`balance-label-${mesItem.mes}`}
                          className="min-w-0 flex-1 flex justify-center"
                        >
                          <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium whitespace-nowrap truncate">
                            {mesItem.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* =========================================================================
            5. SEGUIMIENTO DE TIQUETERAS, CONGELAMIENTOS Y VENCIMIENTOS
        ========================================================================= */}
        <div ref={tiqueterasSectionRef} className="scroll-mt-4">
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="p-5 pb-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-500" />
                  Seguimiento de Tiqueteras, Congelamientos y Vencimientos
                </CardTitle>
                <CardDescription className="text-xs">
                  Control operativo de saldos, fechas límite, congelamientos y recordatorios por WhatsApp.
                </CardDescription>
              </div>

              {/* Filtros rápidos en píldoras */}
              <div
                className="bg-muted/80 p-1 rounded-xl border border-border/60 flex items-center gap-1 flex-wrap"
                role="group"
                aria-label="Filtrar tiqueteras"
              >
                {filtrosTiqueteraConfig.map((f) => {
                  const isSel = filtroTiquetera === f.id
                  const count = tiqueterasConteo[f.id]
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFiltroTiquetera(f.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSel
                          ? `${currentPalette.bgClass} text-white shadow-2xs`
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0 rounded-full font-bold ${
                          isSel ? 'bg-white/20 text-white' : 'bg-background text-foreground'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </CardHeader>

            <CardContent className="p-5 pt-4">
              {loading ? (
                <div className="py-10 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : tiqueterasFiltradas.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No hay tiqueteras que coincidan con el filtro seleccionado.
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {tiqueterasFiltradas.map((item) => {
                    const esCongelada = item.estado === 'congelada'
                    const esVencida =
                      item.estado === 'vencida' ||
                      (item.estado === 'activa' && item.diasRestantes < 0)
                    const esPorVencer =
                      !esCongelada &&
                      !esVencida &&
                      item.estado === 'activa' &&
                      (item.diasRestantes <= 7 || item.creditosDisponibles <= 2)

                    const badgeConfig = esCongelada
                      ? {
                          label: 'Congelada',
                          className:
                            'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30',
                        }
                      : esVencida
                        ? {
                            label: 'Vencida',
                            className:
                              'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30',
                          }
                        : esPorVencer
                          ? {
                              label: 'Por vencer',
                              className:
                                'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
                            }
                          : {
                              label: 'Activa',
                              className:
                                'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
                            }

                    const telefonoLimpio = limpiarTelefonoWhatsApp(item.clienteTelefono)
                    const mensajeWhatsApp = `Hola ${item.clienteNombre}, te saludamos de ${studioName}. Te recordamos que tu plan ${item.planNombre} tiene ${item.creditosDisponibles} ${vertical.sesionPlural.toLowerCase()} disponibles y vence el ${item.fechaVencimiento}. ¡Te esperamos para renovar!`
                    const whatsappHref = telefonoLimpio
                      ? `https://wa.me/${telefonoLimpio}?text=${encodeURIComponent(mensajeWhatsApp)}`
                      : undefined

                    const isToggling = togglingTiqueteraId === item.id
                    const puedeCongelarOReactivar = item.estado === 'activa' || item.estado === 'congelada'

                    return (
                      <div
                        key={item.id}
                        className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        {/* Alumno y Plan */}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-foreground truncate">
                              {item.clienteNombre}
                            </span>
                            <Badge variant="outline" className={`text-[10px] font-bold px-2 py-0 h-5 ${badgeConfig.className}`}>
                              {badgeConfig.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.planNombre}
                          </p>
                        </div>

                        {/* Sesiones disponibles y vencimiento */}
                        <div className="flex items-center gap-4 text-xs shrink-0 flex-wrap">
                          <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground">
                              {vertical.sesionPlural}
                            </span>
                            <span className="font-extrabold text-foreground tabular-nums">
                              {item.creditosDisponibles} / {item.creditosTotales} {vertical.sesionPlural.toLowerCase()}
                            </span>
                          </div>

                          <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground">
                              Vencimiento
                            </span>
                            <span className="font-semibold text-foreground tabular-nums">
                              {item.fechaVencimiento || 'Sin fecha'}
                              {!esVencida && item.diasRestantes >= 0 && (
                                <span className="text-muted-foreground font-normal ml-1">
                                  ({item.diasRestantes}d)
                                </span>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Acciones */}
                        <div className="flex items-center gap-2 shrink-0">
                          {puedeCongelarOReactivar && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isToggling}
                              onClick={() => handleToggleCongelamiento(item)}
                              className="h-8 px-2.5 text-xs font-semibold gap-1.5 rounded-lg cursor-pointer"
                            >
                              {isToggling ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : esCongelada ? (
                                <Play className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Snowflake className="w-3.5 h-3.5 text-sky-600" />
                              )}
                              <span>{esCongelada ? 'Reactivar' : 'Congelar'}</span>
                            </Button>
                          )}

                          {whatsappHref ? (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Enviar recordatorio por WhatsApp a ${item.clienteNombre}`}
                              className="inline-flex items-center justify-center h-8 px-2.5 text-xs font-semibold gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-2xs"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              disabled
                              title={`El ${vertical.clienteSingularLabel.toLowerCase()} no tiene teléfono registrado`}
                              className="h-8 px-2.5 text-xs font-semibold gap-1.5 rounded-lg bg-emerald-600/40 text-white cursor-not-allowed"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Sin teléfono</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard
