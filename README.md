# SISINFO - WMS E-commerce Fulfillment Demo

**Proyecto de Sistemas de Información - Universidad Nacional de Colombia 2026**

> Demo funcional del rediseño de procesos Order-to-Ship y Devoluciones para centros de fulfillment e-commerce, basado en Teoría de Restricciones (TOC) y arquitectura SOA.

---

## 🧭 Qué tipo de producto es

Este proyecto es un **WMS (Warehouse Management System) para fulfillment de e-commerce**: el software que opera el almacén cuando un pedido ya fue vendido en un canal (Mercado Libre, Amazon, Shopify, tienda propia) y debe prepararse, empacarse, despacharse y, si aplica, gestionarse su devolución.

| Aspecto | Definición |
|---------|------------|
| **Categoría** | WMS / plataforma de fulfillment |
| **Vertical** | E-commerce y operadores logísticos (3PL) |
| **Alcance funcional** | Pedidos multicanal → olas → picking → packing → despacho → devoluciones, con analítica y process mining |
| **Modelo de negocio** | SaaS B2B por suscripción (pedidos/mes, almacenes, usuarios, integraciones) o licencia on-premise para retailers/3PL grandes |
| **Estado del repositorio** | **MVP / demo funcional académica**, no un SaaS en producción |

**Qué no es:** una tienda online, un ERP, un TMS de transporte ni solo un dashboard. Es la capa de operación del almacén y fulfillment entre los canales de venta y las transportadoras.

> **Importante:** por defecto la demo funciona con login y datos simulados en el navegador (`localStorage`). El repositorio también incluye una **API FastAPI opcional con JWT, RBAC y persistencia PostgreSQL compartida** para el despliegue full-stack académico. Sigue siendo un MVP: no incluye multi-tenancy, Keycloak, Kafka ni la arquitectura productiva multi-AZ.

---

## 🎯 Qué muestra este demo

| Componente | Qué valida del documento |
|------------|--------------------------|
| **Dashboard KPIs** | Cuadrilátero AS-IS vs TO-BE (Tiempo, Costo, Calidad, Flexibilidad) |
| **Simulador TOC** | Evolución de la restricción: Picking → Etiquetado → Packing (5 pasos) |
| **Calculadora ROI** | VPN $48.9k, TIR 32%, Payback 18 meses |
| **Simulador Order-to-Ship** | Compara modo AS-IS (orden x orden) vs TO-BE (olas + lotes) en vivo |
| **Modelo ER + SQL** | Esquema físico normalizado listo para PostgreSQL/SQLite |
| **Eventos proceso** | Tabla `evento_proceso` para Process Mining / Fase 0 medición real |
| **Frontend React** | Módulos por rol con datos y acciones simuladas: Dashboard, Operación, Pedidos, Olás, Picking, Packing, Inventario, Despacho, Devoluciones, Analytics, Maestros, Usuarios, Configuración e Import/Export |
| **Operación en Vivo** | Flujo compartido entre roles: coordinador crea ola → picker prepara → packer empaca → coordinador despacha, con bitácora y trazabilidad |
| **API full-stack opcional** | FastAPI + JWT + RBAC del lado del servidor + PostgreSQL/JSONB, sincronización entre navegadores y control de revisiones |
| **Datos demo completos** | 24 pedidos, olas, tareas de picking/packing, manifiestos, 8 SKUs, 8 registros de inventario, 5 devoluciones, canales, transportadoras, 12 usuarios y eventos, persistentes en el navegador |
| **Gestión de usuarios** | Alta, edición, baja e inicio de sesión con usuarios creados; RBAC por rol y zona, con protección del último administrador |
| **Modo oscuro** | Tema claro/oscuro persistente en toda la aplicación |
| **Diseño responsive** | Menú drawer en móvil, sidebar colapsable en escritorio, tablas con scroll táctil, modales adaptables y tarjetas RF para picking/packing |
| **Import/Export** | CSV, XLSX, JSON, SQL con validación reglas calidad (Sección 9.4); la importación de pedidos también funciona 100% en el navegador |

---

## 🚀 Inicio rápido

### Backend (Python/Streamlit - Dashboard original)
```bash
cd sisinfo-wms-demo
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python scripts/init_db.py
streamlit run app/app.py
```
Se abre en `http://localhost:8501`

### Frontend (React/TypeScript - Aplicación completa)
```bash
cd sisinfo-wms-demo/frontend
npm install
npm run dev
```
Se abre en `http://localhost:3000`

> La demo funciona **sin backend**: autenticación y datos operativos son mock/`localStorage`. El flujo entre roles está en `http://localhost:3000/operacion`.

**Credenciales demo:**
| Usuario | Rol | Password |
|---------|-----|----------|
| coord.operaciones@empresa.com | COORDINADOR_OLAS | demo123 |
| admin.wms@empresa.com | ADMIN_WMS | demo123 |
| analista.datos@empresa.com | ANALISTA_DATOS | demo123 |
| picker1@empresa.com | PICKER | demo123 |
| packer1@empresa.com | PACKER | demo123 |

> El administrador puede crear más usuarios en **Maestros → Usuarios** y entrar con ellos usando la contraseña demo definida al crearlos (por defecto `demo123`).

> Dentro de **Operación en Vivo** puedes cambiar de rol sin cerrar sesión con los botones “Probar como otro rol”. El estado compartido se conserva para que veas el impacto de cada perfil.

