# Fase 2 (Parte 1): Especificación de Requerimientos de Software (SRS)

**Proyecto:** Sistema Personal de Planeación Semanal y Trimestral *(Planificador 12S)*  
**Base metodológica:** Plantilla SRS (FITI / Hadad) + Criterio de priorización: *solo entra al MVP lo indispensable que la app puede recordar, automatizar o ayudar a ejecutar*.  
**Fecha:** 2026-12-11 (v3.2)  

---

## 1. Introducción
* **1.1. Propósito:** Especificar los requerimientos funcionales (RF) y no funcionales (RNF) del sistema, depurados para un MVP enfocado y sin inflación de alcance.
* **1.2. Alcance:** Consistente con [01-fase1-planificacion-alcance.md](01-fase1-planificacion-alcance.md). Cubre la PWA personal (celular + PC) sincronizada mediante un backend ligero que además dispara notificaciones diarias Web Push.
* **1.3. Definiciones y Siglas:**
  * *Highlight:* Única prioridad principal del día (*Make Time*), incluida dentro del máximo de 3 tareas diarias.
  * *Lead Indicator / Métrica de meta:* Métrica obligatoria asociada a cada meta de 12 semanas (*12 Week Year* / OKRs).
  * *If–Then (Si–Entonces):* Regla de intención de implementación *"Si ocurre X, entonces hago Y"* (*Gollwitzer*), unificada con el disparador del hábito (*Cue*) y hábitos previos de preparación del entorno.
  * *Web Push:* Notificación enviada desde un servidor hacia el navegador/PWA instalado en el celular (en iOS requiere PWA agregada a la pantalla de inicio en iOS 16.4+).

---

## 2. Descripción General
* **2.1. Perspectiva del producto:** Web App / PWA (cliente en celular y PC) conectada a un **pequeño backend con base de datos** encargado de dos funciones críticas del MVP:
  1. **Sincronización celular–PC** en tiempo real o al abrir la app.
  2. **Envío programado de notificaciones diarias (Web Push)**, ya que una PWA por sí sola no garantiza disparos diarios confiables en segundo plano.
* **2.2. Características del usuario:** Usuario único (Iván), estudiante de Ingeniería en Sistemas; busca mínima fricción diaria en el celular y control claro de su progreso.
* **2.3. Restricciones de diseño:**
  * Acceso rápido desde el celular; edición ágil en pocos toques.
  * En iPhone, la notificación Web Push exige instalar la PWA en la pantalla de inicio (iOS 16.4 o superior).
  * Sin procesamiento automático de libros PDF completos en tiempo real.

---

## 3. Requerimientos Específicos (Depurados para MVP y v2)

### 3.1. Requerimientos Funcionales del MVP (7 bloques)

| ID | Requisito Funcional (MVP) | Origen / Fusión |
| :--- | :--- | :--- |
| **RF-01** | **Inbox (Captura rápida):** Permitir anotar pendientes sueltos en segundos para procesarlos durante la planificación o el cierre semanal. | *GTD* (Allen) |
| **RF-02** | **Metas trimestrales, ruta y acciones semanales (`RN003`):** Plan anual encadenado a **1 meta trimestral activa por trimestre** (hasta 4 al año), con métrica obligatoria, ruta progresiva de pasos (`PasoRuta`, máx. 3 acciones semanales por meta) y seguimiento encadenado Año → Trimestre → Semana → Día. | Fusión `06 + 07` + V3 |
| **RF-03** | **Tareas del día (máx. 3) + Highlight + "No hacer":** Permitir definir hasta **3 tareas diarias** (siendo una de ellas el **Highlight** principal), vincularlas opcionalmente a `metaId` y `pasoId`, y mover el resto a `"No hacer"`. *(Los hábitos diarios no consumen estos 3 cupos).* | Fusión `03 + 08` (*Essentialism* + *The ONE Thing* + *Make Time*) |
| **RF-04** | **Hábitos con hábito previo + Si–Entonces + TMV + racha flexible (`RN006`):** Modelar hábitos diarios con hábito previo, regla *"Si [disparador], entonces [acción]"*, `versionMinima` (TMV), modo **Día Difícil** y **racha flexible** (1 día de gracia por semana; muestra días fallados sin culpa ni reproche). | Fusión `09 + 11` + V3 |
| **RF-05** | **Cierre semanal con puntaje y agenda del domingo:** Calcular cumplimiento semanal (`acciones hechas ÷ acciones planificadas`), registrar obstáculo principal y ejecutar el ritual de 5 pasos del domingo (incluyendo propuestas del motor adaptativo). | `RF-10` + V3 |
| **RF-06** | **Notificaciones Web Push (`RN007` v3.2):** 3 avisos clave configurables/desactivables de NLM (inicio del bloque de Roca, hora de corte para cierre del día y revisión semanal del domingo) + notificaciones de hábitos en horario pactado (`silent: true`, `renotify: false`, 1 vez por día salvo pospuesto, con acciones `Hecho`/`Posponer 15 min` en Android/Chrome y apertura directa al hábito en iOS). | `RF-15` + V3.2 |
| **RF-07** | **Sincronización celular–PC:** Persistir metas, Inbox, tareas, hábitos y check-ins en el backend para que cualquier cambio en PC o celular se refleje en ambos dispositivos. | Nuevo requisito explícito |

