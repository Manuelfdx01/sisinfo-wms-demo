# SISINFO — WMS E-commerce Fulfillment

**Proyecto de Sistemas de Información — Universidad Nacional de Colombia — 2026**

Demo académica funcional del rediseño de los procesos **Order-to-Ship** y **devoluciones** de un centro de fulfillment e-commerce, construida con Teoría de Restricciones (TOC), trabajo cooperativo entre roles y una arquitectura desplegada en Vercel + FastAPI + PostgreSQL (Neon).

> **Esta es la documentación de la versión realmente desplegada.** Distingue con claridad lo que funciona hoy, lo que es simulado para la demo y lo que queda como evolución productiva.

---

## 1. Estado de la versión

| Aspecto | Estado |
|---|---|
| Aplicación web responsive | ✅ Desplegada en Vercel |
| API compartida (FastAPI) | ✅ Desplegada en Vercel |
| Base de datos PostgreSQL | ✅ Neon (`auth_users`, `wms_shared_state`) |
| Sincronización entre roles y dispositivos | ✅ Polling cada 5 s con control de revisión |
| RBAC (permisos por rol) | ✅ Validado en el servidor |
| Modo local sin backend | ✅ Fallback con `localStorage` |
| Analítica y reportes | ✅ Calculados con el estado compartido y exportables |
| Import/Export | ✅ CSV, XLSX, JSON y SQL en el navegador |
| Keycloak / Kafka / multi-AZ / RLS | ⛔ No implementado en esta versión (evolución) |

### Dos modos de ejecución

| Modo | Cuándo se activa | Persistencia |
|---|---|---|
| **Modo local** | Sin `VITE_API_URL` | `localStorage` del navegador |
| **Modo API** | Con `VITE_API_URL` | PostgreSQL en Neon, compartido entre usuarios |

El modo local permite presentar la demo sin infraestructura. El modo API es el usado en el despliegue y es el que permite que coordinación, picking y packing trabajen al mismo tiempo desde dispositivos distintos.

---

## 2. Qué es y qué no es este WMS

Un **WMS (Warehouse Management System)** es el software que opera el almacén cuando un pedido ya fue vendido en un canal (Mercado Libre, Amazon, Shopify o tienda propia) y debe prepararse, empacarse, despacharse y, si aplica, gestionar su devolución.

### Sí incluye

- Pedidos multicanal con estado, SLA y prioridad.
- Olas de liberación y asignación de pedidos.
- Tareas de picking por SKU, ubicación y picker.
- Tareas de packing por estación y packer.
- Inventario por SKU, ubicación y lote.
- Manifiestos de despacho por transportadora.
- Devoluciones (RMA) con triaje y reingreso.
- Maestros de SKUs, canales y transportadoras.
- Usuarios y roles con permisos diferenciados.
- Dashboard ejecutivo, KPIs, TOC, cuellos de botella y process mining.
- Exportación e importación de datos.
- Bitácora de eventos de toda la operación.

### No incluye (evolución productiva)

- Integraciones reales con marketplaces ni APIs de transportadoras.
- Lectura de código de barras con hardware RF dedicado.
- Autenticación corporativa con Keycloak/OIDC.
- Mensajería Kafka, sagas distribuidas o multi-AZ.
- Row Level Security en PostgreSQL.
- Facturación, multi-tenant o SLA contractual.
- Envío de reportes por correo o programación automática.

---

## 3. Arquitectura de la versión desplegada

```text
┌─────────────────────────────────────────────┐
│  Navegador (móvil, tablet o escritorio)     │
│  React 18 + TypeScript + Vite + Tailwind    │
│  - RBAC en la interfaz                      │
│  - Polling cada 5 s                         │
│  - Actualización optimista                  │
└──────────────────┬──────────────────────────┘
                   │ HTTPS + JWT
                   ▼
┌─────────────────────────────────────────────┐
│  API FastAPI en Vercel                      │
│  - Login / refresh / me / logout            │
│  - Estado compartido y acciones             │
│  - RBAC por acción en el servidor           │
│  - Control de revisión (concurrencia)       │
└──────────────────┬──────────────────────────┘
                   │ DATABASE_URL (pooled)
                   ▼
┌─────────────────────────────────────────────┐
│  PostgreSQL administrado en Neon            │
│  - auth_users                               │
│  - wms_shared_state (JSONB versionado)      │
└─────────────────────────────────────────────┘
```

### Componentes del repositorio

