"""
WMS E-commerce Fulfillment - Dashboard Demo
Proyecto SISINFO - UN 2026

Ejecución: streamlit run app/app.py
"""

import streamlit as st
import plotly.express as px
import plotly.graph_objects as go
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

# ─── CONFIG ──────────────────────────────────────────────────────────────
st.set_page_config(
    page_title="WMS E-commerce Demo | SISINFO 2026",
    page_icon="📦",
    layout="wide",
    initial_sidebar_state="expanded"
)

# ─── ESTILOS ─────────────────────────────────────────────────────────────
st.markdown("""
<style>
.metric-card {background: #f8f9fa; padding: 1rem; border-radius: 0.5rem; border-left: 4px solid #2E86C1;}
.metric-improvement {color: #27AE60; font-weight: bold;}
.metric-worse {color: #E74C3C; font-weight: bold;}
.stTabs [data-baseweb="tab-list"] {gap: 8px;}
.stTabs [data-baseweb="tab"] {padding: 0.5rem 1rem;}
</style>
""", unsafe_allow_html=True)

# ─── DATOS DEL DOCUMENTO (hardcoded para demo) ───────────────────────────
KPIS_AS_IS = {
    "Ciclo en CD (h)": 3.85,
    "Pedido perfecto (%)": 94.1,
    "Productividad picking (ped/hora)": 12.0,
    "Personal normal": 38,
    "Personal pico": 73,
    "Capacidad (ped/día)": 1260,
    "Eficiencia flujo (%)": 4.7,
    "WIP promedio": 577,
    "Reingreso devoluciones (días)": 4.5,
    "Quiebres picking (%)": 6.5,
    " Utilización restricción (%)": 95.2,
    "Hora corte mismo día": "13:00",
}

KPIS_TO_BE = {
    "Ciclo en CD (h)": 1.31,
    "Pedido perfecto (%)": 98.5,
    "Productividad picking (ped/hora)": 16.7,
    "Personal normal": 29,
    "Personal pico": 50,
    "Capacidad (ped/día)": 1444,
    "Eficiencia flujo (%)": 9.6,
    "WIP promedio": 196,
    "Reingreso devoluciones (días)": 1.0,
    "Quiebres picking (%)": 1.5,
    "Utilización restricción (%)": 83.1,
    "Hora corte mismo día": "15:30",
}

TOC_PASOS = [
    {"Paso": "1. Identificar", "Restricción": "Picking orden x orden", "Capacidad (ped/día)": 1260, "Acción": "Medir t=5.0 min/ped, util=95.2%"},
    {"Paso": "2. Explotar", "Restricción": "Etiquetado manual", "Capacidad (ped/día)": 1400, "Acción": "Picking carro 4 pedidos, reabastecer antes → t=4.4 min"},
    {"Paso": "3. Subordinar", "Restricción": "Etiquetado manual", "Capacidad (ped/día)": 1400, "Acción": "Drum-Buffer-Rope: liberar solo lo que restricción procesa"},
    {"Paso": "4. Elevar", "Restricción": "Packing integrado", "Capacidad (ped/día)": 1444, "Acción": "WMS: olas dinámicas, lotes ABC, RF (3.6 min) + packing API (3.2 min)"},
    {"Paso": "5. Repetir", "Restricción": "Packing (controlada)", "Capacidad (ped/día)": "—", "Acción": "Gatillo: añadir estación si util sostenida >90% (≈1,299 ped/día)"},
]

ROI_DATA = {
    "Inversión inicial (USD)": 120_000,
    "Ahorro operativo anual (USD)": 68_000,
    "Horizonte (años)": 3,
    "Tasa descuento": "10%",
    "VPN (USD)": 48_900,
    "TIR": "32%",
    "Payback (meses)": 18,
}

# Datos simulador
ESCENARIOS = {
    "AS-IS (orden x orden)": {
        "capacidad_base": 1260,
        "t_picking_min": 5.0,
        "etapas": ["Liberación manual (3 lotes)", "Picking orden x orden", "Etiquetado manual", "Packing", "Despacho"],
        "cuello": "Picking",
    },
    "TO-BE (olas + lotes)": {
        "capacidad_base": 1444,
        "t_picking_min": 3.6,
        "etapas": ["Liberación olas c/30 min", "Picking lotes ABC + RF", "Packing integrado (peso+etiqueta API)", "Clasificación despacho", "Despacho"],
        "cuello": "Packing (controlada)",
    },
}

# ─── FUNCIONES AUX ───────────────────────────────────────────────────────
def calc_delta(as_is, to_be, higher_better=True):
    if as_is == 0:
        return "—"
    pct = ((to_be - as_is) / as_is) * 100
    if higher_better:
        return f"{pct:+.1f}%" if pct >= 0 else f"{pct:.1f}%"
    else:
        return f"{pct:+.1f}%" if pct <= 0 else f"{pct:.1f}%"

def format_metric(name, val):
    if "hora" in name.lower() or "día" in name.lower() or "dias" in name.lower():
        return f"{val:.2f}" if isinstance(val, float) else str(val)
    if "%" in name:
        return f"{val:.1f}%"
    if isinstance(val, float):
        return f"{val:,.0f}" if val > 100 else f"{val:.1f}"
    return f"{val:,}" if isinstance(val, int) else str(val)

