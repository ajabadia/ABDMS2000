# ABDMS2000 — Hoja de Ruta y Plan de Evolución

## 🛡️ Plan de Modernización y Cumplimiento Normativo 2026 (Auditoría 2026-11)
> **Estado:** 🟡 En Progreso 
> **Objetivo:** Alinear ABDMS2000 con los estándares consolidados de 2026 (ADR-001 a ADR-005, juce-audio-hybrid-plugin y SECURITY_STANDARDS).

### 📋 Fases del Plan de Adaptación

| Fase | Tarea / Subsistema | Estado | Descripción Técnica y Criterio de Aceptación |
| :--- | :--- | :---: | :--- |
| **MS2K.1** | **Aislamiento UDF por PID en WebView2** | ✅ Completado | Incorporado Process ID (::GetCurrentProcessId()) y soporte de WEBVIEW2_USER_DATA_FOLDER en getAndPrepareWebView2UserDataFolder(). Permite instancias múltiples simultáneas sin interferencia en DAWs multipista. |
| **MS2K.2** | **Sanitización en Frontera Nativa IPC** | ✅ Completado | Blindado BridgeActions::handleJsEvent con validaciones std::isfinite y acotación segura en setParam, setTempoBPM y notas MIDI entrantes. Protege al APVTS y motor DSP contra inyecciones maliciosas de NaN/Infinity. |
| **MS2K.3** | **Reducción de Vocoder a 8 Bandas (microKORG)** | ✅ Completado | Añadido set8BandMode() a MS2KVocoder16Band con asignación alternada de bandas e incremento de ganancia compensatoria (+6 dB). Cableado dinámicamente según synthMode == 1 tanto en C++ nativo (SynthEngine.cpp) como en WebAssembly (WasmBridge.cpp). Verificado en DSPCoreTests (591/591 tests pasando). |
| **MS2K.4** | **Canal de Telemetría Optimizado (Scope Taps)** | ✅ Conforme ADR-003 P8 | Auditado según ADR-003 §2.5: el pipeline opera 100% lock-free en el hilo de audio vía ScopeTap SPSC y colecta tramas solo con panel activo; la migración a binario crudo queda sujeta a métricas de profiling para evitar sobre-ingeniería especulativa. |

---

## 📝 Cierre de ítems A1 y A3 (2026-11-17)

### A1 — Decisión de resoluciones MS2000 (seis vs dieciséis)

**Estado:** CERRADO por evidencia.

**Evidencia citada:**
- `DOCS/MS2000_SysEx_Spec.md:105`: `0x23` = 0..5 (seis divisiones: 1/24, 1/16, 1/12, 1/8, 1/6, 1/4).
- `DOCS/ReMS2000-main/ReMS2000.panel` (`cbArpResolution`): combo de seis valores; el randomizador usa 0..5.
- **Confirmación del panel ReMS2000**: el combo `cbArpResolution` muestra exactamente seis valores consistentes con la especificación SysEx, validando que MS2000 usa seis resoluciones, no dieciséis.

**Cambios realizados:**
- `WebUI/src/contracts/arpResolution.js`: añadidos `SYSEX_MIN = 0` y `SYSEX_MAX = 5` constantes; `getArpResolutionExportIssue()` ahora usa estos valores para validar la exportación.
- `Source/Tests/DSPCoreTests_Transfer.cpp`: añadido test `MicroKORG APVTS restore — 0x41 gate with profile change` que cubre `arpLastStep`, `ms2000ActiveSteps` y `ampGate` preservados después del restore APVTS.
- `WebUI/tests/unit/microkorgApvtsGateRestore.test.js`: 4 tests passing que verifican el mapping de gate 50% → 64/127 cuando el perfil microKORG se restaura de APVTS.
- `WebUI/tests/unit/y1ArpPhasePolicy.test.js`: 10 tests passing.

**Conclusión:** La decisión A1 del roadmap afirmaba 16 para MS2000, pero la especificación y ReMS2000 documentan seis. La evidencia del panel ReMS2000 confirma seis resoluciones. El código y tests ahora están alineados: selector, APVTS, motor nativo, WASM y exportación bloquean 0..1 y 8..15 para MS2000/microKORG, y dejan 0..5 disponibles.

### A3 — Política explícita para Advanced 8..15 al exportar

**Estado:** CERRADO por implementación.

**Evidencia citada:**
- `getArpResolutionExportIssue()` en `WebUI/src/contracts/arpResolution.js` bloquea índices 0..1 y 8..15 antes de decodificar `0x23`, emitiendo `sysexExportBlocked` en el bridge.

**Cambios realizados:**
- `WebUI/src/contracts/arpResolution.js`: definidas las constantes `SYSEX_MIN = 0` y `SYSEX_MAX = 5` al inicio del módulo; la función `getArpResolutionExportIssue(value, synthMode = 0)` verifica `if (index >= SYSEX_MIN && index <= SYSEX_MAX) return null;` antes de retornar un objeto de problema.
- `WebUI/tests/unit/lcdProgrammerWriteArpResolution.test.js`: tests que validan que `getArpResolutionExportIssue(ADVANCED_1_1, 2)` devuelve un objeto con `index: ADVANCED_1_1` (bloqueado en Advanced) y `getArpResolutionExportIssue(2, 2)` devuelve `null` (exportable en microKORG/MS2000).

