# Metodología de Hábitos y Desarrollo Personal — Planificador 12S

> **Objetivo:** que la app sea "adictiva en el buen sentido": que den ganas de abrirla, que no canse a la vista y que cada mecanismo esté respaldado por evidencia de formación de hábitos y logro de metas.
>
> **Regla de oro de integración:** *ninguna técnica agrega una pantalla, un menú ni un formulario.* Cada una aparece **justo en el momento en que sirve** (asistente, Hoy, al marcar, al fallar, domingo), en ≤ 1 toque, y casi siempre como sugerencia precargada. Si una técnica no se puede integrar así, queda afuera.
>
> **Ética del enganche:** el éxito no es usar más la app, sino que el hábito se vuelva automático. Por eso: sin culpa, sin rachas punitivas, sin scroll infinito, notificaciones mínimas, y los hábitos automatizados "se gradúan" y piden menos atención.

---

## 1. El ciclo que la app tiene que cerrar todos los días
Modelo de enganche (Eyal, *Hooked*) + ciclo del hábito (Duhigg / Clear) aplicados a metas propias:

```mermaid
flowchart LR
  A["Disparador<br/>rutina existente + 1 aviso"] --> B["Acción mínima<br/>1 toque / TMV"]
  B --> C["Recompensa inmediata<br/>animación + voto de identidad"]
  C --> D["Inversión<br/>racha, camino, nivel, plan del domingo"]
  D --> A
```

## 2. Catálogo de técnicas → mecanismo en la app

Prioridad: **A** = integrar ya (alto impacto, bajo costo) · **B** = siguiente tanda · **C** = cuando el resto funcione.
"Ya" = la spec V3 ya lo cubre (solo verificar que se sienta bien).

### 2.1 Identidad y motivación (el "por qué")
| Técnica | Evidencia / fuente | Cómo aparece en la app | Momento | Prior. |
|---|---|---|---|---|
| **Hábitos basados en identidad** | Clear, *Atomic Habits* | Cada meta define "Soy alguien que…" (sugerido: "Soy alguien responsable que busca trabajo todos los días"). Cada check muestra **"+1 voto"** para esa identidad y un contador de votos por identidad. | Asistente; al marcar | **A** |
| **Propósito / 5 porqués** | Teoría de la Autodeterminación (Deci & Ryan) | Los porqués se muestran **solo** en Día difícil y al fallar 2 días: "Acordate por qué: …". | Día difícil | Ya → **A** (mostrar) |
| **WOOP / contraste mental** | Oettingen (contraste mental + intenciones de implementación) | En el asistente, por meta, 4 tarjetas rápidas: Deseo → Mejor resultado → **Obstáculo interno principal** (chips: "me da vergüenza", "lo postergo", "me canso") → Plan *Si–Entonces*. | Asistente | **A** |
| **Pre-mortem** | Klein (2007) | Fusionado con WOOP: "Imaginá que en 3 meses no lo lograste, ¿qué pasó?" → genera 1–2 planes *Si–Entonces* de obstáculo. | Asistente | **A** (dentro de WOOP) |
| **Dispositivo de compromiso** | Ariely; Rogers, Milkman et al. | Al final del asistente: **"Firmá tu compromiso"** (mantener apretado 2 s → animación de sello). Opcional: compartir la tarjeta del compromiso. | Fin del asistente | **B** |
| **Compañero de responsabilidad** | Harkin et al. (2016): el monitoreo informado públicamente potencia el efecto | El domingo, botón "Compartir mi semana": genera una imagen linda (anillo + racha) para mandar por WhatsApp. Sin cuentas ni red social. | Agenda del domingo | **B** |

