# Especificación V3: Planificador 12S encadenado

## Principio
Sistema encadenado Año → Trimestre → Semana → Día, con progreso visible en cada nivel y una ruta de pasos hacia cada meta. Inspirado en la ruta progresiva de Duolingo, SIN bloqueos ni vidas. Hoy muestra solo lo vigente. Durante la semana solo se marca; lo nuevo va al Inbox y se procesa el domingo. Mover algo a "No hacer" siempre es posible.

## Cambios de reglas (actualizar SRS a v3.0 e historial)
- RN003: 1 meta trimestral activa por trimestre (4 al año), métrica obligatoria, máx. 3 acciones semanales por meta.
- RN006: se permiten rachas FLEXIBLES y se muestran los días fallados. Sin mensajes de culpa ni reproche. Racha = días consecutivos con hábitos cumplidos o TMV cumplido, con 1 día de gracia por semana (un fallo aislado no la reinicia). Un día difícil con TMV cumplido cuenta como cumplido.
- RN007: máx. 1 notificación diaria; el texto cambia: miércoles "Checkpoint de mitad de semana", domingo "Es hora de planificar la semana".
- RN001, RN002, RN004, RN005 sin cambios. Actualizar a propósito el test que rechaza la 4ª meta activa (ahora la 2ª por trimestre).

## Equivalencias
Tarea Roca = Highlight. TMV = hábito con versión mínima. Vaciado de cerebro = Inbox. Sunday Reflection = agenda del domingo.

## Modelo de datos (todo con id, updatedAt, deleted; mismo LWW de sync.js)
- PlanAnual: anio, mision, areas (trabajo, salud, relaciones, opcional crecimiento/familia/finanzas), evaluacionAreas (1–10 por área).
- MetaTrimestral (= Meta12S existente + trimestre 1–4 + metaAnualId): titulo SMART, porques[] (hasta 5), metricaNombre, valorActual, valorObjetivo, fechaFin.
- PasoRuta: metaId, semana (1–12), titulo, cantidadObjetivo, unidad, variante opcional (ej. "web", "presencial"), submetas[] {titulo, hecha}, estado (pendiente|hecho|movido).
  Ej.: S1 armar CV; S2 5 CV web; S3 10 CV web; S4 3 presenciales + 5 web; S5 3 presenciales + 10 web; luego entrevistas con submetas (aprender algo, explicar algo, defender un punto).
- TareaDiaria gana pasoId (opcional). Avance de un paso = tareas hechas vinculadas / cantidadObjetivo, o submetas hechas.
- Habito gana versionMinima (TMV).
- RegistroDia: fecha, estado (cumplido|tmv|fallado|descanso), diaDificil (bool).
- ItemInbox, CierreSemanal según SRS. HistorialAjuste: fecha, tipo, detalle (auditoría de cambios al plan).

## Funciones puras en src/domain/reglas.js (con tests)
progresoPaso, progresoSemana, progresoMes (meses = semanas 1–4, 5–8, 9–12), progresoMeta, progresoAnio, estadoPlan (sin_plan | armando | agenda_domingo | vista), moverPaso (respeta RN001 por día), rachaFlexible, estadoDia.
Motor adaptativo evaluarAdaptacion(plan, hoy) → lista de PROPUESTAS (nunca cambios automáticos):
- Atraso (progreso < esperado a esta altura de la semana): proponer (a) mover pasos pendientes a la semana siguiente con reajuste en cascada de la ruta, avisando si no caben en 12 semanas; (b) bajar la cantidad al 70%; (c) activar modo TMV.
- Adelanto (2 semanas seguidas ≥ 100%): proponer sobrecarga progresiva (subir cantidad o pasar a una variante más exigente).
- Checkpoint miércoles y revisión mensual (día 1): resumen con propuestas.
- Cada propuesta se acepta o descarta con 1 toque y queda en HistorialAjuste.

## Modo Día Difícil
Botón en Hoy: reduce el día a TMV (hábitos mínimos + Highlight reducido, "regla de los 5 minutos"). Cumplir el TMV cuenta como día cumplido y mantiene la racha.

## Pantallas
Navegación: Plan | Hoy | Semana | Trimestre | Año (5 columnas iguales). Ajustes = ícono en el encabezado. FAB "+" = capturar en Inbox (campo inline).
- Hoy: anillo de progreso, Highlight, ≤ 3 tareas, hábitos con racha flexible, tarjeta "Camino" (paso actual de la meta, ej. "Semana 3 · 10 CV web · 4/10"), botón Día difícil, y las propuestas del motor si hay (máx. 1 visible). Nada más.
- Plan (ventana variable según estadoPlan):
  · sin_plan/armando: asistente "Paso n de N": misión + áreas (rueda de la vida) → 4 metas anuales, una por trimestre → por meta: SMART, 5 porqués (opcional, se puede saltar) y ruta en reversa desde el resultado final con variantes y progresión → repartir en días (opcional, editable).
  · agenda_domingo: ritual de 5 pasos: cierre con puntaje RN005 y obstáculo principal → actualizar metas → procesar Inbox → planificar semana (máx. 3 acciones por meta, repartidas por día con RN001 y un Highlight por día) → revisar hábitos. Al cerrar: animación calmada ~1.5 s (anillo que se completa, "Semana cerrada"), igual para cualquier puntaje.
  · vista: resumen gráfico del progreso con anillos/barras SVG.
