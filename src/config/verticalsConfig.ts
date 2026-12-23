import type { LucideIcon } from 'lucide-react'
import {
  Bike,
  Layers,
  LayoutGrid,
  Dumbbell,
  Scissors,
  Stethoscope,
  Building2,
  PenTool,
  Briefcase,
  PawPrint,
  Camera,
  Car,
  Utensils,
  GraduationCap,
} from 'lucide-react'

export type VerticalConfigKey =
  | 'spinning'
  | 'pilates_yoga'
  | 'canchas'
  | 'gimnasio'
  | 'belleza_spa'
  | 'salud'
  | 'servicios'
  | 'tatuajes'
  | 'coworking'
  | 'veterinaria'
  | 'foto_audio'
  | 'detailing'
  | 'restaurantes'
  | 'academias'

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
  | 'PenTool'
  | 'Briefcase'
  | 'PawPrint'
  | 'Camera'
  | 'Car'
  | 'Utensils'
  | 'GraduationCap'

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
  navRecursosLabel: string
  profesionalLabel: string
  fichaLabel?: string
  soportaVistaProfesional?: boolean
  sesionSingular: string
  sesionPlural: string
  clienteSingular: string
  clientePlural: string
  clientesPlural: string
  clienteSingularLabel: string
  profesionalesPlural: string
  profesionalSingularLabel: string
  experienciaPluralLabel: string
  layoutMapa: LayoutMapa
  iconName: VerticalIconName
  placeholderModelo: string
  socioLabel: string
  previewSubtitulo: string
  duracionDefaultMinutos: number
  podioTituloDefault: string
  paseQrLabel: string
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
    navRecursosLabel: 'Bicicletas',
    profesionalLabel: 'Coach',
    soportaVistaProfesional: false,
    sesionSingular: 'Clase',
    sesionPlural: 'Clases',
    clienteSingular: 'Alumno',
    clientePlural: 'Alumnos',
    clientesPlural: 'Alumnos',
    clienteSingularLabel: 'Alumno',
    profesionalesPlural: 'Instructores',
    profesionalSingularLabel: 'Instructor',
    layoutMapa: 'grid_puestos',
    iconName: 'Bike',
    placeholderModelo: 'Stages SC3',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Sala Indoor • Reserva tu bici',
    experienciaPluralLabel: 'clases dictadas',
    duracionDefaultMinutos: 45,
    podioTituloDefault: 'Ranking Mensual del Estudio',
    paseQrLabel: 'Pase de Acceso a Clase',
    reglasXpSugeridas: REGLAS_XP_ESTUDIO_FITNESS,
  },
  pilates_yoga: {
    key: 'pilates_yoga',
    label: 'Pilates & Yoga',
    recursoSingular: 'Mat',
    recursoPlural: 'Mats & Reformers',
    navRecursosLabel: 'Mat / Reformers',
    profesionalLabel: 'Instructor',
    soportaVistaProfesional: false,
    sesionSingular: 'Sesión',
    sesionPlural: 'Sesiones',
    clienteSingular: 'Alumno',
    clientePlural: 'Alumnos',
    clientesPlural: 'Alumnos',
    clienteSingularLabel: 'Alumno',
    profesionalesPlural: 'Instructores',
    profesionalSingularLabel: 'Instructor',
    layoutMapa: 'grid_puestos',
    iconName: 'Layers',
    placeholderModelo: 'Reformer Pro',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Estudio Zen • Reserva tu mat',
    experienciaPluralLabel: 'clases dictadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Ranking Mensual del Estudio',
    paseQrLabel: 'Pase de Acceso a Clase',
    reglasXpSugeridas: REGLAS_XP_ESTUDIO_FITNESS,
  },
  canchas: {
    key: 'canchas',
    label: 'Canchas',
    recursoSingular: 'Cancha',
    recursoPlural: 'Canchas',
    navRecursosLabel: 'Canchas',
    profesionalLabel: 'Coordinador',
    soportaVistaProfesional: false,
    sesionSingular: 'Turno',
    sesionPlural: 'Turnos',
    clienteSingular: 'Jugador',
    clientePlural: 'Jugadores',
    clientesPlural: 'Jugadores',
    clienteSingularLabel: 'Jugador',
    profesionalesPlural: 'Encargados',
    profesionalSingularLabel: 'Encargado',
    layoutMapa: 'canchas_cards',
    iconName: 'LayoutGrid',
    placeholderModelo: 'Cancha Sintética 5v5',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Cancha Sintética • Reserva tu turno',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Torneo y Ranking General',
    paseQrLabel: 'Pase de Reserva',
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
    navRecursosLabel: 'Zonas y Máquinas',
    profesionalLabel: 'Coach',
    soportaVistaProfesional: false,
    sesionSingular: 'Franja',
    sesionPlural: 'Franjas',
    clienteSingular: 'Alumno',
    clientePlural: 'Alumnos',
    clientesPlural: 'Alumnos',
    clienteSingularLabel: 'Alumno',
    profesionalesPlural: 'Instructores',
    profesionalSingularLabel: 'Instructor',
    layoutMapa: 'aforo_libre',
    iconName: 'Dumbbell',
    placeholderModelo: 'Zona Pesas / Cardio',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Zona Pesas / Cardio • Reserva tu franja',
    experienciaPluralLabel: 'clases dictadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Ranking Mensual del Estudio',
    paseQrLabel: 'Pase de Acceso a Clase',
    reglasXpSugeridas: REGLAS_XP_ESTUDIO_FITNESS,
  },
  belleza_spa: {
    key: 'belleza_spa',
    label: 'Belleza & Spa',
    recursoSingular: 'Silla',
    recursoPlural: 'Sillas & Estaciones',
    navRecursosLabel: 'Salón y Puestos',
    profesionalLabel: 'Estilista / Barbero',
    soportaVistaProfesional: true,
    sesionSingular: 'Cita',
    sesionPlural: 'Citas',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Barberos / Estilistas',
    profesionalSingularLabel: 'Barbero / Estilista',
    layoutMapa: 'estaciones_cards',
    iconName: 'Scissors',
    placeholderModelo: 'Barbero / Estilista asignado',
    socioLabel: 'Cliente VIP',
    previewSubtitulo: 'Peluquería & Barbería • Agenda tu cita',
    experienciaPluralLabel: 'cortes realizados',
    duracionDefaultMinutos: 45,
    podioTituloDefault: 'Club de Clientes Frecuentes',
    paseQrLabel: 'Pase de Acceso a Cita',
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
    navRecursosLabel: 'Consultorios y Especialistas',
    profesionalLabel: 'Especialista',
    fichaLabel: 'Historia / Ficha',
    soportaVistaProfesional: true,
    sesionSingular: 'Cita',
    sesionPlural: 'Citas',
    clienteSingular: 'Paciente',
    clientePlural: 'Pacientes',
    clientesPlural: 'Pacientes',
    clienteSingularLabel: 'Paciente',
    profesionalesPlural: 'Especialistas',
    profesionalSingularLabel: 'Especialista',
    layoutMapa: 'estaciones_cards',
    iconName: 'Stethoscope',
    placeholderModelo: 'Dr. / Especialista asignado',
    socioLabel: 'Paciente',
    previewSubtitulo: 'Consultorio Clínico • Agenda tu cita',
    experienciaPluralLabel: 'consultas realizadas',
    duracionDefaultMinutos: 30,
    podioTituloDefault: 'Programa de Bienestar y Constancia',
    paseQrLabel: 'Pase de Consulta',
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
    navRecursosLabel: 'Espacios / Puestos',
    profesionalLabel: 'Especialista / Host',
    soportaVistaProfesional: true,
    sesionSingular: 'Reserva',
    sesionPlural: 'Reservas',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Profesionales',
    profesionalSingularLabel: 'Profesional',
    layoutMapa: 'grid_puestos',
    iconName: 'Building2',
    placeholderModelo: 'Sala Ejecutiva',
    socioLabel: 'Socio Activo',
    previewSubtitulo: 'Espacio Privado • Agenda tu reserva',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Ranking de Clientes Frecuentes',
    paseQrLabel: 'Pase de Acceso',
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
  tatuajes: {
    key: 'tatuajes',
    label: 'Tatuajes & Piercing',
    recursoSingular: 'Cabina',
    recursoPlural: 'Cabinas',
    navRecursosLabel: 'Cabinas y Artistas',
    profesionalLabel: 'Artista',
    soportaVistaProfesional: true,
    sesionSingular: 'Sesión',
    sesionPlural: 'Sesiones',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Artistas',
    profesionalSingularLabel: 'Artista',
    layoutMapa: 'estaciones_cards',
    iconName: 'PenTool',
    placeholderModelo: 'Artista tatuador asignado',
    socioLabel: 'Cliente VIP',
    previewSubtitulo: 'Estudio de Tatuajes • Agenda tu sesión',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 90,
    podioTituloDefault: 'Club de Clientes del Estudio',
    paseQrLabel: 'Pase de Acceso',
    reglasXpSugeridas: [
      {
        nombre: 'Sesión Completada',
        codigo_evento: 'sesion_completada',
        puntos: 150,
        descripcion: 'Por completar tu sesión de tatuaje o piercing',
      },
      {
        nombre: 'Puntualidad',
        codigo_evento: 'puntualidad',
        puntos: 30,
        descripcion: 'Llegada puntual a la cabina',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 250,
        descripcion: 'Por referir a un nuevo cliente al estudio',
      },
    ],
  },
  coworking: {
    key: 'coworking',
    label: 'Coworking & Oficinas',
    recursoSingular: 'Escritorio',
    recursoPlural: 'Escritorios / Salas',
    navRecursosLabel: 'Escritorios / Salas',
    profesionalLabel: 'Host',
    soportaVistaProfesional: true,
    sesionSingular: 'Reserva',
    sesionPlural: 'Reservas',
    clienteSingular: 'Miembro',
    clientePlural: 'Miembros',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Profesionales',
    profesionalSingularLabel: 'Profesional',
    layoutMapa: 'grid_puestos',
    iconName: 'Briefcase',
    placeholderModelo: 'Hot Desk / Sala Privada',
    socioLabel: 'Miembro Activo',
    previewSubtitulo: 'Coworking Hub • Reserva tu escritorio',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Comunidad de Miembros Activos',
    paseQrLabel: 'Pase de Acceso',
    reglasXpSugeridas: [
      {
        nombre: 'Reserva Completada',
        codigo_evento: 'reserva_completada',
        puntos: 100,
        descripcion: 'Por hacer check-in en tu escritorio o sala',
      },
      {
        nombre: 'Racha Semanal',
        codigo_evento: 'racha_semanal',
        puntos: 50,
        descripcion: 'Por reservar cada semana en el coworking',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar a un nuevo miembro',
      },
    ],
  },
  veterinaria: {
    key: 'veterinaria',
    label: 'Veterinaria & Pet Grooming',
    recursoSingular: 'Estación',
    recursoPlural: 'Estaciones / Consultorios',
    navRecursosLabel: 'Estaciones / Consultorios',
    profesionalLabel: 'Veterinario / Groomer',
    fichaLabel: 'Historia Clínica',
    soportaVistaProfesional: true,
    sesionSingular: 'Cita',
    sesionPlural: 'Citas',
    clienteSingular: 'Mascota / Dueño',
    clientePlural: 'Mascotas / Dueños',
    clientesPlural: 'Clientes / Dueños',
    clienteSingularLabel: 'Cliente / Dueño',
    profesionalesPlural: 'Veterinarios / Groomers',
    profesionalSingularLabel: 'Veterinario / Groomer',
    layoutMapa: 'estaciones_cards',
    iconName: 'PawPrint',
    placeholderModelo: 'Veterinario / Groomer asignado',
    socioLabel: 'Cliente Pet Club',
    previewSubtitulo: 'Clínica & Peluquería Canina • Agenda tu cita',
    experienciaPluralLabel: 'consultas realizadas',
    duracionDefaultMinutos: 45,
    podioTituloDefault: 'Club de Mascotas Frecuentes',
    paseQrLabel: 'Pase de Acceso',
    reglasXpSugeridas: [
      {
        nombre: 'Cita Completada',
        codigo_evento: 'cita_completada',
        puntos: 100,
        descripcion: 'Por asistir a consulta o baño programado',
      },
      {
        nombre: 'Control Preventivo',
        codigo_evento: 'control_preventivo',
        puntos: 60,
        descripcion: 'Por mantener al día controles y vacunas',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por recomendar la veterinaria',
      },
    ],
  },
  foto_audio: {
    key: 'foto_audio',
    label: 'Estudios Foto / Audio',
    recursoSingular: 'Sala',
    recursoPlural: 'Salas / Sets',
    navRecursosLabel: 'Salas / Sets',
    profesionalLabel: 'Productor',
    soportaVistaProfesional: true,
    sesionSingular: 'Bloque',
    sesionPlural: 'Horas / Bloques',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Profesionales',
    profesionalSingularLabel: 'Profesional',
    layoutMapa: 'estaciones_cards',
    iconName: 'Camera',
    placeholderModelo: 'Productor / Set Principal',
    socioLabel: 'Creador Activo',
    previewSubtitulo: 'Estudio Creativo • Reserva tu sala o set',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Creadores Frecuentes',
    paseQrLabel: 'Pase de Acceso',
    reglasXpSugeridas: [
      {
        nombre: 'Sesión de Estudio',
        codigo_evento: 'sesion_estudio',
        puntos: 120,
        descripcion: 'Por completar un bloque de grabación o fotos',
      },
      {
        nombre: 'Puntualidad',
        codigo_evento: 'puntualidad',
        puntos: 30,
        descripcion: 'Inicio puntual en el set',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar a otro productor o artista',
      },
    ],
  },
  detailing: {
    key: 'detailing',
    label: 'Detailing / Lavadero',
    recursoSingular: 'Bahía',
    recursoPlural: 'Bahías',
    navRecursosLabel: 'Bahías y Técnicos',
    profesionalLabel: 'Técnico',
    soportaVistaProfesional: true,
    sesionSingular: 'Turno',
    sesionPlural: 'Turnos',
    clienteSingular: 'Cliente',
    clientePlural: 'Clientes',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Profesionales',
    profesionalSingularLabel: 'Profesional',
    layoutMapa: 'estaciones_cards',
    iconName: 'Car',
    placeholderModelo: 'Técnico Detailer asignado',
    socioLabel: 'Cliente VIP',
    previewSubtitulo: 'Car Detailing & Spa • Agenda tu turno',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Club Auto Care',
    paseQrLabel: 'Pase de Acceso',
    reglasXpSugeridas: [
      {
        nombre: 'Servicio Completado',
        codigo_evento: 'servicio_completado',
        puntos: 100,
        descripcion: 'Por completar un lavado o detailing',
      },
      {
        nombre: 'Puntualidad',
        codigo_evento: 'puntualidad',
        puntos: 30,
        descripcion: 'Ingreso puntual a bahía',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por referir a otro conductor',
      },
    ],
  },
  restaurantes: {
    key: 'restaurantes',
    label: 'Restaurantes / Experiencias',
    recursoSingular: 'Mesa',
    recursoPlural: 'Mesas / Salones',
    navRecursosLabel: 'Mesas / Salones',
    profesionalLabel: 'Host',
    soportaVistaProfesional: true,
    sesionSingular: 'Reserva',
    sesionPlural: 'Reservas',
    clienteSingular: 'Comensal',
    clientePlural: 'Comensales',
    clientesPlural: 'Clientes',
    clienteSingularLabel: 'Cliente',
    profesionalesPlural: 'Profesionales',
    profesionalSingularLabel: 'Profesional',
    layoutMapa: 'grid_puestos',
    iconName: 'Utensils',
    placeholderModelo: 'Mesa Terraza / Salón VIP',
    socioLabel: 'Comensal VIP',
    previewSubtitulo: 'Experiencias Gastronómicas • Reserva tu mesa',
    experienciaPluralLabel: 'atenciones realizadas',
    duracionDefaultMinutos: 90,
    podioTituloDefault: 'Comensales Frecuentes',
    paseQrLabel: 'Pase de Reserva',
    reglasXpSugeridas: [
      {
        nombre: 'Reserva Asistida',
        codigo_evento: 'reserva_asistida',
        puntos: 100,
        descripcion: 'Por asistir a tu reserva gastronómica',
      },
      {
        nombre: 'Puntualidad',
        codigo_evento: 'puntualidad',
        puntos: 30,
        descripcion: 'Llegada puntual a la mesa',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar amigos a vivir la experiencia',
      },
    ],
  },
  academias: {
    key: 'academias',
    label: 'Academias / Tutorías',
    recursoSingular: 'Aula',
    recursoPlural: 'Aulas / Cupos',
    navRecursosLabel: 'Aulas / Cupos',
    profesionalLabel: 'Tutor',
    soportaVistaProfesional: true,
    sesionSingular: 'Clase',
    sesionPlural: 'Clases',
    clienteSingular: 'Estudiante',
    clientePlural: 'Estudiantes',
    clientesPlural: 'Estudiantes',
    clienteSingularLabel: 'Estudiante',
    profesionalesPlural: 'Tutores',
    profesionalSingularLabel: 'Tutor',
    layoutMapa: 'grid_puestos',
    iconName: 'GraduationCap',
    placeholderModelo: 'Tutor / Aula asignada',
    socioLabel: 'Estudiante Activo',
    previewSubtitulo: 'Academia & Tutorías • Reserva tu clase',
    experienciaPluralLabel: 'clases dictadas',
    duracionDefaultMinutos: 60,
    podioTituloDefault: 'Cuadro de Honor y Constancia',
    paseQrLabel: 'Pase de Acceso a Clase',
    reglasXpSugeridas: [
      {
        nombre: 'Clase Asistida',
        codigo_evento: 'clase_asistida',
        puntos: 100,
        descripcion: 'Por asistir a tu tutoría o clase',
      },
      {
        nombre: 'Racha Semanal',
        codigo_evento: 'racha_semanal',
        puntos: 50,
        descripcion: 'Por mantener asistencia semanal',
      },
      {
        nombre: 'Referidos',
        codigo_evento: 'referidos',
        puntos: 200,
        descripcion: 'Por invitar a un compañero de estudio',
      },
    ],
  },
}

