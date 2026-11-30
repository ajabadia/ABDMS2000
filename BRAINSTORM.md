# ABDMS2000 — BRAINSTORM de seguimiento

> **Estado:** documento de ideas. Nada de lo listado aquí se ha empezado.
> **Última revisión:** 2026-11-17 (A1/A3 cerrados, MS2K.5 completado).
> **Ejecución:** `ROADMAP.md` sigue siendo la fuente de verdad de las tareas comprometidas. Este archivo evita duplicarlas, explica el porqué y prioriza lo que aún no tiene sitio en el roadmap.

## 1. Regla de producto: Supersix no es paridad

- **MS2000** (`synthMode = 0`) y **microKORG** (`synthMode = 1`) son modos de **paridad**. A nivel de DSP no se cambia su comportamiento sin evidencia (MIDI Implementation, manual, emulador o hardware) y sin un test que demuestre que el cambio no altera el resultado de los otros modos fieles.
- **Supersix** es el modo libre. Puede añadir voces, ondas, modulación, pasos, resoluciones o cualquier extensión creativa. Lo que no puede es filtrar comportamiento nuevo hacia MS2000/microKORG.
- En el árbol actual **no existe la cadena `Supersix`**: el perfil libre se llama **Advanced** (`synthMode = 2`). En este documento se usa «Supersix» como nombre de producto y «Advanced» como nombre actual del código. Renombrarlo es una decisión aparte; hasta entonces, cualquier implementación debe hablar de `synthMode = 2` y no inventar un cuarto perfil.
- Toda idea de este documento declara su ámbito: `[Paridad]`, `[Supersix]` o `[Ambos]`.

Consecuencia práctica: una idea que solo tenga sentido en Supersix **no debe** resolver un problema de MS2000/microKORG cambiando el DSP fiel. Si el problema es de paridad, se corrige con evidencia y se prueba contra el original.

## 2. Lo que esta revisión ha verificado (resuelto en ROADMAP.md)

Los puntos clave ya están resueltos en ROADMAP.md (revisión 2026-11-17):

- **A1:** MS2000 usa 6 resoluciones (0..5), no 16. Confirmado por `DOCS/MS2000_SysEx_Spec.md:105` y panel ReMS2000.
- **A3:** Política de bloqueo 0..1 y 8..15 al exportar implementada en `getArpResolutionExportIssue()`.
- **MS2K.5:** Perfil y procedencia por slot añadidos; microKORG omite Mod Seq y expone 8 bandas vocoder.
- **P0:** Política de perfil Korg con `decisionKey` y byte `0x71` inequívoco.

## 3. Ranking de valor (items pendientes o nuevos)

El orden combina impacto en fidelidad, riesgo de pérdida de datos y coste de oportunidad. Varios items se solapan y deben entrar juntos.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|---|------|--------|------------------------|--------|
| 1 | **N1** | **Perímetro Supersix/paridad con test de aislamiento DSP** | Ambos | Convierte la regla «Supersix libre, fieles intactos» en una prueba que falla si una función nueva se filtra a MS2000/microKORG. | Nuevo |
| 2 | **N2** | **Test de integridad round-trip `formatArpGateDisplay`/`parseArpGateFromDisplay`** | Ambos | Valida la función inverse y previene regresiones en el formateo de gate. **Alto impacto, bajo esfuerzo.** | Nueva idea |
| 3 | **N3** | **Tests de borde para `downloadSysExBase64`** | Ambos | Asegura robustez antes de producción. **Alto impacto, bajo esfuerzo.** | Nueva idea |
| 4 | **N4** | **Tests de perfil en bank export** | MicroKorg | Extiende cobertura para synthMode=2 (Advanced). **Medio impacto, bajo esfuerzo.** | Nueva idea |
| 5 | **P1** | **Validación de límites hardware en importación** | Ambos | Más allá de 0x40/0x4C: validar arpResolution, arpLastStep, ms2000ActiveSteps en límites reales. | Nueva idea |
| 6 | **M1** | **Vista previa controlada antes de cambio de perfil** | Importación | El usuario ve qué perfil cambiará y qué parámetros ARP/ModSeq se reconfiguran. | Nueva idea |
| 7 | **M2** | **Validación de límites hardware (no solo protocolo)** | Importación | Igual que P1 pero reutiliza la misma validación en importación. | Nueva idea |
| 8 | **N5** | **APVTS integration test para gate mapping** | Gate | Cierra el ciclo APVTS↔SysEx sin pérdida de parámetros. | Nueva idea |
| 9 | **F1** | **Fix microkorgGoldenRoundtrip.test.js fixture** | Codec | Arreglar fixture KORG_MICROKORG para que coincida con `decodeHardwareProgram254`. **Alto impacto, medio esfuerzo.** | Pendiente |

## 4. Ideas nuevas y valiosas (solo las no cubiertas por ROADMAP.md)

> **Nota:** Los items N11-N14 han sido consolidados en ROADMAP.md por prioridad. Qué quedó en este documento son ideas aún no abordadas.
> **Actualización J6:** La matriz de fracciones hpf_fraccion_ignorada cubre 9 filas (8 MUERTO + 1 VIVO), matching Tests/fixtures/J6_SENSITIVITY_MATRIX.md, en lugar de la antigua afirmación de 6 de 21 controles.

## Próximos pasos prioritarios

1. Ejecutar F1: Arreglar fixture `KORG_MICROKORG` en `korgFixture.js` para pasar 4 tests críticos de golden roundtrip. **(En progreso - Ver F1 en ROADMAP.md)**
2. Consolidar ideas N11-N14 en ROADMAP.md **(Completado - items añadidos en revisión 2026-11-17)**
3. Limpiar estructura de tests de MIDITelemetryManager para reflejar bloques profile-aware.

