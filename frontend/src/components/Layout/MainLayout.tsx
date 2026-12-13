// ============================================================================
// MAIN LAYOUT - Wrapper principal con Sidebar + Header + Outlet
// Navegación responsive: drawer en móvil/tablet y sidebar fijo en escritorio.
// ============================================================================

import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { clsx } from 'clsx';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed(collapsed => !collapsed)}
      />

      {mobileMenuOpen && (
        <button
          className="fixed inset-0 z-40 bg-gray-900/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Cerrar menú de navegación"
        />
      )}

      <Header
        sidebarOpen={mobileMenuOpen}
        sidebarCollapsed={sidebarCollapsed}
        onMenuClick={() => setMobileMenuOpen(open => !open)}
      />

      <main
        id="main-content"
        className={clsx(
          'min-h-screen min-w-0 pt-16 transition-all duration-300',
          sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72',
        )}
        role="main"
        tabIndex={-1}
      >
        <div className="mx-auto w-full max-w-[1800px] p-3 sm:p-5 md:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>

      <a
        href="#main-content"
        className="sr-only z-[60] bg-primary-600 px-4 py-2 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg"
      >
        Saltar al contenido principal
      </a>
    </div>
  );
}

// Layout para páginas de autenticación (login, etc.)
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 p-3 sm:p-6">
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}

// Layout para páginas públicas/landing
export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      {children}
    </div>
  );
}