export const VERTICAL_SEARCH_KEYWORDS: Record<VerticalConfigKey, string[]> = {
  spinning: ['spinning', 'ciclismo', 'cycling', 'indoor', 'bici', 'bicicleta', 'ciclo'],
  pilates_yoga: ['pilates', 'yoga', 'reformer', 'mat', 'meditacion', 'zen', 'stretching'],
  canchas: ['cancha', 'canchas', 'padel', 'tenis', 'futbol', 'sintetica', 'deportiva', 'deportes', 'squash'],
  gimnasio: ['gimnasio', 'gym', 'crossfit', 'fitness', 'pesas', 'funcional', 'musculacion', 'wod', 'entrenamiento'],
  belleza_spa: ['belleza', 'spa', 'barberia', 'barbero', 'salon', 'peluqueria', 'unas', 'manicure', 'pedicure', 'estetica', 'estilismo', 'estilista', 'masaje'],
  salud: ['salud', 'fisio', 'fisioterapia', 'medico', 'clinica', 'consultorio', 'terapia', 'odontologia', 'psicologia', 'nutricion', 'consulta', 'paciente'],
  servicios: ['servicio', 'servicios', 'otro', 'espacio', 'sala', 'estudio', 'reserva'],
  tatuajes: ['tatuaje', 'tatuajes', 'tattoo', 'piercing', 'ink', 'cabina', 'artista'],
  coworking: ['coworking', 'oficina', 'oficinas', 'escritorio', 'desk', 'hot desk', 'sala de juntas', 'reunion'],
  veterinaria: ['veterinaria', 'veterinario', 'mascota', 'mascotas', 'pet', 'grooming', 'peluqueria canina', 'perro', 'gato'],
  foto_audio: ['foto', 'fotografia', 'audio', 'podcast', 'estudio', 'grabacion', 'video', 'set', 'produccion', 'productor'],
  detailing: ['detailing', 'lavadero', 'autolavado', 'car wash', 'auto', 'carro', 'vehiculo', 'pulido', 'ceramico', 'bahia'],
  restaurantes: ['restaurante', 'restaurantes', 'mesa', 'mesas', 'experiencia', 'gastronomia', 'cena', 'bar', 'cafe', 'comensal'],
  academias: ['academia', 'academias', 'tutoria', 'tutorias', 'curso', 'clases', 'idioma', 'musica', 'aula', 'profesor', 'tutor', 'estudiante'],
}

