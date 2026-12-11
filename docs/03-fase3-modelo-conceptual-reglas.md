# Fase 3: Modelo Conceptual y Reglas de Negocio

**Proyecto:** Planificador 12S  
**Base metodológica:** Plantillas Modelo Conceptual y Reglas de Negocios + Criterios de diseño conductual (Fogg, Gollwitzer & Sheeran 2006, Harkin et al. 2016, Lally et al. 2010, Stawarz et al. 2015).  
**Fecha:** 2026-12-10  

---

## 1. Modelo Conceptual (Entidades del Dominio)

* **`Meta12S`:** Objetivo trimestral activo (máx. 3). Atributos: `id`, `titulo`, `metricaNombre`, `valorActual`, `valorObjetivo`, `fechaFin`, `activa`.
* **`TareaDiaria`:** Acción planificada para un día concreto. Atributos: `id`, `fecha`, `titulo`, `esHighlight`, `estado` (`pendiente` | `hecha` | `no_hecha` | `no_hacer`), `metaId` (opcional).
* **`Habito`:** Hábito diario con preparación previa y disparador real. Atributos: `id`, `nombre`, `habitoPrevio`, `disparadorRutina`, `accion`, `reglaSiEntonces` *(derivada: Si [disparadorRutina], entonces [accion])*, `activo`.
* **`RegistroHabito`:** Cumplimiento diario de un hábito. Atributos: `habitoId`, `fecha`, `estado` (`pendiente` | `hecho` | `no_hecho`).
* **`ItemInbox`:** Pendiente capturado rápido sin procesar. Atributos: `id`, `texto`, `creadoEn`, `procesado`.
* **`CierreSemanal`:** Resumen de una semana cerrada. Atributos: `semanaInicio`, `cumplimientoPct`, `tareasHechas`, `tareasPlanificadas`, `habitosHechos`, `habitosPlanificados`, `obstaculoPrincipal`.
* **`SuscripcionPush`:** Dispositivo suscripto a Web Push + preferencia de hora diaria. Atributos: `id`, `endpoint`, `keys`, `horaDiaria` (`HH:MM`), `timezone`.

---

## 2. Reglas de Negocio (`RN001`–`RN007`)

*(Todas estas reglas deben implementarse en un módulo de dominio puro, independiente de la UI — `RNF-04`.)*

* **`RN001` (Tope de 3 tareas diarias):** Un día puede tener como máximo **3** `TareaDiaria` activas (excluyendo las movidas a `"no_hacer"`). Los **hábitos diarios no consumen estos 3 cupos**.
* **`RN002` (Highlight único):** Si existen tareas activas en el día, exactamente **1** debe marcarse como `esHighlight = true`. Si el *Highlight* actual se mueve a `no_hacer`, el día queda **sin Highlight** hasta que el usuario marque otra tarea activa (no se reasigna automáticamente).
* **`RN003` (Métrica obligatoria en Metas):** Toda `Meta12S` requiere `metricaNombre` y `valorObjetivo` no vacíos. Máximo **3** metas activas simultáneas.
* **`RN004` (Hábito anclado a rutina + hábito previo):** Un `Habito` requiere `habitoPrevio` (preparación de entorno) y un `disparadorRutina` basado en una rutina o evento existente del día (no una hora vacía ni "cuando llegue la notificación").
* **`RN005` (Cálculo de cumplimiento y cierre):**
  $$\text{Cumplimiento (\%)} = \frac{\text{tareas hechas} + \text{hábitos hechos}}{\text{tareas planificadas} + \text{hábitos planificados}} \times 100$$
  Se muestra como un porcentaje único con desglose (ej. `80% (tareas 7/10 · hábitos 17/20)`). Las tareas en estado `no_hacer` **no** cuentan como planificadas. Si el total planificado es `0`, se devuelve `"sin datos"` (no `0%` ni error). Todo ítem en estado `pendiente` al ejecutar el cierre semanal pasa automáticamente a `no_hecha` / `no_hecho`.
* **`RN006` (Sin castigo ni rachas en MVP):** No existen contadores de días consecutivos ni mensajes de reproche por días sin marcar. Un día fallado solo suma como no hecho en `RN005`.
* **`RN007` (Notificación diaria única y neutra):** Se envía como máximo **1 notificación Web Push por día** a la `horaDiaria` configurada. El payload contiene texto corto (solo *Highlight*, cantidad de tareas y hábitos de hoy, y progreso actual — sin *Si–Entonces*, que vive completo en la vista Hoy), **sin botones de acción** (compatibilidad iOS) y al tocarla abre directamente la vista **Hoy**.

---

## Historial de Revisiones

| Fecha | Versión | Descripción | Autor |
| :--- | :---: | :--- | :--- |
| 2026-12-10 | 1.0 | Modelo Conceptual y Reglas de Negocio RN001–RN007 para el MVP. | Iván + Antigravity |
