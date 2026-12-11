# Fase 1: Visión, Alcance y Planificación del Proyecto

**Proyecto:** Sistema Personal de Planeación Semanal y Trimestral *(nombre tentativo: Planificador 12S)*  
**Metodología:** Protocolo `planificacion-sistemas` (Habilitación Profesional A / Práctica Profesional / Ing. de Software I)  
**Fecha de creación:** 2026-12-06  

---

## 1. Objetivos e Innovación Tecnológica (TP2 I–II)

### 1.1. Objetivo General
Construir una aplicación personal de fácil acceso desde el celular y la PC que permita planificar la semana y las metas a **3 meses (12 semanas)** aplicando reglas basadas en bibliografía académica y de desarrollo personal, recibir **notificaciones diarias** con las acciones prioritarias y el progreso, y registrar con mínima fricción si cada acción se realizó o no.

### 1.2. Análisis de Alternativas y Diferenciación
* **Alternativas existentes:** Apps genéricas de tareas (Todoist, TickTick), calendarios (Google Calendar) o notas (Notion).
* **Limitación de las alternativas:** Exigen configurar el método desde cero, no aplican automáticamente reglas contra sesgos (como la falacia de la planificación o falta de disparadores *Si–Entonces*) ni conectan de forma nativa el horizonte de 3 meses con el *check-in* diario y la revisión semanal guiada.
* **Diferenciación del sistema:**
  1. Integra un **motor de reglas explícitas** derivadas de libros y papers validados.
  2. Prioriza **fricción mínima** en el celular: abrir, ver las acciones clave del día, marcar hecho/no hecho y ver el progreso real.
  3. Permite editar y ajustar el plan rápidamente sin romper la estructura semanal/trimestral.

### 1.3. Stack Tecnológico Propuesto y Justificación
* **Arquitectura de interfaz:** **Web App / PWA (Progressive Web App)** instalable en el celular desde el navegador.
  * *Justificación:* Permite acceso directo desde la pantalla de inicio del celular y soporte de **notificaciones diarias** (Web Push / recordatorios programados), sin requerir compilar ni publicar en tiendas móviles (App Store / Play Store), lo que viabiliza tener un **MVP funcional en 1 a 3 días** asistido por IA.
* **Backend / Persistencia:** Base de datos ligera (ej. SQLite / PostgreSQL o servicio gestionado tipo Supabase) con API REST/JSON para sincronizar celular y PC.

---

## 2. Delimitación del Alcance (Cockburn / SRS 1.2)

### 2.1. Tabla Dentro / Fuera

| Tema / Funcionalidad | MVP (Días 1–3) | v2 (Semanas 1–2) | Fuera |
| :--- | :---: | :---: | :---: |
| Acceso móvil rápido (PWA instalable + vista diaria limpia) | **X** | | |
| Sincronización celular–PC vía backend ligero | **X** | | |
| Notificación diaria automática en el celular (Web Push desde backend) | **X** | | |
| Agenda diaria: máx. 3 tareas + *Highlight* + lista "No hacer" | **X** | | |
| Hábitos diarios con hábito previo + *Si–Entonces* + check-in rápido | **X** | | |
| Edición rápida del plan y captura en *Inbox* | **X** | | |
| Metas a 12 semanas con métrica obligatoria y cierre semanal con puntaje | **X** | | |
| Bloques *Deep Work*, tope de horas, margen anti-falacia, WOOP y racha flexible | | **X** | |
| Integración bidireccional con Google Calendar | | **X** | |
| Multiusuario / trabajo en equipo / permisos | | | **X** |
| App nativa iOS/Android en tiendas oficiales | | | **X** |
| Recordatorios de descansos / micro-pausas (lo resuelve el celular) | | | **X** |
| Procesamiento automático en vivo de libros PDF completos | | | **X** |

### 2.2. Tabla Actores – Objetivos – Prioridad

