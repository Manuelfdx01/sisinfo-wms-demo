# Arquitectura de Referencia - Sistemas de Información
**MGGTI.LI.SI.14** | **Lineamiento:** Arquitectura de software | **Versión:** 1.0 | **Fecha:** 2026-12-11

> **Alcance:** Esta arquitectura de referencia define los principios, patrones, decisiones de alto nivel y estándares tecnológicos que gobiernan **todos** los sistemas de información de la entidad. El WMS E-commerce Fulfillment es la primera implementación de referencia.

---

## 1. Principios Arquitecturales (Basados en MGGTI + TOGAF + Dominio)

| ID | Principio | Enunciado | Implicación para WMS |
|----|-----------|-----------|----------------------|
| **PR-01** | **Primero el negocio, luego la tecnología** | Las decisiones arquitecturales se derivan de los objetivos de negocio y procesos, no al revés. | Rediseño procesos (TOC) → Luego automatización (Sec 11-12 doc proyecto) |
| **PR-02** | **Datos como activo compartido** | Los datos son propiedad de la entidad, no de las aplicaciones. Modelo único, calidad gobernada. | Tabla `eventos_proceso`, reglas_calidad, Catálogo SI (Sec 9.4-9.5) |
| **PR-03** | **Interoperabilidad por diseño** | Todo sistema expone APIs estándar (REST/OpenAPI), usa formatos abiertos, soporta marco interoperabilidad MinTIC. | Contratos OpenAPI 3.0, Webhooks, APIs transportadoras (Sec 13) |
| **PR-04** | **Seguridad y privacidad por defecto** | Autenticación OAuth2/OIDC, autorización RBAC/ABAC, cifrado AES-256/TLS1.3, privacy by design. | Sec 13.3, DPIA, Modelo Seguridad MinTIC |
| **PR-05** | **Accesibilidad y usabilidad universal** | Interfaces web WCAG 2.1 AA; interfaces RF diseñadas para operarios (tacto, guantes, ruido). | Guía estilo gov.co, test usabilidad SUS>80 |
| **PR-06** | **Arquitectura modular y evolutiva** | Núcleo estable + módulos desacoplados, versionado APIs, feature flags, despliegue independiente. | Módulos: Inbound, Almacenamiento, Olas, Picking, Packing, Despacho, Devoluciones |
| **PR-07** | **Observabilidad nativa** | Logs estructurados (JSON), métricas Prometheus, tracing OpenTelemetry, eventos dominio para Process Mining. | Tabla `eventos_proceso`, outbox_eventos, dashboards Grafana |
| **PR-08** | **Resiliencia y continuidad** | Multi-AZ activo-activo, RTO≤15min, RPO≤1min, modo contingencia offline, chaos engineering. | Sec 13.4 DRP, Saga/Outbox, RF offline queue |
| **PR-09** | **Automatización total (GitOps/CI/CD)** | Todo cambio via pipeline: build, test, security, deploy. Infraestructura como código (Terraform). | GitHub Actions/GitLab CI, ArgoCD/Flux, Helm/Terraform |
| **PR-10** | **Sostenibilidad financiera y técnica** | ROI medido, TCO controlado, deuda técnica ≤ A, preferencia OSS, licencias gestionadas. | Sec 11.1 ROI, stack mayoritariamente OSS |

---

## 2. Patrones de Arquitectura Aprobados

