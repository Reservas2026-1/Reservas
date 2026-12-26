import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import {
  QrCode,
  CheckCircle2,
  Clock,
  XCircle,
  Users,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Loader2,
  UserCheck,
  Search,
  X,
  Camera,
  CameraOff,
  Keyboard,
  Lock,
  AlertTriangle,
  Banknote,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/use-toast'
import { useBranding, getConfiguracionVertical } from '@/context/BrandingContext'
import { getVerticalConfig } from '@/config/verticalsConfig'
import {
  attendanceService,
  type ClaseAsistencia,
  type AlumnoAsistencia,
} from '@/services/attendanceService'
import type { Tables } from '@/types'

function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatFechaLarga(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const local = new Date(y, (m || 1) - 1, d || 1)
  const formatted = local.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

function extraerCodigoQr(rawText: string): string {
  const clean = rawText.trim()
  if (!clean) return ''

  if (/^https?:\/\//i.test(clean) || clean.includes('://')) {
    try {
      const parsed = new URL(clean)
      const paramKeys = ['code', 'codigo', 'qr', 'token', 'pass', 'id']
      for (const key of paramKeys) {
        const val = parsed.searchParams.get(key)
        if (val && val.trim()) {
          return val.trim()
        }
      }
      const segments = parsed.pathname.split('/').filter(Boolean)
      if (segments.length > 0) {
        return decodeURIComponent(segments[segments.length - 1]).trim()
      }
    } catch {
      return clean
    }
  }

  return clean
}

export interface AsistenciasViewProps {
  currentUser?: Tables<'perfiles'> | null
}

export const AsistenciasView: React.FC<AsistenciasViewProps> = ({ currentUser }) => {
  const { empresaId, studioName, estudioActivo, currentPalette } = useBranding()
  const verticalConfig = getConfiguracionVertical(estudioActivo?.tipo_negocio)
  const vertical = getVerticalConfig(estudioActivo?.tipo_negocio)

  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(() => toIsoDate(new Date()))
  const [clases, setClases] = useState<ClaseAsistencia[]>([])
  const [claseActivaId, setClaseActivaId] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null)
  const [marcandoNoShowId, setMarcandoNoShowId] = useState<string | null>(null)
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'asistidos' | 'pendientes' | 'faltaron'>('todos')
  const [pendingPast, setPendingPast] = useState<{
    totalSinCerrar: number
    fechasSinCerrar: string[]
  }>({ totalSinCerrar: 0, fechasSinCerrar: [] })

  // Modal de cobro en local (reservas sueltas con pago pendiente)
  const [cobroModalAlumno, setCobroModalAlumno] = useState<AlumnoAsistencia | null>(null)
  const [cobroMetodo, setCobroMetodo] = useState<'efectivo' | 'transferencia' | 'tarjeta'>('efectivo')
  const [cobroMonto, setCobroMonto] = useState<string>('0')

  // Modal de validación QR
  const [qrModalOpen, setQrModalOpen] = useState<boolean>(false)
  const [qrModo, setQrModo] = useState<'camara' | 'manual'>('camara')
  const [qrInput, setQrInput] = useState<string>('')
  const [validandoQr, setValidandoQr] = useState<boolean>(false)
  const [camaraError, setCamaraError] = useState<string | null>(null)
  const qrScannerRef = useRef<Html5Qrcode | null>(null)
  const procesandoScanRef = useRef<boolean>(false)

  const cargarDatos = useCallback(async () => {
    if (!empresaId) return
    setLoading(true)
    try {
      const instructorFilter = currentUser?.rol === 'instructor' ? currentUser.id : null
      const [data, pendingRes] = await Promise.all([
        instructorFilter
          ? attendanceService.getAttendanceByDate(empresaId, fechaSeleccionada, instructorFilter)
          : attendanceService.getAttendanceByDate(empresaId, fechaSeleccionada),
        attendanceService.getPendingPastDates(empresaId, toIsoDate(new Date()), instructorFilter),
      ])
      setClases(data)
      setClaseActivaId((prev) =>
        data.some((c) => c.id === prev) ? prev : data[0]?.id || ''
      )
      setPendingPast({
        totalSinCerrar: pendingRes?.totalSinCerrar || 0,
        fechasSinCerrar: pendingRes?.fechasSinCerrar || [],
      })
    } catch (err) {
      console.error('Error cargando asistencias:', err)
    } finally {
      setLoading(false)
    }
  }, [empresaId, fechaSeleccionada, currentUser?.id, currentUser?.rol])

  useEffect(() => {
    void cargarDatos()
  }, [cargarDatos])

  const cambiarDia = (delta: number) => {
    const [y, m, d] = fechaSeleccionada.split('-').map(Number)
    const next = new Date(y, (m || 1) - 1, (d || 1) + delta)
    setFechaSeleccionada(toIsoDate(next))
  }

  const claseSeleccionada = useMemo(
    () => clases.find((c) => c.id === claseActivaId) || clases[0] || null,
    [clases, claseActivaId]
  )

  const resumenDia = useMemo(() => {
    const esPasada = fechaSeleccionada < toIsoDate(new Date())
    let totalInscritos = 0
    let asistidos = 0
    let faltaron = 0
    let pendientes = 0
    for (const c of clases) {
      totalInscritos += c.alumnos.length
      for (const a of c.alumnos) {
        if (a.asistenciaConfirmada) {
          asistidos += 1
        } else if (a.noAsistio || esPasada) {
          faltaron += 1
        } else {
          pendientes += 1
        }
      }
    }
    return {
      totalInscritos,
      asistidos,
      pendientes,
      faltaron,
    }
  }, [clases, fechaSeleccionada])

  const alumnosFiltrados = useMemo(() => {
    if (!claseSeleccionada) return []
    const esPasada = fechaSeleccionada < toIsoDate(new Date())
    if (filtroEstado === 'asistidos') {
      return claseSeleccionada.alumnos.filter((a) => a.asistenciaConfirmada)
    }
    if (filtroEstado === 'faltaron') {
      return claseSeleccionada.alumnos.filter(
        (a) => a.noAsistio || (esPasada && !a.asistenciaConfirmada)
      )
    }
    if (filtroEstado === 'pendientes') {
      return claseSeleccionada.alumnos.filter(
        (a) => !esPasada && !a.asistenciaConfirmada && !a.noAsistio
      )
    }
    return claseSeleccionada.alumnos
  }, [claseSeleccionada, filtroEstado, fechaSeleccionada])

  const handleConfirmarManual = async (alumno: AlumnoAsistencia) => {
    if (alumno.pagoPendiente) {
      setCobroModalAlumno(alumno)
      setCobroMetodo('efectivo')
      setCobroMonto(String(Math.round(alumno.montoReserva || 0)))
      return
    }

    setConfirmandoId(alumno.reservaId)
    const res = await attendanceService.confirmAttendance(alumno.reservaId)
    setConfirmandoId(null)

    if (!res.success) {
      toast({
        variant: 'destructive',
        title: 'Error al confirmar',
        description: res.error || 'No se pudo registrar la asistencia.',
      })
      return
    }

    toast({
      title: 'Asistencia confirmada',
      description: `${alumno.clienteNombre} registrado como asistente.`,
    })
    void cargarDatos()
  }

  const handleConfirmarCobroEnLocal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cobroModalAlumno) return

    const montoNumerico = Number(cobroMonto)
    if (cobroMonto.trim() === '' || Number.isNaN(montoNumerico) || montoNumerico < 0) {
      toast({
        variant: 'destructive',
        title: 'Monto inválido',
        description: 'Ingresa el monto cobrado o 0 si es cortesía.',
      })
      return
    }

    setConfirmandoId(cobroModalAlumno.reservaId)
    const res = await attendanceService.confirmAttendance(cobroModalAlumno.reservaId, {
      empresaId,
      metodo: cobroMetodo,
      monto: montoNumerico,
      clienteNombre: cobroModalAlumno.clienteNombre,
      usuarioId: currentUser?.id || null,
    })
    setConfirmandoId(null)

    if (!res.success) {
      toast({
        variant: 'destructive',
        title: 'Error al confirmar cobro y asistencia',
        description: res.error || 'No se pudo registrar la asistencia y el cobro.',
      })
      return
    }

    toast({
      title: 'Asistencia y cobro confirmados',
      description: `${cobroModalAlumno.clienteNombre} registrado como asistente y cobro asentado en Caja.`,
    })
    setCobroModalAlumno(null)
    void cargarDatos()
  }

  const handleMarcarNoShow = async (alumno: AlumnoAsistencia) => {
    setMarcandoNoShowId(alumno.reservaId)
    const res = await attendanceService.markNoShow(alumno.reservaId)
    setMarcandoNoShowId(null)

    if (!res.success) {
      toast({
        variant: 'destructive',
        title: 'Error al registrar inasistencia',
        description: res.error || 'No se pudo marcar como no asistió.',
      })
      return
    }

    toast({
      title: 'Inasistencia registrada',
      description: `${alumno.clienteNombre} marcado como no asistió.`,
    })
    void cargarDatos()
  }

  const validarCodigoQr = useCallback(
    async (rawCode: string) => {
      const codigo = extraerCodigoQr(rawCode)
      if (!empresaId || !codigo) return
      setValidandoQr(true)
      const res = await attendanceService.confirmAttendanceByQr(empresaId, codigo)
      setValidandoQr(false)

      if (!res.success) {
        toast({
          variant: 'destructive',
          title: 'Código inválido',
          description: res.error || 'No se pudo validar el pase QR.',
        })
        return
      }

      toast({
        title: 'Check-in QR exitoso',
        description: `Asistencia validada para ${res.clienteNombre || `el ${verticalConfig.clienteSingular.toLowerCase()}`}.`,
      })
      setQrInput('')
      setQrModalOpen(false)
      void cargarDatos()
    },
    [empresaId, cargarDatos, verticalConfig.clienteSingular]
  )

  const detenerScanner = useCallback(async () => {
    const scanner = qrScannerRef.current
    if (!scanner) return
    qrScannerRef.current = null
    try {
      if (scanner.isScanning) {
        await scanner.stop()
      }
    } catch {
      // Ignorar si ya estaba detenido
    }
    try {
      scanner.clear()
    } catch {
      // Ignorar errores de limpieza del DOM
    }
  }, [])

  useEffect(() => {
    if (!qrModalOpen || qrModo !== 'camara') {
      void detenerScanner()
      return
    }

    let cancelled = false
    setCamaraError(null)
    procesandoScanRef.current = false

    const iniciarScanner = async () => {
      try {
        const scanner = new Html5Qrcode('asistencias-qr-reader')
        qrScannerRef.current = scanner

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 15,
            qrbox: { width: 240, height: 240 },
          },
          (decodedText) => {
            if (cancelled || procesandoScanRef.current) return
            const codigoLimpio = extraerCodigoQr(decodedText)
            if (!codigoLimpio) return
            procesandoScanRef.current = true
            void detenerScanner().then(() => validarCodigoQr(codigoLimpio))
          },
          () => {
            // Silenciar errores frame a frame cuando no hay QR en foco
          }
        )
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'No se pudo acceder a la cámara. Usa el ingreso manual.'
          setCamaraError(msg)
        }
      }
    }

    const timer = window.setTimeout(() => {
      if (!cancelled) {
        void iniciarScanner()
      }
    }, 100)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      void detenerScanner()
    }
  }, [qrModalOpen, qrModo, detenerScanner, validarCodigoQr])

  const handleValidarQr = async (e: React.FormEvent) => {
    e.preventDefault()
    await validarCodigoQr(qrInput)
  }

  const esFechaPasada = fechaSeleccionada < toIsoDate(new Date())

  return (
    <div className="space-y-6 w-full animate-in fade-in duration-200">
      {/* Encabezado y controles de fecha */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              Control de Asistencias
            </h1>
            <Badge variant="secondary" className="text-xs font-semibold bg-primary/10 text-primary">
              {studioName}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>{formatFechaLarga(fechaSeleccionada)}</span>
            <span>•</span>
            <span>Lista de llamado, validación QR y auditoría de inasistencias.</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-muted/70 p-1 rounded-xl border border-border/70">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => cambiarDia(-1)}
              title="Día anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-3 text-xs font-bold"
              onClick={() => setFechaSeleccionada(toIsoDate(new Date()))}
            >
              Hoy
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => cambiarDia(1)}
              title="Día siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <Input
            type="date"
            value={fechaSeleccionada}
            onChange={(e) => e.target.value && setFechaSeleccionada(e.target.value)}
            className="h-9 w-40 text-xs font-semibold rounded-xl"
          />

          <Button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className={`h-9 px-3.5 text-xs font-bold gap-1.5 rounded-xl text-white ${currentPalette.bgClass}`}
          >
            <QrCode className="w-4 h-4" />
            <span>Validar QR</span>
          </Button>
        </div>
      </div>

      {/* Banner de sesiones sin cerrar en días anteriores */}
      {pendingPast.totalSinCerrar > 0 && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {vertical.sesionPlural} sin cerrar (días anteriores): {pendingPast.totalSinCerrar}
            </span>
          </div>
          {pendingPast.fechasSinCerrar[0] && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setFechaSeleccionada(pendingPast.fechasSinCerrar[0])}
              className="h-8 text-xs font-bold border-amber-500/40 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 self-start sm:self-auto"
            >
              Ir a fecha pendiente
            </Button>
          )}
        </div>
      )}

      {/* Tarjetas Resumen del Día */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase text-muted-foreground">
              Total Inscritos
            </CardTitle>
            <Users className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black">{resumenDia.totalInscritos}</div>
            <p className="text-[11px] text-muted-foreground">Cupos reservados del día</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase text-muted-foreground">
              Asistidos
            </CardTitle>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {resumenDia.asistidos}
            </div>
            <p className="text-[11px] text-muted-foreground">Confirmados por QR o lista</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase text-muted-foreground">
              Pendientes
            </CardTitle>
            <Clock className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {resumenDia.pendientes}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Por ingresar a {vertical.sesionSingular.toLowerCase()}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-bold uppercase text-muted-foreground">
              Faltaron (No-Show)
            </CardTitle>
            <XCircle className="w-4 h-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
              {resumenDia.faltaron}
            </div>
            <p className="text-[11px] text-muted-foreground">Inasistencias sin cancelar</p>
          </CardContent>
        </Card>
      </div>

      {/* Selector de Clases del Día + Planilla de Llamado */}
      {loading ? (
        <div className="h-60 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : clases.length === 0 ? (
        <Card className="p-10 text-center border-dashed">
          <p className="text-sm font-bold text-foreground">
            No hay {vertical.sesionPlural.toLowerCase()} programadas para esta fecha
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Selecciona otro día en el calendario superior para revisar su lista de asistencia.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Lista de sesiones del día (4 cols) */}
          <div className="lg:col-span-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
              {vertical.sesionPlural} del día ({clases.length})
            </p>
            {clases.map((c) => {
              const asistieronClase = c.alumnos.filter((a) => a.asistenciaConfirmada).length
              const isSelected = c.id === claseSeleccionada?.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setClaseActivaId(c.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${isSelected
                    ? 'border-primary bg-primary/5 shadow-xs'
                    : 'border-border/80 bg-card hover:bg-muted/50'
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-primary">
                      {c.horaInicio?.slice(0, 5)} - {c.horaFin?.slice(0, 5)}
                    </span>
                    <Badge variant="secondary" className="text-[10px] font-bold">
                      {asistieronClase} / {c.alumnos.length} asistieron
                    </Badge>
                  </div>
                  <p className="font-extrabold text-sm text-foreground mt-1 truncate">
                    {c.titulo}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {vertical.profesionalSingularLabel}: {c.instructorNombre}
                  </p>
                </button>
              )
            })}
          </div>

          {/* Tabla de Llamado a Lista (8 cols) */}
          <Card className="lg:col-span-8 border-border/80 shadow-xs">
            <CardHeader className="p-5 pb-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-extrabold">
                  {claseSeleccionada?.titulo} ({claseSeleccionada?.horaInicio?.slice(0, 5)})
                </CardTitle>
                <CardDescription className="text-xs">
                  {claseSeleccionada?.alumnos.length || 0} {vertical.clientesPlural.toLowerCase()} inscritos en esta {vertical.sesionSingular.toLowerCase()}
                </CardDescription>
              </div>

              <div className="flex items-center bg-muted p-1 rounded-lg gap-1 self-start flex-wrap">
                {(
                  [
                    { id: 'todos', label: 'Todos' },
                    { id: 'asistidos', label: 'Asistidos' },
                    { id: 'pendientes', label: 'Pendientes' },
                    { id: 'faltaron', label: 'Faltaron' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltroEstado(tab.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${filtroEstado === tab.id
                      ? `${currentPalette.bgClass} text-white`
                      : 'text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {alumnosFiltrados.length === 0 ? (
                <div className="p-10 text-center text-xs text-muted-foreground">
                  No hay registros en esta categoría para la {vertical.sesionSingular.toLowerCase()} seleccionada.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-muted/40 text-muted-foreground uppercase text-[10px]">
                        <th className="py-3 px-4 text-left font-bold">
                          {vertical.recursoSingular}
                        </th>
                        <th className="py-3 px-4 text-left font-bold">
                          {vertical.clienteSingularLabel}
                        </th>
                        <th className="py-3 px-4 text-left font-bold hidden sm:table-cell">
                          Contacto
                        </th>
                        <th className="py-3 px-4 text-center font-bold">Estado</th>
                        <th className="py-3 px-4 text-right font-bold">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {alumnosFiltrados.map((alumno) => (
                        <tr key={alumno.reservaId} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold">
                            #{alumno.bicicletaNumero || '-'}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-foreground">{alumno.clienteNombre}</p>
                            {alumno.clienteDocumento && (
                              <p className="text-[10px] text-muted-foreground font-mono">
                                CC: {alumno.clienteDocumento}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 hidden sm:table-cell text-muted-foreground">
                            {alumno.clienteTelefono || alumno.clienteEmail || '—'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {alumno.asistenciaConfirmada ? (
                                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0 text-[10px] font-bold">
                                  Asistió
                                </Badge>
                              ) : alumno.noAsistio || esFechaPasada ? (
                                <Badge variant="destructive" className="text-[10px] font-bold">
                                  Faltó
                                </Badge>
                              ) : (
                                <Badge
                                  variant="secondary"
                                  className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0 text-[10px] font-bold"
                                >
                                  Pendiente
                                </Badge>
                              )}
                              {alumno.pagoPendiente && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                                >
                                  Pago pendiente
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {esFechaPasada && (alumno.asistenciaConfirmada || alumno.noAsistio) ? (
                              <Badge
                                variant="secondary"
                                className="text-[10px] font-bold inline-flex items-center gap-1 bg-muted text-muted-foreground border"
                              >
                                <Lock className="w-3 h-3" />
                                Cerrado
                              </Badge>
                            ) : alumno.asistenciaConfirmada ? (
                              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5" /> Validado
                              </span>
                            ) : (
                              <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:justify-end">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={
                                    confirmandoId === alumno.reservaId ||
                                    marcandoNoShowId === alumno.reservaId
                                  }
                                  onClick={() => void handleConfirmarManual(alumno)}
                                  className="h-7 px-2.5 text-[11px] font-bold gap-1 cursor-pointer w-full md:w-auto justify-center whitespace-nowrap"
                                >
                                  {confirmandoId === alumno.reservaId ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  )}
                                  <span>Confirmar</span>
                                </Button>
                                {!alumno.noAsistio ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      confirmandoId === alumno.reservaId ||
                                      marcandoNoShowId === alumno.reservaId
                                    }
                                    onClick={() => void handleMarcarNoShow(alumno)}
                                    className="h-7 px-2 text-[11px] font-semibold gap-1 cursor-pointer w-full md:w-auto justify-center whitespace-nowrap text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/50 dark:hover:bg-rose-950/40"
                                  >
                                    {marcandoNoShowId === alumno.reservaId ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <XCircle className="w-3 h-3" />
                                    )}
                                    <span>No asistió</span>
                                  </Button>
                                ) : (
                                  <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    No asistió
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal de Cobro en Local al Confirmar Asistencia */}
      {cobroModalAlumno && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setCobroModalAlumno(null)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1"
              aria-label="Cerrar modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Banknote className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base">Confirmar asistencia y cobro en local</h3>
                <p className="text-xs text-muted-foreground">
                  {cobroModalAlumno.clienteNombre} • Registra el ingreso en Caja
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmarCobroEnLocal} className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground block">
                  Método de pago final
                </label>
                <select
                  value={cobroMetodo}
                  onChange={(e) =>
                    setCobroMetodo(e.target.value as 'efectivo' | 'transferencia' | 'tarjeta')
                  }
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="tarjeta">Datáfono</option>
                  <option value="transferencia">Transferencia Nequi/Bancolombia</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground block">
                  Monto exacto cobrado ($)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  required
                  value={cobroMonto ? Number(cobroMonto).toLocaleString('es-CO') : ''}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, '')
                    setCobroMonto(raw)
                  }}
                  placeholder="Ej: 25.000"
                  className="h-9 text-xs font-mono font-bold"
                />
                {(cobroMonto.trim() === '' || Number(cobroMonto) <= 0) && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                    Ingresa el monto cobrado o 0 si es cortesía.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCobroModalAlumno(null)}
                  className="text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={confirmandoId === cobroModalAlumno.reservaId}
                  className={`text-xs font-bold text-white ${currentPalette.bgClass}`}
                >
                  {confirmandoId === cobroModalAlumno.reservaId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  )}
                  Confirmar y Registrar Cobro
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Validación QR */}
      {qrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1"
              aria-label="Cerrar modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base">Check-in con Pase QR</h3>
                <p className="text-xs text-muted-foreground">
                  Escanea o escribe el código QR de la reserva del {vertical.clienteSingularLabel.toLowerCase()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-muted p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setQrModo('camara')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
                  qrModo === 'camara'
                    ? `${currentPalette.bgClass} text-white shadow-xs`
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Cámara Viva</span>
              </button>
              <button
                type="button"
                onClick={() => setQrModo('manual')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
                  qrModo === 'manual'
                    ? `${currentPalette.bgClass} text-white shadow-xs`
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span>Manual / Pistola</span>
              </button>
            </div>

            {qrModo === 'camara' ? (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden bg-black/95 border border-border min-h-[260px] flex items-center justify-center relative">
                  <div id="asistencias-qr-reader" className="w-full" />
                  {camaraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-background/95 space-y-2">
                      <CameraOff className="w-8 h-8 text-rose-500" />
                      <p className="text-xs font-semibold text-rose-500">{camaraError}</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setQrModo('manual')}
                        className="text-xs"
                      >
                        Cambiar a Ingreso Manual
                      </Button>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-center text-muted-foreground">
                  Apunta el pase QR del {vertical.clienteSingularLabel.toLowerCase()} dentro del recuadro para validar automáticamente.
                </p>
              </div>
            ) : (
              <form onSubmit={handleValidarQr} className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                  <Input
                    autoFocus
                    placeholder="Ej. RESERLY-5CA5684D o URL del pase"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    className="pl-9 text-xs font-mono"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setQrModalOpen(false)}
                    className="text-xs"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={validandoQr || !qrInput.trim()}
                    className={`text-xs font-bold text-white ${currentPalette.bgClass}`}
                  >
                    {validandoQr ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                    Validar Asistencia
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default AsistenciasView