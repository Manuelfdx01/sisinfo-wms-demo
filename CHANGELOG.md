# Changelog - WMS E-commerce Fulfillment Demo

Todas las versiones notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

---

## [1.0.0] - 2026-12-11 - Entrega Académica Final

### 🎯 Added - Funcionalidades Principales

#### Backend & Simulación (Python)
- **Dashboard Streamlit** (`app/app.py`) con 6 pestañas interactivas:
  - KPIs AS-IS vs TO-BE (Cuadrilátero del Diablo + Radar chart)
  - Teoría de Restricciones - 5 pasos TOC con evolución capacidad
  - ROI Financiero (VPN $48.9k, TIR 32%, Payback 18m)
  - Simulador Order-to-Ship interactivo (slider pedidos/día, gauge utilización)
  - Modelo de Datos (ER Mermaid + SQL DDL + Tablas clave)
  - Arquitectura SOA (C4 Context + Saga/Outbox + RBAC + DRP)
- **Simulador TOC** (`scripts/simulate_toc.py`): SimPy discrete-event simulation
  - Modos AS-IS (orden x orden) y TO-BE (olas + lotes + packing integrado)
  - Análisis 5 pasos TOC automático
  - Generación eventos para Process Mining
  - CLI con argumentos configurables
- **Generador Datos Sintéticos** (`scripts/generate_data.py`):
  - 50 pedidos realistas (simple/típico/grande, SLA mismo día/estándar)
  - 30 SKUs clase ABC (20% A = 80% líneas, 30% B, 50% C)
  - 20 ubicaciones con slotting ABC por zonas
  - Inventario coherente (stock picking + reabastecimiento)
  - 15 usuarios RBAC (PICKER, PACKER, COORDINADORES, ANALISTA, ADMIN)
- **Inicializador BD** (`scripts/init_db.py`): SQLite + carga CSVs + datos demo fallback
- **Modelo Datos Completo** (`models/sql/schema.sql`): 14 tablas PostgreSQL/SQLite
  - Pedidos, líneas, olás, inventario, picking, packing, despacho, devoluciones
  - `eventos_proceso` (Process Mining), `outbox_eventos` (Saga), `reglas_calidad`
  - Índices optimizados, RLS policies, vistas materializadas KPIs
  - Datos semilla: canales, transportadoras, usuarios, reglas calidad

#### Frontend React/TypeScript (`frontend/`)
- **Stack**: React 18 + TypeScript + Vite + Tailwind CSS + TanStack Query
- **Autenticación**: AuthContext con JWT, refresh token, RBAC por permisos
- **Layout**: Sidebar colapsable por roles + Header con notificaciones/búsqueda global
- **Páginas Implementadas**:
  - **Dashboard**: KPIs tiempo real, alertas, cuellos botella, recursos, pedidos riesgo SLA
  - **Pedidos**: Tabla/cards, filtros avanzados, bulk operations (asignar ola, cancelar), paginación
  - **Analytics**: 5 vistas (KPIs, TOC, Cuellos Botella, Process Mining, Reportes)
  - **Import/Export**: 12 tablas, 4 formatos (CSV/XLSX/JSON/SQL), validación reglas calidad, plantillas, mapeo columnas, historial
- **Componentes UI**: Button, Input, Card, Table, Badge, StatCard, Skeleton, Toasts
- **API Service**: Axios con interceptors (auth, refresh, error handling), tipos TypeScript completos

#### Documentación MGGTI (MinTIC)
- **Catálogo SI** (`docs/01-catalogo-si.md`): Ficha completa WMS-EC (MGGTI.LI.SI.02)
- **Arquitectura Referencia** (`docs/02-arquitectura-referencia.md`): Principios, Patrones, 7 ADRs, Stack, Restricciones (MGGTI.LI.SI.14)
- **README actualizado**: Historias de usuario (7 épicas, 20+ US), Requerimientos Funcionales/No Funcionales, Matriz MGGTI completa

#### Presentación
- **Slides Markdown** (`presentation/slides.md`): 12 secciones, 15 min, 3 presentadores
  - Compatible Marp/Reveal.js/GitHub/VS Code
  - Speaker notes incluidas
  - Preguntas frecuentes preparadas

### 🔧 Technical Details
- **Arquitectura**: SOA + Microservicios modulares + API Gateway (Kong)
- **Patrones**: Saga/Outbox, CQRS, Event Sourcing, Circuit Breaker, Bulkhead
- **BD**: PostgreSQL 15+ (JSONB, replicación lógica, pgBackRest)
- **Mensajería**: Apache Kafka (eventos dominio + Process Mining)
- **Auth**: Keycloak (OAuth2/OIDC) + RLS PostgreSQL
- **RF**: Flutter nativo offline-first (SQLite local + background sync)
- **CI/CD**: GitHub Actions + ArgoCD GitOps + Helm/K8s
- **Observabilidad**: Prometheus/Grafana/Jaeger/Loki (logs JSON, traces W3C)

### 📊 Métricas del Proyecto
- **Líneas código**: ~8,000 (Python + TypeScript + SQL + Markdown)
- **Archivos**: 25+ archivos fuente
- **Cobertura tipos**: 100% TypeScript strict mode
- **Tablas BD**: 14 tablas + vistas + índices
- **Historias Usuario**: 7 épicas, 20+ US con criterios aceptación
- **Lineamientos MGGTI**: 14/14 cubiertos (13 ✅, 1 🟡)

---

## [0.5.0] - 2026-12-10 - Versión Preliminar (Solo Backend)

### Added
- Estructura inicial repositorio
- Dashboard Streamlit básico (3 pestañas)
- Modelo SQL preliminar (8 tablas)
- Scripts simulación TOC y generación datos
- README básico

---

## Convenciones de Versionado

- **MAJOR**: Cambios incompatibles en API/BD/Arquitectura
- **MINOR**: Nuevas funcionalidades backward-compatible
- **PATCH**: Bug fixes, documentación, refactors internos

### Rama Principal
- `main`: Versiones estables etiquetadas (v1.0.0, v1.1.0, etc.)
- `develop`: Integración continua para próximo release
- `feature/*`: Nuevas funcionalidades
- `hotfix/*`: Correcciones urgentes en producción

---

## Próximas Versiones Planificadas

### [1.1.0] - Sprint 2 (Enero 2027)
- Frontend: Módulos Olás, Picking (RF Web), Packing
- Backend: FastAPI real + PostgreSQL + Tests unitarios
- Integración Frontend-Backend completa

### [1.2.0] - Sprint 3 (Febrero 2027)
- Frontend: Inventario, Despacho, Devoluciones, Maestros
- RF App: Flutter nativo offline-first (piloto bodega)
- Observabilidad: Dashboards Grafana + Alertas

### [2.0.0] - Release Piloto (Marzo 2027)
- Despliegue K8s Multi-AZ + DRP test
- Piloto 1 compañía real (Fase 0 medición)
- Documentación final + Manuales usuario/técnico/operación