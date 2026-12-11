# UX y Animaciones — Planificador 12S (v3.1 — Minimalismo visual + Retención tipo Duolingo/Fitness)

> **Prioridad absoluta:** reemplaza versiones anteriores. Regla #1: **menos es más — cortar el 80% del texto visible**. Si una frase explica cómo funciona la app, se borra de la pantalla y va dentro del botón **`?`**.

---

## 1. Pantalla `Hoy` (Inicio — 70% Apple Fitness / 30% Samsung Health)

**Paleta OLED de alto contraste (70% Apple Fitness + 30% Samsung Health):**
- Fondo principal **negro OLED `#000000`**, tarjetas/widgets **`#1C1C1E`** (`border-radius: 20px`, sin bordes gruesos, solo `1px solid rgba(255,255,255,0.06)` para máximo contraste entre widgets y fondo).
- Texto principal `#FFFFFF` (tipografía más fina y proporcionada: títulos `20–22px` semibold, subtítulos `12–13px` en `#9A9AA2`). **Prohibido** texto azul oscuro sobre gris oscuro y mayúsculas gritonas en botones.
- Colores vivos estilo Apple Fitness / Samsung Health **solo** en los anillos, los 3 indicadores y los estados activos (verde lima `#92E82A` / `#22C55E`, cian/azul `#00D4FF` / `#3B82F6`, coral/naranja `#FF375F` / `#FF9500`, más el color propio de cada meta).
- **Íconos SVG vectoriales limpios** (en circulitos con fondo de color tenue al 15%), reemplazando emojis toscos del sistema (`🔥`, `🎯`, `💼`).

**Estructura exacta de arriba a abajo:**
1. **Barra superior + Franja de 7 días:**
   - Encabezado limpio (`Hoy` + fecha corta discreta estilo Apple `VIE, 11 DIC` arriba) + íconos `+`, `?` y `⚙` a la derecha.
   - Franja de 7 días (`L M X J V S D` con número y puntitos de estado debajo; día seleccionado en píldora suave).
2. **Bloque Hero de 3 columnas (1 sola tarjeta `#1C1C1E`):**
   - **Izquierda (3 símbolos/puntos con color propio y dato compacto):**
     1. **Días activos consecutivos** (racha, ej. ícono llama en círculo naranja + `1 d`).
     2. **Progreso con las metas de la semana** (ícono semana en círculo verde + `40%`).
     3. **Progreso a la meta del trimestre** (ícono meta en círculo cian/azul + `12%`).
   - **Centro:** **Anillo SVG** (~104–116px, trazo grueso con `linearGradient`, puntas redondeadas y brillo suave `drop-shadow`, segmentado por color de meta) con `%` limpio en el centro.
   - **Derecha (las 3 actividades del día, compactas y tocables):**
     - Lista compacta de hasta 3 actividades diarias (símbolo pequeño + nombre corto en 1 línea con `ellipsis` para no ocupar espacio).
     - **Al tocar cualquiera se tacha o destilda en 1 toque** (con tachado suave + ícono verde al completar y micro-animación). Si hay menos de 3, muestra un botón compacto `+`.
     - *(En pantallas `<= 340px`, adaptar tamaño del anillo a `84px` o pasar las 3 actividades a una fila compacta debajo del anillo para que nunca se corte texto).*
3. **Tarjeta Heatmap de constancia (`#1C1C1E`):**
   - Matriz compacta **7 filas (L–D) × 14 semanas** de cuadraditos redondeados cuyo brillo crece según cumplimiento diario, con rango de fechas discreto arriba a la derecha.
4. **Tarjeta Roca en 1 sola fila compacta (estilo Samsung Health / Apple):**
   - Una fila limpia (`#1C1C1E`): ícono circular de la meta a la izquierda + título de la Roca (y chip breve `Tanda 1 interrumpida` si aplica) + **un único botón píldora `Empezar`** (o `Hecha`) a la derecha. Todo lo anterior cabe arriba del pliegue sin scroll.
5. **Lista limpia de Hábitos (debajo):**
   - Cada fila (`#1C1C1E`): ícono SVG circular a la izquierda + nombre capitalizado + botón cuadrado/circular redondeado `44×44px` con `✓` a la derecha. Tocar la fila abre *bottom sheet* con detalle (Si–Entonces, barra 66d, horario, Día difícil).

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