---

## ☁️ Despliegue en Vercel (demostración)

La forma más simple publica únicamente el **frontend React/Vite** con datos locales. Para compartir registros entre usuarios y dispositivos, despliega también la API FastAPI y PostgreSQL siguiendo la **[guía full-stack](docs/03-despliegue-fullstack.md)**.

La configuración ya está en `frontend/vercel.json`:

```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

El *rewrite* es necesario para que React Router funcione al recargar rutas como `/operacion`.

**Pasos:**

1. Subir los cambios a GitHub:
   ```bash
   cd sisinfo-wms-demo
   git add .
   git commit -m "feat: actualizar demo WMS"
   git push origin master
   ```
2. En Vercel: **Add New Project → Import Git Repository**.
3. Configurar el proyecto:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. **No se requieren variables de entorno** para la demo local (login y datos en el navegador).
5. **Deploy**.
6. **Modo full-stack opcional:** crea otro proyecto Vercel con Root Directory `backend`, configura PostgreSQL y después agrega `VITE_API_URL` al frontend. Los pasos exactos están en `docs/03-despliegue-fullstack.md`.

**Alcance y limitaciones de la demo en Vercel:**

- En modo local, los módulos usan datos precargados y acciones simuladas en el navegador: pedidos, olás, picking, packing, inventario, despacho, devoluciones, maestros, usuarios y configuración. Los cambios se guardan en `localStorage` y no se sincronizan entre dispositivos.
- En modo API, los cambios se guardan en PostgreSQL, el servidor valida los permisos y otros usuarios se sincronizan aproximadamente cada 5 segundos. La persistencia académica usa JSONB; el modelo normalizado completo sigue siendo una evolución pendiente.
- Algunas operaciones heredadas de **Import/Export** todavía están diseñadas para la API real; la importación CSV específica de pedidos sí funciona localmente desde **Pedidos → Importar Pedidos**.
- El plan **Hobby de Vercel** es para proyectos personales/no comerciales. Para una demo académica es suficiente; un uso comercial requeriría un plan de pago.
- Streamlit, si se quiere mostrar, debe desplegarse aparte (Streamlit Community Cloud, Render, etc.).

---

## 📁 Estructura del proyecto

```
sisinfo-wms-demo/
├── app/                          # Dashboard Streamlit original
│   └── app.py
├── backend/                      # API FastAPI desplegable en Vercel
│   ├── app/
│   │   ├── main.py               # Auth, estado compartido, acciones y RBAC
│   │   ├── database.py           # SQLAlchemy PostgreSQL/SQLite local
│   │   └── security.py           # JWT, PBKDF2 y permisos
│   ├── requirements.txt
│   ├── vercel.json
│   └── .env.example
├── models/
│   └── sql/
│       └── schema.sql            # DDL PostgreSQL/SQLite completo
├── data/                         # CSVs de prueba
│   ├── pedidos_ejemplo.csv
│   ├── skus_ejemplo.csv
│   ├── ubicaciones_ejemplo.csv
│   ├── lineas_pedido_ejemplo.csv
│   ├── inventario_ejemplo.csv
│   └── usuarios_ejemplo.csv
├── scripts/
│   ├── init_db.py                # Inicializa SQLite + carga CSVs
│   ├── simulate_toc.py           # Simulador discreto 5 pasos TOC (simpy)
│   └── generate_data.py          # Genera CSVs sintéticos realistas
├── frontend/                     # Frontend React/TypeScript
│   ├── src/
│   │   ├── components/           # Componentes reutilizables
│   │   │   └── Layout/           # Sidebar, Header, MainLayout
│   │   ├── pages/                # Páginas por módulo
│   │   │   ├── Dashboard.tsx     # KPIs, Cuadrilátero, Alertas
│   │   │   ├── OperationCenter.tsx # Flujo en vivo entre roles
│   │   │   ├── Pedidos.tsx       # Gestión pedidos + bulk ops
│   │   │   ├── PedidosExtras.tsx # Riesgo SLA, nuevo pedido, importar CSV
│   │   │   ├── Olas.tsx          # Crear, listar y optimizar olas
│   │   │   ├── Picking.tsx       # Tareas, rutas RF y productividad
│   │   │   ├── Packing.tsx       # Tareas, estaciones y cola
│   │   │   ├── Inventario.tsx    # Stock, ubicaciones, movimientos, conteo
│   │   │   ├── Despacho.tsx      # Manifiestos, listos y transportadoras
│   │   │   ├── Devoluciones.tsx  # RMA, triaje, reingreso y KPIs
│   │   │   ├── Maestros.tsx      # SKUs, canales, transportadoras, reglas
│   │   │   ├── Usuarios.tsx      # CRUD de usuarios y RBAC
│   │   │   ├── Configuracion.tsx # Parámetros, integraciones, auditoría
│   │   │   ├── Analytics.tsx     # KPIs, TOC, Process Mining
│   │   │   └── ImportExport.tsx  # Import/Export CSV/XLSX/JSON/SQL
│   │   ├── components/ModuleUI.tsx # Encabezados, modales y métricas compartidas
│   │   ├── context/              # AuthContext, ThemeContext, WmsDataContext
│   │   ├── services/             # API service (axios + interceptors)
│   │   ├── types/                # TypeScript types centralizados
│   │   ├── hooks/                # Custom hooks
│   │   ├── utils/                # Utilidades
│   │   └── styles/               # Tailwind + CSS global
│   ├── vercel.json               # Configuración de despliegue en Vercel
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── tailwind.config.js
├── docs/
│   ├── 01-catalogo-si.md         # Ficha Catálogo SI (MGGTI.LI.SI.02)
│   ├── 02-arquitectura-referencia.md  # Arquitectura Referencia (MGGTI.LI.SI.14)
│   └── 03-despliegue-fullstack.md # Vercel + FastAPI + PostgreSQL
├── presentation/
│   └── slides.md                 # Slides Markdown (Marp/Reveal.js)
├── requirements.txt
├── .gitignore
└── CHANGELOG.md
```

---

## 🎬 Demo en vivo - Qué mostrar en la presentación (15 min)

| Min | Acción | Qué dice el presentador |
|-----|--------|-------------------------|
| 0-1 | Abrir frontend, login como **Coordinador Olás** | "Acceso por rol - cada usuario ve solo su módulo" |
| 1-2 | **Dashboard** - KPIs, Cuadrilátero, Alertas | "Cuadrilátero del Diablo: Tiempo -66%, Costo -24%, Calidad +4.4pp, Flex +14.6%" |
| 2-3 | **Analytics > KPIs** - Evolución histórica | "Métricas reales vs simuladas - listo para Fase 0 medición real" |
| 3-4 | **Analytics > TOC** - 5 pasos restricción | "TOC demuestra: mejorar solo picking mueve cuello a etiquetado → packing" |
| 4-5 | **Analytics > Cuellos Botella** - Tiempo real | "Restricción actual: Packing 83% - gatillo auto a 90% util" |
| 5-6 | **Analytics > Process Mining** - Variantes | "87% conformidad - 13% desviaciones detectadas (faltantes, daños)" |
| 6-7 | **Pedidos** - Filtros, riesgo SLA, bulk ops | "Gestión sobre los datos compartidos: riesgo SLA, liberar en nueva ola y cancelar en masa" |
| 7-8 | **Import/Export** - Plantillas, validación | "Exportar 12 tablas a XLSX/JSON/SQL + Importar con reglas calidad Sección 9.4" |
| 8-9 | **Arquitectura** - SOA, Saga, RBAC, DRP | "Multi-AZ Activo-Activo, RTO 15min, Saga/Outbox sin 2PC, RF offline-first" |
| 9-11 | **Operación en Vivo** - crear ola como Coordinador | "La ola genera tareas de picking automáticamente para el equipo" |
| 11-12 | Cambiar a **Picker** - iniciar y completar picking | "El pedido pasa solo a la cola de Packing" |
| 12-13 | Cambiar a **Packer** - completar empaque | "El coordinador ya lo ve listo para despacho" |
| 13-14 | Volver a **Coordinador** - generar manifiesto | "El pedido queda despachado y visible para todos los roles" |
| 14-15 | Cambiar a **Analista** - revisar bitácora y KPIs | "La analítica refleja el efecto real de las acciones de cada rol" |

---

## 🧩 Módulos con datos y acciones simuladas

Todos los módulos leen y escriben el mismo estado persistido en `localStorage` (`wms_demo_state_v1`). La interfaz respeta los permisos del rol activo.

| Módulo | Datos precargados | Acciones disponibles |
|--------|-------------------|----------------------|
| **Pedidos** | 24 pedidos multicanal | Filtrar, ver riesgo SLA, crear pedido manual, importar CSV, liberar ola y cancelar en masa |
| **Olás** | 4 olas con pedidos asociados | Crear ola por SLA, seleccionar pedidos, optimizar por riesgo, expandir detalle |
| **Picking** | Tareas generadas por las olas | Iniciar/completar tareas, ver rutas por zona y productividad |
| **Packing** | Cola de empaque por estación | Completar empaques, ver estaciones y estadísticas |
| **Inventario** | 8 registros con lote, clase ABC y stock | Registrar stock, ajustar cantidades, eliminar, ver ubicaciones, movimientos, conteo y reabastecimiento |
| **Despacho** | Manifiestos y pedidos listos | Generar manifiesto, despachar y consultar transportadoras |
| **Devoluciones** | 5 RMA en distintos estados | Registrar RMA, triar (reingreso, reproceso, merma, donación), ver KPIs |
| **Maestros** | 8 SKUs, canales y 4 transportadoras | Crear/editar/eliminar SKUs, canales y transportadoras; activar reglas de calidad |
| **Usuarios** | 12 usuarios con 10 roles | Crear, editar, activar/desactivar, eliminar e iniciar sesión como cualquier usuario activo |
| **Configuración** | Parámetros, integraciones y bitácora | Ajustar umbrales, toggles operativos y revisar auditoría |
| **Analytics** | KPIs, TOC, process mining | Visualización de solo lectura y exportación |

> **Permisos:** el menú y los botones se ocultan o bloquean según el rol. Por ejemplo, un picker no puede crear olas y un analista no puede modificar inventario. Los cambios de un rol se ven al iniciar sesión con otro.

---

## 🔄 Flujo entre roles (guion corto)

La demo conserva el estado en `localStorage`, así que las acciones de un rol se ven al cambiar de perfil:

1. **Coordinador de Olas** (`coord.operaciones@empresa.com`): entra a **Operación en Vivo**, selecciona pedidos pendientes y pulsa **Crear ola**.
   - Se generan tareas de picking visibles para los pickers.
2. **Picker** (`picker1@empresa.com`): inicia y completa una tarea de picking.
   - El pedido pasa automáticamente a la cola de **Packing**.
3. **Packer** (`packer1@empresa.com`): completa el empaque.
   - El pedido queda **Listo para despacho** y visible para coordinación.
4. **Coordinador de Olas**: genera el **manifiesto** con la transportadora.
   - El pedido pasa a **Despachado**.
5. **Analista** (`analista.datos@empresa.com`): revisa la **bitácora**, la trazabilidad y los indicadores actualizados.

Puedes usar los botones **“Probar como otro rol”** dentro de *Operación en Vivo* para cambiar de perfil sin cerrar sesión. El coordinador dispone de **Reiniciar demo** para regenerar los datos semilla.

---

## 🗄️ Modelo de datos - Tablas principales

| Tabla | Propósito | Clave del documento |
|-------|-----------|---------------------|
| `pedidos` | Cabecera pedido multicanal | M1 - Gestión pedidos |
| `lineas_pedido` | Detalle SKU + ubicación origen | Picking por lotes |
| `olas` | Liberación dinámica por SLA | P05 - Planeación olas |
| `inventario` | Stock por ubicación + lote + vencimiento | M6 - Control inventario |
| `picking_tareas` | Tareas RF con timestamps reales | P06 - Picking |
| `packing_tareas` | Verificación + peso + etiqueta API | P07 - Empaque integrado |
| `devoluciones` | RMA + triaje + reingreso | P09 - Logística inversa |
| `eventos_proceso` | **Process Mining** - timestamps por actividad | Sección 9.5 + Fase 0 |
| `usuarios` | RBAC: PICKER, PACKER, COORDINADOR, ANALISTA, ADMIN | Sección 13.3 |
| `outbox_eventos` | Saga/Outbox consistencia eventual | Sección 13.1 |
| `reglas_calidad` | Gobernanza datos (Sección 9.4) | MGGTI.LI.SI.11 |

---

## 📊 Datos de prueba incluidos

```bash
# 50 pedidos con distribución realista
data/pedidos_ejemplo.csv
# - 60% típico (2 líneas), 25% simple (1 línea A), 15% grande (6 líneas)
# - SLA: 70% mismo día, 30% estándar
# - Canales: mercado_libre, tienda_propia, amazon, linio

