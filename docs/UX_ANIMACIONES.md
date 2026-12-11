# UX y Animaciones — Planificador 12S (estilo Duolingo)

> **Prioridad:** este documento **reemplaza** las reglas de animación y estilo de `ESPECIFICACION_V3.md` donde choquen ("sin transparencias", "animación calmada ~1.5 s"). Se mantiene: sin librerías, una columna, toques ≥ 44px, contraste ≥ 4.5:1, claro/oscuro, `prefers-reduced-motion`.

## 0. Visión y dirección de arte (leer primero)

**Qué es esta app:** un entrenador personal de bolsillo que piensa por mí. La abro y en 3 segundos sé qué hacer **ahora**. Detrás hay un plan completo (año → trimestre → semana → día), pero nunca lo veo todo junto: cada pantalla muestra solo lo que importa en ese momento. Usarla tiene que sentirse como jugar a **Duolingo**: todo se mueve, todo responde, cada avance se celebra y nada me agobia. **No es un gestor de tareas ni un formulario.**

**Cada pantalla responde UNA pregunta (y nada más):**
| Pantalla | Pregunta | Protagonista visual |
|---|---|---|
| Hoy | ¿Qué hago ahora? | La Roca, enorme, con un botón para completarla |
| Semana | ¿Voy bien esta semana? | 7 días con su estado + 3 barras de objetivos |
| Trimestre | ¿Cuánto me falta para la meta? | 3 anillos + el camino en zigzag |
| Año | ¿Hacia dónde voy? | La cadena de 4 metas con su color |
| Plan | ¿Qué tengo que decidir? | El asistente o la agenda, una pregunta por pantalla |

**Referencias (imitar la sensación, no copiar):** Duolingo (ruta, racha, mascota, celebraciones, botones 3D), anillos de Apple Fitness, Headspace (formas redondeadas y amables), Things 3 (claridad y aire), Linear (transiciones suaves).

**PROHIBIDO (aspecto "programa del 2010"):**
- Formularios con varios campos a la vista, `<select>` nativos para elegir opciones, `alert()` / `confirm()` / `prompt()`.
- Tablas, listas apretadas, bordes grises de 1px en todo, todo del mismo tamaño y peso.
- Botones planos rectangulares genéricos, sombras duras, gradientes viejos.
- Párrafos explicativos; textos de más de 2 líneas en una tarjeta.
- Modales centrados (usar *bottom sheets* que suben desde abajo).
- Pantallas vacías con solo "No hay datos" (siempre ilustración o mascota + 1 botón de acción).
- Layout de escritorio encogido: se diseña para el celular (390×844) primero.

**SÍ:**
- **Una sola cosa protagonista por pantalla**, grande; el resto, secundario y más chico.
- Tarjetas grandes y redondeadas (radio 20–28px), mucho aire (escala 4/8/16/24/32), sombras suaves.
- **Números clave gigantes** (40–56px, peso 800): progreso, racha, "6/10".
- **Cada meta tiene su color e ícono** y se repiten en toda la app (ej. Trabajo azul, Gym naranja, Inglés violeta, Pareja rosa). Así reconozco una meta sin leer.
- Tipografía redondeada del sistema (`ui-rounded, "SF Pro Rounded", system-ui`), títulos en peso 800, jerarquía clara.
- Gestos: deslizar una tarea para marcarla hecha, mantener apretado para moverla, deslizar entre pestañas.
- Textos cortos, cálidos, en **voseo rioplatense**: "¡Bien ahí! 6 de 10 CV", "Hoy toca: enviar 4 CV", "Día difícil: con 1 CV alcanza".
- Placeholders de carga (*skeletons*) en lugar de pantallas en blanco.

**Pruebas de calidad para cada pantalla (si alguna falla, se rehace):**
1. **Prueba de los 3 segundos:** ¿se entiende qué hacer sin leer?
2. **Prueba del toque:** ¿cada elemento tocable responde visualmente?
3. **Prueba del agobio:** ¿hay ≤ 5 bloques visibles sin hacer scroll en Hoy?
4. **Prueba del 2010:** ¿hay algo de la lista PROHIBIDO?
5. **Prueba del celular:** ¿se ve bien a 320px y a 390px, en claro y en oscuro?

