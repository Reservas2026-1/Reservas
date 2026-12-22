import React, { useState, useEffect, useMemo } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  Mail,
  Lock,
  User,
  Phone,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Building2,
  Sparkles,
  PartyPopper,
  Zap,
  Smartphone,
  ShieldCheck,
  Activity,
  Layers,
  LayoutGrid,
  Stethoscope,
  Scissors,
  Dumbbell,
  Check,
  ExternalLink,
  Copy,
  MapPin,
  Eye,
  EyeOff,
  Gift,
  Search,
  PenTool,
  Briefcase,
  PawPrint,
  Camera,
  Car,
  Utensils,
  GraduationCap,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useBranding } from '@/context/BrandingContext'
import { getVerticalConfig, getVerticalIcon, matchVerticalBySearch } from '@/config/verticalsConfig'
import { authService, type RegisterStudioResult } from '@/services/authService'
import type { Tables } from '@/types/database'

export interface AuthViewProps {
  onAuthSuccess: (userProfile: Tables<'perfiles'> | null) => void
  initialMode?: 'signin' | 'signup' | 'register-studio'
  initialRubro?: string
  onSkipToDemo?: (rol: 'cliente' | 'admin') => void
  onClose?: () => void
  onNavigateToStudioPortal?: (slugOrId: string) => void
}

export interface RubroInfo {
  id: string
  label: string
  shortLabel: string
  icon: React.ElementType
  defaultImage: string
  sampleTitle: string
  sampleSubtitle: string
}

export const RUBROS_CATALOG: RubroInfo[] = [
  {
    id: 'Spinning / Ciclismo indoor',
    label: 'Spinning / Ciclismo',
    shortLabel: 'Spinning',
    icon: Activity,
    defaultImage: '/Sppining.png',
    sampleTitle: 'Velox Cycle Club',
    sampleSubtitle: 'Sala indoor de alta potencia',
  },
  {
    id: 'Pilates / Yoga',
    label: 'Pilates / Yoga',
    shortLabel: 'Pilates & Yoga',
    icon: Layers,
    defaultImage: '/Pilates.png',
    sampleTitle: 'Zenith Pilates Studio',
    sampleSubtitle: 'Reformer & Mat con cupos exclusivos',
  },
  {
    id: 'Canchas Deportivas',
    label: 'Canchas Deportivas',
    shortLabel: 'Canchas',
    icon: LayoutGrid,
    defaultImage: '/Cancha.png',
    sampleTitle: 'Complejo Deportivo Elite',
    sampleSubtitle: 'Turnos de Pádel, Fútbol 5 y Tenis',
  },
  {
    id: 'Consultorio / Salud',
    label: 'Consultorio / Salud',
    shortLabel: 'Salud',
    icon: Stethoscope,
    defaultImage: '/Consulta_profesional.png',
    sampleTitle: 'Centro Médico & Fisioterapia',
    sampleSubtitle: 'Agendamiento y control de citas clínicas',
  },
  {
    id: 'Salón / Spa / Belleza',
    label: 'Salón / Spa / Belleza',
    shortLabel: 'Barberia',
    icon: Scissors,
    defaultImage: '/Salon-de-Belleza.png',
    sampleTitle: 'Luxe Beauty Lounge',
    sampleSubtitle: 'Estilismo, manicure y cuidado estético',
  },
  {
    id: 'Gimnasio / Fitness',
    label: 'Gimnasio / Fitness',
    shortLabel: 'Gimnasio',
    icon: Dumbbell,
    defaultImage: '/Gym.png',
    sampleTitle: 'Ironbox Fitness Center',
    sampleSubtitle: 'Musculación, WODs y pases libres',
  },
  {
    id: 'Tatuajes & Piercing',
    label: 'Tatuajes & Piercing',
    shortLabel: 'Tatuajes',
    icon: PenTool,
    defaultImage: '/Salon-de-Belleza.png',
    sampleTitle: 'InkHouse Tattoo Studio',
    sampleSubtitle: 'Cabinas privadas y agenda por artista',
  },
  {
    id: 'Coworking & Oficinas',
    label: 'Coworking & Oficinas',
    shortLabel: 'Coworking',
    icon: Briefcase,
    defaultImage: '/LaptopMobil.png',
    sampleTitle: 'WorkHub Coworking',
    sampleSubtitle: 'Escritorios compartidos y salas de juntas',
  },
  {
    id: 'Veterinaria & Pet Grooming',
    label: 'Veterinaria & Pet Grooming',
    shortLabel: 'Veterinaria',
    icon: PawPrint,
    defaultImage: '/Consulta_profesional.png',
    sampleTitle: 'PetCare Veterinaria & Spa',
    sampleSubtitle: 'Consultorios clínicos y peluquería canina',
  },
  {
    id: 'Estudios Foto / Audio',
    label: 'Estudios Foto / Audio',
    shortLabel: 'Foto / Audio',
    icon: Camera,
    defaultImage: '/Sppining.png',
    sampleTitle: 'Frame & Sound Studio',
    sampleSubtitle: 'Sets fotográficos, podcast y salas de grabación',
  },
  {
    id: 'Detailing / Lavadero',
    label: 'Detailing / Lavadero',
    shortLabel: 'Detailing',
    icon: Car,
    defaultImage: '/Cancha.png',
    sampleTitle: 'Apex Car Detailing',
    sampleSubtitle: 'Bahías de lavado, pulido y protección cerámica',
  },
  {
    id: 'Restaurantes / Experiencias',
    label: 'Restaurantes / Experiencias',
    shortLabel: 'Restaurantes',
    icon: Utensils,
    defaultImage: '/Salon-de-Belleza.png',
    sampleTitle: 'Bistro & Mesa Privada',
    sampleSubtitle: 'Reservas de mesas, salones y catas exclusivas',
  },
  {
    id: 'Academias / Tutorías',
    label: 'Academias / Tutorías',
    shortLabel: 'Academias',
    icon: GraduationCap,
    defaultImage: '/Pilates.png',
    sampleTitle: 'Academia Nova Learning',
    sampleSubtitle: 'Aulas, tutorías personalizadas y cupos',
  },
  {
    id: 'Otro',
    label: 'Otro',
    shortLabel: 'Servicios',
    icon: Building2,
    defaultImage: '/Sppining.png',
    sampleTitle: 'Reserly Studio Hub',
    sampleSubtitle: 'Reservas inteligentes para cualquier espacio',
  },
]

