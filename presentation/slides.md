<!--
============================================================
PRESENTACIÓN SISINFO - WMS E-commerce Fulfillment
15 minutos | 3 personas (2 Industrial + 1 Sistemas)
Compatible: Marp, Reveal.js, GitHub Markdown, VS Code Markdown Preview
============================================================
-->

---
# WMS E-commerce Fulfillment
## Rediseño de Procesos Order-to-Ship y Devoluciones con Teoría de Restricciones

**Proyecto SISINFO 2026** | Universidad Nacional de Colombia

**Equipo:**
- Manuel Federico Castro Suárez (Ing. Sistemas) - mcastrosu@unal.edu.co
- Camila Andrea Palmar Solano (Ing. Industrial) - cpalmar@unal.edu.co
- Santiago Villarreal Castro (Ing. Industrial) - svillarrealc@unal.edu.co

**Profesora:** Helga Duarte (hduarte@unal.edu.co)

---

## Agenda (15 min)

| Tiempo | Sección | Responsable |
|--------|---------|-------------|
| 0:00 - 1:00 | **Contexto y Problema** | Industrial 1 |
| 1:00 - 3:30 | **Diagnóstico AS-IS + TOC** | Industrial 2 |
| 3:30 - 6:30 | **Rediseño TO-BE + Resultados** | Industrial 1 |
| 6:30 - 9:00 | **Arquitectura SOA + ROI** | Sistemas |
| 9:00 - 13:00 | **DEMO EN VIVO** | Sistemas |
| 13:00 - 15:00 | **Cierre + Preguntas** | Equipo |

---

## 1. Contexto: WMS para E-commerce Fulfillment

### El Problema Real
> **Centros de fulfillment e-commerce** ≠ Centros de distribución tradicionales

| Característica | CD Tradicional | **E-commerce Fulfillment** |
|----------------|----------------|----------------------------|
| **Pedidos/día** | Cientos | **Miles (picos 2,400+)** |
| **Líneas/pedido** | 10-50 | **1-6 (promedio 2.1)** |
| **SLA entrega** | 24-72h | **Mismo día / 4-12h** |
| **Devoluciones** | < 2% | **15-30% (logística inversa crítica)** |
| **Canales** | 1-2 | **Marketplaces + Tienda + Omnicanal** |

### Dolor Actual (AS-IS)
- ❌ **Picking orden x orden** → 95.2% utilización (cuello botella)
- ❌ **Liberación manual 3 lotes/día** → 90 min espera promedio
- ❌ **Etiquetado/packing manual** → 1.2% error empaque, 4.5 días reingreso devoluciones
- ❌ **Trazabilidad limitada** → 4.7% eficiencia flujo, WIP 577 pedidos
- ❌ **Sin medición real** → Decisiones basadas en supuestos

---

## 2. Diagnóstico: Teoría de Restricciones (TOC)

### Matriz DOFA Resumida
| **Fortalezas** | **Debilidades** |
|----------------|-----------------|
| Personal capacitado, procesos documentados, apoyo gerencial, diseño modular | Operación manual intensiva, picking por orden, liberación por lotes, baja trazabilidad |

| **Oportunidades** | **Amenazas** |
|-------------------|--------------|
| Crecimiento e-commerce, APIs abiertas, RF/RFID accesibles, demanda multiempresa | WMS consolidados, picos campaña, resistencia al cambio, dependencia APIs terceros |

### Brechas Cuantificadas (Escenario Simulado)
| Brecha | Evidencia | Se cierra con |
|--------|-----------|---------------|
| **Productividad** | Picking: 5.0 min/ped, util 95.2% | P4 (Motor olas/picking) |
| **Tiempo ciclo** | Solo 4.7% valor, 90 min espera liberación | P2, P4 |
| **Calidad** | Pedido perfecto 94.1% | P3, P6 (RF, Packing integrado) |
| **Trazabilidad** | Exactitud inventario 96.2% | P1, P3 (Core, RF) |
| **Postventa** | 4.5 días reingreso devoluciones | P7 (Módulo devoluciones) |

---

## 3. TOC: Los 5 Pasos de Enfoque (La Restricción Salta)

