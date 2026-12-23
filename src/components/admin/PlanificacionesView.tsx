import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  Loader2,
  CalendarDays,
  // Sparkles,
  RefreshCw,
  Trash2,
  ClipboardList,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '@/components/ui/table'
import { toast } from '@/components/ui/use-toast'
import { useBranding } from '@/context/BrandingContext'
import { getVerticalConfig } from '@/config/verticalsConfig'
import { /* HybridHourSelector, */ addMinutesToTime } from '@/components/admin/HybridHourSelector'
import {
  generarProgramacionMasiva,
} from '@/services/clasesService'
import { bicicletasService } from '@/services/bicicletasService'
import { adminService, type ClaseAdminDetalle } from '@/services/adminService'
import type { Tables } from '@/types/database'

const DIAS_POR_PERIODICIDAD: Record<'diaria' | 'semanal' | 'quincenal' | 'mensual', number> = {
  diaria: 4,
  semanal: 7,
  quincenal: 15,
  mensual: 30,
}
const DURACION_PRESETS = [30, 45, 60, 90, 120]
const HORAS_RAPIDAS_MASIVAS = Array.from({ length: 19 }, (_, idx) => {
  const hour = idx + 5
  return `${String(hour).padStart(2, '0')}:00`
})
const HORAS_MANANA = ['05:00', '06:00', '07:00', '08:00', '09:00', '10:00', '11:00']
const HORAS_TARDE_NOCHE = ['16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00']

function formatHora12h(hhmm: string): string {
  const [rawH, rawM] = hhmm.slice(0, 5).split(':').map((n) => Number.parseInt(n, 10))
  if (Number.isNaN(rawH) || Number.isNaN(rawM)) return hhmm
  const normalizedH = ((rawH % 24) + 24) % 24
  const period = normalizedH >= 12 ? 'PM' : 'AM'
  const hour12 = normalizedH % 12 === 0 ? 12 : normalizedH % 12
  return `${String(hour12).padStart(2, '0')}:${String(rawM).padStart(2, '0')} ${period}`
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(':').map((n) => Number.parseInt(n, 10))
  if (Number.isNaN(h) || Number.isNaN(m)) return -1
  return h * 60 + m
}

function sortUniqueTimes(times: string[]): string[] {
  return Array.from(new Set(times.map((t) => t.slice(0, 5)).filter(Boolean))).sort()
}

