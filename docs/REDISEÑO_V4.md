# Rediseño V4 — Arquitectura Real, Time Blocking, Checkpoints Libres y Diseño Azul-Noche

> **Prioridad absoluta:** corrige 4 errores conceptuales de V3 y define el diseño visual final basado en las referencias del usuario (`Gofit` para la intro y la maqueta azul-noche 2×2 para `Plan`).

---

## 1. Correcciones de modelo (lo que estaba mal y cómo debe ser)

1. **Una meta NUNCA es un hábito:**
   - `"Conseguir trabajo estable"` es una **Meta del trimestre**, jamás se crea como ítem en `Hábitos`. Los hábitos son rutinas concretas (ej. *Hidratación*, *Leer*, *Caminar*).
2. **Pomodoro = Time Blocking por horario (NO pertenece a ninguna tarea):**
   - El usuario define sus **Time Blocks** (ej. `09:00–11:00 Trabajo profundo`, `15:00–16:30 Estudio`) en la introducción o después en `Plan`.
   - En `Hoy`, **cuando la hora actual está dentro de un Time Block**, la tarjeta **`Constancia`** se reemplaza automáticamente por el **Pomodoro / Bloque activo** (muestra cuánto falta del bloque y no es editable mientras corre).
   - No está atado a una sola tarea: mientras corre el bloque (o al terminar) el usuario simplemente tilda las actividades que fue completando.
   - Fuera de horario de Time Block, `Hoy` muestra la tarjeta `Constancia` normal.
3. **Camino = Checkpoints libres del usuario (NO semanas automáticas de "39 CV web"):**
   - Eliminar la generación automática de `5 CV / 10 CV / 39 web` por semana.
   - El año se divide en **4 trimestres** y la ruta muestra **en qué parte del año estás, qué cumpliste y qué no**.
   - Dentro de cada meta trimestral, el camino está formado por **checkpoints / mini-metas libres** definidas por el usuario (sin depender de semanas fijas). Ejemplo: *Armar CV → Enviar CVs → Ir a entrevistas → Que me acepten → Mantenerme 3 semanas*. Cada checkpoint se tilda al completarse y el usuario puede agregar, editar o reordenar los suyos.
4. **Base de datos persistente sin pedir configuración cada vez:**
   - En servidor local (`localhost`), si no hay `SYNC_TOKEN` configurado en el cliente o si se entra desde `localhost`, persistir automáticamente en `data/db.json` (sin bloquear la primera carga ni volver a pedir la introducción una vez completada). Mantener `SYNC_TOKEN` opcional para sincronización remota.
5. **Lenguaje humano, cero jerga innecesaria:**
   - Eliminar de la UI cotidiana términos artificiales o técnicos: `Roca`, `Tanda`, `Pretemporada`, `TMV`, `WOOP`, `S10 · Q4`, `PasoRuta`.
   - Usar lenguaje natural: **Hoy**, **Bloque de foco**, **Actividades de hoy**, **Hábitos**, **Checkpoints**, **Plan**.

---

## 2. Arquitectura de las 5 vistas (roles claros, sin duplicación)

- **Intro (solo la primera vez, editable luego desde `Plan`) — estilo `Gofit`:**
  - Tarjetas interactivas paso a paso, pantalla completa, agradables y visuales (1 pregunta por pantalla, ruedas numéricas / selectores de horario / tarjetas seleccionables full-width, botones píldora abajo):
    1. Quién sos y tu enfoque del año (breve, opcional).
    2. Tus **horarios y Time Blocks** (ej. mañana / tarde, hora inicio–fin).
    3. Tus **4 metas del año** (una por trimestre, con ícono y color propio).
    4. Tus **checkpoints** propios para la meta del trimestre actual (lista editable simple, sin semanas fijas).
    5. Tus **3 actividades principales** para arrancar esta semana (hasta el domingo) + hábitos diarios opcionales.
  - Al terminar, todo se guarda en el servidor y pasa directo a `Hoy`.

