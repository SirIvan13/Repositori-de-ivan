# Fase 2 (Parte 2): Casos de Uso y Trazabilidad

**Proyecto:** Sistema Personal de Planeación Semanal y Trimestral *(Planificador 12S)*  
**Base metodológica:** Teoría 1 — Use Cases (Larman / Cockburn). *Sin detalles de UI, performance ni arquitectura interna.*  
**Fecha:** 2026-12-10  

---

## 1. Casos de Uso del MVP (7 UC)

### UC-01: Vincular celular y configurar notificación diaria
* **Actor:** Usuario (Primario), Servicio Web Push (Secundario).
* **Descripción:** El usuario habilita las notificaciones en su celular y define a qué hora quiere recibir el resumen diario.
* **Precondición:** El usuario accede desde un navegador compatible (en iOS 16.4+, con la app instalada en pantalla de inicio).
* **Postcondición:** El dispositivo queda suscripto y la hora de notificación diaria queda guardada.
* **Curso Normal:**
  1. El usuario solicita activar las notificaciones diarias.
  2. El sistema solicita el permiso de notificaciones al dispositivo.
  3. El usuario otorga el permiso y elige la hora de envío diaria.
  4. El sistema registra la suscripción del dispositivo y programa el envío diario.
* **Extensiones:**
  * `3.a` El usuario rechaza el permiso: el sistema informa que las notificaciones quedan desactivadas y permite continuar usando la app sin ellas.

---

### UC-02: Capturar pendiente en el Inbox
* **Actor:** Usuario (Primario).
* **Descripción:** El usuario guarda rápidamente una idea o tarea pendiente para procesarla luego.
* **Precondición:** Ninguna.
* **Postcondición:** El pendiente queda almacenado en el Inbox y sincronizado.
* **Curso Normal:**
  1. El usuario solicita agregar un nuevo pendiente al Inbox.
  2. El usuario ingresa el texto del pendiente.
  3. El sistema guarda el ítem en el Inbox con estado pendiente y lo sincroniza.
* **Extensiones:**
  * `2.a` El texto está vacío: el sistema solicita ingresar una descripción mínima antes de guardar.

---

### UC-03: Definir meta a 12 semanas con métrica
* **Actor:** Usuario (Primario).
* **Descripción:** El usuario crea o actualiza una meta trimestral (hasta 3 activas) con su métrica obligatoria de avance.
* **Precondición:** Ninguna.
* **Postcondición:** La meta queda activa con su métrica definida y lista para vincular acciones semanales.
* **Curso Normal:**
  1. El usuario solicita crear una meta a 12 semanas.
  2. El usuario ingresa título, fecha de fin (12 semanas) y la métrica obligatoria (valor objetivo o criterio medible).
  3. El sistema valida los campos obligatorios, guarda la meta y la sincroniza.
* **Extensiones:**
  * `2.a` Falta la métrica medible: el sistema impide guardar y solicita definir cómo se medirá el avance.
  * `2.b` Ya existen 3 metas activas: el sistema informa el límite y sugiere archivar o completar una antes de activar otra.

---

### UC-04: Planificar el día y hábitos con regla Si–Entonces
* **Actor:** Usuario (Primario).
* **Descripción:** El usuario define hasta 3 tareas del día (eligiendo 1 como *Highlight*) y configura sus hábitos diarios con hábito previo y disparador *Si–Entonces*.
* **Precondición:** Ninguna.
* **Postcondición:** El plan del día queda guardado, con un máximo de 3 tareas activas (más los hábitos configurados).
* **Curso Normal:**
  1. El usuario selecciona tareas desde el Inbox, desde sus metas o crea tareas nuevas para el día (hasta 3).
  2. El usuario marca una de las tareas como el *Highlight* del día.
  3. Para sus hábitos diarios, el usuario define la acción mínima / hábito previo y su regla *"Si [situación], entonces [acción]"*.
  4. El sistema valida los límites del día, guarda el plan y lo sincroniza.
* **Extensiones:**
  * `1.a` El usuario intenta agregar una 4.ª tarea al día: el sistema bloquea el cupo y ofrece moverla al Inbox o a la lista "No hacer / posponer".
  * `2.a` No se eligió *Highlight*: el sistema solicita marcar cuál de las tareas es la prioridad principal antes de cerrar la planificación.

---

### UC-05: Consultar agenda diaria y sincronizar estado
* **Actor:** Usuario (Primario), Servicio Web Push (Secundario).
* **Descripción:** El usuario recibe la notificación diaria o abre la aplicación para ver sus tareas del día, su *Highlight*, sus hábitos *Si–Entonces* y su progreso actual.
* **Precondición:** Existe un plan diario o metas activas sincronizadas.
* **Postcondición:** El usuario visualiza el estado actualizado de su día y su progreso.
* **Curso Normal:**
  1. A la hora configurada, el servicio de notificaciones envía el resumen diario al celular (o el usuario abre la app directamente).
  2. El sistema sincroniza los datos más recientes desde el servidor.
  3. El sistema muestra el *Highlight*, las tareas del día, los hábitos con su regla *Si–Entonces* y el porcentaje de progreso actual.
