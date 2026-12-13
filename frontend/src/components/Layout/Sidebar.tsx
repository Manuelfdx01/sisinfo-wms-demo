// ============================================================================
// SIDEBAR - Navegación principal por roles
// ============================================================================

import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getRoleDisplayName, getRoleColor } from '../../types';
import {
  LayoutDashboard,
  Activity,
  Package,
  Truck,
  RotateCcw,
  Users,
  BarChart3,
  Settings,
  Warehouse,
  ClipboardList,
  Scale,
  ShoppingCart,
  FileText,
  Bell,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  permissions?: string[];
  roles?: string[];
  children?: NavItem[];
  badge?: string | number;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    label: 'Operación en Vivo',
    href: '/operacion',
    icon: <Activity className="w-5 h-5" />,
  },
  {
    label: 'Pedidos',
    href: '/pedidos',
    icon: <ShoppingCart className="w-5 h-5" />,
    permissions: ['pedidos:read'],
    children: [
      { label: 'Lista de Pedidos', href: '/pedidos', icon: <ClipboardList className="w-4 h-4" />, permissions: ['pedidos:read'] },
      { label: 'Pedidos en Riesgo SLA', href: '/pedidos/riesgo-sla', icon: <Bell className="w-4 h-4" />, permissions: ['pedidos:read'] },
      { label: 'Importar Pedidos', href: '/pedidos/importar', icon: <FileText className="w-4 h-4" />, permissions: ['pedidos:create'] },
    ],
  },
  {
    label: 'Olás / Liberación',
    href: '/olas',
    icon: <RotateCcw className="w-5 h-5" />,
    permissions: ['olas:read'],
    children: [
      { label: 'Gestión de Olás', href: '/olas', icon: <RotateCcw className="w-4 h-4" />, permissions: ['olas:read'] },
      { label: 'Crear Ola', href: '/olas/crear', icon: <Package className="w-4 h-4" />, permissions: ['olas:create'] },
      { label: 'Optimizar Olás', href: '/olas/optimizar', icon: <Scale className="w-4 h-4" />, permissions: ['olas:manage'] },
    ],
  },
  {
    label: 'Picking',
    href: '/picking',
    icon: <Warehouse className="w-5 h-5" />,
    permissions: ['picking:read'],
    children: [
      { label: 'Tareas de Picking', href: '/picking/tareas', icon: <ClipboardList className="w-4 h-4" />, permissions: ['picking:read'] },
      { label: 'Mis Tareas (RF)', href: '/picking/mis-tareas', icon: <Package className="w-4 h-4" />, permissions: ['picking:execute'] },
      { label: 'Rutas Optimizadas', href: '/picking/rutas', icon: <Truck className="w-4 h-4" />, permissions: ['picking:read'] },
      { label: 'Estadísticas Picker', href: '/picking/estadisticas', icon: <BarChart3 className="w-4 h-4" />, permissions: ['picking:read'] },
    ],
  },
  {
    label: 'Packing',
    href: '/packing',
    icon: <Package className="w-5 h-5" />,
    permissions: ['packing:read'],
    children: [
      { label: 'Tareas de Packing', href: '/packing/tareas', icon: <ClipboardList className="w-4 h-4" />, permissions: ['packing:read'] },
      { label: 'Estaciones', href: '/packing/estaciones', icon: <Warehouse className="w-4 h-4" />, permissions: ['packing:read'] },
      { label: 'Cola por Estación', href: '/packing/cola', icon: <ShoppingCart className="w-4 h-4" />, permissions: ['packing:read'] },
      { label: 'Estadísticas Packer', href: '/packing/estadisticas', icon: <BarChart3 className="w-4 h-4" />, permissions: ['packing:read'] },
    ],
  },
  {
    label: 'Inventario',
    href: '/inventario',
    icon: <Warehouse className="w-5 h-5" />,
    permissions: ['inventario:read'],
    children: [
      { label: 'Stock Actual', href: '/inventario', icon: <Package className="w-4 h-4" />, permissions: ['inventario:read'] },
      { label: 'Ubicaciones', href: '/inventario/ubicaciones', icon: <Warehouse className="w-4 h-4" />, permissions: ['ubicaciones:read'] },
      { label: 'Movimientos', href: '/inventario/movimientos', icon: <RotateCcw className="w-4 h-4" />, permissions: ['inventario:read'] },
      { label: 'Conteo Cíclico', href: '/inventario/conteo', icon: <ClipboardList className="w-4 h-4" />, permissions: ['inventario:manage'] },
      { label: 'Reabastecimiento', href: '/inventario/reabastecimiento', icon: <RotateCcw className="w-4 h-4" />, permissions: ['reabastecimiento:manage'] },
    ],
  },
  {
    label: 'Despacho',
    href: '/despacho',
    icon: <Truck className="w-5 h-5" />,
    permissions: ['despacho:read'],
    children: [
      { label: 'Manifiestos', href: '/despacho/manifiestos', icon: <FileText className="w-4 h-4" />, permissions: ['despacho:read'] },
      { label: 'Pedidos Listos', href: '/despacho/listos', icon: <Package className="w-4 h-4" />, permissions: ['despacho:read'] },
      { label: 'Transportadoras', href: '/despacho/transportadoras', icon: <Truck className="w-4 h-4" />, permissions: ['transportadoras:manage'] },
    ],
  },
  {
    label: 'Devoluciones',
    href: '/devoluciones',
    icon: <RotateCcw className="w-5 h-5" />,
    permissions: ['devoluciones:read'],
    children: [
      { label: 'Gestión RMA', href: '/devoluciones', icon: <ClipboardList className="w-4 h-4" />, permissions: ['devoluciones:read'] },
      { label: 'Pendientes Triaje', href: '/devoluciones/triaje', icon: <Scale className="w-4 h-4" />, permissions: ['triaje:execute'] },
      { label: 'Reingreso Stock', href: '/devoluciones/reingreso', icon: <Warehouse className="w-4 h-4" />, permissions: ['reingreso:execute'] },
      { label: 'KPIs Devoluciones', href: '/devoluciones/kpis', icon: <BarChart3 className="w-4 h-4" />, permissions: ['devoluciones:read'] },
    ],
  },
  {
    label: 'Analítica',
    href: '/analytics',
    icon: <BarChart3 className="w-5 h-5" />,
    permissions: ['analytics:read'],
    children: [
      { label: 'KPIs Ejecutivos', href: '/analytics/kpis', icon: <LayoutDashboard className="w-4 h-4" />, permissions: ['kpis:read'] },
      { label: 'Cuellos de Botella', href: '/analytics/cuellos-botella', icon: <Scale className="w-4 h-4" />, permissions: ['analytics:read'] },
      { label: 'Simulación TOC', href: '/analytics/toc', icon: <RotateCcw className="w-4 h-4" />, permissions: ['analytics:read'] },
      { label: 'Process Mining', href: '/analytics/process-mining', icon: <FileText className="w-4 h-4" />, permissions: ['process_mining:read'] },
      { label: 'Reportes', href: '/analytics/reportes', icon: <FileText className="w-4 h-4" />, permissions: ['reportes:generate'] },
    ],
  },
  {
    label: 'Maestros',
    href: '/maestros',
    icon: <Settings className="w-5 h-5" />,
    roles: ['ADMIN_WMS', 'ADMIN_SISTEMA', 'COORDINADOR_ALMACENAMIENTO', 'COORDINADOR_INBOUND'],
    children: [
      { label: 'SKUs / Productos', href: '/maestros/skus', icon: <Package className="w-4 h-4" />, permissions: ['skus:read'] },
      { label: 'Canales', href: '/maestros/canales', icon: <ShoppingCart className="w-4 h-4" />, permissions: ['canales:manage'] },
      { label: 'Transportadoras', href: '/maestros/transportadoras', icon: <Truck className="w-4 h-4" />, permissions: ['transportadoras:manage'] },
      { label: 'Usuarios', href: '/maestros/usuarios', icon: <Users className="w-4 h-4" />, permissions: ['usuarios:manage'] },
      { label: 'Reglas Calidad', href: '/maestros/reglas-calidad', icon: <Scale className="w-4 h-4" />, permissions: ['reglas_calidad:manage'] },
    ],
  },
  {
    label: 'Import/Export',
    href: '/import-export',
    icon: <FileText className="w-5 h-5" />,
    permissions: ['import_export:read'],
    children: [
      { label: 'Exportar Datos', href: '/import-export/exportar', icon: <FileText className="w-4 h-4" />, permissions: ['export:execute'] },
      { label: 'Importar Datos', href: '/import-export/importar', icon: <FileText className="w-4 h-4" />, permissions: ['import:execute'] },
      { label: 'Plantillas', href: '/import-export/plantillas', icon: <FileText className="w-4 h-4" />, permissions: ['import_export:read'] },
      { label: 'Historial', href: '/import-export/historial', icon: <Clock className="w-4 h-4" />, permissions: ['import_export:read'] },
    ],
  },
  {
    label: 'Configuración',
    href: '/configuracion',
    icon: <Settings className="w-5 h-5" />,
    roles: ['ADMIN_WMS', 'ADMIN_SISTEMA'],
    children: [
      { label: 'General', href: '/configuracion/general', icon: <Settings className="w-4 h-4" /> },
      { label: 'Integraciones', href: '/configuracion/integraciones', icon: <Truck className="w-4 h-4" /> },
      { label: 'Notificaciones', href: '/configuracion/notificaciones', icon: <Bell className="w-4 h-4" /> },
      { label: 'Auditoría', href: '/configuracion/auditoria', icon: <FileText className="w-4 h-4" /> },
    ],
  },
];