# 30 SKUs clase ABC
data/skus_ejemplo.csv
# - Clase A (20% SKUs = 80% líneas): 6 SKUs, alta rotación
# - Clase B (30% SKUs = 15% líneas): 9 SKUs
# - Clase C (50% SKUs = 5% líneas): 15 SKUs

# 20 ubicaciones picking + reabastecimiento
data/ubicaciones_ejemplo.csv
# - Zonas: PICKING_A, PICKING_B, PICKING_C, REABAST, DEVOLUCIONES
# - Slotting ABC: A en zona A (cercana), C en zona C (lejos)
```

> **Datos del frontend:** además de los CSV, la demo React genera datos semilla en `localStorage`: 24 pedidos distribuidos por etapa, olas, tareas de picking y packing, manifiestos y una bitácora de eventos entre roles. Se regeneran con **Reiniciar demo** (coordinador) o limpiando el almacenamiento del navegador.

---

## 🔧 Scripts útiles

```bash
# Generar NUEVOS datos sintéticos (sobrescribe CSVs)
python scripts/generate_data.py --pedidos 200 --skus 50 --ubicaciones 30

# Ejecutar simulación TOC completa (guarda CSV resultados)
python scripts/simulate_toc.py --dias 30 --pedidos-dia 1200 --modo to-be