# ─── SIDEBAR ─────────────────────────────────────────────────────────────
with st.sidebar:
    st.image("https://img.icons8.com/color/96/warehouse.png", width=80)
    st.title("WMS E-commerce Demo")
    st.caption("SISINFO 2026 - UN")
    st.divider()
    st.markdown("""
    **Equipo:**
    - Manuel Federico Castro (Sistemas)
    - Camila Palmar (Industrial)
    - Santiago Villarreal (Industrial)
    
    **Profesora:** Helga Duarte
    """)
    st.divider()
    st.markdown("📊 **Datos:** Escenario simulado del documento")
    st.markdown("🔗 **Repo:** [GitHub](https://github.com)")

# ─── TABS PRINCIPALES ────────────────────────────────────────────────────
tab_kpis, tab_toc, tab_roi, tab_sim, tab_data, tab_arch = st.tabs([
    "📈 KPIs AS-IS vs TO-BE",
    "🔴 Cuellos de Botella (TOC)",
    "💰 ROI Financiero",
    "🎬 Simulador Order-to-Ship",
    "🗄️ Modelo de Datos",
    "🏗️ Arquitectura SOA"
])

# ════════════════════════════════════════════════════════════════════════
# TAB 1: KPIs COMPARATIVOS
# ════════════════════════════════════════════════════════════════════════
with tab_kpis:
    st.header("Cuadrilátero del Diablo - Resultados del Rediseño")
    st.caption("Fuente: Sección 12 del documento - Comparación AS-IS vs TO-BE esperado")
    
    # Métricas principales en cards
    cols = st.columns(4)
    main_kpis = [
        ("Tiempo", "Ciclo en CD (h)", "⏱️"),
        ("Costo", "Personal normal", "👥"),
        ("Calidad", "Pedido perfecto (%)", "✅"),
        ("Flexibilidad", "Capacidad (ped/día)", "📦"),
    ]
    
    for i, (dim, kpi, icon) in enumerate(main_kpis):
        as_is = KPIS_AS_IS[kpi]
        to_be = KPIS_TO_BE[kpi]
        delta = calc_delta(as_is, to_be, higher_better=(dim != "Tiempo" and dim != "Costo"))
        color = "metric-improvement" if ((dim != "Tiempo" and dim != "Costo" and to_be > as_is) or (dim in ["Tiempo", "Costo"] and to_be < as_is)) else "metric-worse"
        
        with cols[i]:
            st.markdown(f"""
            <div class="metric-card">
                <div style="font-size: 0.85rem; color: #666;">{icon} {dim}</div>
                <div style="font-size: 1.5rem; font-weight: bold;">{kpi}</div>
                <div style="display: flex; gap: 1rem; margin-top: 0.5rem;">
                    <span>AS-IS: <b>{format_metric(kpi, as_is)}</b></span>
                    <span>TO-BE: <b>{format_metric(kpi, to_be)}</b></span>
                </div>
                <div class="{color}" style="margin-top: 0.5rem;">Δ {delta}</div>
            </div>
            """, unsafe_allow_html=True)
    
    st.divider()
    
    # Gráfico radar comparativo
    st.subheader("Perfil multidimensional (normalizado 0-100)")
    
    radar_kpis = [
        "Ciclo en CD (h)", "Personal normal", "Pedido perfecto (%)",
        "Capacidad (ped/día)", "Eficiencia flujo (%)", "Reingreso devoluciones (días)"
    ]
    
    # Normalizar: para tiempo/costo/días → menor es mejor (invertir)
    def normalize(val, best, worst, invert=False):
        if best == worst:
            return 50
        norm = (val - worst) / (best - worst) * 100
        return 100 - norm if invert else norm
    
    # Rangos (peor, mejor) para cada KPI
    ranges = {
        "Ciclo en CD (h)": (4.5, 1.0, True),
        "Personal normal": (45, 25, True),
        "Pedido perfecto (%)": (90, 99, False),
        "Capacidad (ped/día)": (1000, 1600, False),
        "Eficiencia flujo (%)": (3, 15, False),
        "Reingreso devoluciones (días)": (5, 0.5, True),
    }
    
    as_is_norm = [normalize(KPIS_AS_IS[k], *ranges[k]) for k in radar_kpis]
    to_be_norm = [normalize(KPIS_TO_BE[k], *ranges[k]) for k in radar_kpis]
    
    fig_radar = go.Figure()
    fig_radar.add_trace(go.Scatterpolar(
        r=as_is_norm + [as_is_norm[0]],
        theta=radar_kpis + [radar_kpis[0]],
        fill='toself',
        name='AS-IS',
        line_color='#E74C3C',
        fillcolor='rgba(231,76,60,0.2)'
    ))
    fig_radar.add_trace(go.Scatterpolar(
        r=to_be_norm + [to_be_norm[0]],
        theta=radar_kpis + [radar_kpis[0]],
        fill='toself',
        name='TO-BE',
        line_color='#27AE60',
        fillcolor='rgba(39,174,96,0.2)'
    ))
    fig_radar.update_layout(
        polar=dict(radialaxis=dict(visible=True, range=[0, 100])),
        showlegend=True,
        height=450
    )
    st.plotly_chart(fig_radar, use_container_width=True)
    
    # Tabla completa
    st.subheader("Tabla completa - Todas las métricas")
    
    # Determinar qué es "mejor" para cada KPI
    lower_better = {"Ciclo en CD (h)", "Personal normal", "Personal pico", "WIP promedio", 
                    "Reingreso devoluciones (días)", "Quiebres picking (%)", "Utilización restricción (%)"}
    
    rows = []
    for kpi in KPIS_AS_IS:
        as_is = KPIS_AS_IS[kpi]
        to_be = KPIS_TO_BE[kpi]
        is_lower = kpi in lower_better
        delta = calc_delta(as_is, to_be, higher_better=not is_lower)
        rows.append({
            "KPI": kpi,
            "AS-IS": format_metric(kpi, as_is),
            "TO-BE": format_metric(kpi, to_be),
            "Δ": delta,
            "Dimensión": (
                "Tiempo" if "Ciclo" in kpi or "Reingreso" in kpi or "Hora" in kpi else
                "Costo" if "Personal" in kpi else
                "Calidad" if "Perfecto" in kpi or "Quiebres" in kpi else
                "Flexibilidad"
            )
        })
    
    df_kpis = pd.DataFrame(rows)
    st.dataframe(df_kpis, use_container_width=True, hide_index=True)
    
    # Descargar CSV
    csv = df_kpis.to_csv(index=False).encode('utf-8')
    st.download_button("⬇️ Descargar KPIs CSV", csv, "kpis_comparativo.csv", "text/csv")