| Capa / Problema | Patrón Aprobado | Cuándo Usar | Ejemplo en WMS |
|-----------------|-----------------|-------------|----------------|
| **Estilo General** | **Microservicios Modulares** (no nano) | Sistemas complejos, equipos múltiples, escalamiento independiente | Núcleo WMS + 7 módulos (P1-P9) |
| **API Gateway** | **Backend for Frontend (BFF)** | Diferentes clientes (RF, Web, Móvil, Integraciones) | `/api/rf/*`, `/api/web/*`, `/api/integration/*` |
| **Comunicación Sync** | **REST/JSON + OpenAPI 3.0** | Consultas, comandos simples, CRUD | CRUD maestros, consultas stock |
| **Comunicación Async** | **Event-Driven (Kafka) + Event Sourcing** | Procesos largos, desacoplamiento, auditoría, process mining | `eventos_proceso`, `outbox_eventos`, Saga |
| **Transacciones Distribuidas** | **Saga Coreografiada + Transactional Outbox** | Consistencia eventual entre WMS, ERP, Transportadoras | Crear pedido → Reservar stock → Notificar canal |
| **Persistencia** | **Database per Service (lógico) + Shared DB (físico transaccional)** | Aislamiento equipos, pero ACID en núcleo | Esquemas separados por módulo en misma BD PostgreSQL |
| **Lectura Optimizada** | **CQRS + Vistas Materializadas / Read Replicas** | Dashboards, reportes, BI sin impactar transaccional | `v_pedidos_ciclo`, `v_utilizacion_recursos`, Metabase |
| **Autenticación/Autorización** | **OAuth2/OIDC + RBAC/ABAC + JWS/JWE** | Estándar, federable, fine-grained | Keycloak, tabla `usuarios`, políticas RLS PostgreSQL |
| **Configuración** | **Externalized Config (Config Server / Vault / K8s ConfigMap/Secret)** | Multi-ambiente, secrets seguros, rotation | Helm values + Sealed Secrets / Vault |
| **Despliegue** | **GitOps (ArgoCD/Flux) + Blue-Green / Canary** | Cero downtime, rollback instantáneo, auditoría | Pipeline: Build → Test → Stage → Canary PROD |
| **Offline-First (RF)** | **Local-First Sync (SQLite + Background Sync)** | Conectividad intermitente en bodega | App Flutter + WatermelonDB / RxDB / SQLite cola local |
| **Observabilidad** | **Three Pillars + Event Sourcing** | Logs (ELK), Métricas (Prom/Grafana), Traces (Jaeger), Eventos (Kafka) | `eventos_proceso` = cuarta columna (Process Mining) |

---

## 3. Decisiones Arquitecturales de Alto Nivel (ADR - Architecture Decision Records)

> Formato: **Título** | **Contexto** | **Decisión** | **Consecuencias** | **Alternativas Evaluadas**

### ADR-001: Núcleo Transaccional Unificado vs Microservicios Puros
| | |
|---|---|
| **Contexto** | WMS requiere ACID fuerte en inventario, pedidos, picking, packing. Microservicios puros añaden complejidad (2PC, saga coreografiada) en operaciones críticas de stock. |
| **Decisión** | **Núcleo transaccional único (PostgreSQL esquemas por módulo) + Eventos para integración async**. Módulos comparten BD pero aíslan esquemas (`pedidos`, `inventario`, `picking`, `packing`, `devoluciones`, `core`). |
| **Consecuencias** | + ACID simple, - Acoplamiento físico BD (mitigar: owners de esquema, migraciones coordinadas, tests contrato). |
| **Alternativas** | Microservicios puros con Saga coreografiada (rechazado: complejidad operativa, latencia, consistencia eventual inaceptable en stock). |

### ADR-002: Event Sourcing para Trazabilidad vs Solo Auditoría
| | |
|---|---|
| **Contexto** | Requiere Process Mining (Sec 9.5), análisis cuellos botella, reproducción estado, auditoría completa. Auditoría tradicional (triggers/history tables) no permite replay ni análisis temporal rico. |
| **Decisión** | **Event Sourcing nativo**: tabla `eventos_proceso` como fuente de verdad temporal + proyecciones (vistas materializadas) para consultas operativas. Outbox para publicación confiable. |
| **Consecuencias** | + Process Mining listo, + Replay, + Auditoría completa. - Complejidad proyecciones, - Tamaño BD (particionar por fecha). |
| **Alternativas** | CDC (Debezium) + Kafka (rechazado: dependencia infra extra, latencia, no control semántica eventos). |

### ADR-003: Stack Tecnológico - Python/Java vs Solo Uno
| | |
|---|---|
| **Contexto** | Equipo mixto: 1 Sistemas (Python/Java fuerte), 2 Industriales (Python data/simulación). Necesidad rendimiento (picking/packing) + agilidad data/analytics. |
| **Decisión** | **Polyglot controlado**: **Core transaccional en Java (Spring Boot 3)** para rendimiento, typing fuerte, ecosistema enterprise. **Analytics, Simulación, Data Engineering, Scripts en Python**. **Frontend Web en React/TS**. **RF App en Flutter (Dart)**. |
| **Consecuencias** | + Cada herramienta para su fortaleza, - Operar 2 runtimes backend (mitigar: contenedores, observabilidad unificada, shared libraries mínimas). |
| **Alternativas** | Solo Python (FastAPI) - riesgo rendimiento alto concurrencia; Solo Java - fricción data science/industrial. |