## 1. Principios
1. **Todo responde al toque en < 100 ms** con algo visual (rebote, brillo, color). Nada cambia de golpe.
2. **Cero formularios largos.** Una pregunta por pantalla, con opciones para tocar (chips, tarjetas, deslizadores, botones +/−) y texto libre solo como alternativa.
3. **La app propone, el usuario corrige.** Cada campo trae una sugerencia precargada; aceptar = 1 toque.
4. **Nunca reprocha.** Fallos y atrasos en tono neutro; los logros se celebran.
5. **Guardado automático** en cada paso; se puede salir y retomar.

## 2. Asistente "Armar mi año" (meta: ≤ 3 minutos)
Pantalla completa, barra de progreso animada arriba, botón grande "Continuar" abajo, "Saltar" en los pasos opcionales, transición deslizante entre preguntas.

| # | Pregunta | Cómo se ingresa | Sugerencia precargada / ejemplo |
|---|---|---|---|
| 1 | "¿Cómo querés que sea tu año?" (misión, **opcional**) | Chips + texto libre | "Progresar y volverme responsable", "Tener estabilidad", "Cuidarme más" |
| 2 | "¿Cómo estás hoy en cada área?" | Rueda de la vida con deslizadores 1–10 y emoji por área (trabajo, salud, relaciones; + opcionales) | 5 en todas |
| 3 | "Elegí tus 4 metas del año" | Tarjetas plantilla (Trabajo, Gym, Inglés, Pareja, Estudio, Ahorro, Mudanza…) + "Otra" | — |
| 4 | "¿En qué orden? Primero la que facilita a las otras" | Arrastrar las 4 tarjetas a casillas Q1→Q4; se dibuja una **cadena visual** con un "porque" opcional entre eslabones | Ej.: Trabajo → (pago el) Gym → (con lo que sobra) Inglés → (mientras estudio) Pareja |
| 5 | Por la meta de Q1: "¿Qué vas a medir?" | Plantillas de métrica según el tipo de meta + stepper +/− grande para la cantidad | Trabajo: "CV enviados" (10/semana), "Postulaciones", "Entrevistas realizadas" |
| 6 | "Así se ve tu camino" | **Ruta generada automáticamente** (ver §3) con vista previa tipo Duolingo; tocar un nodo para editarlo; deslizadores "arranco con" / "subo por semana" / "agrego variante desde la semana" | 5 → +5/semana, variante presencial desde S4, evento "Entrevista" con submetas |
| 7 | "¿Cuál es tu mínimo en un día malo?" (TMV) | Sugerencia = 1 unidad de la métrica, editable | "Enviar 1 CV por internet" |
| 8 | Metas Q2–Q4 | Solo 3 hitos por meta (uno por mes), con sugerencias por plantilla, todo opcional | Gym: "inscribirme", "ir 3×/sem", "rutina fija" |
| 9 | Final | Celebración + mascota festejando + "Tu año está listo" → va a Hoy | — |

> **Nota de métrica:** si el usuario elige una métrica que no depende solo de él (ej. "entrevistas 1 por día"), mostrar un aviso amable una sola vez: *"Las entrevistas dependen de otros. ¿Querés medir postulaciones y dejar las entrevistas como resultado?"* con [Sí, cambiar] [No, dejar así].

## 3. Generador de ruta (función pura, con tests)
`generarRuta({ metaId, unidad, inicio, incremento, tope, semanaVariante, variantes, eventos, semanaPreparacion })` → lista de `PasoRuta` S1–S12 válida según RN003.
- S1 opcional de preparación (ej. "Armar CV").
- Cantidad semanal: `min(tope, inicio + incremento × (n − 1))`.
- Desde `semanaVariante`, el paso se parte en variantes (ej. "3 presenciales + 10 web").
- `eventos` (ej. Entrevista con submetas) se agregan como `tipo: 'evento'`.
- El resultado se muestra como vista previa y **solo se guarda al confirmar**.

