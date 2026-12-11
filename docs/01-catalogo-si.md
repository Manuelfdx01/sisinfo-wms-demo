# Ficha de Caracterización - Catálogo de Sistemas de Información
**MGGTI.LI.SI.02** | **Sistema:** WMS E-commerce Fulfillment | **Versión:** 1.0 | **Fecha:** 2026-12-11

---

## 1. Información General

| Campo | Valor |
|-------|-------|
| **Nombre del Sistema** | WMS E-commerce Fulfillment (Warehouse Management System) |
| **Sigla** | WMS-EC |
| **Versión Actual** | 1.0 (Prototipo Fase 1) |
| **Estado** | En desarrollo / Piloto |
| **Clasificación** | Misional (Core operación logística e-commerce) |
| **Nivel Criticidad** | ALTO (Disponibilidad > 99.9%, impacto directo en ingresos) |
| **Propietario del Negocio** | Gerencia de Operaciones Logísticas |
| **Responsable Técnico** | Arquitecto de Soluciones / Líder Desarrollo WMS |
| **Fecha Inicio Desarrollo** | 2026-01-15 |
| **Fecha Estimada Producción** | 2026-07-01 (Fase 1) |

---

## 2. Descripción Funcional

### 2.1 Propósito
Sistema de gestión de almacén (WMS) parametrizable y multiempresa, diseñado para centros de fulfillment de comercio electrónico (tienda propia, marketplaces, omnicanal). Optimiza recepción, almacenamiento, alistamiento (picking), empaque (packing), despacho y devoluciones (logística inversa), con trazabilidad total, datos en tiempo real y adaptabilidad a modelos operativos Crossdock, Flowthrough y Almacenamiento Estándar.

### 2.2 Alcance Funcional (Módulos)
| Módulo | Procesos Soportados | APQC PCF | Prioridad |
|--------|---------------------|----------|-----------|
| **Core WMS** | Maestros, inventario, trazabilidad, recepción, almacenamiento | 4.4.2, 4.4.3 | Alta (Fase 1) |
| **Integración Canales** | API/Webhooks pedidos, stock, maestros con Marketplaces, OMS, ERP | 3.0, 8.0 | Alta (Fase 1) |
| **Movilidad RF** | App terminales para pickers, packers, recepción | 4.4.3 | Alta (Fase 1) |
| **Motor Olas + Picking** | Olas dinámicas por SLA, picking por lotes, slotting ABC | 4.4.3 | Alta (Fase 2) |
| **Reabastecimiento** | Mín/máx con prioridad por demanda predictiva | 4.4.3 | Media (Fase 2) |
| **Packing Integrado** | Verificación escaneo, peso, etiqueta vía API transportadora | 4.4.3 | Alta (Fase 2) |
| **Devoluciones (RMA)** | RMA digital, triaje, reingreso, reacondicionamiento | 4.4.2.4-6, 6.0 | Alta (Fase 3) |
| **Dashboard KPI + Process Mining** | Tableros tiempo real, análisis eventos_proceso | 4.4.1.6, 13.0 | Media (Fase 3) |
| **Piloto Multiempresa** | Parametrización y despliegue en 3 compañías | — | Media (Fase 4) |

### 2.3 Usuarios Objetivo
| Rol | Cantidad Estimada | Tipo Acceso |
|-----|-------------------|-------------|
| Pickers / Packers / Inspectores | 50-100 | Terminal RF (App nativa) |
| Coordinadores (Inbound, Almacenamiento, Olas, Outbound, Devoluciones) | 5-10 | Web Dashboard |
| Analista de Datos | 2-3 | Web BI / SQL Read Replica |
| Gerencia Operaciones | 1-2 | Web Ejecutivo |
| Administrador WMS | 1-2 | Web Admin + CLI |
| Integraciones (APIs) | N/A | Machine-to-Machine (OAuth2) |

---

## 3. Arquitectura Técnica

### 3.1 Patrón Arquitectural
- **Estilo:** Microservicios modulares (núcleo + módulos) + API Gateway
- **Comunicación:** Síncrona (REST/JSON) + Asíncrona (Eventos/Kafka)
- **Datos:** Modelo único transaccional (PostgreSQL) + Event Store (eventos_proceso)
- **Despliegue:** Contenedores (Docker/K8s) Multi-AZ Activo-Activo
- **Patrones Críticos:** Saga/Outbox (transacciones distribuidas), CQRS (lectura/escritura), Event Sourcing (trazabilidad)