### ADR-004: Terminales RF - Nativo vs Web PWA
| | | |
|---|---|---|
| **Contexto** | Bodega: conectividad WiFi inestable, escáner integrado, guantes, uso intensivo 8-12h, batería, rugged devices (Zebra TC5x/TC7x, Honeywell CT60). |
| **Decisión** | **App Nativa Flutter (compilado AOT)** con **offline-first (SQLite local + cola sync)**. No PWA. |
| **Consecuencias** | + Acceso HW escáner/cámara/Bluetooth, + Offline real, + Performance 60fps, + Battery life. - Build/release móvil (mitigar: CodePush/Shorebird para hotfix UI, CI/CD móvil). |
| **Alternativas** | PWA + Capacitor (rechazado: offline limitado, acceso scanner nativo inestable, performance). React Native (rechazado: bridging overhead, debugging complejo). |

### ADR-005: Orquestación Saga vs Coreografía
| | |
|---|---|
| **Contexto** | Transacciones: Pedido→Reserva Stock→Guía Transportadora→Notificar Canal. Fallos: pago rechazado, stock insuficiente, API transportadora caída. Necesita compensación automática, visibilidad estado, idempotencia. |
| **Decisión** | **Orquestación Saga (State Machine) + Transactional Outbox**. Orquestador (módulo `pedidos` o servicio dedicado `saga-orchestrator`) coordina pasos, persiste estado, ejecuta compensaciones. Outbox garantiza publicación eventos. |
| **Consecuencias** | + Control centralizado, + Visibilidad, + Reintentos, + Idempotencia. - Acoplamiento temporal orquestador (mitigar: timeouts, circuit breakers). |
| **Alternativas** | Coreografía (eventos dominio puros) - rechazado: debugging distribuido difícil, compensaciones implícitas, ciclos eventos. |

### ADR-006: Base de Datos - PostgreSQL vs Multi-Model
| | |
|---|---|
| **Contexto** | Requiere: ACID transaccional, JSONB (metadatos flexibles, eventos), GIS (rutas picking optimización futuro), Series temporales (KPIs), Full-text search (búsqueda SKU), Replicación lógica (CDC/Read Replica). |
| **Decisión** | **PostgreSQL 15+ como único motor transaccional/operacional**. Extensiones: `uuid-ossp`, `pgcrypto`, `pg_stat_statements`, `timescaledb` (opcional para métricas), `pgvector` (futuro IA). **NO** MongoDB, Redis (solo cache), Elasticsearch (solo search si escala). |
| **Consecuencias** | + Un motor, + Ecosistema maduro, + JSONB nativo, + Replicación lógica nativa, + Costo menor. - Escala vertical escritura (mitigar: particionado, read replicas, CQRS). |
| **Alternativas** | Polyglot persistence (rechazado: complejidad operativa, consistencia, equipo pequeño). |

### ADR-007: CI/CD - GitOps vs Push-Based
| | |
|---|---|
| **Contexto** | Múltiples ambientes (DEV, QA, STAGING, PROD), K8s, necesidad auditoría, rollback instantáneo, separación duties (dev no toca prod). |
| **Decisión** | **GitOps con ArgoCD/Flux**. Repo `infra` (Helm charts, K8s manifests) + Repo `app` (código). ArgoCD sincroniza estado deseado (Git) → real (Cluster). Promoción via PR/Tag en `infra`. |
| **Consecuencias** | + Auditoría completa, + Rollback = git revert, + Separación duties, + Drift detection. - Curva aprendizaje, - Secrets management (Sealed Secrets/Vault). |
| **Alternativas** | Push-based (Jenkins/GitHub Actions deploy directo) - rechazado: drift, no auditoría estado, rollback manual. |

---

## 4. Recomendaciones y Mejores Prácticas Tecnológicas