function normalizeText(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isNombreIgualAVertical(
  nombreEmpresa?: string | null,
  verticalLabel?: string | null
): boolean {
  const normEmpresa = normalizeText(nombreEmpresa)
  const normVertical = normalizeText(verticalLabel)
  if (!normEmpresa || !normVertical) return false
  return normEmpresa === normVertical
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
    norm.includes('tatuaje') ||
    norm.includes('tattoo') ||
    norm.includes('piercing') ||
    norm.includes('ink')
  ) {
    return VERTICAL_CONFIGS.tatuajes
  }

  if (
    norm.includes('cowork') ||
    norm.includes('oficina') ||
    norm.includes('escritorio') ||
    norm.includes('hot desk')
  ) {
    return VERTICAL_CONFIGS.coworking
  }

  if (
    norm.includes('veterin') ||
    norm.includes('grooming') ||
    norm.includes('mascota') ||
    norm.includes('pet') ||
    norm.includes('canin')
  ) {
    return VERTICAL_CONFIGS.veterinaria
  }

  if (
    norm.includes('foto') ||
    norm.includes('audio') ||
    norm.includes('podcast') ||
    norm.includes('grabacion') ||
    norm.includes('produccion')
  ) {
    return VERTICAL_CONFIGS.foto_audio
  }

  if (
    norm.includes('detailing') ||
    norm.includes('lavadero') ||
    norm.includes('autolavado') ||
    norm.includes('car wash') ||
    norm.includes('bahia')
  ) {
    return VERTICAL_CONFIGS.detailing
  }

  if (
    norm.includes('restauran') ||
    norm.includes('gastronom') ||
    norm.includes('comensal') ||
    norm.includes('mesa')
  ) {
    return VERTICAL_CONFIGS.restaurantes
  }

  if (
    norm.includes('academ') ||
    norm.includes('tutor') ||
    norm.includes('aula') ||
    norm.includes('curso') ||
    norm.includes('estudiante')
  ) {
    return VERTICAL_CONFIGS.academias
  }

  if (
    norm.includes('barber') ||
    norm.includes('peluquer') ||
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
    norm.includes('odontolog') ||
    norm.includes('psicolog') ||
    norm.includes('nutricion')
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
  PenTool,
  Briefcase,
  PawPrint,
  Camera,
  Car,
  Utensils,
  GraduationCap,
}

export function getVerticalIcon(iconName: VerticalIconName): LucideIcon {
  return ICON_MAP[iconName] || Building2
}
