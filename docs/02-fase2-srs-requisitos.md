# Fase 2 (Parte 1): Especificación de Requerimientos de Software (SRS)

**Proyecto:** Sistema Personal de Planeación Semanal y Trimestral *(Planificador 12S)*  
**Base metodológica:** Plantilla SRS (FITI / Hadad) + Criterio de priorización: *solo entra al MVP lo indispensable que la app puede recordar, automatizar o ayudar a ejecutar*.  
**Fecha:** 2026-12-10 (v2.0)  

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
| **RF-02** | **Metas a 12 semanas con métrica obligatoria:** Crear de 1 a 3 metas trimestrales, exigiendo una métrica medible obligatoria por cada meta y sus acciones semanales. | Fusión `06 + 07` (*12 Week Year* + *OKRs* / *Locke & Latham*) |
| **RF-03** | **Tareas del día (máx. 3) + Highlight + "No hacer":** Permitir definir hasta **3 tareas diarias** (siendo una de ellas el **Highlight** principal) y mover el resto a una lista explícita de descartadas/pospuestas. *(Los hábitos diarios no consumen estos 3 cupos).* | Fusión `03 + 08` (*Essentialism* + *The ONE Thing* + *Make Time*) |
| **RF-04** | **Hábitos con hábito previo + Si–Entonces + check rápido:** Modelar hábitos diarios mediante un hábito previo/preparación de entorno (ej. *dejar botella preparada*, *acostarse temprano*) y una regla unificada *"Si [disparador], entonces [acción]"*, con marcado rápido de **hecho / no hecho**. | Fusión `09 + 11` (*Atomic/Tiny Habits* + *Gollwitzer*) |
| **RF-05** | **Cierre semanal con puntaje:** Calcular el cumplimiento semanal (`acciones hechas ÷ acciones planificadas`, contando lo no marcado al cierre como no hecho) y registrar brevemente el obstáculo principal. | `RF-10` (*12 Week Year* + *Mindset* + *Grit*) |
| **RF-06** | **Notificación diaria Web Push desde servidor:** Disparar desde backend una notificación diaria a hora configurable hacia el celular con texto corto: el *Highlight*, cantidad de tareas y hábitos de hoy, y el progreso actual *(sin incluir la regla Si–Entonces, que se muestra completa en la vista Hoy)*. | `RF-15` (solo MVP, con backend Web Push) |
| **RF-07** | **Sincronización celular–PC:** Persistir metas, Inbox, tareas, hábitos y check-ins en el backend para que cualquier cambio en PC o celular se refleje en ambos dispositivos. | Nuevo requisito explícito |

### 3.2. Requerimientos Postergados a v2 (y Eliminados)

| Estado | ID previo | Qué cubre | Motivo de decisión |
| :--- | :--- | :--- | :--- |
| **v2** | `02` | Bloques *Deep Work* y conteo de horas | Exige registrar tiempos dedicados. |
| **v2** | `05 + 13` | Tope de horas y margen anti-falacia | Piden estimar cada tarea y medir tiempo real; el límite de 3 tareas diarias ya frena la sobrecarga en MVP. |
| **v2** | `09 (racha)` | Racha flexible de hábitos (~66 días) | No es indispensable para el uso diario del MVP. |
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