# ════════════════════════════════════════════════════════════════════════
# TAB 2: TEORÍA DE RESTRICCIONES (TOC)
# ════════════════════════════════════════════════════════════════════════
with tab_toc:
    st.header("Análisis de Cuellos de Botella - Teoría de Restricciones (5 Pasos)")
    st.caption("Sección 11 del documento - La restricción salta: Picking → Etiquetado → Packing")
    
    # Tabla 5 pasos
    df_toc = pd.DataFrame(TOC_PASOS)
    st.dataframe(df_toc, use_container_width=True, hide_index=True)
    
    st.divider()
    
    # Gráfico evolución capacidad
    st.subheader("Evolución de la capacidad del sistema")
    
    pasos_labels = ["AS-IS\n(Inicial)", "Paso 2\nExplotar", "Paso 3\nSubordinar", "Paso 4\nElevar (TO-BE)"]
    capacidades = [1260, 1400, 1400, 1444]
    restricciones = ["Picking\n(95.2%)", "Etiquetado\n(100%→)", "Etiquetado\n(100%→)", "Packing\n(83.1%)"]
    colores = ['#E74C3C', '#F39C12', '#F39C12', '#27AE60']
    
    fig_cap = go.Figure()
    fig_cap.add_trace(go.Bar(
        x=pasos_labels,
        y=capacidades,
        marker_color=colores,
        text=[f"{c} ped/día" for c in capacidades],
        textposition='auto',
        hovertext=restricciones,
        hoverinfo='text+x+y'
    ))
    fig_cap.add_hline(y=1200, line_dash="dash", line_color="gray", annotation_text="Demanda normal 1,200")
    fig_cap.add_hline(y=2400, line_dash="dash", line_color="red", annotation_text="Pico campaña 2,400")
    fig_cap.update_layout(
        yaxis_title="Capacidad (pedidos/día)",
        height=400,
        showlegend=False
    )
    st.plotly_chart(fig_cap, use_container_width=True)
    
    # Drum-Buffer-Rope explicación
    with st.expander("🥁 Drum-Buffer-Rope (Subordinación) - Detalle"):
        col1, col2, col3 = st.columns(3)
        with col1:
            st.markdown("""
            **🥁 Tambor (Drum)**
            - La etapa restrictiva
            - AS-IS: Picking (1,260 ped/día)
            - TO-BE: Packing integrado (1,444 ped/día)
            - Marca el ritmo de TODO el sistema
            """)
        with col2:
            st.markdown("""
            **🛡️ Amortiguador (Buffer)**
            - Colchón delante de la restricción
            - Tamaño ≈ 30 min de trabajo
            - TO-BE: ~103 pedidos (206 ped/h × 0.5h)
            - Evita que la restricción se detenga por falta de trabajo
            """)
        with col3:
            st.markdown("""
            **🪢 Cuerda (Rope)**
            - Señal de liberación
            - WMS libera olas SOLO cuando WIP < umbral
            - Sincroniza entrada al ritmo del tambor
            - Evita sobreproducción y WIP innecesario
            """)
    
    # Maximización recurso restringido (picos)
    st.subheader("Priorización en picos - Margen por minuto de picking")
    
    df_prio = pd.DataFrame({
        "Tipo pedido": ["Típico (2 líneas)", "Simple (1 línea, SKU A)", "Grande (6 líneas dispersas)"],
        "Margen (u.m.)": [15, 8, 30],
        "Min picking": [5.0, 3.0, 12.0],
        "Margen/min": [3.00, 2.67, 2.50],
        "Prioridad": [1, 2, 3]
    })
    st.dataframe(df_prio, use_container_width=True, hide_index=True)
    st.caption("Regla: Priorizar por contribución al margen por minuto del recurso restringido, no por margen total del pedido")