function normalizeNombreProfesional(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

interface PlanificacionesViewProps {
  empresaId?: string
  currentUser?: Tables<'perfiles'> | null
}

export default function PlanificacionesView({
  empresaId: propEmpresaId,
  currentUser = null,
}: PlanificacionesViewProps) {
  const { empresaId: ctxEmpresaId, currentPalette, studioName, estudioActivo, verticalConfig } = useBranding()
  const vertical = getVerticalConfig(estudioActivo?.tipo_negocio)
  const sesionMasculina = ['Turno', 'WOD'].includes(verticalConfig.sesionSingular)
  const empresaId = propEmpresaId || ctxEmpresaId
  const esProfesional = currentUser?.rol === 'instructor'

  // Profesionales de la empresa
  const [profesionales, setProfesionales] = useState<Tables<'perfiles'>[]>([])
  const [loadingProfesionales, setLoadingProfesionales] = useState<boolean>(false)
  const [selectedProfesionalId, setSelectedProfesionalId] = useState<string>(
    esProfesional && currentUser?.id ? currentUser.id : 'todos'
  )

  // Form masivo
  const [periodicidad, setPeriodicidad] = useState<'diaria' | 'semanal' | 'quincenal' | 'mensual'>('semanal')
  const [fechaInicio, setFechaInicio] = useState<Date | undefined>(new Date())
  const [tituloMasivo, setTituloMasivo] = useState<string>(verticalConfig.ejemploSesion)
  const [duracionMinutos, setDuracionMinutos] = useState<number>(vertical.duracionDefaultMinutos)
  const [selectedStartTimes, setSelectedStartTimes] = useState<string[]>(['06:00'])
  const [bloqueInicio, setBloqueInicio] = useState<string>('17:00')
  const [bloqueFin, setBloqueFin] = useState<string>('21:00')
  const [incluirFestivos, setIncluirFestivos] = useState<boolean>(false)
  const [generando, setGenerando] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  /* Form clase especial (oculto temporalmente)
  const [especialFecha, setEspecialFecha] = useState<Date | undefined>(new Date())
  const [especialTitulo, setEspecialTitulo] = useState<string>(
    `${verticalConfig.sesionSingular} Especial`
  )
  const [especialCapacidad, setEspecialCapacidad] = useState<number>(
    estudioActivo?.capacidad_sala || 15
  )
  const [especialHoraInicio, setEspecialHoraInicio] = useState<string>('18:00')
  const [especialHoraFin, setEspecialHoraFin] = useState<string>('18:45')
  const [creandoEspecial, setCreandoEspecial] = useState<boolean>(false)
  */

  // Datos reales del backend
  const [clasesProgramadas, setClasesProgramadas] = useState<ClaseAdminDetalle[]>([])
  const [loadingClases, setLoadingClases] = useState<boolean>(true)
  const [eliminandoId, setEliminandoId] = useState<string | null>(null)

  // Estados para Filtros y Paginación en "Clases Programadas Vigentes"
  const [filtroFechaPuntual, setFiltroFechaPuntual] = useState<string>('')
  const [filtroRango, setFiltroRango] = useState<'todas' | 'esta_semana' | 'este_mes'>('todas')
  const [filtroTurno, setFiltroTurno] = useState<'todos' | 'am' | 'pm'>('todos')
  const [busquedaTitulo, setBusquedaTitulo] = useState<string>('')
  const [paginaActual, setPaginaActual] = useState<number>(1)
  const ITEMS_PER_PAGE = 10

  const isFilterActive = useMemo(() => {
    return (
      filtroFechaPuntual !== '' ||
      filtroRango !== 'todas' ||
      filtroTurno !== 'todos' ||
      busquedaTitulo.trim() !== ''
    )
  }, [filtroFechaPuntual, filtroRango, filtroTurno, busquedaTitulo])

  const handleLimpiarFiltros = useCallback(() => {
    setFiltroFechaPuntual('')
    setFiltroRango('todas')
    setFiltroTurno('todos')
    setBusquedaTitulo('')
    setPaginaActual(1)
  }, [])

  const clasesFiltradas = useMemo(() => {
    return clasesProgramadas.filter((clase) => {
      // 1. Fecha puntual
      if (filtroFechaPuntual && clase.fecha !== filtroFechaPuntual) {
        return false
      }

      // 2. Rango rápido
      if (!filtroFechaPuntual && filtroRango !== 'todas') {
        const now = new Date()
        if (filtroRango === 'esta_semana') {
          const diaSemana = (now.getDay() + 6) % 7 // Lun = 0, Dom = 6
          const startOfWeek = new Date(now)
          startOfWeek.setDate(now.getDate() - diaSemana)
          const endOfWeek = new Date(startOfWeek)
          endOfWeek.setDate(startOfWeek.getDate() + 6)

          const startIso = startOfWeek.toISOString().split('T')[0]
          const endIso = endOfWeek.toISOString().split('T')[0]
          if (clase.fecha < startIso || clase.fecha > endIso) {
            return false
          }
        } else if (filtroRango === 'este_mes') {
          const ano = now.getFullYear()
          const mes = String(now.getMonth() + 1).padStart(2, '0')
          const prefijoMes = `${ano}-${mes}`
          if (!clase.fecha.startsWith(prefijoMes)) {
            return false
          }
        }
      }

      // 3. Filtro por turno
      if (filtroTurno !== 'todos') {
        const hora = Number.parseInt(clase.hora_inicio?.slice(0, 2) || '0', 10)
        if (filtroTurno === 'am' && hora >= 12) return false
        if (filtroTurno === 'pm' && hora < 12) return false
      }

      // 4. Búsqueda por título
      if (busquedaTitulo.trim()) {
        const q = busquedaTitulo.trim().toLowerCase()
        if (!clase.titulo.toLowerCase().includes(q)) {
          return false
        }
      }

      // 5. Filtro por Profesional
      const profFiltro = esProfesional && currentUser?.id ? currentUser.id : selectedProfesionalId
      if (profFiltro && profFiltro !== 'todos') {
        if (clase.instructor_id !== profFiltro) {
          return false
        }
      }

      return true
    })
  }, [
    clasesProgramadas,
    filtroFechaPuntual,
    filtroRango,
    filtroTurno,
    busquedaTitulo,
    esProfesional,
    currentUser?.id,
    selectedProfesionalId,
  ])

  const totalClasesFiltradas = clasesFiltradas.length
  const totalPaginas = Math.max(1, Math.ceil(totalClasesFiltradas / ITEMS_PER_PAGE))
  const paginaValida = Math.min(paginaActual, totalPaginas)

  const clasesPaginadas = useMemo(() => {
    const inicio = (paginaValida - 1) * ITEMS_PER_PAGE
    return clasesFiltradas.slice(inicio, inicio + ITEMS_PER_PAGE)
  }, [clasesFiltradas, paginaValida])

  const cargarHorariosYClases = useCallback(async () => {
    setLoadingClases(true)
    try {
      const clasesRes = await adminService.getClasesAdmin(empresaId)

      if (clasesRes.error) {
        toast({
          variant: 'destructive',
          title: `Error cargando ${vertical.sesionPlural.toLowerCase()}`,
          description: clasesRes.error,
        })
      } else {
        setClasesProgramadas(clasesRes.data || [])
      }
    } finally {
      setLoadingClases(false)
    }
  }, [empresaId])

  /* Sincronización de capacidad para clase especial (oculta temporalmente)
  const estudioCapacidadKey = `${estudioActivo?.id ?? ''}:${estudioActivo?.capacidad_sala ?? ''}`
  const [prevEstudioCapacidadKey, setPrevEstudioCapacidadKey] = useState(estudioCapacidadKey)
  if (estudioCapacidadKey !== prevEstudioCapacidadKey) {
    setPrevEstudioCapacidadKey(estudioCapacidadKey)
    if (estudioActivo?.capacidad_sala && estudioActivo.capacidad_sala > 0) {
      setEspecialCapacidad(estudioActivo.capacidad_sala)
    }
  }
  */

  useEffect(() => {
    setDuracionMinutos(vertical.duracionDefaultMinutos)
  }, [vertical.key, vertical.duracionDefaultMinutos])

  useEffect(() => {
    if (esProfesional && currentUser?.id) {
      setSelectedProfesionalId(currentUser.id)
    }
  }, [esProfesional, currentUser?.id])

  useEffect(() => {
    let cancelled = false
    const cargarProfesionales = async () => {
      if (!empresaId) return
      setLoadingProfesionales(true)
      try {
        const res = await adminService.getClientesConTiqueteras(empresaId, undefined, 'instructor')
        if (!cancelled && res.data) {
          setProfesionales(res.data.map((item) => item.cliente))
        }
      } finally {
        if (!cancelled) setLoadingProfesionales(false)
      }
    }
    void cargarProfesionales()
    return () => {
      cancelled = true
    }
  }, [empresaId])

  useEffect(() => {
    cargarHorariosYClases()
  }, [cargarHorariosYClases])

  const toggleStartTime = (hhmm: string) => {
    setSelectedStartTimes((prev) =>
      prev.includes(hhmm)
        ? prev.filter((item) => item !== hhmm)
        : sortUniqueTimes([...prev, hhmm])
    )
  }

  const handleGenerarBloque = () => {
    const startMin = toMinutes(bloqueInicio)
    const rawEndMin = toMinutes(bloqueFin)
    const endMin =
      bloqueFin.slice(0, 5) === '00:00' && startMin >= 0 && startMin < 1440 ? 1440 : rawEndMin
    const step = Math.max(15, Math.min(240, duracionMinutos || vertical.duracionDefaultMinutos))

    if (startMin < 0 || endMin < 0 || startMin + step > endMin) {
      toast({
        variant: 'destructive',
        title: 'Rango de bloque inválido',
        description: `Asegúrate de que la hora fin permita al menos una franja de ${step} min desde la hora inicio.`,
      })
      return
    }

    const generated: string[] = []
    for (let current = startMin; current + step <= endMin; current += step) {
      const hh = String(Math.floor(current / 60)).padStart(2, '0')
      const mm = String(current % 60).padStart(2, '0')
      generated.push(`${hh}:${mm}`)
    }

    setSelectedStartTimes((prev) => sortUniqueTimes([...prev, ...generated]))
  }

  const handleGenerate = async () => {
    setErrorMsg(null)
    if (selectedStartTimes.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Selecciona al menos una hora',
        description: 'Marca una o más horas de inicio o genera un bloque continuo antes de continuar.',
      })
      return
    }

    const fechaStr = fechaInicio
      ? fechaInicio.toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
    const diasCalculados = DIAS_POR_PERIODICIDAD[periodicidad]
    const duracionEfectiva = Math.max(15, Math.min(240, duracionMinutos || vertical.duracionDefaultMinutos))
    const horariosPayload = selectedStartTimes.map((h) => ({
      horaInicio: h,
      horaFin: addMinutesToTime(h, duracionEfectiva),
    }))

    const instructorAsignado =
      esProfesional && currentUser?.id
        ? currentUser.id
        : selectedProfesionalId !== 'todos'
        ? selectedProfesionalId
        : undefined

    setGenerando(true)
    try {
      const biciRes = await bicicletasService.obtenerBicicletas(empresaId, {
        soloActivas: true,
      })
      const disponibles = (biciRes.data || []).filter(
        (b) => b.activo && b.estado === 'disponible'
      )

      if (disponibles.length === 0) {
        const msg =
          vertical.key === 'belleza_spa'
            ? 'Primero crea al menos una silla en Salón y Puestos y asígnasela a un barbero.'
            : `Primero crea al menos un ${vertical.recursoSingular.toLowerCase()} en ${vertical.navRecursosLabel}.`
        setErrorMsg(msg)
        toast({
          variant: 'destructive',
          title: 'Sin recursos disponibles',
          description: msg,
        })
        return
      }

      let capacidadObjetivo = disponibles.length
      if (vertical.key === 'belleza_spa' && instructorAsignado) {
        const profSeleccionado =
          profesionales.find((p) => p.id === instructorAsignado) ||
          (currentUser?.id === instructorAsignado ? currentUser : undefined)
        const nombreNorm = normalizeNombreProfesional(profSeleccionado?.nombre_completo)
        if (nombreNorm) {
          const sillasBarbero = disponibles.filter(
            (b) => normalizeNombreProfesional(b.modelo) === nombreNorm
          )
          if (sillasBarbero.length > 0) {
            capacidadObjetivo = sillasBarbero.length
          }
        }
      }

      const res = await generarProgramacionMasiva({
        empresaId,
        tipo: periodicidad,
        dias: diasCalculados,
        fechaInicio: fechaStr,
        horarios: horariosPayload,
        titulo: tituloMasivo.trim() || undefined,
        instructorId: instructorAsignado,
        capacidad: capacidadObjetivo,
        incluirFestivos,
      })

      if (res.error) {
        toast({
          variant: 'destructive',
          title: 'Error al generar programación',
          description: res.error,
        })
        return
      }

      const count = res.data?.length || 0
      try {
        sessionStorage.setItem('reserly_calendar_target_date', fechaStr)
      } catch {
        // Ignorar errores de almacenamiento
      }
      window.dispatchEvent(
        new CustomEvent('reserly:navigate-calendar-date', { detail: { fecha: fechaStr } })
      )
      toast({
        variant: 'success',
        title: 'Programación generada con éxito',
        description: `Se crearon ${count} ${verticalConfig.sesionPlural.toLowerCase()} (${
          incluirFestivos ? 'incluyendo festivos, excluyendo domingos' : 'excluyendo domingos y festivos'
        }). Capacidad aplicada: ${capacidadObjetivo} ${verticalConfig.recursoPlural.toLowerCase()}.`,
        action: {
          label: 'Ver semana programada',
          onClick: () => {
            try {
              sessionStorage.setItem('reserly_calendar_target_date', fechaStr)
            } catch {
              // Ignorar errores de almacenamiento
            }
            window.dispatchEvent(
              new CustomEvent('reserly:navigate-calendar-date', { detail: { fecha: fechaStr } })
            )
          },
        },
      })
      cargarHorariosYClases()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Error inesperado',
        description: err instanceof Error ? err.message : 'No se pudo generar programación',
      })
    } finally {
      setGenerando(false)
    }
  }

  /* Handler de clase especial (oculto temporalmente)
  const handleAddEspecial = async () => {
    const fechaStr = especialFecha
      ? especialFecha.toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
    const capacidadObjetivo = especialCapacidad || estudioActivo?.capacidad_sala || 15

    const instructorAsignado =
      esProfesional && currentUser?.id
        ? currentUser.id
        : selectedProfesionalId !== 'todos'
        ? selectedProfesionalId
        : undefined

    setCreandoEspecial(true)
    try {
      const res = await crearClaseEspecial({
        empresaId,
        fecha: fechaStr,
        horaInicio: `${especialHoraInicio.slice(0, 5)}:00`,
        horaFin: `${especialHoraFin.slice(0, 5)}:00`,
        instructorId: instructorAsignado,
        titulo: especialTitulo.trim() || 'Clase Especial',
        capacidad: capacidadObjetivo,
      })

      if (res.error || !res.data) {
        toast({
          variant: 'destructive',
          title: 'Error al crear clase especial',
          description: res.error || 'No se pudo registrar la clase especial',
        })
        return
      }

      toast({
        variant: 'success',
        title: `${verticalConfig.sesionSingular} especial agregada`,
        description: `Programada para el ${fechaStr} (${especialHoraInicio} - ${especialHoraFin}). Capacidad aplicada: ${capacidadObjetivo} ${verticalConfig.recursoPlural.toLowerCase()}.`,
      })
      cargarHorariosYClases()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Error inesperado',
        description: err instanceof Error ? err.message : 'No se pudo crear clase especial',
      })
    } finally {
      setCreandoEspecial(false)
    }
  }
  */

  const handleEliminarClase = async (clase: ClaseAdminDetalle) => {
    setEliminandoId(clase.id)
    try {
      const res = await adminService.eliminarClase(clase.id, empresaId, {
        forzarConCancelacion: false,
      })
      if (!res.success) {
        toast({
          variant: 'destructive',
          title: 'No se pudo eliminar',
          description: res.error || `Error al eliminar ${vertical.sesionSingular.toLowerCase()}`,
        })
        return
      }
      setClasesProgramadas((prev) => prev.filter((c) => c.id !== clase.id))
      toast({ variant: 'success', title: `${vertical.sesionSingular} eliminada` })
    } finally {
      setEliminandoId(null)
    }
  }

  return (
    <div className="space-y-6 w-full">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
              <ClipboardList className={`w-6 h-6 ${currentPalette.textClass}`} />
              <span>
                {verticalConfig.navPlanificacionesLabel} y {verticalConfig.sesionPlural} Especiales
              </span>
            </h1>
            <Badge variant="outline" className="text-xs font-mono">
              {studioName}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Genera programación masiva omitiendo domingos/festivos en Colombia o programa{' '}
            {verticalConfig.sesionPlural.toLowerCase()} especiales.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={cargarHorariosYClases}
          disabled={loadingClases}
          className="h-9 text-xs gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingClases ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </Button>
      </div>

      {/* Formulario principal: Planificación Masiva */}
      <Card className="border-border/80 shadow-sm">
        <CardHeader className="p-5 pb-3 border-b">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarDays className={`w-4 h-4 ${currentPalette.textClass}`} />
                <span>Generar Planificación Masiva</span>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Define múltiples horas con duración configurable (+{duracionMinutos} min) y periodicidad automática.
              </CardDescription>
            </div>

            <div className="min-w-[200px]">
              <Select
                value={esProfesional && currentUser?.id ? currentUser.id : selectedProfesionalId}
                onValueChange={(val) => {
                  if (!esProfesional) {
                    setSelectedProfesionalId(val)
                    setPaginaActual(1)
                  }
                }}
              >
                <SelectTrigger
                  className="h-9 text-xs"
                  disabled={esProfesional || loadingProfesionales}
                >
                  <SelectValue placeholder={`Seleccionar ${vertical.profesionalSingularLabel}`} />
                </SelectTrigger>
                <SelectContent>
                  {!esProfesional && <SelectItem value="todos">Todos / Sin asignar</SelectItem>}
                  {profesionales.map((prof) => (
                    <SelectItem key={prof.id} value={prof.id}>
                      {prof.nombre_completo || prof.email || 'Profesional'}
                    </SelectItem>
                  ))}
                  {esProfesional &&
                    currentUser &&
                    !profesionales.some((p) => p.id === currentUser.id) && (
                      <SelectItem value={currentUser.id}>
                        {currentUser.nombre_completo || currentUser.email || 'Profesional'}
                      </SelectItem>
                    )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="order-2 sm:order-1 space-y-1.5">
                <Label htmlFor="tituloMasivo" className="text-xs font-bold">
                  Título de {sesionMasculina ? 'los' : 'las'} {verticalConfig.sesionPlural}
                </Label>
                <Input
                  id="tituloMasivo"
                  value={tituloMasivo}
                  onChange={(e) => setTituloMasivo(e.target.value)}
                  placeholder={`Ej: ${verticalConfig.ejemploSesion}`}
                  className="text-xs"
                />
              </div>

              <div className="order-1 sm:order-2 space-y-1.5">
                <Label htmlFor="periodicidad" className="text-xs font-bold">
                  Tipo de Periodicidad
                </Label>
                <Select
                  value={periodicidad}
                  onValueChange={(val) =>
                    setPeriodicidad(val as 'diaria' | 'semanal' | 'quincenal' | 'mensual')
                  }
                >
                  <SelectTrigger id="periodicidad" className="h-9 text-xs">
                    <SelectValue placeholder="Seleccione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diaria">Diaria (máx. 4 días)</SelectItem>
                    <SelectItem value="semanal">Semanal (7 días)</SelectItem>
                    <SelectItem value="quincenal">Quincenal (15 días)</SelectItem>
                    <SelectItem value="mensual">Mensual (30 días)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border bg-muted/20 space-y-4">
              {/* Duración por Sesión/Turno */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="duracionMinutosInput" className="text-xs font-bold">
                    Duración por {vertical.sesionSingular} (minutos)
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    Por defecto ({vertical.label}): {vertical.duracionDefaultMinutos} min
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DURACION_PRESETS.map((preset) => {
                    const active = duracionMinutos === preset
                    return (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        disabled={generando}
                        variant={active ? 'default' : 'outline'}
                        onClick={() => setDuracionMinutos(preset)}
                        className={`h-7 px-2.5 text-[11px] font-semibold ${
                          active ? `${currentPalette.bgClass} text-white border-transparent` : ''
                        }`}
                      >
                        {preset} min
                      </Button>
                    )
                  })}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <Input
                      id="duracionMinutosInput"
                      type="number"
                      min={15}
                      max={240}
                      disabled={generando}
                      value={duracionMinutos}
                      onChange={(e) => {
                        const val = Number.parseInt(e.target.value, 10)
                        if (!Number.isNaN(val)) {
                          setDuracionMinutos(Math.max(15, Math.min(240, val)))
                        }
                      }}
                      className="w-20 h-7 text-xs font-mono"
                    />
                    <span className="text-[11px] text-muted-foreground">min</span>
                  </div>
                </div>
              </div>

              {/* Franjas Rápidas Multi-selección */}
              <div className="space-y-2 pt-2 border-t border-border/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-foreground">
                    {`Franjas Rápidas (+${duracionMinutos} min automáticos)`}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={generando}
                      onClick={() => {
                        setSelectedStartTimes(HORAS_MANANA)
                      }}
                      className="h-6 px-2 text-[10px] font-semibold"
                    >
                      Mañana
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={generando}
                      onClick={() => {
                        setSelectedStartTimes(HORAS_TARDE_NOCHE)
                      }}
                      className="h-6 px-2 text-[10px] font-semibold"
                    >
                      Tarde/Noche
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={generando || selectedStartTimes.length === 0}
                      onClick={() => {
                        setSelectedStartTimes([])
                      }}
                      className="h-6 px-2 text-[10px] font-semibold text-destructive hover:text-destructive"
                    >
                      Limpiar
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {HORAS_RAPIDAS_MASIVAS.map((hhmm) => {
                    const isSelected = selectedStartTimes.includes(hhmm)
                    return (
                      <Button
                        key={hhmm}
                        type="button"
                        size="sm"
                        disabled={generando}
                        variant={isSelected ? 'default' : 'outline'}
                        onClick={() => toggleStartTime(hhmm)}
                        className={`h-7 px-2.5 text-[11px] font-semibold transition-all ${
                          isSelected
                            ? `${currentPalette.bgClass} text-white border-transparent shadow-xs`
                            : 'hover:bg-muted'
                        }`}
                      >
                        {formatHora12h(hhmm)}
                      </Button>
                    )
                  })}
                </div>
              </div>

              {/* Generador de bloque continuo */}
              <div className="pt-2 border-t border-border/60">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold">
                    Generar franjas seguidas desde / hasta
                  </Label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Input
                      type="time"
                      disabled={generando}
                      value={bloqueInicio}
                      onChange={(e) => setBloqueInicio(e.target.value)}
                      className="h-8 w-26 text-xs font-mono"
                    />
                    <span className="text-[11px] text-muted-foreground">a</span>
                    <Input
                      type="time"
                      disabled={generando}
                      value={bloqueFin}
                      onChange={(e) => setBloqueFin(e.target.value)}
                      className="h-8 w-26 text-xs font-mono"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={generando}
                      onClick={handleGenerarBloque}
                      className="h-8 text-xs font-semibold"
                    >
                      Generar bloque
                    </Button>
                  </div>
                </div>
              </div>

              {/* Vista previa de franjas calculadas */}
              <div className="space-y-1.5 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-foreground">
                    Vista previa de franjas ({selectedStartTimes.length})
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Recálculo automático ({duracionMinutos} min)
                  </span>
                </div>
                {selectedStartTimes.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground italic">
                    No hay horas seleccionadas. Elige franjas rápidas o genera un bloque.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStartTimes.map((start) => {
                      const end = addMinutesToTime(start, duracionMinutos)
                      return (
                        <Badge
                          key={start}
                          variant="secondary"
                          className="text-[11px] font-mono py-1 px-2 flex items-center gap-1.5"
                        >
                          <span>
                            {formatHora12h(start)} - {formatHora12h(end)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleStartTime(start)}
                            className="hover:text-destructive focus:outline-none"
                            aria-label={`Quitar ${start}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-muted/20 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={incluirFestivos}
                onChange={(e) => setIncluirFestivos(e.target.checked)}
                className="mt-0.5 rounded border-input"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-foreground block">
                  Incluir días festivos
                </span>
                <span className="text-[11px] text-muted-foreground block">
                  Actívalo si {estudioActivo?.nombre || verticalConfig.espacio} opera en festivos. Los domingos siguen excluidos por defecto.
                </span>
              </div>
            </label>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/50 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
              >
                {errorMsg}
              </div>
            )}

            <Button
              type="button"
              onClick={handleGenerate}
              disabled={generando}
              className={`w-full sm:w-auto font-bold text-xs ${currentPalette.bgClass} text-white`}
            >
              {generando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  Generando Programación...
                </>
              ) : (
                'Generar Programación Masiva'
              )}
            </Button>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-5 space-y-2">
            <Label className="text-xs font-bold">Fecha de Inicio</Label>
            <Calendar
              mode="single"
              selected={fechaInicio}
              onSelect={setFechaInicio}
              className="rounded-xl border bg-card"
            />
          </div>
        </CardContent>
      </Card>

      {/* Agregar clases especiales (oculto temporalmente)
      <Card className="border-border/80 shadow-sm">
        <CardHeader className="p-5 pb-3 border-b">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${currentPalette.textClass}`} />
            <span>Agregar {verticalConfig.sesionSingular} Especial</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Crea {verticalConfig.sesionPlural.toLowerCase()} temáticas puntuales con etiqueta especial.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2">
            <Label className="text-xs font-bold">
              Fecha de {verticalConfig.sesionSingular} Especial
            </Label>
            <Calendar
              mode="single"
              selected={especialFecha}
              onSelect={setEspecialFecha}
              className="rounded-xl border bg-card"
            />
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="especialTitulo" className="text-xs font-bold">
                  Título de {sesionMasculina ? 'l' : 'la'} {verticalConfig.sesionSingular} Especial
                </Label>
                <Input
                  id="especialTitulo"
                  value={especialTitulo}
                  onChange={(e) => setEspecialTitulo(e.target.value)}
                  placeholder={`Ej: ${verticalConfig.ejemploSesion} VIP`}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="especialCapacidad" className="text-xs font-bold">
                  Capacidad ({verticalConfig.recursoPlural})
                </Label>
                <Input
                  id="especialCapacidad"
                  type="number"
                  min={1}
                  max={30}
                  value={especialCapacidad}
                  onChange={(e) => setEspecialCapacidad(Number.parseInt(e.target.value, 10) || 15)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl border bg-muted/20">
              <HybridHourSelector
                horaInicio={especialHoraInicio}
                horaFin={especialHoraFin}
                duracionMinutos={duracionMinutos}
                onChange={(ini, fin) => {
                  setEspecialHoraInicio(ini)
                  setEspecialHoraFin(fin)
                }}
                accentClass={`${currentPalette.bgClass} text-white`}
                disabled={creandoEspecial}
              />
            </div>

            <Button
              type="button"
              onClick={handleAddEspecial}
              disabled={creandoEspecial}
              className={`font-bold text-xs ${currentPalette.bgClass} text-white`}
            >
              {creandoEspecial ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  Agregando...
                </>
              ) : (
                `Agregar ${verticalConfig.sesionSingular} Especial`
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
      */}

      {/* Tabla real de clases programadas con Filtros y Paginación */}
      <Card className="border-border/80 shadow-sm">
        <CardHeader className="p-5 pb-4 border-b space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <span>
                  {verticalConfig.sesionPlural} Programad{sesionMasculina ? 'os' : 'as'} Vigentes
                </span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {totalClasesFiltradas} de {clasesProgramadas.length}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Listado organizado en base de datos desde la fecha actual con filtros y paginación.
              </CardDescription>
            </div>

            {isFilterActive && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleLimpiarFiltros}
                className="h-7 text-xs text-muted-foreground hover:text-foreground self-start sm:self-auto gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </Button>
            )}
          </div>

          {/* Barra de Filtros Compacta y Responsiva */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t text-xs">
            {/* Buscador por Título */}
            <div className="md:col-span-4 relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={busquedaTitulo}
                onChange={(e) => {
                  setBusquedaTitulo(e.target.value)
                  setPaginaActual(1)
                }}
                placeholder={`Buscar por título de ${verticalConfig.sesionSingular.toLowerCase()}...`}
                className="h-8 pl-8 text-xs bg-muted/30"
              />
            </div>

            {/* Selector de Fecha Puntual */}
            <div className="md:col-span-3 flex items-center gap-1">
              <Input
                type="date"
                value={filtroFechaPuntual}
                onChange={(e) => {
                  setFiltroFechaPuntual(e.target.value)
                  setFiltroRango('todas')
                  setPaginaActual(1)
                }}
                className="h-8 text-xs bg-muted/30"
                title="Filtrar por fecha puntual"
              />
              {filtroFechaPuntual && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setFiltroFechaPuntual('')
                    setPaginaActual(1)
                  }}
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                  title="Limpiar fecha"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>

            {/* Selector de Rango Rápido */}
            <div className="md:col-span-3 flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground shrink-0 hidden lg:inline">Rango:</span>
              <div className="inline-flex rounded-lg border bg-muted/30 p-0.5 text-xs w-full justify-between sm:justify-start">
                {(['todas', 'esta_semana', 'este_mes'] as const).map((rango) => {
                  const label = rango === 'todas' ? 'Todas' : rango === 'esta_semana' ? 'Esta semana' : 'Este mes'
                  const activo = !filtroFechaPuntual && filtroRango === rango
                  return (
                    <button
                      key={rango}
                      type="button"
                      onClick={() => {
                        setFiltroRango(rango)
                        setFiltroFechaPuntual('')
                        setPaginaActual(1)
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all ${
                        activo
                          ? 'bg-background text-foreground shadow-xs font-bold'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Filtro por Turno */}
            <div className="md:col-span-2 flex items-center justify-end">
              <div className="inline-flex rounded-lg border bg-muted/30 p-0.5 text-xs w-full justify-center">
                {(['todos', 'am', 'pm'] as const).map((turno) => {
                  const label = turno === 'todos' ? 'Todos' : turno === 'am' ? 'Mañana AM' : 'Noche PM'
                  const activo = filtroTurno === turno
                  return (
                    <button
                      key={turno}
                      type="button"
                      onClick={() => {
                        setFiltroTurno(turno)
                        setPaginaActual(1)
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all ${
                        activo
                          ? 'bg-background text-foreground shadow-xs font-bold'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingClases ? (
            <div className="h-36 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : clasesProgramadas.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No hay {verticalConfig.sesionPlural.toLowerCase()} programad{sesionMasculina ? 'os' : 'as'} registrad
              {sesionMasculina ? 'os' : 'as'} aún.
            </div>
          ) : clasesFiltradas.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-xs text-muted-foreground">
                No se encontraron {verticalConfig.sesionPlural.toLowerCase()} con los filtros aplicados.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLimpiarFiltros}
                className="h-8 text-xs font-semibold gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </Button>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Fecha</TableHead>
                    <TableHead className="text-xs">Horario</TableHead>
                    <TableHead className="text-xs">{verticalConfig.sesionSingular}</TableHead>
                    <TableHead className="text-xs">Ocupación ({verticalConfig.recursoCortoPlural})</TableHead>
                    <TableHead className="text-xs text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clasesPaginadas.map((clase) => (
                    <TableRow key={clase.id} className="text-xs">
                      <TableCell className="font-mono">{clase.fecha}</TableCell>
                      <TableCell className="font-mono">
                        {clase.hora_inicio.slice(0, 5)} - {clase.hora_fin.slice(0, 5)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold">{clase.titulo}</span>
                          {clase.es_clase_especial && (
                            <Badge variant="secondary" className="text-[10px]">
                              Especial
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {clase.cuposOcupados} / {clase.capacidadTotal}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={eliminandoId === clase.id}
                          onClick={() => handleEliminarClase(clase)}
                          className="h-7 text-xs text-destructive hover:text-destructive gap-1"
                        >
                          {eliminandoId === clase.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          <span>Eliminar</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Controles de Paginación */}
              <div className="p-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs bg-muted/10">
                <div className="text-muted-foreground text-center sm:text-left">
                  Página <span className="font-bold text-foreground">{paginaValida}</span> de{' '}
                  <span className="font-bold text-foreground">{totalPaginas}</span> (Total: {totalClasesFiltradas}{' '}
                  {verticalConfig.sesionPlural.toLowerCase()})
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                    disabled={paginaValida <= 1}
                    className="h-8 text-xs gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                    disabled={paginaValida >= totalPaginas}
                    className="h-8 text-xs gap-1"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
