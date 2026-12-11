# UX y Animaciones — Planificador 12S (v3.0 — Referencia visual Hoy + Onboarding tipo Gofit)

> **Prioridad:** este documento **reemplaza** cualquier regla visual previa. Toda la lógica y los 36 tests existentes se mantienen intactos; esta especificación define el rediseño visual exacto de **Hoy** y **Plan (asistente)**.

## 0.A Referencia visual exacta — Pantalla `Hoy` (Inicio)

Diseño **dark-first** (y su equivalente claro limpio), inspirado en apps de fitness/hábitos modernas:
- **Paleta oscura principal:** fondo `#121318`, tarjetas `#1C1E26`, bordes sutiles `#2A2D38`, texto `#F4F5F7`, secundario `#8E93A4`, acento principal vibrante (violeta/índigo `#6C5CE7` o azul `#3B82F6`) + colores propios de cada meta (naranja `#F97316`, rosa/coral `#F43F5E`, verde `#10B981`, azul `#3B82F6`).
- **Estructura vertical de `Hoy` (en este orden exacto):**
  1. **Franja semanal superior conectada (7 días):** fila `L M X J V S D` con número del día (ej. `9, 10, 11, 12, 13, 14, 15`), **puntitos debajo de cada día** (uno por cada objetivo/meta cumplida ese día) y el **día seleccionado resaltado con una pestaña/píldora vertical suave** que destaca el día activo. Al lado arriba: título discreto + íconos `?` y `⚙`.
  2. **Bloque Hero (Anillo grande + 3 métricas al costado):**
     - A la izquierda/centro: **anillo SVG grande (148–160px, trazo grueso 14px)** segmentado por color de meta (sin mezclar colores), con el porcentaje gigante en el centro (`82%`) y una etiqueta corta en mayúsculas debajo (`CONSTANCIA` o `HOY`).
     - A la derecha del anillo: **3 indicadores compactos apilados** con ícono pequeño + etiqueta + valor (ej.: `Meta` `1/5 CV`, `Roca` `0/1`, `Racha` `+1 d`).
  3. **Tarjeta Heatmap de constancia (estilo GitHub / actividad):** tarjeta oscura redondeada (`border-radius: 20px`) con matriz de **7 filas (L–D) × ~14–16 semanas** de cuadraditos redondeados (`border-radius: 4px`) cuya luminosidad/intensidad crece según el cumplimiento diario (usando el color de la meta activa o los 3 colores diarios con brillo proporcional), y rango de fechas discreto abajo con flechas `< >`.
  4. **Lista limpia agrupada por momento del día** (`Mañana · Roca`, `Tarde`, `En cualquier momento · Hábitos`):
     - Encabezado de grupo centrado o minimalista en gris suave (`12px`).
     - Cada ítem es una **tarjeta horizontal limpia** (`#1C1E26`, `border-radius: 16px`, padding `14px 16px`):
       - **Izquierda:** ícono SVG colorido de la meta/hábito (sin recuadro pesado).
       - **Centro:** título claro (`15px` semibold) + subtítulo breve (ej. `★ Roca · 25 min`, `1/66d`, o `+1 CV`).
       - **Derecha:** **botón cuadrado redondeado (`40×40px`, `border-radius: 12px`)** con `✓` para marcar hecho en 1 toque (relleno con color acento al completar, borde/fondo sutil si está pendiente). En la Roca, un chip discreto `▶ 25m` para lanzar el bloque de foco irrepetible.
  5. **Barra inferior limpia sin solapamientos:** las 5 pestañas (`Plan | Hoy | Semana | Trimestre | Año`) con `z-index` alto (`>= 100`) para que **nada** (especialmente los nodos de Trimestre) pase por encima. El botón `+` de Inbox pasa al encabezado (junto a `?` y `⚙`) o como botón integrado que **nunca tape tarjetas ni botones**.

## 0.B Referencia visual exacta — Asistente `Plan` (estilo onboarding Gofit)