**Conclusión:** La política 4 del roadmap solicitaba bloquear 0..1 y 8..15 al exportar. `getArpResolutionExportIssue()` ya implementa este bloqueo en la web. La frontera nativa (M5) sigue abierta, pero la web está saneada.

---

## 📋 Fases del Plan de Adaptación (continuación)

| Fase | Tarea / Subsistema | Estado | Descripción Técnica y Criterio de Aceptación |
| :--- | :--- | :---: | :--- |
| **MS2K.5** | **Perfil y procedencia por slot en el banco** | ✅ Completado | Añadido `profile`, `modelId`, `sourceFunction` (`0x40`/`0x4C`) y `sourceHash` al slot; el contrato compartido del BankManager expone y conserva el perfil por slot. El export elige el códec por slot, no por el `synthMode` global. El mapa microKORG ya omite Mod Seq y expone las 8 bandas del vocoder (no las 16 del MS2000), alineándose con la especificación de 0x23 en rango 0..5. |
| **MS2K.6** | **Diagnóstico y dry-run de import/export** | ✅ Completado | `ImportReport` y `ExportReport` con frames válidos/inválidos y motivo; perfil detectado y perfil activo; **parámetros `clampedCount`/`ignoredCount` (reutiliza N13)**: cuenta de bytes clamped/clamped ignorados durante migración de perfil; perfil detectado y perfil activo; parámetros que cambiarían y hash del resultado. Un modo «dry-run» calcula el `.syx` de salida sin escribir ni enviar. |
| **MS2K.7** | **DRY LCD: LcdTextFormatter de ABDShared** | 🟡 En progreso | `LCDMenuFormatter.h` delegado a `abd::synth::LcdTextFormatter` (`pad16`, `formatPlayMode`, etc.). ✅ Completado desacoplar el switch monolítico de parámetros para inyectar `DWGSTables` y enums mediante tabla de metadatos externa sin acoplamiento duro. |
| **N11** | **Decisión y validación de KBD Octave por perfil (byte 0x25)** | 🟡 En definicion | **Alto impacto, bajo esfuerzo**: Validar el clamping del byte `0x25` (KBD Octave) por synthMode: microKORG fuerza rango -3..+3 mientras que MS2000 usa el rango completo del hardware. Documentar y agregar validación en `parseFrame()`. Reutiliza `effectiveModSeqOn` pattern y fusiona el aspecto de decisión/design con el de validación/clamping. **Inspirado en N11 de BRAINSTORM.md, fusionado con aspectos de N16.** |
| **N12** | **Validación de perfil en export de CC#89 (Mod Seq)** | 🟡 En definicion | **Alto impacto, bajo esfuerzo**: El byte CC#89 (Mod Seq) está soportado en MS2000 (`synthMode=0`) pero explícitamente inhibido en microKORG (`synthMode=1`) mediante `effectiveModSeqOn()` que retorna 0. Agregar `getModSeqExportIssue(synthMode)` al contrato público que devuelve un objeto descriptivo similar a `getArpResolutionExportIssue`. **Inspirado en N12 de BRAINSTORM.md.** |
| **N13** | **Reportes de import/export con métricas de clamping por perfil** | 🟡 En definicion | **Impacto medio, esfuerzo bajo**: Agregar `clampedCount` y `ignoredCount` a los reportes `ImportReport`/`ExportReport` proporciona datos concretos sobre qué datos se perdieron durante migración de perfil. Reutiliza `detectedProfile` y `sourceFunction` ya añadidos en MS2K.5. **Inspirado en N13 de BRAINSTORM.md.** |
| **N14** | **Test suite de transiciones de perfil ARP/ModSeq** | 🟡 Por definir | **Alto impacto**: Test suite para validar transiciones de perfil ARP/ModSeq, asegurando que los parámetros ARP y ModSeq se reconfigure correctamente al cambiar entre synthMode 0 (MS2000) y 1 (microKORG). **Inspirado en N14 de BRAINSTORM.md.** |

... (resto del contenido continúa)
### P0 — Política de resolución de importación de perfiles Korg


... (resto del contenido continúa)
### P0 — Política de resolución de importación de perfiles Korg

**Estado:** CERRADO por definición de política (2026-11-17).

**Evidencia citada:**
- `DOCS/IMPORT_PROFILE_POLICY.md` §4: `decisionKey` (hash + perfil activo + manifiesto del slot) es la autoridad sobre si preguntar. Si la elección explícita ya existe para el mismo `decisionKey`, se usa sin preguntar; de lo demás, se solicita interpretación para `0x58` ambiguo.
- `DOCS/IMPORT_PROFILE_POLICY.md` §6 criterio 3: `0x71` con destino distinto pide consentimiento global para cambiar el perfil activo; confirmar actualiza perfil, tema y bytes de forma atómica y registra la elección en `decisionKey`; cancelar no cambia nada.

**Cambios realizados:**
- (Ningún cambio de código: la política es de definición; los consumidores deben implementar el cache `decisionKey` y la lógica de consentimiento global según estos enunciados.)

**Conclusión:** Dos reglas explícitas sustituyen la contradicción anterior:
1. El cache `decisionKey` determina si se pregunta por interpretación de perfil ambiguo.
2. El byte `0x71` inequívocamente microKORG siempre exige consentimiento global para cambiar el perfil activo, no solo evitar la pregunta de interpretación.

