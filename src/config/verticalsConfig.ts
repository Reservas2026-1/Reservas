import type { LucideIcon } from 'lucide-react'
import {
  Bike,
  Layers,
  LayoutGrid,
  Dumbbell,
  Scissors,
  Stethoscope,
  Building2,
} from 'lucide-react'

export type VerticalConfigKey =
  | 'spinning'
  | 'pilates_yoga'
  | 'canchas'
  | 'gimnasio'
  | 'belleza_spa'
  | 'salud'
  | 'servicios'

export type LayoutMapa =
  | 'grid_puestos'
  | 'canchas_cards'
  | 'aforo_libre'
  | 'estaciones_cards'

export type VerticalIconName =
  | 'Bike'
  | 'Layers'
  | 'LayoutGrid'
  | 'Dumbbell'
  | 'Scissors'
  | 'Stethoscope'
  | 'Building2'

export interface VerticalConfig {
  key: VerticalConfigKey
  label: string
  recursoSingular: string
  recursoPlural: string
  sesionSingular: string
  sesionPlural: string
  layoutMapa: LayoutMapa
  iconName: VerticalIconName
  placeholderModelo: string
  socioLabel: string
  previewSubtitulo: string
  duracionDefaultMinutos: number
}

export const VERTICAL_CONFIGS: Record<VerticalConfigKey, VerticalConfig> = {
  spinning: {
    key: 'spinning',
    label: 'Spinning',
    recursoSingular: 'Bicicleta',
    recursoPlural: 'Bicicletas',
    sesionSingular: 'Clase',
    sesionPlural: 'Clases',
    layoutMapa: 'grid_puestos',
    iconName: 'Bike',
    placeholderModelo: 'Stages SC3',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Sala Indoor • Reserva tu bici',
    duracionDefaultMinutos: 45,
  },
  pilates_yoga: {
    key: 'pilates_yoga',
    label: 'Pilates & Yoga',
    recursoSingular: 'Mat',
    recursoPlural: 'Mats & Reformers',
    sesionSingular: 'Sesión',
    sesionPlural: 'Sesiones',
    layoutMapa: 'grid_puestos',
    iconName: 'Layers',
    placeholderModelo: 'Reformer Pro',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Estudio Zen • Reserva tu mat',
    duracionDefaultMinutos: 60,
  },
  canchas: {
    key: 'canchas',
    label: 'Canchas',
    recursoSingular: 'Cancha',
    recursoPlural: 'Canchas',
    sesionSingular: 'Turno',
    sesionPlural: 'Turnos',
    layoutMapa: 'canchas_cards',
    iconName: 'LayoutGrid',
    placeholderModelo: 'Cancha Sintética 5v5',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Cancha Sintética • Reserva tu turno',
    duracionDefaultMinutos: 60,
  },
  gimnasio: {
    key: 'gimnasio',
    label: 'Gimnasio',
    recursoSingular: 'Zona',
    recursoPlural: 'Zonas & Cupos',
    sesionSingular: 'Franja',
    sesionPlural: 'Franjas',
    layoutMapa: 'aforo_libre',
    iconName: 'Dumbbell',
    placeholderModelo: 'Zona Pesas / Cardio',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Zona Pesas / Cardio • Reserva tu franja',
    duracionDefaultMinutos: 60,
  },
  belleza_spa: {
    key: 'belleza_spa',
    label: 'Belleza & Spa',
    recursoSingular: 'Estación',
    recursoPlural: 'Estaciones & Especialistas',
    sesionSingular: 'Cita',
    sesionPlural: 'Citas',
    layoutMapa: 'estaciones_cards',
    iconName: 'Scissors',
    placeholderModelo: 'Estación Estilismo',
    socioLabel: 'Cliente VIP',
    previewSubtitulo: 'Estación Estilismo • Agenda tu cita',
    duracionDefaultMinutos: 45,
  },
  salud: {
    key: 'salud',
    label: 'Salud',
    recursoSingular: 'Consultorio',
    recursoPlural: 'Consultorios',
    sesionSingular: 'Consulta',
    sesionPlural: 'Consultas',
    layoutMapa: 'estaciones_cards',
    iconName: 'Stethoscope',
    placeholderModelo: 'Consultorio 1',
    socioLabel: 'Paciente Activo',
    previewSubtitulo: 'Consultorio Clínico • Agenda tu consulta',
    duracionDefaultMinutos: 30,
  },
  servicios: {
    key: 'servicios',
    label: 'Servicios',
    recursoSingular: 'Espacio',
    recursoPlural: 'Espacios',
    sesionSingular: 'Reserva',
    sesionPlural: 'Reservas',
    layoutMapa: 'grid_puestos',
    iconName: 'Building2',
    placeholderModelo: 'Sala Ejecutiva',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Espacio Privado • Agenda tu reserva',
    duracionDefaultMinutos: 60,
  },
}