# Ver esquema SQL generado
cat models/sql/schema.sql | head -80

# Frontend desarrollo
cd frontend && npm run dev

# Frontend build producción
cd frontend && npm run build
```

---

## 📈 Métricas clave del documento (hardcoded en dashboard)

| Métrica | AS-IS | TO-BE | Mejora |
|---------|-------|-------|--------|
| Ciclo en CD | 3.85 h | 1.31 h | **-66%** |
| Pedido perfecto | 94.1% | 98.5% | **+4.4 pp** |
| Prod. picking (ped/hora) | 12.0 | 16.7 | **+39%** |
| Personal normal | 38 | 29 | **-24%** |
| Personal pico | 73 | 50 | **-32%** |
| Capacidad (ped/día) | 1,260 | 1,444 | **+14.6%** |
| Eficiencia flujo | 4.7% | 9.6% | **+104%** |
| WIP promedio | 577 | 196 | **-66%** |
| Reingreso devoluciones | 4.5 días | 1.0 día | **-78%** |
| **ROI** | — | **VPN $48.9k / TIR 32% / Payback 18m** | — |

---

## 🏗️ Arquitectura técnica (resumen)

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Canales       │     │   API Gateway    │     │   WMS Core      │
│ (Marketplaces,  │────▶│  (Kong/Apigee)   │────▶│  (Pedidos,      │
│  OMS, ERP)      │     │  Rate limit,     │     │   Inventario,   │
│  REST/Webhook   │     │  Auth OAuth2)    │     │   Olas, Picking,│
└─────────────────┘     └──────────────────┘     │   Packing,      │
                                                  │   Despacho,     │
                                                  │   Devoluciones) │
                                                  └────────┬────────┘
                                                           │
                               ┌───────────────────────────┼───────────────────────────┐
                               ▼                           ▼                           ▼
                        ┌─────────────┐             ┌─────────────┐             ┌─────────────┐
                        │  Transport- │             │    ERP      │             │  Analytics  │
                        │  adoras     │             │  (Contab,   │             │  (Process   │
                        │  (API guías,│             │   Finanzas) │             │   Mining,   │
                        │   tracking) │             │             │             │   KPIs)     │
                        └─────────────┘             └─────────────┘             └─────────────┘
```

