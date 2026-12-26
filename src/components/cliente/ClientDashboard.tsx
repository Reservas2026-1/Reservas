import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Home,
  Bike,
  Calendar,
  Trophy,
  TrendingUp,
  User,
  Flame,
  Heart,
  Award,
  Zap,
  Crown,
  Clock,
  Lock,
  CheckCircle2,
  X,
  ChevronRight,
  Sparkles,
  QrCode as QrIcon,
  RotateCw,
  Medal,
  WifiOff,
  Copy,
  Check,
  Loader2,
  Star,
  CalendarCheck,
  Smartphone,
  Upload,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { QRCode } from '@/components/ui/qr-code'
import { useBranding } from '@/context/BrandingContext'
import { getVerticalConfig, getVerticalIcon } from '@/config/verticalsConfig'
import { toast } from '@/components/ui/use-toast'
import {
  reservasService,
  type ProximaReservaDetallada,
  type ReservaPagoPendienteItem,
} from '@/services/reservasService'
import { pagosService } from '@/services/pagosService'
import { tiqueterasService, type TiqueteraConPlan } from '@/services/tiqueterasService'
import { clasesService } from '@/services/clasesService'
import { offlineService, type ReservaPaseOffline } from '@/services/offlineService'
import {
  gamificacionService,
  calcularNivelUsuario,
  type RankingPlanItem,
  type InsigniaUsuario,
  type HistorialAsistenciaItem,
  type ProgresoGamificacionUsuario,
  type AlumnoGamificacionResumen,
} from '@/services/gamificacionService'
import { ClientProfileView } from './ClientProfileView'
import type { Tables, PremiosPlanRow } from '@/types/database'

// Carga diferida de IndoorBikeMap para optimizar el bundle móvil
const IndoorBikeMapLazy = React.lazy(() =>
  import('./IndoorBikeMap').then((m) => ({ default: m.IndoorBikeMap }))
)

export type ClientDashboardTabKey = 'inicio' | 'clases' | 'retos' | 'progreso' | 'perfil'

export interface ClientDashboardProps {
  currentUser?: Tables<'perfiles'> | null
  initialTab?: ClientDashboardTabKey
  onUserUpdated?: (updated: Tables<'perfiles'>) => void
  onNavigateToBooking: () => void
  onNavigateToPlanes?: () => void
  onNavigateToDirectory?: () => void
  onSignOut: () => void
}

type TabKey = ClientDashboardTabKey

interface ReglaXPUI {
  id: string
  criterio: string
  puntos_xp: number
  descripcion?: string | null
}

interface ProximaCitaHoyItem {
  id?: string
  hora?: string
  hora_inicio?: string
  cliente?: string
  cliente_nombre?: string
  servicio?: string
  clase_nombre?: string
  titulo?: string
}

interface ResumenProfesionalUI {
  atenciones_realizadas: number
  clases_programadas: number
  proximas_citas_hoy: ProximaCitaHoyItem[]
}

const NOMBRES_NIVELES = ['Inicio', 'Constancia', 'Potencia', 'Élite', 'Leyenda', 'Máster']

