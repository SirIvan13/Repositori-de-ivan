---
name: planificacion-sistemas
description: >-
  Protocolo lineal paso a paso de ingeniería de software (basado en Práctica Profesional /
  Habilitación Profesional A / Ingeniería de Software I) para planificar, especificar,
  diseñar, implementar, probar, documentar y medir un sistema o aplicación de principio a fin.
  Usar cuando el usuario quiera planificar o construir una app siguiendo su metodología académica.
---

# Protocolo Lineal de Planificación y Desarrollo de Sistemas

Guía secuencial y repetible para llevar un proyecto de software desde la idea hasta la entrega y evaluación. No avances a la siguiente fase sin completar la **puerta de salida (checklist)** de la fase actual.

---

## Regla de uso (Híbrido: Usuario + Antigravity)
- Este archivo vive en tu repositorio (`.agents/skills/planificacion-sistemas/SKILL.md`), por lo que puedes leerlo manualmente o pedirle a Antigravity que lo siga paso a paso.
- En cada fase se genera o actualiza un artefacto concreto. Si un paso opcional no aplica al tamaño del proyecto (por ejemplo, despliegue multi-nodo en una app local), se marca explícitamente como **N/A justificado** en lugar de omitirlo en silencio.
- Cada documento formal incluye al final su **Historial de Revisiones** (`Fecha | Versión | Descripción | Autor`).

---

## Fase 1: Visión, Alcance y Planificación del Proyecto
*Fuentes: Guía TP2 (Habilitación Profesional A), Presentación Práctica Profesional (Unidad 1), Teoría 1 (Cockburn).*

1. **Objetivos e Innovación (TP2 I–II):**
   - Definir el objetivo general del sistema y qué problema resuelve.
   - Analizar alternativas existentes, diferenciación/ventajas competitivas y stack tecnológico elegido con su justificación.
2. **Delimitación del Alcance (Cockburn + SRS 1.2):**
   - Construir la **Tabla Dentro / Fuera** (qué entra en esta versión y qué queda explícitamente fuera).
   - Construir la **Tabla Actores – Objetivos – Prioridad** (ordenados por prioridad de entrega/release).
3. **Planificación de Etapas, Iteraciones, Costos y Cronograma (TP2 III–VI + Iteraciones):**
   - Definir metodología de desarrollo (ej. incremental / iterativa / Scrum-XP) y secuencia de etapas.
   - Armar la **Tabla de Iteraciones** (`Iteración | Caso de Uso | Componente/Clase | Iteración Relacionada`).
   - Definir hitos de control, resultados esperados por etapa, estimación de costos (RRHH, HW, SW) y **Gantt / Cronograma** (equivalente a plantilla `.mpp` / Gantt quincenal).
4. **Línea Base de Métricas Personales (Pressman Cap. 4 — PSP + OPM/GQM):**
   - Definir un conjunto simple de métricas (evitar sobrecarga de datos): horas planificadas vs. reales por etapa, y errores/defectos detectados (EED).
   - Formular objetivos de medición con OPM: *Propósito, Perspectiva y Entorno*.

**Puerta de salida Fase 1:**
- [ ] Objetivo, tecnología y justificación definidos.
- [ ] Tabla Dentro/Fuera y Actores/Objetivos/Prioridad cerradas.
- [ ] Iteraciones, hitos y cronograma/Gantt inicial definidos.
- [ ] Métricas simples de seguimiento (PSP/OPM) acordadas.

---

## Fase 2: Especificación de Requerimientos (SRS) y Casos de Uso
*Fuentes: Plantilla SRS (FITI / Hadad), Teoría 1 Use Cases (Larman / Cockburn).*

1. **Especificación de Requerimientos de Software — SRS (FITI):**
   - **Introducción:** Propósito, Alcance consistente con Fase 1, Definiciones/Siglas/Abreviaturas (glosario), Referencias, Visión general.
   - **Descripción General:** Perspectiva del producto (interfaces de usuario, hardware, software, comunicación, memoria, entorno), funciones resumen, perfil de usuarios, restricciones de diseño, supuestos y dependencias.
   - **Requerimientos Específicos (Funcionales y No Funcionales):** Numerar cada requisito con ficha completa (*Descripción, Tipo [Funcional / No Funcional], Fundamento, Prioridad, Volatilidad, Criticidad, Factibilidad, Costo, Implementación, Riesgo*).
   - **Requerimientos de Documentación:** Definir alcance de Manual de Usuario, Ayuda en línea y Guías/Léame.
2. **Casos de Uso (Larman / Cockburn):**
   - Identificar actores (primarios/secundarios, incluyendo sistemas externos) y nombrar cada UC con **verbo fuerte + sustantivo específico**.
   - Redactar cada UC en el formato adecuado: **Narrativo**, **Escenario** (paso a paso con curso normal y extensiones numeradas `2.a` o globales `*.a`) o **Diálogo** (Actor–Sistema).
   - Modelar Diagrama de Casos de Uso UML (`includes`, `extends`, generalización) y etiquetar alcance/prioridad.
   - *Regla de oro:* Los UC **no** describen UI, performance, arquitectura ni RNF.

**Puerta de salida Fase 2:**
- [ ] SRS completo con RF y RNF numerados y priorizados.
- [ ] Casos de Uso redactados sin mezclar detalles de UI ni implementación.

---

## Fase 3: Modelo Conceptual y Reglas de Negocio
*Fuentes: Plantilla Modelo Conceptual, Plantilla Reglas de Negocios.*