### 3.2 Stack Tecnológico
| Capa | Tecnología | Justificación |
|------|------------|---------------|
| **API Gateway** | Kong / Apigee | Rate limiting, Auth, Routing, Observabilidad |
| **Backend Core** | Python (FastAPI) / Java (Spring Boot) | Equipo mixto, ecosistema maduro, performance |
| **Base Datos Transaccional** | PostgreSQL 15+ | ACID, JSONB, Replicación lógica, Extensiones geo |
| **Event Store / Outbox** | PostgreSQL (tabla outbox_eventos) + Kafka | Consistencia eventual, auditoría, replay |
| **Cache** | Redis Cluster | Sesiones, catálogos, rate limiting |
| **Message Broker** | Apache Kafka / Redpanda | Eventos dominio, integración async, process mining |
| **Terminales RF** | Android (Zebra/Honeywell) + App Flutter/React Native | Rugerizadas, escáner integrado, offline-first |
| **Frontend Web** | React + TypeScript + Tailwind | Dashboard coordinadores, analistas, admin |
| **BI / Process Mining** | Metabase / Apache Superset + Celonis (futuro) | Self-service, SQL-native, embebible |
| **CI/CD** | GitHub Actions / GitLab CI | Integrado al repo, ambientes separados |
| **Infraestructura** | AWS / Azure / GCP (K8s EKS/GKE/AKS) | Multi-AZ, managed services, compliance |
| **Observabilidad** | Prometheus + Grafana + Jaeger + ELK | Métricas, logs, tracing distribuido |
| **Auth** | Keycloak (OAuth2/OIDC) | SSO, RBAC, Federation, estándar abierto |

### 3.3 Diagramas de Arquitectura (Referencia)
- **Contexto (C4 Nivel 1):** Ver `docs/arquitectura.md` → Sección "Contexto"
- **Contenedores (C4 Nivel 2):** Ver `docs/arquitectura.md` → Sección "Contenedores"
- **Componentes (C4 Nivel 3):** Por microservicio (Pedidos, Inventario, Olas, Picking, Packing, Despacho, Devoluciones)
- **Código (C4 Nivel 4):** Estructura paquetes/módulos por servicio

---

## 4. Interoperabilidad e Integraciones

### 4.1 Sistemas Externos Conectados

| Sistema Externo | Tipo | Protocolo | Frecuencia | Datos Intercambiados | Criticidad |
|-----------------|------|-----------|------------|----------------------|------------|
| **Marketplaces** (ML, Amazon, Linio) | Origen pedidos | REST/Webhook HTTPS | Tiempo real (webhook) / Batch 15 min | Pedidos, Catálogo, Stock, Estados | **CRÍTICA** |
| **Tienda Propia (Shopify/WooCommerce)** | Origen pedidos | REST/Webhook HTTPS | Tiempo real | Pedidos, Clientes, Stock | **CRÍTICA** |
| **ERP Corporativo** | Maestros, Financiero | REST/SOAP/Batch | Batch nocturno + Eventos | Maestros (SKU, Cliente, Proveedor), Facturación, Contabilidad | **ALTA** |
| **Transportadoras** (Servientrega, Coordinadora, Envía) | Logística salida | REST HTTPS | Por evento (guía, tracking) | Guías, Etiquetas, Tracking, Novedades | **CRÍTICA** |
| **Pasarelas Pago** | Transaccional | REST HTTPS | Por transacción | Autorización, Reembolso, Conciliación | **ALTA** |
| **BI Corporativo** | Analítica | Replicación CDC / Read Replica | Near real-time | Eventos_proceso, KPIs, Dimensiones | **MEDIA** |

### 4.2 Matriz de Integración (MGGTI - Tabla 4)
| Sistema Origen | Sistema Destino | Tipo Integración | Patrón | Frecuencia | Volumen Estimado | SLA Disponibilidad |
|----------------|-----------------|------------------|--------|------------|------------------|-------------------|
| Marketplaces | WMS (Pedidos) | API REST Inbound | Webhook → Saga | Event-driven | 5,000-50,000/día | 99.9% |
| WMS | Marketplaces | API REST Outbound | Saga/Outbox | Event-driven | 5,000-50,000/día | 99.9% |
| ERP | WMS | Batch + Eventos | CDC / API Sync | Nocturno + Eventos | 10,000 reg/día | 99.5% |
| WMS | ERP | API REST | Saga/Outbox | Event-driven | 5,000-20,000/día | 99.9% |
| WMS | Transportadoras | API REST | Saga/Outbox | Por pedido | 5,000-50,000/día | 99.9% |
| Transportadoras | WMS | Webhook/Callback | Event-driven | Por evento | 10,000-100,000/día | 99.5% |