function mapInitialRubro(rubro?: string): RubroInfo {
  if (!rubro) return RUBROS_CATALOG[0]
  const lower = rubro.toLowerCase()
  if (lower.includes('spin') || lower.includes('ciclis')) return RUBROS_CATALOG[0]
  if (lower.includes('pilat') || lower.includes('yoga') || lower.includes('medita')) return RUBROS_CATALOG[1]
  if (lower.includes('cancha') || lower.includes('padel') || lower.includes('futbol') || lower.includes('deport')) return RUBROS_CATALOG[2]
  if (lower.includes('consultorio') || lower.includes('salud') || lower.includes('medic') || lower.includes('terap') || lower.includes('odont') || lower.includes('psicolog') || lower.includes('fisio')) return RUBROS_CATALOG[3]
  if (lower.includes('belleza') || lower.includes('salon') || lower.includes('spa') || lower.includes('barber')) return RUBROS_CATALOG[4]
  if (lower.includes('gimnas') || lower.includes('gym') || lower.includes('fitness') || lower.includes('crossfit')) return RUBROS_CATALOG[5]
  if (lower.includes('tatu') || lower.includes('tattoo') || lower.includes('piercing')) return RUBROS_CATALOG[6]
  if (lower.includes('cowork') || lower.includes('oficina') || lower.includes('escritorio')) return RUBROS_CATALOG[7]
  if (lower.includes('veterin') || lower.includes('mascota') || lower.includes('pet') || lower.includes('grooming')) return RUBROS_CATALOG[8]
  if (lower.includes('foto') || lower.includes('audio') || lower.includes('podcast') || lower.includes('grabacion')) return RUBROS_CATALOG[9]
  if (lower.includes('detail') || lower.includes('lavadero') || lower.includes('autolavado') || lower.includes('car wash')) return RUBROS_CATALOG[10]
  if (lower.includes('restaur') || lower.includes('gastronom') || lower.includes('mesa')) return RUBROS_CATALOG[11]
  if (lower.includes('academ') || lower.includes('tutor') || lower.includes('aula') || lower.includes('curso')) return RUBROS_CATALOG[12]
  return RUBROS_CATALOG[RUBROS_CATALOG.length - 1]
}