# ════════════════════════════════════════════════════════════════════════
# TAB 3: ROI
# ════════════════════════════════════════════════════════════════════════
with tab_roi:
    st.header("Análisis Financiero - Costo-Beneficio (3 años)")
    st.caption("Sección 11.1 - Inversión en software, infraestructura RF e integraciones")
    
    # Métricas principales
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("💰 Inversión Inicial", f"${ROI_DATA['Inversión inicial (USD)']:,} USD")
    c2.metric("💵 Ahorro Anual", f"${ROI_DATA['Ahorro operativo anual (USD)']:,} USD")
    c3.metric("📈 VPN (10%, 3 años)", f"${ROI_DATA['VPN (USD)']:,} USD")
    c4.metric("⚡ TIR", ROI_DATA['TIR'])
    
    c5, c6, c7, c8 = st.columns(4)
    c5.metric("⏱️ Payback", f"{ROI_DATA['Payback (meses)']} meses")
    c6.metric("👥 Personal normal", "38 → 29 (-24%)")
    c7.metric("👥 Personal pico", "73 → 50 (-32%)")
    c8.metric("📦 Capacidad", "1,260 → 1,444 (+14.6%)")
    
    st.divider()
    
    # Flujo de caja proyectado
    st.subheader("Flujo de caja proyectado (USD)")
    
    years = list(range(0, 4))
    inversion = [-ROI_DATA['Inversión inicial (USD)']] + [0, 0, 0]
    ahorros = [0] + [ROI_DATA['Ahorro operativo anual (USD)']] * 3
    flujo_neto = [i + a for i, a in zip(inversion, ahorros)]
    flujo_acum = np.cumsum(flujo_neto)
    
    df_cf = pd.DataFrame({
        "Año": [f"Año {y}" for y in years],
        "Inversión": inversion,
        "Ahorros": ahorros,
        "Flujo Neto": flujo_neto,
        "Acumulado": flujo_acum
    })
    
    fig_cf = go.Figure()
    fig_cf.add_trace(go.Bar(x=df_cf["Año"], y=df_cf["Inversión"], name="Inversión", marker_color='#E74C3C'))
    fig_cf.add_trace(go.Bar(x=df_cf["Año"], y=df_cf["Ahorros"], name="Ahorros", marker_color='#27AE60'))
    fig_cf.add_trace(go.Scatter(x=df_cf["Año"], y=df_cf["Acumulado"], name="VPN Acumulado", 
                                mode='lines+markers', line=dict(color='#2E86C1', width=3), yaxis='y2'))
    
    fig_cf.update_layout(
        barmode='relative',
        yaxis=dict(title="USD / Año"),
        yaxis2=dict(title="VPN Acumulado", overlaying='y', side='right', showgrid=False),
        height=400,
        hovermode='x unified'
    )
    st.plotly_chart(fig_cf, use_container_width=True)
    
    st.dataframe(df_cf.style.format({"Inversión": "${:,.0f}", "Ahorros": "${:,.0f}", 
                                      "Flujo Neto": "${:,.0f}", "Acumulado": "${:,.0f}"}), 
                 use_container_width=True, hide_index=True)
    
    with st.expander("📋 Supuestos del modelo financiero"):
        st.markdown("""
        - **Horizonte:** 3 años
        - **Tasa descuento (WACC):** 10%
        - **Inversión inicial:** $120,000 USD (software, RF, impresoras, integraciones, servicios)
        - **Ahorro principal:** Reducción personal (38→29 normal, 73→50 pico) = ~$52k/año
        - **Ahorro secundario:** Menos errores empaque/despacho, menos reprocesos = ~$16k/año
        - **No incluye:** Licencias ERP, hardware servidores (cloud), capacitación (opex año 1)
        - **Sensibilidad:** Si ahorro -20% → VPN $31k, TIR 24%, Payback 22 meses (sigue viable)
        """)

