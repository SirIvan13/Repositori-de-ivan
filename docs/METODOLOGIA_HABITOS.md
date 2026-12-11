# Metodología de Hábitos y Desarrollo Personal — Planificador 12S (v2.0 — Acordada)

> **Regla de oro de integración:** *ninguna técnica agrega pantallas innecesarias ni formularios largos.* Cada una aparece justo en el momento en que sirve (asistente, Hoy, al marcar, cierre nocturno, domingo), con ≤ 1 toque. Todas las explicaciones largas van en el botón **`?`** de cada pantalla.
>
> **Ética del enganche:** el éxito es que el hábito se vuelva automático, no pasar más tiempo en la app. Sin culpa, sin rojo para fallos, sin XP ni niveles de jueguito.

---

## 1. Qué ENTRA (aprobado por el usuario)

### 1.1 Identidad y anticipación de obstáculos (Asistente + Hoy)
- **Hábitos basados en identidad (*Atomic Habits*):** cada meta define opcionalmente `"Soy alguien que…"` (chips en el asistente). Al marcar tareas/hábitos vinculados, se muestra **"+1 voto"** para esa identidad y su total de votos.
- **WOOP / pre-mortem (Oettingen / Klein):** tarjeta rápida opcional en el asistente: obstáculo interno principal (chips: *"me da vergüenza"*, *"lo postergo"*, *"me canso"*) → plan *Si–Entonces* de obstáculo. Ese plan aparece en el momento exacto en que se marca un fallo o se activa Día difícil.
- **5 porqués (ya en V3):** se muestran solo en Día difícil o tras fallar, nunca como pared de texto.

### 1.2 Formación y automatización de hábitos
- **Anclaje (*Si–Entonces*) + hábito previo + Tu mínimo (TMV):** ya en V3.
- **Barra de automatización de 66 días (Lally et al., 2010):** cada hábito muestra su avance `díasCumplidos / 66`. Al llegar a 66 días, el hábito **se gradúa** (celebración Lottie) y pasa a modo mantenimiento (se muestra plegado).
- **"Prepará mañana" (diseño del entorno):** después de la hora de corte (ej. 20:00), en el cierre del día aparece un checklist de 1–3 ítems rápidos para dejar listo el entorno del día siguiente.
- **"Nunca falles dos veces" + día de rebote:** racha flexible (1 día de gracia por semana). Tras un fallo aislado, mensaje neutro (*"Un día no rompe nada. Mañana volvés."*) y el día siguiente se destaca como **día de rebote**.

### 1.3 Progreso y recompensa sobria (SIN XP, SIN niveles, SIN insignias extra)
- **Progreso real visible:** anillos segmentados por color de meta (sin mezclar colores), camino progresivo en zigzag, barra de 66 días y planilla mensual con los 3 colores brillando según cumplimiento.
- **Racha flexible + récords personales:** solo comparación con uno mismo (*mejor semana*, *racha más larga*, *más unidades en un día*). Al superar un récord: celebración Lottie.
- **Gradiente de meta y progreso dotado:** destacar *"¡Te faltan N!"* cuando queda ≤ 20%; el camino arranca con el paso 0 ("Plan armado") ya completo.

### 1.4 Ejecución: Bloque de foco irrepetible (Deep Work para la Roca)
- En la Tarea Roca, botón **"Empezar Roca"** → inicia un **bloque de tiempo bloqueado** (25 o 50 min, configurable) en vista limpia a pantalla completa.
- **Regla estricta de integridad del bloque:** si el usuario sale/se distrae y no completa ese bloque, **ese bloque no se recupera** (queda registrado como interrumpido/no completado en el historial del día). El usuario puede iniciar **otra tanda nueva** más tarde, pero queda claro que es una tanda distinta, no la original.
- Al terminar el tiempo sin interrupción → pregunta `"¿Completaste la Roca?"` (1 toque) → celebración.

### 1.5 Cierre del día (después de la hora de corte — ultra visual, solo íconos)
Al llegar la hora de corte configurada (ej. 20:00), `Hoy` entra en modo noche suave y muestra el **Cierre del día**:
1. **Ánimo y energía** en 1 toque (solo íconos: 5 caras de ánimo + 3 niveles de batería/energía).
2. **Ritual antes de dormir** en 1 toque, **solo íconos** (selección simple o múltiple, con opción "Nada"):
   - **Meditar**
   - **Journaling**
   - **Lectura**
   - **Nada**
   *(La descripción de cada ícono y por qué sirve va dentro del botón `?` de la pantalla, nunca como texto suelto).*