export const AuthView: React.FC<AuthViewProps> = ({
  onAuthSuccess,
  initialMode = 'signin',
  initialRubro,
  onSkipToDemo,
  onClose,
  onNavigateToStudioPortal,
}) => {
  const {
    isSingleTenant,
    empresaId,
    studioName,
    estudioActivo,
    setEstudioActivo,
    setStudioName,
    setCustomPrimaryColor,
    setPortadaUrl,
  } = useBranding()

  const isNative = Capacitor.isNativePlatform()

  // Modo principal: 'signin' | 'signup' | 'register-studio'
  const [mode, setMode] = useState<'signin' | 'signup' | 'register-studio'>(
    isSingleTenant && initialMode === 'register-studio' ? 'signin' : initialMode
  )

  // Paso del flujo "Crear Estudio": 1 = Tu Negocio, 2 = Datos de Administrador, 3 = Felicitaciones
  const [studioStep, setStudioStep] = useState<1 | 2 | 3>(1)

  // Estados de carga y mensajes
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Visibilidad de contraseñas
  const [showPassword, setShowPassword] = useState(false)
  const [showAdminPassword, setShowAdminPassword] = useState(false)

  // Campos de formulario para Alumno / Sesión
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombreCompleto, setNombreCompleto] = useState('')

  // Campos de formulario para Crear Estudio
  const [nombreNegocio, setNombreNegocio] = useState('')
  const [studioNameError, setStudioNameError] = useState<string | null>(null)
  const [checkingStudioName, setCheckingStudioName] = useState(false)
  const [selectedRubro, setSelectedRubro] = useState<RubroInfo>(() => mapInitialRubro(initialRubro))
  const [rubroSearch, setRubroSearch] = useState('')
  const [nombreAdmin, setNombreAdmin] = useState('')
  const [telefono, setTelefono] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')

  // Datos del estudio recién creado (para la pantalla de felicitaciones)
  const [createdStudioResult, setCreatedStudioResult] = useState<RegisterStudioResult | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  // Sincronizar modo inicial si cambia prop
  useEffect(() => {
    if (initialMode) {
      setMode(isSingleTenant && initialMode === 'register-studio' ? 'signin' : initialMode)
      setErrorMessage(null)
      setSuccessMessage(null)
    }
  }, [initialMode, isSingleTenant])

  useEffect(() => {
    if (initialRubro) {
      setSelectedRubro(mapInitialRubro(initialRubro))
    }
  }, [initialRubro])

  // Portada activa en la previsualización móvil
  const previewPortada = useMemo(() => {
    return selectedRubro.defaultImage
  }, [selectedRubro])

  const filteredRubros = useMemo(() => {
    return RUBROS_CATALOG.filter((rubro) => matchVerticalBySearch(rubro.id, rubroSearch))
  }, [rubroSearch])

  const vertical = useMemo(() => getVerticalConfig(selectedRubro.id), [selectedRubro.id])
  const VerticalIcon = getVerticalIcon(vertical.iconName)

  // Handler: Iniciar Sesión con Correo y Contraseña
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)

    if (!email.trim() || !password) {
      setErrorMessage('Por favor ingresa tu correo y contraseña')
      return
    }

    setLoading(true)
    try {
      const res = await authService.signIn({
        email: email.trim(),
        password,
      })

      if (res.error) {
        setErrorMessage(res.error)
      } else {
        setSuccessMessage('¡Inicio de sesión exitoso! Redirigiendo...')
        setTimeout(() => {
          onAuthSuccess(res.data?.perfil || null)
        }, 400)
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error al conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  // Handler: Iniciar Sesión con Google OAuth
  const handleGoogleSignIn = async () => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setLoading(true)
    try {
      const res = await authService.signInWithGoogle()
      if (res.error) {
        setErrorMessage(
          res.error.message ||
          'Inicio con Google en configuración. Usa tu correo y contraseña por ahora.'
        )
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Inicio con Google en configuración. Usa tu correo y contraseña por ahora.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Handler: Registro Simplificado de Alumno (3 campos)
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)

    if (!nombreCompleto.trim()) {
      setErrorMessage('Por favor ingresa tu nombre completo')
      return
    }
    if (!email.trim()) {
      setErrorMessage('Por favor ingresa un correo electrónico válido')
      return
    }
    if (password.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres')
      return
    }

    setLoading(true)
    try {
      const res = await authService.signUp({
        email: email.trim(),
        password,
        nombreCompleto: nombreCompleto.trim(),
        empresaId: isSingleTenant && empresaId ? empresaId : undefined,
        rol: 'cliente',
      })

      if (res.error) {
        setErrorMessage(res.error)
      } else {
        const signInRes = await authService.signIn({ email: email.trim(), password })
        const perfil = signInRes.data?.perfil || res.data?.perfil
        if (perfil) {
          setSuccessMessage('¡Cuenta creada con éxito! Redirigiendo a tus reservas...')
          setTimeout(() => {
            onAuthSuccess(perfil)
          }, 400)
        } else {
          setSuccessMessage('¡Cuenta creada con éxito! Ya puedes iniciar sesión.')
          setMode('signin')
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error inesperado durante el registro')
    } finally {
      setLoading(false)
    }
  }

  // Handler: Validación y avance al Paso 2 de Crear Estudio
  const handleContinueToStep2 = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setStudioNameError(null)

    if (!nombreNegocio.trim()) {
      setStudioNameError('Por favor ingresa el nombre de tu estudio o negocio')
      setErrorMessage('Por favor ingresa el nombre de tu estudio o negocio')
      return
    }

    setCheckingStudioName(true)
    try {
      const res = await authService.verificarNombreEstudioDisponible(nombreNegocio.trim())
      if (!res.data) {
        setStudioNameError(
          res.error || 'Ya existe un estudio registrado con ese nombre. Por favor elige otro.'
        )
        return
      }
      setStudioStep(2)
    } catch (err) {
      setStudioNameError(
        err instanceof Error ? err.message : 'Error al verificar disponibilidad del nombre del estudio.'
      )
    } finally {
      setCheckingStudioName(false)
    }
  }

  // Handler: Lanzar Estudio con Administrador (Paso 2)
  const handleFinalizeStudio = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)

    if (!nombreAdmin.trim()) {
      setErrorMessage('Por favor ingresa tu nombre completo')
      return
    }
    if (!adminEmail.trim()) {
      setErrorMessage('Por favor ingresa un correo profesional válido')
      return
    }
    if (adminPassword.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres')
      return
    }

    setLoading(true)
    try {
      const formattedPhone = telefono.trim()
        ? telefono.trim().startsWith('+')
          ? telefono.trim()
          : `+57 ${telefono.trim()}`
        : null

      const res = await authService.registerStudio({
        nombreNegocio: nombreNegocio.trim(),
        tipoNegocio: selectedRubro.id,
        nombreAdmin: nombreAdmin.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
        telefono: formattedPhone,
        color_primario: '#C8102E',
        color_secundario: '#a80d26',
        portada_url: selectedRubro.defaultImage,
      })

      if (res.error || !res.data) {
        setErrorMessage(res.error || 'Error al crear el estudio')
        setLoading(false)
        return
      }

      // Sincronizar contexto de Branding
      setCreatedStudioResult(res.data)
      setStudioName(res.data.empresa.nombre)
      setCustomPrimaryColor('#C8102E')
      setPortadaUrl(selectedRubro.defaultImage)

      setEstudioActivo({
        id: res.data.empresa.id,
        nombre: res.data.empresa.nombre,
        slug: res.data.empresa.slug,
        tipo_negocio: res.data.empresa.tipo_negocio,
        logo_url: res.data.empresa.logo_url,
        portada_url: res.data.empresa.portada_url,
        color_primario: res.data.empresa.color_primario,
        color_secundario: res.data.empresa.color_secundario,
        direccion: res.data.empresa.direccion,
        telefono: res.data.empresa.telefono,
        email: res.data.empresa.email,
        capacidad_sala: res.data.empresa.capacidad_sala || 15,
        activo: true,
      })

      setStudioStep(3)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error inesperado al registrar el estudio')
    } finally {
      setLoading(false)
    }
  }

  // Copiar link de estudio al portapapeles con respaldo textarea para http://localhost
  const handleCopyStudioLink = async () => {
    if (!createdStudioResult?.empresa?.slug) return
    const url = `${window.location.origin}/?estudio=${createdStudioResult.empresa.slug}`
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url)
      } else {
        throw new Error('Clipboard API unavailable')
      }
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = url
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      textarea.style.top = '0'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      try {
        document.execCommand('copy')
      } catch {
        // Ignorar si el navegador bloquea execCommand
      }
      document.body.removeChild(textarea)
    }
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  return (
    <div className="min-h-screen w-full bg-white grid grid-cols-1 lg:grid-cols-2">
      {/* =========================================================================
          COLUMNA IZQUIERDA: Formulario Centrado, Pasos y Autenticación
      ========================================================================= */}
      <div className="w-full flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-8 xl:py-10 relative bg-white">
        {/* Botón Volver discreto arriba a la izquierda (solo web) */}
        {!isNative && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20 text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 font-medium transition-colors cursor-pointer"
          >
            <span>← Volver</span>
          </button>
        )}

        <div className="w-full max-w-md mx-auto pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* =====================================================================
              LOGO RESERLY CENTRADO Y GRANDE ARRIBA (en todos los modos)
          ===================================================================== */}
          <div className="flex items-center justify-center gap-3.5 mb-7 sm:mb-9">
            <img
              src="/Logo_sin_fondo.png"
              alt="Reserly"
              className="w-16 h-16 sm:w-20 sm:h-20 lg:w-22 lg:h-22 object-contain shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
            <span className="text-4xl sm:text-5xl lg:text-[3.25rem] font-black tracking-tight text-slate-900 leading-none">
              Reser<span className="text-[#C8102E]">ly</span><span className="text-[#C8102E]">.</span>
            </span>
          </div>

          {/* =====================================================================
              CASO: PANTALLA DE FELICITACIONES (Paso 3 completado de Crear Estudio)
          ===================================================================== */}
          {mode === 'register-studio' && studioStep === 3 && createdStudioResult && (
            <div className="py-4 space-y-6 text-center animate-in fade-in zoom-in-95 duration-300">
              <div className="relative inline-flex items-center justify-center mx-auto">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center text-white shadow-xl shadow-[#C8102E]/20 bg-[#C8102E]">
                  <PartyPopper className="w-10 h-10 animate-bounce" />
                </div>
                <div className="absolute -top-1 -right-1 bg-amber-400 text-amber-950 p-1.5 rounded-full shadow-md">
                  <Sparkles className="w-4 h-4" />
                </div>
              </div>

              <div className="space-y-2">
                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-bold px-3 py-1 text-xs">
                  ¡Estudio Creado Exitosamente!
                </Badge>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  ¡Bienvenido a Reserly, {createdStudioResult.empresa.nombre}!
                </h1>
                <p className="text-sm text-slate-500 max-w-sm mx-auto">
                  Tu plataforma exclusiva de reservas y gestión ya está activa con 30 días de prueba gratis.
                </p>
              </div>

              {/* Tarjeta de enlace público */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-left space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium">Enlace público de tu estudio:</span>
                  <span className="text-[11px] font-mono bg-white px-2 py-0.5 rounded-md border border-slate-200">
                    {selectedRubro.shortLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono text-xs text-slate-900 truncate select-all">
                    {typeof window !== 'undefined' ? window.location.origin : 'https://reserly.app'}/?estudio={createdStudioResult.empresa.slug}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyStudioLink}
                    className="shrink-0 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Botones de acción directa */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onAuthSuccess(createdStudioResult.perfil)}
                  className="w-full h-11 rounded-full bg-[#C8102E] hover:bg-[#a80d26] text-white font-semibold text-sm shadow-md shadow-[#C8102E]/20 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Ir a mi Panel</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onNavigateToStudioPortal && createdStudioResult.empresa.slug) {
                      onNavigateToStudioPortal(createdStudioResult.empresa.slug)
                    } else {
                      onAuthSuccess(createdStudioResult.perfil)
                    }
                  }}
                  className="w-full h-11 rounded-full border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Ver mi Página</span>
                </button>
              </div>
            </div>
          )}

          {/* =====================================================================
              CASO: FORMULARIOS ACTIVOS (Iniciar Sesión, Soy Alumno, Crear Estudio)
          ===================================================================== */}
          {!(mode === 'register-studio' && studioStep === 3) && (
            <div className="space-y-5">
              {/* Mensajes de Alerta y Éxito */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* =================================================================
                  VISTA 1: INICIAR SESIÓN (signin, Web y Móvil)
              ================================================================= */}
              {mode === 'signin' && (
                <div className="space-y-5 animate-in fade-in duration-200">
                  <div className="text-center">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-center text-slate-900">
                      Bienvenido de nuevo
                    </h1>
                    <p className="text-sm text-slate-500 text-center mt-1 mb-6">
                      Accede a tu cuenta para gestionar tus reservas.
                    </p>
                  </div>

                  <form onSubmit={handleSignIn} className="space-y-4">
                    {/* Correo */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        Correo Electrónico
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <Input
                          type="email"
                          required
                          placeholder="tu@correo.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10"
                        />
                      </div>
                    </div>

                    {/* Contraseña */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700">
                          Contraseña
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMessage(null)
                            setSuccessMessage(
                              'Si necesitas restablecer tu contraseña, contacta al administrador de tu estudio o a soporte@reserly.app'
                            )
                          }}
                          className="text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                        >
                          ¿Olvidaste tu contraseña?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <Input
                          type={showPassword ? 'text' : 'password'}
                          required
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10 pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Botón Ingresar rojo píldora ancho completo */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-full py-3.5 bg-[#C8102E] hover:bg-[#a80d26] text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Ingresando...</span>
                        </>
                      ) : (
                        <span>Ingresar</span>
                      )}
                    </button>
                  </form>

                  {/* Separador */}
                  <div className="relative flex items-center justify-center my-4">
                    <div className="border-t border-slate-200 w-full" />
                    <span className="bg-white px-3 text-xs text-slate-400 absolute">
                      o continúa con
                    </span>
                  </div>

                  {/* Botón Google */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    className="w-full rounded-full border border-slate-200 bg-white hover:bg-slate-50 py-3 font-medium text-sm flex items-center justify-center gap-2.5 text-slate-700 transition-colors shadow-sm cursor-pointer"
                  >
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Google</span>
                  </button>

                  {/* Pie de Iniciar Sesión */}
                  <div className="pt-2 text-center text-xs text-slate-500 space-y-2">
                    <p>
                      ¿No tienes cuenta?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup')
                          setErrorMessage(null)
                          setSuccessMessage(null)
                        }}
                        className="font-bold text-[#C8102E] hover:underline cursor-pointer"
                      >
                        Regístrate
                      </button>
                    </p>

                    {onSkipToDemo && (
                      <div className="pt-1 flex items-center justify-center gap-2 text-slate-400">
                        <button
                          type="button"
                          onClick={() => onSkipToDemo('cliente')}
                          className="hover:text-slate-700 transition-colors font-medium cursor-pointer"
                        >
                          Demo Alumno
                        </button>
                        <span>•</span>
                        <button
                          type="button"
                          onClick={() => onSkipToDemo('admin')}
                          className="hover:text-slate-700 transition-colors font-medium cursor-pointer"
                        >
                          Demo Admin
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* =================================================================
                  VISTAS 2 Y 3: REGISTRO (Soy Alumno y Soy Estudio, Web y Móvil)
              ================================================================= */}
              {mode !== 'signin' && (
                <div className="space-y-4 animate-in fade-in duration-200">
                  {/* Barra de progreso superior en Soy Estudio (debajo del logo, antes del switcher) */}
                  {mode === 'register-studio' && (
                    <div className="space-y-1.5 mb-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>
                          {studioStep === 1
                            ? 'Paso 1 de 2 · Tu Negocio'
                            : 'Paso 2 de 2 · Datos de Administrador'}
                        </span>
                        <span className="font-bold text-[#C8102E]">
                          {studioStep === 1 ? '50%' : '100%'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full bg-[#C8102E] transition-all duration-300 ${studioStep === 1 ? 'w-1/2' : 'w-full'
                            }`}
                        />
                      </div>
                    </div>
                  )}

                  {/* Título centrado */}
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-center text-slate-900 mb-4">
                    Comienza ahora
                  </h1>

                  {/* Switcher tipo píldora ancho completo */}
                  <div
                    className={`w-full bg-slate-100 p-1 rounded-full ${isSingleTenant ? 'grid grid-cols-1' : 'grid grid-cols-2'
                      } mb-6 border border-slate-200/80`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup')
                        setErrorMessage(null)
                        setSuccessMessage(null)
                      }}
                      className={`py-2 text-xs text-center transition-all cursor-pointer ${mode === 'signup'
                        ? 'bg-white text-slate-900 font-semibold rounded-full shadow-sm'
                        : 'text-slate-500 font-medium hover:text-slate-900'
                        }`}
                    >
                      Soy Alumno
                    </button>
                    {!isSingleTenant && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register-studio')
                          setStudioStep(1)
                          setErrorMessage(null)
                          setSuccessMessage(null)
                        }}
                        className={`py-2 text-xs text-center transition-all cursor-pointer ${mode === 'register-studio'
                          ? 'bg-white text-slate-900 font-semibold rounded-full shadow-sm'
                          : 'text-slate-500 font-medium hover:text-slate-900'
                          }`}
                      >
                        Soy Estudio
                      </button>
                    )}
                  </div>

                  {/* =============================================================
                      SUBVISTA: SOY ALUMNO
                  ============================================================= */}
                  {mode === 'signup' && (
                    <div className="space-y-4">
                      <p className="text-sm font-semibold text-slate-700 mb-4 text-center sm:text-left">
                        Crea tu cuenta
                      </p>

                      {isSingleTenant && (
                        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-[#C8102E] shrink-0" />
                          <span className="text-slate-600">
                            Inscribiéndote en:{' '}
                            <strong className="text-slate-900">
                              {studioName || estudioActivo?.nombre || 'Estudio Oficial'}
                            </strong>
                          </span>
                        </div>
                      )}

                      <form onSubmit={handleSignUp} className="space-y-4">
                        {/* Campo 1: Nombre Completo */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Nombre Completo *
                          </label>
                          <div className="relative">
                            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <Input
                              type="text"
                              required
                              placeholder="Ej. Sofía Valderrama"
                              value={nombreCompleto}
                              onChange={(e) => setNombreCompleto(e.target.value)}
                              className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10"
                            />
                          </div>
                        </div>

                        {/* Campo 2: Correo Electrónico */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Correo Electrónico *
                          </label>
                          <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <Input
                              type="email"
                              required
                              placeholder="alumno@correo.com"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10"
                            />
                          </div>
                        </div>

                        {/* Campo 3: Contraseña */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Contraseña *
                          </label>
                          <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <Input
                              type={showPassword ? 'text' : 'password'}
                              required
                              placeholder="Mínimo 6 caracteres"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10 pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Botón rojo píldora Crear Cuenta de Alumno */}
                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full rounded-full py-3.5 bg-[#C8102E] hover:bg-[#a80d26] text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
                        >
                          {loading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Creando cuenta...</span>
                            </>
                          ) : (
                            <span>Crear Cuenta de Alumno</span>
                          )}
                        </button>
                      </form>

                      {/* Separador */}
                      <div className="relative flex items-center justify-center my-4">
                        <div className="border-t border-slate-200 w-full" />
                        <span className="bg-white px-3 text-xs text-slate-400 absolute">
                          o regístrate con
                        </span>
                      </div>

                      {/* Botón Google */}
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={loading}
                        className="w-full rounded-full border border-slate-200 bg-white hover:bg-slate-50 py-3 font-medium text-sm flex items-center justify-center gap-2.5 text-slate-700 shadow-sm transition-colors cursor-pointer"
                      >
                        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                        <span>Google</span>
                      </button>

                      {/* Pie de Registro Alumno */}
                      <div className="pt-2 text-center text-xs text-slate-500">
                        ¿Ya tienes cuenta?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('signin')
                            setErrorMessage(null)
                            setSuccessMessage(null)
                          }}
                          className="font-bold text-[#C8102E] hover:underline cursor-pointer"
                        >
                          Inicia sesión
                        </button>
                      </div>
                    </div>
                  )}

                  {/* =============================================================
                      SUBVISTA: SOY ESTUDIO (Wizard en 2 pasos)
                  ============================================================= */}
                  {mode === 'register-studio' && (
                    <div className="space-y-4">
                      {/* Paso 1: Tu Negocio */}
                      {studioStep === 1 && (
                        <form onSubmit={handleContinueToStep2} className="space-y-4 animate-in fade-in duration-200">
                          <div>
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                              Crea tu Estudio
                            </h2>
                            <p className="text-sm text-slate-500 mt-1 mb-4">
                              Configura tu espacio en menos de 2 minutos
                            </p>
                          </div>

                          {/* Nombre del Estudio */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700">
                              Nombre del Estudio o Negocio *
                            </label>
                            <div className="relative">
                              <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                              <Input
                                type="text"
                                required
                                placeholder="Ej. Studio Velox"
                                value={nombreNegocio}
                                onChange={(e) => {
                                  setNombreNegocio(e.target.value)
                                  if (studioNameError) setStudioNameError(null)
                                }}
                                className={`bg-slate-50 border ${studioNameError
                                  ? 'border-red-400 focus:border-red-500'
                                  : 'border-slate-200 focus:border-[#C8102E]'
                                  } focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10`}
                              />
                            </div>
                            {studioNameError && (
                              <p className="text-xs text-red-600 font-medium flex items-center gap-1.5 mt-1">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{studioNameError}</span>
                              </p>
                            )}
                          </div>

                          {/* Grid de tarjetas: Disciplina Principal */}
                          <div className="space-y-2">
                            <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                              <span>Disciplina Principal *</span>
                              <span className="text-[11px] font-medium text-slate-500">
                                {selectedRubro.shortLabel}
                              </span>
                            </label>
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                              <Input
                                type="text"
                                value={rubroSearch}
                                onChange={(e) => setRubroSearch(e.target.value)}
                                placeholder="Filtra o busca tu negocio (ej. Pádel, CrossFit, Barbería, Fisio)..."
                                className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-9 text-xs pl-8 pr-7"
                              />
                              {rubroSearch && (
                                <button
                                  type="button"
                                  onClick={() => setRubroSearch('')}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                                  aria-label="Limpiar búsqueda"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                            {filteredRubros.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-500">
                                No encontramos coincidencias para "{rubroSearch}". Prueba con otro término o selecciona{' '}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRubro(RUBROS_CATALOG[RUBROS_CATALOG.length - 1])
                                    setRubroSearch('')
                                  }}
                                  className="font-semibold text-[#C8102E] underline cursor-pointer"
                                >
                                  Servicios
                                </button>
                                .
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {filteredRubros.map((rubro) => {
                                  const Icon = rubro.icon
                                  const isSelected = selectedRubro.id === rubro.id
                                  return (
                                    <button
                                      key={rubro.id}
                                      type="button"
                                      onClick={() => setSelectedRubro(rubro)}
                                      className={`p-2.5 rounded-xl text-left transition-all cursor-pointer flex flex-col gap-1.5 ${isSelected
                                        ? 'border-2 border-[#C8102E] bg-rose-50/60 text-[#C8102E] font-semibold'
                                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                    >
                                      <div className="flex items-center justify-between">
                                        <Icon
                                          className={`w-4 h-4 ${isSelected ? 'text-[#C8102E]' : 'text-slate-400'
                                            }`}
                                        />
                                        {isSelected && (
                                          <span className="w-2 h-2 rounded-full bg-[#C8102E]" />
                                        )}
                                      </div>
                                      <span className="text-xs truncate">{rubro.shortLabel}</span>
                                    </button>
                                  )
                                })}
                              </div>
                            )}
                          </div>

                          {/* Botón rojo píldora Siguiente paso */}
                          <button
                            type="submit"
                            disabled={checkingStudioName}
                            className="w-full rounded-full py-3.5 bg-[#C8102E] hover:bg-[#a80d26] text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5 mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {checkingStudioName ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Verificando disponibilidad...</span>
                              </>
                            ) : (
                              <span>Siguiente paso →</span>
                            )}
                          </button>

                          <div className="pt-2 text-center text-xs text-slate-500">
                            ¿Ya registraste tu negocio?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setMode('signin')
                                setErrorMessage(null)
                                setSuccessMessage(null)
                              }}
                              className="font-bold text-[#C8102E] hover:underline cursor-pointer"
                            >
                              Inicia sesión
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Paso 2: Datos de Administrador */}
                      {studioStep === 2 && (
                        <form onSubmit={handleFinalizeStudio} className="space-y-4 animate-in fade-in duration-200">
                          <div>
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                              Cuenta Administradora
                            </h2>
                            <p className="text-sm text-slate-500 mt-1 mb-4">
                              Tus datos de acceso y contacto
                            </p>
                          </div>

                          {/* Campo 1: Nombre Completo */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700">
                              Nombre Completo *
                            </label>
                            <div className="relative">
                              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                              <Input
                                type="text"
                                required
                                placeholder="Ej. Sofía Valderrama"
                                value={nombreAdmin}
                                onChange={(e) => setNombreAdmin(e.target.value)}
                                className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10"
                              />
                            </div>
                          </div>

                          {/* Campo 2: Teléfono / WhatsApp con prefijo visual +57 */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700">
                              Teléfono / WhatsApp
                            </label>
                            <div className="relative flex items-center">
                              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-xs font-bold text-slate-600 pointer-events-none border-r border-slate-200 pr-2.5">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                <span>+57</span>
                              </div>
                              <Input
                                type="tel"
                                placeholder="300 123 4567"
                                value={telefono}
                                onChange={(e) => setTelefono(e.target.value)}
                                className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-20"
                              />
                            </div>
                          </div>

                          {/* Campo 3: Correo Profesional */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700">
                              Correo Profesional *
                            </label>
                            <div className="relative">
                              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                              <Input
                                type="email"
                                required
                                placeholder="admin@tuestudio.com"
                                value={adminEmail}
                                onChange={(e) => setAdminEmail(e.target.value)}
                                className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10"
                              />
                            </div>
                          </div>

                          {/* Campo 4: Contraseña Segura */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700">
                              Contraseña Segura *
                            </label>
                            <div className="relative">
                              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                              <Input
                                type={showAdminPassword ? 'text' : 'password'}
                                required
                                placeholder="Mínimo 6 caracteres"
                                value={adminPassword}
                                onChange={(e) => setAdminPassword(e.target.value)}
                                className="bg-slate-50 border border-slate-200 focus:border-[#C8102E] focus:bg-white focus-visible:ring-0 rounded-xl h-12 text-sm pl-10 pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowAdminPassword(!showAdminPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                              >
                                {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          {/* Banner: Incluye 30 días de prueba gratis */}
                          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-xs flex items-center gap-2">
                            <Gift className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              <strong>Incluye 30 días de prueba gratis.</strong> Sin cobros inmediatos ni tarjeta de crédito requerida.
                            </span>
                          </div>

                          {/* Botón rojo píldora Lanzar mi Estudio */}
                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-full py-3.5 bg-[#C8102E] hover:bg-[#a80d26] text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 mt-1"
                          >
                            {loading ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Lanzando tu estudio...</span>
                              </>
                            ) : (
                              <span>Lanzar mi Estudio</span>
                            )}
                          </button>

                          {/* Enlace para volver al paso 1 */}
                          <div className="pt-2 text-center text-xs">
                            <button
                              type="button"
                              onClick={() => setStudioStep(1)}
                              className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                            >
                              ← Volver al paso anterior
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer simple de seguridad */}
        <div className="w-full max-w-md mx-auto pt-6 text-center text-[11px] text-slate-400 flex items-center justify-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Plataforma protegida con cifrado SSL y Supabase Row Level Security</span>
        </div>
      </div>

      {/* =========================================================================
          COLUMNA DERECHA: Vista Previa en Vivo y Beneficios Clave (Desktop únicamente)
      ========================================================================= */}
      {!isNative && (
        <div className="hidden lg:flex flex-col justify-center items-center bg-slate-950 text-white px-8 py-6 xl:py-10 border-l border-slate-800 relative overflow-x-clip">
          {/* Glow de fondo decorativo */}
          <div
            className="absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-20 pointer-events-none transition-colors duration-500"
            style={{ backgroundColor: '#C8102E' }}
          />

          <div className="w-full max-w-md mx-auto flex flex-col justify-between my-auto relative z-10">
            {/* Encabezado del Mockup */}
            <div className="space-y-1.5 mb-3 xl:mb-5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Vista Previa en Vivo</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Así experimentarán tus clientes tu marca
              </h2>
              <p className="text-xs text-slate-400">
                Los cambios de nombre, color y portada se reflejan de inmediato en tu portal y app móvil.
              </p>
            </div>

            {/* Mockup Realista de Smartphone Moderno */}
            <div className="relative z-10 w-full max-w-[300px] xl:max-w-[330px] mx-auto my-auto py-1">
              <div className="relative mx-auto w-full rounded-[38px] border-[7px] border-slate-900 bg-slate-950 p-2.5 xl:p-3.5 shadow-2xl shadow-slate-900/60">
                {/* Dynamic Island / Notch */}
                <div className="absolute top-4.5 left-1/2 -translate-x-1/2 w-24 h-4 bg-slate-900 rounded-full z-30 flex items-center justify-end px-2">
                  <div className="w-2 h-2 rounded-full bg-slate-800" />
                </div>

                {/* Pantalla Interna del Celular */}
                <div className="relative h-[450px] xl:h-[520px] rounded-[28px] bg-slate-950 text-white overflow-hidden flex flex-col justify-between select-none border border-slate-800/80">
                  {/* Sección Superior: Banner de Portada más amplio + Barra de Estado + Logo Superpuesto */}
                  <div className="relative">
                    {/* Banner de Portada Superior */}
                    <div className="relative h-44 xl:h-56 w-full bg-slate-900 overflow-hidden">
                      <img
                        src={previewPortada}
                        alt="Portada del estudio en móvil"
                        className="w-full h-full object-cover object-center opacity-95 transition-all duration-300"
                        onError={(e) => {
                          e.currentTarget.src = selectedRubro.defaultImage
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-black/55" />

                      {/* Barra de Estado del Móvil (debajo del notch) */}
                      <div className="relative z-20 flex items-center justify-between text-[10px] font-mono text-white/90 px-4 pt-2.5">
                        <span>9:41</span>
                        <div className="flex items-center gap-1.5">
                          <span>5G</span>
                          <div className="w-4 h-2 border border-white/70 rounded-xs flex items-center p-0.5">
                            <div className="w-full h-full bg-emerald-400 rounded-2xs" />
                          </div>
                        </div>
                      </div>

                      {/* Badge de Rubro sobre la portada */}
                      <div className="absolute top-10 right-3 z-20">
                        <span className="text-[9px] font-bold px-2.5 py-0.5 rounded-full text-white shadow-sm uppercase tracking-wider backdrop-blur-xs border border-white/20 bg-[#C8102E]">
                          {selectedRubro.shortLabel}
                        </span>
                      </div>
                    </div>

                    {/* Superposición de Logo y Datos del Estudio */}
                    <div className="relative px-3.5 -mt-8 z-20 flex items-end gap-3">
                      {/* Logotipo del Estudio */}
                      <div className="w-14 h-14 rounded-2xl bg-white p-1 flex items-center justify-center border-2 border-slate-900 shadow-xl shrink-0 overflow-hidden">
                        <div className="w-full h-full rounded-xl flex items-center justify-center font-black text-white text-base shadow-inner bg-[#C8102E]">
                          {(nombreNegocio || selectedRubro.sampleTitle).slice(0, 2).toUpperCase()}
                        </div>
                      </div>

                      {/* Nombre y Ubicación */}
                      <div className="flex-1 min-w-0 pb-1">
                        <h3 className="text-sm font-black text-white truncate leading-tight drop-shadow-sm">
                          {nombreNegocio.trim() || selectedRubro.sampleTitle}
                        </h3>
                        <div className="inline-flex items-center gap-1 text-[10px] text-slate-300 mt-0.5 truncate max-w-full">
                          <MapPin className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                          <span className="truncate">{vertical.previewSubtitulo}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tarjeta de Próxima Sesión / Disponibilidad en Vivo */}
                  <div className="px-3.5 space-y-2.5">
                    <div className="p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <VerticalIcon className="w-3.5 h-3.5 text-[#C8102E]" />
                          <span className="truncate">{vertical.label}</span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-300 bg-white/10 px-2 py-0.5 rounded-full shrink-0">
                          18:30 hrs
                        </span>
                      </div>

                      <p className="text-[10px] text-slate-300 truncate">
                        {vertical.previewSubtitulo}
                      </p>

                      <div className="pt-1.5 border-t border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-slate-400">Disponibilidad en vivo</span>
                          <span className="font-bold text-emerald-400 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {vertical.sesionSingular} disponible
                          </span>
                        </div>

                        <div className="w-full bg-black/40 rounded-full h-1.5 overflow-hidden p-0.5">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-[#C8102E]"
                            style={{ width: '80%' }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[9px] text-slate-400">
                          <span>{vertical.recursoPlural}</span>
                          <span className="text-amber-300">4.9 ★ (120+)</span>
                        </div>
                      </div>
                    </div>

                    {/* Botón CTA móvil teñido con color primario */}
                    <button
                      type="button"
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-black text-white shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer bg-[#C8102E]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Reservar {vertical.sesionSingular} Ahora</span>
                    </button>
                  </div>

                  {/* Barra inferior de navegación del móvil */}
                  <div className="px-3 pb-2.5">
                    <div className="pt-2 border-t border-white/10 flex items-center justify-around text-slate-400 text-[10px]">
                      <div className="flex flex-col items-center gap-0.5 font-bold text-[#C8102E]">
                        <VerticalIcon className="w-3.5 h-3.5" />
                        <span className="text-[9px]">{vertical.sesionPlural}</span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5 text-slate-500">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span className="text-[9px]">Planes</span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5 text-slate-500">
                        <Smartphone className="w-3.5 h-3.5" />
                        <span className="text-[9px]">Pase QR</span>
                      </div>
                    </div>

                    {/* Home indicator bar del iPhone */}
                    <div className="w-24 h-1 bg-white/30 rounded-full mx-auto mt-2" />
                  </div>
                </div>
              </div>

              {/* Nota discreta al pie */}
              <p className="text-center text-[10px] text-slate-400 mt-2.5 px-2 italic">
                Podrás personalizar y actualizar todos estos datos en cualquier momento desde Marca Blanca
              </p>
            </div>

            {/* 3 Píldoras de Beneficios Clave */}
            <div className="relative z-10 space-y-1.5 pt-3 mt-3 border-t border-slate-800 text-[11px] xl:text-xs">
              <div className="flex items-start gap-2.5">
                <div className="p-1 rounded-md bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
                  <Zap className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs">
                  <strong className="text-white">Listo en 2 minutos:</strong>{' '}
                  <span className="text-slate-400">Sin instalaciones complejas ni tarjetas de crédito.</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="p-1 rounded-md bg-blue-500/20 text-blue-400 shrink-0 mt-0.5">
                  <Smartphone className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs">
                  <strong className="text-white">App Móvil y Web:</strong>{' '}
                  <span className="text-slate-400">Tus clientes reservan desde cualquier dispositivo.</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="p-1 rounded-md bg-emerald-500/20 text-emerald-400 shrink-0 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs">
                  <strong className="text-white">Multi-sede y Pagos:</strong>{' '}
                  <span className="text-slate-400">Control de aforos, pagos y códigos QR automáticos.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AuthView