export const ClientDashboard: React.FC<ClientDashboardProps> = ({
  currentUser: initialUser,
  initialTab,
  onUserUpdated,
  onNavigateToBooking,
  onNavigateToPlanes,
  onNavigateToDirectory,
  onSignOut,
}) => {
  const { currentPalette, empresaId, studioName, estudioActivo, verticalConfig, isSingleTenant } = useBranding()
  const vertical = useMemo(
    () =>
      getVerticalConfig(
        estudioActivo?.tipo_negocio ||
          (estudioActivo as { disciplina_principal?: string } | null)?.disciplina_principal
      ),
    [estudioActivo]
  )
  const VerticalIcon = getVerticalIcon(vertical.iconName)
  const esVerticalDeportiva =
    vertical.key === 'spinning' ||
    vertical.key === 'gimnasio' ||
    vertical.key === 'pilates_yoga'

  // Estado del usuario activo
  const [currentUser, setCurrentUser] = useState<Tables<'perfiles'> | null>(initialUser || null)
  useEffect(() => {
    if (initialUser) setCurrentUser(initialUser)
  }, [initialUser])

  // Pestaña activa de la barra móvil
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab || 'inicio')

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab)
    }
  }, [initialTab])

  // Datos de tiquetera y créditos
  const [creditosDisponibles, setCreditosDisponibles] = useState<number>(0)
  const [tiqueteraActiva, setTiqueteraActiva] = useState<TiqueteraConPlan | null>(null)

  // Próxima reserva y citas con pago pendiente
  const [proximaReserva, setProximaReserva] = useState<ProximaReservaDetallada | null>(null)
  const [reservasPendientesPago, setReservasPendientesPago] = useState<ReservaPagoPendienteItem[]>([])
  const [pagoModalReserva, setPagoModalReserva] = useState<ReservaPagoPendienteItem | null>(null)
  const [pagoMonto, setPagoMonto] = useState<string>('')
  const [pagoReferencia, setPagoReferencia] = useState<string>('')
  const [pagoComprobanteFile, setPagoComprobanteFile] = useState<File | null>(null)
  const [pagoComprobantePreview, setPagoComprobantePreview] = useState<string | null>(null)
  const [enviandoPago, setEnviandoPago] = useState<boolean>(false)

  // Resumen profesional (solo rol === 'instructor')
  const esProfesional = currentUser?.rol === 'instructor'
  const [resumenProfesional, setResumenProfesional] = useState<ResumenProfesionalUI | null>(null)
  const [loadingResumenProfesional, setLoadingResumenProfesional] = useState<boolean>(false)

  useEffect(() => {
    if (!esProfesional || !currentUser?.id || !empresaId) {
      setResumenProfesional(null)
      return
    }
    let cancelled = false
    const cargarResumenProfesional = async () => {
      setLoadingResumenProfesional(true)
      try {
        const res = await clasesService.getResumenProfesionalUsuario(currentUser.id, empresaId)
        if (!cancelled) {
          const rawData = res.data as
            | (NonNullable<typeof res.data> & { proximas_citas_hoy?: ProximaCitaHoyItem[] })
            | null
          setResumenProfesional({
            atenciones_realizadas: rawData?.atenciones_realizadas ?? 0,
            clases_programadas: rawData?.clases_programadas ?? 0,
            proximas_citas_hoy: Array.isArray(rawData?.proximas_citas_hoy)
              ? rawData.proximas_citas_hoy
              : [],
          })
        }
      } catch {
        if (!cancelled) {
          setResumenProfesional({
            atenciones_realizadas: 0,
            clases_programadas: 0,
            proximas_citas_hoy: [],
          })
        }
      } finally {
        if (!cancelled) setLoadingResumenProfesional(false)
      }
    }
    void cargarResumenProfesional()
    return () => {
      cancelled = true
    }
  }, [esProfesional, currentUser?.id, empresaId])

  // Gamificación y Métricas
  const [progresoGami, setProgresoGami] = useState<ProgresoGamificacionUsuario | null>(null)
  const [rankingGlobal, setRankingGlobal] = useState<RankingPlanItem[]>([])
  const [miPosicionGlobal, setMiPosicionGlobal] = useState<number>(0)
  const [rankingPlan, setRankingPlan] = useState<RankingPlanItem[]>([])
  const [miPosicionRanking, setMiPosicionRanking] = useState<number>(0)
  const [titulosPodio, setTitulosPodio] = useState<Record<string, string>>({})
  const [reglasXp, setReglasXp] = useState<ReglaXPUI[]>([])
  const [insignias, setInsignias] = useState<InsigniaUsuario[]>([])
  const [historialAsistencias, setHistorialAsistencias] = useState<HistorialAsistenciaItem[]>([])

  // Estado unificado para la pestaña Retos (sincronizado con GamificacionAdminView)
  const [planesEmpresa, setPlanesEmpresa] = useState<Tables<'planes'>[]>([])
  const [participantesEmpresa, setParticipantesEmpresa] = useState<AlumnoGamificacionResumen[]>([])
  const [premiosRetos, setPremiosRetos] = useState<PremiosPlanRow[]>([])
  const [selectedRetosTab, setSelectedRetosTab] = useState<string>('global')
  const [loadingRetos, setLoadingRetos] = useState<boolean>(false)
  const [loadingPremiosRetos, setLoadingPremiosRetos] = useState<boolean>(false)
  const retosTabInicializadaRef = useRef<boolean>(false)

  // Modales y UI
  const [showQrModal, setShowQrModal] = useState<boolean>(false)
  const [qrCopiado, setQrCopiado] = useState<boolean>(false)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [avatarError, setAvatarError] = useState<boolean>(false)

  useEffect(() => {
    setAvatarError(false)
  }, [currentUser?.avatar_url])

  // Soporte Offline
  const [offlinePass, setOfflinePass] = useState<ReservaPaseOffline | null>(null)

  const clienteId = currentUser?.id || ''

  const citasPendientesTransferencia = useMemo(
    () =>
      reservasPendientesPago.filter(
        (r) =>
          r.metodo_pendiente === 'transferencia' ||
          (r.notas?.includes('[PAGO_PENDIENTE]') && r.notas?.includes('[METODO:transferencia]'))
      ),
    [reservasPendientesPago]
  )

  const proximaReservaPendienteTransferencia = useMemo(() => {
    if (!proximaReserva) return null
    const match = citasPendientesTransferencia.find((r) => r.id === proximaReserva.id)
    if (match) return match
    const notas = proximaReserva.raw_reserva?.notas || ''
    if (notas.includes('[PAGO_PENDIENTE]') && notas.includes('[METODO:transferencia]')) {
      return {
        id: proximaReserva.id,
        clase_titulo: proximaReserva.clase_titulo,
        fecha: proximaReserva.fecha,
        hora_inicio: proximaReserva.hora_inicio,
        bicicleta_numero: proximaReserva.bicicleta_numero,
        total: Number(proximaReserva.raw_reserva?.total || 0),
        notas,
        metodo_pendiente: 'transferencia' as const,
      }
    }
    return null
  }, [proximaReserva, citasPendientesTransferencia])

  const handleAbrirModalPago = (reserva: ReservaPagoPendienteItem) => {
    setPagoModalReserva(reserva)
    setPagoMonto(reserva.total > 0 ? String(Math.round(reserva.total)) : '')
    setPagoReferencia('')
    setPagoComprobanteFile(null)
    setPagoComprobantePreview(null)
  }

  const handlePagoComprobanteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    if (!file) {
      setPagoComprobanteFile(null)
      setPagoComprobantePreview(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        variant: 'destructive',
        title: 'Archivo demasiado grande',
        description: 'El comprobante no debe superar los 5 MB.',
      })
      return
    }
    setPagoComprobanteFile(file)
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = () => setPagoComprobantePreview(reader.result as string)
      reader.readAsDataURL(file)
    } else {
      setPagoComprobantePreview(null)
    }
  }

  const handleEnviarPagoPendiente = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pagoModalReserva || !clienteId || !empresaId) return

    const montoNum = Number(pagoMonto)
    if (Number.isNaN(montoNum) || montoNum <= 0) {
      toast({
        variant: 'destructive',
        title: 'Monto inválido',
        description: 'Ingresa un monto transferido mayor a 0.',
      })
      return
    }
    if (pagoReferencia.trim().length < 4) {
      toast({
        variant: 'destructive',
        title: 'Referencia inválida',
        description: 'La referencia de transferencia debe tener al menos 4 caracteres.',
      })
      return
    }
    if (!pagoComprobanteFile) {
      toast({
        variant: 'destructive',
        title: 'Comprobante requerido',
        description: 'Debes adjuntar una imagen o PDF del comprobante.',
      })
      return
    }

    setEnviandoPago(true)
    try {
      const subidaRes = await pagosService.subirComprobante(
        pagoComprobanteFile,
        empresaId,
        clienteId
      )
      if (!subidaRes.success || !subidaRes.url) {
        toast({
          variant: 'destructive',
          title: 'Error al subir comprobante',
          description: subidaRes.error || 'No se pudo cargar el archivo.',
        })
        return
      }

      const regRes = await pagosService.registrarPago({
        empresaId,
        clienteId,
        planId: null,
        reservaId: pagoModalReserva.id,
        monto: montoNum,
        metodo: 'transferencia',
        comprobanteUrl: subidaRes.url,
        referencia: pagoReferencia.trim(),
        notas: '[RESERVA_SUELTA]',
      })
      if (regRes.error) {
        toast({
          variant: 'destructive',
          title: 'Error al registrar pago',
          description: regRes.error,
        })
        return
      }

      const valRes = await reservasService.marcarReservaPagoEnValidacion(
        pagoModalReserva.id,
        montoNum
      )
      if (!valRes.success) {
        toast({
          variant: 'destructive',
          title: 'Aviso',
          description: valRes.error || 'El pago fue enviado, pero no se pudo actualizar el estado de la cita.',
        })
      } else {
        toast({
          title: 'Comprobante enviado',
          description: 'Tu pago quedó en validación. Aparecerá en el módulo de Pagos para aprobación.',
        })
      }

      setPagoModalReserva(null)
      await cargarTodosLosDatos()
    } finally {
      setEnviandoPago(false)
    }
  }

  // Cargar datos unificados del cliente
  const cargarTodosLosDatos = useCallback(async () => {
    if (!clienteId || !empresaId) {
      return
    }

    try {
      // 1. Cargar tiquetera y créditos
      const [tiqRes, credTotalRes] = await Promise.all([
        tiqueterasService.getTiqueteraActiva(clienteId, empresaId),
        tiqueterasService.getTotalCreditosDisponibles(clienteId, empresaId),
      ])

      const tiq = tiqRes.data || null
      setTiqueteraActiva(tiq)
      setCreditosDisponibles(credTotalRes.data ?? 0)

      if (!retosTabInicializadaRef.current) {
        retosTabInicializadaRef.current = true
        setSelectedRetosTab(tiq?.plan_id || 'global')
      }

      const planId = tiq?.plan_id || undefined

      // 2. Cargar Próxima Reserva, Citas con pago pendiente y Gamificación en paralelo
      const [
        proxRes,
        pendientesPagoRes,
        progresoRes,
        rankingGlobalRes,
        titulosPodioRes,
        rankingPlanRes,
        insigniasRes,
        historialRes,
        reglasRes,
      ] = await Promise.all([
        reservasService.obtenerProximaReservaUsuario(clienteId, empresaId),
        reservasService.obtenerReservasPagoPendienteUsuario(clienteId, empresaId),
        gamificacionService.obtenerProgresoGamificacion(clienteId, empresaId),
        gamificacionService.obtenerRankingPorPlan(empresaId, 'global', clienteId),
        gamificacionService.obtenerTitulosPodio(empresaId),
        planId
          ? gamificacionService.obtenerRankingPorPlan(empresaId, planId, clienteId)
          : Promise.resolve(null),
        gamificacionService.obtenerInsigniasUsuario(clienteId, empresaId),
        gamificacionService.obtenerHistorialAsistencias(clienteId, empresaId),
        gamificacionService.obtenerReglasXP(empresaId),
      ])

      // Actualizar estados
      if (proxRes.data) {
        setProximaReserva(proxRes.data)
      } else {
        setProximaReserva(null)
      }

      setReservasPendientesPago(pendientesPagoRes.data || [])

      if (progresoRes.data) {
        setProgresoGami(progresoRes.data)
      }

      setTitulosPodio(titulosPodioRes || {})

      if (rankingGlobalRes.data || rankingGlobalRes.ranking) {
        setRankingGlobal(rankingGlobalRes.ranking || rankingGlobalRes.data || [])
        setMiPosicionGlobal(rankingGlobalRes.miPosicion || 0)
      }

      if (planId && rankingPlanRes && (rankingPlanRes.data || rankingPlanRes.ranking)) {
        setRankingPlan(rankingPlanRes.ranking || rankingPlanRes.data || [])
        setMiPosicionRanking(rankingPlanRes.miPosicion || 0)
      } else {
        setRankingPlan([])
        setMiPosicionRanking(0)
      }

      if (insigniasRes) {
        const insigniasArr = Array.isArray(insigniasRes) ? insigniasRes : (insigniasRes as { data?: InsigniaUsuario[] }).data || []
        setInsignias(insigniasArr)
      }

      if (historialRes) {
        const histArr = Array.isArray(historialRes) ? historialRes : (historialRes as { data?: HistorialAsistenciaItem[] }).data || []
        setHistorialAsistencias(histArr)
      }

      if (reglasRes.data) {
        setReglasXp(reglasRes.data)
      }

      // Soporte Offline: Cachear próxima reserva
      if (proxRes.data) {
        try {
          const passPayload: ReservaPaseOffline = {
            reservaId: proxRes.data.id,
            codigoQR: currentUser?.codigo_qr || proxRes.data.codigo_qr || clienteId,
            clienteNombre: currentUser?.nombre_completo || vertical.clienteSingularLabel,
            clienteDocumento: currentUser?.documento || null,
            claseTitulo: proxRes.data.clase_titulo,
            instructorNombre: proxRes.data.instructor_nombre || vertical.profesionalSingularLabel,
            bicicletaNumero: proxRes.data.bicicleta_numero || 0,
            fecha: proxRes.data.fecha,
            horaInicio: proxRes.data.hora_inicio,
            horaFin: proxRes.data.hora_fin,
            estudioNombre: studioName,
            colorPrimario: currentPalette.primaryHex,
            guardadoEn: new Date().toISOString(),
          }
          await offlineService.guardarPaseOffline(passPayload)
          setOfflinePass(passPayload)
        } catch (e) {
          console.warn('[ClientDashboard] Error cacheando pase offline:', e)
        }
      }
    } catch (err) {
      console.warn('[ClientDashboard] Error cargando datos unificados:', err)
    } finally {
      setRefreshing(false)
    }
  }, [clienteId, empresaId, studioName, currentPalette.primaryHex, currentUser?.codigo_qr, currentUser?.nombre_completo, currentUser?.documento])

  useEffect(() => {
    cargarTodosLosDatos()
  }, [cargarTodosLosDatos])

  const cargarDatosRetos = useCallback(async () => {
    if (!empresaId) return
    setLoadingRetos(true)
    try {
      const [planesRes, resumenRes] = await Promise.all([
        tiqueterasService.getPlanesDisponibles(empresaId),
        gamificacionService.obtenerResumenGamificacionEmpresa(empresaId),
      ])
      setPlanesEmpresa(planesRes.data || [])
      setParticipantesEmpresa(resumenRes.data || [])
    } catch (err) {
      console.warn('[ClientDashboard] Error cargando datos de retos:', err)
    } finally {
      setLoadingRetos(false)
    }
  }, [empresaId])

  const cargarPremiosRetos = useCallback(
    async (planId: string) => {
      if (!empresaId) return
      setLoadingPremiosRetos(true)
      try {
        const res = await gamificacionService.obtenerPremiosPorPlan(empresaId, planId)
        setPremiosRetos(res.data || [])
      } catch (err) {
        console.warn('[ClientDashboard] Error cargando premios de retos:', err)
        setPremiosRetos([])
      } finally {
        setLoadingPremiosRetos(false)
      }
    },
    [empresaId]
  )

  useEffect(() => {
    cargarDatosRetos()
  }, [cargarDatosRetos])

  useEffect(() => {
    cargarPremiosRetos(selectedRetosTab)
  }, [selectedRetosTab, cargarPremiosRetos])

  const handleManualRefresh = async () => {
    setRefreshing(true)
    await Promise.all([
      cargarTodosLosDatos(),
      cargarDatosRetos(),
      cargarPremiosRetos(selectedRetosTab),
    ])
    toast({
      title: 'Datos sincronizados',
      description: 'Tu progreso, ranking y estado de reservas se han actualizado.',
    })
  }

  // Cálculos de Gamificación
  const puntosAcumulados = progresoGami?.puntos_acumulados ?? 0
  const infoNivel = calcularNivelUsuario(puntosAcumulados)
  const nombreNivel = NOMBRES_NIVELES[Math.min(infoNivel.nivel - 1, NOMBRES_NIVELES.length - 1)] || 'Potencia'

  // Métricas de salud / ejercicio basadas en asistencias reales confirmadas
  const asistenciasConfirmadas = historialAsistencias.length
  const caloriasQuemadas = asistenciasConfirmadas * 385
  const fcPromedio = asistenciasConfirmadas > 0 ? 142 : '--'
  const diasProgramados = tiqueteraActiva?.plan?.creditos ? tiqueteraActiva.plan.creditos : 0
  const diasCumplidos = tiqueteraActiva ? Math.min(asistenciasConfirmadas, diasProgramados) : 0
  const porcentajePlan = diasProgramados > 0 ? Math.min(100, Math.round((diasCumplidos / diasProgramados) * 100)) : 0
  const rachaSemanas = asistenciasConfirmadas === 0 ? 0 : Math.max(1, Math.floor(asistenciasConfirmadas / 3))

  // Nombre de pila para saludo
  const primerNombre = (currentUser?.nombre_completo || 'Alejandro').trim().split(' ')[0]

  // Avatar e iniciales estrictamente 2 letras (ej. SA para Santiago Arroyave)
  const avatarIniciales = useMemo(() => {
    const partes = (currentUser?.nombre_completo || 'Usuario')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    if (partes.length === 0) return 'U'
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
    return (partes[0][0] + partes[1][0]).toUpperCase()
  }, [currentUser?.nombre_completo])

  // Soporte para botón físico "Atrás" de Android dentro de ClientDashboard
  useEffect(() => {
    const handleBackPressed = (event: Event) => {
      const customEvent = event as CustomEvent<{ handled: boolean }>
      if (customEvent.detail?.handled) return

      if (showQrModal) {
        setShowQrModal(false)
        if (customEvent.detail) customEvent.detail.handled = true
        return
      }

      if (activeTab !== 'inicio') {
        setActiveTab('inicio')
        if (customEvent.detail) customEvent.detail.handled = true
      }
    }

    window.addEventListener('reserly:back-pressed', handleBackPressed)
    return () => {
      window.removeEventListener('reserly:back-pressed', handleBackPressed)
    }
  }, [showQrModal, activeTab])

  // Icono para la pestaña Clases según vertical
  const ClasesTabIcon = verticalConfig.showBicycleMap ? Bike : Calendar

  return (
    <div className="min-h-screen bg-background text-foreground pb-28 md:pb-12 transition-colors duration-200">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 sm:pt-6 space-y-6">
        {/* ============================================================ */}
        {/* 1. Cabecera Móvil e Identidad Dinámica de Marca Blanca       */}
        {/* ============================================================ */}
        <header className="flex items-center justify-between gap-3 pb-3 border-b border-border/60">
          {/* Logo y Nombre del Estudio Activo */}
          <div className="flex items-center gap-2.5 min-w-0">
            {estudioActivo?.logo_url ? (
              <img
                src={estudioActivo.logo_url}
                alt={estudioActivo.nombre}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-contain bg-white/5 border border-border/80 shadow-xs p-1"
              />
            ) : (
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-black text-white shadow-xs ${currentPalette.bgClass}`}
              >
                {estudioActivo?.nombre ? estudioActivo.nombre.charAt(0).toUpperCase() : 'R'}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block truncate">
                  {estudioActivo?.nombre || studioName || 'Reserly Studio'}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-foreground truncate">
                Hola, {primerNombre} 👋
              </h1>
            </div>
          </div>

          {/* Acciones de Cabecera: Refrescar */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Botón Refrescar */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-full text-muted-foreground hover:text-foreground"
              title="Sincronizar datos"
            >
              <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </header>

        {/* Notificación de Pase Offline si existe respaldo local */}
        {offlinePass && !proximaReserva && (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center justify-between text-xs text-amber-700 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Pase sin conexión disponible para <strong>{offlinePass.claseTitulo}</strong> ({offlinePass.fecha})</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowQrModal(true)}
              className="h-7 text-[11px] font-bold border-amber-500/40"
            >
              Ver Pase
            </Button>
          </div>
        )}

        {/* ============================================================ */}
        {/* PESTAÑA 1: INICIO (Perfil Gamificado y Progreso)             */}
        {/* ============================================================ */}
        {activeTab === 'inicio' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {/* 1.1 Tarjeta Superior de Nivel y XP */}
            <Card className="relative overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-muted/30 shadow-md">
              <div
                className={`absolute top-0 right-0 w-44 h-44 rounded-full bg-gradient-to-bl ${currentPalette.fromClass} ${currentPalette.toClass} opacity-10 blur-2xl pointer-events-none`}
              />

              <CardContent className="p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4">
                  {/* Avatar con anillo de progreso rojo */}
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <div
                        className="w-18 h-18 sm:w-20 sm:h-20 rounded-full border-2 border-background overflow-hidden flex items-center justify-center shadow-md ring-3 ring-rose-500/40"
                      >
                        {currentUser?.avatar_url && !avatarError ? (
                          <img
                            src={currentUser.avatar_url}
                            alt=""
                            onError={() => setAvatarError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-full h-full rounded-full bg-gradient-to-br from-rose-600 to-red-700 text-white font-bold text-2xl flex items-center justify-center select-none"
                          >
                            {avatarIniciales}
                          </div>
                        )}
                      </div>
                      <div className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-1 shadow-xs ring-2 ring-background">
                        <Trophy className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    <div className="text-center sm:text-left">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-center sm:justify-start gap-1">
                        <VerticalIcon className="w-3.5 h-3.5" />
                        {vertical.socioLabel} • {estudioActivo?.nombre || studioName}
                      </span>
                      <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                        Nivel {infoNivel.nivel} · {nombreNivel}
                      </h2>
                      <span className="text-xs text-muted-foreground">
                        {rankingGlobal.length > 0 && miPosicionGlobal > 0
                          ? `Posición #${miPosicionGlobal} en ${titulosPodio['global'] || vertical.podioTituloDefault}`
                          : rankingPlan.length > 0 && miPosicionRanking > 0
                          ? `Posición #${miPosicionRanking} en ${tiqueteraActiva?.plan?.nombre || 'la Liga del Plan'}`
                          : `Compite en ${titulosPodio['global'] || vertical.podioTituloDefault}`}
                      </span>
                    </div>
                  </div>

                  {/* Píldora de XP acumulados */}
                  <div className="shrink-0 flex sm:flex-col items-center sm:items-end gap-2">
                    <div
                      className={`px-3.5 py-1.5 rounded-full text-white text-xs sm:text-sm font-black shadow-xs flex items-center gap-1.5 ${currentPalette.bgClass}`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{puntosAcumulados.toLocaleString()} pts</span>
                    </div>
                  </div>
                </div>

                {/* Barra de Progreso al siguiente nivel */}
                <div className="mt-5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Avance a Nivel {infoNivel.nivel + 1}
                    </span>
                    <span className="font-mono font-medium">
                      {`${infoNivel.puntosEnNivel} / 300 pts para el siguiente nivel`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden p-0.5 border">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ease-out ${currentPalette.bgClass}`}
                      style={{ width: `${Math.max(5, infoNivel.porcentajeNivel)}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 1.1.5 Tarjeta Mi Resumen Profesional (solo rol === 'instructor') */}
            {esProfesional && (
              <Card className="border-emerald-500/30 bg-emerald-500/[0.03] shadow-sm overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <CardTitle className="text-base sm:text-lg font-bold">
                          Mi Resumen Profesional
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Tu actividad y agenda del día en {estudioActivo?.nombre || studioName}
                        </CardDescription>
                      </div>
                    </div>
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verificado
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {loadingResumenProfesional ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Cargando resumen profesional...</span>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                        {/* Métrica 1: Atenciones / Cortes / Clases */}
                        <div className="rounded-xl border border-border/70 bg-background p-3.5 flex items-center gap-3">
                          <div className={`p-2.5 rounded-xl bg-primary/10 ${currentPalette.textClass}`}>
                            <Award className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xl font-black text-foreground leading-none">
                              {resumenProfesional?.atenciones_realizadas ?? 0}
                            </p>
                            <p className="text-xs font-semibold text-muted-foreground mt-1 capitalize truncate">
                              {vertical.experienciaPluralLabel}
                            </p>
                          </div>
                        </div>

                        {/* Métrica 2: Próximas citas / turnos de hoy */}
                        <div className="rounded-xl border border-border/70 bg-background p-3.5 flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <CalendarCheck className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xl font-black text-foreground leading-none">
                              {resumenProfesional?.proximas_citas_hoy.length ?? 0}
                            </p>
                            <p className="text-xs font-semibold text-muted-foreground mt-1 truncate">
                              Próximas citas hoy
                            </p>
                          </div>
                        </div>

                        {/* Métrica 3: Calificación promedio */}
                        <div className="rounded-xl border border-border/70 bg-background p-3.5 flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
                            <Star className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-foreground leading-tight">
                              Sin calificaciones aún
                            </p>
                            <p className="text-xs font-semibold text-muted-foreground mt-1 truncate">
                              Calificación promedio
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Agenda rápida de hoy */}
                      <div className="rounded-xl border border-border/60 bg-background/80 p-3">
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Agenda rápida de hoy</span>
                        </div>
                        {resumenProfesional && resumenProfesional.proximas_citas_hoy.length > 0 ? (
                          <ul className="space-y-1.5">
                            {resumenProfesional.proximas_citas_hoy.slice(0, 4).map((cita, idx) => (
                              <li
                                key={cita.id || `${idx}-${cita.hora || cita.hora_inicio || 'cita'}`}
                                className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-muted/40"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono font-bold text-foreground shrink-0">
                                    {cita.hora || cita.hora_inicio || '--:--'}
                                  </span>
                                  <span className="font-semibold text-foreground truncate">
                                    {cita.cliente || cita.cliente_nombre || vertical.socioLabel}
                                  </span>
                                </div>
                                <span className="text-muted-foreground truncate shrink-0 max-w-[45%]">
                                  {cita.servicio || cita.clase_nombre || cita.titulo || vertical.sesionSingular}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-muted-foreground italic">
                            Sin turnos agendados para hoy
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 1.2 Fila de 3 Mini-Tarjetas de Métricas */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {esVerticalDeportiva ? (
                <>
                  {/* Tarjeta 1: Calorías */}
                  <Card className="border-border/60 bg-card/80 p-3 sm:p-4 text-center shadow-xs">
                    <div className="mx-auto w-8 h-8 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-1.5">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div className="text-base sm:text-xl font-black text-foreground tracking-tight">
                      {caloriasQuemadas}
                    </div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      kcal Quemadas
                    </div>
                  </Card>

                  {/* Tarjeta 2: FC Promedio */}
                  <Card className="border-border/60 bg-card/80 p-3 sm:p-4 text-center shadow-xs">
                    <div className="mx-auto w-8 h-8 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-1.5">
                      <Heart className="w-4 h-4" />
                    </div>
                    <div className="text-base sm:text-xl font-black text-foreground tracking-tight">
                      {fcPromedio} {fcPromedio !== '--' && <span className="text-xs font-normal">BPM</span>}
                    </div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      FC Promedio
                    </div>
                  </Card>
                </>
              ) : (
                <>
                  {/* Tarjeta 1: Sesiones Completadas */}
                  <Card className="border-border/60 bg-card/80 p-3 sm:p-4 text-center shadow-xs">
                    <div className="mx-auto w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="text-base sm:text-xl font-black text-foreground tracking-tight">
                      {asistenciasConfirmadas}
                    </div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      {vertical.sesionPlural} Comp.
                    </div>
                  </Card>

                  {/* Tarjeta 2: Puntos Acumulados */}
                  <Card className="border-border/60 bg-card/80 p-3 sm:p-4 text-center shadow-xs">
                    <div className="mx-auto w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-1.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="text-base sm:text-xl font-black text-foreground tracking-tight">
                      {puntosAcumulados.toLocaleString()} pts
                    </div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wider">
                      Puntos Acum.
                    </div>
                  </Card>
                </>
              )}

              {/* Tarjeta 3: Sesiones / Días Programados */}
              <Card className="border-border/60 bg-card/80 p-3 sm:p-4 text-center shadow-xs">
                <div className={`mx-auto w-8 h-8 rounded-full bg-primary/10 ${currentPalette.textClass} flex items-center justify-center mb-1.5`}>
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="text-base sm:text-xl font-black text-foreground tracking-tight">
                  {tiqueteraActiva ? `${diasCumplidos} / ${diasProgramados}` : '0 / 0'}
                </div>
                <div className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-wider">
                  {vertical.sesionPlural} Prog.
                </div>
              </Card>
            </div>

            {/* 1.3 Tarjeta Dividida de Cumplimiento del Plan y Racha */}
            <Card className="border-border/60 overflow-hidden shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/60">
                {/* Mitad Izquierda: Donut Progress Ring SVG */}
                <div className="p-4 sm:p-5 flex items-center gap-4">
                  <div className="relative w-18 h-18 sm:w-20 sm:h-20 shrink-0">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-muted/40"
                        strokeWidth="3.5"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className={`${currentPalette.textClass} transition-all duration-700 ease-out`}
                        strokeDasharray={`${porcentajePlan}, 100`}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center flex-col">
                      <span className="text-sm font-black text-foreground">
                        {porcentajePlan}%
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Cumplimiento de Plan
                    </span>
                    <h4 className="text-sm font-black text-foreground mt-0.5">
                      {tiqueteraActiva?.plan?.nombre || 'Sin plan activo'}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1">
                      Cumplidos: <span className="font-bold text-foreground">{diasCumplidos}</span> de{' '}
                      <span className="font-bold text-foreground">{diasProgramados}</span>{' '}
                      {vertical.sesionPlural.toLowerCase()}
                    </p>
                  </div>
                </div>

                {/* Mitad Derecha: Racha de Constancia */}
                <div className="p-4 sm:p-5 flex items-center gap-4 bg-muted/10">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 text-white flex items-center justify-center shadow-md shrink-0">
                    <Flame className="w-7 h-7 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Racha de Constancia
                    </span>
                    <h4 className="text-base sm:text-lg font-black text-foreground mt-0.5 flex items-center gap-1.5">
                      <span>{rachaSemanas} {rachaSemanas === 1 ? 'semana' : 'semanas'} activas</span>
                      <Sparkles className="w-4 h-4 text-amber-500" />
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1">
                      {asistenciasConfirmadas === 0
                        ? `Agenda y asiste a tu primera ${vertical.sesionSingular.toLowerCase()} para iniciar tu racha.`
                        : '¡Mantén el ritmo! Cada asistencia consecutiva suma bonos de puntos.'}
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* 1.4 Próxima Reserva y Pase QR */}
            <Card className="border-border/60 overflow-hidden shadow-sm">
              <CardHeader className="bg-muted/30 pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
                    <Calendar className={`w-4 h-4 ${currentPalette.textClass}`} />
                    <span>Tu Próxima Reserva</span>
                  </CardTitle>
                  {proximaReserva && (
                    <Badge variant="outline" className={`text-xs font-bold border-primary/30 ${currentPalette.textClass}`}>
                      Confirmada
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                {proximaReserva ? (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border bg-card">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-black text-foreground">
                            {proximaReserva.clase_titulo}
                          </span>
                          <Badge variant="secondary" className="text-[11px] font-bold">
                            {vertical.recursoSingular} #{proximaReserva.bicicleta_numero || '1'}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-y-1 gap-x-3">
                          <span className="flex items-center gap-1 font-medium text-foreground">
                            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                            {proximaReserva.hora_inicio} - {proximaReserva.hora_fin}
                          </span>
                          <span>•</span>
                          <span>Fecha: {proximaReserva.fecha}</span>
                          <span>•</span>
                          <span>{vertical.profesionalSingularLabel}: {proximaReserva.instructor_nombre || vertical.profesionalSingularLabel}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {proximaReservaPendienteTransferencia && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleAbrirModalPago(proximaReservaPendienteTransferencia)}
                            className="h-9 px-3 font-bold text-xs gap-1.5 border-purple-500/40 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Registrar pago / Subir comprobante</span>
                          </Button>
                        )}
                        <Button
                          onClick={() => setShowQrModal(true)}
                          className={`h-9 px-4 font-bold text-xs gap-1.5 ${currentPalette.bgClass} text-white shadow-xs hover:opacity-95`}
                        >
                          <QrIcon className="w-4 h-4" />
                          <span>Mostrar mi Pase QR</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-3">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                      <VerticalIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-foreground">
                        No tienes {vertical.sesionPlural.toLowerCase()} próximas agendadas
                      </h4>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Elige tu horario y aparta tu {vertical.recursoSingular.toLowerCase()} ahora mismo
                      </p>
                    </div>
                    <Button
                      onClick={() => {
                        setActiveTab('clases')
                        onNavigateToBooking()
                      }}
                      className={`font-bold text-xs gap-1.5 ${currentPalette.bgClass} text-white`}
                    >
                      <span>Reservar ahora</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {citasPendientesTransferencia.length > 0 && (
              <Card className="border-purple-500/30 shadow-sm overflow-hidden">
                <CardHeader className="bg-purple-500/5 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>Citas con pago pendiente por transferencia</span>
                    </CardTitle>
                    <Badge variant="secondary" className="text-xs font-bold">
                      {citasPendientesTransferencia.length}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-2.5">
                  {citasPendientesTransferencia.map((cita) => (
                    <div
                      key={cita.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border bg-card"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground">
                            {cita.clase_titulo}
                          </span>
                          <Badge variant="outline" className="text-[11px]">
                            {vertical.recursoSingular} #{cita.bicicleta_numero || '1'}
                          </Badge>
                          {cita.total > 0 && (
                            <Badge variant="secondary" className="text-[11px] font-mono">
                              ${cita.total.toLocaleString('es-CO')}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {cita.fecha} • {cita.hora_inicio}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleAbrirModalPago(cita)}
                        className="h-8 px-3 font-bold text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Registrar pago / Subir comprobante</span>
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* PESTAÑA 2: CLASES (Mapa Interactivo IndoorBikeMap)            */}
        {/* ============================================================ */}
        {activeTab === 'clases' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                  Horarios y Reserva de {vertical.recursoPlural}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Selecciona tu sesión e interactúa directamente sobre el mapa de la sala
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={cargarTodosLosDatos}
                className="h-8 text-xs gap-1"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Actualizar</span>
              </Button>
            </div>

            {/* Mapa de Bicicletas Incrustado */}
            <div className="rounded-2xl border bg-card p-2 sm:p-4 shadow-sm">
              <React.Suspense
                fallback={
                  <div className="flex flex-col items-center justify-center p-12 space-y-3">
                    <RotateCw className="w-6 h-6 animate-spin text-muted-foreground" />
                    <span className="text-xs text-muted-foreground font-medium">
                      Cargando mapa interactivo...
                    </span>
                  </div>
                }
              >
                <IndoorBikeMapLazy
                  currentUser={currentUser}
                  onReservaCompletada={() => {
                    cargarTodosLosDatos()
                    toast({
                      title: '¡Reserva confirmada!',
                      description: 'Tu cupo ha sido reservado y los puntos se han actualizado.',
                    })
                  }}
                  onVolverAlDashboard={() => setActiveTab('inicio')}
                  onCambiarEstudio={!isSingleTenant ? onNavigateToDirectory : undefined}
                />
              </React.Suspense>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PESTAÑA 3: RETOS (Torneo General, Planes, Premios y Ranking) */}
        {/* ============================================================ */}
        {activeTab === 'retos' && (() => {
          const planIdActivo = tiqueteraActiva?.plan_id || null
          const esTorneoGeneral = selectedRetosTab === 'global'
          const planSeleccionadoObj = !esTorneoGeneral
            ? planesEmpresa.find((p) => p.id === selectedRetosTab) || null
            : null

          const tituloCategoriaActual = esTorneoGeneral
            ? titulosPodio['global'] || 'Torneo General'
            : titulosPodio[selectedRetosTab] ||
              planSeleccionadoObj?.nombre ||
              tiqueteraActiva?.plan?.nombre ||
              'Plan'

          const rankingFiltrado = [...participantesEmpresa]
            .filter((p) => (esTorneoGeneral ? true : p.plan_id === selectedRetosTab))
            .sort((a, b) => {
              if (b.puntos_acumulados !== a.puntos_acumulados) {
                return b.puntos_acumulados - a.puntos_acumulados
              }
              return (b.porcentaje || 0) - (a.porcentaje || 0)
            })

          const miIdxEnRanking = currentUser?.id
            ? rankingFiltrado.findIndex((p) => p.usuario_id === currentUser.id || p.id === currentUser.id)
            : -1
          const miPosicionActual = miIdxEnRanking >= 0 ? miIdxEnRanking + 1 : 0

          const premiosOrdenados = [...premiosRetos]
            .filter((p) => p.puesto >= 1 && p.puesto <= 3)
            .sort((a, b) => a.puesto - b.puesto)

          const seleccionarTabRetos = (tabId: string) => {
            retosTabInicializadaRef.current = true
            setSelectedRetosTab(tabId)
          }

          return (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                  Mis Puntos y Premios
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  Compite con los participantes de {estudioActivo?.nombre || studioName} y consulta los premios vigentes.
                </p>
              </div>

              {/* Pestañas horizontales scrollables: Torneo General y Planes activos */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
                <button
                  type="button"
                  onClick={() => seleccionarTabRetos('global')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all shrink-0 ${
                    esTorneoGeneral
                      ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                      : 'bg-card text-foreground border-border/70 hover:bg-muted/50'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Torneo General</span>
                </button>

                {planesEmpresa.map((plan) => {
                  const isSelected = selectedRetosTab === plan.id
                  const isMiPlan = planIdActivo === plan.id

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => seleccionarTabRetos(plan.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all shrink-0 ${
                        isSelected
                          ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                          : 'bg-card text-foreground border-border/70 hover:bg-muted/50'
                      }`}
                    >
                      <span>{plan.nombre}</span>
                      {isMiPlan && (
                        <Badge
                          variant={isSelected ? 'secondary' : 'outline'}
                          className={`text-[9px] h-4 px-1.5 font-bold ${
                            isSelected ? 'bg-white/20 text-white border-0' : 'border-primary/40 text-primary'
                          }`}
                        >
                          Tu plan
                        </Badge>
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Premios reales de public.premios_plan en 3 filas horizontales compactas */}
              <Card className="border-border/60 overflow-hidden shadow-sm">
                <CardHeader className="py-3 px-4 border-b bg-muted/30">
                  <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">Premios · {tituloCategoriaActual}</span>
                  </CardTitle>
                </CardHeader>

                <CardContent className="p-3">
                  {loadingPremiosRetos ? (
                    <div className="py-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Cargando premios...</span>
                    </div>
                  ) : premiosOrdenados.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground">
                      Aún no hay premios configurados para esta categoría.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {premiosOrdenados.map((premio) => {
                        const esPrimero = premio.puesto === 1
                        const esSegundo = premio.puesto === 2
                        const medalla = premio.icono || (esPrimero ? '🥇' : esSegundo ? '🥈' : '🥉')

                        return (
                          <div
                            key={premio.id}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${
                              esPrimero
                                ? 'bg-amber-500/10 border-amber-500/35'
                                : esSegundo
                                ? 'bg-slate-500/10 border-slate-400/35'
                                : 'bg-orange-500/10 border-orange-500/30'
                            }`}
                          >
                            <span className="text-lg leading-none shrink-0">{medalla}</span>
                            <span className="text-xs font-black text-muted-foreground shrink-0 w-6">
                              {premio.puesto}°
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-foreground line-clamp-2 min-w-0 flex-1">
                              {premio.premio}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Ranking real de participantes */}
              <Card className="border-border/60 shadow-sm overflow-hidden">
                <CardHeader className="py-3 px-4 border-b bg-muted/30">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-sm sm:text-base font-bold truncate">
                        Ranking · {tituloCategoriaActual}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {rankingFiltrado.length}{' '}
                        {rankingFiltrado.length === 1 ? 'participante' : 'participantes'} en esta categoría
                      </CardDescription>
                    </div>
                    {miPosicionActual > 0 && (
                      <Badge variant="secondary" className="font-bold text-xs shrink-0">
                        Tu Puesto: #{miPosicionActual}
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {loadingRetos && participantesEmpresa.length === 0 ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Cargando ranking...</span>
                    </div>
                  ) : rankingFiltrado.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      Aún no hay participantes en esta clasificación.
                    </div>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {rankingFiltrado.map((p, idx) => {
                        const posicion = idx + 1
                        const esYo = p.usuario_id === currentUser?.id || p.id === currentUser?.id
                        const medallaPos =
                          posicion === 1 ? '🥇' : posicion === 2 ? '🥈' : posicion === 3 ? '🥉' : null

                        return (
                          <div
                            key={p.usuario_id}
                            className={`flex items-center justify-between px-3 py-2.5 sm:px-4 gap-2.5 transition-colors ${
                              esYo
                                ? 'bg-primary/10 font-bold border-l-4 border-l-primary'
                                : 'hover:bg-muted/30'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="w-10 text-center font-black text-xs shrink-0 flex items-center justify-center gap-0.5">
                                {medallaPos ? (
                                  <>
                                    <span className="text-sm leading-none">{medallaPos}</span>
                                    <span className="text-muted-foreground">#{posicion}</span>
                                  </>
                                ) : (
                                  <span className="text-muted-foreground">#{posicion}</span>
                                )}
                              </div>

                              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden border">
                                {p.avatar_url ? (
                                  <img
                                    src={p.avatar_url}
                                    alt={p.nombre_completo}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span>{p.nombre_completo.charAt(0).toUpperCase()}</span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs sm:text-sm font-bold text-foreground truncate">
                                    {p.nombre_completo}
                                  </span>
                                  {esYo && (
                                    <Badge variant="default" className="text-[9px] h-4 px-1.5 font-bold shrink-0">
                                      Tú
                                    </Badge>
                                  )}
                                </div>
                                <span className="text-[11px] text-muted-foreground block truncate">
                                  Progreso: {p.dias_cumplidos} / {p.dias_programados || 0}
                                </span>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs sm:text-sm font-black font-mono text-foreground block">
                                {p.puntos_acumulados.toLocaleString()} pts
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Desafíos y Reglas de Puntos Activas */}
              <Card className="border-border/60 shadow-xs">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-500" />
                    <span>Cómo ganar puntos</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Reglas de puntuación vigentes configuradas por {estudioActivo?.nombre || studioName}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(reglasXp.length > 0
                      ? reglasXp
                      : vertical.reglasXpSugeridas.map((sug, idx) => ({
                          id: `sug-${idx}`,
                          criterio: sug.nombre,
                          puntos_xp: sug.puntos,
                          descripcion: sug.descripcion,
                        }))
                    ).map((regla) => (
                      <div
                        key={regla.id}
                        className="p-3 rounded-xl border bg-muted/20 flex items-center justify-between gap-3"
                      >
                        <div>
                          <span className="text-xs font-bold text-foreground block">
                            {regla.criterio}
                          </span>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {regla.descripcion || 'Puntos automáticos al cumplir el objetivo'}
                          </p>
                        </div>
                        <Badge className={`font-mono font-black text-xs shrink-0 ${currentPalette.bgClass} text-white`}>
                          +{regla.puntos_xp} pts
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )
        })()}

        {/* ============================================================ */}
        {/* PESTAÑA 4: PROGRESO (Historial e Insignias)                  */}
        {/* ============================================================ */}
        {activeTab === 'progreso' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                Tu Progreso y Logros
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Insignias desbloqueadas y registro histórico de tus sesiones
              </p>
            </div>

            {/* 4.1 Medallero de 5 Insignias */}
            <Card className="border-border/60 shadow-sm">
              <CardHeader className="pb-3 border-b bg-muted/30">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Medal className="w-5 h-5 text-amber-500" />
                  <span>Medallero de Insignias</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  {insignias.filter((i) => i.desbloqueada).length} de {insignias.length || 5} insignias obtenidas
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {insignias.map((ins) => {
                    const desbloqueada = ins.desbloqueada

                    // Icono dinámico según insignia
                    const renderIcon = () => {
                      if (ins.id === 'primera-pedalada') return <Bike className="w-6 h-6" />
                      if (ins.id === 'a-tiempo') return <Clock className="w-6 h-6" />
                      if (ins.id === 'constancia') return <Flame className="w-6 h-6" />
                      if (ins.id === 'energia') return <Zap className="w-6 h-6" />
                      if (ins.id === 'referente') return <Crown className="w-6 h-6" />
                      return <Award className="w-6 h-6" />
                    }

                    return (
                      <div
                        key={ins.id}
                        className={`rounded-2xl p-3 sm:p-4 border text-center flex flex-col items-center justify-between transition-all relative ${
                          desbloqueada
                            ? 'bg-gradient-to-b from-amber-500/15 via-card to-card border-amber-500/40 shadow-xs'
                            : 'bg-muted/30 border-dashed border-border opacity-60'
                        }`}
                      >
                        {/* Estado icono */}
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-2 shadow-xs transition-transform ${
                            desbloqueada
                              ? 'bg-amber-500 text-white scale-105'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {desbloqueada ? renderIcon() : <Lock className="w-5 h-5" />}
                        </div>

                        <div>
                          <h4 className="text-xs font-bold text-foreground leading-tight">
                            {ins.titulo}
                          </h4>
                          <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2">
                            {ins.descripcion}
                          </p>
                        </div>

                        <div className="mt-2.5">
                          {desbloqueada ? (
                            <Badge variant="outline" className="text-[9px] font-bold text-amber-600 dark:text-amber-400 border-amber-500/40">
                              Desbloqueada
                            </Badge>
                          ) : (
                            <span className="text-[9px] text-muted-foreground font-mono">
                              Bloqueada
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* 4.2 Historial Cronológico de Asistencias */}
            <Card className="border-border/60 shadow-sm overflow-hidden">
              <CardHeader className="pb-3 border-b bg-muted/30">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Clock className={`w-4 h-4 ${currentPalette.textClass}`} />
                  <span>Historial de Asistencias</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Detalle de tus sesiones asistidas y puntos sumados
                </CardDescription>
              </CardHeader>

              <CardContent className="p-0">
                {historialAsistencias.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    Aún no registras asistencias confirmadas en {estudioActivo?.nombre || studioName}.
                  </div>
                ) : (
                  <div className="divide-y divide-border/60">
                    {historialAsistencias.map((h) => (
                      <div
                        key={h.id}
                        className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-muted/20 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-xs sm:text-sm font-bold text-foreground block">
                              {h.clase_titulo}
                            </span>
                            <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                              <span>{h.fecha}</span>
                              <span>•</span>
                              <span>{h.hora_inicio}</span>
                              <span>•</span>
                              <span>{vertical.recursoSingular} #{h.bicicleta_numero || '1'}</span>
                              <span>•</span>
                              <span>{h.instructor_nombre}</span>
                            </div>
                          </div>
                        </div>

                        <Badge className="font-mono font-black text-xs bg-emerald-600 text-white shrink-0">
                          +{h.puntos_xp} pts
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {citasPendientesTransferencia.length > 0 && (
              <Card className="border-purple-500/30 shadow-sm overflow-hidden">
                <CardHeader className="bg-purple-500/5 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>Citas con pago pendiente por transferencia</span>
                    </CardTitle>
                    <Badge variant="secondary" className="text-xs font-bold">
                      {citasPendientesTransferencia.length}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-2.5">
                  {citasPendientesTransferencia.map((cita) => (
                    <div
                      key={cita.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border bg-card"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground">
                            {cita.clase_titulo}
                          </span>
                          <Badge variant="outline" className="text-[11px]">
                            {vertical.recursoSingular} #{cita.bicicleta_numero || '1'}
                          </Badge>
                          {cita.total > 0 && (
                            <Badge variant="secondary" className="text-[11px] font-mono">
                              ${cita.total.toLocaleString('es-CO')}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {cita.fecha} • {cita.hora_inicio}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleAbrirModalPago(cita)}
                        className="h-8 px-3 font-bold text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Registrar pago / Subir comprobante</span>
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* PESTAÑA 5: PERFIL (ClientProfileView)                        */}
        {/* ============================================================ */}
        {activeTab === 'perfil' && (
          <div className="animate-in fade-in duration-200">
            <ClientProfileView
              currentUser={currentUser}
              onUserUpdated={(updated) => {
                setCurrentUser(updated)
                onUserUpdated?.(updated)
              }}
              tiqueteraActiva={tiqueteraActiva}
              creditosDisponibles={creditosDisponibles}
              onNavigateToPlanes={onNavigateToPlanes}
              onNavigateToDirectory={!isSingleTenant ? onNavigateToDirectory : undefined}
              onSignOut={onSignOut}
            />
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* 2. Barra de Navegación Inferior Móvil (Bottom Tab Bar)       */}
      {/* ============================================================ */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 px-1 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-around items-center shadow-lg"
        aria-label="Navegación Móvil"
      >
        {/* 1. Inicio */}
        <button
          onClick={() => setActiveTab('inicio')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-colors ${
            activeTab === 'inicio'
              ? `${currentPalette.textClass} font-bold scale-105`
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Inicio</span>
        </button>

        {/* 2. Clases */}
        <button
          onClick={() => setActiveTab('clases')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-colors ${
            activeTab === 'clases'
              ? `${currentPalette.textClass} font-bold scale-105`
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <ClasesTabIcon className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">{vertical.sesionPlural}</span>
        </button>

        {/* 3. Retos */}
        <button
          onClick={() => setActiveTab('retos')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-colors ${
            activeTab === 'retos'
              ? `${currentPalette.textClass} font-bold scale-105`
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Trophy className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Retos</span>
        </button>

        {/* 4. Progreso */}
        <button
          onClick={() => setActiveTab('progreso')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-colors ${
            activeTab === 'progreso'
              ? `${currentPalette.textClass} font-bold scale-105`
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <TrendingUp className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Progreso</span>
        </button>

        {/* 5. Perfil */}
        <button
          onClick={() => setActiveTab('perfil')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 transition-colors ${
            activeTab === 'perfil'
              ? `${currentPalette.textClass} font-bold scale-105`
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Perfil</span>
        </button>
      </nav>

      {/* ============================================================ */}
      {/* Modal Pase QR de Reserva Activa                             */}
      {/* ============================================================ */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-3xl p-6 max-w-sm w-full flex flex-col items-center text-center shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-500 hover:text-slate-900 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-3">
              <QrIcon className="w-6 h-6" />
            </div>

            <h3 className="text-xl font-black tracking-tight mb-1">
              {vertical.paseQrLabel}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {proximaReserva?.clase_titulo || offlinePass?.claseTitulo || 'Reserva Activa'}
            </p>

            {(() => {
              const qrCodeValue =
                proximaReserva?.codigo_qr ||
                offlinePass?.codigoQR ||
                currentUser?.codigo_qr ||
                currentUser?.id ||
                'RESERLY-QR-DEFAULT'

              const handleCopiarCodigoQr = async () => {
                try {
                  await navigator.clipboard.writeText(qrCodeValue)
                  setQrCopiado(true)
                  toast({
                    variant: 'success',
                    title: 'Código copiado',
                    description: `${qrCodeValue} copiado al portapapeles.`,
                  })
                  window.setTimeout(() => setQrCopiado(false), 2000)
                } catch {
                  toast({
                    variant: 'destructive',
                    title: 'No se pudo copiar',
                    description: 'Selecciona y copia el código manualmente.',
                  })
                }
              }

              return (
                <>
                  <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-md mb-3">
                    <QRCode
                      value={qrCodeValue}
                      size={200}
                      showValue={false}
                      showActions={false}
                    />
                  </div>

                  <div className="w-full flex items-center justify-between gap-2 bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 mb-4">
                    <span className="select-all font-mono text-xs font-bold text-slate-800 truncate">
                      {qrCodeValue}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleCopiarCodigoQr}
                      className="h-7 px-2.5 text-[11px] font-bold shrink-0 bg-white border-slate-300 text-slate-800 hover:bg-slate-200 gap-1"
                    >
                      {qrCopiado ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )
            })()}

            <div className="bg-slate-100 rounded-xl p-3 w-full text-xs text-slate-700 space-y-1 mb-4">
              <div className="flex justify-between">
                <span className="text-slate-500">{vertical.recursoSingular}:</span>
                <span className="font-bold">
                  #{proximaReserva?.bicicleta_numero || offlinePass?.bicicletaNumero || '1'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Horario:</span>
                <span className="font-bold">
                  {proximaReserva?.hora_inicio || offlinePass?.horaInicio || '07:00'} -{' '}
                  {proximaReserva?.hora_fin || offlinePass?.horaFin || '08:00'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{vertical.socioLabel}:</span>
                <span className="font-bold">{currentUser?.nombre_completo || offlinePass?.clienteNombre || vertical.socioLabel}</span>
              </div>
            </div>

            <Button
              onClick={() => setShowQrModal(false)}
              className="w-full bg-slate-900 text-white hover:bg-slate-800 font-bold"
            >
              Cerrar
            </Button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL COMPACTO: REGISTRAR PAGO POR TRANSFERENCIA             */}
      {/* ============================================================ */}
      {pagoModalReserva && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <Card className="w-full max-w-md shadow-2xl border-purple-500/30 bg-card overflow-hidden">
            <CardHeader className="pb-3 border-b bg-purple-500/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Registrar pago / Subir comprobante</span>
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  {pagoModalReserva.clase_titulo} • {pagoModalReserva.fecha} {pagoModalReserva.hora_inicio}
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setPagoModalReserva(null)}
                disabled={enviandoPago}
                className="text-muted-foreground hover:text-foreground p-1"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </CardHeader>
            <form onSubmit={handleEnviarPagoPendiente}>
              <CardContent className="pt-4 space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground block">
                    Monto transferido ($)
                  </label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    required
                    value={pagoMonto ? Number(pagoMonto).toLocaleString('es-CO') : ''}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '')
                      setPagoMonto(raw)
                    }}
                    placeholder="Ej: 25.000"
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground block">
                    Referencia de transferencia (mín. 4 caracteres)
                  </label>
                  <Input
                    type="text"
                    required
                    minLength={4}
                    value={pagoReferencia}
                    onChange={(e) => setPagoReferencia(e.target.value)}
                    placeholder="Ej: 839201"
                    className="h-9 text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground block">
                    Comprobante (Imagen o PDF)
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-md border border-dashed border-border bg-background hover:bg-muted/40 cursor-pointer text-xs">
                    <Upload className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="truncate">
                      {pagoComprobanteFile
                        ? pagoComprobanteFile.name
                        : 'Seleccionar imagen o PDF del comprobante'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handlePagoComprobanteChange}
                      className="hidden"
                    />
                  </label>
                  {pagoComprobantePreview && (
                    <img
                      src={pagoComprobantePreview}
                      alt="Vista previa comprobante"
                      className="mt-2 max-h-28 rounded border object-contain"
                    />
                  )}
                </div>
              </CardContent>
              <div className="p-4 border-t bg-muted/20 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPagoModalReserva(null)}
                  disabled={enviandoPago}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={enviandoPago}
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs gap-1.5"
                >
                  {enviandoPago ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Enviar comprobante</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