---

## 5. Requerimientos No Funcionales (MGGTI.LI.SI.12)

### 5.1 Atributos de Calidad Observables vía Ejecución (Tabla 5 MinTIC)

| Atributo | Sub-atributo | Métrica | Meta | Método Verificación |
|----------|--------------|---------|------|---------------------|
| **Rendimiento** | Tiempo respuesta API | P95 < 200ms | < 200ms | Pruebas carga (k6/JMeter) |
| | Throughput | Requests/seg | > 1,000 rps | Pruebas estrés |
| | Latencia canal→WMS | Segundos | ≤ 60s | Monitoreo APM |
| **Disponibilidad** | Uptime | % | > 99.9% | Monitoreo 24/7 (Prometheus) |
| | RTO | Minutos | ≤ 15 min | Pruebas DRP trimestrales |
| | RPO | Minutos | ≤ 1 min | Replicación síncrona |
| **Escalabilidad** | Escalado horizontal | Instancias | Auto-scaling K8s | Pruebas pico 2.4x |
| | Conexiones concurrentes | RF terminals | 200 simultáneas | Pruebas carga |
| **Seguridad** | Autenticación | OAuth2/OIDC | 100% endpoints | Escaneo SAST/DAST |
| | Autorización | RBAC + ABAC | 100% recursos | Pruebas penetración |
| | Cifrado reposo | AES-256 | 100% datos sensibles | Auditoría configuración |
| | Cifrado tránsito | TLS 1.3 | 100% comunicaciones | Escaneo SSL Labs |
| **Usabilidad** | Tiempo aprendizaje picker | Minutos | < 30 min | Test usabilidad (SUS > 80) |
| | Accesibilidad web | WCAG 2.1 | Nivel AA | Auditoría axe-core |
| **Mantenibilidad** | Cobertura pruebas | % | > 80% unit, > 60% integración | SonarQube / Coverage |
| | Deuda técnica | Rating | ≤ A | SonarQube |
| **Interoperabilidad** | Estándares API | OpenAPI 3.0 | 100% endpoints | Validación spec |
| | Formatos datos | JSON / CSV | 100% | Documentación |

### 5.2 Atributos No Observables vía Ejecución (Tabla 6 MinTIC)

| Atributo | Descripción | Verificación |
|----------|-------------|--------------|
| **Modularidad** | Núcleo + módulos desacoplados, APIs versionadas | Revisión arquitectura, métricas acoplamiento |
| **Reutilizabilidad** | Componentes comunes (Auth, Logging, Config) | Catálogo componentes, % reuso |
| **Analizabilidad** | Logs estructurados (JSON), Tracing (OpenTelemetry), Eventos_proceso | Auditoría logs, dashboards |
| **Testabilidad** | Contratos API, Mocks, Testcontainers, Fixtures | Cobertura, mutación testing |
| **Portabilidad** | Contenedores Docker, Helm charts, IaC (Terraform) | Despliegue multi-cloud validado |

---

## 6. Ciclo de Vida y Ambientes (MGGTI.LI.SI.04)

| Ambiente | Propósito | Infraestructura | Datos | Acceso | Despliegue |
|----------|-----------|-----------------|-------|--------|------------|
| **Desarrollo (DEV)** | Coding, pruebas unitarias, integración continua | K8s namespace compartido, recursos reducidos | Sintéticos + subset anonimizado PROD | Desarrolladores | Automático en push a `develop` |
| **Pruebas (QA/STAGING)** | Pruebas integrales, performance, UAT, seguridad | K8s dedicado, espejo PROD (escala 1:4) | Clon anonimizado PROD (refresh semanal) | QA, Analistas, Coordinadores (UAT) | Automático en PR merge a `main` / Tag RC |
| **Producción (PROD)** | Operación real | K8s Multi-AZ Activo-Activo, HA, DRP | Datos reales | Usuarios finales, Sistemas externos | Manual (GitOps ArgoCD/Flux) con aprobación |

**Estrategia Ramas:** `main` (PROD) ← `release/*` (STAGING) ← `develop` (DEV) ← `feature/*`

---

## 7. Calidad y Pruebas (MGGTI.LI.SI.07, MGGTI.LI.SI.11)

