// ============================================================================
// MAIN LAYOUT - Wrapper principal con Sidebar + Header + Outlet
// ============================================================================

import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { clsx } from 'clsx';

export function MainLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar />

      {/* Header */}
      <Header />

      {/* Contenido Principal */}
      <main
        id="main-content"
        className={clsx(
          'min-h-screen transition-all duration-300 lg:ml-72',
          'pt-16' // Altura del header
        )}
        role="main"
        tabIndex={-1}
      >
        <div className="p-4 sm:p-6 lg:p-8">
          {/* Focus management para accesibilidad */}
          <Outlet />
        </div>
      </main>

      {/* Skip link para accesibilidad */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 bg-primary-600 text-white px-4 py-2 rounded-lg"
      >
        Saltar al contenido principal
      </a>
    </div>
  );
}

// Layout para páginas de autenticación (login, etc.)
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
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