- Semana: franja lun–dom con estado de cada día (cumplido/tmv/fallado); objetivos semanales con barra de progreso; tocar un día abre sus tareas (se marca igual que en Hoy, solo si no estaba marcado); tocar un objetivo muestra sus tareas.
- Trimestre: 3 círculos (un mes cada uno) con % de la meta; debajo, la RUTA vertical de semanas 1–12: pasos completados rellenos, actual resaltado, futuros normales (sin bloquear), submetas expandibles; pasos movidos con marca visible.
- Año: 4 metas (una por trimestre) con progreso; al desplegar, puntos clave de cada trimestre con editar, completar o mover.

## Notificación
1 por día, payload de RN007; texto según día (miércoles, domingo). Avisos pre-bloque y hora de corte: v2.

## Estilo
Una columna, sin elementos superpuestos (salvo barra inferior y FAB), toques ≥ 44px, SVG Lucide, múltiplos de 8px, contraste ≥ 4.5:1, claro/oscuro, prefers-reduced-motion, sin librerías, sin transparencias, paleta actual. Racha y fallos: marcas claras, tono neutro, sin texto de reproche.

## Fases (cada una con tests en verde y entrada en docs/PROGRESO.md)
0. Modelo + reglas puras + tests + SRS v3.0 + DECISIONES.md.
1. Persistencia, sync y validación en servidor de las entidades nuevas (LWW, borrado lógico, RN001, RN003, 401).
2. Navegación de 5 pestañas + FAB + Hoy (Camino, racha, Día difícil).
3. Plan: asistente de armado y editor de ruta.
4. Semana.
5. Trimestre.
6. Año.
7. Inbox + cierre semanal + agenda del domingo + animación + notificación según día.
8. Motor adaptativo (propuestas, HistorialAjuste, reajuste en cascada).
9. (Opcional) IA con Gemini: POST /api/ia/sugerir en el servidor. Usa GEMINI_API_KEY y GEMINI_MODEL desde variables de entorno (sin hardcodear modelo ni clave), con fetch nativo de Node. Solo se llama cuando el usuario toca un botón: "Sugerir ruta" (ingeniería inversa), "Reformular como SMART", "Resumen del checkpoint". Pide JSON estricto; la respuesta se valida con las funciones puras antes de mostrarse y nada se aplica sin confirmación. Envía solo el mínimo de datos. Timeout y fallback: si falla, la app sigue con reglas. Tests con fetch simulado.
10. Pulido: contraste, múltiplos de 8px, sin desbordes a 320px, estados vacío/offline/error en cada pantalla. Máx. 3 rondas.

## Ajustes V3.1
1. **Semana 13:** Función pura `semanaDelTrimestre(fecha)` → `{ anio, trimestre (calendario 1–4), semana }`. La semana 1 empieza el primer lunes del trimestre (días anteriores cuentan como semana 1); semanas 1–12 son de ejecución y la 13 en adelante es de "revisión" (no admite `PasoRuta`). El domingo de la semana 13, `estadoPlan` devuelve `'cierre_trimestre'`: resumen del trimestre + detalle de la ruta del trimestre siguiente.
2. **Detalle progresivo:** Solo el trimestre actual (o el próximo si hoy cae en semana de revisión o en las últimas semanas del año) lleva ruta semanal. Las demás metas trimestrales llevan SMART + métrica + `hitos[]` (máx. 3, uno por mes, texto).
3. **Hábitos de otros trimestres:** `Habito` gana `metaId` (opcional). Esos hábitos muestran su versión mínima (TMV) y no consumen acciones semanales.
4. **RN003 métrica anticipada:** La métrica obligatoria es un indicador anticipado y controlable (ej. `"CV enviados"`, no `"conseguir trabajo"`). `MetaTrimestral` gana `resultadoFinal` (texto opcional) y texto de ayuda con ese ejemplo en el formulario.
5. **PasoRuta tipo evento y agendar:** `PasoRuta` gana `tipo: 'semanal' | 'evento'`. Un evento no tiene semana, no cuenta en el límite de 3 por semana y tiene `submetas` como plantilla. El botón `"Ocurrió / agendar"` crea una `TareaDiaria` con `pasoId` en la fecha elegida (respeta `RN001`) y le copia las `submetas`. `TareaDiaria` gana `submetas[]` (opcional). Avance de un evento = tareas vinculadas hechas / `cantidadObjetivo`.
6. **Submetas:** Lista plana, máx. 5 por paso o tarea, sin anidar (validar en reglas y servidor).
7. **Hoy por franja horaria:** Highlight etiquetado `"Roca · mañana"` y las otras ≤ 2 tareas `"Bloque tarde"`. Función pura `ordenSeccionesHoy(hora)`: antes de las 13 Roca arriba; 13 a 20 bloque tarde arriba; después de las 20 cierre del día (pendientes + TMV). Mismo contenido, solo cambia el orden.