- **Pantalla completa sin caja contenedora:** NO encerrar el asistente dentro de una `.card` con borde gris. El contenido respira directo sobre el fondo oscuro `#121318` con layout `min-height: calc(100dvh - 88px); display: flex; flex-direction: column;`.
- **Zona superior:** barra de progreso fina arriba (segmentada o continua) + botón discreto `Salir` arriba a la derecha.
- **Zona central (centrada verticalmente, generoso espacio en blanco):**
  - **Título grande y centrado** (`24–28px`, peso 800) + **subtítulo breve centrado** de 1 línea en gris suave (`14px`).
  - **Controles táctiles modernos (nada de formularios viejos):**
    - Para elegir opciones (misión, metas, identidad, WOOP, nivel): **tarjetas full-width apiladas** (`#1C1E26`, `border-radius: 16px`, altura `>= 56px`) con indicador circular a la derecha; al seleccionarse, **se rellenan con el color acento vibrante** (o borde luminoso + check).
    - Para elegir números (cantidad semanal, evaluación de áreas 1–10, incremento): **selector tipo rueda/carrusel horizontal o vertical** (números vecinos atenuados `5  8  [10]  12  15` con el valor central gigante en color acento y flecha/indicador debajo, arrastrable o tocable) en lugar de cajas `- / +` cuadradas o sliders nativos.
    - En el paso de bienvenida/Paso 1: enlace discreto `"Probar con datos de ejemplo"` debajo de las opciones, sin parecer otro botón de formulario.
- **Zona inferior fija (pie de pantalla):** dos botones **píldora (`border-radius: 999px`, altura `52px`)** en fila 50/50: `Atrás` (fondo `#262936`) y `Continuar` (fondo acento vibrante `#6C5CE7` o color principal), o `Continuar` full-width en el paso 1.

## 0. Dirección de arte y reglas innegociables

**Tono visual:** **limpio y calmo**, estilo **Apple Fitness / Headspace** (con el flujo progresivo paso a paso de Duolingo, **sin** aspecto infantil ni sobrecargado). Color solo donde significa algo (metas y logros); movimiento fluido y sutil.

**SIN MASCOTA NI PERSONAJE:** eliminar por completo cualquier mascota, carita o personaje de toda la app (`fx.js`, `Hoy`, `Plan`, asistente, cierres, estados vacíos). Todos los mensajes van en texto limpio, cálido y breve (voseo rioplatense).

**REGLA DE AYUDA CONTEXTUAL (`?`):**
- Las pantallas deben ser muy simples y visuales (solo íconos y datos clave, sin párrafos ni aclaraciones largas).
- **Todos los textos largos o explicaciones de íconos/conceptos** (qué es la Roca, qué es Tu mínimo, qué significa cada ícono del cierre nocturno, cómo funciona la racha flexible, etc.) viven dentro de un botón discreto **`?`** en el encabezado de cada ventana correspondiente (abre un *bottom sheet* limpio).

**SISTEMA DE COLORES POR META (protagonista visual):**
- La app tiene un **color principal** neutro/acento, y **cada meta del año tiene su color propio** (ej. Trabajo azul, Gym naranja, Inglés violeta, Pareja rosa).
- **Anillos de progreso segmentados (sin mezclar colores):** cualquier anillo de progreso (Hoy, Semana, Trimestre, Año) se dibuja por **segmentos independientes** pintados con el color de cada meta según cuánto progresaste en ella. Si solo progresaste en una meta, el aro muestra únicamente ese color; los colores nunca se mezclan ni se promedian entre sí.
- **Planilla mensual / vista calendario:** para los objetivos diarios en la vista mensual, se muestran los **3 colores** (de los 3 objetivos/bloques) **más brillantes cuanto mayor sea el cumplimiento de cada uno** ese día (luminosidad/opacidad proporcional al progreso real).

**PROHIBIDO (aspecto "programa del 2010"):**
- Formularios con varios campos a la vista, `<select>` nativos, `<input type="date">` nativos, `alert()` / `confirm()` / `prompt()`.
- Tablas, listas apretadas, bordes grises en todo, botones planos genéricos, modales centrados (usar *bottom sheets*).
- Jerga técnica visible (`SYNC_TOKEN`, `UC-01`, `PasoRuta`, `LWW`, etc.).
- Párrafos explicativos en pantalla (van dentro del botón `?`).

