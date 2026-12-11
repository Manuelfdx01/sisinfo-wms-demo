// ============================================================================
// APP PRINCIPAL - WMS E-commerce Fulfillment Frontend
// Rutas, providers, layout, autenticación
// ============================================================================

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from '@context/AuthContext';
import { MainLayout, AuthLayout } from '@components/Layout/MainLayout';
import { Header } from '@components/Layout/Header';
import { Sidebar } from '@components/Layout/Sidebar';

// Páginas
import { Dashboard } from '@pages/Dashboard';
import { Pedidos } from '@pages/Pedidos';
import { Analytics } from '@pages/Analytics';
import { ImportExport } from '@pages/ImportExport';

// Páginas placeholder (se desarrollarán después)
const PlaceholderPage = ({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) => (
  <div className="p-8 text-center">
    <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-primary-100 flex items-center justify-center">{icon}</div>
    <h2 className="text-2xl font-bold text-gray-900 mb-2">{title}</h2>
    <p className="text-gray-500 mb-6">{description}</p>
    <div className="text-sm text-gray-400">🚧 En desarrollo - Próxima iteración</div>
  </div>
);

// Icons para placeholders
const Icons = {
  Olases: () => <svg className="w-10 h-10 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
  Picking: () => <svg className="w-10 h-10 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>,
  Packing: () => <svg className="w-10 h-10 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>,
  Inventario: () => <svg className="w-10 h-10 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3" stroke="currentColor" strokeWidth="2"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12c0 1.657-3.582 3-8 3s-8-1.343-8-3"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5v14c0 1.657 3.582 3 8 3s8-1.343 8-3V5"/></svg>,
  Despacho: () => <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /></svg>,
  Devoluciones: () => <svg className="w-10 h-10 text-pink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
  Maestros: () => <svg className="w-10 h-10 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 1v2m0 18v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M1 12h2m18 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" /></svg>,
  Config: () => <svg className="w-10 h-10 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 1v2m0 18v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M1 12h2m18 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" /></svg>,
};

// Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 min
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Rutas protegidas
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// Login Page
function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Credenciales inválidas');
    } finally {
      setLoading(false);
    }
  };

  // Demo credentials helper
  const demoUsers = [
    { email: 'coord.operaciones@empresa.com', role: 'COORDINADOR_OLAS', pass: 'demo123' },
    { email: 'analista.datos@empresa.com', role: 'ANALISTA_DATOS', pass: 'demo123' },
    { email: 'picker1@empresa.com', role: 'PICKER', pass: 'demo123' },
    { email: 'packer1@empresa.com', role: 'PACKER', pass: 'demo123' },
  ];

  return (
    <AuthLayout>
      <div className="card p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-primary-600 flex items-center justify-center">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">WMS E-commerce</h1>
          <p className="text-gray-500 mt-1">SISINFO 2026 - Iniciar sesión</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger-50 border border-danger-200 rounded-lg text-danger-700 text-sm" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              placeholder="usuario@empresa.com"
              required
              autoComplete="email"
            />
          </div>
          <div>
            <label htmlFor="password" className="label">Contraseña</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full btn-lg">
            {loading ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                Iniciando...
              </>
            ) : (
              'Iniciar Sesión'
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-gray-200">
          <p className="text-sm text-gray-500 mb-3">Usuarios demo (contraseña: demo123):</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {demoUsers.map(u => (
              <button
                key={u.email}
                type="button"
                onClick={() => { setEmail(u.email); setPassword('demo123'); }}
                className="p-2 text-left bg-gray-50 rounded hover:bg-gray-100 transition-colors"
              >
                <p className="font-medium text-gray-900">{u.email}</p>
                <p className="text-gray-500">{u.role}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}

// App Routes
function AppRoutes() {
  return (
    <Routes>
      {/* Login */}
      <Route path="/login" element={<LoginPage />} />

      {/* App principal con layout */}
      <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/pedidos" element={<Pedidos />} />
        <Route path="/pedidos/riesgo-sla" element={<PlaceholderPage title="Pedidos en Riesgo SLA" description="Vista filtrada de pedidos con menos de 4 horas para cumplir SLA" icon={<Icons.Flag />} />} />
        <Route path="/pedidos/nuevo" element={<PlaceholderPage title="Nuevo Pedido Manual" description="Formulario para crear pedidos excepcionales" icon={<Icons.Package />} />} />
        <Route path="/pedidos/importar" element={<PlaceholderPage title="Importar Pedidos" description="Carga masiva de pedidos desde archivo" icon={<Icons.Upload />} />} />

        <Route path="/olas" element={<PlaceholderPage title="Gestión de Olás" description="Liberación dinámica por SLA, optimización de olas" icon={<Icons.Olases />} />} />
        <Route path="/olas/crear" element={<PlaceholderPage title="Crear Ola" description="Asistente para crear nuevas olas de liberación" icon={<Icons.Plus />} />} />
        <Route path="/olas/optimizar" element={<PlaceholderPage title="Optimizar Olás" description="Algoritmo de optimización de olas por restricciones" icon={<Icons.Zap />} />} />

        <Route path="/picking/tareas" element={<PlaceholderPage title="Tareas de Picking" description="Gestión y seguimiento de tareas RF" icon={<Icons.Picking />} />} />
        <Route path="/picking/mis-tareas" element={<PlaceholderPage title="Mis Tareas (RF)" description="Vista móvil para pickers en terminales" icon={<Icons.Picking />} />} />
        <Route path="/picking/rutas" element={<PlaceholderPage title="Rutas Optimizadas" description="Secuencias de picking optimizadas por distancia" icon={<Icons.Truck />} />} />
        <Route path="/picking/estadisticas" element={<PlaceholderPage title="Estadísticas Picker" description="Productividad individual y grupal" icon={<Icons.BarChart3 />} />} />

        <Route path="/packing/tareas" element={<PlaceholderPage title="Tareas de Packing" description="Verificación, peso, etiquetado integrado" icon={<Icons.Packing />} />} />
        <Route path="/packing/estaciones" element={<PlaceholderPage title="Estaciones Packing" description="Gestión de estaciones con balanza e impresora" icon={<Icons.Warehouse />} />} />
        <Route path="/packing/cola" element={<PlaceholderPage title="Cola por Estación" description="Vista en tiempo real de colas de packing" icon={<Icons.Clock />} />} />
        <Route path="/packing/estadisticas" element={<PlaceholderPage title="Estadísticas Packer" description="Eficiencia y calidad por packer" icon={<Icons.BarChart3 />} />} />

        <Route path="/inventario" element={<PlaceholderPage title="Stock Actual" description="Inventario por ubicación, lote, vencimiento" icon={<Icons.Inventario />} />} />
        <Route path="/inventario/ubicaciones" element={<PlaceholderPage title="Ubicaciones" description="Slotting ABC, capacidades, ocupaciones" icon={<Icons.Warehouse />} />} />
        <Route path="/inventario/movimientos" element={<PlaceholderPage title="Movimientos Inventario" description="Historial de entradas, salidas, ajustes" icon={<Icons.RotateCcw />} />} />
        <Route path="/inventario/conteo" element={<PlaceholderPage title="Conteo Cíclico" description="Programación y ejecución de conteos" icon={<Icons.Check />} />} />
        <Route path="/inventario/reabastecimiento" element={<PlaceholderPage title="Reabastecimiento" description="Mín/máx predictivo por demanda" icon={<Icons.RotateCcw />} />} />

        <Route path="/despacho/manifiestos" element={<PlaceholderPage title="Manifiestos" description="Consolidación y despacho a transportadoras" icon={<Icons.Despacho />} />} />
        <Route path="/despacho/listos" element={<PlaceholderPage title="Pedidos Listos" description="Pedidos empaquetados esperando despacho" icon={<Icons.Package />} />} />
        <Route path="/despacho/transportadoras" element={<PlaceholderPage title="Transportadoras" description="Configuración APIs, servicios, SLAs" icon={<Icons.Truck />} />} />

        <Route path="/devoluciones" element={<PlaceholderPage title="Gestión RMA" description="Recepción, triaje, reingreso de devoluciones" icon={<Icons.Devoluciones />} />} />
        <Route path="/devoluciones/triaje" element={<PlaceholderPage title="Pendientes Triaje" description="Devoluciones esperando clasificación" icon={<Icons.Scale />} />} />
        <Route path="/devoluciones/reingreso" element={<PlaceholderPage title="Reingreso Stock" description="Devoluciones clasificadas para reingresar a vendible" icon={<Icons.Warehouse />} />} />
        <Route path="/devoluciones/kpis" element={<PlaceholderPage title="KPIs Devoluciones" description="Tiempo reingreso, tasa recuperación, merma" icon={<Icons.BarChart3 />} />} />

        <Route path="/analytics" element={<Analytics />} />
        <Route path="/import-export" element={<ImportExport />} />

        <Route path="/maestros/skus" element={<PlaceholderPage title="SKUs / Productos" description="Maestro de productos con clase ABC, dimensiones, valor" icon={<Icons.Package />} />} />
        <Route path="/maestros/canales" element={<PlaceholderPage title="Canales" description="Marketplaces, tienda propia, APIs, webhooks" icon={<Icons.Globe />} />} />
        <Route path="/maestros/transportadoras" element={<PlaceholderPage title="Transportadoras" description="Configuración APIs, generación guías, tracking" icon={<Icons.Truck />} />} />
        <Route path="/maestros/usuarios" element={<PlaceholderPage title="Usuarios y RBAC" description="Gestión de usuarios, roles, zonas asignadas" icon={<Icons.Users />} />} />
        <Route path="/maestros/reglas-calidad" element={<PlaceholderPage title="Reglas Calidad Datos" description="Validaciones automáticas (Sección 9.4)" icon={<Icons.Check />} />} />

        <Route path="/configuracion" element={<PlaceholderPage title="Configuración General" description="Parámetros del WMS, umbrales, reglas negocio" icon={<Icons.Config />} />} />
        <Route path="/configuracion/integraciones" element={<PlaceholderPage title="Integraciones" description="APIs externas, webhooks, contratos" icon={<Icons.Link />} />} />
        <Route path="/configuracion/notificaciones" element={<PlaceholderPage title="Notificaciones" description="Alertas, email, push, webhooks" icon={<Icons.Bell />} />} />
        <Route path="/configuracion/auditoria" element={<PlaceholderPage title="Auditoría" description="Logs de cambios, trazabilidad, compliance" icon={<Icons.FileText />} />} />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

// App Principal
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <div className="min-h-screen bg-gray-50">
            <AppRoutes />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: { background: '#363636', color: '#fff' },
                success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
                error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
              }}
            />
          </div>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;