- **`Hoy` (solo progreso de hoy y qué hacer hoy — nada más):**
  1. Encabezado limpio (`VIE, 11 DIC` + `Hoy`) y a la derecha `+`, `?` (discreto, `32×32px`), `⚙`.
  2. Franja de 7 días (`L–D`).
  3. **Hero de 3 columnas:** izquierda = 3 indicadores con ícono SVG circular (racha consecutiva, progreso semanal, progreso trimestral); centro = anillo SVG segmentado por color con brillo suave; derecha = las 3 actividades del día compactas y tocables para tachar/destildar.
  4. **Tarjeta central dinámica:** si estás dentro de un **Time Block** → **Pomodoro / Bloque de foco activo** (no editable durante el bloque); si estás fuera de horario → **Heatmap `Constancia`**.
  5. **Debajo:** las **3 actividades principales del día** (definidas en la intro o el domingo) y tus **hábitos reales** (filas limpias: ícono + nombre + `✓`).

- **`Plan` (resumen visual del plan — basado en la maqueta azul-noche 2×2):**
  1. Tarjeta superior `PLAN ANUAL`: anillo de progreso + frase del año + barras de **Áreas de Vida** con íconos finos y puntaje `x/10`.
  2. Debajo: **grilla 2×2 de tarjetas** para las 4 metas trimestrales (`Q1`, `Q2`, `Q3`, `Q4`), cada una con su ícono en cajita de color tenue, título y `%` abajo.
  3. **Abajo de todo:** un botón limpio y claro **`Editar mi plan y configuración`** (que permite modificar cualquier sección de la introducción: horarios/Time Blocks, metas, checkpoints, áreas, hábitos). También acceso a la agenda del domingo cuando corresponde.

- **`Semana`, `Trimestre` y `Año` (vistas de progreso puro + redirección a editar):**
  - Muestran únicamente el **progreso visual** de ese horizonte (sin formularios incrustados ni texto técnico):
    - `Semana`: cumplimiento de los 7 días, avance de las actividades de la semana y 7 círculos claros por hábito.
    - `Trimestre`: los 3 meses con diseño pulido (no cajas crudas) + la **ruta de checkpoints libres** del usuario hasta la meta final.
    - `Año`: dónde estás en los 4 trimestres del año, qué cumpliste y qué falta.
  - Cada una incluye un botón discreto **`Editar`** que redirige directo a esa sección dentro de `Plan`.

---

## 3. Estética visual y tipografía (descansada para la vista)

- **Prohibido el negro puro `#000000`** (daña la vista y se ve crudo).
- **Paleta azul-noche elegante** (como la maqueta de `Plan` del usuario):
  - Fondo: gradiente muy sutil `#0B101B` → `#0F172A`.
  - Tarjetas: `#151E2E` (o `rgba(255, 255, 255, 0.045)`) con borde fino `1px solid rgba(255, 255, 255, 0.08)` y brillo superior sutil `inset 0 1px 0 rgba(255, 255, 255, 0.05)`.
  - Texto principal `#F1F5F9`, secundario `#94A3B8`.
  - Colores de acento limpios y diferenciados por meta (azul `#3B82F6`, ámbar `#F59E0B`, violeta `#8B5CF6`, rosa `#EC4899`, verde éxito `#10B981`).
- **Tipografía real:** importar **`Plus Jakarta Sans`** (pesos 400, 500, 600, 700, 800) vía `<link>` en `index.html` con fallback a `Inter, system-ui, sans-serif`, aplicando buena jerarquía (títulos `22px` semibold, cards `15px` medium, etiquetas `12px` uppercase con `letter-spacing: 0.06em`).
- **Controles refinados:** botón `?` circular y discreto (`32×32px`), barra inferior sin borde azul rectangular en click (`:focus-visible` únicamente), sin desbordes a `320px`.
