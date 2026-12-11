// ============================================================================
// HEADER - Barra superior con usuario, notificaciones, búsqueda global
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '@context/AuthContext';
import { Search, Bell, Moon, Sun, LogOut, User, Settings, HelpCircle, ChevronDown, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useNavigate } from 'react-router-dom';

export function Header() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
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
      if (searchRef.current) searchRef.current.blur();
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Notificaciones mock
  const notifications = [
    { id: 1, tipo: 'warning', mensaje: 'Ola OLA-2026-001234 tiene 15 pedidos en riesgo SLA', tiempo: 'hace 5 min', leida: false },
    { id: 2, tipo: 'info', mensaje: 'Nueva versión 1.2.0 disponible', tiempo: 'hace 1 hora', leida: false },
    { id: 3, tipo: 'success', mensaje: 'Importación de 500 SKUs completada', tiempo: 'hace 3 horas', leida: true },
    { id: 4, tipo: 'danger', mensaje: 'API Transportadora Servientrega con latencia alta', tiempo: 'hace 6 horas', leida: false },
  ];

  const unreadCount = notifications.filter(n => !n.leida).length;

  return (
    <header
      className={clsx(
        'fixed top-0 right-0 z-30 h-16 bg-white border-b border-gray-200 transition-all duration-300',
        'lg:ml-72'
      )}
      role="banner"
    >
      <div className="flex items-center justify-between h-full px-4 sm:px-6">
        {/* Lado izquierdo - Mobile menu toggle + Búsqueda global */}
        <div className="flex items-center gap-4 flex-1">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
            aria-label="Abrir menú"
            aria-expanded={sidebarOpen}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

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
        <div className="flex items-center gap-2">
          {/* Modo Oscuro */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
            aria-label={darkMode ? 'Modo claro' : 'Modo oscuro'}
            aria-pressed={darkMode}
          >
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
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
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50 animate-in">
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

      {/* Overlay para móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </header>
  );
}

function getRoleDisplayName(role: string): string {
  const names: Record<string, string> = {
    PICKER: 'Picker / Preparador',
    PACKER: 'Packer / Empaquetador',
    COORDINADOR_INBOUND: 'Coordinador Inbound',
    COORDINADOR_ALMACENAMIENTO: 'Coordinador Almacenamiento',
    COORDINADOR_OLAS: 'Coordinador Olás',
    COORDINADOR_OUTBOUND: 'Coordinador Outbound',
    COORDINADOR_DEVOLUCIONES: 'Coordinador Devoluciones',
    ANALISTA_DATOS: 'Analista de Datos',
    ADMIN_WMS: 'Administrador WMS',
    ADMIN_SISTEMA: 'Administrador Sistema',
  };
  return names[role] || role;
}

function getRoleColor(role: string): string {
  const colors: Record<string, string> = {
    PICKER: 'bg-blue-100 text-blue-800',
    PACKER: 'bg-green-100 text-green-800',
    COORDINADOR_INBOUND: 'bg-purple-100 text-purple-800',
    COORDINADOR_ALMACENAMIENTO: 'bg-indigo-100 text-indigo-800',
    COORDINADOR_OLAS: 'bg-orange-100 text-orange-800',
    COORDINADOR_OUTBOUND: 'bg-red-100 text-red-800',
    COORDINADOR_DEVOLUCIONES: 'bg-pink-100 text-pink-800',
    ANALISTA_DATOS: 'bg-teal-100 text-teal-800',
    ADMIN_WMS: 'bg-gray-100 text-gray-800',
    ADMIN_SISTEMA: 'bg-black text-white',
  };
  return colors[role] || 'bg-gray-100 text-gray-800';
}