# ════════════════════════════════════════════════════════════════════════
# TAB 4: SIMULADOR ORDER-TO-SHIP
# ════════════════════════════════════════════════════════════════════════
with tab_sim:
    st.header("Simulador Interactivo - Order-to-Ship")
    st.caption("Compara AS-IS (orden x orden) vs TO-BE (olas dinámicas + picking lotes + packing integrado)")
    
    col_ctrl, col_viz = st.columns([1, 2])
    
    with col_ctrl:
        st.subheader("Parámetros")
        modo = st.radio("Modo de operación", list(ESCENARIOS.keys()), horizontal=True)
        esc = ESCENARIOS[modo]
        
        pedidos_dia = st.slider("Pedidos/día (demanda)", 500, 2500, 1200, 100)
        
        st.markdown("---")
        st.markdown(f"**Escenario:** {modo}")
        st.markdown(f"**Cuello de botella:** {esc['cuello']}")
        st.markdown(f"**Tiempo picking/pedido:** {esc['t_picking_min']} min")
        st.markdown(f"**Capacidad teórica:** {esc['capacidad_base']} ped/día")
        
        # Cálculos
        cap = esc['capacidad_base']
        util = min(100, (pedidos_dia / cap) * 100)
        espera_liberacion = 90 if "AS-IS" in modo else 15  # min
        ciclo_estimado = esc['t_picking_min'] + 20 + 10 + 25 + espera_liberacion  # aprox
        
        st.markdown("---")
        st.metric("Utilización restricción", f"{util:.1f}%")
        
        if util > 95:
            st.error("🔴 **CRÍTICO** - Cuello de botella saturado")
        elif util > 85:
            st.warning("🟡 **ADVERTENCIA** - Cerca del límite")
        else:
            st.success("🟢 **ESTABLE** - Flujo controlado")
        
        st.metric("Tiempo ciclo estimado", f"{ciclo_estimado:.0f} min ({ciclo_estimado/60:.1f} h)")
        st.metric("Hora corte mismo día", f"{18 - ciclo_estimado/60 - 1:.1f}:00" if ciclo_estimado < 420 else "No alcanza")
    
    with col_viz:
        # Gauge utilización
        fig_gauge = go.Figure(go.Indicator(
            mode="gauge+number+delta",
            value=util,
            domain={'x': [0, 1], 'y': [0, 1]},
            title={'text': "Utilización Recurso Restrictivo"},
            delta={'reference': 85, 'increasing': {'color': "red"}, 'decreasing': {'color': "green"}},
            gauge={
                'axis': {'range': [0, 100]},
                'bar': {'color': "#2E86C1"},
                'steps': [
                    {'range': [0, 70], 'color': "#E8F8F5"},
                    {'range': [70, 85], 'color': "#FEF9E7"},
                    {'range': [85, 95], 'color': "#FADBD8"},
                    {'range': [95, 100], 'color': "#F5B7B1"}
                ],
                'threshold': {
                    'line': {'color': "red", 'width': 4},
                    'thickness': 0.75,
                    'value': 90
                }
            }
        ))
        fig_gauge.update_layout(height=300)
        st.plotly_chart(fig_gauge, use_container_width=True)
        
        # Comparativa capacidad vs demanda
        st.subheader("Capacidad vs Demanda")
        demandas = list(range(500, 2600, 200))
        df_comp = pd.DataFrame({
            "Demanda": demandas,
            "AS-IS": [min(1260, d) for d in demandas],
            "TO-BE": [min(1444, d) for d in demandas],
        })
        df_comp["Gap AS-IS"] = df_comp["Demanda"] - df_comp["AS-IS"]
        df_comp["Gap TO-BE"] = df_comp["Demanda"] - df_comp["TO-BE"]
        
        fig_comp = go.Figure()
        fig_comp.add_trace(go.Scatter(x=df_comp["Demanda"], y=df_comp["AS-IS"], name="Capacidad AS-IS", line=dict(color='#E74C3C', dash='dash')))
        fig_comp.add_trace(go.Scatter(x=df_comp["Demanda"], y=df_comp["TO-BE"], name="Capacidad TO-BE", line=dict(color='#27AE60', dash='dash')))
        fig_comp.add_trace(go.Scatter(x=df_comp["Demanda"], y=df_comp["Demanda"], name="Demanda (y=x)", line=dict(color='gray', dash='dot')))
        fig_comp.add_vline(x=pedidos_dia, line_color="blue", line_dash="dot", annotation_text=f"Actual: {pedidos_dia}")
        fig_comp.update_layout(xaxis_title="Demanda (ped/día)", yaxis_title="Capacidad efectiva (ped/día)", height=350)
        st.plotly_chart(fig_comp, use_container_width=True)
    
    # Detalle de etapas
    st.subheader("Desglose de etapas del proceso")
    
    if "AS-IS" in modo:
        etapas_detalle = [
            {"Etapa": "1. Integración + Validación", "t (min)": 0.5, "Recursos": 1, "Capacidad": 4200, "Util%": "28.6%"},
            {"Etapa": "2. Liberación manual (3 lotes)", "t (min)": 90.0, "Recursos": 1, "Capacidad": 93, "Util%": "1290%"},
            {"Etapa": "3. Picking orden x orden", "t (min)": 5.0, "Recursos": 13, "Capacidad": 1260, "Util%": "95.2% 🔴"},
            {"Etapa": "4. Etiquetado manual", "t (min)": 1.2, "Recursos": 8, "Capacidad": 1400, "Util%": "85.7%"},
            {"Etapa": "5. Packing", "t (min)": 4.0, "Recursos": 10, "Capacidad": 1050, "Util%": "114% 🔴"},
            {"Etapa": "6. Despacho", "t (min)": 1.0, "Recursos": 3, "Capacidad": 2100, "Util%": "57.1%"},
        ]
    else:
        etapas_detalle = [
            {"Etapa": "1. API + Validación", "t (min)": 0.1, "Recursos": 1, "Capacidad": 4200, "Util%": "28.6%"},
            {"Etapa": "2. Liberación olas c/30 min", "t (min)": 0.05, "Recursos": 1, "Capacidad": 8400, "Util%": "14.3%"},
            {"Etapa": "3. Picking lotes ABC + RF", "t (min)": 3.6, "Recursos": 13, "Capacidad": 1517, "Util%": "79.1%"},
            {"Etapa": "4. Packing integrado (API)", "t (min)": 3.2, "Recursos": 11, "Capacidad": 1444, "Util%": "83.1% 🎯"},
            {"Etapa": "5. Clasificación + Despacho", "t (min)": 0.6, "Recursos": 3, "Capacidad": 2100, "Util%": "57.1%"},
        ]
    
    df_etapas = pd.DataFrame(etapas_detalle)
    st.dataframe(df_etapas, use_container_width=True, hide_index=True)
    
    # Botón ejecutar simulación completa (simpy)
    if st.button("🚀 Ejecutar simulación discreta completa (SimPy)", type="primary"):
        with st.spinner("Corriendo simulación de eventos discretos..."):
            # Importar y ejecutar simulador
            try:
                from scripts.simulate_toc import run_simulation
                results = run_simulation(pedidos_dia=pedidos_dia, modo=modo, dias=5)
                st.success("✅ Simulación completada")
                
                col_a, col_b = st.columns(2)
                with col_a:
                    st.metric("Pedidos completados", f"{results['completados']:,}")
                    st.metric("Tiempo ciclo promedio", f"{results['ciclo_promedio']:.1f} min")
                with col_b:
                    st.metric("Utilización picking", f"{results['util_picking']:.1f}%")
                    st.metric("Utilización packing", f"{results['util_packing']:.1f}%")
                
                if 'df_eventos' in results:
                    st.subheader("Muestra de eventos (para Process Mining)")
                    st.dataframe(results['df_eventos'].head(20), use_container_width=True)
            except Exception as e:
                st.error(f"Error en simulación: {e}")
                st.info("Ejecuta `python scripts/simulate_toc.py` desde terminal para versión completa")