### 7.1 Plan de Pruebas - Cobertura
| Tipo Prueba | Alcance | Herramientas | Criterio Aceptación | Ambiente |
|-------------|---------|--------------|---------------------|----------|
| **Unitarias** | 100% lógica dominio, servicios | pytest / JUnit + Mockito | Cobertura ≥ 80%, 0 críticos | DEV (CI) |
| **Integración** | Contratos API, BD, Mensajería, Externos (mocks) | Testcontainers, Pact, WireMock | 100% endpoints críticos | DEV/QA (CI) |
| **Funcionales (E2E)** | Flujos críticos: Pedido→Despacho, Devolución, Reabastecimiento | Playwright / Cypress / Postman | 100% casos UAT pasan | QA |
| **Performance** | Carga normal, pico, estrés, soak (24h) | k6 / JMeter | P95 < 200ms, 0% errores, 2.400 ped/día | QA (dedicado) |
| **Seguridad** | SAST, DAST, SCA, PenTest, Revisión configuración | SonarQube, OWASP ZAP, Trivy, Checkov | 0 críticas, 0 altas, CVE < 7 días | DEV/QA/PROD |
| **Accesibilidad** | Dashboard web (WCAG 2.1 AA) | axe-core, Lighthouse | 0 violaciones AA | QA |
| **Caos/Resiliencia** | Fallo AZ, latencia red, fallo BD, fallo transportadora | Chaos Mesh / Litmus | Recuperación < RTO, 0 pérdida datos | STAGING |

### 7.2 Criterios de Transición entre Ambientes
| De → A | Criterios Obligatorios (Gate) |
|--------|-------------------------------|
| DEV → QA | Build OK, Unit ≥ 80%, Integración 100% críticos, SAST limpio, Imagen Docker firmada |
| QA → STAGING | E2E 100% UAT, Performance OK, Seguridad 0 críticas/altas, Accesibilidad AA, Documentación actualizada |
| STAGING → PROD | Aprobación Gerencia Operaciones, Plan Rollback validado, Comunicación usuarios, Ventana mantenimiento |

---

## 8. Documentación (MGGTI.LI.SI.08)

| Manual | Audiencia | Formato | Estado | Ubicación |
|--------|-----------|---------|--------|-----------|
| **Manual de Usuario - Pickers/Packers** | Operarios RF | App integrada + PDF | 🟡 En progreso | `docs/manuales/usuario-rf.md` |
| **Manual de Usuario - Coordinadores** | Coordinadores | Web + PDF | 🟡 En progreso | `docs/manuales/usuario-web.md` |
| **Manual de Usuario - Analistas** | Analistas BI | Web + PDF | 🟢 Pendiente | `docs/manuales/usuario-analista.md` |
| **Manual Técnico - Arquitectura** | Arquitectos, Devs | Markdown + Diagramas C4 | ✅ Completo | `docs/arquitectura.md` |
| **Manual Técnico - API** | Desarrolladores integraciones | OpenAPI 3.0 (Swagger UI) | ✅ Generado automático | `/api/docs` (Swagger) |
| **Manual Instalación/Despliegue** | DevOps, Infra | Markdown + Helm values | 🟡 En progreso | `docs/operacion/despliegue.md` |
| **Manual Operación/Runbooks** | SRE, Soporte N1/N2 | Markdown + Playbooks | 🟡 En progreso | `docs/operacion/runbooks/` |
| **Guía Estilo / Accesibilidad** | Diseñadores, Frontend | Figma + CSS + Storybook | 🟢 Pendiente | `docs/guias/estilo-accesibilidad.md` |

---

## 9. Mantenimiento y Soporte (MGGTI.LI.SI.09, MGGTI.LI.SI.10)

### 9.1 Plan de Mantenimiento Anual
| Tipo | Frecuencia | Responsable | Ventana | KPIs |
|------|------------|-------------|---------|------|
| **Correctivo (Bugs)** | Bajo demanda (SLA por severidad) | Equipo Dev + Soporte | Inmediato (Crítico) / 4h (Alto) / 2d (Medio) / 1s (Bajo) | MTTR < 1h (Crítico) |
| **Evolutivo (Mejoras)** | Sprints quincenales | Product Owner + Dev | Ventana domingo 02-06 AM | Velocidad sprint, % adopción |
| **Adaptativo (Entorno)** | Trimestral / Cambio normativo | Arquitecto + Dev | Planificado | 0 incidentes por cambio |
| **Preventivo (Tech Debt)** | 20% capacidad sprint | Tech Lead + Dev | Continuo | Deuda técnica ≤ A (SonarQube) |
| **Actualizaciones Seguridad** | < 7 días (CVE crítico) / 30 días (resto) | SecOps + Dev | Inmediata / Planificada | 100% parcheados en SLA |