| Actor | Tipo | Objetivo en el sistema | Prioridad |
| :--- | :--- | :--- | :---: |
| **Usuario (Iván)** | Primario | Ver sus acciones del día, marcar si las cumplió, ver progreso y editar su plan fácilmente. | **1 (MVP)** |
| **Usuario (Iván)** | Primario | Ejecutar el ritual semanal y alinear la semana con sus metas a 3 meses. | **1 (MVP)** |
| **Servicio de Notificaciones** | Secundario (Sistema) | Enviar resumen diario al celular con tareas pendientes y progreso actual. | **2 (MVP/v2)** |
| **Google Calendar** | Secundario (Sistema externo) | Proveer disponibilidad y recibir bloques de foco agendados. | **3 (v2)** |

---

## 3. Etapas, Iteraciones, Costos y Cronograma (TP2 III–VI)

### 3.1. Metodología y Secuencia de Etapas
Desarrollo **incremental e iterativo** asistido por IA siguiendo las 6 fases de `planificacion-sistemas`:
1. Planificación y Alcance → 2. SRS y Casos de Uso → 3. Modelo Conceptual y Reglas de Negocio → 4. Arquitectura, Datos e Interfaz → 5. Implementación por Iteraciones y Pruebas → 6. Documentación, Despliegue y Evaluación.

### 3.2. Tabla de Iteraciones

| Iteración | Horizonte | Casos de Uso / Alcance | Componentes / Módulos | Iteración Relacionada |
| :---: | :---: | :--- | :--- | :---: |
| **Iteración 1 (MVP)** | Días 1–3 | Configurar meta 3 meses, ritual semanal básico, vista diaria, marcar hecho/no hecho, editar plan, ver progreso. | UI PWA (Vista Hoy / Semana / Metas), Persistencia local/BD, Lógica básica de progreso. | — |
| **Iteración 2** | Semana 1 | Notificación diaria en celular + Motor de Reglas completo (bibliografía Fase 3). | Servicio de notificaciones diarias, Motor de Reglas (`RNxxx`). | Iteración 1 |
| **Iteración 3** | Semana 2 | Sincronización con Google Calendar + Métricas de tendencia y retroalimentación. | Conector Google Calendar, Dashboard de métricas semanales. | Iteración 2 |

### 3.3. Hitos de Control y Costos
* **Hitos:** H1 (Cierre Especificación Fases 1–3) → H2 (MVP operable en celular y PC, Día 3) → H3 (Notificaciones + Reglas completas, Semana 1) → H4 (Integración Calendar + Entrega final, Semana 2).
* **Costos estimados:**
  * *RRHH:* Trabajo propio del autor asistido por IA/Antigravity (sin costo salarial externo).
  * *Software / Infraestructura:* Herramientas open-source y hosting gratuito/local en etapa inicial ($0 USD en MVP).

---

## 4. Línea Base de Métricas (Pressman Cap. 4 — PSP y OPM)

### 4.1. Definición OPM (Objetivo – Pregunta – Métrica)
* **Propósito:** Evaluar y mejorar la velocidad y calidad del desarrollo asistido por IA.
* **Perspectiva:** Desarrollador individual (PSP — *Personal Software Process*).
* **Entorno:** Desarrollo personal de una PWA con asistencia de IA en un plazo máximo de 2 a 4 semanas.

### 4.2. Métricas Simples de Seguimiento
1. **Desvío de tiempo por etapa:** Horas planificadas vs. horas reales invertidas en cada fase/iteración.
2. **Cumplimiento de hitos:** Porcentaje de iteraciones entregadas en la fecha objetivo.
3. **Eficacia de Eliminación de Defectos (EED):** `E / (E + D)`, donde `E` son errores detectados antes de usar la versión en el día a día y `D` son fallos detectados durante el uso real.

---

## 5. Puerta de Salida — Fase 1
- [x] Objetivo, tecnología (PWA) y justificación definidos.
- [x] Tabla Dentro / Fuera y Actores–Objetivos–Prioridad cerradas.
- [x] Iteraciones, hitos, costos y cronograma definidos.
- [x] Métricas simples de seguimiento (PSP/OPM) acordadas.

---

## Historial de Revisiones

| Fecha | Versión | Descripción | Autor |
| :--- | :---: | :--- | :--- |
| 2026-12-06 | 1.0 | Borrador inicial completo de Fase 1 según protocolo `planificacion-sistemas`. | Iván + Antigravity |