### 2.2 Formación del hábito (el "cómo")
| Técnica | Evidencia / fuente | Cómo aparece en la app | Momento | Prior. |
|---|---|---|---|---|
| **Intenciones de implementación (*Si–Entonces*)** | Gollwitzer & Sheeran (2006), meta-análisis | Ya: regla en cada hábito. Agregar *Si–Entonces* de **obstáculo** (de WOOP) que aparece cuando se marca "no hecho". | Hábitos; al fallar | Ya + **A** |
| **Anclaje / *habit stacking*** | Fogg (*Tiny Habits*), Clear | Ya: disparador de rutina existente. Chips sugeridos: "después del café", "al volver a casa", "después de cenar". | Asistente / editar hábito | Ya |
| **Hábito mínimo / regla de 2 minutos / TMV** | Fogg; Clear | Ya: versión mínima. Botón "Día difícil" → solo TMV y cuenta igual. | Hoy | Ya |
| **Diseño del entorno** | Clear (hacerlo obvio/fácil); Wood (*Good Habits, Bad Habits*) | "Hábito previo" (ya) + a la noche, tarjeta **"Prepará mañana"** con checklist de 1–3 ítems (ej. "CV abierto en la compu", "ropa del gym lista"). | Hoy, después de las 20 | **A** |
| **Automaticidad (~66 días en promedio, rango 18–254)** | Lally et al. (2010) | Cada hábito muestra una **barra de automatización** (días cumplidos/66) en vez de solo racha. Al llegar: **"Hábito graduado"** con celebración grande; pasa a modo mantenimiento (se muestra plegado). | Hoy, Semana | **A** |
| **No romper la cadena + "nunca falles dos veces"** | Seinfeld (popular); Clear; Lally: un fallo aislado no afecta la automaticidad | Ya: racha flexible con día de gracia. Agregar mensaje tras un fallo: "Un día no rompe nada. Lo importante es mañana." y destacar el día siguiente como **"día de rebote"** con recompensa extra. | Al día siguiente de un fallo | **A** |
| ***Temptation bundling*** | Milkman, Minson & Volpp (2014) | En cada hábito, campo opcional con chips: "Solo me permito ___ mientras lo hago" (ej. "mi podcast favorito mientras camino a dejar CVs"). Se muestra junto al hábito. | Editar hábito | **B** |
| **Variabilidad y sobrecarga progresiva** | Idea del usuario + principio de entrenamiento progresivo | Ya: variantes (web/presencial) y motor adaptativo que propone subir o bajar. | Ruta; propuestas | Ya |

### 2.3 Progreso y recompensa (el "quiero volver")
| Técnica | Evidencia / fuente | Cómo aparece en la app | Momento | Prior. |
|---|---|---|---|---|
| **Celebración inmediata** | Fogg ("*shine*"): la emoción positiva al terminar fija el hábito | Animación al marcar (ver UX_ANIMACIONES §4), siempre en < 100 ms. | Al marcar | **A** |
| **Recompensa variable** | Skinner (refuerzo de razón variable); Eyal | Frases de celebración rotativas (pool de 30+) y, cada tanto, **sorpresa** (mascota con animación especial, confeti dorado, "logro secreto"). Nunca predecible al 100%. | Al marcar / al cerrar el día | **A** |
| **Puntos y niveles (XP)** | Gamificación (Deterding et al.; Octalysis de Chou) | XP por acción (Roca 30, tarea 10, hábito 10, TMV 10, cierre semanal 50). **Niveles de identidad** con nombres ("Aprendiz responsable" → "Imparable"). Solo sube, nunca baja. | Encabezado de Hoy; celebraciones | **A** |
| **Logros / insignias** | Gamificación; *goal setting* (Locke & Latham) | 20–30 logros (primer CV, 7 días de racha, primer hábito graduado, primera entrevista, semana perfecta, volver después de un fallo…). Colección en Año. | Al desbloquearse | **B** |
| **Gradiente de meta** | Hull; Kivetz, Urminsky & Zheng (2006): el esfuerzo aumenta cerca del final | Barras y anillos que destacan "¡Te faltan 2!" cuando quedan ≤ 20%. | Hoy, Semana | **A** |
| **Progreso dotado** | Nunes & Drèze (2006) | La ruta arranca con el paso 0 "Armé mi plan" ya completado; el anillo del trimestre nunca empieza vacío. | Fin del asistente | **A** |
| **Récords personales** | Comparación con uno mismo (sin ranking social) | "Mejor semana", "racha más larga", "más CV en un día"; al superarlos, celebración especial. | Semana, Año | **B** |
| **Misiones semanales** | Duolingo *quests* | 1 misión extra opcional por semana derivada del plan (ej. "Entregá 1 CV presencial antes del miércoles") con recompensa de XP. | Hoy (si existe) | **C** |
| **Protector de racha ganable** | Duolingo *streak freeze*; aversión a la pérdida (Kahneman & Tversky) | Además del día de gracia, se gana 1 protector extra cada 7 días cumplidos (máx. 2 guardados). | Automático | **C** |

