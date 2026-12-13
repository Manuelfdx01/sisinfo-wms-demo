// ============================================================================
// APP PRINCIPAL - WMS E-commerce Fulfillment Frontend
// Rutas, providers, layout, autenticación
// ============================================================================

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { WmsDataProvider } from './context/WmsDataContext';
import { MainLayout, AuthLayout } from './components/Layout/MainLayout';

// Páginas
import { Dashboard } from './pages/Dashboard';
import { OperationCenter } from './pages/OperationCenter';
import { Pedidos } from './pages/Pedidos';
import { Analytics } from './pages/Analytics';
import { ImportExport } from './pages/ImportExport';
import { Olas } from './pages/Olas';
import { Picking } from './pages/Picking';
import { Packing } from './pages/Packing';
import { Inventario } from './pages/Inventario';
import { Despacho } from './pages/Despacho';
import { Devoluciones } from './pages/Devoluciones';
import { Usuarios } from './pages/Usuarios';
import { Maestros } from './pages/Maestros';
import { Configuracion } from './pages/Configuracion';
import { ImportarPedidos, NuevoPedido, PedidosRiesgo } from './pages/PedidosExtras';

// Iconos de lucide-react para placeholders
import {
  RotateCcw,
  Package,
  Truck,
  Warehouse,
  RotateCcw as RefreshIcon,
  Users,
  BarChart3,
  Settings,
  ShoppingCart,
  Flag,
  Upload,
  Plus,
  Zap,
  Clock,
  Check,
  Globe,
  Link,
  Bell,
  FileText,
  Scale,
} from 'lucide-react';

