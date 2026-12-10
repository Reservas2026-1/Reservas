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

export interface ReglaXpSugerida {
  nombre: string
  codigo_evento: string
  puntos: number
  descripcion: string
}

export interface VerticalConfig {
  key: VerticalConfigKey
  label: string
  recursoSingular: string
  recursoPlural: string
  sesionSingular: string
  sesionPlural: string
  clienteSingular: string
  clientePlural: string
  layoutMapa: LayoutMapa
  iconName: VerticalIconName
  placeholderModelo: string
  socioLabel: string
  previewSubtitulo: string
  duracionDefaultMinutos: number
  podioTituloDefault: string
  reglasXpSugeridas: ReglaXpSugerida[]
}

const REGLAS_XP_ESTUDIO_FITNESS: ReglaXpSugerida[] = [
  {
    nombre: 'Clase Asistida',
    codigo_evento: 'clase_asistida',
    puntos: 100,
    descripcion: 'Por asistir a la clase programada',
  },
  {
    nombre: 'Asistencia Puntual',
    codigo_evento: 'asistencia_puntual',
    puntos: 30,
    descripcion: 'Llegada antes del inicio de la clase',
  },
  {
    nombre: 'Racha Semanal',
    codigo_evento: 'racha_semanal',
    puntos: 50,
    descripcion: 'Por mantener asistencia semanal continua',
  },
  {
    nombre: 'Referidos',
    codigo_evento: 'referidos',
    puntos: 200,
    descripcion: 'Por invitar a un amigo que se inscriba',
  },
]