**Patrones implementados:**
- **Saga / Outbox** (`eventos_proceso` + tabla outbox) para consistencia eventual sin 2PC
- **RBAC** OAuth2/OpenID Connect + roles en `usuarios.rol` + RLS PostgreSQL
- **DRP** Multi-AZ activo-activo, RTO ≤ 15 min, RPO ≤ 1 min
- **Modo contingencia RF** Cola local en SQLite → sync automático al recuperar conectividad
- **CQRS** Vistas materializadas (`v_pedidos_ciclo`, `v_utilizacion_recursos`) para BI
- **Event Sourcing** `eventos_proceso` como fuente verdad temporal

---

## 👥 Equipo

| Rol | Nombre | Email |
|-----|--------|-------|
| Ingeniería de Sistemas | Manuel Federico Castro Suárez | mcastrosu@unal.edu.co |
| Ingeniería Industrial | Camila Andrea Palmar Solano | cpalmar@unal.edu.co |
| Ingeniería Industrial | Santiago Villarreal Castro | svillarrealc@unal.edu.co |

**Profesora:** Helga Duarte (hduarte@unal.edu.co)

---

## 📋 Historias de Usuario (User Stories)

### ÉPICA 1: Gestión de Pedidos Multicanal (M1)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-001** | Como **Coordinador Olás**, quiero ver todos los pedidos entrantes de todos los canales en una sola vista para priorizar la liberación por SLA. | - Lista unificada pedidos ML, Tienda Propia, Amazon, Linio<br>- Filtros: estado, canal, fecha, riesgo SLA<br>- Indicador visual riesgo SLA (<4h)<br>- Ordenamiento por prioridad/promesa | **Must** |
| **US-002** | Como **Sistema**, quiero validar automáticamente pedidos entrantes (SKU existe, stock disponible, dirección completa) para rechazar inválidos antes de entrar a ola. | - Validación síncrona <200ms<br>- Reglas: SKU activo, stock >0, dirección completa, formato EAN<br>- Rechazo con motivo claro al canal<br>- Evento `PEDIDO_CREADO` / `PEDIDO_VALIDADO` en `eventos_proceso` | **Must** |
| **US-003** | Como **Coordinador Olás**, quiero crear olas dinámicas cada 30 min agrupando pedidos por SLA (Mismo Día / Estándar) para optimizar picking. | - Crear ola manual o automática (cron 30 min)<br>- Asignar pedidos por prioridad SLA + margen/min picking<br>- Corte automático a las 15:30 para mismo día<br>- Evento `OLA_CREADA` / `OLA_LIBERADA` | **Must** |
| **US-004** | Como **Analista**, quiero exportar pedidos a XLSX/JSON para análisis externo. | - Exportar con filtros aplicados<br>- Incluir líneas, SKUs, ubicaciones sugeridas<br>- Formatos: CSV, XLSX, JSON, SQL INSERT<br>- Trazabilidad en `outbox_eventos` | **Should** |

### ÉPICA 2: Picking por Lotes + Slotting ABC (P06, P04)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-010** | Como **Picker (RF)**, quiero recibir tareas de picking agrupadas por ola y optimizadas por ruta (slotting ABC) para minimizar desplazamientos. | - App RF nativa Flutter offline-first<br>- Tareas ordenadas por ruta óptima (A→B→C)<br>- Escaneo SKU + ubicación + cantidad<br>- Confirmación con foto opcional<br>- Reporte excepciones: faltante, daño, ubicación incorrecta<br>- Sync automático al recuperar conectividad | **Must** |
| **US-011** | Como **Coordinador Almacenamiento**, quiero que el sistema sugiera ubicaciones de slotting ABC automáticamente para maximizar productividad. | - Clase A → PICKING_A (cercana, dinámica)<br>- Clase B → PICKING_B (estantería)<br>- Clase C → PICKING_C (piso/lejos)<br>- Rebalanceo mensual basado en rotación real<br>- Evento `SLOTTING_ACTUALIZADO` | **Must** |
| **US-012** | Como **Picker**, quiero reportar faltantes/daños en tiempo real sin esperar aprobaciones para no detener mi ruta. | - Botón "Excepción" en cada tarea<br>- Tipos: FALTANTE, DAÑO, UBICACIÓN_INCORRECTA<br>- Acción inmediata: OMITIR, REEMPLAZAR, ESCALAR<br>- Notificación a Coordinador Olás + Inventario<br>- Evento `EXCEPCION_FALTANTE` / `EXCEPCION_DANO` | **Must** |

