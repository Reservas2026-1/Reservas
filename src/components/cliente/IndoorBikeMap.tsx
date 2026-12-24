import React, { useState, useEffect, useId, useMemo } from 'react'
import {
  Bike,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Zap,
  Users,
  Bell,
  Clock4,
  LogOut,
  Info,
  Sun,
  Moon,
  X,
  RotateCcw,
  Building2,
  Smartphone,
  Upload,
  Banknote,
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
  clasesService,
  type ClaseConOcupacion,
  type BicicletaOcupacion,
  type ProfesionalConExperiencia,
} from '@/services/clasesService'
import { reservasService, type CrearReservaParams } from '@/services/reservasService'
import { tiqueterasService, type TiqueteraConPlan } from '@/services/tiqueterasService'
import { pagosService } from '@/services/pagosService'
import { offlineService } from '@/services/offlineService'
import type { Tables, CrearReservaSeguraResponse } from '@/types/database'

interface IndoorBikeMapProps {
  currentUser?: Tables<'perfiles'> | null
  onReservaCompletada?: (response: CrearReservaSeguraResponse) => void
  onVolverAlDashboard?: () => void
  onCambiarEstudio?: () => void
}

type TurnoFiltro = 'todas' | 'manana' | 'tarde' | 'noche'

interface DiaSemanaInfo {
  fecha: string
  diaNombre: string
  diaCorto: string
  etiquetaFecha: string
}

interface BloqueHorarioSemanal {
  id: string
  fecha: string
  diaNombre: string
  diaCorto: string
  etiquetaFecha: string
  turno: 'manana' | 'tarde' | 'noche'
  horaInicio: string
  horaFin: string
  titulo: string
  instructorNombre: string
  cuposDisponibles: number
  cuposOcupados: number
  capacidadTotal: number
  claseRef?: ClaseConOcupacion
}

const DIAS_SEMANA_NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const DIAS_SEMANA_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function formatDateIso(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getSemanaDeFecha(fechaIso: string): DiaSemanaInfo[] {
  const parsed = new Date(`${fechaIso}T12:00:00`)
  const baseDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed
  const dayOfWeek = baseDate.getDay() // 0 = domingo, 1 = lunes ... 6 = sábado
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek

  const monday = new Date(baseDate)
  monday.setDate(baseDate.getDate() + diffToMonday)

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + idx)
    const fecha = formatDateIso(d)
    return {
      fecha,
      diaNombre: DIAS_SEMANA_NOMBRES[idx],
      diaCorto: DIAS_SEMANA_CORTOS[idx],
      etiquetaFecha: `${String(d.getDate()).padStart(2, '0')} ${MESES_CORTOS[d.getMonth()]}`,
    }
  })
}

function getFranjaHoraria(horaInicio: string): 'manana' | 'tarde' | 'noche' {
  const hora = Number.parseInt(horaInicio.slice(0, 2), 10)
  if (Number.isNaN(hora) || hora < 12) return 'manana' // 05:00 - 11:59
  if (hora < 18) return 'tarde' // 12:00 - 17:59
  return 'noche' // 18:00 - 23:59
}

function esTurnoManana(horaInicio: string): boolean {
  return getFranjaHoraria(horaInicio) === 'manana'
}