// Páginas placeholder (se desarrollarán después)
const PlaceholderPage = ({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) => (
  <div className="p-8 text-center">
    <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-primary-100 flex items-center justify-center">{icon}</div>
    <h2 className="text-2xl font-bold text-gray-900 mb-2">{title}</h2>
    <p className="text-gray-500 mb-6">{description}</p>
    <div className="text-sm text-gray-400">🚧 En desarrollo - Próxima iteración</div>
  </div>
);

// Mapeo de iconos para placeholders usando componentes de lucide-react
const Icons = {
  Olases: () => <RotateCcw className="w-10 h-10 text-primary-600" />,
  Picking: () => <Package className="w-10 h-10 text-orange-600" />,
  Packing: () => <Truck className="w-10 h-10 text-amber-600" />,
  Inventario: () => <Warehouse className="w-10 h-10 text-teal-600" />,
  Despacho: () => <Truck className="w-10 h-10 text-blue-600" />,
  Devoluciones: () => <RefreshIcon className="w-10 h-10 text-pink-600" />,
  Maestros: () => <Settings className="w-10 h-10 text-indigo-600" />,
  Config: () => <Settings className="w-10 h-10 text-gray-600" />,
  // Iconos adicionales para rutas
  Flag: () => <Flag className="w-10 h-10 text-red-600" />,
  Package: () => <Package className="w-10 h-10 text-green-600" />,
  Upload: () => <Upload className="w-10 h-10 text-blue-600" />,
  Plus: () => <Plus className="w-10 h-10 text-purple-600" />,
  Zap: () => <Zap className="w-10 h-10 text-yellow-600" />,
  Truck: () => <Truck className="w-10 h-10 text-indigo-600" />,
  BarChart3: () => <BarChart3 className="w-10 h-10 text-teal-600" />,
  Warehouse: () => <Warehouse className="w-10 h-10 text-gray-600" />,
  Clock: () => <Clock className="w-10 h-10 text-orange-600" />,
  RotateCcw: () => <RotateCcw className="w-10 h-10 text-pink-600" />,
  Check: () => <Check className="w-10 h-10 text-green-600" />,
  Globe: () => <Globe className="w-10 h-10 text-blue-600" />,
  Users: () => <Users className="w-10 h-10 text-purple-600" />,
  Link: () => <Link className="w-10 h-10 text-gray-600" />,
  Bell: () => <Bell className="w-10 h-10 text-yellow-600" />,
  FileText: () => <FileText className="w-10 h-10 text-blue-600" />,
  Scale: () => <Scale className="w-10 h-10 text-purple-600" />,
  Settings: () => <Settings className="w-10 h-10 text-indigo-600" />,
  PackageIcon: () => <Package className="w-10 h-10 text-green-600" />,
  TruckIcon: () => <Truck className="w-10 h-10 text-indigo-600" />,
  RotateIcon: () => <RotateCcw className="w-10 h-10 text-pink-600" />,
  WarehouseIcon: () => <Warehouse className="w-10 h-10 text-gray-600" />,
  UsersIcon: () => <Users className="w-10 h-10 text-purple-600" />,
  BarChartIcon: () => <BarChart3 className="w-10 h-10 text-teal-600" />,
  SettingsIcon: () => <Settings className="w-10 h-10 text-indigo-600" />,
  FlagIcon: () => <Flag className="w-10 h-10 text-red-600" />,
  UploadIcon: () => <Upload className="w-10 h-10 text-blue-600" />,
  PlusIcon: () => <Plus className="w-10 h-10 text-purple-600" />,
  ZapIcon: () => <Zap className="w-10 h-10 text-yellow-600" />,
  TruckIcon2: () => <Truck className="w-10 h-10 text-indigo-600" />,
  BarChartIcon2: () => <BarChart3 className="w-10 h-10 text-teal-600" />,
  WarehouseIcon2: () => <Warehouse className="w-10 h-10 text-gray-600" />,
  ClockIcon: () => <Clock className="w-10 h-10 text-orange-600" />,
  RotateIcon2: () => <RotateCcw className="w-10 h-10 text-pink-600" />,
  CheckIcon: () => <Check className="w-10 h-10 text-green-600" />,
  GlobeIcon: () => <Globe className="w-10 h-10 text-blue-600" />,
  UsersIcon2: () => <Users className="w-10 h-10 text-purple-600" />,
  LinkIcon: () => <Link className="w-10 h-10 text-gray-600" />,
  BellIcon: () => <Bell className="w-10 h-10 text-yellow-600" />,
  FileTextIcon: () => <FileText className="w-10 h-10 text-blue-600" />,
  ScaleIcon: () => <Scale className="w-10 h-10 text-purple-600" />,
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
  const navigate = useNavigate();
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
      navigate('/dashboard', { replace: true }); // Redirigir al dashboard tras login exitoso
    } catch (err: any) {
      setError(err.response?.data?.message || 'Credenciales inválidas');
    } finally {
      setLoading(false);
    }
  };

  // Demo credentials helper
  const demoUsers = [
    { email: 'coord.operaciones@empresa.com', role: 'COORDINADOR_OLAS', pass: 'demo123' },
    { email: 'admin.wms@empresa.com', role: 'ADMIN_WMS', pass: 'demo123' },
    { email: 'analista.datos@empresa.com', role: 'ANALISTA_DATOS', pass: 'demo123' },
    { email: 'picker1@empresa.com', role: 'PICKER', pass: 'demo123' },
    { email: 'packer1@empresa.com', role: 'PACKER', pass: 'demo123' },
  ];

  return (
    <AuthLayout>
      <div className="card p-5 sm:p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-primary-600 flex items-center justify-center">
            <Package className="w-10 h-10 text-white" />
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
          <div className="grid grid-cols-1 gap-2 text-xs min-[380px]:grid-cols-2">
            {demoUsers.map(u => (
              <button
                key={u.email}
                type="button"
                onClick={() => { setEmail(u.email); setPassword('demo123'); }}
                className="p-2 text-left bg-gray-50 rounded hover:bg-gray-100 transition-colors"
              >
                <p className="break-all font-medium text-gray-900">{u.email}</p>
                <p className="mt-0.5 text-gray-500">{u.role}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}

// App Routes
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message?: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
          <div className="card p-8 max-w-lg text-center">
            <h1 className="text-xl font-bold text-gray-900 mb-2">Ocurrió un error en la interfaz</h1>
            <p className="text-gray-500 mb-4 break-words">{this.state.message}</p>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRoutes() {
  return (
    <Routes>
      {/* Login */}
      <Route path="/login" element={<LoginPage />} />

      {/* App principal con layout */}
      <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/operacion" element={<OperationCenter />} />
        <Route path="/pedidos" element={<Pedidos />} />
        <Route path="/pedidos/riesgo-sla" element={<PedidosRiesgo />} />
        <Route path="/pedidos/nuevo" element={<NuevoPedido />} />
        <Route path="/pedidos/importar" element={<ImportarPedidos />} />

        <Route path="/olas" element={<Olas />} />
        <Route path="/olas/crear" element={<Olas />} />
        <Route path="/olas/optimizar" element={<Olas />} />

        <Route path="/picking" element={<Picking />} />
        <Route path="/picking/:seccion" element={<Picking />} />

        <Route path="/packing" element={<Packing />} />
        <Route path="/packing/:seccion" element={<Packing />} />

        <Route path="/inventario" element={<Inventario />} />
        <Route path="/inventario/:seccion" element={<Inventario />} />

        <Route path="/despacho" element={<Navigate to="/despacho/manifiestos" replace />} />
        <Route path="/despacho/:seccion" element={<Despacho />} />

        <Route path="/devoluciones" element={<Devoluciones />} />
        <Route path="/devoluciones/:seccion" element={<Devoluciones />} />

        <Route path="/analytics" element={<Analytics />} />
        <Route path="/analytics/:seccion" element={<Analytics />} />
        <Route path="/import-export" element={<ImportExport />} />
        <Route path="/import-export/:seccion" element={<ImportExport />} />

        <Route path="/maestros" element={<Maestros />} />
        <Route path="/maestros/skus" element={<Maestros />} />
        <Route path="/maestros/canales" element={<Maestros />} />
        <Route path="/maestros/transportadoras" element={<Maestros />} />
        <Route path="/maestros/usuarios" element={<Usuarios />} />
        <Route path="/maestros/reglas-calidad" element={<Maestros />} />

        <Route path="/configuracion" element={<Configuracion />} />
        <Route path="/configuracion/general" element={<Configuracion />} />
        <Route path="/configuracion/integraciones" element={<Configuracion />} />
        <Route path="/configuracion/notificaciones" element={<Configuracion />} />
        <Route path="/configuracion/auditoria" element={<Configuracion />} />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

// App Principal
export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <WmsDataProvider>
              <div className="min-h-screen bg-gray-50">
                <ErrorBoundary>
                  <AppRoutes />
                </ErrorBoundary>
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
            </WmsDataProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;