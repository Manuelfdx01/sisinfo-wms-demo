-- ============================================================================
-- WMS E-commerce Fulfillment - Esquema Físico (PostgreSQL / SQLite compatible)
-- Proyecto SISINFO 2026 - Sección 9: Modelo de datos (Conceptual → Lógico → Físico)
-- Incluye: Tablas transaccionales, gobernanza, eventos para Process Mining, RBAC
-- ============================================================================

-- ─────────────────────────────────────────────────────────────────────────────
-- EXTENSIONES (PostgreSQL)
-- ─────────────────────────────────────────────────────────────────────────────
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────────────────────────────────────────
-- CATÁLOGOS / MAESTROS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE canales (
    id_canal        VARCHAR(50) PRIMARY KEY,
    nombre          VARCHAR(100) NOT NULL,
    tipo            VARCHAR(30) NOT NULL CHECK (tipo IN ('MARKETPLACE', 'TIENDA_PROPIA', 'OMS', 'ERP')),
    api_endpoint    VARCHAR(255),
    api_key_encrypted TEXT,           -- Encriptado AES-256
    activo          BOOLEAN DEFAULT TRUE,
    config_json     JSONB DEFAULT '{}', -- Parámetros específicos por canal
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE transportadoras (
    id_transportadora   VARCHAR(50) PRIMARY KEY,
    nombre              VARCHAR(100) NOT NULL,
    api_endpoint        VARCHAR(255),
    api_key_encrypted   TEXT,
    servicios_json      JSONB DEFAULT '[]', -- [{codigo: "EXPRESS_24H", nombre: "Entrega 24h", sla_horas: 24}]
    genera_etiqueta     BOOLEAN DEFAULT TRUE,
    genera_tracking     BOOLEAN DEFAULT TRUE,
    activo              BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE skus (
    sku                 VARCHAR(50) PRIMARY KEY,
    ean                 VARCHAR(20) UNIQUE,
    nombre              VARCHAR(200) NOT NULL,
    descripcion         TEXT,
    clase_abc           CHAR(1) NOT NULL CHECK (clase_abc IN ('A','B','C')),
    peso_kg             DECIMAL(8,3) NOT NULL,
    largo_cm            DECIMAL(6,2),
    ancho_cm            DECIMAL(6,2),
    alto_cm             DECIMAL(6,2),
    valor_unitario      DECIMAL(12,2),
    requiere_lote       BOOLEAN DEFAULT FALSE,
    requiere_vencimiento BOOLEAN DEFAULT FALSE,
    activo              BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ubicaciones (
    id_ubicacion        VARCHAR(30) PRIMARY KEY,
    zona                VARCHAR(20) NOT NULL CHECK (zona IN ('PICKING_A','PICKING_B','PICKING_C','REABAST','DEVOLUCIONES','RECEPCION','DESPACHO')),
    tipo                VARCHAR(20) NOT NULL CHECK (tipo IN ('PISO','ESTANTERIA','DINAMICA','CARROUSEL')),
    capacidad_max       INT NOT NULL DEFAULT 100,
    ocupacion_actual    INT NOT NULL DEFAULT 0,
    clase_abc           CHAR(1) CHECK (clase_abc IN ('A','B','C')), -- Slotting sugerido
    coordenadas_json    JSONB, -- {x: 10, y: 5, z: 1} para optimización rutas
    activa              BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- TRANSACCIONAL - PEDIDOS Y CUMPLIMIENTO
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE pedidos (
    id_pedido           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_canal            VARCHAR(50) NOT NULL REFERENCES canales(id_canal),
    id_cliente          UUID NOT NULL,
    canal_pedido_id     VARCHAR(100), -- ID original en el canal
    fecha_creacion      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_promesa       TIMESTAMPTZ NOT NULL, -- SLA compromiso
    sla_horas           INT NOT NULL,
    estado              VARCHAR(30) NOT NULL DEFAULT 'NUEVO'
        CHECK (estado IN ('NUEVO','VALIDADO','EN_OLA','PICKING','PACKING','LISTO_DESPACHO','DESPACHADO','ENTREGADO','DEVUELTO','CANCELADO','EXCEPCION')),
    prioridad           INT NOT NULL DEFAULT 5, -- 1=urgente, 10=bajo
    total_lineas        INT NOT NULL DEFAULT 0,
    total_unidades      INT NOT NULL DEFAULT 0,
    valor_total         DECIMAL(12,2) NOT NULL DEFAULT 0,
    metadata_json       JSONB DEFAULT '{}', -- Datos flexibles del canal
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pedidos_canal_fecha ON pedidos(id_canal, fecha_creacion);
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_pedidos_promesa ON pedidos(fecha_promesa);

CREATE TABLE lineas_pedido (
    id_linea            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pedido           UUID NOT NULL REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    sku                 VARCHAR(50) NOT NULL REFERENCES skus(sku),
    cantidad            INT NOT NULL CHECK (cantidad > 0),
    cantidad_pickeda    INT NOT NULL DEFAULT 0,
    cantidad_empaquetada INT NOT NULL DEFAULT 0,
    ubicacion_sugerida  VARCHAR(30) REFERENCES ubicaciones(id_ubicacion),
    precio_unitario     DECIMAL(12,2) NOT NULL,
    subtotal            DECIMAL(12,2) GENERATED ALWAYS AS (cantidad * precio_unitario) STORED,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_lineas_pedido ON lineas_pedido(id_pedido);
CREATE INDEX idx_lineas_sku ON lineas_pedido(sku);

-- ─────────────────────────────────────────────────────────────────────────────
-- OLAS (Liberación dinámica)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE olas (
    id_ola              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fecha_liberacion    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tipo_sla            VARCHAR(20) NOT NULL CHECK (tipo_sla IN ('MISMO_DIA','ESTANDAR','PROGRAMADA')),
    estado              VARCHAR(20) NOT NULL DEFAULT 'ABIERTA'
        CHECK (estado IN ('ABIERTA','CERRADA','EN_PROCESO','COMPLETADA','CANCELADA')),
    total_pedidos       INT NOT NULL DEFAULT 0,
    total_lineas        INT NOT NULL DEFAULT 0,
    total_unidades      INT NOT NULL DEFAULT 0,
    cutoff_hora         TIME, -- Hora límite liberación
    metadata_json       JSONB DEFAULT '{}',
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE olas_pedidos (
    id_ola              UUID NOT NULL REFERENCES olas(id_ola) ON DELETE CASCADE,
    id_pedido           UUID NOT NULL REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    secuencia           INT NOT NULL DEFAULT 0, -- Orden de picking dentro de la ola
    PRIMARY KEY (id_ola, id_pedido)
);

CREATE INDEX idx_olas_pedidos_pedido ON olas_pedidos(id_pedido);

-- ─────────────────────────────────────────────────────────────────────────────
-- INVENTARIO Y ALMACENAMIENTO
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE inventario (
    sku                 VARCHAR(50) NOT NULL REFERENCES skus(sku),
    id_ubicacion        VARCHAR(30) NOT NULL REFERENCES ubicaciones(id_ubicacion),
    lote                VARCHAR(50) NOT NULL DEFAULT 'SIN_LOTE',
    fecha_vencimiento   DATE,
    cantidad_disponible INT NOT NULL DEFAULT 0,
    cantidad_reservada  INT NOT NULL DEFAULT 0,
    cantidad_bloqueada  INT NOT NULL DEFAULT 0, -- Calidad, devoluciones, etc.
    ultima_actualizacion TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (sku, id_ubicacion, lote)
);

CREATE INDEX idx_inventario_ubicacion ON inventario(id_ubicacion);
CREATE INDEX idx_inventario_sku ON inventario(sku);
CREATE INDEX idx_inventario_vencimiento ON inventario(fecha_vencimiento) WHERE fecha_vencimiento IS NOT NULL;

-- ────────--------------------- PICKING ---------------------
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE picking_tareas (
    id_tarea            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ola              UUID NOT NULL REFERENCES olas(id_ola),
    id_pedido           UUID NOT NULL REFERENCES pedidos(id_pedido),
    id_linea_pedido     UUID REFERENCES lineas_pedido(id_linea),
    sku                 VARCHAR(50) NOT NULL REFERENCES skus(sku),
    id_ubicacion_origen VARCHAR(30) NOT NULL REFERENCES ubicaciones(id_ubicacion),
    id_ubicacion_destino VARCHAR(30) NOT NULL REFERENCES ubicaciones(id_ubicacion), -- TOTE / carro
    cantidad_solicitada INT NOT NULL CHECK (cantidad_solicitada > 0),
    cantidad_pickeda    INT NOT NULL DEFAULT 0,
    estado              VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','ASIGNADA','EN_PROGRESO','COMPLETADA','EXCEPCION','CANCELADA')),
    id_picker           UUID REFERENCES usuarios(id_usuario),
    tiempo_estimado_seg INT, -- Basado en slotting + distancia
    tiempo_inicio       TIMESTAMPTZ,
    tiempo_fin          TIMESTAMPTZ,
    duracion_real_seg   INT,
    excepciones_json    JSONB DEFAULT '[]', -- [{tipo: "FALTANTE", desc: "...", accion: "REPORTADO"}]
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_picking_ola ON picking_tareas(id_ola);
CREATE INDEX idx_picking_picker ON picking_tareas(id_picker);
CREATE INDEX idx_picking_estado ON picking_tareas(estado);
CREATE INDEX idx_picking_ubicacion ON picking_tareas(id_ubicacion_origen);

-- ─────────────────────────────────────────────────────────────────────────────
-- PACKING INTEGRADO (Verificación + Peso + Etiqueta API)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE packing_estaciones (
    id_estacion         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo              VARCHAR(20) UNIQUE NOT NULL,
    id_transportadora   VARCHAR(50) REFERENCES transportadoras(id_transportadora),
    tiene_bascula       BOOLEAN DEFAULT TRUE,
    tiene_impresora     BOOLEAN DEFAULT TRUE,
    estado              VARCHAR(20) NOT NULL DEFAULT 'LIBRE'
        CHECK (estado IN ('LIBRE','OCUPADA','MANTENIMIENTO','FUERA_SERVICIO')),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE packing_tareas (
    id_tarea            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pedido           UUID NOT NULL REFERENCES pedidos(id_pedido),
    id_estacion         UUID REFERENCES packing_estaciones(id_estacion),
    id_packer           UUID REFERENCES usuarios(id_usuario),
    peso_real_kg        DECIMAL(8,3),
    dimensoes_cm        VARCHAR(30), -- "LxAxA" ej: "30x20x15"
    etiqueta_generada   BOOLEAN DEFAULT FALSE,
    guia_transportadora VARCHAR(100),
    url_etiqueta        VARCHAR(255),
    url_tracking        VARCHAR(255),
    estado              VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','VERIFICANDO','PESANDO','ETIQUETANDO','LISTO_DESPACHO','EXCEPCION')),
    tiempo_inicio       TIMESTAMPTZ,
    tiempo_fin          TIMESTAMPTZ,
    duracion_real_seg   INT,
    verificacion_json   JSONB DEFAULT '{}', -- {lineas_verificadas: [...], peso_ok: true, dims_ok: true}
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_packing_pedido ON packing_tareas(id_pedido);
CREATE INDEX idx_packing_estacion ON packing_tareas(id_estacion);
CREATE INDEX idx_packing_estado ON packing_tareas(estado);

-- ─────────────────────────────────────────────────────────────────────────────
-- DESPACHO Y MANIFIESTOS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE manifiestos (
    id_manifiesto       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_transportadora   VARCHAR(50) NOT NULL REFERENCES transportadoras(id_transportadora),
    fecha_desppacho     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    numero_manifiesto   VARCHAR(50) UNIQUE,
    estado              VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','CONFIRMADO','RECOGIDO','EN_TRANSITO','ENTREGADO','INCIDENCIA')),
    total_pedidos       INT NOT NULL DEFAULT 0,
    total_bultos        INT NOT NULL DEFAULT 0,
    peso_total_kg       DECIMAL(10,2),
    conductor_json      JSONB, -- {nombre: "", cedula: "", placa: "", telefono: ""}
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE manifiesto_pedidos (
    id_manifiesto       UUID NOT NULL REFERENCES manifiestos(id_manifiesto) ON DELETE CASCADE,
    id_pedido           UUID NOT NULL REFERENCES pedidos(id_pedido),
    id_packing_tarea    UUID REFERENCES packing_tareas(id_tarea),
    bultos              INT NOT NULL DEFAULT 1,
    peso_kg             DECIMAL(8,3),
    PRIMARY KEY (id_manifiesto, id_pedido)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- DEVOLUCIONES (Logística Inversa - RMA)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE devoluciones (
    id_rma              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pedido_original  UUID NOT NULL REFERENCES pedidos(id_pedido),
    id_cliente          UUID NOT NULL,
    canal_origen        VARCHAR(50) REFERENCES canales(id_canal),
    motivo              VARCHAR(100) NOT NULL,
    motivo_detalle      TEXT,
    estado_triage       VARCHAR(30) NOT NULL DEFAULT 'RECIBIDO'
        CHECK (estado_triage IN ('RECIBIDO','INSPECCION_RAPIDA','INSPECCION_DETALLADA','REACONDICIONAR','DESCARTAR','DONAR','REINGRESADO','CERRADO')),
    estado_final        VARCHAR(30), -- STOCK_VENDIBLE, REPROCESO, MERMA, DONACION, PROVEEDOR
    sku                 VARCHAR(50) NOT NULL REFERENCES skus(sku),
    cantidad            INT NOT NULL CHECK (cantidad > 0),
    cantidad_reingresada INT NOT NULL DEFAULT 0,
    fecha_recepcion     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_inspeccion    TIMESTAMPTZ,
    fecha_reingreso     TIMESTAMPTZ,
    inspector_id        UUID REFERENCES usuarios(id_usuario),
    notas_json          JSONB DEFAULT '{}',
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_devoluciones_pedido ON devoluciones(id_pedido_original);
CREATE INDEX idx_devoluciones_estado ON devoluciones(estado_triage);
CREATE INDEX idx_devoluciones_fecha ON devoluciones(fecha_recepcion);

-- ─────────────────────────────────────────────────────────────────────────────
-- CONTROL DE INVENTARIO (Conteo cíclico)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE conteos_ciclicos (
    id_conteo           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ubicacion        VARCHAR(30) NOT NULL REFERENCES ubicaciones(id_ubicacion),
    sku                 VARCHAR(50) NOT NULL REFERENCES skus(sku),
    lote                VARCHAR(50) NOT NULL DEFAULT 'SIN_LOTE',
    cantidad_sistema    INT NOT NULL,
    cantidad_fisica     INT,
    diferencia          INT GENERATED ALWAYS AS (cantidad_fisica - cantidad_sistema) STORED,
    estado              VARCHAR(20) NOT NULL DEFAULT 'PROGRAMADO'
        CHECK (estado IN ('PROGRAMADO','EN_PROGRESO','COMPLETADO','CON_DIFERENCIA','AJUSTADO')),
    contador_id         UUID REFERENCES usuarios(id_usuario),
    fecha_programada    TIMESTAMPTZ NOT NULL,
    fecha_ejecucion     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- EVENTOS DE PROCESO - PROCESS MINING / FASE 0 (Sección 9.5)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE eventos_proceso (
    id_evento           BIGSERIAL PRIMARY KEY,
    timestamp           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    id_proceso          UUID NOT NULL, -- id_pedido, id_ola, id_tarea, id_rma, etc.
    tipo_proceso        VARCHAR(30) NOT NULL -- PEDIDO, OLA, PICKING_TAREA, PACKING_TAREA, DEVOLUCION, MANIFIESTO
        CHECK (tipo_proceso IN ('PEDIDO','OLA','PICKING_TAREA','PACKING_TAREA','DEVOLUCION','MANIFIESTO','INVENTARIO')),
    tipo_evento         VARCHAR(50) NOT NULL, -- Ver lista abajo
    recurso             VARCHAR(50), -- picker_id, packer_id, estacion_id, sistema
    duracion_seg        INT,
    metadata_json       JSONB DEFAULT '{}', -- Datos contextuales flexibles
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Tipos de evento estándar (para análisis automático):
-- PEDIDO: CREADO, VALIDADO, ASIGNADO_OLA, LIBERADO, CANCELADO
-- OLA: CREADA, CERRADA, LIBERADA, COMPLETADA
-- PICKING_TAREA: ASIGNADA, INICIO, FIN, EXCEPCION_FALTANTE, EXCEPCION_DANO, CANCELADA
-- PACKING_TAREA: ASIGNADA, VERIFICACION_INICIO, VERIFICACION_FIN, PESAJE, ETIQUETADO, LISTO
-- DEVOLUCION: RECIBIDA, TRIAGE_INICIO, TRIAGE_FIN, INSPECCION_INICIO, INSPECCION_FIN, REINGRESO
-- MANIFIESTO: CREADO, CONFIRMADO, RECOGIDO
-- INVENTARIO: CONTEO_PROGRAMADO, CONTEO_EJECUTADO, AJUSTE

CREATE INDEX idx_eventos_proceso_ts ON eventos_proceso(timestamp);
CREATE INDEX idx_eventos_proceso_proc ON eventos_proceso(id_proceso, tipo_proceso);
CREATE INDEX idx_eventos_proceso_tipo ON eventos_proceso(tipo_evento);
CREATE INDEX idx_eventos_proceso_recurso ON eventos_proceso(recurso);

-- ─────────────────────────────────────────────────────────────────────────────
-- OUTBOX PARA SAGA / TRANSACCIONES DISTRIBUIDAS (Sección 13.1)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE outbox_eventos (
    id_evento           BIGSERIAL PRIMARY KEY,
    aggregate_id        UUID NOT NULL, -- id_pedido, id_ola, etc.
    aggregate_type      VARCHAR(30) NOT NULL, -- PEDIDO, OLA, INVENTARIO, DEVOLUCION
    event_type          VARCHAR(100) NOT NULL, -- PEDIDO_CREADO, INVENTARIO_RESERVADO, GUIA_GENERADA, etc.
    payload_json        JSONB NOT NULL,
    metadata_json       JSONB DEFAULT '{}',
    estado              VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','PUBLICADO','FALLIDO','COMPENSADO')),
    intentos            INT NOT NULL DEFAULT 0,
    max_intentos        INT NOT NULL DEFAULT 5,
    ultima_intento      TIMESTAMPTZ,
    error_ultimo        TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    published_at        TIMESTAMPTZ
);

CREATE INDEX idx_outbox_estado ON outbox_eventos(estado) WHERE estado = 'PENDIENTE';
CREATE INDEX idx_outbox_aggregate ON outbox_eventos(aggregate_id, aggregate_type);

-- ─────────────────────────────────────────────────────────────────────────────
-- USUARIOS Y RBAC (Sección 13.3)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE usuarios (
    id_usuario          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email               VARCHAR(100) UNIQUE NOT NULL,
    nombre              VARCHAR(100) NOT NULL,
    rol                 VARCHAR(30) NOT NULL
        CHECK (rol IN ('PICKER','PACKER','COORDINADOR_INBOUND','COORDINADOR_ALMACENAMIENTO',
                       'COORDINADOR_OLAS','COORDINADOR_OUTBOUND','COORDINADOR_DEVOLUCIONES',
                       'ANALISTA_DATOS','ADMIN_WMS','ADMIN_SISTEMA')),
    zona_asignada       VARCHAR(20) CHECK (zona_asignada IN ('PICKING_A','PICKING_B','PICKING_C','REABAST','DEVOLUCIONES','RECEPCION','DESPACHO','TODAS')),
    activo              BOOLEAN DEFAULT TRUE,
    auth_provider       VARCHAR(30) DEFAULT 'LOCAL', -- LOCAL, KEYCLOAK, AZURE_AD, GOOGLE
    auth_subject        VARCHAR(255), -- sub del proveedor OAuth2
    ultimo_acceso       TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_usuarios_rol ON usuarios(rol);
CREATE INDEX idx_usuarios_zona ON usuarios(zona_asignada);

-- ─────────────────────────────────────────────────────────────────────────────
-- REGLAS DE CALIDAD DE DATOS / GOBERNANZA (Sección 9.4)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE reglas_calidad (
    id_regla            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre              VARCHAR(100) UNIQUE NOT NULL,
    tabla_objetivo      VARCHAR(50) NOT NULL,
    columna_objetivo    VARCHAR(50),
    tipo_validacion     VARCHAR(30) NOT NULL
        CHECK (tipo_validacion IN ('NOT_NULL','UNIQUE','RANGE','REGEX','FK_EXISTS','CUSTOM_SQL','CROSS_FIELD')),
    parametros_json     JSONB NOT NULL, -- {"min": 0, "max": 999999} o {"pattern": "^[A-Z]{3}-\\d{6}$"}
    severidad           VARCHAR(20) NOT NULL DEFAULT 'ERROR' CHECK (severidad IN ('WARNING','ERROR','CRITICAL')),
    activa              BOOLEAN DEFAULT TRUE,
    descripcion         TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE logs_calidad (
    id_log              BIGSERIAL PRIMARY KEY,
    id_regla            UUID REFERENCES reglas_calidad(id_regla),
    tabla_afectada      VARCHAR(50),
    id_registro         VARCHAR(100), -- PK del registro afectado
    valor_detectado     JSONB,
    mensaje             TEXT,
    severidad           VARCHAR(20),
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- KPIs Y MÉTRICAS CALCULADAS (Materialized Views sugeridas)
-- ─────────────────────────────────────────────────────────────────────────────

-- Vista: Pedidos con tiempos de ciclo calculados
CREATE VIEW v_pedidos_ciclo AS
SELECT
    p.id_pedido,
    p.id_canal,
    p.fecha_creacion,
    p.fecha_promesa,
    p.sla_horas,
    p.estado,
    -- Tiempos desde eventos
    MIN(CASE WHEN e.tipo_evento = 'CREADO' THEN e.timestamp END) AS t_creado,
    MIN(CASE WHEN e.tipo_evento = 'LIBERADO' THEN e.timestamp END) AS t_liberado,
    MIN(CASE WHEN e.tipo_evento = 'PICK_INICIO' THEN e.timestamp END) AS t_pick_inicio,
    MIN(CASE WHEN e.tipo_evento = 'PICK_FIN' THEN e.timestamp END) AS t_pick_fin,
    MIN(CASE WHEN e.tipo_evento = 'PACK_INICIO' THEN e.timestamp END) AS t_pack_inicio,
    MIN(CASE WHEN e.tipo_evento = 'LISTO' THEN e.timestamp END) AS t_listo,
    MIN(CASE WHEN e.tipo_evento = 'DESPACHADO' THEN e.timestamp END) AS t_despachado,
    -- Cálculos derivados
    EXTRACT(EPOCH FROM (MIN(CASE WHEN e.tipo_evento = 'DESPACHADO' THEN e.timestamp END) - p.fecha_creacion))/3600 AS ciclo_total_horas,
    EXTRACT(EPOCH FROM (MIN(CASE WHEN e.tipo_evento = 'LIBERADO' THEN e.timestamp END) - p.fecha_creacion))/60 AS espera_liberacion_min,
    EXTRACT(EPOCH FROM (MIN(CASE WHEN e.tipo_evento = 'PICK_FIN' THEN e.timestamp END) - MIN(CASE WHEN e.tipo_evento = 'PICK_INICIO' THEN e.timestamp END)))/60 AS picking_min,
    EXTRACT(EPOCH FROM (MIN(CASE WHEN e.tipo_evento = 'LISTO' THEN e.timestamp END) - MIN(CASE WHEN e.tipo_evento = 'PACK_INICIO' THEN e.timestamp END)))/60 AS packing_min
FROM pedidos p
LEFT JOIN eventos_proceso e ON e.id_proceso = p.id_pedido AND e.tipo_proceso = 'PEDIDO'
WHERE p.estado IN ('DESPACHADO','ENTREGADO')
GROUP BY p.id_pedido, p.id_canal, p.fecha_creacion, p.fecha_promesa, p.sla_horas, p.estado;

-- Vista: Utilización de recursos (pickers/packers)
CREATE VIEW v_utilizacion_recursos AS
SELECT
    recurso,
    COUNT(*) AS total_tareas,
    SUM(duracion_seg) AS tiempo_total_seg,
    SUM(duracion_seg)/3600.0 AS horas_trabajo,
    COUNT(DISTINCT DATE(timestamp)) AS dias_activos,
    AVG(duracion_seg) AS tiempo_promedio_seg
FROM eventos_proceso
WHERE tipo_evento IN ('PICK_INICIO','PICK_FIN','PACK_INICIO','LISTO')
  AND recurso IS NOT NULL
GROUP BY recurso;

-- ────────--------------------- DATOS SEMILLA ---------------------
-- ─────────────────────────────────────────────────────────────────────────────

-- Canales
INSERT INTO canales (id_canal, nombre, tipo, api_endpoint, config_json) VALUES
('mercado_libre', 'MercadoLibre', 'MARKETPLACE', 'https://api.mercadolibre.com', '{"webhook_url": "/webhook/ml", "country": "CO"}'),
('tienda_propia', 'Tienda Propia (Shopify)', 'TIENDA_PROPIA', 'https://tienda.miempresa.com/api', '{"webhook_url": "/webhook/shopify"}'),
('amazon', 'Amazon Seller Central', 'MARKETPLACE', 'https://sellingpartnerapi-na.amazon.com', '{"marketplace_id": "A2Q3Y263D00KWC"}'),
('linio', 'Linio/Falabella', 'MARKETPLACE', 'https://api.linio.com', '{}'),
('erp_interno', 'ERP Corporativo', 'ERP', 'https://erp.empresa.local/api', '{}')
ON CONFLICT (id_canal) DO NOTHING;

-- Transportadoras
INSERT INTO transportadoras (id_transportadora, nombre, api_endpoint, servicios_json) VALUES
('servientrega', 'Servientrega', 'https://api.servientrega.com/v1', '[{"codigo":"EXPRESS_24H","nombre":"Express 24h","sla_horas":24},{"codigo":"ESTANDAR_48H","nombre":"Estándar 48h","sla_horas":48}]'),
('coordinadora', 'Coordinadora', 'https://api.coordinadora.com/v2', '[{"codigo":"MISMO_DIA","nombre":"Mismo Día","sla_horas":12},{"codigo":"NORMAL","nombre":"Normal","sla_horas":72}]'),
('envia', 'Envía', 'https://api.envia.co/v1', '[{"codigo":"RAPIDO","nombre":"Rápido","sla_horas":24},{"codigo":"ECONOMICO","nombre":"Económico","sla_horas":96}]')
ON CONFLICT (id_transportadora) DO NOTHING;

-- Usuarios demo (passwords se manejan en Auth provider)
INSERT INTO usuarios (id_usuario, email, nombre, rol, zona_asignada, auth_provider) VALUES
('11111111-1111-1111-1111-111111111111', 'coord.operaciones@empresa.com', 'Carlos Coordinador', 'COORDINADOR_OLAS', 'TODAS', 'KEYCLOAK'),
('22222222-2222-2222-2222-222222222222', 'analista.datos@empresa.com', 'Ana Analista', 'ANALISTA_DATOS', 'TODAS', 'KEYCLOAK'),
('33333333-3333-3333-3333-333333333333', 'admin.wms@empresa.com', 'Admin WMS', 'ADMIN_WMS', 'TODAS', 'KEYCLOAK'),
('44444444-4444-4444-4444-444444444444', 'picker1@empresa.com', 'Juan Picker', 'PICKER', 'PICKING_A', 'KEYCLOAK'),
('55555555-5555-5555-5555-555555555555', 'picker2@empresa.com', 'María Picker', 'PICKER', 'PICKING_B', 'KEYCLOAK'),
('66666666-6666-6666-6666-666666666666', 'packer1@empresa.com', 'Pedro Packer', 'PACKER', 'DESPACHO', 'KEYCLOAK'),
('77777777-7777-7777-7777-777777777777', 'packer2@empresa.com', 'Laura Packer', 'PACKER', 'DESPACHO', 'KEYCLOAK'),
('88888888-8888-8888-8888-888888888888', 'coord.devoluciones@empresa.com', 'Sofia Coordinador', 'COORDINADOR_DEVOLUCIONES', 'DEVOLUCIONES', 'KEYCLOAK')
ON CONFLICT (email) DO NOTHING;

-- Reglas de calidad básicas
INSERT INTO reglas_calidad (nombre, tabla_objetivo, columna_objetivo, tipo_validacion, parametros_json, severidad, descripcion) VALUES
('sku_not_null', 'skus', 'sku', 'NOT_NULL', '{}', 'CRITICAL', 'SKU es clave primaria'),
('sku_unique', 'skus', 'sku', 'UNIQUE', '{}', 'CRITICAL', 'SKU debe ser único'),
('ean_format', 'skus', 'ean', 'REGEX', '{"pattern": "^\\d{13}$"}', 'ERROR', 'EAN-13 formato estándar'),
('peso_positivo', 'skus', 'peso_kg', 'RANGE', '{"min": 0.001, "max": 500}', 'ERROR', 'Peso debe ser positivo y realista'),
('ubicacion_capacidad', 'ubicaciones', 'capacidad_max', 'RANGE', '{"min": 1, "max": 10000}', 'ERROR', 'Capacidad razonable'),
('pedido_fecha_promesa_futura', 'pedidos', 'fecha_promesa', 'CUSTOM_SQL', '{"sql": "fecha_promesa > fecha_creacion"}', 'ERROR', 'Promesa debe ser posterior a creación'),
('cantidad_positiva_lineas', 'lineas_pedido', 'cantidad', 'RANGE', '{"min": 1}', 'ERROR', 'Cantidad de línea > 0'),
('inventario_no_negativo', 'inventario', 'cantidad_disponible', 'RANGE', '{"min": 0}', 'CRITICAL', 'Stock disponible nunca negativo')
ON CONFLICT (nombre) DO NOTHING;

-- Packing estaciones demo
INSERT INTO packing_estaciones (codigo, id_transportadora, tiene_bascula, tiene_impresora) VALUES
('PACK-01', 'servientrega', TRUE, TRUE),
('PACK-02', 'coordinadora', TRUE, TRUE),
('PACK-03', 'envia', TRUE, TRUE),
('PACK-04', 'servientrega', TRUE, TRUE),
('PACK-05', 'coordinadora', TRUE, TRUE)
ON CONFLICT (codigo) DO NOTHING;

-- ============================================================================
-- FIN DEL ESQUEMA
-- ============================================================================