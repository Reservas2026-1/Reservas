import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  LayoutGrid,
  PlusCircle,
  Layers,
  Search,
  Wrench,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Trash2,
  Pencil,
  RefreshCw,
  Power,
  Loader2,
  Table as TableIcon,
  Upload,
  Image as ImageIcon,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { toast } from '@/components/ui/use-toast'
import { useBranding, getConfiguracionVertical } from '@/context/BrandingContext'
import { getVerticalConfig, getVerticalIcon } from '@/config/verticalsConfig'
import {
  getRecursoFoto,
  setRecursoFoto,
  optimizeImageFileToDataUrl,
} from '@/lib/recursoFotoStorage'
import {
  bicicletasService,
  type MetricasBicicletas,
  type CrearBicicletaParams,
  type CrearBicicletasEnLoteParams,
} from '@/services/bicicletasService'
import { adminService, type ClienteConTiqueteraResumen } from '@/services/adminService'
import type { Tables } from '@/types/database'

type FiltroEstado = 'todas' | 'activas' | 'mantenimiento' | 'inactivas'

export const BicicletasAdminView: React.FC = () => {
  const { currentPalette, empresaId, estudioActivo } = useBranding()
  const verticalConfig = getConfiguracionVertical(estudioActivo?.tipo_negocio)
  const vertical = getVerticalConfig(estudioActivo?.tipo_negocio)
  const VerticalIcon = getVerticalIcon(vertical.iconName)

  // Datos principales
  const [bicicletas, setBicicletas] = useState<Tables<'bicicletas'>[]>([])
  const [metricas, setMetricas] = useState<MetricasBicicletas | null>(null)
  const [profesionales, setProfesionales] = useState<ClienteConTiqueteraResumen[]>([])
  const [loadingProfesionales, setLoadingProfesionales] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Filtros y vista
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todas')
  const [busqueda, setBusqueda] = useState<string>('')
  const [vistaModo, setVistaModo] = useState<'grid' | 'table'>('grid')

  // Modales
  const [modalSingleOpen, setModalSingleOpen] = useState<boolean>(false)
  const [editingBici, setEditingBici] = useState<Tables<'bicicletas'> | null>(null)
  const [savingSingle, setSavingSingle] = useState<boolean>(false)

  const [modalBatchOpen, setModalBatchOpen] = useState<boolean>(false)
  const [savingBatch, setSavingBatch] = useState<boolean>(false)

  const [biciParaEliminar, setBiciParaEliminar] = useState<Tables<'bicicletas'> | null>(null)
  const [deletingLoading, setDeletingLoading] = useState<boolean>(false)

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)

  // Formularios
  const [formSingle, setFormSingle] = useState({
    numero: '1',
    codigo: 'REC-01',
    modelo: vertical.placeholderModelo,
    fotoUrl: '',
    fila: '1',
    columna: '1',
    estado: 'disponible' as 'disponible' | 'mantenimiento',
    activo: true,
  })
  const [fotoVersion, setFotoVersion] = useState(0)

  const [formBatch, setFormBatch] = useState({
    cantidad: '5',
    modelo: vertical.placeholderModelo,
    filaInicio: '1',
  })
  const [batchProfesionales, setBatchProfesionales] = useState<string[]>(() =>
    Array.from({ length: 5 }, () => '')
  )
  const [batchError, setBatchError] = useState<string | null>(null)

  // Carga inicial y refresco de datos
  const cargarDatos = useCallback(async () => {
    setErrorMsg(null)
    try {
      const [biciRes, metricasRes] = await Promise.all([
        bicicletasService.obtenerBicicletas(empresaId, { soloActivas: false }),
        bicicletasService.obtenerMetricasBicicletas(empresaId),
      ])

      if (biciRes.error) {
        setErrorMsg(biciRes.error)
        toast({
          variant: 'destructive',
          title: `Error cargando ${verticalConfig.recursoPlural.toLowerCase()}`,
          description: biciRes.error,
        })
      } else {
        setBicicletas(biciRes.data || [])
      }

      if (metricasRes.data) {
        setMetricas(metricasRes.data)
      } else if (biciRes.data) {
        // Fallback de cálculo local
        const lista = biciRes.data
        setMetricas({
          total: lista.length,
          activas: lista.filter((b) => b.activo && b.estado !== 'mantenimiento' && b.estado !== 'baja').length,
          mantenimiento: lista.filter((b) => b.estado === 'mantenimiento').length,
          inactivas: lista.filter((b) => !b.activo || b.estado === 'baja').length,
        })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inesperado al cargar datos'
      setErrorMsg(msg)
      toast({ variant: 'destructive', title: 'Error', description: msg })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [empresaId, verticalConfig.recursoPlural])

  useEffect(() => {
    setLoading(true)
    cargarDatos()
  }, [cargarDatos])

  useEffect(() => {
    if (!vertical.soportaVistaProfesional || !empresaId) {
      setProfesionales([])
      return
    }
    let cancelled = false
    const cargarProfesionales = async () => {
      setLoadingProfesionales(true)
      try {
        const res = await adminService.getClientesConTiqueteras(empresaId, undefined, 'instructor')
        if (!cancelled) {
          setProfesionales(res.data || [])
        }
      } catch {
        if (!cancelled) setProfesionales([])
      } finally {
        if (!cancelled) setLoadingProfesionales(false)
      }
    }
    void cargarProfesionales()
    return () => {
      cancelled = true
    }
  }, [empresaId, vertical.soportaVistaProfesional])

  const handleRefresh = () => {
    setRefreshing(true)
    cargarDatos()
  }

  // Filtrado de bicicletas
  const bicicletasFiltradas = useMemo(() => {
    return bicicletas.filter((b) => {
      // Filtro por estado
      if (filtroEstado === 'activas' && (!b.activo || b.estado === 'mantenimiento' || b.estado === 'baja')) {
        return false
      }
      if (filtroEstado === 'mantenimiento' && b.estado !== 'mantenimiento') {
        return false
      }
      if (filtroEstado === 'inactivas' && (b.activo && b.estado !== 'baja')) {
        return false
      }

      // Filtro de búsqueda
      if (busqueda.trim()) {
        const query = busqueda.toLowerCase().trim()
        const matchNum = String(b.numero).includes(query)
        const matchCodigo = b.codigo.toLowerCase().includes(query)
        const matchModelo = b.modelo.toLowerCase().includes(query)
        if (!matchNum && !matchCodigo && !matchModelo) {
          return false
        }
      }

      return true
    })
  }, [bicicletas, filtroEstado, busqueda])

  // Abrir modal de creación individual
  const abrirCrearSingle = () => {
    // Sugerir el siguiente número consecutivo
    const maxNum = bicicletas.reduce((acc, b) => Math.max(acc, b.numero), 0)
    const nextNum = maxNum + 1
    const fila = Math.ceil(nextNum / 5)
    const columna = ((nextNum - 1) % 5) + 1

    const prefijoCodigo = vertical.recursoSingular
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .slice(0, 5)
      .toUpperCase() || 'REC'

    setEditingBici(null)
    setFormSingle({
      numero: String(nextNum),
      codigo: `${prefijoCodigo}-${String(nextNum).padStart(2, '0')}`,
      modelo: vertical.key === 'belleza_spa' ? '' : vertical.placeholderModelo,
      fotoUrl: '',
      fila: String(fila),
      columna: String(columna),
      estado: 'disponible',
      activo: true,
    })
    setModalSingleOpen(true)
  }

  // Abrir modal de edición individual
  const abrirEditarSingle = (bici: Tables<'bicicletas'>) => {
    setEditingBici(bici)
    setFormSingle({
      numero: String(bici.numero),
      codigo: bici.codigo || `REC-${String(bici.numero).padStart(2, '0')}`,
      modelo:
        vertical.key === 'belleza_spa' && bici.modelo === vertical.placeholderModelo
          ? ''
          : bici.modelo,
      fotoUrl: getRecursoFoto(empresaId, bici.id, bici.codigo) || '',
      fila: String(bici.fila || 1),
      columna: String(bici.columna || 1),
      estado: bici.estado === 'mantenimiento' ? 'mantenimiento' : 'disponible',
      activo: bici.activo,
    })
    setModalSingleOpen(true)
  }

  // Guardar creación / edición individual
  const handleGuardarSingle = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = parseInt(formSingle.numero, 10)
    const fila = parseInt(formSingle.fila, 10)
    const col = parseInt(formSingle.columna, 10)

    if (isNaN(num) || num <= 0) {
      toast({
        variant: 'destructive',
        title: 'Número inválido',
        description: 'El número debe ser un entero positivo.',
      })
      return
    }

    setSavingSingle(true)
    try {
      if (editingBici) {
        const codigoFinal = formSingle.codigo.trim() || editingBici.codigo
        const res = await bicicletasService.actualizarBicicleta(editingBici.id, empresaId, {
          numero: num,
          codigo: codigoFinal,
          modelo: formSingle.modelo.trim(),
          fila: isNaN(fila) ? 1 : fila,
          columna: isNaN(col) ? 1 : col,
          estado: formSingle.estado,
          activo: formSingle.activo,
        })

        if (res.error || !res.data) {
          toast({
            variant: 'destructive',
            title: 'Error al actualizar',
            description: res.error || 'No se pudo guardar la modificación',
          })
          return
        }

        setRecursoFoto(empresaId, res.data.id, formSingle.fotoUrl, res.data.codigo)
        setFotoVersion((v) => v + 1)

        toast({
          variant: 'success',
          title: `${vertical.recursoSingular} actualizada`,
          description: `${vertical.recursoSingular} #${res.data.numero} modificada correctamente.`,
        })
      } else {
        const params: CrearBicicletaParams = {
          empresaId,
          numero: num,
          modelo: formSingle.modelo.trim(),
          fila: isNaN(fila) ? 1 : fila,
          columna: isNaN(col) ? 1 : col,
          estado: formSingle.estado,
          activo: formSingle.activo,
        }

        const res = await bicicletasService.crearBicicleta(params)

        if (res.error || !res.data) {
          toast({
            variant: 'destructive',
            title: 'Error al crear',
            description: res.error || 'No se pudo registrar la unidad',
          })
          return
        }

        let created = res.data
        const codigoCustom = formSingle.codigo.trim()
        if (codigoCustom && codigoCustom !== created.codigo) {
          const updCode = await bicicletasService.actualizarBicicleta(created.id, empresaId, {
            codigo: codigoCustom,
          })
          if (updCode.data) {
            created = updCode.data
          }
        }

        setRecursoFoto(empresaId, created.id, formSingle.fotoUrl, created.codigo)
        setFotoVersion((v) => v + 1)

        toast({
          variant: 'success',
          title: `${vertical.recursoSingular} agregada`,
          description: `${vertical.recursoSingular} #${created.numero} registrada con código ${created.codigo}.`,
        })
      }

      setModalSingleOpen(false)
      cargarDatos()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Error inesperado',
        description: err instanceof Error ? err.message : 'Error al guardar',
      })
    } finally {
      setSavingSingle(false)
    }
  }

  // Abrir modal de creación en lote
  const abrirCrearLote = () => {
    const cantidadInicial = 5
    setFormBatch({
      cantidad: String(cantidadInicial),
      modelo: vertical.soportaVistaProfesional ? '' : vertical.placeholderModelo,
      filaInicio: '1',
    })
    setBatchProfesionales(Array.from({ length: cantidadInicial }, () => ''))
    setBatchError(null)
    setModalBatchOpen(true)
  }

  // Guardar creación en lote
  const handleGuardarBatch = async (e: React.FormEvent) => {
    e.preventDefault()
    setBatchError(null)
    const cant = parseInt(formBatch.cantidad, 10)
    const filaIni = parseInt(formBatch.filaInicio, 10)

    if (isNaN(cant) || cant <= 0) {
      toast({
        variant: 'destructive',
        title: 'Cantidad inválida',
        description: 'La cantidad debe ser mayor a 0.',
      })
      return
    }

    if (vertical.soportaVistaProfesional) {
      for (let i = 0; i < cant; i++) {
        if (!(batchProfesionales[i] || '').trim()) {
          const msg = `Falta asignar un profesional en ${vertical.recursoSingular} #${i + 1}.`
          setBatchError(msg)
          toast({
            variant: 'destructive',
            title: 'Asignación incompleta',
            description: msg,
          })
          return
        }
      }
    }

    setSavingBatch(true)
    try {
      const params: CrearBicicletasEnLoteParams = {
        empresaId,
        cantidad: cant,
        ...(vertical.soportaVistaProfesional
          ? { modelos: batchProfesionales.slice(0, cant).map((m) => m.trim()) }
          : { modelo: formBatch.modelo.trim() }),
        filaInicio: isNaN(filaIni) ? undefined : filaIni,
      }

      const res = await bicicletasService.crearBicicletasEnLote(params)

      if (res.error) {
        toast({
          variant: 'destructive',
          title: 'Error al crear lote',
          description: res.error,
        })
        return
      }

      toast({
        variant: 'success',
        title: 'Lote registrado con éxito',
        description: `Se agregaron ${res.creadas} ${verticalConfig.recursoPlural.toLowerCase()} a la flota.`,
      })

      setModalBatchOpen(false)
      cargarDatos()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Error inesperado',
        description: err instanceof Error ? err.message : 'Error al crear lote',
      })
    } finally {
      setSavingBatch(false)
    }
  }

  // Alternar rápidamente entre Disponible y Mantenimiento
  const handleToggleEstado = async (bici: Tables<'bicicletas'>) => {
    const nuevoEstado = bici.estado === 'mantenimiento' ? 'disponible' : 'mantenimiento'
    setActionLoadingId(bici.id)

    try {
      const res = await bicicletasService.actualizarBicicleta(bici.id, empresaId, {
        estado: nuevoEstado,
      })

      if (res.error) {
        toast({
          variant: 'destructive',
          title: 'Error al cambiar estado',
          description: res.error,
        })
        return
      }

      toast({
        variant: 'success',
        title: 'Estado actualizado',
        description: `${verticalConfig.recursoSingular} #${bici.numero} marcada como ${
          nuevoEstado === 'mantenimiento' ? 'en mantenimiento' : 'disponible'
        }.`,
      })

      cargarDatos()
    } finally {
      setActionLoadingId(null)
    }
  }

  // Alternar rápidamente entre Activa e Inactiva
  const handleToggleActivo = async (bici: Tables<'bicicletas'>) => {
    const nuevoActivo = !bici.activo
    setActionLoadingId(bici.id)

    try {
      const res = await bicicletasService.actualizarBicicleta(bici.id, empresaId, {
        activo: nuevoActivo,
      })

      if (res.error) {
        toast({
          variant: 'destructive',
          title: 'Error al cambiar visibilidad',
          description: res.error,
        })
        return
      }

      toast({
        variant: 'success',
        title: nuevoActivo ? 'Unidad Activada' : 'Unidad Desactivada',
        description: `${verticalConfig.recursoSingular} #${bici.numero} ha sido ${
          nuevoActivo ? 'activada para reservas' : 'desactivada del sistema'
        }.`,
      })

      cargarDatos()
    } finally {
      setActionLoadingId(null)
    }
  }

  // Confirmar eliminación física o baja lógica segura
  const handleConfirmEliminar = async () => {
    if (!biciParaEliminar) return
    setDeletingLoading(true)

    try {
      const res = await bicicletasService.eliminarBicicleta(biciParaEliminar.id, empresaId)

      if (!res.success) {
        toast({
          variant: 'destructive',
          title: 'No se pudo eliminar',
          description: res.error || 'Error al eliminar la unidad',
        })
        return
      }

      if (res.mensaje && res.mensaje.includes('desactivada')) {
        toast({
          title: 'Unidad archivada con historial',
          description: res.mensaje,
        })
      } else {
        toast({
          variant: 'success',
          title: 'Eliminación completada',
          description: res.mensaje || `${verticalConfig.recursoSingular} eliminada del inventario.`,
        })
      }

      setBiciParaEliminar(null)
      cargarDatos()
    } finally {
      setDeletingLoading(false)
    }
  }

  // Helper para determinar zona según número de fila
  const getZonaLabel = (fila?: number | null) => {
    if (!fila || fila <= 1) return 'Frente'
    if (fila === 2) return 'Central'
    return 'Posterior'
  }

  return (
    <div className="space-y-6 pb-12">
      {/* 1. KPIs Reales de Bicicletas / Recursos */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Total */}
        <Card className="border-border/80 shadow-xs">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Total Registradas
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground mt-1">
                {metricas ? metricas.total : '—'}
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Capacidad total de {verticalConfig.espacio.toLowerCase()}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <VerticalIcon className={`w-5 h-5 ${currentPalette.textClass}`} />
            </div>
          </CardContent>
        </Card>

        {/* Activas */}
        <Card className="border-border/80 shadow-xs">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Activas
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-600 dark:text-emerald-400 mt-1">
                {metricas ? metricas.activas : '—'}
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Disponibles para reserva
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
          </CardContent>
        </Card>

        {/* En Mantenimiento */}
        <Card className="border-border/80 shadow-xs">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                En Mantenimiento
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-amber-600 dark:text-amber-400 mt-1">
                {metricas ? metricas.mantenimiento : '—'}
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Bloqueadas temporalmente
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
          </CardContent>
        </Card>

        {/* Inactivas */}
        <Card className="border-border/80 shadow-xs">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Inactivas
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-rose-600 dark:text-rose-400 mt-1">
                {metricas ? metricas.inactivas : '—'}
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Fuera de servicio o baja
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center shrink-0">
              <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. Barra de Control: Acciones, Filtros y Búsqueda */}
      <Card className="border-border/80 shadow-xs">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Buscador */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={`Buscar por número, código o ${vertical.profesionalLabel.toLowerCase()}...`}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Acciones principales */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
                className="h-9 text-xs font-semibold gap-1.5"
                title="Actualizar datos"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refrescar</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={abrirCrearLote}
                className="h-9 text-xs font-semibold gap-1.5 border-dashed"
              >
                <Layers className="w-4 h-4 text-primary" />
                <span>+ Agregar Lote</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={abrirCrearSingle}
                className={`h-9 text-xs font-bold gap-1.5 ${currentPalette.bgClass} text-white shadow-sm`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>+ Agregar {vertical.recursoSingular}</span>
              </Button>
            </div>
          </div>

          {/* Filtros de Pestañas y Selector de Modo de Vista */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {(
                [
                  { id: 'todas', label: 'Todas', count: metricas?.total },
                  { id: 'activas', label: 'Activas', count: metricas?.activas },
                  { id: 'mantenimiento', label: 'Mantenimiento', count: metricas?.mantenimiento },
                  { id: 'inactivas', label: 'Inactivas', count: metricas?.inactivas },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={filtroEstado === tab.id ? 'default' : 'ghost'}
                  onClick={() => setFiltroEstado(tab.id)}
                  className={`h-8 text-xs font-semibold rounded-lg px-3 ${
                    filtroEstado === tab.id ? `${currentPalette.bgClass} text-white` : ''
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <Badge
                      variant="secondary"
                      className={`ml-1.5 text-[10px] px-1.5 py-0 font-mono ${
                        filtroEstado === tab.id ? 'bg-white/20 text-white' : ''
                      }`}
                    >
                      {tab.count}
                    </Badge>
                  )}
                </Button>
              ))}
            </div>

            {/* Alternador Grid vs Table */}
            <div className="flex items-center gap-1 border rounded-lg p-0.5 bg-muted/40">
              <Button
                type="button"
                size="sm"
                variant={vistaModo === 'grid' ? 'secondary' : 'ghost'}
                onClick={() => setVistaModo('grid')}
                className="h-7 px-2 text-xs gap-1"
                title="Vista de cuadrícula de puestos"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tarjetas</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={vistaModo === 'table' ? 'secondary' : 'ghost'}
                onClick={() => setVistaModo('table')}
                className="h-7 px-2 text-xs gap-1"
                title="Vista de tabla"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tabla</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Contenido: Cuadrícula o Tabla */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-xs font-semibold">
            Cargando inventario de {verticalConfig.recursoPlural.toLowerCase()}...
          </span>
        </div>
      ) : errorMsg && bicicletas.length === 0 ? (
        <Card className="border-destructive/30 bg-destructive/5 text-destructive p-8 text-center">
          <AlertCircle className="w-8 h-8 mx-auto mb-2" />
          <h4 className="text-sm font-bold">No se pudieron cargar los datos</h4>
          <p className="text-xs mt-1 text-muted-foreground">{errorMsg}</p>
          <Button
            type="button"
            size="sm"
            onClick={cargarDatos}
            className="mt-4 text-xs font-semibold"
          >
            Reintentar
          </Button>
        </Card>
      ) : bicicletasFiltradas.length === 0 ? (
        <Card className="border-dashed p-12 text-center text-muted-foreground space-y-3">
          <div className="w-12 h-12 rounded-full bg-muted mx-auto flex items-center justify-center">
            <VerticalIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-foreground">
              No se encontraron {vertical.recursoPlural.toLowerCase()}
            </h4>
            <p className="text-xs">
              {busqueda
                ? `No hay coincidencias para "${busqueda}". Prueba con otro término.`
                : `No hay registros con el filtro "${filtroEstado}".`}
            </p>
          </div>
          <div className="flex justify-center gap-2 pt-2">
            {busqueda && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBusqueda('')}
                className="text-xs"
              >
                Limpiar búsqueda
              </Button>
            )}
              <Button
                type="button"
                size="sm"
                onClick={abrirCrearSingle}
                className={`text-xs font-bold ${currentPalette.bgClass} text-white`}
              >
                + Agregar {vertical.recursoSingular}
              </Button>
          </div>
        </Card>
      ) : vistaModo === 'grid' ? (
        /* VISTA CUADRÍCULA (Cards de sala) */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {bicicletasFiltradas.map((bici) => {
            const isLoadingThis = actionLoadingId === bici.id
            const enMantenimiento = bici.estado === 'mantenimiento'
            const inactiva = !bici.activo || bici.estado === 'baja'

            return (
              <Card
                key={bici.id}
                className={`relative transition-all border shadow-xs hover:shadow-md overflow-hidden ${
                  inactiva
                    ? 'opacity-65 border-dashed bg-muted/30'
                    : enMantenimiento
                    ? 'border-amber-500/40 bg-amber-500/5'
                    : 'border-border/80 bg-card hover:border-primary/40'
                }`}
              >
                <CardHeader className="p-3.5 pb-2 border-b flex flex-row items-center justify-between space-y-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-base text-foreground">
                      #{String(bici.numero).padStart(2, '0')}
                    </span>
                    <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0">
                      {bici.codigo}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Badge de Estado */}
                    {enMantenimiento ? (
                      <Badge
                        variant="secondary"
                        className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] font-bold px-1.5 py-0"
                      >
                        Mantenimiento
                      </Badge>
                    ) : inactiva ? (
                      <Badge
                        variant="destructive"
                        className="text-[10px] font-bold px-1.5 py-0"
                      >
                        Inactiva
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold px-1.5 py-0"
                      >
                        {vertical.key === 'canchas' ? 'Libre' : 'Disponible'}
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="p-3.5 space-y-3">
                  {/* Cabecera / Ilustración visual adaptada por vertical */}
                  {vertical.layoutMapa === 'canchas_cards' || vertical.key === 'canchas' ? (
                    <div className="relative h-18 rounded-lg border border-emerald-500/30 bg-emerald-600/10 overflow-hidden flex items-center justify-center">
                      <svg
                        viewBox="0 0 180 70"
                        className="w-full h-full text-emerald-600/50 dark:text-emerald-400/45"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <rect x="8" y="6" width="164" height="58" rx="3" />
                        <line x1="90" y1="6" x2="90" y2="64" strokeDasharray="3 2" />
                        <circle cx="90" cy="35" r="11" />
                        <rect x="8" y="19" width="20" height="32" />
                        <rect x="152" y="19" width="20" height="32" />
                        <rect x="3" y="26" width="5" height="18" rx="1" />
                        <rect x="172" y="26" width="5" height="18" rx="1" />
                      </svg>
                      <span className="absolute bottom-1 right-2 text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        {vertical.recursoSingular} #{bici.numero}
                      </span>
                    </div>
                  ) : vertical.key === 'pilates_yoga' ? (
                    <div className="h-12 rounded-lg border border-purple-500/20 bg-purple-500/5 px-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-3 rounded-sm border-2 border-purple-500/60 bg-purple-500/20" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                          Mat / Reformer
                        </span>
                      </div>
                      <VerticalIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    </div>
                  ) : vertical.layoutMapa === 'estaciones_cards' ? (
                    <div className="h-12 rounded-lg border border-primary/20 bg-primary/5 px-3 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-foreground/80">
                        {vertical.key === 'belleza_spa'
                          ? `Silla #${bici.numero}`
                          : `${vertical.recursoSingular} #${bici.numero}`}
                      </span>
                      <VerticalIcon className={`w-4 h-4 ${currentPalette.textClass}`} />
                    </div>
                  ) : null}

                  {/* Icono central / Foto + Profesional / Modelo */}
                  {(() => {
                    void fotoVersion
                    const fotoRecurso = getRecursoFoto(empresaId, bici.id, bici.codigo)
                    return (
                      <div className="flex items-center gap-2.5">
                        {fotoRecurso ? (
                          <img
                            src={fotoRecurso}
                            alt={`${vertical.recursoSingular} #${bici.numero}`}
                            className="w-10 h-10 rounded-lg object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              enMantenimiento
                                ? 'bg-amber-500/10 text-amber-600'
                                : inactiva
                                ? 'bg-muted text-muted-foreground'
                                : `bg-primary/10 ${currentPalette.textClass}`
                            }`}
                          >
                            <VerticalIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-xs font-bold text-foreground line-clamp-2 leading-snug"
                            title={bici.modelo || vertical.placeholderModelo}
                          >
                            {bici.modelo || vertical.placeholderModelo}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            Fila {bici.fila || 1} • {getZonaLabel(bici.fila)} (Col {bici.columna || 1})
                          </p>
                        </div>
                      </div>
                    )
                  })()}

                  {/* Acciones Rápidas */}
                  <div className="border-t pt-2.5 flex items-center justify-between gap-1 text-xs">
                    {/* Toggle Activo */}
                    <button
                      type="button"
                      disabled={isLoadingThis}
                      onClick={() => handleToggleActivo(bici)}
                      className={`text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                        bici.activo
                          ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-700'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                      title={bici.activo ? 'Desactivar unidad' : 'Activar unidad'}
                    >
                      <Power className="w-3 h-3" />
                      <span>{bici.activo ? 'Activa' : 'Inactiva'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {/* Cambiar Estado Rápido */}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isLoadingThis}
                        onClick={() => handleToggleEstado(bici)}
                        className={`h-7 w-7 ${
                          enMantenimiento
                            ? 'text-amber-600 hover:text-amber-700'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                        title={enMantenimiento ? 'Quitar de mantenimiento' : 'Poner en mantenimiento'}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                      </Button>

                      {/* Editar */}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => abrirEditarSingle(bici)}
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        title="Editar detalles"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>

                      {/* Eliminar */}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => setBiciParaEliminar(bici)}
                        className="h-7 w-7 text-destructive/80 hover:text-destructive"
                        title="Eliminar de la flota"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        /* VISTA TABLA DETALLADA */
        <Card className="border-border/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 border-b text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 px-4">Número</th>
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">{vertical.profesionalLabel} / Modelo</th>
                  <th className="py-3 px-4">Zona / Fila</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Activa</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bicicletasFiltradas.map((bici) => {
                  const enMantenimiento = bici.estado === 'mantenimiento'
                  const inactiva = !bici.activo || bici.estado === 'baja'
                  const isLoadingThis = actionLoadingId === bici.id

                  return (
                    <tr
                      key={bici.id}
                      className={`hover:bg-muted/30 transition-colors ${
                        inactiva ? 'opacity-60 bg-muted/10' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        #{String(bici.numero).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">
                        {bici.codigo}
                      </td>
                      <td className="py-3 px-4 font-medium text-foreground">
                        {bici.modelo || vertical.placeholderModelo || 'Sin especificar'}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">
                        Fila {bici.fila || 1} — {getZonaLabel(bici.fila)} (Col {bici.columna || 1})
                      </td>
                      <td className="py-3 px-4">
                        {enMantenimiento ? (
                          <Badge
                            variant="secondary"
                            className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] font-bold"
                          >
                            Mantenimiento
                          </Badge>
                        ) : inactiva ? (
                          <Badge variant="destructive" className="text-[10px] font-bold">
                            Inactiva
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold"
                          >
                            Disponible
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isLoadingThis}
                          onClick={() => handleToggleActivo(bici)}
                          className={`h-7 px-2 text-xs font-bold gap-1 ${
                            bici.activo
                              ? 'text-emerald-600 hover:text-emerald-700'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{bici.activo ? 'Sí' : 'No'}</span>
                        </Button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isLoadingThis}
                            onClick={() => handleToggleEstado(bici)}
                            className="h-7 px-2 text-[11px] gap-1"
                            title={enMantenimiento ? 'Quitar mantenimiento' : 'Poner en mantenimiento'}
                          >
                            <Wrench className="w-3 h-3" />
                            <span className="hidden sm:inline">
                              {enMantenimiento ? 'Habilitar' : 'Mantenimiento'}
                            </span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => abrirEditarSingle(bici)}
                            className="h-7 px-2 text-[11px] gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span className="hidden sm:inline">Editar</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setBiciParaEliminar(bici)}
                            className="h-7 px-2 text-[11px] text-destructive hover:text-destructive gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span className="hidden sm:inline">Eliminar</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 4. Modal: Crear / Editar Bicicleta Individual */}
      {modalSingleOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl border-border bg-card overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base flex items-center gap-2">
                  <VerticalIcon className={`w-4 h-4 ${currentPalette.textClass}`} />
                  {editingBici
                    ? `Editar ${vertical.recursoSingular} #${editingBici.numero}`
                    : `Nueva ${vertical.recursoSingular}`}
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setModalSingleOpen(false)}
                  className="text-muted-foreground hover:text-foreground text-sm font-bold"
                >
                  ✕
                </button>
              </div>
              <CardDescription className="text-xs">
                Configura número, código, {vertical.profesionalLabel.toLowerCase()} asignado y foto en {vertical.navRecursosLabel.toLowerCase()}.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleGuardarSingle}>
              <CardContent className="p-5 space-y-3.5 text-xs max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-foreground">Número de {vertical.recursoSingular.toLowerCase()}</label>
                    <Input
                      type="number"
                      min={1}
                      required
                      value={formSingle.numero}
                      onChange={(e) => {
                        const val = e.target.value
                        const n = parseInt(val, 10)
                        setFormSingle((prev) => ({
                          ...prev,
                          numero: val,
                          fila: !isNaN(n) && n > 0 ? String(Math.ceil(n / 5)) : prev.fila,
                          columna: !isNaN(n) && n > 0 ? String(((n - 1) % 5) + 1) : prev.columna,
                        }))
                      }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground">Etiqueta / Código</label>
                    <Input
                      placeholder="Ej: SILLA-01 o CONS-101"
                      value={formSingle.codigo}
                      onChange={(e) =>
                        setFormSingle((prev) => ({ ...prev, codigo: e.target.value.toUpperCase() }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-foreground">Estado inicial</label>
                  <Select
                    value={formSingle.estado}
                    onValueChange={(val: string) =>
                      setFormSingle((prev) => ({
                        ...prev,
                        estado: val as 'disponible' | 'mantenimiento',
                      }))
                    }
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="disponible">Disponible</SelectItem>
                      <SelectItem value="mantenimiento">En Mantenimiento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-foreground">
                    {vertical.profesionalLabel} asignado / Modelo
                  </label>
                  {vertical.soportaVistaProfesional ? (
                    <div className="space-y-1.5">
                      <select
                        value={formSingle.modelo}
                        onChange={(e) =>
                          setFormSingle((prev) => ({ ...prev, modelo: e.target.value }))
                        }
                        disabled={loadingProfesionales}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="">Sin asignar</option>
                        {profesionales.map((inst) => (
                          <option
                            key={inst.cliente.id}
                            value={inst.cliente.nombre_completo}
                          >
                            {inst.cliente.nombre_completo}
                          </option>
                        ))}
                        {formSingle.modelo &&
                          !profesionales.some(
                            (inst) => inst.cliente.nombre_completo === formSingle.modelo
                          ) && (
                            <option value={formSingle.modelo}>{formSingle.modelo}</option>
                          )}
                      </select>
                      {!loadingProfesionales && profesionales.length === 0 && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-snug">
                          No hay {vertical.profesionalesPlural.toLowerCase()} registrados. Cambia el rol de un usuario en el módulo Usuarios.
                        </p>
                      )}
                    </div>
                  ) : (
                    <Input
                      placeholder={`Ej: ${vertical.placeholderModelo}`}
                      value={formSingle.modelo}
                      onChange={(e) =>
                        setFormSingle((prev) => ({ ...prev, modelo: e.target.value }))
                      }
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-foreground flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>Imagen / Foto del puesto o {vertical.profesionalLabel.toLowerCase()} (opcional)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      placeholder="https://... o selecciona un archivo local"
                      value={formSingle.fotoUrl}
                      onChange={(e) =>
                        setFormSingle((prev) => ({ ...prev, fotoUrl: e.target.value }))
                      }
                      className="flex-1"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md border border-input bg-background hover:bg-muted cursor-pointer text-[11px] font-semibold shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Subir</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          try {
                            const dataUrl = await optimizeImageFileToDataUrl(file)
                            setFormSingle((prev) => ({ ...prev, fotoUrl: dataUrl }))
                          } catch (err) {
                            toast({
                              variant: 'destructive',
                              title: 'No se pudo cargar la imagen',
                              description: err instanceof Error ? err.message : 'Intenta con otra imagen',
                            })
                          }
                        }}
                      />
                    </label>
                  </div>
                  {formSingle.fotoUrl && (
                    <div className="flex items-center justify-between gap-2 p-2 rounded-lg border bg-muted/30">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={formSingle.fotoUrl}
                          alt="Vista previa"
                          className="w-10 h-10 rounded-md object-cover border shrink-0"
                        />
                        <span className="text-[11px] text-muted-foreground truncate">
                          Vista previa guardada localmente por sede
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormSingle((prev) => ({ ...prev, fotoUrl: '' }))}
                        className="text-[11px] font-semibold text-rose-600 hover:underline shrink-0"
                      >
                        Quitar
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-foreground">Fila (Zona)</label>
                    <Input
                      type="number"
                      min={1}
                      value={formSingle.fila}
                      onChange={(e) =>
                        setFormSingle((prev) => ({ ...prev, fila: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-foreground">Columna (Posición)</label>
                    <Input
                      type="number"
                      min={1}
                      max={5}
                      value={formSingle.columna}
                      onChange={(e) =>
                        setFormSingle((prev) => ({ ...prev, columna: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between border-t">
                  <div>
                    <span className="font-bold text-foreground block">Habilitada para reservas</span>
                    <span className="text-[10px] text-muted-foreground">
                      Si se desactiva, los clientes no la verán en el mapa de reservas.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={formSingle.activo}
                    onChange={(e) =>
                      setFormSingle((prev) => ({ ...prev, activo: e.target.checked }))
                    }
                    className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer"
                  />
                </div>
              </CardContent>

              <div className="p-4 border-t bg-muted/20 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModalSingleOpen(false)}
                  className="text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingSingle}
                  className={`text-xs font-bold gap-1.5 ${currentPalette.bgClass} text-white`}
                >
                  {savingSingle && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingBici ? 'Guardar Cambios' : 'Crear Unidad'}</span>
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* 5. Modal: Crear Lote de Bicicletas */}
      {modalBatchOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl border-border bg-card overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base flex items-center gap-2">
                  <Layers className={`w-4 h-4 ${currentPalette.textClass}`} />
                  Crear Lote de {vertical.recursoPlural}
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setModalBatchOpen(false)}
                  className="text-muted-foreground hover:text-foreground text-sm font-bold"
                >
                  ✕
                </button>
              </div>
              <CardDescription className="text-xs">
                Genera múltiples unidades consecutivas y calcula automáticamente sus filas y columnas.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleGuardarBatch}>
              <CardContent className="p-5 space-y-3.5 text-xs max-h-[65vh] overflow-y-auto">
                <div className="space-y-1">
                  <label className="font-bold text-foreground">Cantidad de unidades a crear</label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={formBatch.cantidad}
                    onChange={(e) => {
                      const val = e.target.value
                      setFormBatch((prev) => ({ ...prev, cantidad: val }))
                      setBatchError(null)
                      const parsed = parseInt(val, 10)
                      const n = isNaN(parsed) ? 0 : Math.max(0, Math.min(50, parsed))
                      setBatchProfesionales((prev) =>
                        Array.from({ length: n }, (_, idx) => prev[idx] ?? '')
                      )
                    }}
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Se buscarán los primeros números disponibles consecutivamente a partir del #1.
                  </p>
                </div>

                {vertical.soportaVistaProfesional ? (
                  <div className="space-y-2">
                    <label className="font-bold text-foreground block">
                      Asignar {vertical.profesionalLabel.toLowerCase()} por unidad
                    </label>

                    {!loadingProfesionales && profesionales.length === 0 && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-snug rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
                        No hay {vertical.profesionalesPlural.toLowerCase()} registrados. Cambia el rol de un usuario en el módulo Usuarios.
                      </p>
                    )}

                    <div className="space-y-2">
                      {batchProfesionales.map((profSeleccionado, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-24 shrink-0 text-[11px] font-bold text-muted-foreground">
                            {vertical.recursoSingular} #{idx + 1}
                          </span>
                          <select
                            value={profSeleccionado}
                            disabled={loadingProfesionales}
                            onChange={(e) => {
                              const value = e.target.value
                              setBatchError(null)
                              setBatchProfesionales((prev) => {
                                const next = [...prev]
                                next[idx] = value
                                return next
                              })
                            }}
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="">
                              Seleccionar {vertical.profesionalLabel.toLowerCase()}...
                            </option>
                            {profesionales.map((inst) => (
                              <option
                                key={inst.cliente.id}
                                value={inst.cliente.nombre_completo}
                              >
                                {inst.cliente.nombre_completo}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>

                    {batchError && (
                      <p className="text-[11px] font-semibold text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-2.5 py-2">
                        {batchError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="font-bold text-foreground">Modelo / Referencia</label>
                    <Input
                      placeholder={`Ej: ${vertical.placeholderModelo}`}
                      value={formBatch.modelo}
                      onChange={(e) =>
                        setFormBatch((prev) => ({ ...prev, modelo: e.target.value }))
                      }
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-bold text-foreground">Fila inicial (Opcional)</label>
                  <Input
                    type="number"
                    min={1}
                    value={formBatch.filaInicio}
                    onChange={(e) =>
                      setFormBatch((prev) => ({ ...prev, filaInicio: e.target.value }))
                    }
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Si se omite, se asigna Fila 1 a los puestos 1-5, Fila 2 a los 6-10, etc.
                  </p>
                </div>
              </CardContent>

              <div className="p-4 border-t bg-muted/20 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModalBatchOpen(false)}
                  className="text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingBatch}
                  className={`text-xs font-bold gap-1.5 ${currentPalette.bgClass} text-white`}
                >
                  {savingBatch && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Generar Lote</span>
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* 6. Modal Confirmar Eliminación */}
      {biciParaEliminar && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-sm shadow-2xl border-destructive/30 bg-card overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b">
              <CardTitle className="text-base text-destructive flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                Eliminar {verticalConfig.recursoSingular} #{biciParaEliminar.numero}
              </CardTitle>
              <CardDescription className="text-xs">
                Esta acción removerá la unidad del catálogo activo de {verticalConfig.espacio.toLowerCase()}.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-5 text-xs space-y-2">
              <p>
                ¿Confirmas que deseas eliminar {verticalConfig.recursoSingular.toLowerCase()}{' '}
                <strong>#{biciParaEliminar.numero}</strong> ({biciParaEliminar.codigo})?
              </p>
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Si la unidad tiene reservas históricas completadas, el sistema la desactivará
                  automáticamente en lugar de borrarla físicamente para proteger la trazabilidad de los reportes.
                </span>
              </div>
            </CardContent>

            <div className="p-4 border-t bg-muted/20 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deletingLoading}
                onClick={() => setBiciParaEliminar(null)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deletingLoading}
                onClick={handleConfirmEliminar}
                className="text-xs font-bold gap-1.5"
              >
                {deletingLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Eliminar Unidad</span>
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

export default BicicletasAdminView
