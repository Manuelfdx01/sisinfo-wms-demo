// ============================================================================
// USUARIOS Y RBAC - Alta, edición, baja y prueba de roles
// Persistencia en localStorage vía WmsDataContext.
// ============================================================================

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, UserPlus, Search, Pencil, Trash2, ShieldCheck, LogIn,
  CheckCircle2, XCircle, KeyRound, Info,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { NuevoUsuarioDemo } from '../context/WmsDataContext';
import type { UbicacionZona, UserRole } from '../types';
import { ROLE_PERMISSIONS, getRoleColor, getRoleDisplayName, hasPermission } from '../types';
import {
  EmptyState, Field, Modal, PageHeader, PermissionNotice, StatCard, formatDate, timeAgo,
} from '../components/ModuleUI';

const ROLES: UserRole[] = [
  'PICKER', 'PACKER', 'COORDINADOR_INBOUND', 'COORDINADOR_ALMACENAMIENTO',
  'COORDINADOR_OLAS', 'COORDINADOR_OUTBOUND', 'COORDINADOR_DEVOLUCIONES',
  'ANALISTA_DATOS', 'ADMIN_WMS', 'ADMIN_SISTEMA',
];

const ZONAS: Array<UbicacionZona | 'TODAS'> = [
  'TODAS', 'PICKING_A', 'PICKING_B', 'PICKING_C', 'REABAST', 'DEVOLUCIONES', 'RECEPCION', 'DESPACHO',
];

const FORM_INICIAL: NuevoUsuarioDemo = {
  nombre: '',
  email: '',
  rol: 'PICKER',
  zona_asignada: 'TODAS',
  password: 'demo123',
  activo: true,
};