**SÍ:**
- **Una sola cosa protagonista por pantalla**, grande; el resto secundario.
- Una pregunta por pantalla en asistentes y rutinas, barra de progreso arriba, botón grande **"Continuar"** abajo, transición deslizante entre pasos.
- Tarjetas redondeadas (radio 20–24px), mucho aire (múltiplos de 8px), tipografía redondeada del sistema (`ui-rounded, "SF Pro Rounded", system-ui`), números clave grandes (40–56px, peso 800).
- Tema **automático según el sistema** (claro/oscuro) + **modo oscuro suave automático de noche** (después de la hora de corte configurada).

---

## 1. Tecnología de animaciones (CSS/SVG + Lottie)

- **CSS + SVG nativo** para lo cotidiano (instantáneo, < 100 ms, 60 fps, solo `transform`/`opacity`/`stroke-dashoffset`):
  - Cambio de pestaña deslizante (~250 ms) + gesto de deslizar.
  - Botones con respuesta táctil suave al presionar.
  - Casillero que rebota y dibuja la tilde al marcar hecho.
  - Anillos segmentados por color que se llenan animados + count-up numérico.
  - Ruta vertical en zigzag con línea SVG conectora y nodo actual con pulso suave.
  - Brillo progresivo en los 3 colores de la planilla mensual.
  - Vibración corta (`navigator.vibrate(10)`) en celular al marcar; sonido opcional **desactivado por defecto** (toggle en Ajustes).
- **Lottie** (se permite `lottie-web` liviano/local en `public/vendor/` o vía npm servido localmente, **nunca** bloqueando la app si falta):
  - Usar Lottie para **festejos grandes, gráficas animadas y cierres de hito**: completar la Roca/día al 100%, **fin de semana**, **fin de mes**, **fin de trimestre** y **fin de año** (animaciones JSON locales en `public/lottie/`, fluidas y sin cortes).
  - Fallback limpio a SVG/CSS si `prefers-reduced-motion` está activo o si el reproductor no está disponible.

**Celebraciones graduales:**
- Micro-animación siempre al marcar.
- Festejo grande (Lottie / confeti sobrio) **solo** en hitos importantes: Roca completada, día al 100%, récord personal superado, hábito graduado (66 días), cierre de semana, fin de mes, fin de trimestre y fin de año.

**Anti-fatiga visual:**
- Base calma, color fuerte solo con significado.
- Nada parpadea sin motivo (solo pulso suave en el nodo actual y la llama/indicador de racha).
- Sin numeritos rojos de pendientes (el Inbox usa un punto discreto).
- Respetar `prefers-reduced-motion` y toggle "Animaciones reducidas" en Ajustes.

---

## 2. Asistente "Armar mi año" (≤ 3 minutos, paso a paso)
Pantalla completa, barra de progreso animada arriba, botón **"Continuar"** abajo, **"Saltar"** en pasos opcionales, guardado automático en cada paso, botón **"Probar con datos de ejemplo"** (Q1 Trabajo → Q2 Gym → Q3 Inglés → Q4 Pareja).
1. Misión del año (**opcional**, chips + texto libre).
2. Áreas (rueda de la vida, sliders 1–10).
3. Elegir las 4 metas del año (tarjetas plantilla con color propio + "Otra").
4. Ordenar Q1→Q4 con cadena visual ("¿cuál facilita a las otras?").
5. **Identidad + WOOP** (2 tarjetas rápidas y opcionales con chips para tocar sin escribir): "Soy alguien que…" y obstáculo principal + plan *Si–Entonces*.
6. Métrica anticipada controlable para la meta activa (stepper +/− grande; aviso amable una vez si depende de terceros).
7. Ruta generada automáticamente (`generarRuta`) con vista previa en zigzag editable.
8. Tu mínimo en un día malo (TMV sugerido, 1 toque).
9. Hitos (máx. 3) para Q2–Q4 (opcionales) → cierre con animación Lottie → Hoy.