### ÉPICA 3: Packing Integrado con APIs Transportadoras (P07)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-020** | Como **Packer**, quiero verificar + pesar + generar etiqueta transportadora en una sola estación para eliminar etapa separada de etiquetado. | - Estación con balanza + impresora integrada<br>- Escaneo pedido → verifica líneas → pesa → dims → genera guía API<br>- Transportadora seleccionada por reglas (SLA, costo, cobertura)<br>- Etiqueta imprime auto + tracking registra<br>- Evento `VERIFICACION_FIN`, `PESAJE`, `ETIQUETADO`, `LISTO` | **Must** |
| **US-021** | Como **Sistema**, quiero llamar API transportadora (Servientrega/Coordinadora/Envía) con reintentos y fallback a modo contingencia. | - Timeout 5s, reintentos 3x con backoff<br>- Fallback: genera etiqueta PDF local + cola sync<br>- Idempotencia por `guia_transportadora` único<br>- Evento `GUIA_GENERADA` / `GUIA_FALLBACK` en outbox | **Must** |

### ÉPICA 4: Devoluciones con Triaje (P09)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-030** | Como **Coordinador Devoluciones**, quiero recepcionar devoluciones por escaneo QR del RMA para iniciar triaje inmediato. | - Escaneo QR RMA → auto-completa pedido original, SKU, cliente<br>- Estado inicial: `RECIBIDO`<br>- Foto obligatoria del estado recibido<br>- Evento `RECIBIDA` | **Must** |
| **US-031** | Como **Inspector**, quiero clasificar devoluciones en triaje rápido (vendible/reproceso/merma/donación) para reingresar stock en <1 día. | - 3 rutas: INSPECCION_RAPIDA (2 min), INSPECCION_DETALLADA (6 min), DESCARTAR<br>- Decisión registra: `estado_final` + `cantidad_reingresada` + `ubicacion_destino`<br>- Reingreso automático a inventario si `STOCK_VENDIBLE`<br>- Evento `TRIAGE_FIN`, `REINGRESO` | **Must** |

### ÉPICA 5: Analytics, Process Mining y KPIs (Sección 10, 11, 14, 9.5)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-040** | Como **Gerente Operaciones**, quiero ver el Cuadrilátero del Diablo (Tiempo, Costo, Calidad, Flex) en tiempo real para tomar decisiones. | - 4 tarjetas KPI principales con tendencia vs periodo anterior<br>- Gráfico radar AS-IS vs TO-BE<br>- Alertas automáticas si KPI fuera de rango<br>- Drill-down a detalle por dimensión | **Must** |
| **US-041** | Como **Analista**, quiero análisis de cuellos de botella (TOC) automático para saber dónde está la restricción actual. | - Identifica recurso con mayor utilización (>85%)<br>- Muestra evolución histórica restricción<br>- Proyección 7 días con tendencia<br>- Recomendación: EXPLOTAR / SUBORDINAR / ELEVAR | **Must** |
| **US-042** | Como **Analista**, quiero Process Mining sobre `eventos_proceso` para descubrir variantes reales vs modelo BPMN. | - Descubre variantes automáticamente (secuencias actividades)<br>- % conformidad vs modelo feliz<br>- Tiempo promedio por variante<br>- Top 5 desviaciones: faltante, daño, cancelación, reproceso | **Must** |
| **US-043** | Como **Analista**, quiero simular escenarios TOC (5 pasos) para predecir impacto de cambios. | - Input: demanda, configuración actual<br>- Output: capacidad, utilización, restricción por paso<br>- Comparación AS-IS vs TO-BE lado a lado<br>- Exportar reporte a PDF/XLSX | **Should** |

### ÉPICA 6: Import/Export y Gobernanza Datos (Sección 9.4, MGGTI.LI.SI.11)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-050** | Como **Admin WMS**, quiero exportar cualquier tabla a CSV/XLSX/JSON/SQL con filtros para respaldos y migraciones. | - 12 tablas disponibles<br>- Filtros: fecha, estado, canal, zona<br>- Incluir relaciones (FKs) opcional<br>- SQL genera INSERTs con transacción<br>- Progreso visible para tablas grandes (>100k) | **Must** |
| **US-051** | Como **Admin WMS**, quiero importar datos masivos con validación de reglas de calidad antes de persistir. | - Subir CSV/XLSX/JSON<br>- Mapeo visual columnas archivo → BD<br>- Validación reglas: NOT_NULL, UNIQUE, RANGE, REGEX, FK_EXISTS<br>- Modo: INSERT / UPSERT / REPLACE<br>- Reporte errores por fila + resumen | **Must** |
| **US-052** | Como **Admin WMS**, quiero descargar plantillas vacías con headers correctos y tipos de dato para cada tabla. | - 12 plantillas (una por tabla)<br>- Incluye fila de ejemplo con datos válidos<br>- Comentarios en headers con reglas<br>- Formatos: CSV, XLSX, JSON | **Should** |