| Ruta | Contenido |
|---|---|
| `frontend/` | Aplicación React + TypeScript + Vite |
| `backend/` | API FastAPI, seguridad y acceso a datos |
| `backend/app/main.py` | Endpoints, RBAC por acción y control de revisión |
| `backend/app/database.py` | Modelos SQLAlchemy (`auth_users`, `wms_shared_state`) |
| `backend/app/security.py` | JWT, PBKDF2 y permisos por rol |
| `models/sql/schema.sql` | Esquema normalizado completo (evolución, no usado por la demo) |
| `docs/` | Documentación de análisis y despliegue |
| `data/`, `presentation/` | Material de soporte del proyecto |

### Endpoints de la API

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/` | Información básica de la API |
| `GET` | `/api/v1/health` | Salud y tipo de base de datos |
| `POST` | `/api/v1/auth/login` | Inicio de sesión con JWT |
| `POST` | `/api/v1/auth/refresh` | Renovación de token |
| `GET` | `/api/v1/auth/me` | Usuario autenticado |
| `POST` | `/api/v1/auth/logout` | Cierre de sesión |
| `GET` | `/api/v1/demo/state` | Estado operativo compartido |
| `POST` | `/api/v1/demo/bootstrap` | Carga inicial de la semilla (solo admin) |
| `POST` | `/api/v1/demo/actions` | Acciones de negocio con RBAC y revisión |

### Modelo de persistencia

La demo usa dos tablas operativas:

- **`auth_users`**: usuarios, rol, hash PBKDF2, estado activo y último acceso.
- **`wms_shared_state`**: una fila con el estado completo de la operación en JSONB y un número de **revisión**.

El esquema normalizado completo (`models/sql/schema.sql`) se conserva como diseño de evolución, pero **la versión desplegada no lo ejecuta**. La API crea automáticamente sus dos tablas operativas.

### Seguridad implementada

- Contraseñas con **PBKDF2 + salt**; nunca se devuelven al cliente.
- **JWT** de acceso y refresco con expiración.
- Permisos **RBAC validados en el servidor** para cada acción, no solo en la interfaz.
- CORS restringido al dominio del frontend.
- Control de revisión para detectar ediciones concurrentes.
- Verificación de invariantes: no eliminar el último administrador activo, no eliminar el usuario conectado, no duplicar emails.

---

## 4. Cómo funciona el WMS

### 4.1 Flujo Order-to-Ship

| Paso | Módulo | Quién actúa | Qué ocurre | Estado resultante |
|---|---|---|---|---|
| 1 | Pedidos | Coordinación / sistema | Llega o se registra un pedido multicanal | `NUEVO` / `VALIDADO` |
| 2 | Operación en Vivo / Olas | Coordinador de Olas | Selecciona pedidos pendientes y crea una ola | `EN_OLA` |
| 3 | Picking | Picker | Toma una tarea, la inicia y la completa | `PICKING` → `PACKING` |
| 4 | Packing | Packer | Verifica, empaca y marca la tarea como completada | `LISTO_DESPACHO` |
| 5 | Despacho | Coordinador Outbound / Olas | Genera el manifiesto con la transportadora | `DESPACHADO` |
| 6 | Analítica | Analista / gerencia | Consulta KPIs, cuellos de botella y trazabilidad | Solo lectura |
| 7 | Devoluciones | Coordinador de Devoluciones | Recibe, inspecciona, tria y reingresa o descarta | `REINGRESADO`, `MERMA`, etc. |

Cada acción genera un **evento de bitácora** con usuario, rol, fecha, acción y detalle. Esa bitácora alimenta el módulo de process mining y el historial visible en el Centro de Operaciones.

### 4.2 Flujo de devoluciones

1. Se registra la devolución con pedido, cliente, SKU, cantidad y motivo.
2. Queda en estado `RECIBIDO`.
3. El coordinador inicia el triaje (`EN_INSPECCION`).
4. Decide el destino:
   - **Reingresar** al inventario disponible.
   - **Reproceso**, **merma** o **donación**.
5. Si se reingresa, el stock aumenta y se registra un movimiento de tipo `REINGRESO`.
6. La decisión queda auditada en la bitácora.

### 4.3 Estados principales

```text
Pedido:      NUEVO → VALIDADO → EN_OLA → PICKING → PACKING
             → LISTO_DESPACHO → DESPACHADO → ENTREGADO
             (alternos: CANCELADO, EXCEPCION, DEVUELTO)