function Clock({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

export function Sidebar({
  mobileOpen = false,
  onClose = () => undefined,
  collapsed,
  onToggleCollapsed,
}: {
  mobileOpen?: boolean;
  onClose?: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const { hasPermission, hasRole, user } = useAuth();
  const location = useLocation();
  const [openMenus, setOpenMenus] = React.useState<string[]>([]);

  const filterNavItems = (items: NavItem[]): NavItem[] => {
    return items
      .map(item => {
        // Filtrar por roles
        if (item.roles && !hasRole(item.roles as any)) return null;
        // Filtrar por permisos
        if (item.permissions && !item.permissions.some(p => hasPermission(p))) return null;

        // Filtrar children recursivamente
        if (item.children) {
          const filteredChildren = filterNavItems(item.children);
          if (filteredChildren.length === 0) return null;
          return { ...item, children: filteredChildren };
        }
        return item;
      })
      .filter((item): item is NavItem => item !== null);
  };

  const filteredItems = filterNavItems(NAV_ITEMS);

  const isActive = (href: string) => location.pathname === href || location.pathname.startsWith(href + '/');
  const isParentActive = (children: NavItem[]) => children.some(child => isActive(child.href));

  const toggleMenu = (href: string) => {
    setOpenMenus(prev => prev.includes(href) ? prev.filter(h => h !== href) : [...prev, href]);
  };

  return (
    <aside
      className={clsx(
        'fixed left-0 top-0 z-50 flex h-[100dvh] w-72 max-w-[88vw] flex-col border-r border-gray-200 bg-white transition-all duration-300 ease-in-out lg:z-40 lg:translate-x-0',
        collapsed ? 'lg:w-20' : 'lg:w-72',
        mobileOpen ? 'visible translate-x-0 shadow-2xl' : 'invisible -translate-x-full lg:visible',
      )}
      aria-label="Navegación principal"
    >
      {/* Header del Sidebar */}
      <div className={clsx('flex h-16 flex-shrink-0 items-center border-b border-gray-200 px-4', collapsed && 'lg:justify-center')}>
        <NavLink
          to="/dashboard"
          onClick={onClose}
          className={clsx('flex min-w-0 items-center gap-3', collapsed && 'lg:hidden')}
          aria-label="WMS E-commerce - Inicio"
        >
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-primary-600">
            <Package className="h-6 w-6 text-white" />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-bold text-gray-900">WMS E-commerce</span>
            <span className="text-xs text-gray-500">SISINFO 2026</span>
          </div>
        </NavLink>

        <NavLink
          to="/dashboard"
          onClick={onClose}
          className={clsx('p-2', collapsed ? 'hidden lg:block' : 'hidden')}
          aria-label="WMS E-commerce - Inicio"
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-primary-600">
            <Package className="h-6 w-6 text-white" />
          </div>
        </NavLink>

        <button
          onClick={onToggleCollapsed}
          className={clsx('ml-auto hidden rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 lg:block', collapsed && 'ml-0')}
          aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        <button
          onClick={onClose}
          className="ml-auto rounded-lg p-2 text-gray-500 hover:bg-gray-100 lg:hidden"
          aria-label="Cerrar menú"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navegación */}
      <nav className="custom-scrollbar flex-1 space-y-1 overflow-y-auto overscroll-contain p-3" role="navigation" aria-label="Menú principal">
        {filteredItems.map((item) => (
          <NavItemComponent
            key={item.href}
            item={item}
            isActive={isActive(item.href)}
            isParentActive={item.children ? isParentActive(item.children) : false}
            isOpen={item.children ? openMenus.includes(item.href) : false}
            onToggle={item.children ? () => toggleMenu(item.href) : undefined}
            collapsed={collapsed}
            onNavigate={onClose}
          />
        ))}
      </nav>

      {/* Footer - Usuario */}
      {user && (
        <div className={clsx('flex-shrink-0 border-t border-gray-200 p-3', collapsed && 'lg:hidden')}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary-100">
              <Package className="h-5 w-5 text-primary-600" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">{user.nombre}</p>
              <p className="truncate text-xs text-gray-500">{user.email}</p>
            </div>
          </div>
          <span className={clsx('badge mt-2 max-w-full whitespace-normal', getRoleColor(user.rol))}>
            {getRoleDisplayName(user.rol)}
          </span>
        </div>
      )}
    </aside>
  );
}

function NavItemComponent({
  item,
  isActive,
  isParentActive,
  isOpen,
  onToggle,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  isParentActive: boolean;
  isOpen: boolean;
  onToggle?: () => void;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const hasChildren = item.children && item.children.length > 0;

  if (collapsed) {
    return (
      <>
        <NavLink
          to={item.href}
          onClick={onNavigate}
          className={clsx(
            'relative hidden h-12 items-center justify-center rounded-lg px-2 transition-colors lg:flex',
            isActive ? 'bg-primary-50 text-primary-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          )}
          title={item.label}
          aria-current={isActive ? 'page' : undefined}
        >
          {item.icon}
          {item.badge && (
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-danger-500 text-xs text-white">
              {Number(item.badge) > 99 ? '99+' : item.badge}
            </span>
          )}
        </NavLink>
        <div className="lg:hidden">
          <NavItemComponent
            item={item}
            isActive={isActive}
            isParentActive={isParentActive}
            isOpen={isOpen}
            onToggle={onToggle}
            collapsed={false}
            onNavigate={onNavigate}
          />
        </div>
      </>
    );
  }

  return (
    <div className="group">
      {hasChildren ? (
        <button
          onClick={onToggle}
          className={clsx(
            'flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
            isParentActive || isActive
              ? 'bg-primary-50 text-primary-700'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          )}
          aria-expanded={isOpen}
          aria-controls={`${item.href}-submenu`}
        >
          <span className="w-5 h-5 flex-shrink-0">{item.icon}</span>
          <span className="flex-1 truncate">{item.label}</span>
          {item.badge && (
            <span className="badge bg-primary-100 text-primary-700 ml-auto">
              {Number(item.badge) > 99 ? '99+' : item.badge}
            </span>
          )}
          <ChevronRight
            className={clsx('w-4 h-4 flex-shrink-0 transition-transform', isOpen && 'rotate-90')}
            aria-hidden="true"
          />
        </button>
      ) : (
        <NavLink
          to={item.href}
          onClick={onNavigate}
          className={clsx(
            'sidebar-link',
            isActive && 'sidebar-link-active'
          )}
          aria-current={isActive ? 'page' : undefined}
        >
          <span className="sidebar-link-icon">{item.icon}</span>
          <span>{item.label}</span>
          {item.badge && (
            <span className="badge bg-primary-100 text-primary-700 ml-auto">
              {Number(item.badge) > 99 ? '99+' : item.badge}
            </span>
          )}
        </NavLink>
      )}

      {hasChildren && (
        <div
          id={`${item.href}-submenu`}
          role="region"
          aria-label={`${item.label} submenu`}
          className={clsx('mt-1 ml-6 space-y-0.5 border-l border-gray-200 pl-2', !isOpen && 'hidden')}
        >
          {item.children?.map((child) => (
            <NavLink
              key={child.href}
              to={child.href}
              onClick={onNavigate}
              className={clsx(
                'sidebar-link',
                location.pathname === child.href && 'sidebar-link-active'
              )}
              aria-current={location.pathname === child.href ? 'page' : undefined}
            >
              <span className="sidebar-link-icon">{child.icon}</span>
              <span>{child.label}</span>
              {child.badge && (
                <span className="badge bg-primary-100 text-primary-700 ml-auto">
                  {Number(child.badge) > 99 ? '99+' : child.badge}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}