### 4.1 Desarrollo
- **Trunk-Based Development**: Ramas cortas (`feature/*` < 2 días), `main` siempre deployable.
- **Conventional Commits**: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:` → Changelog automático + SemVer.
- **Contract Testing (Pact)**: Consumer-driven contracts para APIs entre módulos y sistemas externos.
- **Database Migrations**: Flyway/Liquibase versionadas por esquema (módulo). `migrate` en pipeline CI.
- **Feature Flags**: LaunchDarkly/Unleash/Flagsmith para rollout gradual, kill switches, experimentos.

### 4.2 Testing
- **Pirámide**: 70% Unitarias (rápidas, aisladas), 20% Integración (Testcontainers), 10% E2E (críticas).
- **Mutation Testing**: Pitest (Java) / Mutmut (Python) - objetivo > 60% mutation score.
- **Contract Tests**: Pact broker para versión APIs.
- **Performance Baselines**: k6 scripts en repo, ejecutados en PR > 500 líneas cambiadas.

### 4.3 Seguridad (DevSecOps)
- **SAST**: SonarQube / CodeQL en cada PR.
- **SCA**: Dependabot / Renovate + OWASP Dependency Check (CI).
- **Secrets**: `git-secrets` / `truffleHog` pre-commit + `Sealed Secrets` / Vault en K8s.
- **Container Hardening**: Distroless/Alpine base, non-root, read-only rootfs, capability drop.
- **SBOM**: Syft/Trivy generar SBOM (SPDX/CycloneDX) en build.

### 4.4 Observabilidad
- **Logs**: JSON estructurado, campos obligatorios: `timestamp`, `level`, `service`, `trace_id`, `span_id`, `user_id`, `msg`.
- **Métricas**: RED (Rate, Errors, Duration) + USE (Utilization, Saturation, Errors) por servicio.
- **Tracing**: OpenTelemetry auto-instrumentation (Java agent, Python otel) + propagación W3C TraceContext.
- **Alertas**: PrometheusAlertmanager → PagerDuty/Slack. Reglas: latencia P95, error rate, saturación CPU/Mem/DB, cola outbox.

---

## 5. Herramientas Específicas Aprobadas (Baseline)

| Categoría | Herramienta | Versión | Notas |
|-----------|-------------|---------|-------|
| **Control Versiones** | Git + GitHub/GitLab | — | Repo monorepo o multi-repo (apps + infra) |
| **CI/CD** | GitHub Actions / GitLab CI | — | Self-hosted runners para build seguros |
| **GitOps** | ArgoCD | 2.9+ | Multi-cluster, RBAC, SSO |
| **Contenedores** | Docker / Buildpacks (Paketo) | 24+ | Multi-arch (amd64/arm64) |
| **Orquestación** | Kubernetes (EKS/GKE/AKS) | 1.28+ | Managed, Multi-AZ, Autopilot si disponible |
| **Service Mesh** | Istio / Linkerd | — | Opcional Fase 2+ (mTLS, traffic splitting) |
| **API Gateway** | Kong / Apigee | 3.x | Rate limit, Auth, Transformaciones |
| **Message Broker** | Apache Kafka (Strimzi) / Redpanda | 3.6+ | KRaft mode, Tiered storage |
| **Base Datos** | PostgreSQL (Cloud SQL / RDS / CloudNativePG) | 15+ | HA, Read Replicas, PITR, pgBackRest |
| **Cache** | Redis Cluster (ElastiCache / Redis Enterprise) | 7.2+ | Sentinel/Cluster mode |
| **Observabilidad** | Prometheus + Grafana + Jaeger + Loki/ELK | — | Stack LGTM (Grafana) preferido |
| **Auth/SSO** | Keycloak | 24+ | OIDC, SAML, LDAP, Identity Brokering |
| **Secrets** | HashiCorp Vault / Sealed Secrets / AWS Secrets Manager | — | Rotation automática, dynamic secrets |
| **IaC** | Terraform / OpenTofu | 1.7+ | State remoto (S3/GCS + DynamoDB/CloudSQL), locking |
| **Testing** | k6, Testcontainers, Pact, Playwright, JUnit/pytest | — | En pipeline |
| **Code Quality** | SonarQube / CodeQL | 10+ / 2.14+ | Quality Gates en PR |
| **Documentación API** | OpenAPI 3.0 + Swagger UI / Redoc | — | Generado desde código (SpringDoc / FastAPI) |
| **RF Framework** | Flutter 3.19+ (Dart 3.3+) | — | AOT, offline-first (Drift/sqlite3) |

---

## 6. Componentes Existentes Reutilizables (Catálogo Interno)

| Componente | Descripción | Estado | Repo / Paquete | Versionado |
|------------|-------------|--------|----------------|------------|
| **Auth Library (Java)** | Spring Security + Keycloak adapter, JWT utils, RBAC annotations | 🟢 Maduro | `github.com/entidad/auth-lib-java` | SemVer (Maven Central interno) |
| **Auth Library (Python)** | FastAPI + Keycloak, OAuth2, dependencies | 🟢 Maduro | `github.com/entidad/auth-lib-py` | SemVer (PyPI interno) |
| **Event Library** | Outbox publisher, Saga orchestrator base, Event serialization (Avro/Protobuf) | 🟡 Beta | `github.com/entidad/event-lib` | SemVer |
| **Observability Starter** | Logback/Structlog config, Micrometer/Prometheus client, OpenTelemetry config | 🟢 Maduro | `github.com/entidad/obs-starter` | SemVer |
| **RF Base App (Flutter)** | Shell app: Auth, Sync engine, Navigation, Theme, Crashlytics | 🟡 En desarrollo | `github.com/entidad/rf-base-app` | SemVer |
| **Design System (React)** | Componentes gov.co accesibles, Tailwind config, Storybook | 🟢 Maduro | `github.com/entidad/design-system` | SemVer |
| **Terraform Modules** | VPC, EKS/GKE, RDS/CloudSQL, Kafka, Redis, Monitoring, IAM | 🟢 Maduro | `github.com/entidad/terraform-modules` | SemVer (Git tags) |
| **Helm Charts Base** | Common chart (deployment, svc, ingress, hpa, pdbs, monitoring) | 🟢 Maduro | `github.com/entidad/helm-charts` | SemVer |

---

## 7. Restricciones Tecnológicas (No Negociables)

| Restricción | Detalle | Justificación (MGGTI) |
|-------------|---------|----------------------|
| **Cloud Soberano / Data Residency** | Datos en Colombia (Región Bogotá/ Medellín) | Ley 1581/2012, Decreto 767/2022, Política Gobierno Digital |
| **Software Libre Preferente** | Evaluar OSS antes que propietario | Resolución 3564/2015, Lineamiento Apertura |
| **Accesibilidad Web Obligatoria** | WCAG 2.1 AA para interfaces ciudadanas/usuarios internos web | Resolución 3564/2015, MGGTI.LI.SI.13 |
| **Interoperabilidad Marco ENTORNO** | APIs REST/JSON, OpenAPI 3.0, Catálogo de servicios | Lineamiento Interoperabilidad MinTIC |
| **Seguridad Modelo MinTIC** | Clasificar información, controles por nivel, DPIA | Modelo Seguridad y Privacidad MinTIC |
| **Continuidad Negocio** | RTO≤15min, RPO≤1min para sistemas críticos | MGGTI.LI.SI.04, ISO 22301 |
| **Catálogo SI Actualizado** | Ficha por sistema, versión, responsable, integraciones | MGGTI.LI.SI.02 |
| **Ambientes Separados** | DEV, QA, PROD aislados (red, datos, acceso) | MGGTI.LI.SI.04 |
| **CI/CD Obligatorio** | Integración, entrega, despliegue continuo | MGGTI.LI.SI.06 |
| **Plan Pruebas** | Funcionales + No funcionales, gates automáticos | MGGTI.LI.SI.07 |
| **Documentación Viva** | Manuales usuario, técnico, operación, instalación | MGGTI.LI.SI.08 |
| **Plan Mantenimiento Anual** | Correctivo, evolutivo, adaptativo, preventivo + ANS | MGGTI.LI.SI.09, MGGTI.LI.SI.10 |

---

## 8. Governance y Ciclo de Vida de la Arquitectura de Referencia

| Actividad | Frecuencia | Responsable | Artefacto Salida |
|-----------|------------|-------------|------------------|
| **Revisión Principios/Patrones** | Semestral | Arquitecto Jefe + Comité Arquitectura | ADR actualizados, versión nueva |
| **Actualización Stack/Tools** | Trimestral / CVE Crítico | Tech Leads + SecOps | Baseline actualizado, plan migración |
| **Aprobación Excepciones** | Bajo demanda (RFC) | Comité Arquitectura (Arquitecto Jefe, CISO, CTO, PMO) | Registro decisión (ADR) con justificación |
| **Auditoría Cumplimiento** | Anual | Auditoría Interna + Arquitecto | Informe gaps + Plan acción |
| **Onboarding Equipos** | Por proyecto nuevo | Arquitecto Solución asignado | Checklist cumplimiento baseline |

---

## 9. Referencias Normativas

1. **Decreto 767 de 2022** - Política de Gobierno Digital (Art 2.2.9.1.2.2)
2. **MGGTI** - Modelo de Gestión y Gobierno de TI (MinTIC 2023)
3. **Marco de Interoperabilidad (ENTORNO)** - MinTIC
4. **Modelo de Seguridad y Privacidad de la Información** - MinTIC
5. **Resolución 3564 de 2015** - Estándares publicación información, software libre, accesibilidad
6. **Ley 1581 de 2012** - Habeas Data / Protección Datos Personales
7. **Ley 1712 de 2014** - Transparencia y Acceso Información Pública
8. **ISO/IEC 42010:2022** - Arquitectura de sistemas - Descripción arquitectura
9. **TOGAF 9.2 / 10** - The Open Group Architecture Framework
10. **C4 Model** - Simon Brown (Documentación arquitectura)

---

**Versión:** 1.0 | **Estado:** **VIGENTE** | **Próxima revisión:** 2027-06-11

*Aprobado por Comité de Arquitectura | Documento vivo - Registrar cambios en ADR*