### ÉPICA 7: Arquitectura, Seguridad y Operación (MGGTI.LI.SI.04, .06, .07, .08, .12, .13, .14)
| ID | Historia | Criterios Aceptación | Prioridad |
|----|----------|---------------------|-----------|
| **US-060** | Como **DevOps**, quiero pipeline CI/CD (GitHub Actions) que ejecute tests, security, build y deploy a K8s via GitOps. | - PR: lint, typecheck, unit tests, SAST, SCA<br>- Merge main: build image, push registry, update Helm values<br>- ArgoCD sincroniza automáticamente<br>- Rollback = git revert<br>- Environments: DEV → QA → STAGING → PROD | **Must** |
| **US-061** | Como **CISO**, quiero RBAC completo con OAuth2/OIDC (Keycloak), RLS en BD y auditoría de accesos. | - Roles: PICKER, PACKER, COORDINADOR_*, ANALISTA, ADMIN<br>- RLS: PICKER solo ve sus tareas, COORDINADOR ve su zona<br>- MFA obligatorio para ADMIN<br>- Logs de acceso en `eventos_proceso` tipo `ACCESO` | **Must** |
| **US-062** | Como **SRE**, quiero DRP probado: RTO ≤ 15 min, RPO ≤ 1 min, failover automático multi-AZ. | - PostgreSQL: replicación síncrona + PITR (pgBackRest)<br>- K8s: PodDisruptionBudgets, anti-affinity multi-AZ<br>- Health checks: liveness/readiness + /health/ready/live<br>- Chaos engineering mensual: kill pod, kill AZ, network partition | **Must** |
| **US-063** | Como **Desarrollador**, quiero observabilidad nativa: logs JSON, métricas Prometheus, traces Jaeger. | - Logs: timestamp, level, service, trace_id, span_id, user_id<br>- Métricas RED (Rate, Errors, Duration) por endpoint<br>- Traces: propagación W3C TraceContext end-to-end<br>- Dashboards Grafana: KPIs, capacity, errors, latency | **Should** |

---

## 📋 Requerimientos Funcionales (RF) - Resumen por Módulo

| Módulo | RF Principales | Referencia Doc |
|--------|----------------|----------------|
| **Pedidos (M1)** | Captura multicanal, validación automática, asignación olas, cancelación, riesgo SLA | Sec 7.2, 12 |
| **Olás (P05)** | Creación dinámica cada 30 min, corte SLA, optimización por restricción, asignación masiva | Sec 12, 11 |
| **Picking (P06)** | Tareas RF, slotting ABC, rutas optimizadas, excepciones, confirmación cantidad | Sec 12, 11 |
| **Packing (P07)** | Verificación líneas, peso/dimensiones, etiqueta API transportadora, estado listo | Sec 12, 13 |
| **Inventario (M6)** | Stock por ubi/lote/venc, ajustes, reservas, conteo cíclico, reabastecimiento predictivo | Sec 9, 12 |
| **Despacho (M4)** | Manifiestos por transportadora, pedidos listos, impresión, tracking | Sec 12, 13 |
| **Devoluciones (M5/P09)** | RMA QR, triaje 3 rutas, reingreso stock, merma/donación, KPIs reingreso | Sec 12, 11 |
| **Analytics** | Cuadrilátero KPIs, TOC 5 pasos, cuellos botella tiempo real, Process Mining, reportes | Sec 10, 11, 14, 9.5 |
| **Import/Export** | 12 tablas, 4 formatos, validación reglas calidad, plantillas, mapeo columnas | Sec 9.4, MGGTI |
| **Maestros** | SKUs (ABC), Canales, Transportadoras, Usuarios RBAC, Reglas calidad | Sec 9, 13.3 |
| **Config** | Parámetros WMS, integraciones APIs, notificaciones, auditoría | Sec 13, MGGTI |

---

## 📋 Requerimientos No Funcionales (RNF) - Alineados MGGTI.LI.SI.12 + Tablas 5-6

| Atributo | Sub-atributo | Métrica | Meta | Verificación |
|----------|--------------|---------|------|--------------|
| **Rendimiento** | Tiempo respuesta API | P95 | < 200ms | k6 load test |
| | Throughput | req/s | > 1,000 | k6 stress test |
| | Latencia canal→WMS | seg | ≤ 60s | APM monitoring |
| **Disponibilidad** | Uptime | % | > 99.9% | Prometheus 24/7 |
| | RTO | min | ≤ 15 | DRP test trimestral |
| | RPO | min | ≤ 1 | Replicación síncrona |
| **Escalabilidad** | Escalado horizontal | pods K8s | Auto-scaling HPA | Load test 2.4x pico |
| | Conexiones RF concurrentes | terminals | 200 simultáneas | Test carga RF |
| **Seguridad** | Autenticación | OAuth2/OIDC | 100% endpoints | SAST/DAST |
| | Autorización | RBAC+ABAC | 100% recursos | Pen test |
| | Cifrado reposo | AES-256 | 100% datos sensibles | Auditoría config |
| | Cifrado tránsito | TLS 1.3 | 100% comunicaciones | SSL Labs A+ |
| **Usabilidad** | Tiempo aprendizaje picker | min | < 30 | Test usabilidad (SUS > 80) |
| | Accesibilidad web | WCAG 2.1 | Nivel AA | axe-core audit |
| **Mantenibilidad** | Cobertura pruebas | % | > 80% unit, > 60% int | SonarQube |
| | Deuda técnica | Rating | ≤ A | SonarQube |
| **Interoperabilidad** | Estándares API | OpenAPI 3.0 | 100% endpoints | Validación spec |
| | Formatos datos | JSON/CSV | 100% | Documentación |

---

## ✅ Alineación MGGTI - Guía Gestión SI (MinTIC 2023)