* **Extensiones:**
  * `*.a` No hay conexión de red al abrir la app: el sistema muestra la última copia local disponible e indica que sincronizará al recuperar conexión.

---

### UC-06: Registrar cumplimiento o editar plan
* **Actor:** Usuario (Primario).
* **Descripción:** El usuario marca rápidamente si realizó o no una tarea/hábito del día, o ajusta el plan si cambió su jornada.
* **Precondición:** Existen tareas o hábitos planificados para el día.
* **Postcondición:** El estado de cumplimiento o el cambio en el plan queda guardado y sincronizado.
* **Curso Normal:**
  1. El usuario selecciona una tarea o hábito del día.
  2. El usuario lo marca como **hecho** o **no hecho** (o edita su texto / lo pospone al Inbox).
  3. El sistema actualiza el estado, recalcula el progreso visible del día/semana y sincroniza el cambio.
* **Extensiones:**
  * `2.a` El usuario reemplaza el *Highlight* actual por otra tarea del día: el sistema reasigna el *Highlight* manteniendo el límite máximo de 3 tareas.

---

### UC-07: Ejecutar cierre semanal y calcular cumplimiento
* **Actor:** Usuario (Primario).
* **Descripción:** Al finalizar la semana, el usuario revisa qué se cumplió, el sistema calcula el puntaje semanal y se registra el aprendizaje/obstáculo principal.
* **Precondición:** Existen acciones planificadas en la semana que cierra.
* **Postcondición:** La semana queda cerrada con su puntaje guardado y los pendientes sin resolver pasan al Inbox o a la lista de descarte.
* **Curso Normal:**
  1. El usuario inicia el cierre semanal.
  2. El sistema marca automáticamente cualquier acción sin registrar como **no hecha** y calcula el porcentaje de cumplimiento (`acciones hechas ÷ acciones planificadas`).
  3. El sistema muestra el puntaje semanal y el avance de las métricas de las metas a 12 semanas.
  4. El usuario registra brevemente el obstáculo principal (si lo hubo) y decide qué pendientes pasan a la próxima semana o al Inbox.
  5. El sistema guarda el resumen semanal y sincroniza.
* **Extensiones:**
  * `1.a` El usuario no tiene acciones planificadas en la semana: el sistema informa que no hay datos para calcular puntaje y permite pasar directo a planificar la semana siguiente.

---

## 2. Tabla de Trazabilidad (UC ↔ RF del MVP)

| Caso de Uso | RF cubiertos | Prioridad |
| :--- | :--- | :---: |
| **UC-01** Vincular celular y configurar notificación diaria | `RF-06` (Web Push) | 1 (MVP) |
| **UC-02** Capturar pendiente en el Inbox | `RF-01` (Inbox), `RF-07` (Sync) | 1 (MVP) |
| **UC-03** Definir meta a 12 semanas con métrica | `RF-02` (Metas + Métrica), `RF-07` (Sync) | 1 (MVP) |
| **UC-04** Planificar el día y hábitos con regla Si–Entonces | `RF-03` (Máx 3 + Highlight), `RF-04` (Hábito + Si–Entonces), `RF-07` (Sync) | 1 (MVP) |
| **UC-05** Consultar agenda diaria y sincronizar estado | `RF-03`, `RF-04`, `RF-06`, `RF-07` | 1 (MVP) |
| **UC-06** Registrar cumplimiento o editar plan | `RF-03`, `RF-04`, `RF-07` | 1 (MVP) |
| **UC-07** Ejecutar cierre semanal y calcular cumplimiento | `RF-05` (Cierre semanal), `RF-02`, `RF-07` | 1 (MVP) |

---

## 3. Puerta de Salida — Fase 2 (y Reglas por validar antes de Fase 3)
- [x] SRS depurado con 7 RF de MVP y RNF claros (`02-fase2-srs-requisitos.md`).
- [x] 7 Casos de Uso redactados sin mezclar UI ni implementación + Tabla de trazabilidad.

**Reglas de Negocio candidatas a confirmar antes de iniciar la Fase 3:**
1. Los **hábitos diarios** no cuentan dentro del máximo de **3 tareas diarias**.
2. Fórmula semanal: `Cumplimiento = acciones hechas ÷ acciones planificadas en la semana`.
3. Todo lo que quede **sin marcar al cierre semanal** cuenta como **no hecho**.

---

## Historial de Revisiones

| Fecha | Versión | Descripción | Autor |
| :--- | :---: | :--- | :--- |
| 2026-12-10 | 1.0 | Redacción de los 7 Casos de Uso del MVP y su tabla de trazabilidad (cierre Fase 2). | Iván + Antigravity |