# ════════════════════════════════════════════════════════════════════════
# TAB 5: MODELO DE DATOS
# ════════════════════════════════════════════════════════════════════════
with tab_data:
    st.header("Modelo de Datos - Esquema Físico (PostgreSQL/SQLite)")
    st.caption("Sección 9 - Conceptual → Lógico → Físico + Gobernanza + Eventos para Process Mining")
    
    # Leer schema.sql
    try:
        with open("models/sql/schema.sql", "r") as f:
            schema_sql = f.read()
    except:
        schema_sql = "-- Ejecuta `python scripts/init_db.py` para generar el schema"
    
    # Selector de vista
    view = st.radio("Vista", ["📋 Tablas principales", "🔗 Relaciones (Mermaid)", "💾 SQL DDL"], horizontal=True)
    
    if view == "📋 Tablas principales":
        tablas_info = [
            {"Tabla": "pedidos", "Propósito": "Cabecera pedido multicanal (M1)", "Registros demo": 50, "Clave": "id_pedido (PK)"},
            {"Tabla": "lineas_pedido", "Propósito": "Detalle SKU + ubicación picking", "Registros demo": "~120", "Clave": "id_linea (PK), id_pedido (FK)"},
            {"Tabla": "olas", "Propósito": "Liberación dinámica por SLA (P05)", "Registros demo": "~20", "Clave": "id_ola (PK)"},
            {"Tabla": "olas_pedidos", "Propósito": "N:M Ola ↔ Pedido", "Registros demo": "~50", "Clave": "PK compuesta"},
            {"Tabla": "ubicaciones", "Propósito": "Slotting ABC + zonas (P04)", "Registros demo": 20, "Clave": "id_ubicacion (PK)"},
            {"Tabla": "inventario", "Propósito": "Stock por ubicación + lote + vencimiento", "Registros demo": "~200", "Clave": "PK compuesta (sku, ubic, lote)"},
            {"Tabla": "picking_tareas", "Propósito": "Tareas RF con timestamps (P06)", "Registros demo": "~500", "Clave": "id_tarea (PK)"},
            {"Tabla": "packing_tareas", "Propósito": "Verificación + peso + etiqueta API (P07)", "Registros demo": "~50", "Clave": "id_tarea (PK)"},
            {"Tabla": "devoluciones", "Propósito": "RMA + triaje + reingreso (P09)", "Registros demo": "~30", "Clave": "id_rma (PK)"},
            {"Tabla": "eventos_proceso", "Propósito": "⭐ Process Mining / Fase 0 (Sec 9.5)", "Registros demo": "~1000", "Clave": "id_evento (PK)"},
            {"Tabla": "usuarios", "Propósito": "RBAC OAuth2 (Sec 13.3)", "Registros demo": 15, "Clave": "id_usuario (PK)"},
        ]
        st.dataframe(pd.DataFrame(tablas_info), use_container_width=True, hide_index=True)
        
        st.markdown("---")
        st.subheader("🎯 Tablas clave para el demo")
        
        col1, col2 = st.columns(2)
        with col1:
            st.markdown("**`eventos_proceso` - Corazón analítico**")
            st.code("""
CREATE TABLE eventos_proceso (
    id_evento     BIGSERIAL PRIMARY KEY,
    timestamp     TIMESTAMPTZ DEFAULT NOW(),
    id_proceso    UUID,           -- pedido, ola, tarea
    tipo_evento   VARCHAR(50),    -- PEDIDO_CREADO, OLA_LIBERADA,
                                  -- PICK_INICIO, PICK_FIN, PACK_INICIO,
                                  -- PACK_FIN, DESPACHO, EXCEPCION
    recurso       VARCHAR(50),    -- picker_id, packer_id, estacion
    duracion_seg  INT,
    metadata      JSONB           -- datos flexibles
);
CREATE INDEX idx_eventos_proceso_ts ON eventos_proceso(timestamp);
CREATE INDEX idx_eventos_proceso_tipo ON eventos_proceso(tipo_evento);
            """, language="sql")
        
        with col2:
            st.markdown("**`usuarios` - RBAC**")
            st.code("""
CREATE TABLE usuarios (
    id_usuario    UUID PRIMARY KEY,
    email         VARCHAR(100) UNIQUE,
    nombre        VARCHAR(100),
    rol           VARCHAR(30) CHECK (rol IN (
        'PICKER', 'PACKER', 'COORDINADOR',
        'ANALISTA', 'ADMIN'
    )),
    zona_asignada VARCHAR(20),
    activo        BOOLEAN DEFAULT TRUE
);
-- Políticas RLS (Row Level Security) en PostgreSQL:
-- PICKER solo ve sus tareas asignadas
-- COORDINADOR ve su zona
-- ANALISTA ve todo (solo lectura)
-- ADMIN ve todo (escritura)
            """, language="sql")
    
    elif view == "🔗 Relaciones (Mermaid)":
        st.markdown("Diagrama Entidad-Relación (renderizable en GitHub/GitLab/Notion/Obsidian)")
        mermaid_er = """
erDiagram
    PEDIDOS ||--o{ LINEAS_PEDIDO : tiene
    PEDIDOS ||--o{ OLAS_PEDIDOS : pertenece
    OLAS ||--o{ OLAS_PEDIDOS : contiene
    PEDIDOS ||--o{ DEVOLUCIONES : genera
    UBICACIONES ||--o{ INVENTARIO : almacena
    SKUS ||--o{ INVENTARIO : "stock de"
    UBICACIONES ||--o{ PICKING_TAREAS : "origen/destino"
    OLAS ||--o{ PICKING_TAREAS : genera
    PEDIDOS ||--o{ PACKING_TAREAS : requiere
    PACKING_ESTACIONES ||--o{ PACKING_TAREAS : procesa
    USUARIOS ||--o{ PICKING_TAREAS : "picker ejecuta"
    USUARIOS ||--o{ PACKING_TAREAS : "packer ejecuta"
    PEDIDOS ||--o{ EVENTOS_PROCESO : genera
    OLAS ||--o{ EVENTOS_PROCESO : genera
    PICKING_TAREAS ||--o{ EVENTOS_PROCESO : genera
    PACKING_TAREAS ||--o{ EVENTOS_PROCESO : genera

    PEDIDOS {
        uuid id_pedido PK
        varchar id_canal
        uuid id_cliente
        timestamp fecha_creacion
        timestamp fecha_promesa
        int sla_horas
        varchar estado
        int prioridad
        int total_lineas
        decimal valor_total
    }
    LINEAS_PEDIDO {
        uuid id_linea PK
        uuid id_pedido FK
        varchar sku
        int cantidad
        int cantidad_pickeda
        varchar ubicacion_origen
    }
    OLAS {
        uuid id_ola PK
        timestamp fecha_liberacion
        varchar tipo_sla
        varchar estado
        int total_pedidos
        int total_lineas
    }
    UBICACIONES {
        varchar id_ubicacion PK
        varchar zona
        varchar tipo
        int capacidad_max
        int ocupacion_actual
        char clase_abc
    }
    INVENTARIO {
        varchar sku PK,FK
        varchar id_ubicacion PK,FK
        varchar lote PK
        int cantidad_disponible
        int cantidad_reservada
        date fecha_vencimiento
    }
    EVENTOS_PROCESO {
        bigserial id_evento PK
        timestamp timestamp
        uuid id_proceso
        varchar tipo_evento
        varchar recurso
        int duracion_seg
        jsonb metadata
    }
    USUARIOS {
        uuid id_usuario PK
        varchar email UK
        varchar nombre
        varchar rol
        varchar zona_asignada
        boolean activo
    }
"""
        st.code(mermaid_er, language="mermaid")
        st.info("💡 Copia este código a [Mermaid Live Editor](https://mermaid.live) o visualízalo directo en GitHub/GitLab")
    
    else:  # SQL DDL
        st.subheader("DDL Completo - PostgreSQL / SQLite compatible")
        st.code(schema_sql, language="sql")
        
        st.download_button(
            "⬇️ Descargar schema.sql",
            schema_sql.encode('utf-8'),
            "schema.sql",
            "text/sql"
        )