3. **"Prepará mañana"** (1–3 checks rápidos de entorno) y captura rápida de pendientes sueltos al Inbox para despejar la cabeza (efecto Zeigarnik).
4. Los datos de ánimo, energía y ritual nocturno alimentan **1 insight simple** en la agenda del domingo a partir de la semana 3 (ej. *"Los días con energía alta cumpliste 85% vs 40%"*).

### 1.6 Notificaciones (NLM + hábitos en horario pactado)
Reemplaza `RN007` (actualizar SRS a v3.2):
1. **3 avisos clave de NLM** (todos configurables y desactivables en Ajustes):
   - Inicio del bloque de trabajo profundo matutino (Roca).
   - Hora de corte al final de la tarde (cierre del día).
   - Revisión semanal del domingo (y checkpoint del miércoles si está activo).
2. **Notificaciones de hábitos en horario pactado** (opcional por hábito, ej. leer 21:30, tomar agua 11:00, caminar 18:00):
   - **Poco intrusivas** (`silent: true` / tono suave, `renotify: false`).
   - **Aparece una sola vez** por día salvo que el usuario la **posponga** (ej. +15 min o +30 min).
   - **Check directo:** en Android/Chrome, botones de acción en la notificación (`Hecho` / `Posponer`) manejados por el Service Worker (`sw.js`) contra el servidor; en iOS (donde Web Push no soporta botones), tocar la notificación abre directo ese hábito para marcarlo en 1 toque.

---

## 2. Qué queda AFUERA explícitamente
- ❌ Mascota / personaje animado.
- ❌ Puntos XP, niveles de identidad de jueguito e insignias/medallas coleccionables.
- ❌ Firma de compromiso (mantener apretado 2 s).
- ❌ Compartir imagen de la semana.
- ❌ *Temptation bundling*.
- ❌ Sonidos activados por defecto, rojo para fallos, mensajes de culpa.

---

## 3. Modelo de datos y funciones puras nuevas (LWW en `sync.js` + `reglas.js`)
- `MetaTrimestral`: + `identidad` (string), `woop` `{ obstaculo, planSiEntonces }`.
- `Habito`: + `diasCumplidosTotal` (derivado o acumulado), `graduadoEn` (fecha ISO | null), `horaRecordatorio` (`HH:MM` | null), `pospuestoHasta` (timestamp | null).
- `RegistroDia`: + `animo` (1–5 | null), `energia` (1–3 | null), `ritualNocturno` (`'meditar' | 'journaling' | 'lectura' | 'nada'` o array sin mezclar `'nada'`), `preparadoManana` (`{ texto, hecho }[]`), `bloquesFoco` (`{ id, inicio, duracionMin, estado: 'en_curso' | 'completado' | 'interrumpido', tanda }[]`).
- `ConfigNotificaciones`: `{ bloqueRoca: { activo, hora }, horaCorte: { activo, hora }, domingo: { activo, hora } }`.
- Funciones puras en `reglas.js` (con tests):
  - `segmentosAnilloPorMeta({ metas, tareas, habitos, pasos })` → segmentos `{ metaId, color, porcentaje }` sin mezclar colores.
  - `intensidadMensualDia({ metas, tareasDia, habitosDia })` → hasta 3 colores con brillo `0..1`.
  - `progresoAutomatizacion(habito, registrosHabito)` → `{ dias, objetivo: 66, porcentaje, graduado }`.
  - `iniciarBloqueFoco / interrumpirBloqueFoco / completarBloqueFoco` (garantiza que un bloque interrumpido **no** se puede reanudar/recuperar; una nueva tanda crea `tanda + 1`).
  - `debeDispararNotificaciones({ config, habitos, registrosHoy, ahora, timezone })` → lista de avisos a enviar (NLM + hábitos respetando 1 vez o pospuesto).
  - `calcularRecordsPersonales({ cierresSemanales, registrosDias, tareas })`.
  - `insightSemanal({ registrosDias, cierresSemanales })`.