export const VERTICAL_SEARCH_KEYWORDS: Record<VerticalConfigKey, string[]> = {
  spinning: ['spinning', 'ciclismo', 'cycling', 'indoor', 'bici', 'bicicleta', 'ciclo'],
  pilates_yoga: ['pilates', 'yoga', 'reformer', 'mat', 'meditacion', 'zen', 'stretching'],
  canchas: ['cancha', 'canchas', 'padel', 'tenis', 'futbol', 'sintetica', 'deportiva', 'deportes', 'squash'],
  gimnasio: ['gimnasio', 'gym', 'crossfit', 'fitness', 'pesas', 'funcional', 'musculacion', 'wod', 'entrenamiento'],
  belleza_spa: ['belleza', 'spa', 'barberia', 'salon', 'peluqueria', 'unas', 'manicure', 'pedicure', 'estetica', 'estilismo', 'masaje'],
  salud: ['salud', 'fisio', 'fisioterapia', 'medico', 'clinica', 'consultorio', 'terapia', 'odontologia', 'psicologia', 'nutricion', 'consulta'],
  servicios: ['servicio', 'servicios', 'otro', 'espacio', 'sala', 'coworking', 'estudio', 'oficina', 'reserva'],
}

function normalizeText(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function getVerticalConfig(disciplina?: string | null): VerticalConfig {
  const norm = normalizeText(disciplina)
  if (!norm) return VERTICAL_CONFIGS.servicios

  if (
    norm.includes('padel') ||
    norm.includes('tenis') ||
    norm.includes('futbol') ||
    norm.includes('sintetica') ||
    norm.includes('cancha')
  ) {
    return VERTICAL_CONFIGS.canchas
  }

  if (
    norm.includes('crossfit') ||
    norm.includes('gym') ||
    norm.includes('fitness') ||
    norm.includes('pesas') ||
    norm.includes('gimnasio')
  ) {
    return VERTICAL_CONFIGS.gimnasio
  }

  if (
    norm.includes('barberia') ||
    norm.includes('salon') ||
    norm.includes('belleza') ||
    norm.includes('spa') ||
    norm.includes('unas') ||
    norm.includes('estetica')
  ) {
    return VERTICAL_CONFIGS.belleza_spa
  }

  if (
    norm.includes('salud') ||
    norm.includes('fisio') ||
    norm.includes('fisioterapia') ||
    norm.includes('medico') ||
    norm.includes('clinica') ||
    norm.includes('consultorio') ||
    norm.includes('terapia') ||
    norm.includes('odontologia')
  ) {
    return VERTICAL_CONFIGS.salud
  }

  if (
    norm.includes('pilates') ||
    norm.includes('yoga') ||
    norm.includes('reformer') ||
    norm.includes('mat') ||
    norm.includes('meditacion')
  ) {
    return VERTICAL_CONFIGS.pilates_yoga
  }

  if (
    norm.includes('spinning') ||
    norm.includes('ciclismo') ||
    norm.includes('cycling') ||
    norm.includes('indoor') ||
    norm.includes('bici')
  ) {
    return VERTICAL_CONFIGS.spinning
  }

  return VERTICAL_CONFIGS.servicios
}

export function matchVerticalBySearch(rubroId: string, query: string): boolean {
  const normQuery = normalizeText(query)
  if (!normQuery) return true

  const normRubro = normalizeText(rubroId)
  if (normRubro.includes(normQuery)) return true

  const config = getVerticalConfig(rubroId)
  if (normalizeText(config.label).includes(normQuery)) return true

  const keywords = VERTICAL_SEARCH_KEYWORDS[config.key] || []
  return keywords.some((kw) => kw.includes(normQuery) || normQuery.includes(kw))
}

const ICON_MAP: Record<VerticalIconName, LucideIcon> = {
  Bike,
  Layers,
  LayoutGrid,
  Dumbbell,
  Scissors,
  Stethoscope,
  Building2,
}

export function getVerticalIcon(iconName: VerticalIconName): LucideIcon {
  return ICON_MAP[iconName] || Building2
}
