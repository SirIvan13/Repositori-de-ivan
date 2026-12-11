# UX y Animaciones — Planificador 12S (v2.0 — Acordada con el usuario)

> **Prioridad:** este documento **reemplaza** las reglas previas de estilo y animación de `ESPECIFICACION_V3.md` y la v1 de este archivo. Mantiene: una columna en móvil, toques ≥ 44px, contraste ≥ 4.5:1, claro/oscuro, `prefers-reduced-motion`.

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