Picking:     PENDIENTE → ASIGNADA → EN_PROGRESO → COMPLETADA
Packing:     PENDIENTE → EN_PROGRESO → COMPLETADA
Ola:         ABIERTA → EN_PROCESO → COMPLETADA
Devolución:  RECIBIDO → EN_INSPECCION → REINGRESADO | REPROCESO | MERMA | DONACION
```

---

## 5. Roles y funciones

El sistema define **10 roles**. El menú y los botones se adaptan al rol, pero el permiso real se valida en la API.

| Rol | Función principal | Puede hacer | No puede hacer |
|---|---|---|---|
| **ADMIN_WMS** | Administración funcional del WMS | Todo: usuarios, pedidos, olas, picking, packing, despacho, devoluciones, maestros, configuración, analítica e import/export | — |
| **ADMIN_SISTEMA** | Administración técnica | Todo, incluida configuración y usuarios | — |
| **COORDINADOR_OLAS** | Planificar y liberar trabajo | Crear olas, crear y cancelar pedidos, gestionar manifiestos, consultar picking y packing | Ejecutar picking/packing, gestionar usuarios o inventario |
| **COORDINADOR_INBOUND** | Recepción y abastecimiento | Gestionar inventario, canales y reglas de calidad; consultar SKUs | Crear olas, empacar o despachar |
| **COORDINADOR_ALMACENAMIENTO** | Slotting y stock | Gestionar inventario, ubicaciones, SKUs y canales | Ejecutar picking/packing o crear olas |
| **COORDINADOR_OUTBOUND** | Despacho | Gestionar manifiestos y transportadoras; consultar pedidos y packing | Crear olas, ejecutar picking/packing |
| **COORDINADOR_DEVOLUCIONES** | Logística inversa | Registrar, triar y reingresar devoluciones; consultar inventario | Crear olas o despachar |
| **ANALISTA_DATOS** | Analítica y datos | Consultar KPIs, process mining, pedidos e inventario; exportar datos y descargar plantillas | Importar datos, modificar pedidos, usuarios, olas o inventario operativo |
| **PICKER** | Preparación | Ver sus tareas, iniciar y completar picking, registrar excepciones | Crear olas, empacar, despachar o modificar maestros |
| **PACKER** | Empaque | Ver la cola, completar tareas de packing y generar etiquetas | Crear olas, hacer picking o gestionar usuarios |

> **Importante:** ocultar un botón no es la seguridad. La API rechaza la acción si el rol no tiene el permiso correspondiente, incluso si alguien intenta llamar el endpoint directamente.

---

## 6. Trabajo cooperativo entre roles

### 6.1 Cómo se comparte el estado

1. El primer administrador inicia sesión y carga la semilla en PostgreSQL.
2. Cada cliente consulta el estado compartido cada **5 segundos**.
3. Cuando un usuario ejecuta una acción:
   - Su interfaz se actualiza de inmediato (**actualización optimista**).
   - La acción se envía a la API con la **revisión base**.
   - El servidor valida permisos y revisión, aplica el cambio y devuelve una nueva revisión.
4. Los demás clientes reciben el cambio en la siguiente consulta.
5. Si dos usuarios editan a la vez, la revisión desactualizada genera un **conflicto**: se avisa y se vuelve a sincronizar para evitar sobrescribir trabajo ajeno.

### 6.2 Indicador de conexión

En el header se muestra el estado:

| Indicador | Significado |
|---|---|
| **En vivo** | API conectada y estado sincronizado |
| **Conectando** | Primera carga o reconexión |
| **Sin conexión** | No se pudo hablar con la API |
| **Modo local** | No hay `VITE_API_URL`; se usa `localStorage` |

El botón de sincronización fuerza una consulta inmediata.

### 6.3 Guion de prueba cooperativa (dos navegadores)

1. Abre una ventana de incógnito e ingresa como **administrador**:
   ```text
   admin.wms@empresa.com / demo123
   ```
   Esto inicializa los datos compartidos si la base está vacía.
2. Abre otra ventana e ingresa como **coordinador**:
   ```text
   coord.operaciones@empresa.com / demo123
   ```
3. Crea una ola con pedidos pendientes.
4. En una tercera ventana entra como **picker**:
   ```text
   picker1@empresa.com / demo123
   ```
5. Inicia y completa una tarea. El pedido pasa a packing.
6. Entra como **packer**:
   ```text
   packer1@empresa.com / demo123
   ```
7. Completa el empaque. El pedido queda listo para despacho.
8. Vuelve al coordinador y genera el manifiesto.
9. Observa cómo cada acción aparece en la bitácora y cómo los KPIs cambian.

### 6.4 Qué se conserva

- En modo API: todo el estado operativo y los usuarios en PostgreSQL.
- En modo local: el estado en `localStorage`; se borra con **Configuración → Reiniciar demo** o al limpiar el navegador.
- El token y el usuario se guardan en `localStorage`; el logout elimina solo las claves de autenticación.

---

## 7. Cómo el WMS logra las estrategias del proyecto

| Estrategia | Mecanismo en el WMS | Evidencia en la demo |
|---|---|---|
| **TOC — identificar la restricción** | Dashboard y analítica muestran utilización por recurso y cuellos de botella | Vista **Cuellos de Botella** y tarjetas TOC |
| **TOC — explotar la restricción** | Olas priorizadas por SLA y prioridad; picking por lotes | Creación de olas desde pedidos pendientes |
| **TOC — subordinar** | Packing solo recibe pedidos ya pickeados; el flujo no se adelanta | Estados `PICKING → PACKING` |
| **TOC — elevar** | Capacidad de packing y picking visible; simulación de mejora | Comparativa AS-IS vs TO-BE y pasos TOC |
| **Drum-Buffer-Rope** | Liberación de trabajo en olas y cola visible antes de la restricción | Centro de Operaciones y cola de packing |
| **Rediseño Order-to-Ship** | Flujo único pedido → ola → picking → packing → manifiesto | Trazabilidad completa por pedido |
| **Picking por lotes y slotting ABC** | SKUs clasificados A/B/C y ubicaciones por zona | Maestros e inventario |
| **Packing integrado** | Cola por estación y cierre de empaque en un solo paso | Vista Packing |
| **Logística inversa** | RMA con triaje, reingreso y merma | Vista Devoluciones |
| **Gobernanza de datos** | RBAC, bitácora, validación de importaciones y exportación | Usuarios, Configuración, Import/Export |
| **Process mining** | Eventos de proceso con usuario, rol y pedido | Vista Process Mining |
| **Mejora continua** | KPIs del cuadrilátero: tiempo, costo, calidad y flexibilidad | Dashboard y Analítica |

### 7.1 Metas cuantitativas de referencia

Estas cifras provienen del análisis del proyecto y se usan como **metas de referencia**, no como mediciones de producción:

| Dimensión | Métrica | AS-IS | TO-BE |
|---|---|---|---|
| Tiempo | Ciclo en centro de distribución | 3.85 h | 1.31 h |
| Tiempo | WIP promedio | 577 | 196 |
| Costo | Personal normal | 38 | 29 |
| Calidad | Pedido perfecto | 94.1 % | 98.5 % |
| Flexibilidad | Capacidad diaria | 1,260 | 1,444 |
| Flexibilidad | Utilización de la restricción | 95.2 % | 80–90 % |

La demo calcula sus indicadores con el estado real de pedidos, picking, packing e inventario. Cuando un dato no puede medirse con la semilla, usa el valor de referencia y lo mantiene estable entre recargas.

---

## 8. Analítica, reportes e Import/Export en esta versión

### 8.1 Dashboard ejecutivo

- KPIs de ciclo, pedido perfecto, productividad, capacidad, eficiencia y disponibilidad.
- Flujo operativo en vivo: pendientes, en ola, picking, packing, listos y despachados.
- Cuellos de botella con recurso restrictivo y utilización.
- Alertas por SLA, stock bajo y carga de packing.
- Utilización de pickers y packers.
- Pedidos en riesgo de SLA.
- Acciones rápidas a los módulos operativos.
- **Exportar Reporte** genera un XLSX real con resumen, histórico, cuellos, pedidos, picking, packing, inventario y devoluciones.

### 8.2 Analítica avanzada

| Vista | Contenido |
|---|---|
| **KPIs Ejecutivos** | Cuadrilátero del Diablo, histórico y comparativa AS-IS/TO-BE |
| **Simulación TOC** | Cinco pasos, Drum-Buffer-Rope y priorización margen/minuto |
| **Cuellos de Botella** | Utilización de recursos y capacidad vs demanda |
| **Process Mining** | Eventos, casos, variantes y tiempos por actividad |
| **Reportes** | Generación de reportes XLSX, CSV o JSON |

Todas las vistas se calculan con el estado compartido. **No dependen de endpoints analíticos inexistentes**, por lo que no hay errores 404 ni pantallas de “cargando” infinitas.

### 8.3 Import/Export

| Operación | Formatos | Alcance |
|---|---|---|
| **Exportar** | CSV, XLSX, JSON, SQL | Pedidos, SKUs, ubicaciones, inventario, olas, picking, packing, manifiestos, devoluciones, usuarios, canales, transportadoras, eventos y movimientos |
| **Importar** | CSV, XLSX, JSON | Pedidos, SKUs, inventario y devoluciones |
| **Plantillas** | CSV, XLSX, JSON | Una fila de ejemplo por tabla |
| **Historial** | — | Registro local de operaciones con usuario, fecha, formato y resultado |

Modos de importación:

- **Insertar nuevos:** omite claves existentes.
- **Insertar/Actualizar (UPSERT):** actualiza si existe e inserta si no.
- **Reemplazar tabla:** solo administradores; sustituye todos los registros de esa tabla.

Las importaciones validan campos obligatorios, tipos y cantidades antes de escribir. La bitácora registra la operación.

La importación está disponible para los roles con permiso de gestión sobre la tabla (administradores y el coordinador correspondiente). El analista de datos puede exportar y descargar plantillas, pero la interfaz le bloquea la escritura masiva y la API rechaza la acción.

> **Limitación honesta:** el envío por correo, la programación automática y la generación de PDF no están implementados. Los reportes se generan y descargan localmente.

---

## 9. Historias de usuario (HU) de la versión final

> Las historias se expresan como **HU** y reflejan lo que realmente hace la versión desplegada.

### Épica A — Acceso y seguridad

| ID | Historia | Estado |
|---|---|---|
| **HU-01** | Como usuario quiero iniciar sesión con email y contraseña para acceder al WMS según mi rol. | ✅ |
| **HU-02** | Como usuario quiero que la interfaz oculte las acciones que no puedo realizar para evitar errores operativos. | ✅ |
| **HU-03** | Como administrador quiero crear, editar, activar y eliminar usuarios para mantener el equipo actualizado. | ✅ |
| **HU-04** | Como administrador quiero que la API rechace acciones sin permiso aunque se invoque directamente el endpoint. | ✅ |
| **HU-05** | Como usuario quiero mantener la sesión con un token de refresco para no volver a autenticarme en cada acción. | ✅ |

### Épica B — Pedidos y olas

| ID | Historia | Estado |
|---|---|---|
| **HU-06** | Como coordinador quiero consultar y filtrar pedidos por estado, canal y riesgo de SLA para priorizar el trabajo. | ✅ |
| **HU-07** | Como coordinador quiero registrar un pedido manual para casos excepcionales. | ✅ |
| **HU-08** | Como coordinador quiero crear una ola con pedidos pendientes para liberar trabajo a picking. | ✅ |
| **HU-09** | Como coordinador quiero cancelar pedidos que aún no fueron despachados para evitar trabajo innecesario. | ✅ |
| **HU-10** | Como coordinador quiero ver el avance de una ola para saber cuántos pedidos faltan. | ✅ |

### Épica C — Picking y packing

| ID | Historia | Estado |
|---|---|---|
| **HU-11** | Como picker quiero ver mis tareas asignadas para preparar los pedidos en el orden correcto. | ✅ |
| **HU-12** | Como picker quiero iniciar y completar una tarea para que el pedido pase automáticamente a packing. | ✅ |
| **HU-13** | Como picker quiero usar una vista de tarjetas en el móvil para operar sin tablas difíciles de leer. | ✅ |
| **HU-14** | Como packer quiero ver la cola de empaque por estación para tomar la siguiente tarea. | ✅ |
| **HU-15** | Como packer quiero completar el empaque para dejar el pedido listo para despacho. | ✅ |

### Épica D — Despacho

| ID | Historia | Estado |
|---|---|---|
| **HU-16** | Como coordinador de despacho quiero generar un manifiesto con los pedidos listos para consolidar la recogida. | ✅ |
| **HU-17** | Como coordinador quiero consultar manifiestos por transportadora y estado para hacer seguimiento. | ✅ |

### Épica E — Devoluciones

| ID | Historia | Estado |
|---|---|---|
| **HU-18** | Como coordinador de devoluciones quiero registrar una devolución con motivo y cliente para iniciar el RMA. | ✅ |
| **HU-19** | Como coordinador de devoluciones quiero triar la devolución para decidir si se reingresa, reprocesa, descarta o dona. | ✅ |
| **HU-20** | Como coordinador de devoluciones quiero reingresar unidades al inventario para que vuelvan a estar disponibles. | ✅ |

### Épica F — Inventario y maestros

| ID | Historia | Estado |
|---|---|---|
| **HU-21** | Como coordinador de almacenamiento quiero registrar y ajustar inventario por SKU, ubicación y lote. | ✅ |
| **HU-22** | Como coordinador quiero administrar SKUs, canales y transportadoras para mantener los datos maestros. | ✅ |
| **HU-23** | Como administrador quiero consultar el historial de movimientos de inventario para auditar entradas y salidas. | ✅ |

### Épica G — Analítica y datos

| ID | Historia | Estado |
|---|---|---|
| **HU-24** | Como gerencia quiero ver KPIs ejecutivos calculados con la operación actual para tomar decisiones. | ✅ |
| **HU-25** | Como analista quiero identificar cuellos de botella y la restricción actual para aplicar TOC. | ✅ |
| **HU-26** | Como analista quiero consultar process mining y variantes para detectar desviaciones del flujo. | ✅ |
| **HU-27** | Como analista quiero exportar reportes en XLSX, CSV o JSON para compartirlos con otras áreas. | ✅ |
| **HU-28** | Como usuario con permiso de gestión sobre una tabla quiero importar pedidos, SKUs, inventario y devoluciones con validación para actualizar datos masivamente. | ✅ |
| **HU-29** | Como analista quiero descargar plantillas con la estructura correcta para preparar mis archivos. | ✅ |

### Épica H — Operación compartida

| ID | Historia | Estado |
|---|---|---|
| **HU-30** | Como usuario quiero que mis acciones se vean en otros dispositivos en pocos segundos para trabajar en equipo. | ✅ |
| **HU-31** | Como usuario quiero saber si estoy en vivo, conectando o sin conexión para entender el estado de la sincronización. | ✅ |
| **HU-32** | Como usuario quiero que un conflicto de edición me avise en lugar de sobrescribir el trabajo de otro. | ✅ |
| **HU-33** | Como administrador quiero reiniciar la demo para volver a la semilla cuando sea necesario. | ✅ |
| **HU-34** | Como usuario quiero que cada acción quede en una bitácora con usuario, rol y detalle para auditar la operación. | ✅ |

---

## 10. Requerimientos no funcionales

| Categoría | Requerimiento | Cómo se cumple |
|---|---|---|
| **Usabilidad** | Responsive en móvil, tablet y escritorio | Sidebar con drawer, tarjetas móviles, tablas con scroll y modales adaptativos |
| **Accesibilidad** | Etiquetas y foco visibles | `label`, `aria-*`, roles de tab y contraste |
| **Rendimiento** | Operación fluida en demo | Actualización optimista y consultas cada 5 s |
| **Seguridad** | Contraseñas no reversibles | PBKDF2 + salt y JWT firmado |
| **Autorización** | Permisos por rol | RBAC en frontend y servidor |
| **Concurrencia** | Evitar pérdida de cambios | Revisión de estado y detección de conflicto |
| **Persistencia** | Datos entre usuarios y dispositivos | PostgreSQL en Neon |
| **Portabilidad** | Ejecución local sin backend | Modo local con `localStorage` |
| **Mantenibilidad** | Código tipado y modular | TypeScript estricto, contextos y servicios separados |
| **Observabilidad** | Diagnosticar fallos | `/api/v1/health`, logs de Vercel y bitácora funcional |
| **Interoperabilidad** | Formatos abiertos | JSON, CSV, XLSX y SQL |

---

## 11. Ejecución local

### Requisitos

- Node.js 18 o superior.
- Python 3.11 o superior.
- PostgreSQL si se quiere probar el modo API (o usar el Neon del despliegue).

### 11.1 Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

export DATABASE_URL="postgresql://usuario:password@host:5432/base?sslmode=require"
export JWT_SECRET="$(openssl rand -hex 32)"
export CORS_ORIGINS="http://localhost:3000"

uvicorn app.main:app --reload --port 8000
```