### 9.2 Acuerdos de Nivel de Servicio (ANS) - Si terceros
> **Nota:** Desarrollo interno (equipo propio). Si se contrata fábrica de software:
- **Disponibilidad:** > 99.9% (excluyendo ventanas mantenimiento acordadas)
- **Tiempo Respuesta Incidente Crítico:** < 1 hora (24/7)
- **Tiempo Resolución Incidente Crítico:** < 4 horas
- **Penalización:** 5% valor mensual por cada 0.1% bajo 99.9%
- **Reportes:** Mensuales (disponibilidad, incidentes, cambios, capacidad)

---

## 10. Gobernanza y Cumplimiento

| Aspecto | Estándar / Norma | Estado | Evidencia |
|---------|------------------|--------|-----------|
| **Gobierno Digital** | Decreto 767/2022, Políticas MinTIC | ✅ Alineado | Arquitectura referencia, Catálogo SI |
| **Interoperabilidad** | Marco Interoperabilidad MinTIC (ENTORNO) | ✅ API REST + OpenAPI | Contratos publicados |
| **Seguridad Privacidad** | Modelo Seguridad MinTIC, Ley 1581/2012 (Habeas Data) | ✅ RBAC, Cifrado, Auditoría | DPIA completada |
| **Accesibilidad** | Resolución 3564/2015, WCAG 2.1 AA | 🟡 En progreso (Web) | Auditoría pendiente |
| **Datos Abiertos** | Ley 1712/2014 (Transparencia) | N/A | No aplica (datos operacionales) |
| **Software Libre** | Resolución 3564/2015, Política Gov.co | ✅ Preferencia OSS | Stack mayoritariamente OSS |
| **Continuidad Negocio** | ISO 22301 / MGGTI.LI.SI.04 (DRP) | ✅ Documentado | DRP probado trimestral |

---

## 11. Métricas de Valor (KPIs de Negocio - Sección 14 Doc Proyecto)

| KPI | Fórmula | Línea Base | Meta | Frecuencia Medición |
|-----|---------|------------|------|---------------------|
| Exactitud Inventario | Unidades correctas / Contadas × 100 | 96.2% | > 99.5% | Diaria |
| Pedido Perfecto | Pedidos sin error / Despachados × 100 | 94.1% | ≥ 98% | Diaria |
| Tiempo Ciclo CD | Despacho - Liberación (h operativas) | 3.85 h | ≤ 2.9 h (esperado 1.3 h) | Diaria |
| Despacho dentro SLA | Pedidos antes límite / Total × 100 | 98.8% | ≥ 99% | Diaria |
| Productividad Picking | Pedidos (líneas) / Hora / Picker | 12.0 (21.6 lin/h) | ≥ 15.6 (28.1 lin/h) | Diaria |
| Utilización Recurso Restrictivo | Demanda / Capacidad restricción | 95.2% | 80-90% | Tiempo real |
| Eficiencia Flujo | Tiempo proceso / Tiempo ciclo | 4.7% | ≥ 9% | Diaria |
| WIP Promedio | λ × Tiempo ciclo | 577 | ≤ 200 | Diaria |
| Pedidos/Persona-Día | Pedidos / Dotación | 31.6 | ≥ 41 | Diaria |
| Quiebres Ubicación Picking | Líneas con faltante / Líneas | 6.5% | ≤ 1.5% | Diaria |
| Tiempo Reingreso Devoluciones | Fecha reingreso - Fecha recepción | 4.5 días | ≤ 1.5 días | Semanal |
| Disponibilidad WMS | Horas operativas / Horas totales | — | > 99.9% | Continua |

---

## 12. Historial de Versiones

| Versión | Fecha | Autor | Cambios Principales |
|---------|-------|-------|---------------------|
| 1.0 | 2026-12-11 | Equipo SISINFO | Versión inicial para entrega académica |

---

**Aprobado por:**
- [ ] Gerencia Operaciones (Propietario Negocio)
- [ ] Arquitecto Soluciones (Responsable Técnico)
- [ ] Director TI (Gobernanza)

*Documento vivo - Actualizar en cada release mayor*