1. **Modelo Conceptual:**
   - Diagrama de Clases conceptual del dominio.
   - Por cada concepto del dominio: **Descripción** (esencia y relaciones), **Elementos de Información** (datos que maneja) y **Funcionalidades** (actividades asociadas).
2. **Reglas de Negocio (`RN001`, `RN002`...):**
   - Agrupar por **Área de negocio**.
   - Documentar cada regla, fórmula de cálculo, restricción o heurística del dominio (por ejemplo, si el sistema integra reglas extraídas de libros/PDFs de planificación, cada principio accionable se formaliza aquí como una `RN` trazable a su fuente).

**Puerta de salida Fase 3:**
- [ ] Entidades del dominio claras en el Modelo Conceptual.
- [ ] Todas las reglas, cálculos y restricciones formalizadas como `RNxxx`.

---

## Fase 4: Diseño del Sistema (Arquitectura, Alto Nivel, Datos, UI y Despliegue)
*Fuentes: Plantillas Diseño Arquitectónico, Diseño de Alto Nivel, Diseño de Base de Datos, Diseño de Interfaz de Usuario, Diseño de Despliegue.*

1. **Diseño Arquitectónico:**
   - Diagrama de paquetes/componentes de la arquitectura.
   - Tabla de **Módulos y Descripción** + Tabla de **Interdependencias entre Módulos**.
   - Ficha por módulo: Descripción, Composición y Dependencias.
2. **Diseño de Base de Datos:**
   - **DER (Vista Lógica)**.
   - Por cada tabla física: Descripción, tabla de atributos (`PK/FK | Name | M | Type (length) | Description | Valid Values`) y **Ciclo de vida (Lifecycle)**.
3. **Diseño de Alto Nivel:**
   - **Resumen alfabético de clases** y responsabilidades.
   - **Diagrama de Clases UML**.
   - Detalle por clase: Atributos (tipo, default, valores válidos), Métodos (`nombre(arg: tipo): retorno`, descripción, parámetros), Requerimientos especiales y Diagramas de Estado (opcionales).
   - **Realización de Casos de Uso:** Diagrama de secuencia de alto nivel + demostración paso a paso por cada UC.
4. **Diseño de Interfaz de Usuario (UI):**
   - Por cada Caso de Uso y Pantalla: Boceto/Sketch, lista de ventanas, especificación de campos E/S (*Type, Data Binding, Data Validation, Input/Output, Notes*) y comportamiento detallado de controles/botones.
5. **Diseño de Despliegue:**
   - Diagrama de despliegue, descripción de nodos (HW, SO, middleware, servicios), composición de módulos por nodo e interrelaciones *(marcar N/A si es 100% local/mononodo)*.

**Puerta de salida Fase 4:**
- [ ] Arquitectura modular e interdependencias cerradas.
- [ ] DER + tablas físicas (si hay persistencia) y Diagrama de Clases + Secuencias definidos.
- [ ] Pantallas/controles especificados con su binding de datos.

---

## Fase 5: Implementación y Pruebas
*Fuentes: Presentación Práctica Profesional (Unidades 3 y 4), `3.3. Code.txt.txt` (CODEO / COTS).*

1. **Implementación orientada a componentes (`3.3. Code.txt.txt`):**
   - Registrar los componentes/librerías (COTS o propios), sus **versiones** y **ubicaciones de los fuentes**.
   - Documentar e implementar la **interacción entre componentes a nivel código fuente**.
   - Aplicar revisión cruzada y documentación del código.
2. **Validación y Pruebas (Unidad 4):**
   - Definir casos de prueba unitarios e integrales vinculados a los Casos de Uso y Requerimientos.
   - Ejecutar pruebas, registrar defectos/errores (alimentando la métrica **EED** de Pressman Cap. 4) y depurar hasta cumplir criterios de aceptación.

**Puerta de salida Fase 5:**
- [ ] Inventario de componentes/versiones + código fuente funcional y documentado.
- [ ] Casos de prueba ejecutados con resultados registrados y sin defectos críticos abiertos.

---

## Fase 6: Documentación, Entrega y Evaluación del Proceso
*Fuentes: Teoría 12 Pfleeger Cap. 10 (Instalación, Entrega, Entrenamiento y Documentación), Presentación (Unidades 5 y 6), Pressman Cap. 4.*

1. **Documentación Técnica y de Usuario (Pfleeger Cap. 10):**
   - Crear siempre un **`Read me First`** (hoja de ruta de la documentación).
   - Redactar con verbos fuertes/activos, oraciones cortas (10–20 palabras), ejemplos concretos y glosario de siglas.
   - Generar según corresponda al proyecto: Manual de Usuario, Manual del Operador/Administrador, Manual del Programador y Tutoriales/Guías rápidas.
2. **Plan de Instalación y Entrega (Pfleeger Cap. 10):**
   - Checklist de pre-instalación (entorno, datos/migración), instalación, capacitación (evitando interferencia de tareas) y transición/retiro de sistema previo.
3. **Evaluación Final y Retrospectiva (Unidad 6 + Pressman Cap. 4):**
   - Consolidar informes de avance y planilla comparativa de **tiempos planificados vs. reales**.
   - Calcular métricas finales (EED, cumplimiento de hitos) y redactar el Informe Final con conclusiones para mejorar la siguiente iteración o proyecto.

**Puerta de salida Fase 6:**
- [ ] `README` / hoja de ruta y manuales requeridos completos.
- [ ] Sistema instalado/operativo y verificado.
- [ ] Comparativa de tiempos planificados vs. reales e informe de cierre completados.