| Lineamiento MGGTI | Código | Estado en Proyecto | Evidencia |
|-------------------|--------|-------------------|-----------|
| Metodología desarrollo | LI.SI.01 | ✅ Implementada | Fases 1-4, BPMN, Sprint 2 semanas, GitOps |
| Catálogo SI | LI.SI.02 | ✅ Completo | `docs/01-catalogo-si.md` (Ficha WMS-EC) |
| Guía usabilidad/accesibilidad | LI.SI.03 | 🟡 En progreso | Tailwind + Headless UI + WCAG 2.1 AA target |
| Ambientes independientes | LI.SI.04 | ✅ Diseñado | DEV/QA/STAGING/PROD + GitOps ArgoCD |
| Análisis requerimientos | LI.SI.05 | ✅ Completo | PEN/PETI, User Stories, Matriz trazabilidad |
| CI/CD | LI.SI.06 | ✅ Diseñado | GitHub Actions + ArgoCD + Helm |
| Plan de pruebas | LI.SI.07 | ✅ Definido | Unit/Int/E2E/Perf/Seg/Acc/Chaos |
| Manuales usuario/técnico/op | LI.SI.08 | 🟡 En progreso | RF App, Web Dashboard, API Docs, Runbooks |
| Plan mantenimiento + ANS | LI.SI.09 | ✅ Definido | Correctivo/Evolutivo/Adaptativo/Preventivo |
| Servicios mantenimiento 3ros | LI.SI.10 | N/A | Desarrollo interno |
| Plan calidad | LI.SI.11 | ✅ Definido | Quality Gates PR, Reglas calidad BD, Mutación testing |
| Requerimientos no funcionales | LI.SI.12 | ✅ Completo | Tabla RNF arriba + Tablas 5-6 MinTIC |
| Accesibilidad | LI.SI.13 | 🟡 Target AA | Headless UI, semántica HTML, contraste, foco |
| Arquitectura software | LI.SI.14 | ✅ Completa | `docs/02-arquitectura-referencia.md` + ADRs + C4 |

**Artefactos MGGTI generados (Tabla 8):**
- ✅ Catálogo de SI (`docs/01-catalogo-si.md`)
- ✅ Arquitectura Referencia (`docs/02-arquitectura-referencia.md`)
- ✅ Arquitectura Solución (C4 Context/Container/Component en docs)
- ✅ Matriz Proceso vs SI (Sección 4.2 documento proyecto)
- ✅ Matriz Integración/Interoperabilidad (Sección 4.2 + `docs/01-catalogo-si.md`)
- ✅ Plan de Pruebas (Épica US-060+US-062)
- ✅ Manuales (en progreso)
- ✅ Fichas Requerimientos / User Stories (esta sección)
- ✅ Prototipos Interfaces (Figma/Storybook - por hacer)
- ✅ Código Fuente (frontend + backend + SQL + scripts)
- ✅ Hojas de Estilo (Tailwind config + Design System)
- ✅ Plan Proyecto / Backlog (Fases 1-4 documento)

---

## 🎯 Próximos Pasos (Roadmap Técnico)

> **Estado actual:** demo frontend funcional y **responsive**, con todos los módulos operativos, gestión de usuarios/RBAC, modo oscuro y datos locales. Incluye además **API FastAPI opcional con JWT, RBAC del lado del servidor, persistencia PostgreSQL compartida y sincronización cada 5 segundos**. Pendiente para producción: modelo normalizado completo, Keycloak/OIDC, Kafka/Saga, multi-tenancy, pruebas E2E, observabilidad y despliegue multi-AZ.

| Sprint | Entregable | Responsable |
|--------|------------|-------------|
| **Sprint 1** | Frontend: Dashboard + Pedidos + Auth + API Mock | Sistemas |
| **Sprint 2** | Frontend: Olás + Picking (RF Web) + Packing | Sistemas + Industrial |
| **Sprint 3** | Frontend: Inventario + Despacho + Devoluciones | Industrial |
| **Sprint 4** | Frontend: Analytics completo (TOC, Process Mining) | Industrial |
| **Sprint 5** | Frontend: Import/Export + Maestros + Config | Sistemas |
| **Sprint 6** | Backend Real: FastAPI + PostgreSQL + Tests | Sistemas |
| **Sprint 7** | Integración Frontend-Backend + E2E Tests | Equipo |
| **Sprint 8** | RF App Flutter (offline-first) + Piloto bodega | Sistemas |
| **Sprint 9** | Observabilidad + CI/CD + DRP Test | Sistemas |
| **Sprint 10** | Documentación final + Presentación + Entrega | Equipo |

---

## 📄 Licencia

Uso académico - Universidad Nacional de Colombia - 2026

---

## 🔗 Referencias Clave

1. **Documento Proyecto SISINFO.pdf** - Base teórica completa (entregable académico)
2. **Gestión de SI.pdf (MGGTI MinTIC 2023)** - Lineamientos obligatorios entidades públicas
3. **APQC PCF 4.0** - Marco clasificación procesos (Sección 4)
4. **TOC (Goldratt)** - Teoría Restricciones 5 pasos (Sección 11)
5. **BPMN 2.0** - Modelado procesos (Sección 8)
6. **Saga Pattern / Transactional Outbox** - Transacciones distribuidas (Sección 13.1)
7. **C4 Model (Simon Brown)** - Documentación arquitectura
8. **WCAG 2.1 AA** - Accesibilidad web (MGGTI.LI.SI.13)