### 3.2. Requerimientos Postergados a v2 (y Eliminados)

| Estado | ID previo | Qué cubre | Motivo de decisión |
| :--- | :--- | :--- | :--- |
| **v2** | `02` | Bloques *Deep Work* y conteo de horas | Exige registrar tiempos dedicados. |
| **v2** | `05 + 13` | Tope de horas y margen anti-falacia | Piden estimar cada tarea y medir tiempo real; el límite de 3 tareas diarias ya frena la sobrecarga en MVP. |
| **v2 (en v3)** | `09 (racha)` | Racha flexible (`RN006`: 1 día de gracia por semana) | Incorporada en V3 con tono neutro y sin culpa. |
| **v2** | `12, 14, 17` | WOOP/pre-mortem, propósito intrínseco, retroalimentación/orden automático | Mejoran la experiencia, pero no hacen falta para arrancar. |
| **v2 (en revisión)** | `04` | Roles e importancia/urgencia (Covey) | Candidato a eliminarse si agrega fricción innecesaria. |
| **Eliminado** | `16` | Recordatorios de descansos / micro-pausas | Suma notificaciones y no aporta a planificar; el celular ya lo resuelve. |

### 3.3. Requerimientos No Funcionales (RNF)
* **RNF-01 (Usabilidad / Fricción mínima):** Marcar una tarea o hábito como hecho/no hecho debe tomar **≤ 2 toques** desde el celular.
* **RNF-02 (Accesibilidad multi-dispositivo):** PWA instalable en Android/iOS (16.4+ para Web Push) y usable en escritorio.
* **RNF-03 (Rendimiento):** Carga inicial de la vista diaria en **< 1.5 segundos** en conexión móvil normal.
* **RNF-04 (Mantenibilidad / Trazabilidad):** Reglas de cálculo y límites aislados como Reglas de Negocio (`RNxxx`) independientes de la UI.
* **RNF-05 (Seguridad):** Los endpoints `/api/state`, `/api/sync` y `/api/push/*` exigen el token secreto `SYNC_TOKEN` en el header `Authorization` (devuelven `401` si falta o es inválido).

---

## 4. Orden Técnico de Construcción (MVP Incremental)
1. **Prueba mínima (Spike):** Lograr que llegue una notificación Web Push programada al celular *(mayor riesgo técnico)*.
2. **Tareas del día:** Vista diaria con máx. 3 tareas, *Highlight*, check rápido y hábitos con *Si–Entonces*.
3. **Sincronización:** Persistencia compartida celular–PC vía backend.
4. **Metas:** Metas a 12 semanas con su métrica obligatoria.
5. **Inbox:** Captura rápida de pendientes sueltos.
6. **Cierre semanal:** Cálculo de cumplimiento y registro de obstáculo.

---

## Historial de Revisiones

| Fecha | Versión | Descripción | Autor |
| :--- | :---: | :--- | :--- |
| 2026-12-06 | 1.0 | Extracción inicial de 17 RF desde la bibliografía. | Iván + Antigravity |
| 2026-12-10 | 2.0 | Depuración del MVP a 7 RF (fusiones, paso a v2, eliminación de RF-16, sync + Web Push backend explícitos, orden de construcción). | Iván + Antigravity |
| 2026-12-10 | 2.1 | Agregado RNF-05 (seguridad con SYNC_TOKEN en `/api/*` y `/api/push/*`). | Iván + Antigravity |
| 2026-12-11 | 3.0 | Actualización V3: RN003 (1 meta/trimestre, máx. 3 acciones semanales), RN006 (racha flexible + TMV), RN007 (miércoles/domingo) y navegación de 5 pestañas. | Iván + Antigravity |
| 2026-12-11 | 3.2 | Fase 13 (`RN007` v3.2): reemplaza aviso único por 3 avisos NLM configurables + notificaciones de hábitos (`silent`, 1 vez/día o pospuesto, acciones en SW Android/apertura directa iOS); suma identidad, WOOP, 66 días, bloque de foco irrepetible y cierre nocturno. | Iván + Antigravity |