```
Paso 1 - IDENTIFICAR
└─ Restricción: Picking orden x orden
   Capacidad: 1,260 ped/día | Util: 95.2%

Paso 2 - EXPLOTAR (sin inversión)
├─ Picking por carro 4 pedidos
├─ Reabastecer ANTES que falte
├─ Eliminar tareas ajenas al picking
└─ Resultado: Capacidad 1,432 (+11.1%)
   **Nueva restricción: Etiquetado manual (1,400)**

Paso 3 - SUBORDINAR
└─ Drum-Buffer-Rope: Liberar SOLO lo que restricción procesa
   Reduce WIP y esperas, no cambia capacidad

Paso 4 - ELEVAR (Inversión WMS)
├─ Olas dinámicas cada 30 min
├─ Picking por lotes + Slotting ABC + RF (3.6 min)
├─ Packing integrado: verifica + pesa + etiqueta API (3.2 min)
└─ Resultado: Capacidad 1,444 (+14.6% sobre AS-IS)
   **Nueva restricción: Packing integrado (83.1% util - CONTROLADA)**

Paso 5 - REPETIR
└─ Gatillo automático: Añadir estación packing si util > 90% sostenida
   (≈ 1,299 ped/día) → Restricción controlada, no crisis
```

### Lección Clave
> **Mejorar solo el picking NO basta** — la restricción salta: Picking → Etiquetado → Packing
> **Rediseño debe ser INTEGRAL** (proceso completo Order-to-Ship)

---

## 4. Rediseño TO-BE: 4 Palancas de Mejora

| Palanca | AS-IS | TO-BE | Impacto |
|---------|-------|-------|---------|
| **1. Olas Dinámicas** | 3 lotes manuales/día (90 min espera) | Liberación cada 30 min por SLA (15 min espera) | **Tiempo -75 min/pedido** |
| **2. Picking por Lotes + Slotting ABC** | Orden x orden (5.0 min) | Lotes 4-8 pedidos, RF, ruta óptima A→B→C (3.6 min) | **Productividad +39%** |
| **3. Packing Integrado** | Verifica → Pesa → Etiqueta manual (etapa separada) | **Una estación**: escanea + balanza + API transportadora (3.2 min) | **Elimina etapa, error 1.0% → 0.2%** |
| **4. Devoluciones con Triaje** | Sin clasificación, inspección saturada (4.5 días) | QR RMA → Triaje rápido/detallado → Reingreso 1.0 día | **Reingreso -78%, Merma -77%** |

---

## 5. Resultados: Cuadrilátero del Diablo

| Dimensión | Métrica | **AS-IS** | **TO-BE** | **Δ** |
|-----------|---------|-----------|-----------|-------|
| **Tiempo** | Ciclo en CD | 3.85 h | **1.31 h** | **−66%** |
| | WIP promedio | 577 | **196** | **−66%** |
| | Hora corte mismo día | 13:00 | **15:30** | **+2.5 h** |
| **Costo** | Personal normal | 38 | **29** | **−24%** |
| | Personal pico | 73 | **50** | **−32%** |
| | Pedidos/persona-día | 31.6 | **41.4** | **+31%** |
| **Calidad** | Pedido perfecto | 94.1% | **98.5%** | **+4.4 pp** |
| | Quiebres picking | 6.5% | **≤1.5%** | **−77%** |
| **Flexibilidad** | Capacidad diaria | 1,260 | **1,444** | **+14.6%** |
| | Personal extra pico ×2 | +92% | **+72%** | **Mejor** |

### Trade-offs Gestionados
- ✅ Inversión RF/impresoras/integraciones ($120k) → **Payback 18 meses**
- ✅ Dependencia APIs transportadoras → **Modo contingencia (etiqueta local + sync posterior)**
- ✅ Más verificación por escaneo (+segundos) → **Menos reprocesos (-90% errores)**
- ✅ Capacitación y gestión cambio → **Campeones operativos + tableros visibles**

---

## 6. Arquitectura SOA + Patrones Críticos