### 2.4 Ejecución y foco (el "hacerlo de verdad")
| Técnica | Evidencia / fuente | Cómo aparece en la app | Momento | Prior. |
|---|---|---|---|---|
| **Tarea Roca / *Eat the frog* / Pareto** | Tracy; Pareto; Keller (*The ONE Thing*) | Ya: Highlight = Roca, a primera hora. | Hoy, mañana | Ya |
| **Bloque de trabajo profundo** | Newport (*Deep Work*) | Botón **"Empezar Roca"** → temporizador de foco a pantalla completa (25/50 min, con la mascota "concentrada") y "¿Terminaste?" al final. | Hoy | **B** |
| **Agrupación por lotes de tareas secundarias** | NLM / Newport (*shallow work*) | Ya (V3.1): bloque tarde. | Hoy, tarde | Ya |
| **Hora de corte (Parkinson + Zeigarnik)** | Parkinson; Zeigarnik | Hora de corte configurable: a partir de ahí Hoy pasa a **"Cierre del día"** (marcar lo que quedó, "Prepará mañana", anotar lo pendiente en el Inbox para sacarlo de la cabeza). | Hoy, noche | **A** (sin notificación nueva) |
| **Indicadores anticipados + marcador visible** | McChesney et al. (*4DX*); Moran (*12 Week Year*) | Ya: métrica anticipada y puntaje semanal. | Semana, Trimestre | Ya |
| **Recordatorios mínimos y con contexto** | Stawarz et al. (2015): los recordatorios ayudan a cumplir pero no generan automaticidad; los disparadores de rutina sí | Ya: 1 notificación por día. v2: aviso antes del bloque Roca y de la hora de corte, siempre desactivables. | Notificaciones | Ya / v2 |

### 2.5 Reflexión y ajuste (el "aprender")
| Técnica | Evidencia / fuente | Cómo aparece en la app | Momento | Prior. |
|---|---|---|---|---|
| **Revisión semanal** | Allen (GTD); Moran (*12 Week Year*) | Ya: agenda del domingo. | Domingo | Ya |
| **Autocompasión después de fallar** | Neff; Breines & Chen (2012): la autocompasión aumenta la motivación para mejorar | Todo mensaje post-fallo es amable + una acción concreta pequeña. Nunca "fallaste" ni rojo. | Al fallar | Ya → verificar textos |
| **Registro de ánimo y energía** | Automonitoreo (Harkin et al., 2016); gestión de energía (Loehr & Schwartz) | Al cerrar el día, 1 toque: emoji de ánimo (5 opciones) + energía (3 opciones). | Cierre del día | **B** |
| **Insights personales** | Automonitoreo + retroalimentación | Desde la semana 3: 1 dato simple por semana en la agenda del domingo (ej. "Los días con energía alta cumpliste 85% vs 40%"). Función pura de correlación simple. | Domingo | **C** |
| **Efecto "nuevo comienzo"** | Dai, Milkman & Riis (2014) | Lunes, día 1 del mes, inicio de trimestre y después de un fallo: tarjeta "Nuevo comienzo" con 1 toque para reafirmar la Roca de la semana. | Esas fechas | **A** |
| **Gratitud / 3 cosas buenas** | Seligman et al. (2005) | Opcional en el cierre del día, 1 línea "Algo bueno de hoy". Desactivado por defecto. | Cierre del día | **C** |

---

## 3. Anti-fatiga visual (para que no canse)
1. **Base calma, color con significado:** fondos neutros; el color fuerte aparece solo para metas (su color), logros y acciones principales.
2. **Celebraciones con dosis:** micro-animaciones siempre; celebración grande solo para Roca, día cumplido, récords, hábito graduado y cierre semanal (máx. ~3 por día).
3. **Nada parpadea sin motivo:** solo laten la llama de la racha y el nodo actual de la ruta.
4. **Modo noche automático** después de la hora de corte: menos brillo y menos movimiento.
5. **Sin numeritos rojos de pendientes ni contadores que griten.** El Inbox muestra un punto discreto, no un número.
6. **Densidad máxima:** Hoy ≤ 5 bloques sin scroll; hábitos graduados plegados.
7. Respetar `prefers-reduced-motion` y el toggle de animaciones.

## 4. Modelo de datos sugerido (agregar con id/updatedAt/deleted y LWW)
- `MetaTrimestral` + `identidad` (texto), `woop` {deseo, resultado, obstaculo, planSiEntonces}, `compromisoFirmadoEn`.
- `Habito` + `tentacion` (temptation bundling, opcional), `diasCumplidosTotal`, `graduadoEn`.
- `RegistroDia` + `animo` (1–5), `energia` (1–3), `algoBueno` (opcional), `preparadoManana[]`.
- `Progreso` (derivado, no editable): `xp`, `nivel`, `logros[]`, `records`, `protectoresRacha`.
- Funciones puras nuevas: `calcularXP`, `nivelDesdeXP`, `evaluarLogros(antes, después)`, `progresoAutomatizacion(habito)`, `fraseCelebracion(semilla, tipo)`, `esNuevoComienzo(fecha, historial)`, `insightSemanal(registros)`.