Verifica:

```bash
curl http://localhost:8000/api/v1/health
```

> Si no defines `DATABASE_URL`, la API usa SQLite temporal y `persistent` será `false`. Para la demo compartida usa PostgreSQL.

### 11.2 Frontend

```bash
cd frontend
npm install
npm run dev
```

La aplicación se abre en **http://localhost:3000**.

Para conectar la API local crea `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:8000/api/v1
```

Sin esa variable, la aplicación funciona en **modo local** con `localStorage`.

### 11.3 Compilación

```bash
cd frontend
npm run build
```

El resultado queda en `frontend/dist`.

---

## 12. Despliegue en Vercel + Neon (versión actual)

Se usan **dos proyectos de Vercel** desde el mismo repositorio.

### 12.1 Base de datos en Neon

1. Crea o abre el proyecto en [Neon](https://console.neon.tech).
2. Copia la cadena de conexión **pooled**:
   ```text
   postgresql://USUARIO:PASSWORD@HOST-POOLER/BD?sslmode=require
   ```
3. No la subas al repositorio ni la compartas en el chat.
4. La API crea automáticamente `auth_users` y `wms_shared_state` al iniciar.

> La conexión **no pooled** se usa solo para tareas administrativas o para crear el esquema durante la puesta en marcha. Para Vercel usa la **pooled**.

### 12.2 Proyecto backend

| Campo | Valor |
|---|---|
| Repositorio | El mismo del proyecto |
| **Root Directory** | `backend` |
| **Framework Preset** | FastAPI o detección automática |
| **Runtime** | Python |
| **Build Command** | Detección automática |
| **Output Directory** | No aplica |

Variables de entorno en **Production**:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Cadena **pooled** de Neon |
| `JWT_SECRET` | Clave aleatoria larga (`openssl rand -hex 32`) |
| `CORS_ORIGINS` | Dominio exacto del frontend, sin `/` final ni `/api/v1` |

Después del despliegue verifica:

```text
https://TU-BACKEND.vercel.app/api/v1/health
```

Respuesta esperada:

```json
{
  "status": "ok",
  "database": "postgresql",
  "persistent": true,
  "time": "..."
}
```

Si aparece `"persistent": false`, la API no está usando PostgreSQL: revisa `DATABASE_URL`, que esté asignada a Production y vuelve a desplegar.

También puedes abrir la documentación interactiva:

```text
https://TU-BACKEND.vercel.app/docs
```

### 12.3 Proyecto frontend

| Campo | Valor |
|---|---|
| Repositorio | El mismo del proyecto |
| **Root Directory** | `frontend` |
| **Framework Preset** | Vite |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

Variable de entorno en **Production**:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | `https://TU-BACKEND.vercel.app/api/v1` |

Debe terminar exactamente en `/api/v1`, sin `/` final.

**No agregues al frontend** `DATABASE_URL`, `DATABASE_URL_UNPOOLED` ni `JWT_SECRET`. Las credenciales de base de datos solo pertenecen al backend.

Después de guardar la variable haz **Redeploy**: las variables `VITE_*` se incorporan en tiempo de build.

### 12.4 Inicialización de los datos compartidos

1. Abre el frontend en una ventana de incógnito.
2. Inicia sesión con:
   ```text
   admin.wms@empresa.com
   demo123
   ```
3. El primer administrador carga la semilla en PostgreSQL si `wms_shared_state` está vacía.
4. El header debe mostrar **En vivo**.
5. Recarga la página: los datos deben permanecer.

La carga inicial no sobrescribe datos existentes.

### 12.5 Verificación en Neon

En el SQL Editor de Neon:

```sql
SELECT COUNT(*) AS usuarios FROM auth_users;
-- Esperado: 12

SELECT id, revision, updated_at FROM wms_shared_state;
-- Esperado: una fila con id = 1

SELECT
  revision,
  jsonb_array_length(data -> 'pedidos') AS pedidos,
  jsonb_array_length(data -> 'olas') AS olas,
  jsonb_array_length(data -> 'usuarios') AS usuarios
FROM wms_shared_state
WHERE id = 1;
```

### 12.6 Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| El frontend muestra **Sin conexión** | `VITE_API_URL` ausente o incorrecta | Configúrala y haz Redeploy |
| Error CORS | `CORS_ORIGINS` no coincide | Usa el dominio exacto, sin `/` final |
| `persistent: false` | `DATABASE_URL` no aplicada | Configúrala en Production y redeploy |
| Login 401 | Credenciales o usuario inactivo | Usa `admin.wms@empresa.com / demo123` |
| 404 en `/health` | Ruta incompleta | Usa `/api/v1/health` |
| Los datos no aparecen | Semilla no inicializada | Entra primero como administrador |
| Conflicto al guardar | Otro usuario cambió el estado | Sincroniza y repite la acción |

---

## 13. Credenciales demo

Contraseña para todos los usuarios: **`demo123`**

| Email | Rol |
|---|---|
| `admin.wms@empresa.com` | ADMIN_WMS |
| `admin.sistema@empresa.com` | ADMIN_SISTEMA |
| `coord.operaciones@empresa.com` | COORDINADOR_OLAS |
| `coord.inbound@empresa.com` | COORDINADOR_INBOUND |
| `coord.almacen@empresa.com` | COORDINADOR_ALMACENAMIENTO |
| `coord.outbound@empresa.com` | COORDINADOR_OUTBOUND |
| `coord.devoluciones@empresa.com` | COORDINADOR_DEVOLUCIONES |
| `analista.datos@empresa.com` | ANALISTA_DATOS |
| `picker1@empresa.com` | PICKER |
| `picker2@empresa.com` | PICKER |
| `packer1@empresa.com` | PACKER |
| `packer2@empresa.com` | PACKER |

La semilla incluye 24 pedidos, 4 olas, tareas de picking y packing, 8 SKUs, inventario, devoluciones y una bitácora inicial.

---

## 14. Limitaciones y evolución

| Tema | Versión actual | Evolución propuesta |
|---|---|---|
| **Modelo de datos** | Estado JSONB versionado | Esquema normalizado de `models/sql/schema.sql` |
| **Sincronización** | Polling cada 5 s | WebSockets o SSE |
| **Autenticación** | JWT + PBKDF2 local | Keycloak / OIDC corporativo |
| **Autorización** | RBAC en la aplicación | RLS en PostgreSQL y políticas por tenant |
| **Mensajería** | Acciones síncronas | Kafka + sagas para integraciones |
| **Disponibilidad** | Una región | Multi-AZ, réplicas y DRP |
| **Hardware** | Web responsive | Terminales RF y lectores de código de barras |
| **Reportes** | Descarga local XLSX/CSV/JSON | PDF, correo y programación |
| **Importación** | Pedidos, SKUs, inventario y devoluciones | Todas las tablas con validación transaccional |
| **Integraciones** | Simuladas | APIs reales de marketplaces y transportadoras |
| **Multi-tenant** | Un almacén demo | Suscripción SaaS por almacén y volumen |

---

## 15. Estructura del repositorio

```text
sisinfo-wms-demo/
├── backend/
│   ├── app/
│   │   ├── main.py          # API, RBAC por acción, endpoints demo
│   │   ├── database.py      # SQLAlchemy y modelos operativos
│   │   └── security.py      # JWT, PBKDF2 y permisos
│   ├── requirements.txt
│   ├── .env.example
│   └── vercel.json
├── frontend/
│   ├── src/
│   │   ├── pages/           # Dashboard, Operación, Pedidos, Picking, Packing,
│   │   │                    # Inventario, Despacho, Devoluciones, Analítica,
│   │   │                    # Import/Export, Maestros, Usuarios, Configuración
│   │   ├── context/         # Auth, tema, datos compartidos del WMS
│   │   ├── services/        # Cliente HTTP y modo local
│   │   ├── utils/           # Analítica y intercambio de datos
│   │   ├── components/      # Layout, header, sidebar y UI
│   │   └── types/           # Tipos y permisos por rol
│   ├── vercel.json
│   └── .env.example
├── docs/                    # Catálogo, análisis y guía de despliegue
├── models/sql/schema.sql    # Esquema normalizado (evolución)
├── data/                    # Datos de soporte
└── presentation/            # Material de presentación
```

---

## 16. Alineación con MGGTI (MinTIC 2023)

| Lineamiento | Estado | Evidencia en esta versión |
|---|---|---|
| **LI.SI.01** Metodología de desarrollo | ✅ | Fases, BPMN, iteraciones y control de versiones |
| **LI.SI.02** Catálogo de sistemas | ✅ | `docs/01-catalogo-si.md` |
| **LI.SI.03** Usabilidad y accesibilidad | 🟡 Parcial | Responsive, etiquetas y contraste; falta auditoría WCAG formal |
| **LI.SI.04** Ambientes independientes | 🟡 Parcial | Local y producción Vercel; sin QA/staging dedicado |
| **LI.SI.05** Análisis de requerimientos | ✅ | HU, RF, RNF y trazabilidad |
| **LI.SI.06** CI/CD | 🟡 Parcial | Despliegue desde Git en Vercel; sin pipelines de calidad |
| **LI.SI.07** Seguridad de la información | 🟡 Parcial | JWT, PBKDF2, RBAC y CORS; faltan RLS y auditoría externa |
| **LI.SI.08** Gestión de datos | 🟡 Parcial | Exportación, importación validada y bitácora |
| **LI.SI.11** Gobierno de datos | 🟡 Parcial | Reglas de calidad y permisos; sin catálogo de datos formal |
| **LI.SI.12** Métricas y monitoreo | 🟡 Parcial | KPIs y health check; sin APM ni alertas externas |
| **LI.SI.13** Continuidad | ⛔ No implementado | Sin DRP ni multi-AZ en esta demo |
| **LI.SI.14** Interoperabilidad | ✅ | API REST con OpenAPI y formatos abiertos |

---

## 17. Equipo y licencia

Proyecto académico de **Sistemas de Información**, Universidad Nacional de Colombia, 2026.

Uso educativo. Las marcas, canales y transportadoras mencionadas son referencias de dominio y no implican integración real.

---

## 18. Referencias

- Documento de análisis y rediseño de procesos del proyecto.
- `docs/03-despliegue-fullstack.md` — guía detallada de despliegue.
- `models/sql/schema.sql` — esquema normalizado de evolución.
- [FastAPI](https://fastapi.tiangolo.com/), [React](https://react.dev/), [Vercel](https://vercel.com/docs), [Neon](https://neon.com/docs).