```
┌─────────────┐    ┌──────────────────┐    ┌─────────────────┐
│  Canales    │───▶│  API Gateway     │───▶│   WMS Core      │
│ (ML, Shopify│    │  (Kong/Apigee)   │    │  (Microservicios│
│  Amazon,    │    │  Rate limit,     │    │   Pedidos,      │
│  ERP)       │    │  Auth OAuth2)    │    │   Inventario,   │
└─────────────┘    └──────────────────┘    │   Olas, Picking,│
                                            │   Packing,      │
                                            │   Despacho,     │
                                            │   Devoluciones) │
                                            └────────┬────────┘
                                                     │
                        ┌────────────────────────────┼────────────────────────────┐
                        ▼                            ▼                            ▼
                 ┌─────────────┐              ┌─────────────┐              ┌─────────────┐
                 │Transportado-│              │    ERP      │              │  Analytics  │
                 │ras (APIs)   │              │ (Contab,    │              │ (Process    │
                 │Guías, Track)│              │  Finanzas)  │              │  Mining,    │
                 └─────────────┘              └─────────────┘              │   KPIs)     │
                                                                          └─────────────┘
```

### Patrones Implementados

| Patrón | Problema | Solución en WMS |
|--------|----------|-----------------|
| **Saga / Outbox** | Transacciones distribuidas WMS↔ERP↔Transportadora sin 2PC | Orquestador + Tabla `outbox_eventos` → Consistencia eventual, compensación automática |
| **CQRS + Event Sourcing** | Lecturas analíticas no impactan transaccional | `eventos_proceso` (fuente verdad) → Vistas materializadas (`v_pedidos_ciclo`) para BI |
| **RBAC + OAuth2/OIDC** | Control acceso por rol, datos sensibles | Keycloak + RLS PostgreSQL: PICKER ve solo sus tareas, COORDINADOR ve su zona |
| **DRP Multi-AZ Activo-Activo** | Disponibilidad > 99.9% | RTO ≤ 15 min, RPO ≤ 1 min, réplica síncrona, failover automático |
| **RF Offline-First** | Conectividad inestable en bodega | App Flutter + SQLite local → Cola sync automática al recuperar WiFi |

---

## 7. Viabilidad Financiera (ROI)

| Concepto | Valor |
|----------|-------|
| **Inversión Inicial** | $120,000 USD (software, RF, impresoras, integraciones, servicios) |
| **Ahorro Operativo Anual** | $68,000 USD (personal 38→29 normal, 73→50 pico + menos errores) |
| **Horizonte** | 3 años |
| **Tasa Descuento (WACC)** | 10% |
| **VPN (Valor Presente Neto)** | **$48,900 USD** ✅ |
| **TIR (Tasa Interna Retorno)** | **32%** ✅ |
| **Payback** | **18 meses** ✅ |

**Sensibilidad:** Si ahorro -20% → VPN $31k, TIR 24%, Payback 22 meses (sigue viable)

---

## 8. DEMO EN VIVO (4 min)

### 🎯 Dashboard Ejecutivo (Streamlit / React)
- **KPIs**: Cuadrilátero AS-IS vs TO-BE interactivo
- **TOC**: 5 pasos con evolución restricción (gráfico capacidad)
- **ROI**: Calculadora financiera con sensibilidad
- **Simulador**: Slider pedidos/día → Utilización tiempo real AS-IS vs TO-BE

### 🎯 Frontend React (Módulos por Rol)
- **Coordinador Olás**: Pedidos → Filtros SLA → Asignación masiva a olas
- **Picker (RF Web)**: Tareas optimizadas por ruta ABC → Escaneo + excepciones
- **Packer**: Estación integrada → Verifica + Pesa + Etiqueta API
- **Analista**: Process Mining → Variantes, conformidad 87%, desviaciones top 5
- **Import/Export**: 12 tablas, 4 formatos (CSV/XLSX/JSON/SQL), validación reglas calidad

---

## 9. Hoja de Ruta: 4 Fases / 24 Meses

| Fase | Periodo | Enfoque | Proyectos Clave | Entregable |
|------|---------|---------|-----------------|------------|
| **Fase 1** | 0-6 meses | **Fundación y Medición** | P1 Núcleo WMS, P2 Integración, P3 Movilidad RF | Línea base real (Fase 0), WMS operando AS-IS medido |
| **Fase 2** | 6-12 meses | **Optimización Flujo** | P4 Motor olas/picking, P5 Reabastecimiento, P6 Packing integrado | TO-BE en piloto, capacidad +14.6%, ciclo -66% |
| **Fase 3** | 12-18 meses | **Postventa y Analítica** | P7 Devoluciones, P8 Dashboard KPI/Process Mining | Reingreso ≤1.5 días, tableros tiempo real |
| **Fase 4** | 18-24 meses | **Escalamiento** | P9 Piloto multiempresa (3 cías) | Producto parametrizable multiempresa |