export function Usuarios() {
  const { user, loginAsDemo } = useAuth();
  const { usuarios, crearUsuario, actualizarUsuario, eliminarUsuario } = useWmsData();
  const navigate = useNavigate();

  const [busqueda, setBusqueda] = useState('');
  const [rolFiltro, setRolFiltro] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<NuevoUsuarioDemo>(FORM_INICIAL);
  const [porEliminar, setPorEliminar] = useState<string | null>(null);

  const puedeGestionar = hasPermission((user?.rol ?? 'ANALISTA_DATOS') as UserRole, 'usuarios:manage');

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return usuarios.filter(u => {
      const coincideTexto = !texto || `${u.nombre} ${u.email} ${u.id_usuario}`.toLowerCase().includes(texto);
      const coincideRol = !rolFiltro || u.rol === rolFiltro;
      const coincideEstado = !estadoFiltro || (estadoFiltro === 'ACTIVO' ? u.activo : !u.activo);
      return coincideTexto && coincideRol && coincideEstado;
    });
  }, [usuarios, busqueda, rolFiltro, estadoFiltro]);

  const activos = usuarios.filter(u => u.activo).length;
  const admins = usuarios.filter(u => u.rol === 'ADMIN_WMS' || u.rol === 'ADMIN_SISTEMA').length;

  const abrirCrear = () => {
    setEditandoId(null);
    setForm(FORM_INICIAL);
    setModalAbierto(true);
  };

  const abrirEditar = (id: string) => {
    const objetivo = usuarios.find(u => u.id === id);
    if (!objetivo) return;
    setEditandoId(id);
    setForm({
      nombre: objetivo.nombre,
      email: objetivo.email,
      rol: objetivo.rol,
      zona_asignada: objetivo.zona_asignada ?? 'TODAS',
      password: objetivo.password_demo,
      activo: objetivo.activo,
    });
    setModalAbierto(true);
  };

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = editandoId
      ? actualizarUsuario(editandoId, form)
      : crearUsuario(form);
    if (resultado.ok) {
      toast.success(resultado.message);
      setModalAbierto(false);
    } else {
      toast.error(resultado.message);
    }
  };

  const confirmarEliminar = () => {
    if (!porEliminar) return;
    const resultado = eliminarUsuario(porEliminar);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    setPorEliminar(null);
  };

  const probarComo = async (email: string) => {
    if (await loginAsDemo(email)) {
      toast.success(`Sesión demo iniciada como ${email}`);
      navigate('/dashboard');
    } else {
      toast.error('El usuario está inactivo, no existe o su contraseña no es demo123.');
    }
  };

  const usuarioAEliminar = usuarios.find(u => u.id === porEliminar);

  return (
    <div>
      <PageHeader
        title="Usuarios y RBAC"
        description="Crea, edita o elimina usuarios de la demo. Cada rol conserva sus permisos y el flujo de trabajo entre áreas."
        icon={<Users className="h-6 w-6" />}
        actions={puedeGestionar && (
          <button className="btn-primary" onClick={abrirCrear}>
            <UserPlus className="h-4 w-4" /> Nuevo usuario
          </button>
        )}
      />

      {!puedeGestionar && (
        <div className="mb-5">
          <PermissionNotice message="Tu rol puede consultar usuarios, pero solo un administrador (ADMIN_WMS o ADMIN_SISTEMA) puede crearlos, editarlos o eliminarlos." />
        </div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Usuarios totales" value={usuarios.length} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Activos" value={activos} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Inactivos" value={usuarios.length - activos} tone="danger" icon={<XCircle className="h-5 w-5" />} />
        <StatCard label="Administradores" value={admins} tone="warning" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <div className="card mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-9"
              placeholder="Buscar por nombre, email o ID…"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
            />
          </div>
          <select className="input" value={rolFiltro} onChange={e => setRolFiltro(e.target.value)}>
            <option value="">Todos los roles</option>
            {ROLES.map(rol => <option key={rol} value={rol}>{getRoleDisplayName(rol)}</option>)}
          </select>
          <select className="input" value={estadoFiltro} onChange={e => setEstadoFiltro(e.target.value)}>
            <option value="">Todos los estados</option>
            <option value="ACTIVO">Activos</option>
            <option value="INACTIVO">Inactivos</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {filtrados.length === 0 ? (
          <EmptyState title="Sin usuarios para el filtro" description="Ajusta la búsqueda o crea un usuario nuevo." />
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Zona</th>
                  <th>Estado</th>
                  <th>Último acceso</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-50 text-sm font-bold text-primary-600">
                          {u.nombre.split(' ').map(p => p[0]).slice(0, 2).join('')}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">{u.nombre}</span>
                            {u.email === user?.email && <span className="badge badge-primary">Tú</span>}
                          </div>
                          <p className="text-xs text-gray-500">{u.email} · {u.id_usuario}</p>
                        </div>
                      </div>
                    </td>
                    <td><span className={clsx('badge', getRoleColor(u.rol))}>{getRoleDisplayName(u.rol)}</span></td>
                    <td className="text-sm text-gray-600">{u.zona_asignada ?? 'TODAS'}</td>
                    <td>
                      <span className={clsx('badge', u.activo ? 'badge-success' : 'badge-danger')}>
                        {u.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="text-sm text-gray-500">{timeAgo(u.ultimo_acceso)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        {u.activo && (
                          <button
                            className="btn-ghost p-2"
                            title={`Entrar como ${u.nombre}`}
                            onClick={() => probarComo(u.email)}
                          >
                            <LogIn className="h-4 w-4" />
                          </button>
                        )}
                        {puedeGestionar && (
                          <>
                            <button className="btn-ghost p-2" title="Editar" onClick={() => abrirEditar(u.id)}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button className="btn-ghost p-2 text-danger-600" title="Eliminar" onClick={() => setPorEliminar(u.id)}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="card-header flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary-600" />
          <div>
            <h2 className="font-semibold text-gray-900">Matriz de permisos por rol</h2>
            <p className="text-xs text-gray-500">Los permisos se aplican al menú, a las acciones y a cada módulo.</p>
          </div>
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr><th>Rol</th><th>Permisos efectivos</th></tr>
            </thead>
            <tbody>
              {ROLES.map(rol => {
                const permisos = ROLE_PERMISSIONS[rol] ?? [];
                return (
                  <tr key={rol}>
                    <td><span className={clsx('badge', getRoleColor(rol))}>{getRoleDisplayName(rol)}</span></td>
                    <td>
                      {permisos.includes('*') ? (
                        <span className="badge badge-success">Acceso total (*)</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {permisos.map(p => <code key={p} className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">{p}</code>)}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalAbierto}
        title={editandoId ? 'Editar usuario' : 'Nuevo usuario'}
        description="Los usuarios creados pueden iniciar sesión de inmediato con la contraseña demo indicada."
        onClose={() => setModalAbierto(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModalAbierto(false)}>Cancelar</button>
            <button className="btn-primary" onClick={guardar}>{editandoId ? 'Guardar cambios' : 'Crear usuario'}</button>
          </>
        }
      >
        <form onSubmit={guardar} className="space-y-4">
          <Field label="Nombre completo" required>
            <input className="input" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Laura Coordinadora" />
          </Field>
          <Field label="Correo electrónico" required>
            <input className="input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="usuario@empresa.com" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rol" required>
              <select className="input" value={form.rol} onChange={e => setForm({ ...form, rol: e.target.value as UserRole })}>
                {ROLES.map(rol => <option key={rol} value={rol}>{getRoleDisplayName(rol)}</option>)}
              </select>
            </Field>
            <Field label="Zona asignada">
              <select className="input" value={form.zona_asignada ?? 'TODAS'} onChange={e => setForm({ ...form, zona_asignada: e.target.value as UbicacionZona | 'TODAS' })}>
                {ZONAS.map(z => <option key={z} value={z}>{z}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contraseña demo" hint="Se usa para iniciar sesión desde el login.">
              <input className="input" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
            </Field>
            <Field label="Estado">
              <select className="input" value={form.activo ? 'ACTIVO' : 'INACTIVO'} onChange={e => setForm({ ...form, activo: e.target.value === 'ACTIVO' })}>
                <option value="ACTIVO">Activo</option>
                <option value="INACTIVO">Inactivo</option>
              </select>
            </Field>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
            <Info className="mr-1 inline h-3.5 w-3.5" />
            Permisos del rol seleccionado: {(ROLE_PERMISSIONS[form.rol] ?? []).includes('*')
              ? 'acceso total'
              : (ROLE_PERMISSIONS[form.rol] ?? []).join(', ')}
          </div>
        </form>
      </Modal>

      <Modal
        open={!!porEliminar}
        title="Eliminar usuario"
        onClose={() => setPorEliminar(null)}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPorEliminar(null)}>Cancelar</button>
            <button className="btn-danger" onClick={confirmarEliminar}>Eliminar</button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          ¿Seguro que deseas eliminar a <strong>{usuarioAEliminar?.nombre}</strong> ({usuarioAEliminar?.email})?
          Sus tareas y movimientos históricos se conservan en la bitácora.
        </p>
        <p className="mt-2 text-xs text-gray-500">Debe quedar al menos un administrador activo y no puedes eliminar tu propio usuario.</p>
      </Modal>
    </div>
  );
}
