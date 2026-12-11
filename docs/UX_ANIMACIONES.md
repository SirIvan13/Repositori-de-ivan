# UX y Animaciones — Planificador 12S (v3.1 — Minimalismo visual + Retención tipo Duolingo/Fitness)

> **Prioridad absoluta:** reemplaza versiones anteriores. Regla #1: **menos es más — cortar el 80% del texto visible**. Si una frase explica cómo funciona la app, se borra de la pantalla y va dentro del botón **`?`**.

---

## 1. Pantalla `Hoy` (Inicio — 1 acción dominante, 0 ruido)

**Paleta oscura limpia (alto contraste ≥ 7:1 para títulos, ≥ 4.5:1 para secundarios):**
- Fondo `#121318`, tarjetas `#1C1E26`, bordes sutiles `#2A2D38`, texto principal `#F4F5F7`, texto secundario `#A8AEBF` (**prohibido** texto azul oscuro sobre gris oscuro).
- Colores vivos **solo** para: botón principal único, estado completado, racha (naranja `#FF9600`) y colores de cada meta.

**Estructura exacta de arriba a abajo:**
1. **Barra superior + Franja de 7 días:**
   - Arriba: **🔥 Racha siempre visible** (ej. `🔥 3`), ícono **`+`** (Inbox), **`?`** (ayuda) y **`⚙`** (ajustes). Sin subtítulos largos de fecha/pretemporada repetidos.
   - Debajo: franja de 7 días (`L M X J V S D` con número y puntitos de avance debajo; día seleccionado en píldora suave).
2. **Bloque Hero (Anillo grande + 3 métricas al costado):**
   - **Anillo SVG grande (148px, trazo 14px)** segmentado por color de meta (sin mezclar colores), `%` gigante en el centro y etiqueta corta (`HOY` o `CONSTANCIA`).
   - A la derecha: 3 métricas compactas con ícono (`Meta`, `Roca`, `Racha`).
3. **Tarjeta Heatmap de constancia:**
   - Matriz compacta **7 filas (L–D) × 14 semanas** de cuadraditos redondeados cuyo brillo crece según cumplimiento diario, con rango de fechas discreto abajo.
4. **UNA sola acción protagonista (La Roca):**
   - Tarjeta destacada (borde/acento suave, mayor jerarquía que el resto) con **UN solo botón sólido grande** de alto contraste (ej. `EMPEZAR` o `HECHO`), sin 4 botones compitiendo.
   - Sin textos repetidos ("Roca sugerida", "Según lo que falta de...", "1 en 3d", "Pretemporada" duplicado). Si hay bloque de foco interrumpido, mostrar solo un chip breve `Tanda 1 interrumpida` y botón `EMPEZAR TANDA 2`.
5. **Lista ultra-limpia de ítems del día** (agrupada en `Tarde` y `Hábitos` — si un grupo está vacío, mostrar un botón compacto `+ Agregar` en vez de una frase muerta):
   - Cada fila: **ícono colorido a la izquierda** + **nombre claro** (capitalizado, 1 sola línea) + **botón cuadrado redondeado `44×44px` con `✓`** a la derecha (contraste alto, tocable con el pulgar).
   - **Ocultar metadatos técnicos de la fila:** NO mostrar `"Si me despierto, entonces..."`, `"0/66d"`, `"No cuentan en las 3 tareas"`, ni `"0/1 (0%)"` en la vista principal. Al tocar el ítem se abre un *bottom sheet* con su detalle (regla Si–Entonces, barra de 66 días, horario de recordatorio, botón Día difícil).

---

## 2. Asistente inicial ("Armar mi año") — Corto, visual, estilo Gofit (4 pasos, 0 escritura obligatoria)

**Regla crítica:** la introducción **NO arma las 12 semanas de ruta** ni obliga a escribir textos largos (identidad, WOOP y la ruta detallada viven **dentro del programa** en `Trimestre` y `Plan`).
- **Pantalla completa sin `.card` contenedora** (`flex column`, `min-height: calc(100dvh - 80px)`), barra de progreso fina arriba, botones píldora (`border-radius: 999px`, altura `52px`) `Atrás` / `Continuar` fijos abajo.
- **4 pantallas limpias (título centrado + subtítulo máx. 1 línea + control táctil grande):**
  1. **Elegí tus 4 metas del año:** tarjetas full-width seleccionables (`>= 56px`, ícono + color propio, se rellenan al tocar) + enlace discreto `"Cargar ejemplo"`.
  2. **Ordenalas del Q1 al Q4:** arrastrar o tocar `↑↓` con conector simple (`Trabajo → Gym → Inglés → Pareja`).
  3. **Meta de este trimestre (Q1):** selector tipo **rueda numérica** (`5  8  [10]  12  15`) para tu objetivo semanal + chips de 1 toque para elegir tu métrica.
  4. **Tu mínimo en un día malo:** 3–4 chips sugeridos de 1 toque (ej. `Enviar 1 CV`, `10 minutos`, `Leer 1 página`) sin obligar a escribir. Botón final **`EMPEZAR`** → directo a `Hoy`.
- *Identidad ("Soy alguien que…"), WOOP y edición de ruta se completan opcionalmente dentro de `Trimestre` / `Plan` cuando el usuario quiera.*

---

## 3. Ruta visual en `Trimestre` (parte del programa, no de la intro)

- **El nodo final del camino es el OBJETIVO REAL** (ej. `🏆 Conseguir empleo`), **NUNCA** un evento intermedio como `Entrevista`.
- Las **entrevistas / eventos** se muestran como chips/botones de acción aparte (`+ Registrar entrevista` con sus submetas) que se usan cuando ocurren, sin deformar el final del camino.
- La ruta se arma progresiva y **realista** (sin disparar números absurdos como `39 web` por semana; progresión editable paso a paso en Trimestre o en la agenda del domingo).
- **Z-index:** `.nav-fixed` (`z-index: 200`) **siempre** por encima de los nodos de la ruta (`z-index: 1`).

---

## 4. Recompensa visual y celebraciones (estilo Duolingo, sin mascota)

- **Al marcar un ítem:** micro-animación inmediata (botón `✓` salta y se ilumina en verde/acento + vibración 10 ms).
- **Al completar la Roca o sumar un día a la racha:** **overlay de celebración limpio a pantalla completa** (inspirado en las pantallas de racha de Duolingo, sin personaje):
  - Ícono grande animado (llama vibrante o trofeo Lottie) + número grande (`¡3 días de racha!` o `¡Roca cumplida!`) + mini franja `L M X J V S D` con el día recién encendido + botón grande **`CONTINUAR`**.
- **Sin mascota ni personaje.** Sin XP ni niveles de jueguito.