---

## 10. Alineación MGGTI (MinTIC - Guía Gestión SI)

| Lineamiento | Código | Cumplimiento |
|-------------|--------|--------------|
| Catálogo SI | LI.SI.02 | ✅ Ficha WMS-EC completa |
| Arquitectura Referencia | LI.SI.14 | ✅ Principios, Patrones, ADRs, Stack |
| Ambientes Independientes | LI.SI.04 | ✅ DEV/QA/STAGING/PROD + GitOps |
| CI/CD | LI.SI.06 | ✅ GitHub Actions + ArgoCD |
| Plan Pruebas | LI.SI.07 | ✅ Unit/Int/E2E/Perf/Seg/Acc/Chaos |
| Req. No Funcionales | LI.SI.12 | ✅ Tablas 5-6 MinTIC + RNF documentados |
| Accesibilidad | LI.SI.13 | 🟡 Target WCAG 2.1 AA (Headless UI) |
| Seguridad/RBAC | LI.SI.12/13 | ✅ OAuth2/OIDC + RLS + AES-256/TLS1.3 |
| DRP/Continuidad | LI.SI.04 | ✅ RTO 15min, RPO 1min, Multi-AZ |

---

## 11. Próximos Pasos Inmediatos

1. **Fase 0 - Medición (4 semanas)**: Instrumentar `eventos_proceso` en piloto → Reemplazar supuestos por datos reales
2. **Explotar (Quick Wins)**: Picking por carro + reabastecimiento anticipado → **+11% capacidad SIN inversión**
3. **Piloto TO-BE**: 1 compañía, 3 meses → Validar modelo simulado vs real
4. **Escalar**: 3 pilotos multiempresa a 24 meses

---

## 12. Cierre

### Lo que Entregamos Hoy
✅ **Diagnóstico cuantitativo** con TOC (no opiniones, datos)
✅ **Rediseño integral** 4 palancas probadas en simulación
✅ **Arquitectura SOA lista** para implementar (Saga, CQRS, RBAC, DRP)
✅ **ROI positivo** VPN $48.9k, TIR 32%, Payback 18 meses
✅ **Demo funcional** (Dashboard + Frontend React + Simulador)
✅ **Alineación MGGTI** completa para entidad pública

### Preguntas Frecuentes Preparadas
| Pregunta | Respuesta Clave |
|----------|-----------------|
| *"Datos simulados, ¿cómo validan?"* | **Fase 0: 4 semanas medición real con `eventos_proceso` antes de invertir** |
| *"¿Falla API transportadora?"* | **Saga/Outbox + modo contingencia (etiqueta local + sync posterior)** |
| *"¿Por qué no WMS comercial?"* | **Parametrizable multiempresa, costo 1/10, control total, APIs abiertas** |
| *"¿Picos > 2,400 pedidos?"* | **Pool flexible 50 pers (vs 73 AS-IS), DBR, gatillo +1 estación al 90% util** |
| *"¿Seguridad datos cliente?"* | **RBAC, AES-256 reposo, TLS 1.3 tránsito, RF solo ve lo indispensable** |

---

## ¡Gracias!

**Repositorio:** `github.com/equipo-sisinfo/wms-ecommerce-demo`
**Contacto:** mcastrosu@unal.edu.co | cpalmar@unal.edu.co | svillarrealc@unal.edu.co

> *"La restricción no es el problema, es la palanca de mejora"*
> — **Teoría de Restricciones aplicada al WMS E-commerce**

---

<!--
============================================================
NOTAS PARA PRESENTADORES
============================================================

TIEMPOS ESTRICTOS:
- Usar cronómetro visible
- Señal a los 13:00 para empezar cierre
- Si hay preguntas técnicas complejas → "Lo discutimos en el break"

DEMO:
- Tener Firefox/Chrome listo con 2 pestañas: Streamlit (8501) + React (3000)
- Credenciales demo en pantalla: coord.operaciones@empresa.com / demo123
- Si falla demo → Capturas de pantalla en slides backup

LENGUAJE CORPORAL:
- Ingenieros Industriales: Enfoque proceso, TOC, KPIs, Cuadrilátero
- Ingeniero Sistemas: Enfoque arquitectura, patrones, ROI, demo técnico
- Los 3: Referenciar documento proyecto + MGGTI constantemente

============================================================
-->