export const VERTICAL_CONFIGS: Record<VerticalConfigKey, VerticalConfig> = {
  spinning: {
    key: 'spinning',
    label: 'Spinning',
    recursoSingular: 'Bicicleta',
    recursoPlural: 'Bicicletas',
    sesionSingular: 'Clase',
    sesionPlural: 'Clases',
    clienteSingular: 'Alumno',
    clientePlural: 'Alumnos',
    layoutMapa: 'grid_puestos',
    iconName: 'Bike',
    placeholderModelo: 'Stages SC3',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Sala Indoor • Reserva tu bici',
    duracionDefaultMinutos: 45,
    podioTituloDefault: 'Ranking Mensual del Estudio',
    reglasXpSugeridas: REGLAS_XP_ESTUDIO_FITNESS,
  },
  pilates_yoga: {
    key: 'pilates_yoga',
    label: 'Pilates & Yoga',
    recursoSingular: 'Mat',
    recursoPlural: 'Mats & Reformers',
    sesionSingular: 'Sesión',
    sesionPlural: 'Sesiones',
    clienteSingular: 'Alumno',
    clientePlural: 'Alumnos',
    layoutMapa: 'grid_puestos',
    iconName: 'Layers',
    placeholderModelo: 'Reformer Pro',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Estudio Zen • Reserva tu mat',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Ranking Mensual del Estudio',
    reglasXpSugeridas: REGLAS_XP_ESTUDIO_FITNESS,
  },
  canchas: {
    key: 'canchas',
    label: 'Canchas',
    recursoSingular: 'Cancha',
    recursoPlural: 'Canchas',
    sesionSingular: 'Turno',
    sesionPlural: 'Turnos',
    clienteSingular: 'Jugador',
    clientePlural: 'Jugadores',
    layoutMapa: 'canchas_cards',
    iconName: 'LayoutGrid',
    placeholderModelo: 'Cancha Sintética 5v5',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Cancha Sintética • Reserva tu turno',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Torneo y Ranking General',
    reglasXpSugeridas: [
      {
        nombre: 'Turno Jugado',
        codigo_evento: 'turno_jugado',
        puntos: 100,
        descripcion: 'Por completar un turno en cancha',
      },
      {
        nombre: 'Puntualidad en Cancha',
        codigo_evento: 'puntualidad_cancha',
        puntos: 30,
        descripcion: 'Llegada antes del inicio del turno',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar a un jugador que se registre',
      },
      {
        nombre: 'Racha Semanal',
        codigo_evento: 'racha_semanal',
        puntos: 50,
        descripcion: 'Jugar de forma constante cada semana',
      },
    ],
  },
  gimnasio: {
    key: 'gimnasio',
    label: 'Gimnasio',
    recursoSingular: 'Zona',
    recursoPlural: 'Zonas & Cupos',
    sesionSingular: 'Franja',
    sesionPlural: 'Franjas',
    clienteSingular: 'Alumno',
    clientePlural: 'Alumnos',
    layoutMapa: 'aforo_libre',
    iconName: 'Dumbbell',
    placeholderModelo: 'Zona Pesas / Cardio',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Zona Pesas / Cardio • Reserva tu franja',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Ranking Mensual del Estudio',
    reglasXpSugeridas: REGLAS_XP_ESTUDIO_FITNESS,
  },
  belleza_spa: {
    key: 'belleza_spa',
    label: 'Belleza & Spa',
    recursoSingular: 'Estación',
    recursoPlural: 'Estaciones & Especialistas',
    sesionSingular: 'Cita',
    sesionPlural: 'Citas',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    layoutMapa: 'estaciones_cards',
    iconName: 'Scissors',
    placeholderModelo: 'Estación Estilismo',
    socioLabel: 'Cliente VIP',
    previewSubtitulo: 'Estación Estilismo • Agenda tu cita',
    duracionDefaultMinutos: 45,
    podioTituloDefault: 'Club de Clientes Frecuentes',
    reglasXpSugeridas: [
      {
        nombre: 'Cita Completada',
        codigo_evento: 'cita_completada',
        puntos: 100,
        descripcion: 'Por asistir y completar tu cita',
      },
      {
        nombre: 'Puntualidad en Cita',
        codigo_evento: 'puntualidad_cita',
        puntos: 30,
        descripcion: 'Llegada puntual a la cita agendada',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar a un amigo que agende su cita',
      },
      {
        nombre: 'Cliente Frecuente',
        codigo_evento: 'cliente_frecuente',
        puntos: 50,
        descripcion: 'Por mantener visitas frecuentes al salón',
      },
    ],
  },
  salud: {
    key: 'salud',
    label: 'Salud',
    recursoSingular: 'Consultorio',
    recursoPlural: 'Consultorios',
    sesionSingular: 'Consulta',
    sesionPlural: 'Consultas',
    clienteSingular: 'Paciente',
    clientePlural: 'Pacientes',
    layoutMapa: 'estaciones_cards',
    iconName: 'Stethoscope',
    placeholderModelo: 'Consultorio 1',
    socioLabel: 'Paciente Activo',
    previewSubtitulo: 'Consultorio Clínico • Agenda tu consulta',
    duracionDefaultMinutos: 30,
    podioTituloDefault: 'Programa de Bienestar y Constancia',
    reglasXpSugeridas: [
      {
        nombre: 'Consulta Asistida',
        codigo_evento: 'consulta_asistida',
        puntos: 100,
        descripcion: 'Por asistir a tu consulta programada',
      },
      {
        nombre: 'Puntualidad en Consulta',
        codigo_evento: 'puntualidad_consulta',
        puntos: 30,
        descripcion: 'Llegada puntual a la consulta',
      },
      {
        nombre: 'Seguimiento Continuo',
        codigo_evento: 'seguimiento_continuo',
        puntos: 50,
        descripcion: 'Por cumplir con tu plan de seguimiento',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 150,
        descripcion: 'Por recomendar a un nuevo paciente',
      },
    ],
  },
  servicios: {
    key: 'servicios',
    label: 'Servicios',
    recursoSingular: 'Espacio',
    recursoPlural: 'Espacios',
    sesionSingular: 'Reserva',
    sesionPlural: 'Reservas',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    layoutMapa: 'grid_puestos',
    iconName: 'Building2',
    placeholderModelo: 'Sala Ejecutiva',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Espacio Privado • Agenda tu reserva',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Ranking de Clientes Frecuentes',
    reglasXpSugeridas: [
      {
        nombre: 'Sesión Completada',
        codigo_evento: 'sesion_completada',
        puntos: 100,
        descripcion: 'Por completar tu reserva o sesión',
      },
      {
        nombre: 'Puntualidad',
        codigo_evento: 'puntualidad',
        puntos: 30,
        descripcion: 'Llegada antes del inicio de la reserva',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar a un cliente que reserve',
      },
      {
        nombre: 'Racha Semanal',
        codigo_evento: 'racha_semanal',
        puntos: 50,
        descripcion: 'Por mantener reservas semanales continuas',
      },
    ],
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
