// ============================================================================
// AUTH CONTEXT - WMS E-commerce
// Manejo de autenticación, tokens, permisos RBAC
// ============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type { AuthState, Usuario, UserRole, TokenResponse } from '@types';
import { hasPermission, getRoleDisplayName } from '@types';
import { authService } from '@services/api';

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasRole: (roles: UserRole[]) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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
    const initAuth = async () => {
      const accessToken = localStorage.getItem('access_token');
      const refreshToken = localStorage.getItem('refresh_token');

      if (accessToken && refreshToken) {
        try {
          setState(prev => ({ ...prev, access_token: accessToken, refresh_token: refreshToken }));
          const response = await authService.me();
          setState(prev => ({
            ...prev,
            user: response.data,
            isAuthenticated: true,
            isLoading: false,
          }));
        } catch {
          // Token inválido - limpiar
          localStorage.clear();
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
    try {
      const response = await authService.login({ email, password });
      const { access_token, refresh_token } = response.data;

      localStorage.setItem('access_token', access_token);
      localStorage.setItem('refresh_token', refresh_token);

      const userResponse = await authService.me();

      setState({
        user: userResponse.data,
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

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignorar errores de logout
    } finally {
      localStorage.clear();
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
      const response = await authService.me();
      setState(prev => ({ ...prev, user: response.data }));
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