function formatHora12h(hora24: string): string {
  const [hStr = '00', mStr = '00'] = hora24.split(':')
  const h = Number.parseInt(hStr, 10)
  if (Number.isNaN(h)) return hora24.slice(0, 5)
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${String(h12).padStart(2, '0')}:${mStr.slice(0, 2)} ${period}`
}

function normalizeNombreProfesional(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function getProfesionalInitials(nombre?: string | null): string {
  const parts = (nombre || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'PR'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

const BarberChairSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M8 4h8a1 1 0 0 1 1 1v5H7V5a1 1 0 0 1 1-1Z" />
    <path d="M6 10h12v3a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-3Z" />
    <path d="M5 10v3" />
    <path d="M19 10v3" />
    <path d="M12 15v5" />
    <path d="M8 20h8" />
    <path d="M9 17h6" />
  </svg>
)

export const IndoorBikeMap: React.FC<IndoorBikeMapProps> = ({
  currentUser,
  onReservaCompletada,
  onVolverAlDashboard,
}) => {
  const { currentPalette, empresaId, studioName, estudioActivo, verticalConfig } = useBranding()
  const vertical = useMemo(
    () => getVerticalConfig(estudioActivo?.tipo_negocio),
    [estudioActivo?.tipo_negocio]
  )
  const VerticalIcon = getVerticalIcon(vertical.iconName)
  const sesionMasculina = ['Turno', 'WOD'].includes(verticalConfig.sesionSingular)
  const confirmClassId = useId()
  const confirmBikeId = useId()

  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  )
  const [clases, setClases] = useState<ClaseConOcupacion[]>([])
  const [claseSeleccionada, setClaseSeleccionada] = useState<ClaseConOcupacion | null>(null)
  const [bicicletas, setBicicletas] = useState<BicicletaOcupacion[]>([])
  const [selectedBici, setSelectedBici] = useState<BicicletaOcupacion | null>(null)
  const [tiqueteraActiva, setTiqueteraActiva] = useState<TiqueteraConPlan | null>(null)
  const [precioSesionSuelta, setPrecioSesionSuelta] = useState<number>(0)
  const [datosPagoEmpresa] = useState<{
    nequi?: string | null
    bancolombia?: string | null
    titular?: string | null
    instrucciones?: string | null
  } | null>(null)
  const [metodoPagoSuelta, setMetodoPagoSuelta] = useState<'efectivo' | 'transferencia'>('efectivo')
  const [referenciaPago, setReferenciaPago] = useState<string>('')
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null)
  const [comprobantePreview, setComprobantePreview] = useState<string | null>(null)

  // Planificación semanal y doble filtro combinable (Franja Horaria + Cancha/Salón/Clase)
  const cantidadReservas = 1
  const [filtroTurno, setFiltroTurno] = useState<TurnoFiltro>('todas')
  const [filtroRecursoClase, setFiltroRecursoClase] = useState<string>('todos')
  const [filtroProfesionalId, setFiltroProfesionalId] = useState<string>('todos')
  const [clasesSemana, setClasesSemana] = useState<ClaseConOcupacion[]>([])
  const [loadingSemana, setLoadingSemana] = useState<boolean>(false)
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([])
  const [profesionalesEmpresa, setProfesionalesEmpresa] = useState<ProfesionalConExperiencia[]>([])

  // Estados de carga y modales
  const [, setLoadingClases] = useState(false)
  const [loadingBicis, setLoadingBicis] = useState(false)
  const [bookingInProgress, setBookingInProgress] = useState(false)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [reservaExitoData, setReservaExitoData] = useState<CrearReservaSeguraResponse | null>(null)
  const [reservasConfirmadasCount, setReservasConfirmadasCount] = useState<number>(1)
  const [errorReserva, setErrorReserva] = useState<string | null>(null)

  // Estados de Lista de Espera (Waitlist)
  const [waitlistState, setWaitlistState] = useState<{
    enEspera: boolean
    turno?: number
    item?: { id: string; estado: string } | null
    estado?: string
  }>({ enEspera: false })
  const [loadingWaitlist, setLoadingWaitlist] = useState<boolean>(false)
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({})
  const [modalWaitlistExito, setModalWaitlistExito] = useState<{
    turno: number
    mensaje: string
  } | null>(null)

  // Datos del formulario de confirmación (pre-cargados si hay sesión)
  const [nombre, setNombre] = useState(
    currentUser?.nombre_completo?.trim() || currentUser?.email?.split('@')[0] || ''
  )
  const [documento, setDocumento] = useState(currentUser?.documento || '')
  const [telefono, setTelefono] = useState(currentUser?.telefono || '')
  const [email, setEmail] = useState(currentUser?.email || '')

  useEffect(() => {
    if (!currentUser) return
    setNombre(currentUser.nombre_completo?.trim() || currentUser.email?.split('@')[0] || '')
    setDocumento(currentUser.documento || '')
    setTelefono(currentUser.telefono || '')
    setEmail(currentUser.email || '')
  }, [currentUser])

  // Días Lunes a Domingo de la semana de `fechaSeleccionada`
  const semanaDias = useMemo(() => getSemanaDeFecha(fechaSeleccionada), [fechaSeleccionada])
  const lunesSemana = semanaDias[0]?.fecha || fechaSeleccionada
  const domingoSemana = semanaDias[6]?.fecha || fechaSeleccionada

  // Cargar profesionales activos de la empresa con su experiencia real
  useEffect(() => {
    let cancelled = false
    const cargarProfesionales = async () => {
      if (!empresaId) {
        setProfesionalesEmpresa([])
        return
      }
      try {
        const res = await clasesService.getProfesionalesConExperiencia(empresaId)
        if (!cancelled && res.data) {
          setProfesionalesEmpresa(res.data)
        }
      } catch {
        if (!cancelled) setProfesionalesEmpresa([])
      }
    }
    void cargarProfesionales()
    return () => {
      cancelled = true
    }
  }, [empresaId])

  // 1. Cargar clases del día para la empresa activa
  useEffect(() => {
    let isMounted = true
    const cargarClases = async () => {
      setLoadingClases(true)
      try {
        const res = await clasesService.getClasesByFecha(empresaId, fechaSeleccionada)
        if (isMounted) {
          if (res.error) {
            toast({
              variant: 'destructive',
              title: 'Error cargando sesiones',
              description: res.error,
            })
            setClases([])
            setClaseSeleccionada(null)
          } else {
            const lista = res.data || []
            setClases(lista)
            setClaseSeleccionada((prev) =>
              prev && lista.some((c) => c.id === prev.id) ? prev : null
            )
          }
        }
      } catch (err) {
        if (isMounted) {
          toast({
            variant: 'destructive',
            title: 'Error de conexión',
            description: err instanceof Error ? err.message : 'No se pudieron consultar las clases',
          })
          setClases([])
          setClaseSeleccionada(null)
        }
      } finally {
        if (isMounted) setLoadingClases(false)
      }
    }

    cargarClases()
    return () => {
      isMounted = false
    }
  }, [empresaId, fechaSeleccionada])

  // 1b. Cargar clases de toda la semana (Lunes a Domingo) para la grilla semanal
  useEffect(() => {
    let isMounted = true
    const cargarSemana = async () => {
      setLoadingSemana(true)
      try {
        const res = await clasesService.getClasesByRangoFechas(empresaId, lunesSemana, domingoSemana)
        if (isMounted) {
          if (res.error) {
            toast({
              variant: 'destructive',
              title: 'Error cargando grilla semanal',
              description: res.error,
            })
            setClasesSemana([])
          } else {
            setClasesSemana(res.data || [])
          }
        }
      } catch {
        if (isMounted) {
          setClasesSemana([])
        }
      } finally {
        if (isMounted) setLoadingSemana(false)
      }
    }

    cargarSemana()
    return () => {
      isMounted = false
    }
  }, [empresaId, lunesSemana, domingoSemana])

  // Construir grilla semanal Lunes a Domingo con franjas de Mañana, Tarde y Noche reales
  const bloquesSemanales = useMemo<BloqueHorarioSemanal[]>(() => {
    const lista: BloqueHorarioSemanal[] = []

    semanaDias.forEach((dia) => {
      const clasesDia = clasesSemana.filter((c) => c.fecha === dia.fecha)

      clasesDia.forEach((clase) => {
        const turno = getFranjaHoraria(clase.hora_inicio)
        lista.push({
          id: `slot-${dia.fecha}-${turno}-${clase.id}`,
          fecha: dia.fecha,
          diaNombre: dia.diaNombre,
          diaCorto: dia.diaCorto,
          etiquetaFecha: dia.etiquetaFecha,
          turno,
          horaInicio: clase.hora_inicio.slice(0, 5),
          horaFin: clase.hora_fin.slice(0, 5),
          titulo: clase.titulo,
          instructorNombre: clase.instructor?.nombre_completo || vertical.profesionalSingularLabel,
          cuposDisponibles: clase.cuposDisponibles,
          cuposOcupados: clase.cuposOcupados,
          capacidadTotal: clase.capacidadTotal,
          claseRef: clase,
        })
      })
    })

    return lista
  }, [semanaDias, clasesSemana])

  const selectedBloques = useMemo(
    () =>
      selectedSlotIds
        .map((id) => bloquesSemanales.find((b) => b.id === id))
        .filter((b): b is BloqueHorarioSemanal => Boolean(b)),
    [selectedSlotIds, bloquesSemanales]
  )

  // Opciones reales de Cancha / Salón / Clase disponibles en el día o la semana
  const opcionesRecursoClase = useMemo(() => {
    const set = new Set<string>()
    clases.forEach((c) => {
      if (c.titulo?.trim()) set.add(c.titulo.trim())
    })
    clasesSemana.forEach((c) => {
      if (c.titulo?.trim()) set.add(c.titulo.trim())
    })
    return Array.from(set)
  }, [clases, clasesSemana])

  // Todos los profesionales de la empresa (+ instructores presentes en sesiones cargadas)
  const opcionesProfesionales = useMemo(() => {
    const map = new Map<string, string>()
    profesionalesEmpresa.forEach((prof) => {
      if (prof.id && prof.nombre_completo) {
        map.set(prof.id, prof.nombre_completo)
      }
    })
    clases.forEach((c) => {
      if (c.instructor_id && c.instructor?.nombre_completo && !map.has(c.instructor_id)) {
        map.set(c.instructor_id, c.instructor.nombre_completo)
      }
    })
    clasesSemana.forEach((c) => {
      if (c.instructor_id && c.instructor?.nombre_completo && !map.has(c.instructor_id)) {
        map.set(c.instructor_id, c.instructor.nombre_completo)
      }
    })
    return Array.from(map.entries()).map(([id, nombre]) => ({ id, nombre }))
  }, [profesionalesEmpresa, clases, clasesSemana])

  // Cambiar de día limpia la selección de hora y recurso
  const handleCambiarFecha = (nuevaFecha: string) => {
    setFechaSeleccionada(nuevaFecha)
    setFiltroProfesionalId('todos')
    setClaseSeleccionada(null)
    setSelectedBici(null)
    setSelectedSlotIds([])
  }

  const handleCambiarSemana = (deltaDias: number) => {
    const [y, m, d] = fechaSeleccionada.split('-').map((n) => Number.parseInt(n, 10))
    const base = new Date(y, (m || 1) - 1, d || 1)
    base.setDate(base.getDate() + deltaDias)
    const yyyy = base.getFullYear()
    const mm = String(base.getMonth() + 1).padStart(2, '0')
    const dd = String(base.getDate()).padStart(2, '0')
    handleCambiarFecha(`${yyyy}-${mm}-${dd}`)
  }

  // Cambiar filtro de franja horaria sin preseleccionar automáticamente una hora
  const handleChangeFiltroTurno = (nuevoFiltro: TurnoFiltro) => {
    setFiltroTurno(nuevoFiltro)
    const filtradas = clases.filter((c) => {
      const pasaFranja = nuevoFiltro === 'todas' || getFranjaHoraria(c.hora_inicio) === nuevoFiltro
      const pasaRecurso =
        filtroRecursoClase === 'todos' || c.titulo?.trim() === filtroRecursoClase
      const pasaProfesional =
        filtroProfesionalId === 'todos' || c.instructor_id === filtroProfesionalId
      return pasaFranja && pasaRecurso && pasaProfesional
    })
    if (claseSeleccionada && !filtradas.some((c) => c.id === claseSeleccionada.id)) {
      setClaseSeleccionada(null)
      setSelectedBici(null)
      setSelectedSlotIds([])
    }
  }

  // Cambiar filtro de Cancha / Salón / Clase sin preseleccionar automáticamente una hora
  const handleChangeFiltroRecursoClase = (nuevoRecurso: string) => {
    setFiltroRecursoClase(nuevoRecurso)
    const filtradas = clases.filter((c) => {
      const pasaFranja = filtroTurno === 'todas' || getFranjaHoraria(c.hora_inicio) === filtroTurno
      const pasaRecurso = nuevoRecurso === 'todos' || c.titulo?.trim() === nuevoRecurso
      const pasaProfesional =
        filtroProfesionalId === 'todos' || c.instructor_id === filtroProfesionalId
      return pasaFranja && pasaRecurso && pasaProfesional
    })
    if (claseSeleccionada && !filtradas.some((c) => c.id === claseSeleccionada.id)) {
      setClaseSeleccionada(null)
      setSelectedBici(null)
      setSelectedSlotIds([])
    }
  }

  // Cambiar filtro por Profesional sin preseleccionar automáticamente una hora
  const handleChangeFiltroProfesional = (nuevoProfId: string) => {
    setFiltroProfesionalId(nuevoProfId)
    const filtradas = clases.filter((c) => {
      const pasaFranja = filtroTurno === 'todas' || getFranjaHoraria(c.hora_inicio) === filtroTurno
      const pasaRecurso =
        filtroRecursoClase === 'todos' || c.titulo?.trim() === filtroRecursoClase
      const pasaProfesional = nuevoProfId === 'todos' || c.instructor_id === nuevoProfId
      return pasaFranja && pasaRecurso && pasaProfesional
    })
    if (claseSeleccionada && !filtradas.some((c) => c.id === claseSeleccionada.id)) {
      setClaseSeleccionada(null)
      setSelectedBici(null)
      setSelectedSlotIds([])
    }
  }

  // 2. Cargar tiquetera activa del cliente y tarifa de sesión suelta / datos de pago
  useEffect(() => {
    const cargarTiquetera = async () => {
      if (!currentUser?.id) return
      try {
        const res = await tiqueterasService.getTiqueteraActiva(currentUser.id, empresaId)
        if (res.data) {
          setTiqueteraActiva(res.data)
        } else {
          setTiqueteraActiva(null)
        }
      } catch (e) {
        console.warn('Error al consultar tiquetera activa:', e)
      }
    }
    cargarTiquetera()
  }, [currentUser?.id, empresaId])

  useEffect(() => {
    let cancelled = false
    const cargarTarifaYDatosPago = async () => {
      if (!empresaId) return
      try {
        const planesRes = await pagosService.getPlanesEmpresa(empresaId)
        if (!cancelled) {
          const planSuelto = (planesRes.data || []).find((p) => p.creditos === 1)
          setPrecioSesionSuelta(planSuelto?.precio ?? 0)
        }
      } catch (e) {
        console.warn('Error al consultar tarifa de sesión suelta:', e)
      }
    }
    void cargarTarifaYDatosPago()
    return () => {
      cancelled = true
    }
  }, [empresaId])

  // 3. Cargar la grilla de bicicletas para la clase seleccionada
  useEffect(() => {
    let isMounted = true
    const cargarBicicletas = async () => {
      if (!claseSeleccionada) {
        if (isMounted) setBicicletas([])
        return
      }
      setLoadingBicis(true)
      setSelectedBici(null)

      try {
        const res = await clasesService.getBicicletasParaClase(
          claseSeleccionada.id,
          empresaId,
          claseSeleccionada.capacidad
        )
        if (isMounted) {
          if (res.error && (!res.data || res.data.length === 0)) {
            toast({
              variant: 'destructive',
              title: 'Aviso de carga de puestos',
              description: res.error,
            })
          }

          const listaBicis = res.data && res.data.length > 0 ? [...res.data] : []
          setBicicletas(listaBicis)
        }
      } catch {
        if (isMounted) {
          setBicicletas([])
        }
      } finally {
        if (isMounted) setLoadingBicis(false)
      }
    }

    cargarBicicletas()
    return () => {
      isMounted = false
    }
  }, [claseSeleccionada, empresaId, verticalConfig.recursoSingular])

  // 4. Consultar si el usuario está en lista de espera de la clase activa
  useEffect(() => {
    let isMounted = true
    const verificarListaEspera = async () => {
      if (!claseSeleccionada) return
      const usuarioId = currentUser?.id || 'usr-demo-01'

      try {
        const res = await reservasService.getListaEsperaUsuario(usuarioId, claseSeleccionada.id)
        if (isMounted && res.data) {
          setWaitlistState({
            enEspera: res.data.enEspera,
            turno: res.data.turno,
            item: res.data.item ? { id: res.data.item.id, estado: res.data.item.estado } : null,
            estado: res.data.item?.estado,
          })
        }
      } catch (err) {
        console.warn('[IndoorBikeMap] Verificación de lista de espera:', err)
      }
    }

    verificarListaEspera()
    return () => {
      isMounted = false
    }
  }, [claseSeleccionada, currentUser?.id])

  // Manejar click en un bloque de la grilla semanal (seleccionar / deseleccionar)
  const handleToggleBloqueSemanal = (bloque: BloqueHorarioSemanal) => {
    if (bloque.cuposDisponibles === 0) return

    const yaSeleccionado = selectedSlotIds.includes(bloque.id)

    if (yaSeleccionado) {
      setSelectedSlotIds([])
      setClaseSeleccionada(null)
      setSelectedBici(null)
      return
    }

    // Reserva directa de 1 horario a la vez
    setSelectedSlotIds([bloque.id])
    setSelectedBici(null)

    // Sincronizar la vista del día y la clase activa con el bloque recién elegido
    if (bloque.fecha !== fechaSeleccionada) {
      setFechaSeleccionada(bloque.fecha)
    }
    if (bloque.claseRef) {
      setClaseSeleccionada(bloque.claseRef)
    }
  }

  const handleLimpiarSeleccionSemanal = () => {
    setSelectedSlotIds([])
  }

  // Puestos libres y cálculo de si la clase está al 100% de ocupación
  const puestosLibres = bicicletas.filter(
    (b) => b.activo && !b.ocupada && b.estado === 'disponible'
  ).length
  const claseLleno =
    (claseSeleccionada && claseSeleccionada.cuposDisponibles === 0) ||
    (bicicletas.length > 0 && puestosLibres === 0)

  // Manejar click en una bicicleta
  const handleSelectBike = (bike: BicicletaOcupacion) => {
    if (!bike.activo || bike.ocupada || bike.estado === 'mantenimiento' || bike.estado === 'baja') {
      return
    }
    setSelectedBici(bike)
  }

  const tieneTiqueteraActiva = Boolean(
    tiqueteraActiva && (tiqueteraActiva.creditos_disponibles ?? 0) > 0
  )

  const formatCOP = (valor: number) =>
    new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(valor)

  // Abrir modal de confirmación
  const handleAbrirConfirmacion = () => {
    if (!selectedBici || !claseSeleccionada) return
    setErrorReserva(null)
    setMetodoPagoSuelta('efectivo')
    setReferenciaPago('')
    setComprobanteFile(null)
    setComprobantePreview(null)
    setShowConfirmModal(true)
  }

  const handleComprobanteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    if (!file) {
      setComprobanteFile(null)
      setComprobantePreview(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorReserva('El comprobante no debe superar los 5 MB.')
      return
    }
    setErrorReserva(null)
    setComprobanteFile(file)
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = () => setComprobantePreview(reader.result as string)
      reader.readAsDataURL(file)
    } else {
      setComprobantePreview(null)
    }
  }

  // Inscribirse a la lista de espera cuando la clase está llena
  const handleInscribirListaEspera = async () => {
    if (!claseSeleccionada) return
    setLoadingWaitlist(true)
    setErrorReserva(null)

    const usuarioId = currentUser?.id || 'usr-demo-01'

    try {
      const res = await reservasService.inscribirListaEspera(claseSeleccionada.id, usuarioId, empresaId)
      if (res.success) {
        const turnoAsignado = res.turno || 1
        setWaitlistState({
          enEspera: true,
          turno: turnoAsignado,
          item: { id: res.id || `le-${Date.now()}`, estado: 'esperando' },
          estado: 'esperando',
        })

        setModalWaitlistExito({
          turno: turnoAsignado,
          mensaje:
            res.mensaje ||
            `¡Estás en la posición #${turnoAsignado}! Si un ciclista cancela con más de 2 horas de anticipación, serás notificado automáticamente.`,
        })
      } else {
        setErrorReserva(res.error || 'No fue posible registrarte en la lista de espera.')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inesperado en la lista de espera'
      setErrorReserva(msg)
    } finally {
      setLoadingWaitlist(false)
    }
  }

  // Salir de la lista de espera
  const handleSalirListaEspera = async () => {
    if (!waitlistState.item?.id) return
    setLoadingWaitlist(true)
    setErrorReserva(null)

    try {
      const res = await reservasService.salirListaEspera(waitlistState.item.id)
      if (res.success) {
        setWaitlistState({ enEspera: false, item: null })
      } else {
        setErrorReserva(res.error || 'No fue posible salir de la lista de espera.')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al salir de la lista de espera'
      setErrorReserva(msg)
    } finally {
      setLoadingWaitlist(false)
    }
  }

  // Confirmar reserva e invocar backend service RPC transaccional
  const handleConfirmarReserva = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBici || !claseSeleccionada) return

    if (!tieneTiqueteraActiva && metodoPagoSuelta === 'transferencia') {
      if (!comprobanteFile) {
        setErrorReserva('Debes adjuntar el comprobante de transferencia para confirmar.')
        return
      }
      if (referenciaPago.trim().length < 4) {
        setErrorReserva('Ingresa una referencia de transferencia de al menos 4 caracteres.')
        return
      }
    }

    setBookingInProgress(true)
    setErrorReserva(null)

    const bloquesAConfirmar =
      selectedBloques.length > 0
        ? selectedBloques
        : [
            {
              id: claseSeleccionada.id,
              fecha: claseSeleccionada.fecha,
              diaNombre: '',
              diaCorto: '',
              etiquetaFecha: '',
              turno: esTurnoManana(claseSeleccionada.hora_inicio) ? ('manana' as const) : ('noche' as const),
              horaInicio: claseSeleccionada.hora_inicio.slice(0, 5),
              horaFin: claseSeleccionada.hora_fin.slice(0, 5),
              titulo: claseSeleccionada.titulo,
              instructorNombre: claseSeleccionada.instructor?.nombre_completo || vertical.profesionalSingularLabel,
              cuposDisponibles: claseSeleccionada.cuposDisponibles,
              cuposOcupados: claseSeleccionada.cuposOcupados,
              capacidadTotal: claseSeleccionada.capacidadTotal,
              claseRef: claseSeleccionada,
            },
          ]

    try {
      let comprobanteUrlSubida: string | null = null
      if (!tieneTiqueteraActiva && metodoPagoSuelta === 'transferencia' && comprobanteFile) {
        const subidaRes = await pagosService.subirComprobante(
          comprobanteFile,
          empresaId,
          currentUser?.id || 'invitado'
        )
        if (!subidaRes.success || !subidaRes.url) {
          const msg = subidaRes.error || 'No se pudo subir el comprobante de transferencia.'
          setErrorReserva(msg)
          toast({
            variant: 'destructive',
            title: 'Error subiendo comprobante',
            description: msg,
          })
          setBookingInProgress(false)
          return
        }
        comprobanteUrlSubida = subidaRes.url
      }

      let respuestaExitosa: CrearReservaSeguraResponse | null = null

      for (const bloque of bloquesAConfirmar) {
        const claseTarget = bloque.claseRef || claseSeleccionada
        const params: CrearReservaParams = {
          empresaId,
          claseId: claseTarget.id,
          bicicletaId: selectedBici.id,
          clienteId: currentUser?.id || null,
          clienteNombre: nombre.trim(),
          clienteDocumento: documento.trim(),
          clienteTelefono: telefono.trim(),
          clienteEmail: email.trim() || null,
          tiqueteraId: tieneTiqueteraActiva ? tiqueteraActiva?.id || null : null,
        }

        const res = await reservasService.crearReserva(params)

        if (!res.success || !res.data) {
          const msg = res.error || 'No fue posible completar la reserva en la base de datos'
          setErrorReserva(msg)
          toast({
            variant: 'destructive',
            title: 'Error en reserva',
            description: msg,
          })
          setBookingInProgress(false)
          return
        }

        if (!tieneTiqueteraActiva && res.data.reserva_id) {
          if (metodoPagoSuelta === 'efectivo') {
            await reservasService.marcarReservaPagoPendiente(
              res.data.reserva_id,
              precioSesionSuelta
            )
          } else {
            await pagosService.registrarPago({
              empresaId,
              clienteId: currentUser?.id || '',
              planId: null,
              reservaId: res.data.reserva_id,
              monto: precioSesionSuelta,
              metodo: 'transferencia',
              comprobanteUrl: comprobanteUrlSubida,
              referencia: referenciaPago.trim(),
              notas: '[RESERVA_SUELTA]',
            })
          }
        }

        respuestaExitosa = res.data
      }

      if (respuestaExitosa) {
        setReservasConfirmadasCount(bloquesAConfirmar.length)
        setReservaExitoData(respuestaExitosa)
        setShowConfirmModal(false)

        toast({
          variant: 'success',
          title: '¡Reserva confirmada!',
          description: `${verticalConfig.recursoSingular} #${selectedBici.numero} apartad${
            verticalConfig.recursoSingular === 'Reformer' ||
            verticalConfig.recursoSingular === 'Sillón' ||
            verticalConfig.recursoSingular === 'Cupo' ||
            verticalConfig.recursoSingular === 'Consultorio' ||
            verticalConfig.recursoSingular === 'Puesto'
              ? 'o'
              : 'a'
          } correctamente.`,
        })

        // Actualizar bicicleta localmente
        setBicicletas((prev) =>
          prev.map((b) => (b.id === selectedBici.id ? { ...b, ocupada: true, estado: 'reservada' } : b))
        )

        // Persistir automáticamente el pase en el almacenamiento offline del dispositivo
        try {
          await offlineService.guardarPaseOffline({
            reservaId: respuestaExitosa.reserva_id || `res-${Date.now()}`,
            codigoQR: respuestaExitosa.codigo_qr || `PASS-${selectedBici.numero}`,
            clienteNombre: nombre.trim(),
            clienteDocumento: documento.trim(),
            claseTitulo: claseSeleccionada.titulo,
            instructorNombre: claseSeleccionada.instructor?.nombre_completo || 'Coach Master',
            bicicletaNumero: selectedBici.numero,
            fecha: claseSeleccionada.fecha,
            horaInicio: claseSeleccionada.hora_inicio,
            horaFin: claseSeleccionada.hora_fin,
            estudioNombre: studioName,
            colorPrimario: currentPalette.primaryHex,
            guardadoEn: new Date().toISOString(),
          })
        } catch (offlineErr) {
          console.warn('[IndoorBikeMap] Cacheo offline del pase:', offlineErr)
        }

        onReservaCompletada?.(respuestaExitosa)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error inesperado al confirmar la reserva'
      setErrorReserva(message)
    } finally {
      setBookingInProgress(false)
    }
  }

  const bicicletasMostradas = useMemo(() => {
    const activas = bicicletas.filter((b) => b.activo)
    if (filtroProfesionalId === 'todos') {
      return activas
    }

    const profSeleccionado = opcionesProfesionales.find((p) => p.id === filtroProfesionalId)
    const nombreNorm = normalizeNombreProfesional(profSeleccionado?.nombre)
    if (nombreNorm) {
      const sillasBarbero = activas.filter(
        (b) => normalizeNombreProfesional(b.modelo) === nombreNorm
      )
      if (sillasBarbero.length > 0) {
        return sillasBarbero
      }
    }

    if (claseSeleccionada?.instructor_id === filtroProfesionalId) {
      return activas
    }

    return []
  }, [bicicletas, filtroProfesionalId, opcionesProfesionales, claseSeleccionada?.instructor_id])

  const recursosActivos = useMemo(() => {
    if (
      filtroProfesionalId === 'todos' &&
      claseSeleccionada?.capacidad &&
      claseSeleccionada.capacidad > 0
    ) {
      return bicicletasMostradas.filter((b) => b.numero <= claseSeleccionada.capacidad)
    }
    return bicicletasMostradas
  }, [bicicletasMostradas, filtroProfesionalId, claseSeleccionada?.capacidad])

  const totalBicicletas = recursosActivos.length
  const capacidadActual = claseSeleccionada?.capacidad ?? recursosActivos?.length ?? 0
  const capacidadLlena = totalBicicletas > 0 ? totalBicicletas : capacidadActual
  const puestosOcupadosActual =
    totalBicicletas > 0 ? totalBicicletas - puestosLibres : claseSeleccionada?.cuposOcupados ?? 0
  const salaTitle = `Distribución de ${verticalConfig.espacio} (Capacidad ${capacidadActual} ${verticalConfig.recursoPlural})`

  // Agrupar bicicletas activas dinámicamente en filas de 5 puestos por fila
  const filasBicicletas = useMemo(() => {
    let fuente = [...bicicletasMostradas]
    if (
      filtroProfesionalId === 'todos' &&
      claseSeleccionada &&
      (claseSeleccionada.capacidad || 0) > 0
    ) {
      fuente = fuente.filter((b) => b.numero <= claseSeleccionada.capacidad)
    }
    const ordenadas = fuente.sort((a, b) => a.numero - b.numero)
    const filas: BicicletaOcupacion[][] = []
    const porFila = 5
    for (let i = 0; i < ordenadas.length; i += porFila) {
      filas.push(ordenadas.slice(i, i + porFila))
    }
    return filas
  }, [bicicletas, claseSeleccionada, empresaId, verticalConfig.recursoSingular])

  const mostrarManana = filtroTurno === 'todas' || filtroTurno === 'manana'
  const mostrarTarde = filtroTurno === 'todas' || filtroTurno === 'tarde'
  const mostrarNoche = filtroTurno === 'todas' || filtroTurno === 'noche'
  const hasHoraSeleccionada = Boolean(claseSeleccionada) || selectedBloques.length > 0

  return (
    <div className="space-y-6 pb-12">
      {/* Encabezado y Selector de Fecha */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              Reserva de {verticalConfig.recursoPlural}
            </h1>
            <Badge variant="secondary" className="font-mono text-xs">
              {totalBicicletas} Cupos
            </Badge>
            <Badge variant="outline" className="text-xs gap-1 font-semibold">
              <Building2 className={`w-3.5 h-3.5 ${currentPalette.textClass}`} />
              <span>{studioName}</span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Selecciona tu sesión semanal, filtra por turno Mañana o Noche y aparta tu{' '}
            {verticalConfig.recursoSingular.toLowerCase()}.
          </p>
        </div>

        <div className="flex items-center shrink-0">
          <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-1.5 shadow-xs">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <input
              type="date"
              aria-label={`Seleccionar fecha de la ${vertical.sesionSingular.toLowerCase()}`}
              value={fechaSeleccionada}
              onChange={(e) => handleCambiarFecha(e.target.value)}
              className="text-xs font-semibold bg-transparent outline-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 0. Calendario semanal compacto móvil (Lun–Dom + franjas) y Grilla Lunes-Domingo en escritorio */}
      <Card className="border-border/80 shadow-sm overflow-hidden">
        {/* Barra superior de filtros combinables (visible en móvil y escritorio) */}
        <div className="px-3 sm:px-5 py-3 border-b bg-card space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            {/* Navegación de semana en escritorio */}
            <div className="hidden md:flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => handleCambiarSemana(-7)}
                aria-label="Semana anterior"
                className="h-8 w-8"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-xs font-semibold text-muted-foreground px-1">
                {semanaDias[0]?.etiquetaFecha} – {semanaDias[6]?.etiquetaFecha}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => handleCambiarSemana(7)}
                aria-label="Semana siguiente"
                className="h-8 w-8"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>

            {/* Filtro de Franja Horaria (Todas | Mañana | Tarde | Noche) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
              <Button
                type="button"
                size="sm"
                variant={filtroTurno === 'todas' ? 'default' : 'outline'}
                onClick={() => handleChangeFiltroTurno('todas')}
                className="h-8 text-xs font-semibold shrink-0"
              >
                Todas
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleChangeFiltroTurno(filtroTurno === 'manana' ? 'todas' : 'manana')}
                aria-pressed={filtroTurno === 'manana'}
                className={`h-8 text-xs font-bold gap-1.5 shrink-0 transition-all ${
                  filtroTurno === 'manana'
                    ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'
                    : 'border-blue-300 bg-blue-50/70 text-blue-700 hover:bg-blue-100 hover:text-blue-800 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300 dark:hover:bg-blue-900/50'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Mañana</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleChangeFiltroTurno(filtroTurno === 'tarde' ? 'todas' : 'tarde')}
                aria-pressed={filtroTurno === 'tarde'}
                className={`h-8 text-xs font-bold gap-1.5 shrink-0 transition-all ${
                  filtroTurno === 'tarde'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-600 shadow-sm'
                    : 'border-amber-300 bg-amber-50/70 text-amber-700 hover:bg-amber-100 hover:text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-900/50'
                }`}
              >
                <Clock4 className="w-3.5 h-3.5" />
                <span>Tarde</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleChangeFiltroTurno(filtroTurno === 'noche' ? 'todas' : 'noche')}
                aria-pressed={filtroTurno === 'noche'}
                className={`h-8 text-xs font-bold gap-1.5 shrink-0 transition-all ${
                  filtroTurno === 'noche'
                    ? 'bg-purple-600 hover:bg-purple-700 text-white border-purple-600 shadow-sm'
                    : 'border-purple-300 bg-purple-50/70 text-purple-700 hover:bg-purple-100 hover:text-purple-800 dark:border-purple-800 dark:bg-purple-950/30 dark:text-purple-300 dark:hover:bg-purple-900/50'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Noche</span>
              </Button>
            </div>
          </div>

          {/* Filtro de Profesional (siempre visible justo debajo de Todas | Mañana | Tarde | Noche) */}
          {opcionesProfesionales.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1 pt-2 border-t border-border/50">
              <span className="text-[11px] font-semibold text-muted-foreground shrink-0">
                {vertical.profesionalSingularLabel}:
              </span>
              <button
                type="button"
                onClick={() => handleChangeFiltroProfesional('todos')}
                aria-pressed={filtroProfesionalId === 'todos'}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                  filtroProfesionalId === 'todos'
                    ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                    : 'bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                }`}
              >
                Todos
              </button>
              {opcionesProfesionales.map((prof) => {
                const active = filtroProfesionalId === prof.id
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => handleChangeFiltroProfesional(prof.id)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                        : 'bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                    }`}
                  >
                    {prof.nombre}
                  </button>
                )
              })}
            </div>
          )}

          {/* Filtro por Recurso/Salón/Cancha */}
          {opcionesRecursoClase.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1 pt-2 border-t border-border/50">
              <span className="text-[11px] font-semibold text-muted-foreground shrink-0">
                {vertical.recursoSingular}:
              </span>
              <button
                type="button"
                onClick={() => handleChangeFiltroRecursoClase('todos')}
                aria-pressed={filtroRecursoClase === 'todos'}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                  filtroRecursoClase === 'todos'
                    ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                    : 'bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                }`}
              >
                Todos
              </button>
              {opcionesRecursoClase.map((opcion) => {
                const active = filtroRecursoClase === opcion
                return (
                  <button
                    key={opcion}
                    type="button"
                    onClick={() => handleChangeFiltroRecursoClase(opcion)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                        : 'bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                    }`}
                  >
                    {opcion}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {selectedSlotIds.length > 0 && selectedBloques[0] && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-b bg-muted/20 text-xs">
            <span className="text-muted-foreground">
              Horario seleccionado:{' '}
              <strong className="text-foreground">
                {selectedBloques[0].titulo} ({selectedBloques[0].diaNombre} {selectedBloques[0].etiquetaFecha} • {formatHora12h(selectedBloques[0].horaInicio)})
              </strong>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                handleLimpiarSeleccionSemanal()
                setClaseSeleccionada(null)
                setSelectedBici(null)
              }}
              className="h-7 text-xs text-muted-foreground hover:text-destructive gap-1 self-start sm:self-auto"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Desmarcar horario</span>
            </Button>
          </div>
        )}

        <CardContent className="p-3 sm:p-5">
          {loadingSemana ? (
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground py-6">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Cargando horarios de la semana...</span>
            </div>
          ) : (
            <>
              {/* MÓVIL (< md): Calendario semanal compacto Lun–Dom (7 días completos) + horarios por franja */}
              <div className="md:hidden space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => handleCambiarSemana(-7)}
                    aria-label="Semana anterior"
                    className="h-8 w-8 shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-xs font-bold text-foreground text-center">
                    {semanaDias[0]?.etiquetaFecha} – {semanaDias[6]?.etiquetaFecha}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => handleCambiarSemana(7)}
                    aria-label="Semana siguiente"
                    className="h-8 w-8 shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {semanaDias.map((dia) => {
                    const esDiaActivo = dia.fecha === fechaSeleccionada
                    const sesionesDia = bloquesSemanales.filter((b) => {
                      const pasaTurno = filtroTurno === 'todas' || b.turno === filtroTurno
                      const pasaRecurso =
                        filtroRecursoClase === 'todos' || b.titulo.trim() === filtroRecursoClase
                      const pasaProfesional =
                        filtroProfesionalId === 'todos' ||
                        b.claseRef?.instructor_id === filtroProfesionalId
                      return b.fecha === dia.fecha && pasaTurno && pasaRecurso && pasaProfesional
                    })
                    const disponiblesCount = sesionesDia.filter((b) => b.cuposDisponibles > 0).length
                    const diaNumero = dia.etiquetaFecha.split(' ')[0]

                    return (
                      <button
                        key={dia.fecha}
                        type="button"
                        onClick={() => handleCambiarFecha(dia.fecha)}
                        className={`rounded-xl border px-1 py-2 text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                          esDiaActivo
                            ? `${currentPalette.bgClass} text-white border-transparent shadow-sm`
                            : 'bg-card border-border/70 text-foreground hover:border-primary/50'
                        }`}
                      >
                        <span className="text-[10px] font-bold leading-none uppercase">
                          {dia.diaCorto}
                        </span>
                        <span className="text-xs font-extrabold leading-none">{diaNumero}</span>
                        <span className="flex items-center gap-0.5 text-[9px] leading-none">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              disponiblesCount > 0
                                ? esDiaActivo
                                  ? 'bg-emerald-300'
                                  : 'bg-emerald-500'
                                : esDiaActivo
                                ? 'bg-white/40'
                                : 'bg-muted-foreground/40'
                            }`}
                          />
                          <span className={esDiaActivo ? 'text-white/90 font-semibold' : 'text-muted-foreground'}>
                            {disponiblesCount}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Horarios disponibles del día seleccionado agrupados por Mañana, Tarde y Noche */}
                {(() => {
                  const bloquesDiaSeleccionado = bloquesSemanales.filter((b) => {
                    const pasaTurno = filtroTurno === 'todas' || b.turno === filtroTurno
                    const pasaRecurso =
                      filtroRecursoClase === 'todos' || b.titulo.trim() === filtroRecursoClase
                    const pasaProfesional =
                      filtroProfesionalId === 'todos' ||
                      b.claseRef?.instructor_id === filtroProfesionalId
                    return b.fecha === fechaSeleccionada && pasaTurno && pasaRecurso && pasaProfesional
                  })

                  const franjasConfig: Array<{
                    key: 'manana' | 'tarde' | 'noche'
                    label: string
                    icon: typeof Sun
                    headerClass: string
                    cardClass: string
                    selectedClass: string
                    timeClass: string
                  }> = [
                    {
                      key: 'manana',
                      label: 'Mañana',
                      icon: Sun,
                      headerClass: 'text-blue-700 dark:text-blue-300',
                      cardClass:
                        'bg-blue-50/50 hover:bg-blue-100/70 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900',
                      selectedClass: 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-400 shadow-sm',
                      timeClass: 'text-blue-700 dark:text-blue-300',
                    },
                    {
                      key: 'tarde',
                      label: 'Tarde',
                      icon: Clock4,
                      headerClass: 'text-amber-700 dark:text-amber-300',
                      cardClass:
                        'bg-amber-50/50 hover:bg-amber-100/70 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900',
                      selectedClass: 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-400 shadow-sm',
                      timeClass: 'text-amber-700 dark:text-amber-300',
                    },
                    {
                      key: 'noche',
                      label: 'Noche',
                      icon: Moon,
                      headerClass: 'text-purple-700 dark:text-purple-300',
                      cardClass:
                        'bg-purple-50/50 hover:bg-purple-100/70 border-purple-200 dark:bg-purple-950/20 dark:border-purple-900',
                      selectedClass: 'bg-purple-600 text-white border-purple-600 ring-2 ring-purple-400 shadow-sm',
                      timeClass: 'text-purple-700 dark:text-purple-300',
                    },
                  ]

                  if (bloquesDiaSeleccionado.length === 0) {
                    return (
                      <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                        Sin horarios disponibles para este día.
                      </div>
                    )
                  }

                  return (
                    <div className="space-y-3 pt-1">
                      {franjasConfig.map((franja) => {
                        const items = bloquesDiaSeleccionado.filter((b) => b.turno === franja.key)
                        if (items.length === 0) return null
                        const IconFranja = franja.icon

                        return (
                          <div key={franja.key} className="space-y-1.5">
                            <div className={`flex items-center gap-1.5 text-xs font-bold ${franja.headerClass}`}>
                              <IconFranja className="w-3.5 h-3.5" />
                              <span>{franja.label}</span>
                              <span className="text-[10px] font-normal text-muted-foreground">
                                ({items.length})
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              {items.map((bloque) => {
                                const isSelected = selectedSlotIds.includes(bloque.id)
                                const sinCupos = bloque.cuposDisponibles === 0

                                return (
                                  <button
                                    key={bloque.id}
                                    type="button"
                                    disabled={sinCupos}
                                    onClick={() => handleToggleBloqueSemanal(bloque)}
                                    aria-pressed={isSelected}
                                    className={`rounded-xl border p-2.5 text-left transition-all flex flex-col justify-between gap-1 cursor-pointer min-h-[68px] ${
                                      sinCupos
                                        ? 'bg-muted/50 border-border/50 opacity-55 cursor-not-allowed'
                                        : isSelected
                                        ? franja.selectedClass
                                        : franja.cardClass
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1 w-full">
                                      <span
                                        className={`text-xs font-mono font-bold ${
                                          isSelected ? 'text-white' : franja.timeClass
                                        }`}
                                      >
                                        {formatHora12h(bloque.horaInicio)}
                                      </span>
                                      <span
                                        className={`text-[10px] font-semibold ${
                                          isSelected
                                            ? 'text-white/90'
                                            : sinCupos
                                            ? 'text-muted-foreground'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                        }`}
                                      >
                                        {sinCupos ? 'Lleno' : `${bloque.cuposDisponibles} lib.`}
                                      </span>
                                    </div>
                                    <div className="text-xs font-bold leading-tight line-clamp-1">
                                      {bloque.titulo}
                                    </div>
                                    {bloque.instructorNombre && (
                                      <div
                                        className={`text-[10px] truncate ${
                                          isSelected ? 'text-white/85' : 'text-muted-foreground'
                                        }`}
                                      >
                                        {bloque.instructorNombre}
                                      </div>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })()}
              </div>

              {/* ESCRITORIO (>= md): Grilla semanal Lunes a Domingo sin alturas forzadas ni superposiciones */}
              <div className="hidden md:block overflow-x-auto pb-1">
                <div className="min-w-[780px] space-y-3">
                  {/* Encabezado días Lunes a Domingo */}
                  <div className="grid grid-cols-8 gap-2 text-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-center">
                      Franja
                    </div>
                    {semanaDias.map((dia) => {
                      const esDiaActivo = dia.fecha === fechaSeleccionada
                      return (
                        <button
                          key={dia.fecha}
                          type="button"
                          onClick={() => handleCambiarFecha(dia.fecha)}
                          className={`rounded-lg py-1.5 px-2 border text-xs transition-colors cursor-pointer ${
                            esDiaActivo
                              ? 'bg-primary/10 border-primary/40 text-foreground font-bold'
                              : 'bg-muted/40 border-border/60 text-muted-foreground hover:bg-muted/70'
                          }`}
                        >
                          <div className="font-bold">{dia.diaNombre}</div>
                          <div className="text-[10px] font-mono">{dia.etiquetaFecha}</div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Fila Franja Mañana (Azul) */}
                  {mostrarManana && (
                    <div className="grid grid-cols-8 gap-2 items-start">
                      <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-2 flex flex-col items-center justify-center text-center gap-1 min-h-[72px]">
                        <Sun className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span className="text-xs font-bold text-blue-700 dark:text-blue-300">Mañana</span>
                        <span className="text-[10px] text-blue-600/80 dark:text-blue-400/80 font-mono">05–12h</span>
                      </div>

                      {semanaDias.map((dia) => {
                        const bloquesDia = bloquesSemanales.filter(
                          (b) =>
                            b.fecha === dia.fecha &&
                            b.turno === 'manana' &&
                            (filtroRecursoClase === 'todos' || b.titulo.trim() === filtroRecursoClase) &&
                            (filtroProfesionalId === 'todos' ||
                              b.claseRef?.instructor_id === filtroProfesionalId)
                        )
                        return (
                          <div key={`${dia.fecha}-am`} className="space-y-1.5">
                            {bloquesDia.map((bloque) => {
                              const orderIdx = selectedSlotIds.indexOf(bloque.id)
                              const isSelected = orderIdx !== -1
                              const sinCupos = bloque.cuposDisponibles === 0

                              return (
                                <button
                                  key={bloque.id}
                                  type="button"
                                  disabled={sinCupos}
                                  onClick={() => handleToggleBloqueSemanal(bloque)}
                                  aria-pressed={isSelected}
                                  className={`w-full min-h-[72px] rounded-xl border p-2 text-left transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                                    sinCupos
                                      ? 'bg-muted/50 border-border/50 opacity-55 cursor-not-allowed'
                                      : isSelected
                                      ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-400 shadow-md'
                                      : 'bg-blue-50/40 hover:bg-blue-100/70 border-blue-200 text-foreground dark:bg-blue-950/20 dark:hover:bg-blue-900/40 dark:border-blue-900'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 w-full">
                                    <span
                                      className={`text-[10px] font-mono font-bold ${
                                        isSelected ? 'text-blue-100' : 'text-blue-700 dark:text-blue-300'
                                      }`}
                                    >
                                      {formatHora12h(bloque.horaInicio)}
                                    </span>
                                    {isSelected ? (
                                      <Badge className="bg-white text-blue-700 text-[9px] px-1.5 py-0 font-black">
                                        ×
                                      </Badge>
                                    ) : (
                                      <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        {sinCupos ? 'Lleno' : `${bloque.cuposDisponibles} lib.`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-bold leading-tight line-clamp-2">
                                    {bloque.titulo}
                                  </div>
                                  <div
                                    className={`text-[9px] truncate ${
                                      isSelected ? 'text-blue-100' : 'text-muted-foreground'
                                    }`}
                                  >
                                    {isSelected ? 'Seleccionado' : bloque.instructorNombre}
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Fila Franja Tarde (Ámbar) */}
                  {mostrarTarde && (
                    <div className="grid grid-cols-8 gap-2 items-start">
                      <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-2 flex flex-col items-center justify-center text-center gap-1 min-h-[72px]">
                        <Clock4 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Tarde</span>
                        <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 font-mono">12–18h</span>
                      </div>

                      {semanaDias.map((dia) => {
                        const bloquesDia = bloquesSemanales.filter(
                          (b) =>
                            b.fecha === dia.fecha &&
                            b.turno === 'tarde' &&
                            (filtroRecursoClase === 'todos' || b.titulo.trim() === filtroRecursoClase) &&
                            (filtroProfesionalId === 'todos' ||
                              b.claseRef?.instructor_id === filtroProfesionalId)
                        )
                        return (
                          <div key={`${dia.fecha}-tarde`} className="space-y-1.5">
                            {bloquesDia.map((bloque) => {
                              const orderIdx = selectedSlotIds.indexOf(bloque.id)
                              const isSelected = orderIdx !== -1
                              const sinCupos = bloque.cuposDisponibles === 0

                              return (
                                <button
                                  key={bloque.id}
                                  type="button"
                                  disabled={sinCupos}
                                  onClick={() => handleToggleBloqueSemanal(bloque)}
                                  aria-pressed={isSelected}
                                  className={`w-full min-h-[72px] rounded-xl border p-2 text-left transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                                    sinCupos
                                      ? 'bg-muted/50 border-border/50 opacity-55 cursor-not-allowed'
                                      : isSelected
                                      ? 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-400 shadow-md'
                                      : 'bg-amber-50/40 hover:bg-amber-100/70 border-amber-200 text-foreground dark:bg-amber-950/20 dark:hover:bg-amber-900/40 dark:border-amber-900'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 w-full">
                                    <span
                                      className={`text-[10px] font-mono font-bold ${
                                        isSelected ? 'text-amber-100' : 'text-amber-700 dark:text-amber-300'
                                      }`}
                                    >
                                      {formatHora12h(bloque.horaInicio)}
                                    </span>
                                    {isSelected ? (
                                      <Badge className="bg-white text-amber-700 text-[9px] px-1.5 py-0 font-black">
                                        ×
                                      </Badge>
                                    ) : (
                                      <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        {sinCupos ? 'Lleno' : `${bloque.cuposDisponibles} lib.`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-bold leading-tight line-clamp-2">
                                    {bloque.titulo}
                                  </div>
                                  <div
                                    className={`text-[9px] truncate ${
                                      isSelected ? 'text-amber-100' : 'text-muted-foreground'
                                    }`}
                                  >
                                    {isSelected ? 'Seleccionado' : bloque.instructorNombre}
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Fila Franja Noche (Púrpura) */}
                  {mostrarNoche && (
                    <div className="grid grid-cols-8 gap-2 items-start">
                      <div className="rounded-xl border border-purple-200 dark:border-purple-900 bg-purple-50/70 dark:bg-purple-950/30 p-2 flex flex-col items-center justify-center text-center gap-1 min-h-[72px]">
                        <Moon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span className="text-xs font-bold text-purple-700 dark:text-purple-300">Noche</span>
                        <span className="text-[10px] text-purple-600/80 dark:text-purple-400/80 font-mono">18–24h</span>
                      </div>

                      {semanaDias.map((dia) => {
                        const bloquesDia = bloquesSemanales.filter(
                          (b) =>
                            b.fecha === dia.fecha &&
                            b.turno === 'noche' &&
                            (filtroRecursoClase === 'todos' || b.titulo.trim() === filtroRecursoClase) &&
                            (filtroProfesionalId === 'todos' ||
                              b.claseRef?.instructor_id === filtroProfesionalId)
                        )
                        return (
                          <div key={`${dia.fecha}-pm`} className="space-y-1.5">
                            {bloquesDia.map((bloque) => {
                              const orderIdx = selectedSlotIds.indexOf(bloque.id)
                              const isSelected = orderIdx !== -1
                              const sinCupos = bloque.cuposDisponibles === 0

                              return (
                                <button
                                  key={bloque.id}
                                  type="button"
                                  disabled={sinCupos}
                                  onClick={() => handleToggleBloqueSemanal(bloque)}
                                  aria-pressed={isSelected}
                                  className={`w-full min-h-[72px] rounded-xl border p-2 text-left transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                                    sinCupos
                                      ? 'bg-muted/50 border-border/50 opacity-55 cursor-not-allowed'
                                      : isSelected
                                      ? 'bg-purple-600 text-white border-purple-600 ring-2 ring-purple-400 shadow-md'
                                      : 'bg-purple-50/40 hover:bg-purple-100/70 border-purple-200 text-foreground dark:bg-purple-950/20 dark:hover:bg-purple-900/40 dark:border-purple-900'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 w-full">
                                    <span
                                      className={`text-[10px] font-mono font-bold ${
                                        isSelected ? 'text-purple-100' : 'text-purple-700 dark:text-purple-300'
                                      }`}
                                    >
                                      {formatHora12h(bloque.horaInicio)}
                                    </span>
                                    {isSelected ? (
                                      <Badge className="bg-white text-purple-700 text-[9px] px-1.5 py-0 font-black">
                                        ×
                                      </Badge>
                                    ) : (
                                      <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        {sinCupos ? 'Lleno' : `${bloque.cuposDisponibles} lib.`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-bold leading-tight line-clamp-2">
                                    {bloque.titulo}
                                  </div>
                                  <div
                                    className={`text-[9px] truncate ${
                                      isSelected ? 'text-purple-100' : 'text-muted-foreground'
                                    }`}
                                  >
                                    {isSelected ? 'Seleccionado' : bloque.instructorNombre}
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Alerta Destacada si la clase está llena */}
      {claseLleno && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <span className="font-bold text-sm block">
                ¡Clase Completa! Todos los {capacidadLlena} puestos han sido ocupados
              </span>
              <span className="text-[11px] opacity-90">
                Puedes unirte a la lista de espera. Si alguien cancela con más de 2 horas de anticipación, serás asignado por orden de llegada.
              </span>
            </div>
          </div>

          {waitlistState.enEspera ? (
            <Badge className="bg-amber-600 text-white font-bold text-xs shrink-0 self-start sm:self-center">
              Turno #{waitlistState.turno || 1} en Espera
            </Badge>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={loadingWaitlist}
              onClick={handleInscribirListaEspera}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs gap-1.5 shadow-sm shrink-0 self-start sm:self-center"
            >
              {loadingWaitlist ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              <span>Unirme a Lista de Espera</span>
            </Button>
          )}
        </div>
      )}

      {/* 2. Tarima y Mapa Interactivo de Recursos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Grilla de Bicicletas (2 columnas de ancho en desktop) */}
        <div className="lg:col-span-2 space-y-4">
          {!hasHoraSeleccionada && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <Clock4 className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Selecciona primero una hora arriba para habilitar la selección de{' '}
                {vertical.recursoSingular.toLowerCase()}
              </span>
            </div>
          )}

          <Card
            className={`border-border/80 shadow-sm overflow-hidden transition-opacity ${
              !hasHoraSeleccionada ? 'opacity-50 pointer-events-none select-none' : ''
            }`}
          >
            <CardHeader className="p-4 sm:p-5 border-b bg-card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <VerticalIcon className={`w-5 h-5 ${currentPalette.textClass}`} />
                    {salaTitle}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {claseLleno
                      ? 'Todos los puestos están reservados para este horario.'
                      : vertical.layoutMapa === 'aforo_libre'
                      ? `Disponibilidad en tiempo real para esta ${vertical.sesionSingular.toLowerCase()}.`
                      : `Haz clic en ${
                          ['Mat', 'Consultorio', 'Espacio'].includes(vertical.recursoSingular)
                            ? 'un'
                            : 'una'
                        } ${vertical.recursoSingular.toLowerCase()} libre para apartar tu ${vertical.sesionSingular.toLowerCase()}.`}
                  </CardDescription>
                </div>

                {/* Leyenda rápida */}
                <div className="flex items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-md bg-emerald-500/20 border border-emerald-500" />
                    <span>Libre</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-md bg-muted border opacity-60" />
                    <span>Ocupada</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className={`w-3 h-3 rounded-md ${currentPalette.bgClass}`} />
                    <span>Selección</span>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 bg-slate-950/5 dark:bg-slate-950/30">
              {/* Tarima frontal solo en grid_puestos */}
              {vertical.layoutMapa === 'grid_puestos' && (
                <div className="max-w-md mx-auto mb-8">
                  <div className="relative py-2.5 px-6 rounded-xl border border-dashed border-border bg-card/80 text-center shadow-sm">
                    <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <Sparkles className={`w-4 h-4 ${currentPalette.textClass}`} />
                      <span>
                        {vertical.key === 'spinning'
                          ? 'TARIMA DEL INSTRUCTOR / PANTALLA RITMO'
                          : `FRENTE DE ${verticalConfig.espacio.toUpperCase()} / RECEPCIÓN`}
                      </span>
                      <Sparkles className={`w-4 h-4 ${currentPalette.textClass}`} />
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {vertical.profesionalSingularLabel}:{' '}
                      {claseSeleccionada?.instructor?.nombre_completo || 'Por asignar'}
                    </div>
                  </div>
                </div>
              )}

              {loadingBicis ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : bicicletas.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground border border-dashed rounded-xl bg-card/50 space-y-1.5 px-4">
                  <p className="font-semibold text-foreground">
                    {vertical.key === 'belleza_spa'
                      ? 'Aún no hay sillas o estaciones configuradas para este salón.'
                      : `Aún no hay ${vertical.recursoPlural.toLowerCase()} configuradas para este ${verticalConfig.espacio.toLowerCase()}.`}
                  </p>
                  <p>
                    {claseSeleccionada
                      ? 'El administrador debe registrar los puestos disponibles antes de recibir reservas.'
                      : `Selecciona o programa una ${vertical.sesionSingular.toLowerCase()} para visualizar la disponibilidad.`}
                  </p>
                </div>
              ) : bicicletasMostradas.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground border border-dashed rounded-xl bg-card/50 space-y-1.5 px-4">
                  <p className="font-semibold text-foreground">
                    No hay {vertical.recursoPlural.toLowerCase()} asignadas a este{' '}
                    {vertical.profesionalSingularLabel.toLowerCase()}.
                  </p>
                  <p>
                    Selecciona otro {vertical.profesionalSingularLabel.toLowerCase()} o elige &quot;Todos&quot; arriba.
                  </p>
                </div>
              ) : vertical.layoutMapa === 'canchas_cards' ? (
                /* LAYOUT 2: Tarjetas visuales con SVG de cancha deportiva */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bicicletasMostradas.map((cancha) => {
                    const isAvailable = cancha.activo && !cancha.ocupada && cancha.estado === 'disponible'
                    const isSelected = selectedBici?.id === cancha.id
                    return (
                      <button
                        key={cancha.id}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => handleSelectBike(cancha)}
                        className={`text-left rounded-2xl border p-3 transition-all ${
                          isSelected
                            ? `${currentPalette.borderClass} ring-2 ${currentPalette.ringClass} bg-card shadow-md`
                            : isAvailable
                            ? 'border-emerald-500/30 bg-card hover:border-emerald-500 hover:shadow-sm cursor-pointer'
                            : 'border-border/50 bg-muted/40 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <span className="text-sm font-black text-foreground">
                              {vertical.recursoSingular} #{cancha.numero}
                            </span>
                            <p className="text-[11px] text-muted-foreground">{cancha.modelo || vertical.placeholderModelo}</p>
                          </div>
                          <Badge
                            variant="secondary"
                            className={`text-[10px] font-bold ${
                              isSelected
                                ? `${currentPalette.bgClass} text-white`
                                : isAvailable
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            {isSelected ? 'Seleccionada' : isAvailable ? 'Disponible' : 'Reservada'}
                          </Badge>
                        </div>

                        <div className="relative h-14 rounded-xl border border-emerald-500/30 bg-emerald-600/10 flex items-center justify-center overflow-hidden">
                          <svg
                            viewBox="0 0 220 90"
                            className="w-full h-full text-emerald-600/50 dark:text-emerald-400/45"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <rect x="10" y="8" width="200" height="74" rx="4" />
                            <line x1="110" y1="8" x2="110" y2="82" />
                            <circle cx="110" cy="45" r="14" />
                            <rect x="10" y="24" width="26" height="42" />
                            <rect x="184" y="24" width="26" height="42" />
                          </svg>
                        </div>
                      </button>
                    )
                  })}
                </div>
              ) : vertical.layoutMapa === 'aforo_libre' ? (
                /* LAYOUT 3: Gimnasio - Indicador visual de aforo libre con selección automática */
                (() => {
                  const totalCupos = bicicletasMostradas.length
                  const ocupadosCount = totalCupos - puestosLibres
                  const porcentajeOcupacion = totalCupos > 0 ? Math.round((ocupadosCount / totalCupos) * 100) : 0
                  const primerDisponible = bicicletasMostradas.find(
                    (b) => b.activo && !b.ocupada && b.estado === 'disponible'
                  )
                  return (
                    <div className="max-w-lg mx-auto rounded-2xl border bg-card p-6 space-y-5 text-center shadow-sm">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 mx-auto flex items-center justify-center">
                        <VerticalIcon className={`w-6 h-6 ${currentPalette.textClass}`} />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-xl font-black text-foreground">
                          {puestosLibres} cupos libres de {totalCupos}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {claseSeleccionada?.titulo || vertical.label} • Aforo controlado en tiempo real
                        </p>
                      </div>
                      <div className="space-y-1.5 text-left">
                        <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
                          <span>Ocupación actual</span>
                          <span>{porcentajeOcupacion}%</span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${currentPalette.bgClass}`}
                            style={{ width: `${porcentajeOcupacion}%` }}
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        disabled={!primerDisponible}
                        onClick={() => {
                          if (primerDisponible) handleSelectBike(primerDisponible)
                        }}
                        className={`w-full font-bold text-white ${currentPalette.bgClass} hover:opacity-90`}
                      >
                        {selectedBici
                          ? `Cupo Apartado (${vertical.recursoSingular} #${selectedBici.numero})`
                          : 'Apartar mi Cupo en esta Franja'}
                      </Button>
                    </div>
                  )
                })()
              ) : vertical.layoutMapa === 'estaciones_cards' ? (
                /* LAYOUT 4: Belleza & Spa / Salud - Tarjetas compactas por silla/estación o consultorio */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {bicicletasMostradas.map((estacion) => {
                    const isAvailable = estacion.activo && !estacion.ocupada && estacion.estado === 'disponible'
                    const isSelected = selectedBici?.id === estacion.id
                    const isBelleza = vertical.key === 'belleza_spa'
                    const tituloEstacion = isBelleza
                      ? `Silla #${estacion.numero}`
                      : `${vertical.recursoSingular} #${estacion.numero}`
                    const modeloLimpio = estacion.modelo?.trim() || ''
                    const modeloEsPlaceholder =
                      !modeloLimpio ||
                      modeloLimpio === vertical.placeholderModelo ||
                      modeloLimpio.toLowerCase() === 'estación' ||
                      modeloLimpio.toLowerCase() === 'estacion' ||
                      modeloLimpio.toLowerCase() === vertical.recursoSingular.toLowerCase()
                    const modeloNormalizado = normalizeNombreProfesional(
                      modeloEsPlaceholder ? '' : modeloLimpio
                    )
                    const profesionalMatch =
                      (modeloNormalizado
                        ? profesionalesEmpresa.find(
                            (p) => normalizeNombreProfesional(p.nombre_completo) === modeloNormalizado
                          )
                        : undefined) ||
                      (claseSeleccionada?.instructor_id
                        ? profesionalesEmpresa.find((p) => p.id === claseSeleccionada.instructor_id)
                        : undefined)

                    const especialistaNombre =
                      (!modeloEsPlaceholder ? modeloLimpio : '') ||
                      profesionalMatch?.nombre_completo ||
                      claseSeleccionada?.instructor?.nombre_completo ||
                      ''
                    const atencionesCount = profesionalMatch?.atenciones_realizadas ?? 0
                    const avatarProfesional = profesionalMatch?.avatar_url || null
                    const avatarError = Boolean(failedAvatars[estacion.id])
                    const actionLabel = `Elegir ${vertical.recursoSingular}`
                    return (
                      <div
                        key={estacion.id}
                        className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-all ${
                          isSelected
                            ? `${currentPalette.borderClass} ring-2 ${currentPalette.ringClass} bg-card shadow-md`
                            : isAvailable
                            ? 'border-border bg-card hover:border-primary/40 hover:shadow-xs'
                            : 'border-border/50 bg-muted/40 opacity-60'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          {/* Izquierda: Foto del profesional grande y nítida o fallback elegante */}
                          {avatarProfesional && !avatarError ? (
                            <img
                              src={avatarProfesional}
                              alt={especialistaNombre || tituloEstacion}
                              onError={() =>
                                setFailedAvatars((prev) => ({ ...prev, [estacion.id]: true }))
                              }
                              className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover shrink-0 border border-border shadow-xs"
                            />
                          ) : especialistaNombre ? (
                            <div
                              className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gradient-to-br from-primary/80 to-primary text-white flex items-center justify-center text-lg sm:text-xl font-black shrink-0 border border-primary/20 shadow-xs"
                              aria-label={especialistaNombre}
                            >
                              {getProfesionalInitials(especialistaNombre)}
                            </div>
                          ) : (
                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center shrink-0 border border-border shadow-xs">
                              {isBelleza ? (
                                <BarberChairSvg className={`w-8 h-8 ${currentPalette.textClass}`} />
                              ) : (
                                <VerticalIcon className={`w-8 h-8 ${currentPalette.textClass}`} />
                              )}
                            </div>
                          )}

                          {/* Derecha: Título + estado arriba, nombre completo y experiencia al centro */}
                          <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {isBelleza && (
                                  <BarberChairSvg className={`w-3.5 h-3.5 shrink-0 ${currentPalette.textClass}`} />
                                )}
                                <h4 className="text-xs sm:text-sm font-black text-foreground truncate">
                                  {tituloEstacion}
                                </h4>
                              </div>
                              <Badge
                                variant="secondary"
                                className={`text-[10px] font-bold shrink-0 ${
                                  isSelected
                                    ? `${currentPalette.bgClass} text-white`
                                    : isAvailable
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {isSelected ? 'Elegida' : isAvailable ? 'Libre' : 'Ocupada'}
                              </Badge>
                            </div>

                            {especialistaNombre ? (
                              <div className="space-y-1">
                                <p className="text-sm sm:text-base font-bold text-foreground whitespace-normal break-words leading-snug">
                                  {especialistaNombre}
                                </p>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                                  {atencionesCount} {vertical.experienciaPluralLabel}
                                </span>
                              </div>
                            ) : (
                              <p
                                className="text-xs text-muted-foreground whitespace-normal break-words leading-snug"
                                title={vertical.placeholderModelo}
                              >
                                {vertical.placeholderModelo}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Abajo: Botón claro de acción */}
                        <Button
                          type="button"
                          size="sm"
                          disabled={!isAvailable}
                          onClick={() => handleSelectBike(estacion)}
                          variant={isSelected ? 'default' : 'outline'}
                          className={`w-full h-9 text-xs font-bold ${
                            isSelected ? `${currentPalette.bgClass} text-white` : ''
                          }`}
                        >
                          {isSelected ? 'Seleccionada' : actionLabel}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                /* LAYOUT 1: Grid de Puestos */
                <div className="space-y-4">
                  {filasBicicletas.map((filaItems, rowIndex) => {
                    const firstNum = String(filaItems[0]?.numero ?? rowIndex * 5 + 1).padStart(2, '0')
                    const lastNum = String(
                      filaItems[filaItems.length - 1]?.numero ?? rowIndex * 5 + filaItems.length
                    ).padStart(2, '0')
                    const zonaLabel =
                      rowIndex === 0
                        ? 'Frente'
                        : rowIndex === filasBicicletas.length - 1 && filasBicicletas.length > 1
                        ? 'Zona Posterior'
                        : 'Zona Central'

                    return (
                      <div key={`fila-${rowIndex + 1}`}>
                        <div className="text-[11px] font-semibold text-muted-foreground mb-1.5 px-1 flex justify-between">
                          <span>
                            Fila {rowIndex + 1} — {zonaLabel}
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {vertical.recursoPlural}{' '}
                            {firstNum === lastNum ? firstNum : `${firstNum} - ${lastNum}`}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-2 sm:gap-3">
                          {filaItems.map((bike) => (
                            <BikeSeatButton
                              key={bike.id}
                              bike={bike}
                              isSelected={selectedBici?.id === bike.id}
                              onSelect={handleSelectBike}
                              palette={currentPalette}
                              recursoLabel={vertical.recursoSingular}
                              iconComponent={VerticalIcon}
                            />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Indicador inferior */}
              <div className="mt-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                <VerticalIcon className="w-3.5 h-3.5" />
                <span>
                  Equipamiento verificado de {studioName} ({vertical.recursoPlural}).
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Panel Lateral: Resumen del Puesto / Gestión de Lista de Espera */}
        <div className="space-y-4">
          <Card className="border-border/80 shadow-md sticky top-6">
            <CardHeader className="p-4 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <VerticalIcon className={`w-4 h-4 ${currentPalette.textClass}`} />
                {claseLleno ? `Estado de ${sesionMasculina ? 'l' : 'la'} ${vertical.sesionSingular}` : `${vertical.recursoSingular} Seleccionada`}
              </CardTitle>
              <CardDescription className="text-xs">
                {claseLleno
                  ? 'Gestiona tu turno en la lista de espera.'
                  : `Verifica los detalles antes de apartar tu ${vertical.recursoSingular.toLowerCase()}.`}
              </CardDescription>
            </CardHeader>

            <CardContent className="p-4 space-y-4 text-xs">
              {/* Si la clase está llena, mostrar panel de lista de espera */}
              {claseLleno ? (
                <div className="space-y-3">
                  {waitlistState.enEspera ? (
                    <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-amber-800 dark:text-amber-300 uppercase font-black tracking-wider">
                          En Lista de Espera
                        </span>
                        <Badge className="bg-amber-500 text-white font-mono font-bold text-xs">
                          Turno #{waitlistState.turno || 1}
                        </Badge>
                      </div>

                      <div className="text-sm font-bold text-foreground">
                        {waitlistState.estado === 'notificado' ? (
                          <span className="text-emerald-600 font-black">
                            ¡Cupo liberado! Tienes prioridad para reservar.
                          </span>
                        ) : (
                          <span>Posición en fila: #{waitlistState.turno || 1}</span>
                        )}
                      </div>

                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        Si otro usuario cancela con más de 2 horas de anticipación, serás asignado y
                        notificado automáticamente.
                      </p>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={loadingWaitlist}
                        onClick={handleSalirListaEspera}
                        className="w-full text-xs text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5 font-semibold"
                      >
                        {loadingWaitlist ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <LogOut className="w-3.5 h-3.5" />
                        )}
                        <span>Salir de la Lista de Espera</span>
                      </Button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-amber-500/40 bg-card space-y-3 text-center">
                      <Clock4 className="w-8 h-8 mx-auto text-amber-500 opacity-80" />
                      <div>
                        <span className="font-bold text-sm block">
                          Puestos Agotados ({puestosOcupadosActual}/{capacidadLlena})
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Únete a la lista de espera para recibir notificación automática tan pronto como se libere un puesto.
                        </p>
                      </div>

                      <Button
                        type="button"
                        disabled={loadingWaitlist}
                        onClick={handleInscribirListaEspera}
                        className={`w-full font-bold shadow-md ${currentPalette.bgClass} text-white hover:opacity-90 gap-1.5`}
                      >
                        {loadingWaitlist ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Inscribiendo...</span>
                          </>
                        ) : (
                          <>
                            <Bell className="w-3.5 h-3.5" />
                            <span>Unirme a Lista de Espera</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              ) : selectedBici ? (
                <div className={`p-4 rounded-xl border ${currentPalette.borderClass}/30 bg-card space-y-3`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                        {vertical.recursoSingular}
                      </span>
                      <div className="text-2xl font-black flex items-center gap-2">
                        <span>{vertical.recursoSingular} #{selectedBici.numero}</span>
                        <Badge variant="outline" className="text-xs font-mono">
                          {selectedBici.codigo}
                        </Badge>
                      </div>
                    </div>
                    <div
                      className={`w-10 h-10 rounded-xl ${currentPalette.bgClass} text-white flex items-center justify-center font-black text-sm`}
                    >
                      #{selectedBici.numero}
                    </div>
                  </div>

                  <div className="space-y-1 text-muted-foreground border-t pt-2">
                    <div className="flex justify-between">
                      <span>Fila:</span>
                      <span className="font-semibold text-foreground">Fila {selectedBici.fila}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Modelo:</span>
                      <span className="font-semibold text-foreground">{selectedBici.modelo}</span>
                    </div>
                    {selectedBici.bateria_porcentaje !== null && selectedBici.bateria_porcentaje !== undefined && (
                      <div className="flex justify-between items-center">
                        <span>Sensor / Batería:</span>
                        <span className="font-semibold text-emerald-600 flex items-center gap-1">
                          <Zap className="w-3 h-3" /> {selectedBici.bateria_porcentaje}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-dashed text-center text-muted-foreground space-y-2">
                  <VerticalIcon className="w-8 h-8 mx-auto opacity-30" />
                  <p className="font-medium text-xs">
                    Ningún {vertical.recursoSingular.toLowerCase()} seleccionado
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {vertical.layoutMapa === 'aforo_libre'
                      ? 'Presiona "Apartar mi Cupo en esta Franja" para continuar.'
                      : 'Toca uno de los espacios disponibles para continuar.'}
                  </p>
                </div>
              )}

              {/* Bloques Semanales Seleccionados */}
              {selectedBloques.length > 0 && (
                <div className="p-3 bg-muted/30 rounded-lg border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground text-xs">
                      Bloques Semanales ({selectedBloques.length}/{cantidadReservas})
                    </span>
                    <button
                      type="button"
                      onClick={handleLimpiarSeleccionSemanal}
                      className="text-[10px] text-muted-foreground hover:text-destructive font-semibold"
                    >
                      Quitar todos
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedBloques.map((b) => (
                      <Badge
                        key={b.id}
                        variant="outline"
                        className={`text-[10px] gap-1 pr-1 ${
                          b.turno === 'manana'
                            ? 'border-blue-400/50 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                            : 'border-purple-400/50 bg-purple-500/10 text-purple-700 dark:text-purple-300'
                        }`}
                      >
                        <span>
                          {b.diaCorto} {b.horaInicio}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleBloqueSemanal(b)}
                          aria-label={`Deseleccionar ${b.diaNombre} ${b.horaInicio}`}
                          className="rounded-full hover:bg-black/10 dark:hover:bg-white/10 p-0.5"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Datos de la Clase Seleccionada */}
              {claseSeleccionada && (
                <div className="p-3 bg-muted/40 rounded-lg border space-y-1.5">
                  <div className="font-semibold text-foreground text-xs">{claseSeleccionada.titulo}</div>
                  <div className="text-muted-foreground text-[11px] flex justify-between">
                    <span>Horario:</span>
                    <span className="font-mono font-medium text-foreground">
                      {claseSeleccionada.hora_inicio.slice(0, 5)} - {claseSeleccionada.hora_fin.slice(0, 5)}
                    </span>
                  </div>
                  <div className="text-muted-foreground text-[11px] flex justify-between">
                    <span>{vertical.profesionalSingularLabel}:</span>
                    <span className="font-medium text-foreground">
                      {claseSeleccionada.instructor?.nombre_completo || 'Por asignar'}
                    </span>
                  </div>
                  <div className="text-muted-foreground text-[11px] flex justify-between">
                    <span>Consumo de Créditos:</span>
                    <span className="font-bold text-emerald-600">
                      {selectedBloques.length > 1
                        ? `${selectedBloques.length} Créditos`
                        : '1 Crédito'}
                    </span>
                  </div>
                </div>
              )}

              {/* Botón de acción: Deshabilitado / Ocultado si la clase está llena */}
              {!claseLleno && (
                <Button
                  type="button"
                  disabled={!selectedBici || !hasHoraSeleccionada}
                  onClick={handleAbrirConfirmacion}
                  className={`w-full font-bold shadow-md ${currentPalette.bgClass} text-white hover:opacity-90`}
                >
                  <span>
                    {selectedBloques.length > 1
                      ? `Confirmar ${selectedBloques.length} Reservas`
                      : vertical.key === 'belleza_spa'
                      ? 'Confirmar cita'
                      : `Confirmar Reserva de ${vertical.recursoSingular}`}
                  </span>
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 3. Modal de Confirmación de Reserva Estándar */}
      {showConfirmModal && selectedBici && claseSeleccionada && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl border-border bg-card">
            <CardHeader className="p-4 border-b">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle2 className={`w-5 h-5 ${currentPalette.textClass}`} />
                  Confirmar Reserva de Puesto
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="text-muted-foreground hover:text-foreground text-sm font-bold"
                >
                  ✕
                </button>
              </div>
              <CardDescription className="text-xs">
                Se apartará {vertical.recursoSingular} #{selectedBici.numero} a tu nombre mediante la función RPC segura.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleConfirmarReserva}>
              <CardContent className="p-4 space-y-3 text-xs">
                {errorReserva && (
                  <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorReserva}</span>
                  </div>
                )}

                {/* Resumen compacto */}
                <div className="grid grid-cols-2 gap-2 bg-muted/40 p-3 rounded-lg border text-xs">
                  <div>
                    <label htmlFor={confirmBikeId} className="text-[10px] text-muted-foreground block">
                      {verticalConfig.recursoSingular}
                    </label>
                    <span id={confirmBikeId} className="font-bold text-sm">
                      #{selectedBici.numero}
                    </span>
                  </div>
                  <div>
                    <label htmlFor={confirmClassId} className="text-[10px] text-muted-foreground block">
                      {selectedBloques.length > 1 ? 'Reservas semanales' : verticalConfig.sesionSingular}
                    </label>
                    <span id={confirmClassId} className="font-bold text-xs truncate block">
                      {selectedBloques.length > 1
                        ? `${selectedBloques.length} horarios seleccionados`
                        : claseSeleccionada.titulo}
                    </span>
                  </div>
                </div>

                {selectedBloques.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedBloques.map((b) => (
                      <Badge
                        key={b.id}
                        variant="outline"
                        className={`text-[10px] ${
                          b.turno === 'manana'
                            ? 'border-blue-400/50 text-blue-700 dark:text-blue-300'
                            : 'border-purple-400/50 text-purple-700 dark:text-purple-300'
                        }`}
                      >
                        {b.diaCorto} {b.etiquetaFecha} • {b.horaInicio}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Formulario con datos del cliente */}
                <div className="space-y-2">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground block mb-1">
                      Nombre del {verticalConfig.clienteSingular}
                    </label>
                    <Input
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Nombre y Apellidos"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        DNI / Documento
                      </label>
                      <Input
                        required
                        value={documento}
                        onChange={(e) => setDocumento(e.target.value)}
                        placeholder="71829304"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        Teléfono / WhatsApp
                      </label>
                      <Input
                        required
                        value={telefono}
                        onChange={(e) => setTelefono(e.target.value)}
                        placeholder="987654321"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground block mb-1">
                      Email de Notificación
                    </label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="correo@ejemplo.com"
                    />
                  </div>
                </div>

                {tieneTiqueteraActiva ? (
                  <div className="p-2.5 rounded-lg border bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] flex items-center justify-between">
                    <span>Saldo a descontar:</span>
                    <span className="font-bold">
                      {selectedBloques.length > 1
                        ? `${selectedBloques.length} Créditos de Tiquetera`
                        : '1 Crédito de Tiquetera'}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1 border-t">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">
                        Pago por {vertical.sesionSingular.toLowerCase()} suelta
                      </span>
                      <Badge variant="secondary" className="text-[11px] font-bold">
                        {precioSesionSuelta > 0
                          ? formatCOP(precioSesionSuelta * Math.max(1, selectedBloques.length))
                          : 'Tarifa en sede'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMetodoPagoSuelta('efectivo')
                          setErrorReserva(null)
                        }}
                        className={`p-2.5 rounded-lg border text-left transition-all flex items-start gap-2 ${
                          metodoPagoSuelta === 'efectivo'
                            ? `border-primary bg-primary/10 ring-1 ring-primary`
                            : 'border-border hover:bg-muted/50'
                        }`}
                      >
                        <Banknote className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                        <div>
                          <div className="font-bold text-[11px] text-foreground">
                            Pagar en el local
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Efectivo / Datáfono
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMetodoPagoSuelta('transferencia')
                          setErrorReserva(null)
                        }}
                        className={`p-2.5 rounded-lg border text-left transition-all flex items-start gap-2 ${
                          metodoPagoSuelta === 'transferencia'
                            ? `border-primary bg-primary/10 ring-1 ring-primary`
                            : 'border-border hover:bg-muted/50'
                        }`}
                      >
                        <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-purple-600" />
                        <div>
                          <div className="font-bold text-[11px] text-foreground">
                            Transferencia
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Nequi / Bancolombia
                          </div>
                        </div>
                      </button>
                    </div>

                    {metodoPagoSuelta === 'transferencia' && (
                      <div className="space-y-2.5 p-3 rounded-lg border bg-purple-500/5 border-purple-500/20">
                        <div className="text-[11px] space-y-1">
                          <div className="font-bold text-foreground">
                            Datos de transferencia ({studioName})
                          </div>
                          {datosPagoEmpresa?.nequi && (
                            <div className="flex justify-between font-mono">
                              <span className="text-muted-foreground font-sans">Nequi:</span>
                              <span className="font-bold">{datosPagoEmpresa.nequi}</span>
                            </div>
                          )}
                          {datosPagoEmpresa?.bancolombia && (
                            <div className="flex justify-between font-mono">
                              <span className="text-muted-foreground font-sans">Bancolombia:</span>
                              <span className="font-bold">{datosPagoEmpresa.bancolombia}</span>
                            </div>
                          )}
                          {datosPagoEmpresa?.titular && (
                            <div className="text-[10px] text-muted-foreground">
                              Titular: {datosPagoEmpresa.titular}
                            </div>
                          )}
                          {!datosPagoEmpresa?.nequi && !datosPagoEmpresa?.bancolombia && (
                            <div className="text-[10px] text-muted-foreground">
                              Realiza la transferencia a la cuenta autorizada de {studioName} y adjunta tu comprobante.
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-foreground block mb-1">
                            Referencia de transferencia (mín. 4 caracteres)
                          </label>
                          <Input
                            required
                            minLength={4}
                            value={referenciaPago}
                            onChange={(e) => setReferenciaPago(e.target.value)}
                            placeholder="Ej: 839201"
                            className="h-8 text-xs font-mono"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-foreground block mb-1">
                            Comprobante de pago (obligatorio)
                          </label>
                          <label className="flex items-center gap-2 p-2 rounded-md border border-dashed border-border bg-background hover:bg-muted/40 cursor-pointer text-[11px]">
                            <Upload className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">
                              {comprobanteFile
                                ? comprobanteFile.name
                                : 'Seleccionar imagen o PDF del comprobante'}
                            </span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={handleComprobanteChange}
                              className="hidden"
                            />
                          </label>
                          {comprobantePreview && (
                            <img
                              src={comprobantePreview}
                              alt="Vista previa comprobante"
                              className="mt-2 max-h-24 rounded border object-contain"
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>

              <div className="p-4 border-t flex justify-end gap-2 bg-muted/20">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowConfirmModal(false)}
                  disabled={bookingInProgress}
                >
                  Cancelar
                </Button>

                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    bookingInProgress ||
                    (!tieneTiqueteraActiva &&
                      metodoPagoSuelta === 'transferencia' &&
                      (!comprobanteFile || referenciaPago.trim().length < 4))
                  }
                  className={`font-semibold ${currentPalette.bgClass} text-white`}
                >
                  {bookingInProgress ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Procesando...
                    </>
                  ) : (
                    'Confirmar Reserva RPC'
                  )}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* 4. Modal de Confirmación de Inscripción a Lista de Espera */}
      {modalWaitlistExito && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl border-amber-500/50 bg-card text-center overflow-hidden">
            <div className="bg-amber-600 text-white p-5">
              <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-2">
                <Bell className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black tracking-tight">¡EN LISTA DE ESPERA!</h3>
              <p className="text-xs text-white/90">
                Tu turno registrado en cola: <strong>Posición #{modalWaitlistExito.turno}</strong>
              </p>
            </div>

            <CardContent className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs leading-relaxed text-left space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>¿Cómo funciona la asignación automática?</span>
                </div>
                <p>
                  Si cualquier {vertical.clienteSingular.toLowerCase()} cancela con <strong>más de 2 horas de anticipación</strong>, el cupo libre te será asignado automáticamente por orden de llegada en la fila.
                </p>
                <p>
                  Recibirás una notificación instantánea y tu pase QR se generará sin necesidad de volver a ingresar.
                </p>
              </div>

              <Button
                type="button"
                onClick={() => setModalWaitlistExito(null)}
                className={`w-full font-bold ${currentPalette.bgClass} text-white shadow-md`}
              >
                Entendido, Continuar
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 5. Modal / Banner de Éxito con Código QR */}
      {reservaExitoData && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl border-emerald-500/50 bg-card text-center overflow-hidden">
            <div className="bg-emerald-600 text-white p-4">
              <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black tracking-tight">
                {reservasConfirmadasCount > 1
                  ? `¡${reservasConfirmadasCount} RESERVAS CONFIRMADAS!`
                  : '¡PUESTO RESERVADO CON ÉXITO!'}
              </h3>
              <p className="text-xs text-white/90">
                Tu puesto #{reservaExitoData.bicicleta_numero} está garantizado.
              </p>
            </div>

            <CardContent className="p-6 space-y-4">
              {/* Código QR Funcional */}
              <QRCode
                value={reservaExitoData.codigo_qr || 'PASS-CONFIRMED-CYCLE'}
                size={170}
                label={vertical.paseQrLabel}
                isOffline={false}
              />

              <div className="text-xs text-muted-foreground space-y-1">
                <div className="font-bold text-foreground">
                  Créditos restantes de tiquetera: {reservaExitoData.creditos_restantes ?? 4}
                </div>
                <p className="text-[11px] text-emerald-600 font-semibold">
                  💾 Pase guardado automáticamente para acceso sin conexión en tu dispositivo.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReservaExitoData(null)}
                  className="text-xs"
                >
                  Cerrar
                </Button>
                {onVolverAlDashboard && (
                  <Button
                    type="button"
                    onClick={() => {
                      setReservaExitoData(null)
                      onVolverAlDashboard()
                    }}
                    className={`text-xs font-bold ${currentPalette.bgClass} text-white`}
                  >
                    Ir a Mi Dashboard
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

// Componente interactivo para cada puesto / recurso reservable
interface BikeSeatButtonProps {
  bike: BicicletaOcupacion
  isSelected: boolean
  onSelect: (bike: BicicletaOcupacion) => void
  palette: { bgClass: string; borderClass: string; textClass: string; ringClass: string }
  recursoLabel?: string
  iconComponent?: React.ElementType
}

const BikeSeatButton: React.FC<BikeSeatButtonProps> = ({
  bike,
  isSelected,
  onSelect,
  palette,
  recursoLabel = 'Recurso',
  iconComponent: IconComponent = Bike,
}) => {
  const isAvailable = !bike.ocupada && bike.estado === 'disponible'

  let baseClasses =
    'relative aspect-square rounded-xl p-1.5 sm:p-2.5 flex flex-col justify-between items-center transition-all duration-150 border select-none'

  if (isSelected) {
    baseClasses += ` ${palette.bgClass} text-white shadow-lg shadow-primary/20 scale-105 z-10 border-transparent ring-2 ${palette.ringClass}`
  } else if (!isAvailable) {
    baseClasses += ' bg-muted/60 border-border/40 text-muted-foreground/50 opacity-60 cursor-not-allowed'
  } else {
    baseClasses +=
      ' bg-card hover:bg-emerald-500/10 border-emerald-500/30 text-foreground cursor-pointer hover:scale-102 hover:shadow-sm'
  }

  return (
    <button
      type="button"
      disabled={!isAvailable}
      onClick={() => onSelect(bike)}
      className={baseClasses}
      title={
        isAvailable
          ? `${recursoLabel} #${bike.numero} (${bike.codigo}) - Disponible`
          : `${recursoLabel} #${bike.numero} - Ocupado`
      }
    >
      {/* Indicador superior de Batería o Estado */}
      <div className="w-full flex items-center justify-between text-[9px] font-mono leading-none">
        <span className="font-bold">#{String(bike.numero).padStart(2, '0')}</span>
        {bike.bateria_porcentaje !== null && bike.bateria_porcentaje !== undefined && (
          <span
            className={`flex items-center gap-0.5 text-[8px] ${
              isSelected
                ? 'text-white'
                : bike.bateria_porcentaje > 40
                ? 'text-emerald-500'
                : 'text-amber-500'
            }`}
          >
            <Zap className="w-2.5 h-2.5" />
          </span>
        )}
      </div>

      {/* Ícono central del recurso */}
      <div className="my-auto">
        <IconComponent className={`w-5 h-5 sm:w-6 sm:h-6 ${isSelected ? 'text-white' : ''}`} />
      </div>

      {/* Pie con estado */}
      <div className="w-full text-center">
        <span
          className={`text-[8px] sm:text-[9px] font-bold block uppercase tracking-tight truncate ${
            isSelected
              ? 'text-white'
              : isAvailable
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-muted-foreground/60'
          }`}
        >
          {isSelected ? 'Elegida' : isAvailable ? 'Libre' : 'Ocupada'}
        </span>
      </div>
    </button>
  )
}

export default IndoorBikeMap
