// ============================================================================
// HEADER - Barra superior con usuario, notificaciones, búsqueda global
// ============================================================================

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useWmsData } from '../../context/WmsDataContext';
import { getRoleDisplayName, getRoleColor } from '../../types';
import { Search, Bell, Moon, Sun, LogOut, User, Settings, HelpCircle, ChevronDown, X, Package } from 'lucide-react';
import { clsx } from 'clsx';
import { useNavigate } from 'react-router-dom';

function tiempoRelativo(fecha: string): string {
  const diff = Date.now() - new Date(fecha).getTime();
  const minutos = Math.max(1, Math.round(diff / 60000));
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return `hace ${Math.round(horas / 24)} d`;
}

export function Header({
  onMenuClick,
  sidebarOpen,
  sidebarCollapsed,
}: {
  onMenuClick: () => void;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
}) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { eventos, conexion, sincronizarAhora } = useWmsData();
  const navigate = useNavigate();
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Cerrar menús al hacer click fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Búsqueda global
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/buscar?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setShowMobileSearch(false);
      if (searchRef.current) searchRef.current.blur();
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Notificaciones = actividad real de todos los roles
  const notifications = eventos.slice(0, 5).map(evento => ({
    id: evento.id,
    tipo: evento.tipo === 'SUCCESS' ? 'success' : evento.tipo === 'WARNING' ? 'warning' : evento.tipo === 'DANGER' ? 'danger' : 'info',
    mensaje: `${evento.usuario}: ${evento.accion}`,
    detalle: evento.detalle,
    tiempo: tiempoRelativo(evento.fecha),
    leida: false,
  }));

  const unreadCount = notifications.filter(n => !n.leida).length;

  return (
    <header
      className={clsx(
        'fixed left-0 right-0 top-0 z-30 h-16 border-b border-gray-200 bg-white transition-all duration-300',
        sidebarCollapsed ? 'lg:left-20' : 'lg:left-72'
      )}
      role="banner"
    >
      <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
        {/* Lado izquierdo - Mobile menu toggle + Búsqueda global */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
            aria-label="Abrir menú"
            aria-expanded={sidebarOpen}
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary-600">
              <Package className="h-4 w-4 text-white" />
            </div>
            <span className="truncate text-sm font-bold text-gray-900">WMS</span>
          </div>

          {/* Búsqueda Global */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar pedidos, SKUs, ubicaciones, usuarios... (Ctrl+K)"
                className="input pl-10 pr-4"
                aria-label="Búsqueda global"
                autoComplete="off"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Lado derecho - Acciones de usuario */}
        <div className="flex flex-shrink-0 items-center gap-0.5 sm:gap-2">
          <button
            onClick={() => void sincronizarAhora()}
            className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-gray-500 hover:bg-gray-100"
            title={conexion === 'CONECTADO' ? 'Datos compartidos en PostgreSQL. Sincronizar ahora.' : 'Modo local. Sincronizar ahora.'}
          >
            <span className={clsx(
              'h-2 w-2 rounded-full',
              conexion === 'CONECTADO' && 'bg-success-500',
              conexion === 'CONECTANDO' && 'animate-pulse bg-warning-500',
              conexion === 'ERROR' && 'bg-danger-500',
              conexion === 'LOCAL' && 'bg-gray-400',
            )} />
            <span className="hidden lg:inline">
              {conexion === 'CONECTADO' ? 'En vivo' : conexion === 'CONECTANDO' ? 'Conectando' : conexion === 'ERROR' ? 'Sin conexión' : 'Modo local'}
            </span>
          </button>

          <button
            onClick={() => setShowMobileSearch(open => !open)}
            className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 md:hidden"
            aria-label="Abrir búsqueda"
            aria-expanded={showMobileSearch}
          >
            <Search className="h-5 w-5" />
          </button>

          {/* Modo Oscuro */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
            aria-label={isDark ? 'Modo claro' : 'Modo oscuro'}
            aria-pressed={isDark}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          {/* Notificaciones */}
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={clsx('relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors', showNotifications && 'bg-gray-100')}
              aria-label={`Notificaciones${unreadCount > 0 ? `, ${unreadCount} sin leer` : ''}`}
              aria-expanded={showNotifications}
              aria-haspopup="true"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-danger-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="animate-in fixed inset-x-3 top-[4.5rem] z-50 rounded-xl border border-gray-200 bg-white py-2 shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
                <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Notificaciones</h3>
                  {unreadCount > 0 && (
                    <button className="text-sm text-primary-600 hover:text-primary-700">Marcar todas como leídas</button>
                  )}
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notifications.map(notif => (
                    <button
                      key={notif.id}
                      className={clsx('w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors', !notif.leida && 'bg-primary-50/50')}
                    >
                      <div className="flex items-start gap-3">
                        <div className={clsx('w-2 h-2 mt-2 rounded-full flex-shrink-0', notif.tipo === 'danger' && 'bg-danger-500', notif.tipo === 'warning' && 'bg-warning-500', notif.tipo === 'success' && 'bg-success-500', notif.tipo === 'info' && 'bg-primary-500')} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900">{notif.mensaje}</p>
                          {notif.detalle && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{notif.detalle}</p>}
                          <p className="text-xs text-gray-500 mt-0.5">{notif.tiempo}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="px-4 py-3 border-t border-gray-200">
                  <button className="w-full text-sm text-primary-600 hover:text-primary-700 font-medium">Ver todas las notificaciones</button>
                </div>
              </div>
            )}
          </div>

          {/* Menú Usuario */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className={clsx('flex items-center gap-2 p-2 rounded-lg hover:bg-gray-100 transition-colors', showUserMenu && 'bg-gray-100')}
              aria-label="Menú de usuario"
              aria-expanded={showUserMenu}
              aria-haspopup="true"
            >
              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-primary-600" />
              </div>
              <span className="hidden sm:block text-sm font-medium text-gray-700">{user?.nombre}</span>
              <ChevronDown className={clsx('w-4 h-4 text-gray-500 transition-transform', showUserMenu && 'rotate-180')} />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50 animate-in">
                <div className="px-4 py-3 border-b border-gray-200">
                  <p className="text-sm font-medium text-gray-900">{user?.nombre}</p>
                  <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                  <span className={clsx('badge mt-1', getRoleColor(user?.rol!))}>
                    {getRoleDisplayName(user?.rol!)}
                  </span>
                </div>
                <nav className="px-2 py-1">
                  <a href="/perfil" className="flex items-center gap-3 px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-100 transition-colors">
                    <User className="w-5 h-5" /> Perfil
                  </a>
                  <a href="/configuracion" className="flex items-center gap-3 px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-100 transition-colors">
                    <Settings className="w-5 h-5" /> Configuración
                  </a>
                  <a href="/ayuda" className="flex items-center gap-3 px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-100 transition-colors">
                    <HelpCircle className="w-5 h-5" /> Ayuda y Soporte
                  </a>
                </nav>
                <div className="border-t border-gray-200 pt-2 px-2">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-danger-600 rounded-lg hover:bg-danger-50 transition-colors"
                  >
                    <LogOut className="w-5 h-5" /> Cerrar sesión
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showMobileSearch && (
        <form onSubmit={handleSearch} className="absolute left-0 right-0 top-16 border-b border-gray-200 bg-white p-3 shadow-lg md:hidden">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar pedidos, SKUs o usuarios…"
              className="input pl-10 pr-10"
              aria-label="Búsqueda global móvil"
              autoFocus
            />
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setShowMobileSearch(false); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              aria-label="Cerrar búsqueda"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </form>
      )}
    </header>
  );
}