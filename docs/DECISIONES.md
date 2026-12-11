# Decisiones de Implementación — Planificador 12S V3

- **Trimestre en MetaTrimestral:** Si falta `trimestre`, se infiere de `fechaFin` (`Math.ceil(mes / 3)`), exigiendo `1..4` y máx. 1 meta activa por trimestre (`RN003`).
- **Habito.versionMinima (TMV):** Si un hábito previo no define `versionMinima`, usa `accion` como fallback para mantener retrocompatibilidad.
- **Racha flexible (RN006):** Evalúa días ordenados ignorando `'pendiente'` del día en curso; `'cumplido'` y `'tmv'` suman +1, `'descanso'` es neutro, y se permite 1 `'fallado'` de gracia por semana ISO (lun–dom); el 2º fallo en la misma semana corta la racha.
- **progresoAnio:** Calcula el promedio sobre los 4 trimestres del año (un trimestre sin meta cuenta 0%) y devuelve también el detalle `porTrimestre` (`1..4`).
- **Alta de tareas en Hoy:** Dado que el FAB `+` pasa a capturar en `Inbox`, se ubica un botón compacto `+ Agregar tarea` en el encabezado de `TAREAS` (además de `+ Definir Highlight`) cuando hay menos de 3 tareas activas.
