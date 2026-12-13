// ============================================================================
// AUTH CONTEXT - WMS E-commerce
// Manejo de autenticación, tokens, permisos RBAC
// Incluye autenticación MOCK local para credenciales demo
// ============================================================================

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type { AuthState, UserRole, Usuario } from '../types';
import { hasPermission, getRoleDisplayName } from '../types';
import { authService, DEMO_API_ENABLED } from '../services/api';

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  loginAsDemo: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasRole: (roles: UserRole[]) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── USUARIOS DEMO MOCK ───────────────────────────────────────────────────
const DEMO_USERS: Record<string, { password: string; user: Usuario }> = {
  'coord.operaciones@empresa.com': {
    password: 'demo123',
    user: {
      id: '11111111-1111-1111-1111-111111111111',
      id_usuario: '11111111-1111-1111-1111-111111111111',
      email: 'coord.operaciones@empresa.com',
      nombre: 'Carlos Méndez',
      rol: 'COORDINADOR_OLAS',
      zona_asignada: 'TODAS',
      activo: true,
      auth_provider: 'KEYCLOAK',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  },
  'admin.wms@empresa.com': {
    password: 'demo123',
    user: {
      id: '99999999-9999-9999-9999-999999999999',
      id_usuario: '99999999-9999-9999-9999-999999999999',
      email: 'admin.wms@empresa.com',
      nombre: 'Administrador WMS',
      rol: 'ADMIN_WMS',
      zona_asignada: 'TODAS',
      activo: true,
      auth_provider: 'KEYCLOAK',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  },
  'analista.datos@empresa.com': {
    password: 'demo123',
    user: {
      id: '22222222-2222-2222-2222-222222222222',
      id_usuario: '22222222-2222-2222-2222-222222222222',
      email: 'analista.datos@empresa.com',
      nombre: 'Ana Analista',
      rol: 'ANALISTA_DATOS',
      zona_asignada: 'TODAS',
      activo: true,
      auth_provider: 'KEYCLOAK',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  },
  'picker1@empresa.com': {
    password: 'demo123',
    user: {
      id: '44444444-4444-4444-4444-444444444444',
      id_usuario: '44444444-4444-4444-4444-444444444444',
      email: 'picker1@empresa.com',
      nombre: 'Juan Picker',
      rol: 'PICKER',
      zona_asignada: 'PICKING_A',
      activo: true,
      auth_provider: 'KEYCLOAK',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  },
  'packer1@empresa.com': {
    password: 'demo123',
    user: {
      id: '66666666-6666-6666-6666-666666666666',
      id_usuario: '66666666-6666-6666-6666-666666666666',
      email: 'packer1@empresa.com',
      nombre: 'Pedro Packer',
      rol: 'PACKER',
      zona_asignada: 'DESPACHO',
      activo: true,
      auth_provider: 'KEYCLOAK',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  },
};

// Usuarios creados/editados desde la vista de administración (WMS demo).
// Se leen directo de localStorage porque AuthProvider está por encima de WmsDataProvider.
function leerUsuariosDemoPersistidos(): Array<Record<string, any>> | null {
  try {
    const raw = localStorage.getItem('wms_demo_state_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.usuarios)) return null;
    return parsed.usuarios;
  } catch {
    return null;
  }
}

function resolverUsuarioDemo(email: string): { password: string; user: Usuario } | null {
  const normalized = email.trim().toLowerCase();
  const persistidos = leerUsuariosDemoPersistidos();

  if (persistidos) {
    const encontrado = persistidos.find(u => String(u.email ?? '').toLowerCase() === normalized);
    if (!encontrado || encontrado.activo === false) return null;
    return {
      password: encontrado.password_demo || 'demo123',
      user: {
        id: encontrado.id || encontrado.id_usuario,
        id_usuario: encontrado.id_usuario || encontrado.id,
        email: encontrado.email,
        nombre: encontrado.nombre,
        rol: encontrado.rol,
        zona_asignada: encontrado.zona_asignada ?? 'TODAS',
        activo: encontrado.activo !== false,
        auth_provider: encontrado.auth_provider ?? 'LOCAL',
        ultimo_acceso: encontrado.ultimo_acceso,
        created_at: encontrado.created_at ?? new Date().toISOString(),
        updated_at: encontrado.updated_at ?? new Date().toISOString(),
      },
    };
  }

  return DEMO_USERS[normalized] ?? null;
}

function generateMockTokens() {
  return {
    access_token: 'mock_access_' + Math.random().toString(36).substr(2),
    refresh_token: 'mock_refresh_' + Math.random().toString(36).substr(2),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    access_token: null,
    refresh_token: null,
    isAuthenticated: false,
    isLoading: true,
  });

  // Inicializar desde localStorage
  useEffect(() => {
    const initAuth = () => {
      const accessToken = localStorage.getItem('access_token');
      const refreshToken = localStorage.getItem('refresh_token');
      const userJson = localStorage.getItem('user');

      if (accessToken && refreshToken && userJson) {
        try {
          const user = JSON.parse(userJson);
          setState({
            user,
            access_token: accessToken,
            refresh_token: refreshToken,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('user');
          setState(prev => ({ ...prev, isLoading: false }));
        }
      } else {
        setState(prev => ({ ...prev, isLoading: false }));
      }
    };

    initAuth();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setState(prev => ({ ...prev, isLoading: true }));

    // 0. Con VITE_API_URL se intenta primero la autenticación real.
    // Los errores HTTP (401/403) no se ocultan con un fallback local.
    if (DEMO_API_ENABLED) {
      try {
        const response = await authService.login({ email, password });
        const { access_token, refresh_token } = response;
        localStorage.setItem('access_token', access_token);
        localStorage.setItem('refresh_token', refresh_token);
        const user = await authService.me();
        localStorage.setItem('user', JSON.stringify(user));
        setState({ user, access_token, refresh_token, isAuthenticated: true, isLoading: false });
        return;
      } catch (error: any) {
        if (error.response) {
          setState(prev => ({ ...prev, isLoading: false }));
          throw error;
        }
        // Solo una indisponibilidad de red permite continuar en modo local.
      }
    }

    // 1. Autenticación MOCK local (fallback demo sin API)
    const demoEntry = resolverUsuarioDemo(email);
    if (demoEntry && demoEntry.password === password) {
      const { access_token, refresh_token } = generateMockTokens();
      const user = demoEntry.user;

      localStorage.setItem('access_token', access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('user', JSON.stringify(user));

      setState({
        user,
        access_token,
        refresh_token,
        isAuthenticated: true,
        isLoading: false,
      });
      return;
    }

    // 2. Fallback a API real (si existe backend)
    try {
      const response = await authService.login({ email, password });
      const { access_token, refresh_token } = response;

      localStorage.setItem('access_token', access_token);
      localStorage.setItem('refresh_token', refresh_token);

      const user = await authService.me();

      localStorage.setItem('user', JSON.stringify(user));

      setState({
        user,
        access_token,
        refresh_token,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      setState(prev => ({ ...prev, isLoading: false }));
      throw error;
    }
  }, []);

  // Cambio rápido de rol para la demo:
  // conserva el estado del WMS para que los cambios de un rol
  // sigan siendo visibles al entrar con otro.
  const loginAsDemo = useCallback(async (email: string): Promise<boolean> => {
    if (DEMO_API_ENABLED) {
      try {
        await login(email, 'demo123');
        return true;
      } catch {
        return false;
      }
    }

    const demoEntry = resolverUsuarioDemo(email);
    if (!demoEntry) return false;

    const { access_token, refresh_token } = generateMockTokens();
    const user = demoEntry.user;

    localStorage.setItem('access_token', access_token);
    localStorage.setItem('refresh_token', refresh_token);
    localStorage.setItem('user', JSON.stringify(user));

    setState({
      user,
      access_token,
      refresh_token,
      isAuthenticated: true,
      isLoading: false,
    });
    return true;
  }, [login]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignorar errores de logout
    } finally {
      // Solo limpiamos las claves de autenticación.
      // El estado del WMS (wms_demo_state_v1) se conserva para que
      // los cambios hechos por un rol sigan visibles al entrar con otro.
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      setState({
        user: null,
        access_token: null,
        refresh_token: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!state.access_token) return;
    try {
      const user = await authService.me();
      setState(prev => ({ ...prev, user }));
      localStorage.setItem('user', JSON.stringify(user));
    } catch {
      await logout();
    }
  }, [state.access_token, logout]);

  const checkPermission = useCallback((permission: string) => {
    if (!state.user) return false;
    return hasPermission(state.user.rol, permission);
  }, [state.user]);

  const checkAnyPermission = useCallback((permissions: string[]) => {
    return permissions.some(checkPermission);
  }, [checkPermission]);

  const checkRole = useCallback((roles: UserRole[]) => {
    if (!state.user) return false;
    return roles.includes(state.user.rol);
  }, [state.user]);

  const value: AuthContextType = {
    ...state,
    login,
    loginAsDemo,
    logout,
    hasPermission: checkPermission,
    hasAnyPermission: checkAnyPermission,
    hasRole: checkRole,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}

// Hook para permisos específicos
export function usePermission(permission: string) {
  const { hasPermission } = useAuth();
  return hasPermission(permission);
}

export function useRole() {
  const { user } = useAuth();
  return {
    role: user?.rol,
    roleName: user ? getRoleDisplayName(user.rol) : null,
    isAuthenticated: !!user,
  };
}