# ════════════════════════════════════════════════════════════════════════
# TAB 6: ARQUITECTURA SOA
# ════════════════════════════════════════════════════════════════════════
with tab_arch:
    st.header("Arquitectura de Integración - Capa de Servicios (SOA)")
    st.caption("Sección 13 - BPMN → API Gateway → Servicios → Backends + Saga/Outbox + RBAC + DRP")
    
    # Diagrama C4 en Mermaid
    c4_mermaid = """
```mermaid
C4Context
    title Sistema WMS E-commerce - Contexto (C4)

    Person(picker, "Picker/Packer", "Terminal RF")
    Person(coord, "Coordinador", "Dashboard Web")
    Person(analista, "Analista", "Process Mining / BI")
    
    System_Boundary(wms, "WMS Core") {
        System(api_gw, "API Gateway\n(Kong/Apigee)", "Rate limit, Auth, Routing")
        System(core, "Servicios WMS\n(Microservicios)", "Pedidos, Inventario, Olas, Picking, Packing, Despacho, Devoluciones")
        System(events, "Event Store\n(PostgreSQL)", "eventos_proceso + Outbox")
    }
    
    System_Ext(mkt, "Marketplaces/OMS\n(MercadoLibre, Amazon, Tienda)", "REST/Webhooks")
    System_Ext(erp, "ERP\n(Contabilidad, Finanzas)", "API Sync")
    System_Ext(tms, "Transportadoras\n(Servientrega, Coordinadora, etc.)", "API Guías/Tracking")
    System_Ext(bi, "Analytics/BI\n(Metabase/PowerBI)", "Read Replica")
    
    Rel(picker, api_gw, "RF: HTTPS + JWT", "JSON")
    Rel(coord, api_gw, "Web: HTTPS + OAuth2", "JSON")
    Rel(analista, bi, "SQL/Read Replica", "SQL")
    
    Rel(api_gw, mkt, "Inbound: Pedidos, Stock", "HTTPS/REST")
    Rel(api_gw, erp, "Maestros, Facturación", "HTTPS/REST")
    Rel(api_gw, tms, "Guías, Tracking, Etiquetas", "HTTPS/REST")
    Rel(core, events, "Publica eventos", "SQL/Outbox")
    Rel(events, bi, "CDC / Replicación", "Logical Replication")
```
"""
    st.markdown(c4_mermaid)
    
    st.divider()
    
    # Patrones clave
    col1, col2 = st.columns(2)
    
    with col1:
        st.subheader("🔄 Saga / Outbox (Consistencia Eventual)")
        st.markdown("""
        **Problema:** Transacciones distribuidas WMS ↔ ERP ↔ Transportadora sin 2PC (bloqueos, latencia).
        
        **Solución:** Orquestación Saga + Transactional Outbox
        
        ```python
        # Ejemplo: Crear pedido + Reservar inventario + Notificar canal
        def crear_pedido_saga(pedido_data):
            with db.transaction():
                pedido = Pedidos.create(pedido_data)           # 1. Local
                OutboxEvent.create(                            # 2. Outbox (misma TX)
                    aggregate_id=pedido.id,
                    type="PEDIDO_CREADO",
                    payload=pedido.to_json()
                )
                Inventario.reservar(pedido.lineas)             # 3. Local
            
            # 4. Procesador Outbox (async) publica a Kafka/HTTP
            # 5. Si falla transportadora → Compensación automática:
            #    - Desreservar inventario
            #    - Anular etiqueta
            #    - Notificar canal (PEDIDO_CANCELADO)
        ```
        
        **Ventajas:** Sin bloqueos distribuidos, auditabilidad total, reintentos automáticos, idempotencia.
        """)
        
        st.subheader("🛡️ RBAC + Seguridad")
        st.markdown("""
        - **Auth:** OAuth2 / OpenID Connect (Keycloak/Auth0)
        - **Roles:** PICKER, PACKER, COORDINADOR, ANALISTA, ADMIN
        - **Datos sensibles:** AES-256 reposo, TLS 1.3 tránsito
        - **RF Terminals:** Solo ven datos indispensables para entrega
        - **Row Level Security (PostgreSQL):** Políticas por rol/zona
        """)
    
    with col2:
        st.subheader("☁️ DRP / Alta Disponibilidad")
        st.markdown("""
        | Métrica | Objetivo | Implementación |
        |---------|----------|----------------|
        | **Disponibilidad** | > 99.9% | Multi-AZ Activo-Activo (K8s) |
        | **RTO** | ≤ 15 min | Failover automático, health checks |
        | **RPO** | ≤ 1 min | Replicación síncrona + WAL shipping |
        | **Backup** | Diario + PITR | pgBackRest / S3 |
        
        **Modo Contingencia RF:**
        - Terminales guardan escaneos en SQLite local
        - Cola de sincronización automática al recuperar conectividad
        - Indicador visual en app: "Modo Offline - X pendientes"
        """)
        
        st.subheader("📋 Contratos de Servicio (Ejemplo)")
        st.code("""
# POST /api/v1/transportadoras/{id}/guias
{
  "pedido_id": "uuid",
  "origen": {"direccion": "...", "contacto": "..."},
  "destino": {"direccion": "...", "contacto": "..."},
  "bultos": [{"peso_kg": 1.2, "largo": 20, "ancho": 15, "alto": 10}],
  "servicio": "EXPRESS_24H",
  "valor_declarado": 150000
}

# Response 201
{
  "guia_id": "TRANS-2026-001234",
  "etiqueta_url": "https://cdn.transportadora.com/labels/...pdf",
  "tracking_url": "https://tracking.transportadora.com/TRANS-2026-001234",
  "fecha_compromiso": "2026-12-12T18:00:00-05:00"
}
        """, language="json")
    
    st.divider()
    
    # Roadmap fases
    st.subheader("🗺️ Hoja de Ruta - 4 Fases (24 meses)")
    
    fases = [
        {"Fase": "Fase 1 (0-6m)", "Enfoque": "Fundación y Medición", "Proyectos": "P1 Núcleo WMS, P2 Integración, P3 Movilidad RF", "Entregable": "Línea base real (Fase 0), WMS operando AS-IS medido"},
        {"Fase": "Fase 2 (6-12m)", "Enfoque": "Optimización Flujo", "Proyectos": "P4 Motor olas/picking, P5 Reabastecimiento, P6 Packing integrado", "Entregable": "TO-BE en piloto, capacidad +14.6%, ciclo -66%"},
        {"Fase": "Fase 3 (12-18m)", "Enfoque": "Postventa y Analítica", "Proyectos": "P7 Devoluciones, P8 Dashboard KPI/Process Mining", "Entregable": "Reingreso ≤1.5 días, tableros tiempo real"},
        {"Fase": "Fase 4 (18-24m)", "Enfoque": "Escalamiento", "Proyectos": "P9 Piloto multiempresa (3 cías)", "Entregable": "Producto parametrizable multiempresa"},
    ]
    st.dataframe(pd.DataFrame(fases), use_container_width=True, hide_index=True)

# ─── FOOTER ──────────────────────────────────────────────────────────────
st.divider()
st.caption("📦 WMS E-commerce Fulfillment Demo | SISINFO 2026 | Universidad Nacional de Colombia | Datos simulados - Validar en Fase 0")