## 4. Animaciones (sin librerías: CSS, Web Animations API, View Transitions API con fallback)
| Elemento | Animación |
|---|---|
| **Cambio de pestaña** | Deslizamiento horizontal según dirección (Plan ← Hoy → Semana → Trimestre → Año), ~250 ms; también con gesto de deslizar. View Transitions si está disponible. |
| **Entrada de pantalla** | Tarjetas aparecen escalonadas (fade + subida 8px, 40 ms entre cada una). |
| **Botones** | Estilo "3D" con borde inferior 4px más oscuro; al presionar baja 4px y pierde el borde; brillo diagonal sutil en botones principales. |
| **Marcar hecho** | Casillero rebota (0.8 → 1.15 → 1), la tilde se dibuja (stroke-dashoffset), 6–8 partículas pequeñas, vibración 10 ms (`navigator.vibrate` si existe). Desmarcar: animación inversa corta. |
| **Anillos y barras** | Se llenan animadamente; los números suben contando (count-up). Al llegar a 100%: pulso + cambio a verde. |
| **Racha** | Llama SVG con parpadeo continuo suave; al sumar +1 la llama salta y el número gira como contador. Día de gracia usado: ícono de escudo. |
| **Completar la Roca / el día** | Celebración (confeti propio en canvas, ~1 s) + frase positiva + mascota festeja. |
| **Ruta (Trimestre)** | Nodos en zigzag tipo Duolingo; el nodo actual pulsa; al completar un paso el nodo se rellena y un indicador avanza al siguiente. Pasos movidos: borde punteado. |
| **Mascota** | Personaje SVG simple propio, 4 estados animados con CSS: saluda (mañana), festeja (logros), da ánimo (día difícil/atraso), duerme (noche). Aparece en Hoy, asistente, agenda del domingo y celebraciones. Nunca reprocha. |
| **Cierre de semana** | Anillo que se completa + mascota festeja + resumen; mismo festejo con cualquier puntaje (mensaje distinto, siempre positivo). |
| **Propuestas del motor** | Tarjeta que entra deslizando desde abajo; aceptar/descartar la saca con animación. |
| **FAB "+" (Inbox)** | Rota a "×" al abrir; el ítem capturado "vuela" hacia el ícono de Inbox. |
| **Sonidos** | Cortos y opcionales (Web Audio), **desactivados por defecto**, toggle en Ajustes. |

**Reglas técnicas:**
- Animar solo `transform` y `opacity` (60 fps en un celular de gama media). Se permite `opacity` en animaciones (anula "sin transparencias" solo para movimiento).
- Duraciones: micro 120–200 ms, transiciones 250–350 ms, celebraciones ≤ 1.2 s. Curvas con rebote (`cubic-bezier(.34,1.56,.64,1)`) en confirmaciones.
- `prefers-reduced-motion` o toggle "Animaciones: reducidas" en Ajustes → solo fades cortos, sin confeti ni vibración.
- Toda la lógica de "qué celebrar" sale de funciones puras (ej. `eventosCelebracion(estadoAntes, estadoDespues)`), la UI solo anima.

## 5. Paleta
Más color, estilo Duolingo, conservando contraste ≥ 4.5:1 para texto: verde éxito (hecho/cumplido), naranja (racha/llama), azul (acento/navegación), amarillo suave (celebración), gris neutro (fallado, nunca rojo). Mantener variantes claro/oscuro.

## 6. Datos de ejemplo (para placeholders, tests y modo demo)
- Misión: "Progresar y volverme responsable".
- Q1 Trabajo (métrica: CV enviados, 10/semana; TMV: enviar 1 CV por internet; evento: Entrevista con submetas) → Q2 Gym (lo pago con el trabajo) → Q3 Inglés (con lo que sobra) → Q4 Pareja (mientras estudio inglés).
- Botón "Probar con datos de ejemplo" en el asistente (carga esto sin sincronizarlo hasta confirmar).
