import { useState, useEffect, useMemo, useCallback, useRef, Suspense, lazy } from 'react'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import {
  LayoutDashboard,
  CalendarCheck,
  CheckSquare,
  Wallet,
  Sparkles,
  Ticket,
  Users,
  ShoppingCart,
  Loader2,
  Building2,
  Sliders,
  ClipboardList,
  Package,
  UserPlus,
  QrCode,
  Eye,
  ArrowLeft,
  ArrowRight,
  Plus,
  Trophy,
  Bell,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/toaster'
import { toast } from '@/components/ui/use-toast'
import { BrandingProvider, useBranding, getConfiguracionVertical } from '@/context/BrandingContext'
import { getVerticalConfig, getVerticalIcon } from '@/config/verticalsConfig'
import SidebarLayout, { type SidebarNavSection } from '@/components/layout/SidebarLayout'
import { LandingReserlyView } from '@/components/saas/LandingReserlyView'
import { AuthView } from '@/components/auth/AuthView'
import { ClientDashboard } from '@/components/cliente/ClientDashboard'
import { NotificacionesView } from '@/components/common/NotificacionesView'
import { authService } from '@/services/authService'
import { empresasService, type EstudioActivo } from '@/services/empresasService'
import type { Tables } from '@/types'

// Carga diferida (React.lazy) para optimización del bundle
const IndoorBikeMap = lazy(() => import('@/components/cliente/IndoorBikeMap'))
const PlanesPagosView = lazy(() => import('@/components/cliente/PlanesPagosView'))
const AdminDashboard = lazy(() => import('@/components/admin/AdminDashboard'))
const CalendarView = lazy(() => import('@/components/admin/CalendarView'));
const AsistenciasView = lazy(() => import('@/components/admin/AsistenciasView'))
const PlanificacionesView = lazy(() => import('@/components/admin/PlanificacionesView'))
const PlanesAdminView = lazy(() => import('@/components/admin/PlanesAdminView'))
const PaymentValidation = lazy(() => import('@/components/admin/PaymentValidation'))
const CashRegister = lazy(() => import('@/components/admin/CashRegister'))
const ClientsView = lazy(() => import('@/components/admin/ClientsView'))
const EstudiosDirectoryView = lazy(() => import('@/components/saas/EstudiosDirectoryView'))
const BrandSettingsView = lazy(() => import('@/components/admin/BrandSettingsView'))
const BicicletasAdminView = lazy(() => import('@/components/admin/BicicletasAdminView'))
const GamificacionAdminView = lazy(() => import('@/components/admin/GamificacionAdminView'))
const ClientProfileView = lazy(() =>
  import('@/components/cliente/ClientProfileView').then((m) => ({
    default: m.ClientProfileView,
  }))
)

export type TabMode =
  | 'cliente-dashboard'
  | 'cliente-perfil'
  | 'cliente-mapa'
  | 'cliente-planes'
  | 'cliente-notificaciones'
  | 'saas-directorio'
  | 'admin-dashboard'
  | 'admin-reservas'
  | 'admin-clientes'
  | 'admin-calendario'
  | 'admin-planificaciones'
  | 'admin-planes'
  | 'admin-asignar-planes'
  | 'admin-gamificacion'
  | 'admin-pagos'
  | 'AsistenciasView'
  | 'admin-bicicletas'
  | 'admin-notificaciones'
  | 'admin-canchas'
  | 'admin-caja'
  | 'admin-branding'
  | 'config-marca'

const mockClienteProfile: Tables<'perfiles'> = {
  id: 'usr-demo-01',
  empresa_id: 'emp-velo-001',
  email: 'alejandro@ejemplo.com',
  nombre_completo: 'Alejandro Vargas',
  documento: '1029384756',
  telefono: '3001234567',
  rol: 'cliente',
  avatar_url: null,
  activo: true,
  created_at: new Date().toISOString(),
  updated_at: null,
}

const mockAdminProfile: Tables<'perfiles'> = {
  id: 'usr-admin-01',
  empresa_id: 'emp-velo-001',
  email: 'admin@estudiocycling.com',
  nombre_completo: 'Administrador General',
  documento: '99887766',
  telefono: '3109876543',
  rol: 'admin',
  avatar_url: null,
  activo: true,
  created_at: new Date().toISOString(),
  updated_at: null,
}

// Componente accesible de carga para Suspense
function ViewSuspenseFallback() {
  return (
    <div
      role="status"
      aria-label="Cargando módulo"
      className="flex flex-col items-center justify-center min-h-[400px] gap-3 text-muted-foreground"
    >
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      <span className="text-xs font-semibold">Cargando módulo...</span>
    </div>
  )
}

function AdminSectionBanner({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border bg-card/70 px-4 py-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-foreground">
            {title}
          </h2>
          <Badge variant="secondary" className="text-[10px] uppercase font-mono">
            Admin
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}

const isNative = Capacitor.isNativePlatform()
const ADMIN_TAB_STORAGE_KEY = 'reserly_admin_tab'
const SELECTED_ESTUDIO_STORAGE_KEY = 'selected_estudio_id'

const CLIENT_TABS: readonly TabMode[] = [
  'cliente-dashboard',
  'cliente-perfil',
  'cliente-mapa',
  'cliente-planes',
  'cliente-notificaciones',
  'saas-directorio',
]

const ADMIN_ONLY_TABS: readonly TabMode[] = [
  'admin-dashboard',
  'admin-reservas',
  'admin-clientes',
  'admin-calendario',
  'admin-planificaciones',
  'admin-planes',
  'admin-asignar-planes',
  'admin-gamificacion',
  'admin-pagos',
  'AsistenciasView',
  'admin-bicicletas',
  'admin-notificaciones',
  'admin-canchas',
  'admin-caja',
  'admin-branding',
  'config-marca',
]

const KNOWN_APP_PATHS = new Set<string>([
  '/',
  '/dashboard',
  '/reservas-y-turnos',
  '/reservas-y-clases',
  '/usuarios',
  '/turnos-recurrentes',
  '/planificaciones',
  '/tarifas-y-bonos',
  '/planes',
  '/asignar-bonos',
  '/gamificacion',
  '/pagos',
  '/check-in',
  '/canchas',
  '/spinning',
  '/pilates-yoga',
  '/gimnasio',
  '/belleza-spa',
  '/salud',
  '/servicios',
  '/bicicletas',
  '/caja',
  '/marca-blanca',
  '/mi-panel',
  '/reservar',
  '/mis-planes',
  '/mi-perfil',
  '/notificaciones',
  '/admin/notificaciones',
  '/estudios',
])

function extractPublicSlugFromUrl(): string | null {
  if (typeof window === 'undefined' || isNative) return null
  const params = new URLSearchParams(window.location.search)
  const querySlug = (params.get('estudio') || params.get('empresa') || '').trim()
  if (querySlug) return querySlug

  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/'
  if (cleanPath === '/' || KNOWN_APP_PATHS.has(cleanPath.toLowerCase())) {
    return null
  }
  const segments = cleanPath.replace(/^\/+/, '').split('/').filter(Boolean)
  if (segments.length === 1) {
    return decodeURIComponent(segments[0]).trim() || null
  }
  return null
}

const PROFESIONAL_ALLOWED_TABS: TabMode[] = [
  'admin-planificaciones',
  'admin-reservas',
  'admin-calendario',
  'AsistenciasView',
  'admin-notificaciones',
  'cliente-perfil',
]

function isValidTabForRole(
  tab: string | null,
  isAdmin: boolean,
  isProfesional: boolean = false
): tab is TabMode {
  if (!tab) return false
  if (CLIENT_TABS.includes(tab as TabMode)) return true
  if (isAdmin && ADMIN_ONLY_TABS.includes(tab as TabMode)) return true
  if (isProfesional && PROFESIONAL_ALLOWED_TABS.includes(tab as TabMode)) return true
  return false
}

function isAdminUser(profile: Tables<'perfiles'> | null): boolean {
  return profile?.rol === 'admin' || profile?.rol === 'superadmin'
}

function isProfesionalUser(profile: Tables<'perfiles'> | null): boolean {
  return profile?.rol === 'instructor'
}

function canUseBrowserHistory(): boolean {
  if (typeof window === 'undefined' || isNative) return false
  const proto = window.location.protocol
  return proto !== 'capacitor:' && proto !== 'file:'
}

function getRouteForTab(tab: TabMode, verticalKey: string): string {
  const verticalSlug = verticalKey.replace(/_/g, '-')
  switch (tab) {
    case 'admin-dashboard':
      return '/dashboard'
    case 'admin-reservas':
    case 'admin-calendario':
      return '/reservas-y-turnos'
    case 'admin-clientes':
      return '/usuarios'
    case 'admin-planificaciones':
      return '/turnos-recurrentes'
    case 'admin-planes':
      return '/tarifas-y-bonos'
    case 'admin-asignar-planes':
      return '/asignar-bonos'
    case 'admin-gamificacion':
      return '/gamificacion'
    case 'admin-pagos':
      return '/pagos'
    case 'AsistenciasView':
      return '/check-in'
    case 'admin-bicicletas':
    case 'admin-canchas':
      return `/${verticalSlug}`
    case 'admin-caja':
      return '/caja'
    case 'admin-branding':
    case 'config-marca':
      return '/marca-blanca'
    case 'cliente-dashboard':
      return '/mi-panel'
    case 'cliente-mapa':
      return '/reservar'
    case 'cliente-planes':
      return '/mis-planes'
    case 'cliente-perfil':
      return '/mi-perfil'
    case 'cliente-notificaciones':
      return '/notificaciones'
    case 'admin-notificaciones':
      return '/admin/notificaciones'
    case 'saas-directorio':
      return '/estudios'
    default:
      return '/dashboard'
  }
}

function getTabFromPath(pathname: string, isAdmin: boolean): TabMode | null {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  if (clean === '/' || clean === '') return null

  const map: Record<string, TabMode> = {
    '/dashboard': 'admin-dashboard',
    '/reservas-y-turnos': 'admin-reservas',
    '/reservas-y-clases': 'admin-reservas',
    '/usuarios': 'admin-clientes',
    '/turnos-recurrentes': 'admin-planificaciones',
    '/planificaciones': 'admin-planificaciones',
    '/tarifas-y-bonos': 'admin-planes',
    '/planes': 'admin-planes',
    '/asignar-bonos': 'admin-asignar-planes',
    '/gamificacion': 'admin-gamificacion',
    '/pagos': 'admin-pagos',
    '/check-in': 'AsistenciasView',
    '/canchas': 'admin-bicicletas',
    '/spinning': 'admin-bicicletas',
    '/pilates-yoga': 'admin-bicicletas',
    '/gimnasio': 'admin-bicicletas',
    '/belleza-spa': 'admin-bicicletas',
    '/salud': 'admin-bicicletas',
    '/servicios': 'admin-bicicletas',
    '/tatuajes': 'admin-bicicletas',
    '/coworking': 'admin-bicicletas',
    '/veterinaria': 'admin-bicicletas',
    '/foto-audio': 'admin-bicicletas',
    '/detailing': 'admin-bicicletas',
    '/restaurantes': 'admin-bicicletas',
    '/academias': 'admin-bicicletas',
    '/bicicletas': 'admin-bicicletas',
    '/caja': 'admin-caja',
    '/marca-blanca': 'admin-branding',
    '/mi-panel': 'cliente-dashboard',
    '/reservar': 'cliente-mapa',
    '/mis-planes': 'cliente-planes',
    '/mi-perfil': 'cliente-perfil',
    '/notificaciones': isAdmin ? 'admin-notificaciones' : 'cliente-notificaciones',
    '/admin/notificaciones': 'admin-notificaciones',
    '/estudios': 'saas-directorio',
  }

  const candidate = map[clean] || null
  return isValidTabForRole(candidate, isAdmin) ? candidate : null
}

function MainApp() {
  const {
    currentPalette,
    empresaId,
    estudioActivo,
    setEstudioActivo,
    clearEstudioSession,
    isSingleTenant,
  } = useBranding()
  const verticalConfig = useMemo(
    () => getConfiguracionVertical(estudioActivo?.tipo_negocio),
    [estudioActivo?.tipo_negocio]
  )
  const vertical = useMemo(
    () => getVerticalConfig(estudioActivo?.tipo_negocio),
    [estudioActivo?.tipo_negocio]
  )
  const VerticalRecursoIcon = getVerticalIcon(vertical.iconName)

  const defaultClientTab: TabMode = isSingleTenant ? 'cliente-dashboard' : 'saas-directorio'

  // Estado de usuario y sesión (por defecto no autenticado para mostrar la Landing Page)
  const [currentUser, setCurrentUser] = useState<Tables<'perfiles'> | null>(null)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [estudiosDisponiblesModal, setEstudiosDisponiblesModal] = useState<EstudioActivo[]>([])
  const [creatingNewStudio, setCreatingNewStudio] = useState(false)
  const [publicSlugTarget] = useState<string | null>(() => extractPublicSlugFromUrl())
  const [resolvingPublicSlug, setResolvingPublicSlug] = useState<boolean>(() =>
    Boolean(extractPublicSlugFromUrl())
  )
  const [publicSlugResolved, setPublicSlugResolved] = useState<boolean>(false)
  const [activeTab, setActiveTab] = useState<TabMode>(() => {
    if (isNative) return defaultClientTab
    try {
      const saved = sessionStorage.getItem(ADMIN_TAB_STORAGE_KEY) as TabMode | null
      return saved || defaultClientTab
    } catch {
      return defaultClientTab
    }
  })
  const currentUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    currentUserIdRef.current = currentUser?.id ?? null
  }, [currentUser?.id])

  useEffect(() => {
    if (isLoggedIn && currentUser) {
      try {
        sessionStorage.setItem(ADMIN_TAB_STORAGE_KEY, activeTab)
      } catch {
        // Ignorar errores de almacenamiento
      }
    }
  }, [activeTab, isLoggedIn, currentUser])

  const syncEstudioForProfile = useCallback(
    async (profile: Tables<'perfiles'> | null) => {
      if (!profile) return

      const esAdmin = isAdminUser(profile)
      const slugParam = extractPublicSlugFromUrl()

      try {
        const empresasMetaRes = await authService.getActiveEmpresas()
        const metaList = empresasMetaRes.data || []

        // Si un cliente autenticado entra por ?estudio=<slug>, ?empresa=<slug> o /<slug>,
        // vincularlo inmediatamente en public.perfiles sin exigir compra de plan previa.
        if (slugParam && profile.rol === 'cliente') {
          const slugRes = await empresasService.getEstudioBySlug(slugParam)
          if (slugRes.data) {
            const estudioUrl = slugRes.data
            const metaMatch = metaList.find((m) => m.id === estudioUrl.id)
            if (estudioActivo?.id !== estudioUrl.id) {
              setEstudioActivo({
                ...estudioUrl,
                tipo_negocio: metaMatch?.tipo_negocio ?? estudioUrl.tipo_negocio ?? null,
              })
            }
            if (profile.empresa_id !== estudioUrl.id) {
              const vincRes = await authService.vincularEstudio(profile.id, estudioUrl.id)
              setCurrentUser((prev) =>
                prev && prev.id === profile.id
                  ? vincRes.data ?? { ...prev, empresa_id: estudioUrl.id, rol: 'cliente' }
                  : prev
              )
            }
            return
          }
        }

        // Si el admin entra con ?estudio=<slug>, validar pertenencia antes de cargar
        if (slugParam && esAdmin) {
          const slugRes = await empresasService.getEstudioBySlug(slugParam)
          if (slugRes.data) {
            const estudioUrl = slugRes.data
            const ownerId = (estudioUrl as { propietario_id?: string | null }).propietario_id
            const emailMatches =
              Boolean(profile.email) &&
              Boolean(estudioUrl.email) &&
              estudioUrl.email!.trim().toLowerCase() === profile.email.trim().toLowerCase()
            const perteneceAlUsuario =
              profile.rol === 'superadmin' ||
              ownerId === profile.id ||
              emailMatches ||
              profile.empresa_id === estudioUrl.id

            if (perteneceAlUsuario) {
              try {
                sessionStorage.setItem(SELECTED_ESTUDIO_STORAGE_KEY, estudioUrl.id)
              } catch {
                // Ignorar errores de almacenamiento
              }
              const metaMatch = metaList.find((m) => m.id === estudioUrl.id)
              if (estudioActivo?.id !== estudioUrl.id) {
                setEstudioActivo({
                  ...estudioUrl,
                  tipo_negocio: metaMatch?.tipo_negocio ?? estudioUrl.tipo_negocio ?? null,
                })
              }
              if (profile.empresa_id !== estudioUrl.id) {
                await authService.actualizarPerfil(profile.id, { empresa_id: estudioUrl.id })
                setCurrentUser((prev) =>
                  prev && prev.id === profile.id ? { ...prev, empresa_id: estudioUrl.id } : prev
                )
              }
              return
            }
          }
          // Si el slug pertenece a otro usuario, se ignora y continúa con el estudio propio
        }

        let savedSelectedEstudioId: string | null = null
        try {
          savedSelectedEstudioId = sessionStorage.getItem(SELECTED_ESTUDIO_STORAGE_KEY)
        } catch {
          savedSelectedEstudioId = null
        }

        let estudiosPropios: EstudioActivo[] = []
        if (esAdmin && !savedSelectedEstudioId) {
          const propiosRes = await empresasService.getEstudiosUsuario(profile.id)
          const rawList = propiosRes.data || []
          const filtrados =
            profile.rol === 'superadmin'
              ? rawList
              : rawList.filter((est) => {
                  const ownerId = (est as { propietario_id?: string | null }).propietario_id
                  const emailMatches =
                    Boolean(profile.email) &&
                    Boolean(est.email) &&
                    est.email!.trim().toLowerCase() === profile.email.trim().toLowerCase()
                  return (
                    ownerId === profile.id ||
                    emailMatches ||
                    profile.empresa_id === est.id
                  )
                })
          estudiosPropios = filtrados.map((est) => {
            const metaMatch = metaList.find((m) => m.id === est.id)
            return {
              ...est,
              tipo_negocio: metaMatch?.tipo_negocio ?? est.tipo_negocio ?? null,
            }
          })
          if (estudiosPropios.length >= 2) {
            setEstudiosDisponiblesModal(estudiosPropios)
          }
        }

        let targetEmpresaId = (esAdmin && savedSelectedEstudioId) ? savedSelectedEstudioId : profile.empresa_id
        if (!targetEmpresaId || targetEmpresaId === 'emp-velo-001') {
          if (esAdmin) {
            if (estudiosPropios.length > 0) {
              targetEmpresaId = estudiosPropios[0].id
            } else {
              const propiosRes = await empresasService.getEstudiosUsuario(profile.id)
              if (propiosRes.data && propiosRes.data.length > 0) {
                targetEmpresaId = propiosRes.data[0].id
              } else {
                return
              }
            }
          } else {
            return
          }
        }

        if (estudioActivo?.id === targetEmpresaId) return

        const estudioRes = await empresasService.getEstudioById(targetEmpresaId)
        if (estudioRes.data) {
          const metaMatch = metaList.find((m) => m.id === targetEmpresaId)
          setEstudioActivo({
            ...estudioRes.data,
            tipo_negocio: metaMatch?.tipo_negocio ?? estudioRes.data.tipo_negocio ?? null,
          })
        }
      } catch (err) {
        console.warn('No se pudo sincronizar el estudio del usuario:', err)
      }
    },
    [estudioActivo?.id, setEstudioActivo]
  )

  useEffect(() => {
    if (isLoggedIn && currentUser) {
      void syncEstudioForProfile(currentUser)
    }
  }, [isLoggedIn, currentUser, syncEstudioForProfile])

  // Resolver enlace público /<slug>, ?estudio=<slug> o ?empresa=<slug> cuando no hay sesión
  useEffect(() => {
    if (isLoggedIn || !publicSlugTarget) {
      setResolvingPublicSlug(false)
      return
    }

    let cancelled = false
    setResolvingPublicSlug(true)

    const resolverEstudioPublico = async () => {
      try {
        const res = await empresasService.getEstudioBySlug(publicSlugTarget)
        if (cancelled) return

        if (res.data) {
          setEstudioActivo({
            ...res.data,
            tipo_negocio: res.data.tipo_negocio ?? null,
          })
          setPublicSlugResolved(true)
        } else {
          setPublicSlugResolved(false)
          toast({
            title: 'Estudio no encontrado',
            description: `No encontramos "${publicSlugTarget}". Mostrando el portal general de Reserly.`,
          })
        }
      } catch {
        if (!cancelled) {
          setPublicSlugResolved(false)
          toast({
            title: 'Negocio no disponible',
            description: 'Mostrando el portal general de Reserly.',
          })
        }
      } finally {
        if (!cancelled) {
          setResolvingPublicSlug(false)
        }
      }
    }

    void resolverEstudioPublico()
    return () => {
      cancelled = true
    }
  }, [isLoggedIn, publicSlugTarget, setEstudioActivo])

  // Escuchar navegación directa al calendario desde PlanificacionesView
  useEffect(() => {
    const handleNavigateCalendarDate = () => {
      if (isLoggedIn && isAdminUser(currentUser)) {
        setActiveTab('admin-reservas')
      }
    }
    window.addEventListener('reserly:navigate-calendar-date', handleNavigateCalendarDate)
    return () => {
      window.removeEventListener('reserly:navigate-calendar-date', handleNavigateCalendarDate)
    }
  }, [isLoggedIn, currentUser])

  // Derivar la pestaña activa segura cuando el vertical del estudio oculta un módulo o si es single-tenant
  const resolvedActiveTab = useMemo<TabMode>(() => {
    if ((activeTab === 'admin-branding' || activeTab === 'config-marca') && !isAdminUser(currentUser)) {
      return 'cliente-dashboard'
    }
    if (activeTab === 'config-marca') {
      return 'admin-branding'
    }
    if (isSingleTenant && activeTab === 'saas-directorio') {
      return isAdminUser(currentUser) ? 'admin-dashboard' : 'cliente-dashboard'
    }
    if (activeTab === 'admin-calendario') {
      return 'admin-reservas'
    }
    if (activeTab === 'admin-canchas') {
      return 'admin-bicicletas'
    }
    if (activeTab === 'admin-asignar-planes' && !verticalConfig.enableTiqueteras) {
      return 'admin-dashboard'
    }
    if (activeTab === 'AsistenciasView' && !verticalConfig.enableAsistenciasQR) {
      return 'admin-dashboard'
    }
    if (isProfesionalUser(currentUser) && !isAdminUser(currentUser)) {
      if (
        activeTab.startsWith('admin-') &&
        !PROFESIONAL_ALLOWED_TABS.includes(activeTab)
      ) {
        return 'admin-planificaciones'
      }
    }
    return activeTab
  }, [activeTab, verticalConfig, isSingleTenant, currentUser])

  // Sincronizar URL limpia con pushState y escuchar popstate (Atrás/Adelante del navegador)
  useEffect(() => {
    if (!isLoggedIn || !currentUser || !canUseBrowserHistory()) return
    const targetPath = getRouteForTab(resolvedActiveTab, vertical.key)
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ tab: resolvedActiveTab }, '', targetPath)
    }
  }, [resolvedActiveTab, vertical.key, isLoggedIn, currentUser])

  useEffect(() => {
    if (!canUseBrowserHistory()) return
    const handlePopState = () => {
      if (!isLoggedIn || !currentUser) return
      const tabFromUrl = getTabFromPath(
        window.location.pathname,
        isAdminUser(currentUser) || isProfesionalUser(currentUser)
      )
      if (tabFromUrl) {
        setActiveTab(tabFromUrl)
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [isLoggedIn, currentUser])

  const getLandingTabForProfile = useCallback(
    (profile: Tables<'perfiles'> | null): TabMode => {
      if (isAdminUser(profile)) return 'admin-dashboard'
      if (!isSingleTenant && !extractPublicSlugFromUrl()) {
        return 'saas-directorio'
      }
      if (isSingleTenant || Boolean(extractPublicSlugFromUrl())) {
        return 'cliente-dashboard'
      }
      return 'saas-directorio'
    },
    [isSingleTenant]
  )

  // Verificación y carga de sesión de usuario y perfil
  const checkUserSession = useCallback(async () => {
    try {
      const sessionRes = await authService.getSession()
      if (sessionRes.data && sessionRes.data.user) {
        const profileRes = await authService.getCurrentProfile()
        if (profileRes.data) {
          currentUserIdRef.current = profileRes.data.id
          setCurrentUser(profileRes.data)
          setIsLoggedIn(true)
          const admin = isAdminUser(profileRes.data)
          const profesional = isProfesionalUser(profileRes.data)
          const tabFromUrl = canUseBrowserHistory()
            ? getTabFromPath(window.location.pathname, admin || profesional)
            : null
          if (!isNative && tabFromUrl && isValidTabForRole(tabFromUrl, admin, profesional)) {
            setActiveTab(tabFromUrl)
          } else {
            setActiveTab(getLandingTabForProfile(profileRes.data))
          }
        }
      }
    } catch (e) {
      console.warn('Verificación de sesión Supabase:', e)
    }
  }, [getLandingTabForProfile])

  // Listener de Deep Link para retorno de autenticación OAuth en apps nativas (Capacitor)
  useEffect(() => {
    let listener: PluginListenerHandle | undefined
    const setupDeepLinks = async () => {
      try {
        listener = await CapacitorApp.addListener('appUrlOpen', async ({ url }) => {
          if (url && url.includes('login-callback')) {
            const result = await authService.handleDeepLinkOAuth(url)
            if (result.success) {
              await checkUserSession()
            }
          }
        })
      } catch (err) {
        console.warn('Deep link listener registration:', err)
      }
    }

    setupDeepLinks()

    return () => {
      if (listener && typeof listener.remove === 'function') {
        listener.remove()
      }
    }
  }, [checkUserSession])

  // Suscripción a cambios de autenticación de Supabase Auth
  useEffect(() => {
    void checkUserSession()

    const { data: authListener } = authService.onAuthStateChange(async (event, session) => {
      if (event === 'TOKEN_REFRESHED') {
        return
      }
      if (event === 'SIGNED_IN' && session?.user) {
        const wasSameUser = currentUserIdRef.current === session.user.id
        const profileRes = await authService.getCurrentProfile()
        if (profileRes.data) {
          currentUserIdRef.current = profileRes.data.id
          setCurrentUser(profileRes.data)
          setIsLoggedIn(true)
          if (!wasSameUser) {
            const admin = isAdminUser(profileRes.data)
            const profesional = isProfesionalUser(profileRes.data)
            if (!admin && !isSingleTenant && !extractPublicSlugFromUrl()) {
              setActiveTab('saas-directorio')
            } else {
              const tabFromUrl = canUseBrowserHistory()
                ? getTabFromPath(window.location.pathname, admin || profesional)
                : null
              if (!isNative && tabFromUrl && isValidTabForRole(tabFromUrl, admin, profesional)) {
                setActiveTab(tabFromUrl)
              } else {
                setActiveTab(getLandingTabForProfile(profileRes.data))
              }
            }
          }
        }
      } else if (event === 'SIGNED_OUT') {
        clearEstudioSession()
        try {
          sessionStorage.removeItem(ADMIN_TAB_STORAGE_KEY)
          sessionStorage.removeItem(SELECTED_ESTUDIO_STORAGE_KEY)
        } catch {
          // Ignorar errores de almacenamiento
        }
        if (canUseBrowserHistory() && !extractPublicSlugFromUrl()) {
          window.history.replaceState({}, '', '/')
        }
        currentUserIdRef.current = null
        setCurrentUser(null)
        setIsLoggedIn(false)
        setActiveTab(defaultClientTab)
      }
    })

    return () => {
      authListener?.subscription?.unsubscribe?.()
    }
  }, [checkUserSession, clearEstudioSession, defaultClientTab, getLandingTabForProfile, isSingleTenant])

  const userIsAdmin = isAdminUser(currentUser)
  const userIsProfesional = isProfesionalUser(currentUser)

  // Ref para mantener el estado actualizado dentro del listener nativo backButton
  const backStateRef = useRef({
    isLoggedIn,
    resolvedActiveTab,
    userIsAdmin,
  })

  useEffect(() => {
    backStateRef.current = {
      isLoggedIn,
      resolvedActiveTab,
      userIsAdmin,
    }
  }, [isLoggedIn, resolvedActiveTab, userIsAdmin])

  // Listener del botón físico/gesto "Atrás" nativo de Android (Capacitor)
  useEffect(() => {
    let backListener: PluginListenerHandle | undefined

    const setupBackButton = async () => {
      try {
        backListener = await CapacitorApp.addListener('backButton', () => {
          // 1. Intentar cerrar drawer, modales o sub-secciones internas de ClientDashboard
          const backEvent = new CustomEvent('reserly:back-pressed', {
            detail: { handled: false },
          })
          window.dispatchEvent(backEvent)
          if (backEvent.detail.handled) {
            return
          }

          // 2. Si hay algún diálogo accesible abierto en el DOM, cerrarlo con Escape
          if (document.querySelector('[role="dialog"]')) {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
            return
          }

          const { isLoggedIn: loggedIn, resolvedActiveTab: currentTab, userIsAdmin: isAdmin } =
            backStateRef.current

          // 3. Sin sesión (Login / Landing): salir de la app
          if (!loggedIn) {
            void CapacitorApp.exitApp()
            return
          }

          // 4. Si está en una pestaña secundaria, regresar a la vista raíz correspondiente
          const rootTabs: TabMode[] = ['cliente-dashboard', 'admin-dashboard', 'saas-directorio']
          if (!rootTabs.includes(currentTab)) {
            setActiveTab(isAdmin ? 'admin-dashboard' : 'cliente-dashboard')
            return
          }

          // 5. En la vista raíz: salir de la aplicación
          void CapacitorApp.exitApp()
        })
      } catch (err) {
        console.warn('Back button listener registration:', err)
      }
    }

    setupBackButton()

    return () => {
      if (backListener && typeof backListener.remove === 'function') {
        backListener.remove()
      }
    }
  }, [])

  const isInAdminRoute =
    resolvedActiveTab.startsWith('admin-') || resolvedActiveTab === 'AsistenciasView'

  const isInClientPreview =
    userIsAdmin &&
    !isInAdminRoute &&
    (resolvedActiveTab.startsWith('cliente-') || resolvedActiveTab === 'saas-directorio')

  const showClientMapTab = true

  const navigationSections = useMemo<SidebarNavSection[]>(() => {
    const clientMapLabel = vertical.soportaVistaProfesional
      ? `Reservar ${vertical.sesionSingular}`
      : `Mapa de ${vertical.recursoPlural}`

    const portalClienteItems: SidebarNavSection['items'] = [
      ...(!isSingleTenant
        ? [{ id: 'saas-directorio', label: 'Directorio de Negocios', icon: Building2 }]
        : []),
      { id: 'cliente-dashboard', label: 'Mi Dashboard', icon: Ticket },
      ...(showClientMapTab
        ? [
          {
            id: 'cliente-mapa',
            label: clientMapLabel,
            icon: VerticalRecursoIcon,
          },
        ]
        : []),
      {
        id: 'cliente-planes',
        label: verticalConfig.enableTiqueteras
          ? `Comprar ${verticalConfig.navPlanesLabel}`
          : 'Comprar Servicios',
        icon: ShoppingCart,
      },
      { id: 'cliente-notificaciones', label: 'Notificaciones', icon: Bell },
    ]

    const planificacionLabel = vertical.soportaVistaProfesional
      ? 'Planificación de Turnos'
      : 'Planificación'

    const adminItems: SidebarNavSection['items'] = [
      { id: 'admin-dashboard', label: 'Dashboard', icon: LayoutDashboard },
      {
        id: 'admin-reservas',
        label: `Reservas y ${vertical.sesionPlural}`,
        icon: CalendarCheck,
      },
      { id: 'admin-clientes', label: 'Usuarios', icon: Users },
      {
        id: 'admin-planificaciones',
        label: planificacionLabel,
        icon: ClipboardList,
      },
      { id: 'admin-planes', label: verticalConfig.navPlanesLabel, icon: Package },
      ...(verticalConfig.enableTiqueteras
        ? [
          {
            id: 'admin-asignar-planes',
            label: verticalConfig.navAsignarPlanesLabel,
            icon: UserPlus,
          },
        ]
        : []),
      { id: 'admin-gamificacion', label: 'Premios y Puntos', icon: Trophy },
      { id: 'admin-pagos', label: 'Pagos', icon: CheckSquare },
      ...(verticalConfig.enableAsistenciasQR
        ? [{ id: 'AsistenciasView', label: verticalConfig.navAsistenciasLabel, icon: QrCode }]
        : []),
      { id: 'admin-bicicletas', label: vertical.navRecursosLabel, icon: VerticalRecursoIcon },
      { id: 'admin-notificaciones', label: 'Notificaciones', icon: Bell },
    ]

    const operacionItems: SidebarNavSection['items'] = [
      { id: 'admin-caja', label: 'Caja', icon: Wallet },
      { id: 'admin-branding', label: 'Marca Blanca', icon: Sliders },
    ]

    // Si el usuario es Administrador:
    if (userIsAdmin) {
      if (isInClientPreview) {
        // En modo vista previa, mostramos el portal de cliente para que pueda interactuar y el panel admin
        return [
          { title: `Vista Previa ${vertical.clienteSingularLabel}`, items: portalClienteItems },
          { title: 'Administración', items: adminItems },
          { title: 'Operación y Marca', items: operacionItems },
        ]
      }
      // Menú limpio de administración: oculta completamente la sección PORTAL CLIENTE
      return [
        { title: 'Administración', items: adminItems },
        { title: 'Operación y Marca', items: operacionItems },
      ]
    }

    // Si el usuario es Profesional (barbero / especialista / instructor):
    if (userIsProfesional) {
      return [
        {
          title: vertical.profesionalSingularLabel.toUpperCase(),
          items: [
            {
              id: 'admin-reservas',
              label: `Reservas y ${vertical.sesionPlural}`,
              icon: CalendarCheck,
            },
            {
              id: 'admin-planificaciones',
              label: planificacionLabel,
              icon: ClipboardList,
            },
            {
              id: 'AsistenciasView',
              label: verticalConfig.navAsistenciasLabel || 'Recepción',
              icon: QrCode,
            },
          ],
        },
        { title: 'Portal Cliente', items: portalClienteItems },
      ]
    }

    // Si es un cliente regular
    return [{ title: 'Portal Cliente', items: portalClienteItems }]
  }, [
    showClientMapTab,
    verticalConfig,
    vertical,
    VerticalRecursoIcon,
    userIsAdmin,
    userIsProfesional,
    isInClientPreview,
    isSingleTenant,
  ])

  const handleAuthSuccess = (profile: Tables<'perfiles'> | null) => {
    currentUserIdRef.current = profile?.id ?? null
    setCurrentUser(profile)
    setIsLoggedIn(true)
    if (!isAdminUser(profile) && !isSingleTenant && !extractPublicSlugFromUrl()) {
      setActiveTab('saas-directorio')
      return
    }
    setActiveTab(getLandingTabForProfile(profile))
  }

  const handleSkipToDemo = (rol: 'cliente' | 'admin') => {
    if (rol === 'admin') {
      currentUserIdRef.current = mockAdminProfile.id
      setCurrentUser(mockAdminProfile)
      setIsLoggedIn(true)
      setActiveTab('admin-dashboard')
    } else {
      currentUserIdRef.current = mockClienteProfile.id
      setCurrentUser(mockClienteProfile)
      setIsLoggedIn(true)
      setActiveTab(defaultClientTab)
    }
  }

  const handleSignOut = () => {
    void authService.signOut().catch(() => { })
    clearEstudioSession()
    try {
      sessionStorage.removeItem(ADMIN_TAB_STORAGE_KEY)
      sessionStorage.removeItem(SELECTED_ESTUDIO_STORAGE_KEY)
    } catch {
      // Ignorar errores de almacenamiento
    }
    if (canUseBrowserHistory() && !extractPublicSlugFromUrl()) {
      window.history.replaceState({}, '', '/')
    }
    setEstudiosDisponiblesModal([])
    setCreatingNewStudio(false)
    currentUserIdRef.current = null
    setCurrentUser(null)
    setIsLoggedIn(false)
    setActiveTab(defaultClientTab)
  }

  const handleSelectStudioFromModal = async (est: EstudioActivo) => {
    try {
      sessionStorage.setItem(SELECTED_ESTUDIO_STORAGE_KEY, est.id)
    } catch {
      // Ignorar errores de almacenamiento
    }
    setEstudioActivo({
      id: est.id,
      nombre: est.nombre,
      slug: est.slug,
      tipo_negocio: est.tipo_negocio,
      logo_url: est.logo_url,
      portada_url: est.portada_url,
      color_primario: est.color_primario,
      color_secundario: est.color_secundario,
      capacidad_sala: est.capacidad_sala,
      direccion: est.direccion,
      telefono: est.telefono,
      email: est.email,
      activo: est.activo,
    })
    if (currentUser && currentUser.empresa_id !== est.id) {
      try {
        await authService.actualizarPerfil(currentUser.id, { empresa_id: est.id })
        setCurrentUser((prev) =>
          prev && prev.id === currentUser.id ? { ...prev, empresa_id: est.id } : prev
        )
      } catch {
        // Ignorar errores de red al actualizar empresa_id
      }
    }
    setEstudiosDisponiblesModal([])
  }

  // Si no está autenticado:
  // En app móvil nativa (Capacitor) mostramos AuthView a pantalla completa SIEMPRE sin onClose
  // En modo single-tenant mostramos la vista a pantalla completa con la marca exclusiva del estudio
  // En web mostramos la Landing Comercial general Reserly
  if (!isLoggedIn) {
    if (resolvingPublicSlug) {
      return (
        <div
          role="status"
          aria-label="Cargando negocio"
          className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-muted-foreground"
        >
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-xs font-semibold">Cargando negocio...</span>
        </div>
      )
    }

    if (isNative || isSingleTenant || publicSlugResolved) {
      return (
        <AuthView
          initialMode="signin"
          onAuthSuccess={handleAuthSuccess}
          onSkipToDemo={handleSkipToDemo}
        />
      )
    }

    return (
      <LandingReserlyView
        onAuthSuccess={handleAuthSuccess}
        onSkipToDemo={handleSkipToDemo}
      />
    )
  }

  if (creatingNewStudio) {
    return (
      <AuthView
        initialMode="register-studio"
        onAuthSuccess={(perfil) => {
          if (perfil?.empresa_id) {
            try {
              sessionStorage.setItem(SELECTED_ESTUDIO_STORAGE_KEY, perfil.empresa_id)
            } catch {
              // Ignorar errores de almacenamiento
            }
          }
          setCreatingNewStudio(false)
          setEstudiosDisponiblesModal([])
          if (perfil) {
            currentUserIdRef.current = perfil.id
            setCurrentUser(perfil)
          }
          setActiveTab('admin-dashboard')
        }}
        onClose={() => setCreatingNewStudio(false)}
      />
    )
  }

  return (
    <>
      <SidebarLayout
        sections={navigationSections}
        activeTab={resolvedActiveTab}
        onSelectTab={(tabId) => setActiveTab(tabId as TabMode)}
        currentUser={currentUser}
        onSignOut={handleSignOut}
        onLogoClick={() => setActiveTab(userIsAdmin ? 'admin-dashboard' : defaultClientTab)}
        onCreateStudio={() => setCreatingNewStudio(true)}
      headerActions={
        <div className="flex items-center gap-2">
          {userIsAdmin ? (
            isInAdminRoute ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('cliente-mapa')}
                className="h-8 text-xs font-semibold gap-1.5 border-dashed border-primary/60 text-foreground hover:bg-primary/10 shadow-xs"
                title={`Previsualizar el mapa y reservas tal como las ve un ${vertical.clienteSingularLabel.toLowerCase()}`}
              >
                <Eye className="w-3.5 h-3.5 text-primary" />
                <span>Vista previa {vertical.clienteSingularLabel}</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setActiveTab('admin-dashboard')}
                className="h-8 text-xs font-bold gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                title="Salir de la vista previa y regresar al panel administrativo"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Administración</span>
              </Button>
            )
          ) : null}
        </div>
      }
      footer={
        <footer className="border-t pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] px-4 text-center text-xs text-muted-foreground mt-auto bg-card/30">
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <Sparkles className={`w-3.5 h-3.5 ${currentPalette.textClass} shrink-0`} />
            <span>© 2026 Reserly • Todos los derechos reservados</span>
          </div>
        </footer>
      }
    >
      <Suspense fallback={<ViewSuspenseFallback />}>
        {/* Vista: Directorio SaaS de Estudios (landing por defecto para alumnos solo en multi-tenant) */}
        {!isSingleTenant && resolvedActiveTab === 'saas-directorio' && (
          <EstudiosDirectoryView
            currentUser={currentUser}
            onUserUpdated={(perfil) => setCurrentUser(perfil)}
            allowCreateStudio={userIsAdmin}
            onEstudioSeleccionado={() => {
              setActiveTab('cliente-mapa')
            }}
            onVolver={() => setActiveTab('cliente-dashboard')}
          />
        )}

        {/* Vista: Perfil exclusivo para Profesional / Barbero / Instructor */}
        {resolvedActiveTab === 'cliente-perfil' && userIsProfesional && (
          <ClientProfileView
            currentUser={currentUser}
            onUserUpdated={(perfil) => setCurrentUser(perfil)}
            onSignOut={handleSignOut}
          />
        )}

        {/* Vista: Dashboard y Perfil del Cliente */}
        {(resolvedActiveTab === 'cliente-dashboard' ||
          (resolvedActiveTab === 'cliente-perfil' && !userIsProfesional)) && (
          <ClientDashboard
            currentUser={currentUser}
            initialTab={resolvedActiveTab === 'cliente-perfil' ? 'perfil' : 'inicio'}
            onUserUpdated={(perfil) => setCurrentUser(perfil)}
            onNavigateToBooking={() =>
              setActiveTab(showClientMapTab ? 'cliente-mapa' : 'cliente-planes')
            }
            onNavigateToPlanes={() => setActiveTab('cliente-planes')}
            onNavigateToDirectory={
              !isSingleTenant ? () => setActiveTab('saas-directorio') : undefined
            }
            onSignOut={handleSignOut}
          />
        )}

        {/* Vista: Mapa Interactivo de Recursos / Puestos */}
        {resolvedActiveTab === 'cliente-mapa' && (
          <IndoorBikeMap
            currentUser={currentUser}
            onReservaCompletada={() => {
              setActiveTab('cliente-dashboard')
            }}
            onVolverAlDashboard={() => setActiveTab('cliente-dashboard')}
            onCambiarEstudio={
              !isSingleTenant ? () => setActiveTab('saas-directorio') : undefined
            }
          />
        )}

        {/* Vista: Compra de Planes y Pagos Nequi/Wompi */}
        {resolvedActiveTab === 'cliente-planes' && (
          <PlanesPagosView
            currentUser={currentUser}
            onVolver={() => setActiveTab('cliente-dashboard')}
            onPagoCompletado={() => setActiveTab('cliente-dashboard')}
          />
        )}

        {/* Vistas Administrativas */}
        {resolvedActiveTab === 'admin-dashboard' && (
          <AdminDashboard
            onNavigateTab={(tab) => setActiveTab(tab)}
            currentUser={currentUser}
          />
        )}

        {(resolvedActiveTab === 'admin-reservas' || resolvedActiveTab === 'admin-calendario') && (
          <CalendarView currentUser={currentUser} />
        )}

        {resolvedActiveTab === 'admin-clientes' && <ClientsView adminId={currentUser?.id} />}

        {resolvedActiveTab === 'admin-planificaciones' && (
          <PlanificacionesView empresaId={empresaId} currentUser={currentUser} />
        )}

        {resolvedActiveTab === 'admin-planes' && <PlanesAdminView />}

        {resolvedActiveTab === 'admin-gamificacion' && <GamificacionAdminView />}

        {resolvedActiveTab === 'admin-asignar-planes' && verticalConfig.enableTiqueteras && (
          <>
            <AdminSectionBanner
              title={verticalConfig.navAsignarPlanesLabel}
              description={`Selecciona un ${verticalConfig.clienteSingular.toLowerCase()} para acreditar manualmente un plan o tiquetera.`}
            />
            <ClientsView adminId={currentUser?.id} />
          </>
        )}

        {resolvedActiveTab === 'admin-pagos' && <PaymentValidation adminId={currentUser?.id} />}

        {resolvedActiveTab === 'AsistenciasView' && verticalConfig.enableAsistenciasQR && (
          <AsistenciasView currentUser={currentUser} />
        )}

        {resolvedActiveTab === 'admin-bicicletas' && (
          <>
            <AdminSectionBanner
              title={vertical.navRecursosLabel}
              description={`Monitorea y gestiona el inventario de ${vertical.recursoPlural.toLowerCase()}, ${vertical.profesionalesPlural.toLowerCase()} asignados, estados de mantenimiento y capacidad activa en ${verticalConfig.espacio.toLowerCase()}.`}
            />
            <BicicletasAdminView />
          </>
        )}

        {resolvedActiveTab === 'admin-caja' && (
          <CashRegister
            responsableNombre={currentUser?.nombre_completo || 'Administrador General'}
            usuarioId={currentUser?.id || null}
          />
        )}

        {resolvedActiveTab === 'admin-branding' && userIsAdmin && <BrandSettingsView />}

        {resolvedActiveTab === 'admin-notificaciones' && (
          <NotificacionesView
            mode="admin"
            currentUser={currentUser}
            onNavigateTab={(tab) => setActiveTab(tab as TabMode)}
          />
        )}

        {resolvedActiveTab === 'cliente-notificaciones' && (
          <NotificacionesView
            mode="cliente"
            currentUser={currentUser}
            onNavigateTab={(tab) => setActiveTab(tab as TabMode)}
          />
        )}
      </Suspense>
    </SidebarLayout>

    {/* Modal de selección de estudio al iniciar sesión para propietarios con 2+ negocios */}
    {estudiosDisponiblesModal.length >= 2 && (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-picker-title"
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      >
        <div className="w-full max-w-2xl rounded-2xl border border-border bg-card text-card-foreground shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
          <div className="px-6 pt-6 pb-4 border-b border-border bg-muted/30">
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 id="studio-picker-title" className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Tus Negocios y Espacios
                </h2>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Tienes {estudiosDisponiblesModal.length} negocios registrados con esta cuenta. Elige cuál deseas administrar ahora:
            </p>
          </div>

          <div className="p-6 max-h-[60vh] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {estudiosDisponiblesModal.map((est) => {
              const verticalBadge = getVerticalConfig(est.tipo_negocio).label
              const primaryColor = est.color_primario || '#e11d48'
              return (
                <button
                  key={est.id}
                  type="button"
                  onClick={() => void handleSelectStudioFromModal(est)}
                  className="group flex flex-col justify-between gap-4 p-4 rounded-xl border border-border bg-background hover:border-primary/60 hover:bg-primary/[0.03] hover:shadow-md transition-all text-left"
                >
                  <div className="flex items-start gap-3">
                    {est.logo_url ? (
                      <img
                        src={est.logo_url}
                        alt={est.nombre}
                        className="w-12 h-12 rounded-xl object-contain bg-white border border-border/70 p-1 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-lg font-extrabold text-white shrink-0 shadow-xs"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {est.nombre.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-sm sm:text-base text-foreground truncate group-hover:text-primary transition-colors">
                        {est.nombre}
                      </h3>
                      <Badge variant="secondary" className="mt-1 text-[10px] font-semibold">
                        {verticalBadge}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-2 border-t border-border/60">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform">
                      <span>Administrar</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[11px] text-muted-foreground">
              Podrás cambiar entre tus negocios en cualquier momento desde la barra superior.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEstudiosDisponiblesModal([])
                setCreatingNewStudio(true)
              }}
              className="w-full sm:w-auto gap-1.5 font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Crear nuevo negocio</span>
            </Button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}

export function App() {
  return (
    <BrandingProvider>
      <MainApp />
      <Toaster />
    </BrandingProvider>
  )
}

export default App
