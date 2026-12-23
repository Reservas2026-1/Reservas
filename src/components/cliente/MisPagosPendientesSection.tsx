import React from 'react'
import {
  Clock,
  CheckCircle2,
  XCircle,
  Trash2,
  ArrowRightLeft,
  Loader2,
  Receipt,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useBranding } from '@/context/BrandingContext'
import { getVerticalConfig } from '@/config/verticalsConfig'
import type { PagoClienteDetallado } from '@/services/pagosService'

interface MisPagosPendientesSectionProps {
  pagos: PagoClienteDetallado[]
  loading: boolean
  eliminandoId: string | null
  onEliminarSolicitud: (pago: PagoClienteDetallado) => void
  onCambiarATransferencia?: (pago: PagoClienteDetallado) => void
  title?: string
  description?: string
}

function formatCOP(valor: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor)
}

function formatMetodoLabel(metodo: string): string {
  if (metodo === 'efectivo') return 'Efectivo'
  if (metodo === 'wompi') return 'Wompi'
  if (metodo === 'nequi' || metodo === 'bancolombia' || metodo === 'transferencia') {
    return 'Transferencia'
  }
  return metodo
}

function getEstadoBadge(estado: string) {
  if (estado === 'aprobado') {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[11px]">
        <CheckCircle2 className="w-3 h-3" />
        <span>Aprobado</span>
      </Badge>
    )
  }
  if (estado === 'rechazado') {
    return (
      <Badge variant="destructive" className="gap-1 text-[11px]">
        <XCircle className="w-3 h-3" />
        <span>Rechazado</span>
      </Badge>
    )
  }
  return (
    <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 gap-1 text-[11px]">
      <Clock className="w-3 h-3" />
      <span>Pendiente de aprobación</span>
    </Badge>
  )
}

export const MisPagosPendientesSection: React.FC<MisPagosPendientesSectionProps> = ({
  pagos,
  loading,
  eliminandoId,
  onEliminarSolicitud,
  onCambiarATransferencia,
  title = 'Mis Solicitudes y Pagos Pendientes',
  description = 'Consulta el estado de tus solicitudes de pago, cambia solicitudes en efectivo a transferencia o elimina las que ya no necesites.',
}) => {
  const { studioName, estudioActivo } = useBranding()
  const vertical = getVerticalConfig(estudioActivo?.tipo_negocio)
  return (
    <Card className="border-border/80 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
          <Receipt className="w-5 h-5 text-primary" />
          <span>{title}</span>
        </CardTitle>
        <CardDescription className="text-xs">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Cargando solicitudes de pago...</span>
          </div>
        ) : pagos.length === 0 ? (
          <div className="py-6 text-center rounded-xl border border-dashed bg-muted/20 text-xs text-muted-foreground">
            No tienes solicitudes o pagos registrados en {studioName || 'este negocio'}.
          </div>
        ) : (
          <div className="space-y-3">
            {pagos.map((pago) => {
              const isPendiente = pago.estado === 'pendiente'
              const puedeCambiarTransferencia =
                isPendiente &&
                pago.metodo === 'efectivo' &&
                Boolean(pago.plan) &&
                Boolean(onCambiarATransferencia)
              const isEliminando = eliminandoId === pago.id

              return (
                <div
                  key={pago.id}
                  className="p-4 rounded-xl border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-foreground truncate">
                        {pago.plan?.nombre || `Plan de ${vertical.sesionPlural.toLowerCase()}`}
                      </span>
                      {getEstadoBadge(pago.estado)}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        Monto:{' '}
                        <strong className="text-foreground">{formatCOP(pago.monto)}</strong>
                      </span>
                      <span>
                        Método:{' '}
                        <strong className="text-foreground">
                          {formatMetodoLabel(pago.metodo)}
                        </strong>
                      </span>
                      <span className="font-mono">
                        Ref:{' '}
                        <strong className="text-foreground">
                          {pago.referencia_transaccion || 'Sin referencia'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {isPendiente && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {puedeCambiarTransferencia && onCambiarATransferencia && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onCambiarATransferencia(pago)}
                          disabled={isEliminando}
                          className="h-8 text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>Cambiar a Transferencia</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEliminarSolicitud(pago)}
                        disabled={isEliminando}
                        className="h-8 text-xs gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        {isEliminando ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Eliminar solicitud</span>
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
export default MisPagosPendientesSection
