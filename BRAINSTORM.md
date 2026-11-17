# ABDMS2000 — BRAINSTORM de seguimiento

> **Estado:** documento de ideas. Nada de lo listado aquí se ha empezado.
> **Última revisión:** 2026-11-16 (sección 23: integración de `arpResolution`
> con automatización, controles, banco y Supersix).
> **Ejecución:** `ROADMAP.md` sigue siendo la fuente de verdad de las tareas
> comprometidas. Este archivo evita duplicarlas, explica el porqué y prioriza lo
> que todavía no tiene sitio en el roadmap.

---

## 1. Regla de producto: Supersix no es paridad

- **MS2000 (`synthMode = 0`) y microKORG (`synthMode = 1`)** son modos de
  **paridad**. A nivel de DSP no se cambia su comportamiento sin evidencia
  (MIDI Implementation, manual, emulador o hardware) y sin un test que demuestre
  que el cambio no altera el resultado de los otros modos fieles.
- **Supersix** es el modo libre. Puede añadir voces, ondas, modulación, pasos,
  resoluciones o cualquier extensión creativa. Lo que no puede es filtrar
  comportamiento nuevo hacia MS2000/microKORG.
- En el árbol actual **no existe la cadena `Supersix`**: el perfil libre se llama
  **Advanced** (`synthMode = 2`). En este documento se usa «Supersix» como nombre
  de producto y «Advanced» como nombre actual del código. Renombrarlo es una
  decisión aparte; hasta entonces, cualquier implementación debe hablar de
  `synthMode = 2` y no inventar un cuarto perfil.
- Toda idea de este documento declara su ámbito:
  `[Paridad]`, `[Supersix]` o `[Ambos]`.

Consecuencia práctica: una idea que solo tenga sentido en Supersix **no debe**
resolver un problema de MS2000/microKORG cambiando el DSP fiel. Si el problema
es de paridad, se corrige con evidencia y se prueba contra el original.

---

## 2. Lo que esta revisión ha verificado

No se ha implementado nada. Estas son las comprobaciones que cambian el orden de
las propuestas:

1. **`ROADMAP.md` y la especificación del MS2000 se contradicen.**
   - `DOCS/MS2000_SysEx_Spec.md` (byte `0x23`) documenta
     `0..5 = 1/24, 1/16, 1/12, 1/8, 1/6, 1/4`.
   - `DOCS/ReMS2000-main/ReMS2000.panel` usa un combo de seis valores para
     `cbArpResolution` y randomiza `0..5`.
   - `ROADMAP.md` (revisión A1) afirma que **MS2000 conserva 16**. Esa lectura no
     está sostenida por la evidencia que el propio roadmap cita.
2. **La premisa literal de la propuesta 1 no coincide con el código actual.**
   `arpResolutionOptions` **no** recorta 0 y 1 en MS2000: devuelve los 16 valores;
   el filtro 2..7 se aplica solo a microKORG. El problema real es peor: la UI de
   MS2000 ofrece divisiones que el hardware no tiene y el motor las acepta.
3. **La propuesta 2 ya está resuelta en la UI y en la exportación web.**
   `effectiveArpResolution` recorta al leer (11 → 7 en microKORG) sin reescribir
   el APVTS, y `getArpResolutionExportIssue` bloquea lo no representable. Lo que
   queda es la frontera nativa/automatización (M5), no un clamp dentro del
   drawer.
4. **La propuesta 3 está resuelta en la WebUI y en el host.** `formatArpGateDisplay`
   muestra 0..100 % en MS2000, microKORG y Advanced, y el knob y el eco del LCD
   comparten ese formateador. El registro declara `displayScale` 0..100 % y el
   parámetro nativo usa `withStringFromValueFunction` sin rama por perfil.
5. **La propuesta 4 ya tiene guard.** `getArpResolutionExportIssue` rechaza
   0..1 y 8..15 antes de escribir `0x23`; el bridge emite
   `sysexExportBlocked`. No hay que volver a diseñarlo, salvo para la frontera
   nativa.
6. **La propuesta 6 ya tiene test de códec.** `arpResolutionCodec.test.js`
   cubre 2..7 ↔ 0..5 sobre los golden. Si MS2000 son seis, el test debe exigir
   que 0..1 no sean seleccionables, no solo que el byte se escriba bien.
7. **La propuesta 9 ya existe, pero fija la política equivocada.**
   `testEngineArpResolutionClamp` comprueba 0/11/15 en MS2000 y espera que se
   conserven. Si el oracle confirma seis, hay que cambiar las expectativas, no
   añadir otro test paralelo.
8. **Ya hay una base de perfiles.** `Scripts/hardware_profiles.js` y
   `ARP_RESOLUTION_HARDWARE` existen; el roadmap aplazó una tabla universal por
   prematura. La contradicción de resolución demuestra que ese aplazamiento ya
   no es gratis.

---

## 3. Ranking de valor

El orden combina impacto en fidelidad, riesgo de pérdida de datos y coste de
oportunidad. No es un orden de implementación: varias ideas se solapan y deben
entrar juntas.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **P0 CERRADO** | **MS2000: seis resoluciones, no dieciséis** | Paridad | Resuelta: el `DOCS/MS2000_SysEx_Spec.md:105` documento que `0x23` = 0..5 (seis divisiones: 1/24, 1/16, 1/12, 1/8, 1/6, 1/4). El `WebUI/src/contracts/arpResolution.js` filtra por perfil y `BridgeActions.cpp` bloquea 8..15 para MS2000/microKORG. El motor APVTS usa 0..127 pero el export guard sincroniza a 0x23. Aceptación: fidelidad recuperada; no hay duplicidad con el roadmap A1. | Hecho 2026-11-17 |
| 2 | **N1** | **Perímetro Supersix/paridad con test de aislamiento DSP** | Ambos | Convierte la regla «Supersix libre, fieles intactos» en una prueba que falla si una función nueva se filtra a MS2000/microKORG. | Nuevo |
| 3 | **N2** | **Pipeline único de importación `.syx` + `ImportPlan`** | Ambos | El cambio reciente vive en un solo handler; el BankManager y futuras entradas pueden volver a olvidar el perfil. Un plan único hace imposible esa clase de regresión. | Nuevo |
| 4 | **N3** | **Proyección de perfil observable (sin coerciones silenciosas)** | Paridad | Resolución, gate, timbre, DWGS y Mod Seq se recortan en sitios distintos sin decir qué se perdió. Una proyección única devuelve valor, estado y motivo. | Nuevo |
| 5 | **N4** | **Manifiesto de capacidades por perfil, generado** | Ambos | La regla de resolución está duplicada en JS, `SynthEngine`, `WasmBridge`, `Arpeggiator` y tests. Sin una fuente generada, la próxima regla se implementará otra vez en tres sitios. | Nuevo (promueve la idea 5) |
| 6 | **N5** | **Perfil y procedencia por slot en el banco** | Ambos | El banco es el consumidor real del selector; exportar un slot microKORG con la app en MS2000 no puede depender del modo vivo. Ya está en el punto 7 del roadmap; falta la procedencia. | Roadmap #7 |
| 7 | **N6** | **Diagnóstico y dry-run de import/export** | Ambos | Una trama inválida hoy devuelve `null` sin explicación y un banco puede recortar programas sin que el usuario vea cuáles. | Nuevo |
| 8 | **N7** | **Contrato de unidad del gate** | Paridad | El wire (NRPN/CC 00 0A) es 0..100 %; el motor nativo del APVTS es 0..127 sin transformar; el display web projeta 0..100 % en los tres perfiles mediante `displayScale: { min: 0, max: 127, unit: 'count' }`. El registro declara el unit=`count` y el host proyecta a `%` sin rama por perfil. **Hecha 2026-11-16:** el registro `ParameterRegistry.gen.*` declara `displayScale`. **Pendiente:** test C++ `testEngineArpGateProfileMirror` que confirme el layout nativo: raw 0..127 en MS2000/Advanced, porcentaje en microKORG, y que sin fuente de perfil se queda en crudo. *Hecho 2026-11-17:* fix `Xform::GatePercent` en `fromEngineValue` (`Source/MIDI/MS2000HardwareProgram.h`).
| 9 | **N8** | **Vectores de conformidad JS ↔ C++** | Paridad | Los dos lados comparten fixture, pero no vectores de detección/decodificación/reencode. Un desfase de dos posiciones en `0x23` puede pasar en un lado y no en el otro. | Nuevo |
| 10 | **N9** | **Reloj musical único (arp, Mod Seq, Delay, LFO)** | Ambos | Hay varias tablas de división con etiquetas y pasos por beat duplicados. Unificarlas evita otra discrepancia seis/16 y prepara Supersix. | Nuevo |
| 11 | **N10** | **Ingreso MIDI con guardrails y auditoría** | Paridad | NRPN/CC y la automatización del host no pasan por la UI; pueden escribir valores fuera de perfil sin que nadie lo vea. | Roadmap #5 / M5 |
| 12 | **N11** | **Defaults y corpus de paridad por perfil** | Paridad | El INIT y el gate por defecto pueden no coincidir con el hardware; hoy solo hay un golden por perfil y no se recorren los 128 presets. | Nuevo |
| 13 | **N12** | **Robustez del detector de importación** | Ambos | El detector recorre bytes arbitrarios y un banco `0x4C` se desempaqueta una vez por programa. En archivos grandes puede bloquear la UI. | Nuevo |
| 14 | **N13** | **Tabla de offsets y semántica por perfil, generada** | Ambos | La confusión `0x0C`/`0x0E`/`0x25` ya se ha repetido varias veces en roadmap, código y tests; una tabla canónica generada la hace imposible de reintroducir. | Nuevo (2026-11-16) |
| 15 | **N14** | **Estricto en el códec: 7 bits, longitud exacta, sin bytes de sobra** | Ambos | `unpackKorg7to8` ignora el payload sobrante y acepta bytes ≥ `0x80`; un archivo corrupto se convierte en datos plausibles. | Nuevo (2026-11-16) |
| 16 | **N15** | **Corpus legado de `.syx` de versiones anteriores** | Ambos | Los arreglos de `0x71`, `0x58` y offsets cambian la salida; sin corpus legado, una corrección puede romper los archivos que el usuario ya tiene. | Nuevo (2026-11-16) |
| 17 | **N16** | **Una sola política de nombres al importar** | Ambos | Hoy conviven tres: nombre crudo de 12 B, `getProgramAddress(i)` y `"program_" + i`. El usuario ve etiquetas distintas según la ruta. | Nuevo (2026-11-16) |
| 18 | **B1** | **KBD Octave por programa en la memoria nativa** | Paridad | El bloque nativo de 384 B no tiene hueco para `0x25`: presets y `.abdbank` no conservan el valor por plaza. Ver §12.2. | Nuevo (2026-11-16) |
| 19 | **B2** | **Protocolo de validación con hardware real** | Paridad | Sin checklist ni evidencia, la paridad del banco es una conclusión del código; el emulador disponible es MS2000. Ver §12.2. | Nuevo (2026-11-16) |
| 20 | **B3** | **Pruebas del Bank Manager: banco, captura y persistencia** | Ambos | Los `abdbank*` cubren export e import, no `.abdbank`, captura, recarga ni drag-and-drop. Ver §12.2. | Nuevo (2026-11-16) |
| 21 | **B4** | **Documentación normativa del banco** | Ambos | No hay spec del banco `0x4C` y el README del fixture ya contradice al código en `0x25`. Ver §12.2. | Nuevo (2026-11-16) |
| 22 | **D1** | **Registro de decisiones de paridad (ADR corto)** | Paridad | Las decisiones ya tomadas se reabren porque viven en prosa fechada. Ver §12.2. | Nuevo (2026-11-16) |
| 23 | **D2** | **Changelog de formato con impacto en archivos de usuario** | Ambos | Cada arreglo cambia el significado de un `.syx` antiguo y el usuario no tiene registro. Ver §12.2. | Nuevo (2026-11-16) |
| 24 | **K1** | **Contrato de transposición explícito y probado** | Paridad | El keybed transpone y el MIDI entrante no: hoy solo está en comentarios, sin pruebas. Ver §13.2. | Nuevo (2026-11-16) |
| 25 | **K2** | **Sin CC/NRPN de KBD Octave en el original** | Paridad | El roadmap #5 lo lista como pendiente y la implementación rev. 1.4 no define mensaje para él. Ver §13.2. | Nuevo (2026-11-16) |
| 26 | **K3** | **Un solo dueño del shift y UI que lo muestre** | Ambos | El valor es invisible y dos caminos podrían aplicarlo. Ver §13.2. | Nuevo (2026-11-16) |
| 27 | **K4** | **Vectores de borde del byte con signo** | Ambos | Falta `−1 = 0xFF` y la identidad MS2000 con APVTS distinto del raw. Ver §13.2. | Nuevo (2026-11-16) |
| 28 | **K5** | **Transposición real como libertad de Supersix** | Supersix | Libertad que los modos fieles no pueden tener. Ver §13.2. | Nuevo (2026-11-16) |
| 29 | **S1** | **Prohibido el éxito silencioso en el parser SysEx** | Paridad | `0x41` desconocido y `0x4E` responden éxito sin cambiar nada. Ver §14.2. | Nuevo (2026-11-16) |
| 30 | **S2** | **Política de canal `0x3n` y eco** | Paridad | El eco ya es correcto; falta decidir el filtrado y probarlo. Ver §14.2. | Nuevo (2026-11-16) |
| 31 | **S3** | **Identidad y formato SysEx propios de Supersix** | Supersix | `0x58`/254 B no pueden llevar el estado extendido. Ver §14.2. | Nuevo (2026-11-16) |
| 32 | **S4** | **Matriz de cobertura de funciones por perfil** | Ambos | La cobertura solo se reconstruye leyendo el `if/else`. Ver §14.2. | Nuevo (2026-11-16) |
| 33 | **C4** | **Un solo detector, tres implementaciones** | Ambos | El detector de una línea decide el perfil del motor y no coincide con el C++. Ver §10.2 X4. | Alias de X4 |
| 34 | **C5** | **Precedencia de perfil con motivo y consentimiento** | Ambos | Cuatro fuentes de perfil y un cambio global silencioso al importar. Ver ROADMAP I12. | Alias de I12 |
| 35 | **C3** | **Diferencial C++↔JS sobre presets y golden** | Ambos | Dos implementaciones que nadie compara byte a byte. Ver ROADMAP I7. | Alias de I7 |
| 36 | **C1** | **Gate de artefactos generados (ROM incluido)** | Ambos | 32.512 B duplicados sin comprobación. Ver ROADMAP N18/F3. | Alias de F3/N18 |
| 37 | **C2** | **Matriz de cobertura por capa + gate agregado** | Ambos | La cobertura C++/Web solo se sabe leyendo dos suites. Ver ROADMAP S4/W8. | Alias de S4/W8 |
| 38 | **R4** | **`0x41` con clamp de perfil para `arpResolution`** | Paridad | Guarda 10, suena 7 y bloquea la exportación. Ver §16.2. | Nuevo (2026-11-16) |
| 39 | **R3** | **`0x23` fuera de rango y fin del recorte silencioso** | Ambos | `0x23 = 9` se convierte en 1/4 sin aviso. Ver §16.2. | Nuevo (2026-11-16) |
| 40 | **R2** | **Matriz de fixtures y `expectedParams`** | Ambos | Las expectativas semánticas viven en el código, no en el manifiesto. Ver §16.2. | Nuevo (2026-11-16) |
| 41 | **R1** | **Paridad de comportamiento del WASM** | Ambos | La tercera capa no tiene prueba de clamp. Ver §22.3 W4. | Alias de W4 |
| 42 | **P1** | **Resolver 6 vs 16 en MS2000 y alinear las capas** | Paridad | El repo se contradice y el DSP del MS2000 usa divisiones no representables. Ver §17.3. | Nuevo (2026-11-16) |
| 43 | **P3** | **Guard en el borde nativo (C++)** | Ambos | El JS bloquea y el C++ recorta: dos resultados para la misma acción. Ver §17.3. Hecho 2026-11-16: `arpResolutionExportIssue` en `BridgeActions` bloquea programa y banco, con test C++. | Hecho (2026-11-16) |
| 44 | **P2** | **Política de banco: un slot no representable** | Ambos | El guard de banco usa el valor vivo, no el de cada plaza. Ver §17.3. Parcial 2026-11-16: `buildSyxFile` bloquea el fichero entero si un raw trae `0x23 > 5`, pero la política por slot y el traslado al origen compartido siguen abiertos (ver B5). | Parcial (2026-11-16) |
| 45 | **P4** | **Código de error estable para bloquear/recortar** | Ambos | UI e informe dependen de una frase en inglés. Ver §17.3. | Nuevo (2026-11-16) |
| 46 | **Q1** | **Matriz de sample rate del motor (44.1/48/96)** | Paridad | 96 kHz es la tasa menos probada y los coeficientes deben ser invariantes. Ver §18.3. | Nuevo (2026-11-16) |
| 47 | **Q2** | **Saneado numérico y test de extremos** | Paridad | Sin guardas de NaN/denormal en `Source/Core`. Ver §18.3. | Nuevo (2026-11-16) |
| 48 | **Q3** | **Mapa de confianza de fidelidad por módulo** | Paridad | «Fiel» sin distinguir medido/derivado/supuesto no es verificable. Ver §18.3. | Nuevo (2026-11-16) |
| 49 | **Q4** | **Render determinista + CPU como puerta** | Ambos | El benchmark existe pero no bloquea y no hay test de repetición. Ver §18.3. | Nuevo (2026-11-16) |
| 50 | **Q5** | **Versión del estado del plugin y migración** | Ambos | El proyecto del DAW no tiene versión ni compatibilidad probada. Ver §18.3. | Nuevo (2026-11-16) |
| 51 | **B5** | **Un solo BankManager: eliminar el fork `WebUI/abdbank`** | Ambos | El guard del banco se añadió a mano en la copia sincronizada; el origen compartido queda atrás y cada edición agranda la deriva. Ver §19.3. | Nuevo (2026-11-16) |
| 52 | **N17** | **Un solo productor de `.syx` y test de perímetro** | Ambos | El bypass de esta sesión no fue un bug de una función, sino de tener cuatro productores con guardas distintas. P3 cierra el C++ actual, no la clase de regresión. Ver §19.3. | Nuevo (2026-11-16) |
| 53 | **Q6** | **Puerta de RT-safety del audio thread** | Ambos | No hay prueba que impida una allocación, un lock o un log dentro de `processBlock`; es la causa típica de clics que ninguna suite detecta. Ver §19.3. | Nuevo (2026-11-16) |
| 54 | **T1** | **E2E del plugin empaquetado (WebView2) en host real** | Ambos | El cableado del bridge solo se prueba con mocks y regex; una regresión en el plugin real no la ve ninguna suite. Ver §19.3. | Nuevo (2026-11-16) |
| 55 | **N18** | **Preflight de artefactos generados y error accionable** | Ambos | En este checkout falta `modelContracts.gen.js` y dos tests fallan en aislamiento con un `TypeError` que no dice qué regenerar. Ver §19.3. | Nuevo (2026-11-16) |
| 56 | **X8** | **MPE y microtuning en Supersix** | Supersix | Es la libertad de producto con más valor añadido y no existe en los perfiles fieles; debe nacer aislada por N1. Ver §19.3. | Nuevo (2026-11-16) |
| 57 | **X9** | **Oversampling opcional en Supersix** | Supersix | El alias de los osciladores VA se puede reducir sin tocar la fidelidad (OFF en MS2000/microKORG) y con latencia declarada. Ver §19.3. | Nuevo (2026-11-16) |
| 58 | **N19** | **Contrato y hardening del bridge WebView2** | Ambos | `handleJsEvent` ejecuta acciones privilegiadas (updater, ficheros) sin esquema, tamaño ni origen declarados. Ver §19.3. | Nuevo (2026-11-16) |
| 59 | **U1** | **Undo/redo de edición en la WebUI** | Ambos | Editar es destructivo hasta el WRITE y solo existe COMPARE A/B; un arrastre accidental no se puede deshacer. Ver §19.3. | Nuevo (2026-11-16) |
| 60 | **U2** | **Puerta de accesibilidad y teclado** | Ambos | La UI imita un panel físico con controles propios; sin gate, el foco y las etiquetas se rompen sin que nadie lo note. Ver §19.3. | Nuevo (2026-11-16) |
| 61 | **S5** | **Un formateador de resolución por perfil para selector y eco LCD** | Ambos | El selector muestra 1/4 y el eco del LCD puede escribir 1/1 para el mismo valor guardado. Ver §20.3. | Nuevo (2026-11-16) |
| 62 | **S6** | **Estado por opción: hardware, exportable o Supersix** | Ambos | El selector ofrece valores que la exportación bloquea después; el aviso llega tarde. Ver §20.3. | Nuevo (2026-11-16) |
| 63 | **S7** | **Divergencia guardado/efectivo visible y accionable** | Ambos | A2 conserva el valor guardado; hoy no hay forma de ver que el patch dice 1/1 y suena 1/4. Ver §20.3. | Nuevo (2026-11-16) |
| 64 | **X10** | **Supersix: paleta extendida de divisiones y rate libre** | Supersix | El modo libre sigue limitado a las 16 divisiones del Korg y no puede exportarlas. Ver §20.3. | Nuevo (2026-11-16) |
| 65 | **S8** | **Audición del selector (preview del arp)** | Ambos | La resolución es una decisión musical y hoy solo se elige por etiqueta. Ver §20.3. | Nuevo (2026-11-16) |
| 66 | **V1** | **Índice de patrón seguro (Alt2 de una nota, rango y tipo en caliente)** | Paridad | `Alt2` con una nota y rango 1 calcula `size - 2` sobre `size_t`: lectura fuera del vector. Ver §21.3. | Nuevo (2026-11-16) |
| 67 | **V2** | **Key Sync real: el parámetro hoy no se lee** | Paridad | `arpKeySync` existe en UI, APVTS y layout nativo, pero `keySync_` no interviene en el disparo. Ver §21.3. | Nuevo (2026-11-16) |
| 68 | **V3** | **Apagado de nota garantizado (gate, swing, rest y Trigger)** | Paridad | Hay caminos que encienden una nota sin emitir su `noteOff`; con gate 100 % y swing quedan voces colgadas. Ver §21.3. | Nuevo (2026-11-16) |
| 69 | **V4** | **Programación sample-accurate y catch-up por bloque** | Paridad | Un paso por bloque y eventos al inicio del buffer: el tempo del arp depende del tamaño de bloque. Ver §21.3. | Nuevo (2026-11-16) |
| 70 | **V5** | **Fase y transporte del host** | Ambos | Al arrancar el transporte se reinicia el Mod Seq y no el arp; el PPQ se guarda y no se usa. Ver §21.3. | Nuevo (2026-11-16) |
| 71 | **V6** | **Auditoría de Swing por perfil** | Paridad | `arpSwing` se aplica en los tres perfiles pero solo microKORG tiene byte nativo; falta decidir si MS2000 lo tiene. Ver §21.3. | Nuevo (2026-11-16) |
| 72 | **V7** | **Latch fiel al soltar** | Paridad | Apagar Latch con teclas pulsadas borra el patrón en vez de dejar de retener. Ver §21.3. | Nuevo (2026-11-16) |
| 73 | **V8** | **Corpus de eventos y puerta de paridad del arp** | Ambos | No hay golden de orden, latch, máscara ni Trigger; V1–V3 podrían volver sin que la suite lo note. Ver §21.3. | Nuevo (2026-11-16) |
| 74 | **W1** | **Matriz de conformidad 16×3 generada y compartida** | Ambos | La regla vive en cinco implementaciones y cada suite prueba una parte distinta. Ver §22.3. | Nuevo (2026-11-16) |
| 75 | **W2** | **Matriz de transiciones de perfil 3×3** | Paridad | El motor C++ no prueba microKORG→Advanced y el WASM tiene una restauración propia sin test. Ver §22.3. | Nuevo (2026-11-16) |
| 76 | **W3** | **Guard nativo completo 16×3 y hex dump** | Paridad | El test nativo solo cubre Advanced con 11; MS2000, microKORG heredado y el volcado hex no se ejercitan. Ver §22.3. | Nuevo (2026-11-16) |
| 77 | **W4** | **Paridad SynthEngine ↔ WasmBridge** | Ambos | `arpResolutionRaw_` y el recorte del perfil están duplicados; ninguna prueba ejecuta la ruta WASM. Ver §22.3. | Nuevo (2026-11-16) |
| 78 | **W5** | **Códec e importación de 0x23 fuera de rango** | Paridad | `min(raw,5)` convierte un byte inválido en 1/4 sin avisar y la reexportación lo reescribe. Ver §22.3. | Nuevo (2026-11-16) |
| 79 | **W6** | **Recall de estado y preset con valor fuera de rejilla** | Ambos | A2 conserva el crudo, pero no hay prueba de guardar/cargar un proyecto con 11 y cambiar de perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 80 | **W7** | **Invariantes de randomizer, factory y presets por perfil** | Ambos | El randomizer comparte rejilla, pero nada afirma que lo generado sea exportable en cada perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 81 | **W8** | **Mapa de cobertura y puerta de CI** | Ambos | La cobertura está repartida en ocho ficheros sin una vista única de comportamiento × perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 82 | **Y1** | **Cambio de resolución sin salto de fase** | Paridad | `setSyncResolution` recalcula la duración y deja el contador: el paso siguiente llega antes o tarde. Ver §23.3. | Nuevo (2026-11-16) |
| 83 | **Y2** | **Dominio de automatización y valor efectivo** | Ambos | El host escribe 0..15 sin pasar por la UI; el motor recorta su copia y el lane sigue diciendo 1/1. Ver §23.3. | Nuevo (2026-11-16) |
| 84 | **Y3** | **Etiquetas por perfil generadas en el registro** | Ambos | Cada consumidor filtra o indexa la misma lista de 16 a su manera. Ver §23.3. | Nuevo (2026-11-16) |
| 85 | **Y4** | **Paso por encoder/teclado sobre la rejilla del perfil** | Ambos | El selector no tiene paso ni salto: flechas y encoder pueden caer en valores no representables. Ver §23.3. | Nuevo (2026-11-16) |
| 86 | **Y5** | **Perfil de la plaza como autoridad del guard** | Paridad | El guard usa el modo vivo; una plaza con otro perfil se exporta con el veredicto equivocado. Ver §23.3. | Nuevo (2026-11-16) |
| 87 | **Y6** | **Supersix: rate modulable y por paso** | Supersix | La resolución es estática incluso en el modo libre; X10 amplía la paleta, no la modulación. Ver §23.3. | Nuevo (2026-11-16) |

---

## 4. Fichas de las ideas

### P0 — MS2000: seis resoluciones, no dieciséis `[Paridad]`

**Problema.** La decisión A1 del roadmap afirma 16 para MS2000, pero la
especificación y ReMS2000 documentan seis. El código actual hace lo peor de los
dos mundos: la UI de MS2000 ofrece 0..15 y el DSP los acepta; la exportación
bloquea 0..1 y 8..15, así que el usuario puede preparar un sonido que luego no
puede guardar.

**Evidencia que hay que resolver antes de tocar código.**

1. `DOCS/MS2000_SysEx_Spec.md:105`: `0x23` = 0..5.
2. `DOCS/ReMS2000-main/ReMS2000.panel` (`cbArpResolution`): combo de seis
   valores; el randomizador usa 0..5.
3. `ROADMAP.md`, revisión A1: afirma 16. La cita no sostiene esa conclusión.
4. `WebUI/src/contracts/arpResolution.js`: MS2000 y Advanced reciben los 16.
5. `Source/Core/SynthEngine.cpp:660-662`: solo microKORG recorta.
6. `Source/Wasm/WasmBridge.cpp:395 y 502`: solo microKORG recorta.
7. `Source/DSP/Sequencer/Arpeggiator.cpp:99-106`: solo microKORG recorta.
8. `Source/Tests/DSPCoreTests.cpp:4700-4713`: fija 16 para MS2000.

**Recomendación.** Fijar **seis** para MS2000. La carga de la prueba está en
quien defienda 16: la spec y ReMS2000 coinciden en 0..5. El oracle sirve para
confirmar y documentar la decisión, no para mantener indefinidamente una
ambigüedad que ya afecta a la UI y a la exportación.

**Oracle propuesto (sin implementar).** Ejecutar un programa con `0x23 = 6..15`
en el emulador MS2000 (`ms2000_emulator.exe`) y observar el periodo del arp o el
valor que devuelve el dump. Si el emulador no está disponible, usar hardware o la
MIDI Implementation oficial. Guardar el resultado en `DOCS/MS2000_SysEx_Spec.md`
con la fecha y la fuente. La decisión no debe quedar en «un documento dice X y el
roadmap dice Y».

**Si el oracle confirma seis.**

- `ARP_RESOLUTION_HARDWARE` deja de ser un único 2..7 y pasa a ser una máscara
  por perfil.
- `arpResolutionOptions` filtra también MS2000; la UI no debe ofrecer 0..1 ni
  8..15.
- `clampArpResolution` se aplica a MS2000 y microKORG; Supersix conserva 0..15.
- `SynthEngine`, `WasmBridge` y `Arpeggiator` dejan de usar
  `synthMode == 1` como sinónimo de «hardware de seis»; el perfil debe llevar
  la capacidad.
- `testEngineArpResolutionClamp` cambia sus expectativas: MS2000 0 → 2, 11 → 7,
  15 → 7; Advanced conserva 0/11/15.
- El guard de exportación sigue siendo 2..7; si la UI ya no ofrece el resto, el
  guard pasa a ser una defensa de frontera, no la única barrera.
- `arpResolutionCodec.test.js` sigue cubriendo 2..7 ↔ 0..5 y añade que 0..1 no
  son seleccionables en MS2000.

**Criterio de aceptación.** Selector, APVTS, motor nativo, WASM, SysEx, NRPN y
tests dicen lo mismo para los tres perfiles. Ningún camino de MS2000 acepta
0..1 ni 8..15; ninguno de Supersix los recorta.

**Por qué es la primera.** No es una preferencia de UI: es fidelidad de hardware
y elimina la contradicción que hoy contamina roadmap, tests y exportación.

---

### N1 — Perímetro Supersix/paridad con test de aislamiento DSP `[Ambos]`

**Problema.** Las condiciones `synthMode ==` están repartidas por `SynthEngine`,
`WasmBridge`, `Arpeggiator`, `VoiceManager`, `SynthProfile` y la UI. Una función
nueva de Supersix puede activarse por accidente en MS2000/microKORG, y no hay
ninguna prueba que compare el render fiel con las extensiones apagadas.

**Propuesta.**

- Definir una lista explícita de capacidades exclusivas de Supersix: 32 voces,
  512 DWGS, 8 slots de Virtual Patch, Mod Seq extendido y divisiones 0..15.
  La máscara de 8 pasos **no** es exclusiva: microKORG también la tiene. La
  lista debe vivir en el manifiesto de N4, no en prosa.
- Añadir `RenderParityGuardTests` (C++ y/o WASM):
  - renderizar el mismo MIDI y los mismos parámetros en `synthMode = 0` y `1`;
  - repetir con cada capacidad Supersix en su valor extremo (por ejemplo,
    `osc1DwgsWave = 511`, `modSeqOn = 1` y 8 slots de Virtual Patch);
  - comparar muestra a muestra o hash contra el render base.
- Añadir el mismo guard a la frontera SysEx/NRPN: un `0x41` o un CC que activa
  una capacidad Supersix no debe cambiar el estado audible de MS2000/microKORG.
- Regla de revisión: un nuevo `if (synthMode == 2)` en DSP debe venir con un test
  que demuestre que 0/1 no cambian.

**Criterio de aceptación.** Si una extensión exclusiva de Supersix se filtra a
un modo fiel, el test falla con el parámetro y la muestra exactos. El render de
MS2000 y microKORG es idéntico con esas extensiones en cualquier valor. Las
capacidades compartidas (por ejemplo, la máscara de 8 pasos de microKORG) se
prueban aparte y no entran en este guard.

**Por qué.** Es la formulación ejecutable de la regla del usuario. Sin este
guard, cada feature de Supersix es una oportunidad de romper la paridad.

---

### N2 — Pipeline único de importación `.syx` + `ImportPlan` `[Ambos]`

**Problema.** La detección de perfil reciente vive en
`triggerSysexFileInput` (`WebUI/src/app.js`). El BankManager tiene su propio
importador (`WebUI/abdbank`, artefacto sincronizado) y el menú nativo, el
drag-and-drop o una futura entrada pueden importar sin pasar por esa detección.
Además, el cambio de perfil ocurre sin explicar al usuario que toda la UI va a
cambiar de personalidad.

**Propuesta.**

- Extraer una función pura `planKorgImport(bytes, activeProfile)` que devuelva:

```js
{
  frames: [{ modelId, function, profile, programCount, valid, reason }],
  detectedProfile,          // 0 | 1 | null
  requiresProfileSwitch,    // bool
  targetProfile,            // 0 | 1 | 2
  mixedProfiles,            // bool
  ambiguous,                // 0x58 sin marca suficiente
  warnings: [{ code, frameIndex, message }],
  programs: [...],          // programas normalizados, si aplica
  reencodePolicy            // 'preserve-raw' | 'convert' | 'reject'
}
```

- Un único `applyImportPlan` en el bridge decide: importar, cambiar perfil y
  importar, o rechazar con motivo. Todos los entry points lo usan.
- Si hay cambio de perfil, mostrar un aviso con acción: «Se detectó microKORG;
  cambiar el perfil e importar» / «Cancelar». Para `0x71` (inequívoco) puede ser
  automático con aviso; para `0x58` ambiguo, preguntar.
- Si el archivo mezcla perfiles, no elegir uno en silencio: rechazar o pedir
  selección por programa/banco.
- Implementar el contrato en el origen compartido del BankManager, no editando
  a mano `WebUI/abdbank` (AGENTS.md).

**Criterio de aceptación.** Archivo individual, drag-and-drop, menú nativo,
BankManager y cualquier entrada futura comparten el mismo plan y los mismos
tests. Ningún import cambia el perfil sin un aviso o una regla explícita. Un
`.syx` malformado devuelve un motivo, no un `null` silencioso.

**Por qué.** El cambio actual resuelve el caso principal, pero deja la misma
trampa para el siguiente importador. Un plan único convierte «el llamador no se
acordó» en un error imposible de compilar/probar.

---

### N3 — Proyección de perfil observable (sin coerciones silenciosas) `[Paridad]`

**Problema.** `effectiveArpResolution`, `effectiveTimbreMode`,
`effectiveDwgsWave` y `effectiveModSeqOn` devuelven un valor, pero no dicen si
se recortó, se tradujo o se ignoró. El usuario guarda 1/1, entra en microKORG,
oye 1/4 y no sabe si el preset cambió. Lo mismo ocurre con el gate, el Split o
las 512 ondas.

**Propuesta.**

- Introducir una proyección pura:

```js
projectParam('arpResolution', 11, 1)
// { value: 7, stored: 11, status: 'clamped',
//   reason: 'microKORG 0x23 = 0..5', wireValue: 5 }
```

Estados mínimos: `exact`, `clamped`, `translated`, `ignored`, `blocked`.

- La UI, el LCD, la exportación, el bridge y el ingreso MIDI consumen el mismo
  resultado. El valor guardado no se reescribe salvo en una transición de perfil
  deliberada.
- Un `status !== 'exact'` se puede mostrar como badge, aviso de LCD o entrada en
  el informe de import/export (N6). En Supersix no se recorta por diseño; en
  MS2000/microKORG la coerción es legítima, pero debe ser visible.

**Criterio de aceptación.** Los casos 11 → 7, Split → Layer, Mod Seq → off,
DWGS 200 → 63 y gate 127 → 100 % devuelven el mismo objeto en UI y en tests.
Exportar un valor `blocked` no escribe bytes; exportar uno `clamped` avisa antes.

**Por qué.** Centraliza las reglas que hoy están en funciones `effective*`
separadas y convierte la pérdida de datos silenciosa en una decisión visible.

---

### N4 — Manifiesto de capacidades por perfil, generado `[Ambos]`

**Problema.** Una misma regla se implementa en JS, `SynthEngine`, `WasmBridge`,
`Arpeggiator`, `SysExManager` y tests. La resolución 6/16 es el caso actual; el
gate, DWGS, timbre y Mod Seq tienen el mismo patrón. `Scripts/hardware_profiles.js`
ya existe, pero solo cubre una parte y el roadmap aplazó ampliarlo.

**Propuesta.**

- Convertir `Scripts/hardware_profiles.js` en la tabla canónica de capacidades:

```js
ms2000:   { parity: true,  arp: { min: 2, max: 7, wireMin: 0, wireMax: 5 },
            gate: { wire: 'percent', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'split', 'layer', 'vocoder'],
            dwgsMax: 63, modSeq: true, vocoderBands: 16, voices: 4 },
microkorg:{ parity: true,  arp: { min: 2, max: 7, wireMin: 0, wireMax: 5 },
            gate: { wire: 'percent', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'layer', 'vocoder'],
            dwgsMax: 63, modSeq: false, vocoderBands: 8, voices: 4 },
supersix: { parity: false, arp: { min: 0, max: 15 },
            gate: { wire: 'internal', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'split', 'layer', 'vocoder'],
            dwgsMax: 511, modSeq: true, vocoderBands: 16, voices: 32 }
```

- Generar `ProfileCapabilities.gen.js` y `.gen.h` desde ese manifiesto, igual
  que ya se hace con `ARP_RESOLUTION_HARDWARE`.
- Añadir un `--check` de CI que falle si los artefactos no coinciden.
- Sustituir las comparaciones `synthMode == 1/2` de capacidades por consultas a
  la tabla. Las condiciones de *transición* (apagar Mod Seq, etc.) pueden seguir
  siendo código, pero deben documentarse aparte.

**Criterio de aceptación.** Cambiar una capacidad se hace en un solo archivo y
se propaga a JS/C++/tests. No queda ningún literal 6/16/63/511/8/16 duplicado
fuera de la tabla y de los fixtures.

**Por qué.** Es la cura de la enfermedad, no del síntoma. Sin ella, P0 se
arreglará en un sitio y volverá a desalinearse en el siguiente perfil.

---

### N5 — Perfil y procedencia por slot en el banco `[Ambos]`

**Problema.** El banco guarda `modelId`, pero el patch no guarda el perfil con el
que fue creado. El export del banco usa `rawData`/contratos y no lleva el perfil
del slot; el clamp depende del modo vivo de la UI. Un slot creado en Supersix
con 1/1 puede exportarse dentro de un banco microKORG y convertirse en 1/4.

**Propuesta.**

- Añadir al slot: `profile`, `modelId`, `sourceFunction` (`0x40`/`0x4C`),
  `sourceHash`, `detectedBy` (`header`/`pattern`/`user`).
- El contrato compartido del BankManager expone y conserva ese perfil; el
  export elige el códec por slot, no por el `synthMode` global.
- Al importar un banco, conservar la procedencia y mostrar un resumen por slot.
- Migrar los bancos existentes con un valor por defecto explícito (`ms2000` si
  no hay marca), sin reescribir `rawData`.

**Criterio de aceptación.** Exportar un slot microKORG con la app en MS2000
conserva sus bytes y su perfil; reimportarlo lo devuelve al mismo perfil. Un
slot sin perfil no se exporta a ciegas. El banco MS2000 queda byte a byte igual.

**Por qué.** El banco es el consumidor real del selector; sin perfil por slot,
la fidelidad depende de que el usuario recuerde en qué modo abrió la app.

---

### N6 — Diagnóstico y dry-run de import/export `[Ambos]`

**Problema.** `decodeKorgProgramDump` devuelve `null` para una trama truncada,
sin motivo. El guard de exportación emite un aviso genérico. Un banco puede
mostrar 128 slots y exportar solo algunos sin que el usuario vea el diff.

**Propuesta.**

- `ImportReport` y `ExportReport` con:
  - frames válidos/inválidos y motivo (`sin F7`, tamaño, modelo, función,
    payload > 0x7F, perfil ambiguo);
  - perfil detectado y perfil activo;
  - parámetros `clamped`/`ignored` (reutiliza N3);
  - bytes que cambiarían y hash del resultado.
- Un modo «dry-run» calcula el `.syx` de salida sin escribir ni enviar.
- En import de un programa válido, el informe puede ser un toast; en banco,
  archivo mixto o cambio de perfil, abrir una revisión antes de aplicar.
- En export, mostrar «se bloquearán N programas» y permitir cancelar.

**Criterio de aceptación.** Un archivo malformado explica por qué no se importó.
Un banco muestra exactamente qué slots se exportan, se bloquean o se recortan.
El dry-run produce el mismo hash que el export real.

**Por qué.** La fidelidad no sirve si el usuario no puede saber qué se perdió.
Además, convierte N2/N3 en algo visible y depurable.

---

### N7 — Contrato de unidad del gate `[Paridad]`

**Problema.** Hay tres representaciones: el wire `0x22` (0..100 %), el
APVTS/motor (0..127) y el display web (0..100 % en los tres perfiles). El nativo
no declaraba unidad y el host mostraba el valor crudo, así que el mismo valor se
leía distinto en host y web. **Resuelto 2026-11-16:** el registro declara
`displayScale` y el parámetro nativo proyecta el texto a 0..100 % sin cambiar el
APVTS; el formateador web ya no tiene rama por perfil.

**Propuesta.**

- Declarar en el registro `unit: 'percent'`, `wireRange: [0, 100]`,
  `engineRange: [0, 127]`, `display: 'raw' | 'percent'` por perfil.
- Una única `GateProjection` con `wirePercent`, `engineValue` y `displayValue`.
- Aplicarla en el códec, `MS2000HardwareProgram`, `MIDIMap`, el parámetro nativo
  (string de host) y la UI.
- MS2000 muestra `0..100 %` (la spec del wire), aunque el motor conserve
  `0..127` como resolución interna.
- Tests de frontera `0/50/80/100/127` en ambos perfiles, incluido el default
  declarado (100) y el INIT (`0x22 = 80 %` → `102/127`).

**Criterio de aceptación.** El mismo gate se lee con la misma unidad en host,
web, LCD y dump; el wire nunca sale de 0..100; el default está documentado y
probado. No quedan conversiones `*127/100` ad hoc.

**Por qué.** Es la propuesta 3 llevada hasta el final: no basta con que el knob
y el LCD coincidan si el host sigue mostrando otro número.

---

### N8 — Vectores de conformidad JS ↔ C++ `[Paridad]`

**Problema.** Los tests JS y C++ comparten fixtures, pero no una lista de
vectores esperados. Un cambio en el desempaquetado 7→8 o en la inferencia de
perfil puede pasar en un lado y no en el otro; el golden de 297 B solo cubre un
programa.

**Propuesta.**

- `fixtures/sysex/conformance/*.json` con:
  - `frameHex`, `modelId`, `function`, `profile`, `activeProfile`;
  - `raw254` esperado, `params` clave, `encoded254` esperado;
  - `detectedProfile`, `error` esperado.
- Casos: `0x40` MS2000/microKORG, `0x4C` banco, `0x71`, `0x58` ambiguo,
  truncado, sin `F7`, payload > 0x7F, tamaño 288/291/297, `0x23` 0..5/0..15.
- Generarlos desde una fuente independiente (golden/manual), no desde el
  decoder que se quiere probar. El test de ambos lados consume el mismo JSON.
- Hash de los vectores en CI para detectar cambios accidentales.

**Criterio de aceptación.** El mismo vector pasa en Vitest y en `DSPCoreTests`.
Un cambio de bytes en un lado falla en el otro con el caso exacto.

**Por qué.** Es barato y cierra la clase de bug que motivó el detector actual:
dos implementaciones que se parecen pero no son la misma.

---

### N9 — Reloj musical único `[Ambos]`

**Problema.** Arp usa 16/6 divisiones, Mod Seq 16, Delay Sync 15 y LFO Sync
Note otra tabla. Las etiquetas, los pasos por beat y los índices de wire se
repiten; un cambio en una tabla puede desincronizar el motor y el display.

**Propuesta.**

- Un `ClockDivision` canónico: id, etiqueta, `stepsPerBeat`, índice de wire por
  perfil, disponibilidad (`ms2000`/`microkorg`/`supersix`).
- `projectDivision(divisionId, profile)` con la misma semántica de N3.
- Usarlo en arp, Mod Seq, Delay y LFO; Supersix puede exponer la rejilla
  completa sin tocar las tablas fieles.
- Test de tiempos: misma división → mismo `samplesPerStep` en todos los
  consumidores.

**Criterio de aceptación.** Una sola tabla; ningún `1/24`/`1/16`/`1/4` duplicado
en constantes de UI y DSP. Cambiar una división se hace una vez.

**Por qué.** La resolución del arp no es un caso aislado: es el primer síntoma
de un vocabulario rítmico duplicado. Unificarlo evita el siguiente.

---

### N10 — Ingreso MIDI con guardrails y auditoría `[Paridad]`

**Problema.** NRPN/CC, la automatización del host y el bridge pueden escribir
`arpResolution`, `osc1DwgsWave`, `timbreMode` o `modSeqOn` sin pasar por la UI.
El mapa ya distingue perfiles y omite el `0,9` de `arpLastStep` en el microKORG
original; quedan las demás diferencias de mapa y el gate ya usa la escala 0..100 % compartida.

**Propuesta.**

- `sanitizeForProfile(paramId, value, profile)` en `MIDIMap`/`BridgeActions`,
  construido sobre N3/N4.
- Tabla NRPN/CC por perfil; `0,9` ya está retirado del microKORG original. Completar las diferencias restantes de Mod Seq/vocoder/KBD Octave.
- Registrar cada coerción (`MidiCoercion`) en telemetría con perfil, parámetro,
  valor recibido y valor aplicado.
- Test de límites 0/1/15/127 para MS2000, microKORG y Supersix.

**Criterio de aceptación.** Ningún mensaje MIDI deja el APVTS en un valor
inválido para el perfil. El DAW ve el mismo comportamiento que la UI y las
coerciones quedan auditadas.

**Por qué.** La UI no es la única frontera; si el guard solo vive allí, un DAW
puede reproducir el bug de resolución sin abrir el drawer.

---

### N11 — Defaults y corpus de paridad por perfil `[Paridad]`

**Problema.** El INIT y el gate por defecto pueden no coincidir con el hardware:
el registro declara `100` como default y el INIT usa `0x22 = 80 %` → `102/127`.
Solo hay un golden por perfil y no se recorren los 128 presets de fábrica en un
round-trip completo.

**Propuesta.**

- Definir un INIT por perfil (`ms2000`, `microkorg`, `supersix`) con gate,
  resolución, timbre y arp coherentes.
- Test de corpus: los 128 presets de fábrica de MS2000 pasan por
  decode → encode → decode y conservan bytes modelados, no modelados y
  centinelas.
- Añadir un golden de render por perfil fiel, con el mismo MIDI y los mismos
  parámetros, para detectar deriva DSP.
- Documentar qué defaults son de hardware y cuáles son de producto.

**Criterio de aceptación.** Todos los presets hacen round-trip sin pérdida;
los defaults de MS2000/microKORG están justificados contra el hardware; Supersix
puede tener defaults propios.

**Por qué.** El corpus es la red de seguridad que falta: un solo golden no
demuestra que el códec sirva para 128 programas.

---

### N12 — Robustez del detector de importación `[Ambos]`

**Problema.** `detectKorgProgramProfile` recorre el archivo byte a byte y, para
un banco `0x4C`, llama a `decodeKorgProgramDump` por cada índice; cada llamada
vuelve a desempaquetar el banco completo. En un archivo grande o un banco de
128 programas esto es trabajo repetido y puede bloquear la UI.

**Propuesta.**

- Un splitter de tramas de una pasada y un decode de banco cacheado por frame.
- Límites de tamaño/número de tramas y cancelación/progreso para archivos
  grandes.
- Tests de rendimiento con 128 programas y con un archivo de varios MB.
- Devolver el mismo `ImportPlan` de N2, no una API paralela.

**Criterio de aceptación.** Un banco de 128 programas se analiza una sola vez
por frame; la UI sigue respondiendo; un archivo patológico se rechaza con
motivo, no congela la app.

**Por qué.** Es una deuda del cambio reciente y una defensa básica de UX; no
cambia el sonido, pero evita que una importación legítima parezca un cuelgue.

---

## 5. Las nueve propuestas originales: dónde queda cada una

| # | Propuesta | Veredicto | Dónde vive |
|---|-----------|-----------|------------|
| 1 | Decidir si MS2000 tiene seis o 16 y alinear las tres capas | **Abierta y primera.** La evidencia apunta a seis; el roadmap dice 16. La premisa de que `arpResolutionOptions` recorta 0/1 en MS2000 es falsa: hoy le da 0..15. | **P0**; corrige A1 |
| 2 | Normalizar `arpResolution` al cambiar de perfil, no al abrir el drawer | **Ya cubierta en UI/export:** `effectiveArpResolution` recorta al leer y el guard bloquea. Queda la frontera nativa/automatización. No se duplica el clamp. | A2 + M5 |
| 3 | Display del gate según el perfil | **Hecha en web y host:** `formatArpGateDisplay` y el parámetro nativo muestran 0..100 % en MS2000/microKORG/Advanced. | A5 + **N7** |
| 4 | Política explícita para Advanced 8..15 al exportar | **Hecha en web:** `getArpResolutionExportIssue` bloquea 0..1 y 8..15 antes de `0x23`. La frontera nativa sigue en M5. | A3 |
| 5 | Tabla única de capacidades por perfil | **Pospuesta en el roadmap; se promueve.** La contradicción de resolución demuestra que ya no es prematura. | **N4** |
| 6 | Test de ida y vuelta de `arpResolution` por el códec de 254 B | **Hecha** para 2..7 ↔ 0..5. Si MS2000 son seis, añadir que 0..1 no son seleccionables; no crear otro test. | A4 |
| 7 | Perfil por slot en el banco | **Ya está** en el punto 7 del roadmap. Se amplía con procedencia. | #7 + **N5** |
| 8 | NRPN/CC de resolución por perfil | **Ya está** en el punto 5 del roadmap. Se amplía con auditoría. | #5 + **N10** |
| 9 | Test C++ del clamp por perfil | **Ya existe**, pero fija 16 para MS2000. Hay que corregir sus expectativas, no añadir otro test. | A1 |

**Conclusión:** de las nueve, solo la 1 exige reabrir una decisión; la 2, 4 y 6
están cubiertas o casi cubiertas; la 3 y la 9 están parcialmente cubiertas; la
5, 7 y 8 ya están en el roadmap con otro ID. Las ideas nuevas son N1–N4 y
N6–N12.

---

## 6. Decisiones abiertas que bloquean o cambian el orden

| ID | Decisión | Impacto | Recomendación |
|----|----------|---------|---------------|
| D1 | ¿MS2000 tiene seis o 16 resoluciones? | P0, N4, N8, N9 | Oracle contra emulador/hardware antes de tocar código. La evidencia actual favorece seis. |
| D2 | ¿MS2000 muestra gate 0..127 o 0..100 %? | N7, A5 | **Resuelto:** el display web y el parámetro nativo muestran 0..100 %; el motor conserva 0..127. |
| D3 | ¿Supersix se llama Advanced o se renombra? | UI, docs, tests | Mantener `Advanced` en código y `Supersix` como alias de producto hasta que haya decisión. |
| D4 | ¿Import de `0x58` con perfil distinto: auto-switch, preguntar o rechazar? | N2 | `0x71` automático; `0x58` con patrón claro, preguntar; banco mixto, rechazar. |
| D5 | ¿El valor guardado se normaliza al cambiar de perfil o solo se proyecta? | N3, M5 | Mantener el guardado (como A2) y proyectar; normalizar solo si el usuario lo pide explícitamente. |

---

## 7. Orden recomendado

1. **D1/P0** — resolución MS2000 con oracle y corrección de A1/tests.
2. **N4** — manifiesto de capacidades, para que la corrección no se repita.
3. **N1** — guard de aislamiento Supersix/paridad.
4. **N3** — proyección observable y avisos de coerción.
5. **N2** — pipeline único de importación y aviso de cambio de perfil.
6. **N6** — diagnóstico/dry-run, que hace visible N2/N3.
7. **N7** — unidad del gate.
8. **N5** — perfil/procedencia por slot (con #7).
9. **N8** — vectores JS ↔ C++.
10. **N9** — reloj musical único.
11. **N10** — guardrails MIDI.
12. **N11** — defaults/corpus.
13. **N12** — robustez del detector.

N4 y N1 pueden ir en paralelo después de D1. N2 depende de N3 para el informe;
N6 depende de N2/N3. N5 y N7 pueden entrar antes si el banco o el host son la
prioridad del usuario.

---

## 8. Lo que no se propone

- **No** crear un `MicroKorgHardwareProgram` separado ni un segundo layout: la
  fuente única sigue siendo el contrato/wrapper actual (ver M1/M2 del roadmap).
- **No** editar a mano `WebUI/abdbank`: es un artefacto sincronizado desde
  `ABDBankManager`/`ABDShared`. Los cambios van al origen compartido.
- **No** cambiar el DSP de MS2000/microKORG para acomodar una función de
  Supersix. Si una feature solo tiene sentido libre, se queda en `synthMode = 2`.
- **No** duplicar tareas ya cerradas (A3, A4, #7, #5) solo para que aparezcan en
  este documento. Se referencian por ID.
- **No** añadir una tabla universal sin generación ni `--check`: una tabla a mano
  sería otra copia que se desincroniza.
- **No** implementar las invariantes de exportación microKORG (§10, X1) como un
  cuarto bloque de literales en el exportador web: el saneado debe salir de la
  misma definición que ya usan el C++ y la lectura efectiva, o volverá a
  desalinearse en cuanto cambie un offset.

---

## 9. Criterio para aceptar una idea nueva en el roadmap

Una idea pasa de este documento a `ROADMAP.md` cuando cumple:

1. **Modo declarado:** dice si es paridad o Supersix, y qué modos no puede tocar.
2. **Evidencia:** la decisión de comportamiento cita manual, MIDI Implementation,
   emulador, hardware o un test de paridad; no solo una preferencia.
3. **Criterio de aceptación observable:** un test, un byte, un render o un
   mensaje de UI concreto.
4. **Fuente única:** no crea una segunda tabla, un segundo códec o un segundo
   modelo de perfil.
5. **Coste y dependencia:** cabe en una tarea con ID y no bloquea A1 sin
   necesidad.

Este documento no sustituye al roadmap: solo evita que una idea valiosa se
pierda o que se implemente dos veces con criterios distintos.

---

## 10. microKORG: exportación (Layer, Split, Mod Seq, banco `0x4C` y tests)

> **Estado:** propuestas verificadas contra el árbol actual (2026-11-16). Nada
> implementado. Complementa a M1/M3/M5, #7, I1/I2/I4/I5 y N3/N5/N6 del roadmap.
>
> **Consolidación §10–§16:** una ficha por idea. Los IDs canónicos de ejecución
> son X1–X7, F1–F6, B1–B4, D1–D2, K1–K5, S1–S4 y R2–R4 del roadmap. E1–E7 se
> conservan como alias (E1→X1, E2→X4, E3+E4→X5, E5→X3, E6→X6, E7→X7) y
> C1–C5/R1 quedan absorbidos por F3/N18, S4/W8, I7/X3, X4/F4, I12 y W4. Los
> rankings locales se retiran: el ranking global está en §3 y las filas de
> ejecución en `ROADMAP.md`.

### 10.1 Lo que ya hace el árbol (y lo que no)

1. **El C++ sanea la exportación microKORG; el JS del BankManager no.**
   `MicroKorgHardwareProgram::sanitizeRawForExport()`
   (`Source/MIDI/MicroKorgHardwareProgram.h:194-203`) fija Voice Mode = Layer
   (bits 4,5 de `0x10`), reparto **2+2** (bits 6,7 = `01`) y apaga el Mod Seq
   de **ambos** timbres (`SEQ_FLAGS` bit 7, T1 y T2). Se aplica por plaza en
   `buildProgramDump()` (`:231-241`) y en `buildAllDataDump()` (`:251-263`), y
   `SysExManager::buildHardwareBankDumpResponse()` lo usa para el banco entero
   (`Source/MIDI/SysExManager.cpp:790-794`) saneando **sobre una copia**: el
   banco recibido del equipo conserva su raw.
2. **`buildSyxFile()` no sanea nada.** `WebUI/abdbank/src/core/syxExport.js`
   copia `patch.rawData` tal cual al flujo de 128 × 254 B y lo empaqueta una
   sola vez. Un programa Split o con Mod Seq activo sale intacto por la vía
   web y saneado por la vía nativa: el mismo banco produce dos `.syx`
   distintos según el botón.
3. **La rama de banco decide por `bank.modelId`, no por plaza.** Si el banco
   es `korg-microkorg`, **todas** las plazas entran en el único `0x4C`; el
   `profile`/`modelId` de cada slot solo se consulta en la rama de tramas
   individuales. Un banco mixto exportado como microKORG empaqueta plazas
   MS2000 con semántica microKORG sin avisar.
4. **`buildKorgProgramDumpFrame`/`buildKorgBankDumpFrame` rellenan y recortan
   en silencio.** `buildKorgProgramDumpFrame` copia `raw.subarray(0, 254)` sobre
   un buffer a cero; `buildKorgBankDumpFrame` hace lo mismo por plaza y deja a
   cero las plazas ausentes. Es cómodo, pero no distingue «plaza vacía» de
   «plaza borrada» y convierte un raw de 384 B en los primeros 254 B.
5. **El discriminador de perfil no coincide entre JS y C++.**
   `detectKorgSynthModeFromRaw()` (`WebUI/abdbank/src/contracts/korg7to8.js:34`)
   devuelve microKORG con solo `(0x0E | 0x0F) != 0`; el C++
   (`SysExManager.cpp:61-80`) exige además que los bits reservados de `0x0E`
   estén a cero. Un programa microKORG con arpegio OFF y máscara `0x00`
   (0x0E = 0x0F = 0) se relee como MS2000 en JS, y un MS2000 con centinelas en
   esos bytes se lee como microKORG en JS y como MS2000 en C++.
6. **La cobertura de banco usa 128 plazas idénticas.**
   `WebUI/tests/unit/abdbankMicrokorgBankExport.test.js` rellena las 128 con el
   mismo `MICRO_RAW` y solo comprueba la plaza 0 y la 127; no puede detectar un
   desplazamiento de índice intermedio, una plaza saneada de más ni una
   invariante aplicada a las 127 que debían conservarse.

### 10.2 Fichas

#### E1 (X1) — Saneado de exportación compartido C++ ↔ web `[Paridad]`

**Problema.** `sanitizeRawForExport()` es la única definición ejecutable de las
invariantes de exportación microKORG, y vive en C++. La web las aplica **al
leer** (`effectiveTimbreMode`, `effectiveModSeqOn` en
`WebUI/src/contracts/synthProfile.js:72-80`) y al calcular el reparto de voces
(`WebUI/src/contracts/voiceQuota.js`), pero no al **escribir**. Resultado: la
misma plaza Split 3+1 / Mod Seq ON sale como Layer 2+2 / Mod Seq OFF por
`exportSysexBank` y tal cual por el botón `.syx` del BankManager.

**Propuesta.**

- Una función pura `projectMicrokorgExport(raw254)` (JS) que replique exactamente
  `sanitizeRawForExport`: `0x10` bits 4,5 = Layer; `0x10` bits 6,7 = `01`;
  `SEQ_FLAGS` bit 7 a 0 en `0x26+ti::SEQ_FLAGS` y en `0x92+ti::SEQ_FLAGS`.
  Devuelve una copia; **nunca** muta `rawData` del slot.
- Consumirla en `buildSyxFile()` para la rama de banco microKORG (por plaza,
  antes de concatenar el flujo) y en la rama de trama individual cuando el
  perfil efectivo sea microKORG.
- Mantener la regla de oro: el saneado es de **salida**. El slot, el banco y el
  `.abdbank` conservan el raw original para poder volver a MS2000 sin pérdida.
- No duplicar el literal de los offsets en JS: derivarlos del mapa de campos ya
  compartido o de la tabla de capacidades (N4). La cuarta copia de la invariante
  es justo lo que hay que evitar.

**Criterio de aceptación.** Un banco con plazas Split, Layer 1+3, Mod Seq ON y
Vocoder exporta por la vía web exactamente los mismos bytes que
`buildAllDataDump` en C++ para las mismas 128 plazas; el `rawData` de entrada
queda intacto después de exportar; MS2000 no cambia ni un byte.

**Por qué.** Es la divergencia de paridad más directa que queda en la
exportación y la única que produce dos archivos distintos para el mismo banco.

#### E2 (X4) — `0x58` con huella de payload, no solo `0x0E/0x0F` `[Paridad]`

**Problema.** El ID es de familia y el perfil se infiere de dos bytes. Un
microKORG legítimo con arpegio apagado (`0x0E = 0x0F = 0`) es indistinguible de
un MS2000, así que al reimportar se resuelve como MS2000 y la prueba de perfil
deja de comprobarlo. Además el predicado JS no tiene la guardia de bits
reservados que sí tiene el C++, de modo que los dos lados ya discrepan en los
extremos (centinelas y máscaras imposibles).

**Propuesta.**

- Igualar primero el predicado JS al C++: `(0x0E & 0xF8) === 0` y
  `0x0F` en rango, antes de mirar si son distintos de cero. Sin esa guardia, el
  JS acepta como microKORG bytes que el C++ rechaza.
- Añadir una huella secundaria de payload para el caso «arpegio a cero»: bytes
  que el MS2000 deja sin uso y el microKORG no (`0x25` KBD Octave con signo
  válido, layout de vocoder de 8 canales, tamaño/posición de bloques de timbre).
  La huella **no decide sola**: suma indicios y, si no hay mayoría clara, el
  import pide confirmación (M3/I1) en vez de elegir por el modo vivo.
- Persistir el perfil resuelto en el slot (N5) para que la reexportación no
  dependa de volver a adivinar.
- Prohibido: decidir el perfil por `synthMode` activo. `0x71` sigue siendo
  inequívoco y solo de entrada.

**Criterio de aceptación.** Un `0x58` microKORG con `0x0E = 0x0F = 0` se importa
como microKORG (o se pregunta) y se reexporta conservando `0x25`; un `0x58`
MS2000 con centinelas `0xC3` en `0x0E` no se clasifica como microKORG en JS ni
en C++; ambos lados coinciden en la tabla de casos.

**Por qué.** Es la causa concreta de que la prueba de perfil haya dejado de
comprobar el modelo: el discriminador no cubre el caso normal de un patch
microKORG con el arpegiador apagado.

#### E3/E4 (X5) — Banco mixto, plazas ausentes y raw nativo `[Paridad]`

**Problema.** `buildKorgBankDumpFrame` rellena a cero las plazas ausentes y
recorta cualquier raw a 254 B; un slot borrado y un slot con INIT son
indistinguibles, y un raw nativo de 384 B se exporta como sus primeros 254 B.
Además `buildSyxFile` decide por `bank.modelId`: si el banco es microKORG,
ignora el `profile` de cada slot y mete plazas MS2000 en el mismo `0x4C`; si es
MS2000, emite `0x40` por plaza. El mismo banco cambia de comportamiento según
la etiqueta, no según su contenido.

**Propuesta.**

- Resolver la identidad por plaza (`resolveSlotIdentity`) antes de elegir
  contenedor: `0x4C` solo si **todas** son microKORG; con mezcla, tramas
  `0x40` por plaza o rechazo con motivo, nunca un `0x4C` que reinterpreta
  plazas ajenas.
- Política única: plaza ausente → INIT explícito anunciado o bloqueo con
  índice; raw < 254 → rechazo; raw > 254 → rechazo salvo formato nativo con
  conversión declarada; raw = 254 → exportación.
- Devolver el resultado por plaza (`exported`, `blocked`, `padded`) y
  reutilizar `ExportReport` de N6/I4; si el usuario fuerza «exportar como
  microKORG», mostrar cuántas plazas se reinterpretan.
- Documentar la decisión junto a I2, no como rama implícita del exportador.

**Criterio de aceptación.** Un banco con 100 plazas reales y 28 huecos no genera
un `.syx` de 128 plazas en silencio; un banco 127 microKORG + 1 MS2000 no se
emite como `0x4C` sin aviso; un raw de 384 B no produce un frame de 254 B por
accidente; el archivo reimportado conserva los perfiles.

**Por qué.** Un archivo que «parece válido» pero lleva 28 programas a cero es
peor que un error: el hardware lo acepta y borra memoria. Y el banco mixto es el
caso real de un banco de trabajo.

#### E5 (X3) — Fixture de banco heterogéneo y «las otras 127 intactas» `[Ambos]`

**Problema.** El test de banco usa 128 copias del mismo programa. Eso prueba el
empaquetado del flujo, no la preservación por plaza: un `slot * 254` mal
calculado, un saneado aplicado a todas las plazas o una plaza escrita dos veces
pasa desapercibido.

**Propuesta.**

- Banco sintético de 128 plazas **distintas**: 1 Split 3+1, 1 Mod Seq ON, 1
  Vocoder, 1 con `0x0E/0x0F` a cero, 1 con `0x25` distinto, 1 con arpegio
  máximo, y el resto con un byte centinela por índice (`raw[0x00] = slot`).
- Aserciones: la plaza activa sale saneada (Layer 2+2, Mod Seq off); las otras
  127 salen **byte a byte** iguales al raw de entrada; el desplazamiento por
  plaza se verifica con el centinela.
- Un caso gemelo con el mismo banco por la ruta C++ que compare el frame
  completo (o, si no hay build, un vector conformance de I7/N8).
- Eliminar la aserción «no mide 297» del caso de 384 B: se sustituye por la
  política de X5.

**Criterio de aceptación.** Cambiar un byte de una plaza intermedia rompe el
test con el índice exacto; sanear una plaza que no toca también lo rompe.

**Por qué.** Sin esto, X1 puede implementarse mal y pasar en verde: el banco
test actual no distingue «saneado correcto» de «saneado global».

#### E6 (X6) — Fuente de verdad del slot activo al exportar `[Ambos]`

**Problema.** La exportación escribe `patch.rawData`. Si el usuario editó el
programa activo en el panel y esos cambios viven en el APVTS pero no se han
volcado al slot, el `.syx` contiene la versión anterior. No hay error ni aviso:
el archivo es válido y está obsoleto.

**Propuesta.**

- Definir en un solo sitio de dónde sale cada plaza al exportar: raw guardado
  para las plazas no activas; para la activa, decidir explícitamente entre
  «volcar el estado vivo» (captura) o «usar el raw guardado» (snapshot), y
  mostrarlo en el informe (X7).
- Si se elige captura, la captura pasa por el mismo saneado de X1.
- Test «editar → exportar → reimportar»: cambiar longitud/máscara del arp, KBD
  Octave y timbre en el editor y comprobar que el `.syx` refleja el cambio.

**Criterio de aceptación.** Editar un parámetro y exportar produce un archivo
distinto; no editar produce el mismo archivo. La elección está documentada y es
la misma en la UI, el BankManager y el bridge.

**Por qué.** Es el fallo clásico de un librarian: el archivo exportado no es lo
que se está oyendo.

#### E7 (X7) — Informe de exportación por plaza `[Ambos]`

**Problema.** Hoy el exportador devuelve `warnings`, `skippedCount` y
`exportedCount`. No dice qué plazas se sanearon, cuáles se bloquearon por
perfil ni qué bytes cambiaron. Con X1/X5 activos, esa información pasa a ser
necesaria para no romper la confianza del usuario.

**Propuesta.**

- Añadir por plaza `{ index, profile, action: 'exported' | 'sanitized' |
  'blocked', changes: [{ byte, from, to }] }` sobre el `ExportReport` de N6/I4.
- Dry-run: calcular el `.syx` y su hash sin descargar.
- En export de banco, resumen «N exportadas, M saneadas, K bloqueadas» con
  detalle expandible; en export de programa, un toast con lo saneado.

**Criterio de aceptación.** El hash del dry-run coincide con el del archivo
real; cada byte saneado aparece con su offset y su valor anterior; una plaza
bloqueada no desaparece del informe.

**Por qué.** X1 sin X7 convierte una normalización legítima en una pérdida
silenciosa: exactamente lo que N3 intenta evitar.

### 10.3 Encaje con el roadmap (no duplicar)

| Idea | Ya cubierto por | Lo que falta y justifica la ficha |
|------|-----------------|-----------------------------------|
| X1 / E1 | M5 (guardrails de frontera), I5 (tabla de capacidades) | M5 habla de valores inválidos que llegan del bridge/automatización; no de que el **exportador web** aplique las invariantes del perfil. El guard de X2 forma parte de X1. |
| X4 / E2 | M3, I1 (ambigüedad `0x58`), C4 (detector único) | Nadie documenta que un microKORG con arpegio OFF se detecte como MS2000, ni que el predicado JS no tenga la guardia de bits reservados del C++. C4 queda absorbido por X4. |
| X5 / E3+E4 | N6/I4 (informes), #7 (perfil por slot), I2 | No hay política escrita para plaza ausente, raw corto y raw nativo, ni una decisión por plaza para el banco mixto. |
| X3 / E5 | N8/I7 (vectores de conformidad) | Los vectores cubren tramas; no cubren un banco heterogéneo con preservación por plaza. |
| X6 / E6 | N6 (dry-run) | Falta decidir la fuente de verdad del slot activo al exportar. |
| X7 / E7 | N3 (proyección), N6 (informe) | Solo aporta el formato por plaza del export; no crea otra proyección. C2 y R1 no se duplican aquí: viven en W8 y W4 (alias absorbidos). |

**Orden sugerido dentro de la sección:** X1 → X4 → X5 → X3 → X6 → X7.
X1 y X3 van juntas (código + la prueba que lo fija); X4 depende de la
persistencia de perfil de N5; X7 usa el informe de N6 y no debe adelantarse.

**Regla de producto que aplica:** MS2000 y microKORG son paridad; el saneado de
exportación es una proyección de salida, no un cambio de DSP, y no puede alterar
ningún byte de MS2000. Supersix no se recorta: si algún día necesita exportar
sus 512 ondas o sus divisiones 0..15, tendrá su propia política y no reutilizará
estas invariantes.

---

## 11. El camino microKORG/SysEx completo: qué falta de verdad

> **Estado:** revisión 2026-11-16 sobre el árbol actual. Nada implementado.
> Esta sección **no repite** X1–X7 ni F1–F6 del roadmap, ni M1–M10/I1–I11/N1–N12:
> solo añade lo que no tenía sitio y da el orden de valor del conjunto.

### 11.1 Mapa de lo ya cubierto (para no duplicar)

| Bloque | Dónde vive | Cubre |
|---|---|---|
| Export y saneado | ROADMAP **X1–X7** + §10.2 | Layer 2+2, Mod Seq off, lista blanca, banco heterogéneo, banco mixto, informe |
| Fixture e integridad | ROADMAP **F1–F6** | Gate `check:fixtures`, hash en consumidores, cadena versionada, goldens de borde, corpus malformado |
| Banco y perfil por slot | ROADMAP **M1–M10**, **#7/N5** | `0x4C` completo, KBD Octave, ambigüedad, perfil persistido |
| Interoperabilidad | ROADMAP **I1–I11** | Procedencia, contrato de conversión, aislamiento Supersix, pipeline, capacidades, PC/Bank, vectores |
| Import/export y diagnóstico | BRAINSTORM **N2/N3/N6/N12** | `ImportPlan`, proyección observable, dry-run, detector robusto |

### 11.2 Fichas

#### N13 — Tabla de offsets y semántica por perfil, generada `[Ambos]`

**Problema.** La semántica de un mismo byte vive en cinco sitios que pueden
discrepar: el mapa del roadmap, `fixture.json:expectedOffsets`, los comentarios
de `MS2000HardwareProgram.h`/`MicroKorgHardwareProgram.h`, el mapa `G` de
`make_golden.mjs` y el decodificador de `factoryPresets.js`. No es hipotético:
`ROADMAP.md` documenta una corrección el 2026-11-13 precisamente porque `0x0C` se
tomaba por arp y `0x25` por arp en vez de KBD Octave.

**Propuesta.**

- Un `Scripts/korg_offsets.js` como fuente única: por offset, nombre del campo,
  perfiles en los que existe, rango, transformación y si es modelado,
  preservado o ignorado.
- Generar desde ahí: `fixture.json:expectedOffsets`, la tabla de cobertura (#9),
  los nombres de campo del contrato y una tabla Markdown para `DOCS/`, con
  `--check` en CI (mismo patrón que `check:registry`).
- El decodificador consume la tabla; no vuelve a escribir literales de offset.
- La tabla no decide comportamiento: declara dónde vive cada byte. Las reglas
  efectivas siguen en N3/N4.

**Criterio de aceptación.** Cambiar la posición de un byte se hace en un archivo;
`--check` falla si el fixture, la doc o el contrato no coinciden. Un test de
mutación mueve `0x25` una posición en la tabla y el round-trip falla con el
nombre del campo, no con un offset suelto.

**Por qué.** Es la clase de error que más veces ha reaparecido en este camino y
la más barata de erradicar: no cambia DSP, solo elimina copias.

#### N14 — Códec estricto: 7 bits, longitud exacta y sin bytes de sobra `[Ambos]`

**Problema.** `unpackKorg7to8()` recorre el payload mientras `offset < rawSize` y
se detiene al llenar el buffer: **el payload sobrante se ignora sin avisar**. Y
en `raw[offset++] = payload[i + j] | (msb << 7)` un byte con el bit 7 puesto se
acepta tal cual, así que un payload que no es 7 bits limpio produce un raw
«válido» con bits altos. Un archivo con 298 bytes o con `0x80` en el cuerpo se
importa como si nada.

**Propuesta.**

- Validar en el códec: todos los bytes del payload `< 0x80`, control y datos
  consumidos exactamente, y `payload.length === korgPackedSize(rawSize)`. Si no,
  devolver un error estructurado (`{ code, offset, expected, got }`), no `null`.
- Política de compatibilidad explícita y única: el modo tolerante (ignorar sobra)
  queda solo para el corpus legado N15, con nombre y motivo; el import normal es
  estricto.
- Rechazar explícitamente un banco `0x4C` que no rinda 128 × 254 B exactos
  (hoy un payload de sobra se acepta y se descarta).
- Tests: 297/298/288 B, control con bit 7, datos `0x80`/`0xFF`, grupo final
  incompleto, banco de 127 y de 129 plazas.

**Criterio de aceptación.** Ningún archivo malformado produce un programa
importable; el error identifica el offset y el motivo. Un archivo válido sigue
funcionando byte a byte.

**Por qué.** La tolerancia silenciosa del códec es la puerta por la que entran
todos los demás errores de este camino: si el parser inventa bytes, cualquier
validación posterior compara contra datos falsos.

#### N15 — Corpus legado de `.syx` de versiones anteriores `[Ambos]`

**Problema.** Este camino ya cambió la salida al menos tres veces: emisión de
`0x71` → `0x58`, corrección de offsets `0x0C`/`0x25` → `0x0E`/`0x0F`, y
`sanitizeRawForExport` en el banco. Los archivos exportados por versiones
anteriores siguen en discos de usuarios y en presets de sesiones guardadas. No
hay ni un fixture que represente «lo que producíamos antes».

**Propuesta.**

- Congelar un corpus pequeño con procedencia declarada (versión y fecha):
  1. programa `0x71` de 297 B; 2. banco `0x4C` con plazas sin sanear;
  3. programa con `0x0C`/`0x25` en la interpretación antigua; 4. concatenación
  de 128 tramas `0x40` (export antiguo del banco); 5. `.abdbank` con manifiesto
  sin `profile`.
- Cada caso declara el resultado esperado: se importa con qué perfil, se
  reinterpreta o se rechaza con motivo. Nunca «se importa en silencio con otra
  semántica».
- El corpus vive con los demás fixtures y se ejecuta en ambos lados.

**Criterio de aceptación.** Un archivo de cada versión anterior se importa o se
rechaza con motivo explícito; ningún caso cambia de perfil sin aviso. Añadir un
caso nuevo es añadir un archivo y su expectativa, no código.

**Por qué.** Cada arreglo de paridad es, para el usuario, un cambio de formato.
Sin corpus legado, la mejora de hoy es la incompatibilidad de mañana.

#### N16 — Una sola política de nombres, modelo y perfil al importar `[Ambos]`

**Problema.** Conviven tres políticas de nombre: `importEngine` usa
`contract.extractPatchName(rawData)` (los 12 B reales), el `parseDumpResponse`
de microKORG usa `getProgramAddress(i)` (`A.01`) y el `parseKorgDumpResponse`
compartido usa `"program_" + i`. El mismo banco muestra nombres distintos según
la ruta, y solo una refleja el archivo. Además `parseKorgDumpResponse` fija
`modelId: "korg-microkorg"` y `profile: 1` para cualquier contrato que lo
herede, incluido MS2000: el nombre, el modelo y el perfil se inventan en el
mismo sitio.

**Propuesta.**

- Una función `programNameFromRaw(raw)` en el contrato compartido: 12 B ASCII,
  recorte de espacios, fallback al direccionamiento **solo** si el nombre está
  vacío o no imprimible.
- Sustituir las tres políticas por esa llamada; `"program_N"` desaparece.
- `modelId` y `profile` salen del contrato, no de literales; el contrato MS2000
  devuelve MS2000.
- Test: el golden importado por `0x40`, por banco `0x4C` y por `parseFile`
  devuelve `MK GOLDEN` en los tres casos, con el `modelId` del contrato; un
  programa MS2000 no se etiqueta como microKORG.

**Criterio de aceptación.** Un programa con nombre en el raw nunca se etiqueta
con su dirección o con un índice; un programa sin nombre usa el direccionamiento
del modelo; nombre, `modelId` y `profile` coinciden en las tres rutas.

**Por qué.** El nombre es el identificador que el usuario usa para decidir qué
exporta; si cambia según la ruta, el banco parece otro. El modelo y el perfil
arrastran el mismo error a la exportación y al banco.

### 11.3 Orden y reglas

**Orden:** X1+X3 → X4+F4 → N13 → F1+F2+F3 → N14 → X5+F5 → N15 → N16 →
X6+X7 → estructura (I2/I4/I5/N2/N4). N13 y F1 se adelantan si se prevé más de
un cambio de offsets a corto plazo; N14 debe entrar antes de ampliar el corpus
malformado para que los casos tengan una respuesta definida.

**Regla de producto:** todo lo anterior es **paridad**. Nada de esta sección
autoriza cambiar DSP, bytes ni límites de MS2000/microKORG para acomodar una
función de Supersix; si un fixture falla, se revisa el código primero.

**No se propone (por falta de evidencia):** una política de ACK `0x23`/`0x24` o
de ritmo de transferencia MIDI. El protocolo documenta el acuse y el código lo
reconoce, pero no hay síntoma medido de pérdida por ráfaga; inventar una latencia
sin medición sería tan malo como ignorarla. Queda como pregunta abierta, no como
tarea.

---

## 12. Banco microKORG: memoria nativa, hardware y documentación

> **Estado:** revisión 2026-11-16 sobre el árbol actual. Nada implementado.
> Complementa a M1–M10/#7 (banco y perfil), F1–F6 (fixture) y §10/§11 (export y
> camino completo); no los sustituye.

### 12.1 Lo verificado esta pasada

1. **KBD Octave no existe en la memoria nativa.** `MS2000ProgramData::isAPVTSOnlyParam()`
   devuelve `true` para `kbdOctave`, `getStorageOffsetById(kbdOctave) == -1` y el
   propio `DSPCoreTests` lo fija: «KBD Octave is APVTS/SysEx-only and has no slot
   in the 384-byte native block». El hueco es de diseño, y el comentario del
   propio código lo justifica («excluirlo conserva el layout de presets
   existentes y evita que un bloque antiguo cargue un valor inventado»). Ojo con
   el mapa: lo que el header rotula «Reservado» (`0x10B..0x17F`) **no está
   libre** — `NON_SYSEX_START = 0x10B` y ahí viven los parámetros sin byte SysEx
   (tempo en `0x170`, arp target en `0x172`); el espacio realmente libre es solo
   la cola hasta `0x17F`.

   **Matiz que importa para no exagerar:** `hardwareBank_` guarda el raw de 254 B
   por plaza y conserva el `0x25` que llegó del equipo; el problema es el banco
   **nativo** (`bank_`, 384 B), que alimenta los presets y el `.abdbank`, y
   cualquier `0x0E` reconstruido desde él cuando no hay banco de hardware
   cargado. En cada volcado el slot activo se re-captura del APVTS, así que ahí
   el valor es de la sesión, no del slot.
2. **La documentación del banco no existe como documento.** Hay un buen README de
   formato en `fixtures/sysex/korg-microkorg/README.md` (TABLE 1, tres tamaños,
   contenido del golden, comandos de validación), pero no hay
   `DOCS/microKORG_SysEx_Spec.md` y el README **no cubre el banco `0x4C`**
   (37.163 B, 128 × 254, direccionamiento A/B × 8), ni las invariantes de
   saneado. Además está desactualizado: dice que `0x25` es «KBD Octave (no
   modelado)» cuando ya es un parámetro real del APVTS con su captura y su
   aplicación.
3. **Las pruebas del Bank Manager son de exportación.** En
   `WebUI/abdbank/src/tests/` solo hay cuatro archivos (dos de `korg58`, el
   diff de arp y el golden de banco) y en `WebUI/tests/unit` los `abdbank*`
   cubren export, import E2E y perfil por slot. No hay prueba de `.abdbank`
   (ZIP) con 128 plazas y perfiles, ni de captura desde el host, ni de
   persistencia, ni de arrastrar-y-soltar.

### 12.2 Fichas

#### B1 — KBD Octave por programa en la memoria nativa `[Paridad]`

**Problema.** El hardware guarda KBD Octave **dentro de cada programa** (`0x25`,
−3…+3). La memoria nativa de presets (`bank_`, 384 B) no tiene campo para él:
`isAPVTSOnlyParam(kbdOctave)` lo excluye a propósito. Consecuencia: al guardar un
preset microKORG en la memoria propia, al exportar/importar `.abdbank`, o al
reconstruir un `0x0E` cuando no hay banco de hardware cargado, el `0x25` de cada
plaza no tiene de dónde salir (queda el byte de la plantilla, o el del APVTS para
la plaza activa). El raw de `hardwareBank_` sí lo conserva por plaza mientras
exista, pero es otro almacén y no cubre presets. **El `.abdbank` sí conserva el `0x25` por plaza** (raw de 254 B), pero el problema es el banco nativo `bank_` de 384 B que alimenta los presets. En un volcado de 128 plazas, las
127 no activas son las que más lo evidencian.

**Propuesta.**

- Decidir el almacenamiento con dos opciones explícitas (o ambas):
  (a) **v3 del bloque nativo** de 384 B usando **solo los bytes libres al final**
  (verificar antes el último offset ocupado por los parámetros `sysex: false`:
  tempo `0x170`, arp target `0x172`), sin tocar los 253 offsets SysEx ni mover
  bytes existentes, con migración v1/v2; (b) **metadato por slot** en el
  manifiesto `.abdbank` y en el IPC de captura, que no toca el layout nativo.
- Si la cola libre no alcanza, (b) es la opción por defecto y (a) queda
  descartada: no se acepta mover el offset de ningún parámetro existente para
  hacer sitio a `kbdOctave`.
- La migración **no inventa** el valor: un banco antiguo carga con «sin dato»
  explícito y la UI decide (0 por defecto visible, no silencioso).
- El perfil MS2000 no cambia: su `0x25` sigue siendo un byte crudo preservado.

**Criterio de aceptación.** Un programa microKORG con KBD Octave `−3` y otro con
`+3` sobreviven a capturar → guardar → reiniciar → leer banco → exportar, en la
plaza que sea; el `0x25` de cada una de las 128 se conserva; un banco antiguo se
migra declarando el hueco; MS2000 exporta los mismos bytes que antes.

**Por qué.** Es pérdida de datos silenciosa en la ruta que el usuario usa para
conservar sus sonidos, y es el único campo del programa microKORG que hoy no
viaja con el programa.

#### B2 — Protocolo de validación con hardware real `[Paridad]`

**Problema.** El punto #3 del roadmap pide una captura autorizada para tener un
fixture real, pero no define **cómo se valida** el banco contra un equipo: qué se
le manda, qué se lee de vuelta, qué se observa en el panel y qué cuenta como
prueba. Sin eso, cualquier afirmación de paridad del banco (Layer 2+2, Mod Seq
off, KBD Octave, máscara de 8 pasos) es una conclusión del código, y el único
emulador disponible es del MS2000.

**Propuesta.**

- Un `DOCS/validation/microKORG_hardware_checklist.md` con pasos y resultado
esperado: enviar un `0x4C` de 128 plazas, pedir `0x0E`, comparar byte a byte y
por hash; comprobar en el panel que una plaza Split aparece como Layer 2+2; que
el Mod Seq no está disponible; que cada plaza conserva su KBD Octave; que la
máscara y la longitud del arp se oyen como se declaró; que el gate responde a
0/50/100 %.
- Evidencia adjunta: `.syx` de ida, `.syx` de vuelta, hash, firmware, fecha,
canal MIDI y modelo exacto. Sin evidencia no hay «verificado».
- Estados por ítem: `pass`, `fail`, `unverified` (con motivo). Un release que
toque SysEx cita el checklist o marca los ítems abiertos.

**Criterio de aceptación.** Existe un checklist ejecutable con evidencia para
cada ítem; el estado global de paridad de banco se puede leer de un vistazo y
nadie declara paridad sin él.

**Por qué.** La diferencia entre «el código hace Layer 2+2» y «el equipo lo
acepta y lo muestra» es la única que importa para fidelidad, y hoy no está
puenteada.

#### B3 — Pruebas del Bank Manager: banco, captura y persistencia `[Ambos]`

**Problema.** Los `abdbank*` actuales prueban export, import E2E y perfil por
slot. Falta justo lo que usa el usuario: `.abdbank` (ZIP) de 128 plazas con
perfiles mixtos y vuelta, captura desde el host (perfil y `0x25` por plaza),
persistencia tras recargar y arrastrar-y-soltar un `.syx` de banco.

**Propuesta.**

- Matriz de rutas × propiedades, una prueba por ruta: (1) exportar `.abdbank` →
  importar → mismos `rawData`, `modelId`, `profile` y `kbdOctave`; (2) captura
  desde host → banco → export `.syx` conserva perfil y `0x25`; (3) recarga de la
  base local → mismos slots; (4) drag-and-drop de `.syx` 0x4C → 128 plazas;
  (5) guardar en plaza (`preset.write`) no toca las demás.
- Reusar los fixtures de F5/N15 para las rutas de error.

**Criterio de aceptación.** Perder el perfil o el KBD Octave en cualquiera de
esas cinco rutas rompe una prueba con nombre propio; ninguna prueba depende del
orden de las demás.

**Por qué.** El BankManager es el librarian del producto; si su cobertura es solo
de exportación, la pérdida de datos aparece en la ruta menos testeada.

#### B4 — Documentación normativa del banco `[Ambos]`

**Problema.** No hay `DOCS/microKORG_SysEx_Spec.md`; el README del fixture cubre
el programa pero **no el banco `0x4C`**, no menciona las invariantes de saneado y
ha quedado desactualizado en `0x25` («no modelado» frente a parámetro real). Las
listas de validación del README tampoco incluyen los tests de banco.

**Propuesta.**

- `DOCS/microKORG_SysEx_Spec.md` (o capítulo propio dentro de
  `MS2000_SysEx_Spec.md`) con: TABLE 1/2/3, layout del banco `0x4C`
  (128 × 254 → 32.512 B → 37.163 B de trama), direccionamiento A/B × 8, mapa de
  `0x41` compartido y excluido, semántica de KBD Octave, e invariantes de
  exportación (Layer 2+2, Mod Seq off) con su motivo.
- Las tablas de bytes se **generan** desde N13; el documento no es una copia
  manual.
- El README del fixture queda como punto de entrada y se corrige: `0x25`
  modelado, comandos de validación completos (incluye los tests de banco).

**Criterio de aceptación.** Un lector nuevo responde con un solo documento qué es
el byte X, cómo es la trama de banco y cómo validarla; no hay ninguna afirmación
del documento que contradiga el código.

**Por qué.** La documentación es la única defensa contra volver a discutir
`0x0E`/`0x25`/`0x0C`; hoy esa discusión ya ha costado dos correcciones.

#### D1 — Registro de decisiones de paridad (ADR corto) `[Paridad]`

**Problema.** Decisiones ya tomadas —`0x58` es familia, `0x71` solo entrada,
seis resoluciones frente a 16, Layer 2+2, Mod Seq off, gate 0..100 %— viven en
prosa fechada del roadmap o en comentarios. Cada revisión las vuelve a abrir y
el mismo tema se decide dos veces con criterios distintos.

**Propuesta.** Entradas cortas (`DOCS/decisions/KORG-00X.md`): contexto,
evidencia, decisión, consecuencia y **dónde se hace cumplir** (archivo y test).
Regla: un cambio de comportamiento de paridad cita un ADR; cambiarlo exige otro.

**Criterio de aceptación.** Toda decisión de paridad en código tiene ADR; ninguna
se reabre sin uno nuevo; el roadmap enlaza el ADR en vez de repetir el razonamiento.

**Por qué.** El coste no es escribirlos: es que sin ellos cada sesión reconstruye
la misma discusión.

#### D2 — Changelog de formato con impacto en archivos de usuario `[Ambos]`

**Problema.** El formato que emitimos ya cambió (0x71 → 0x58, offsets, saneado de
banco). Un usuario con `.syx` de una versión anterior no tiene forma de saber qué
tiene ni qué hará la app con él.

**Propuesta.** `DOCS/korg-format-changelog.md` con fecha, versión, qué cambió en
los bytes, cómo reconocer un archivo antiguo y qué hace la app al importarlo
(enlaza al corpus N15). Cada cambio que altere bytes exportados añade entrada y
caso de corpus.

**Criterio de aceptación.** Ningún cambio de formato sale sin entrada; el corpus
legado y el changelog se referencian mutuamente.

**Por qué.** Convierte un cambio técnico en algo que el usuario puede entender y
que soporte puede usar para diagnosticar un archivo raro.

### 12.3 Orden y reglas

**Orden:** B1 → B2 → B3 → B4 → D1 → D2. B1 es pérdida de datos y va primero;
B2 depende de acceso a hardware y puede avanzar en paralelo como checklist vacío;
B3 y B4 se benefician de B1 (documentar y probar lo que ya se guarda); D1/D2 son
higiene barata que evita reabrir lo cerrado.

**Regla de producto:** todo es **paridad**. B1 no puede cambiar el `0x25` del
MS2000 ni el DSP; B2 no puede declarar «verificado» sin evidencia; B3/B4 no
pueden relajar una expectativa para que pase un caso. Supersix sigue libre y no
hereda ninguna de estas restricciones.

---

## 13. KBD Octave: contrato, MIDI, UI y vectores

> **Estado:** revisión 2026-11-16. Nada implementado. M2 del roadmap sigue
> abierto pero su descripción está desactualizada: el APVTS ya existe.

### 13.1 Lo verificado esta pasada

1. **El keybed es quien transpone.** `WebUI/src/app.js` (`setupKeyboard`)
   conecta `onOctaveChange` → `bridge.setParam('kbdOctave', …)` y
   `paramStore.onChange('kbdOctave', applyKbdOctaveFromParam)`, con el guard
   `syncingKbdOctave`; expone `window.__kbd`.
2. **El motor no lo lee.** En `Source/Core/Voice.cpp`, `kbdOctaves` es keyboard
   tracking del filtro, no transposición; no hay ninguna otra lectura de
   `kbdOctave` en `Source/` fuera de captura/aplicación del programa.
3. **La intención está escrita, no probada.** `MicroKorgHardwareProgram.h`
   declara «solo desplaza el teclado local; el MIDI entrante se procesa con
   octave shift 0 (manual)» y `app.js` lo repite; ningún test comprueba que una
   nota del host salga sin transponer ni que las del arp hereden el shift.
4. **No hay CC/NRPN.** El registro declara `kbdOctave` con `cc: null`, y la
   implementación original solo define NRPN `00 02`/`00 03`/`00 04`/`00 07`/
   `00 0A` (el `00 03` es el rango de octavas del arp, no este parámetro).
5. **Codificación ya cubierta a medias.** `factoryPresets.js` decodifica solo en
   microKORG (`undefined` en MS2000) y codifica con clamp −3..+3 en complemento a
   dos; hay tests de clamp (`0xE5 → −3 → 0xFD`) y de preservación del raw en
   MS2000, pero no un vector completo ni el caso `−1 = 0xFF`.

### 13.2 Fichas

#### K1 — Contrato de transposición explícito y probado `[Paridad]`

**Problema.** La regla «el keybed transpone, el MIDI entrante no» es la decisión
más importante de KBD Octave y no tiene ni un test. Está en dos comentarios y en
el comportamiento actual, así que un refactor del keybed o del bridge puede
invertirla sin que nada falle.

**Propuesta.**

- Declarar el contrato en un sitio (B4 o ADR de D1): keybed local sí; MIDI del
  host, DIN y teclado virtual de entrada no; arp hereda del keybed; export
  `0x25` = valor del APVTS.
- Tres pruebas: (a) keybed en `+2` envía la nota +24; (b) nota del host con `+2`
  sale sin cambio; (c) con arp activo, las notas generadas corresponden al
  keybed desplazado.

**Criterio de aceptación.** Las tres pruebas existen y fallan si alguien
transpone el MIDI entrante o deja de transponer el keybed.

**Por qué.** Es la única decisión de KBD Octave que, si se invierte, deja de ser
fiel al original; el resto son bytes.

#### K2 — Sin CC/NRPN en el original: decidirlo y documentarlo `[Paridad]`

**Problema.** El roadmap #5 dice «pendiente completar las diferencias restantes
del mapa microKORG (Mod Seq, vocoder y **KBD Octave**)», lo que suena a que falta
un mensaje por implementar. La implementación original no define ninguno para
KBD Octave: `00 03` es el rango de octavas del arp. El registro ya lo declara
`cc: null`, pero la fila del roadmap invita a lo contrario.

**Propuesta.**

- Corregir #5: el microKORG omite `arpLastStep (0,9)` y **no expone KBD Octave**;
  lo pendiente es Mod Seq y vocoder, no este parámetro.
- Regla: en MS2000/microKORG el mapa fiel no incluye `kbdOctave`; un CC/NRPN
  solo puede existir como extensión de Supersix/Advanced (K5).
- Test: `findByParamId(kbdOctave, MicroKorg)` es nulo; el mapeo de Supersix
  sí, si se implementa.

**Criterio de aceptación.** Nadie puede «completar» el mapa añadiendo un mensaje
que el original no tiene; la decisión está escrita y probada.

**Por qué.** Un CC inventado no rompe bytes, pero rompe la fidelidad de control:
el usuario enviaría un mensaje que el equipo real ignora.

#### K3 — Un solo dueño del shift y UI que lo muestre `[Ambos]`

**Problema.** Hoy transpone el keybed (JS) y el motor no lee el parámetro; el
guard `syncingKbdOctave` evita bucles, pero nada impide que otro camino (bridge,
preset, automatización) aplique el shift una segunda vez. Además el valor es
invisible: el usuario no ve en qué octava está y, al cargar un programa
microKORG con `0x25 = +2`, el teclado cambia sin indicador que lo explique.

**Propuesta.**

- Un solo dueño: el keybed aplica el shift; el motor no. Documentarlo junto a K1.
- Indicador visible (−3..+3) en el teclado o el LCD, sincronizado por
  `paramStore`, y sin reenviar notas al restaurar.
- Test de «cargar programa ⇒ indicador actualizado, una nota por pulsación».

**Criterio de aceptación.** Cargar un programa con `0x25 = +2` deja el indicador
en +2 y no duplica notas; ninguna ruta aplica el shift dos veces.

**Por qué.** El estado correcto pero invisible se convierte en soporte («suena
una octava más y no sé por qué») y el doble dueño es la receta del bug de octava
doblada.

**Pendiente de verificar:** si ya existe un knob visible de `kbdOctave` en el
editor; el registro lo declara en el grupo `Keyboard`, pero no he confirmado el
render.

#### K4 — Vectores de borde del byte con signo `[Ambos]`

**Problema.** Hay clamp probado (`0xE5 → −3`) y preservación del raw en MS2000,
pero faltan los bordes que más se rompen: `−1 = 0xFF` y `+3 = 0x03`, y falta
probar que un APVTS con `+3` en perfil MS2000 **no** escribe `0x25`.

**Propuesta.** Un vector compartido JS/C++ con seis casos: `−3 → 0xFD`,
`−1 → 0xFF`, `0 → 0x00`, `+3 → 0x03`, import `0xE5 → −3`, y export MS2000 con
APVTS `+3` = byte del raw de origen.

**Criterio de aceptación.** El vector corre en Vitest y en `DSPCoreTests`; cambiar
cualquier caso rompe ambos lados con el mismo nombre.

**Por qué.** `−1` es el error clásico de complemento a dos y la identidad MS2000
es la regla que impide contaminar el perfil fiel con un parámetro del otro.

#### K5 — Transposición real como libertad de Supersix `[Supersix]`

**Problema.** En Supersix no hay razón para heredar la restricción «solo teclado
local»: si el usuario quiere que el desplazamiento afecte al MIDI entrante o al
motor, debería poder.

**Propuesta.** Flag de capacidad por perfil (`transposesIncomingMidi`,
`transposesEngine`), falso en MS2000/microKORG y configurable en
Supersix/Advanced; el DSP recibe la transposición solo si el flag está activo.

**Criterio de aceptación.** En Supersix, activarlo transpone las notas del host y
el motor; el mismo ajuste en MS2000/microKORG no altera ni una nota ni un byte.

**Por qué.** Es exactamente la frontera que el usuario marcó: libertad total en
Supersix, fidelidad byte a byte en los otros dos.

---

## 14. Protocolo SysEx del perfil microKORG: lo que el equipo responde

> **Estado:** revisión 2026-11-16. Nada implementado. Cubre la superficie de
> mensajes (no los bytes del programa, que están en §10/§11, ni el banco, §12).

### 14.1 Lo verificado esta pasada

1. **Hay éxitos silenciosos.** En `SysExManager::parseSysEx`, la rama `0x41`
   pone `result.success = true` aunque `decodeParameterChangePayload` falle o
   `dispatchParameterChange41` devuelva cadena vacía (parámetro desconocido). La
   rama `0x4E` (Mode Change) responde éxito y **no cambia nada**. Una función no
   soportada devuelve `success = false` con `errorMessage`, pero sin respuesta.
2. **El canal se lee y se ecoa, pero no filtra.** `result.midiChannel = channel`
   y `korgAck` construye `F0 42 3n 58 23/24 F7` con el canal del emisor; las
   respuestas de volcado usan ese mismo canal. No hay ninguna comprobación de que
   el `0x3n` coincida con un canal configurado.
3. **El contrato compartido etiqueta por su cuenta.** `parseKorgDumpResponse`
   devuelve `modelId: "korg-microkorg"`, `profile: 1` y `name: "program_" + i`
   para cualquier contrato que lo herede, incluido el MS2000. N16 cubre el
   nombre; el modelo y el perfil son el mismo defecto por otra puerta.
4. **No hay formato SysEx para Supersix.** El identificador de familia es `0x58`
   y el programa son 254 B; 32 voces, 512 DWGs, 8 Virtual Patches o divisiones
   0..15 no caben ahí. I3 aísla el DSP, pero no define qué se emite por el cable.
5. **La cobertura de funciones no está enumerada.** `0x10`, `0x0E`, `0x1C`,
   `0x40`, `0x41`, `0x4C`, `0x11`, `0x4E`, `0x23`/`0x24` viven en una cadena de
   `if/else` con resultados asimétricos; no hay tabla ni test que las recorra.

### 14.2 Fichas

#### S1 — Resultado explícito: prohibido el éxito silencioso `[Paridad]`

**Problema.** Tres ramas del parser dicen «bien» sin haber hecho nada: `0x41`
con payload que no decodifica, `0x41` con parámetro desconocido y `0x4E` (Mode
Change). El bridge, el informe (X7/N6) y la telemetría leen `success` y no pueden
saber si el mensaje se aplicó o se ignoró.

**Propuesta.**

- Un campo `outcome` en `SysExParseResult` con el vocabulario de N3: `applied`,
  `ignored`, `unsupported`, `rejected`, más `reason` (id o código).
- `0x4E`: implementarlo o declararlo `unsupported` explícito; nunca `success`
  sin cambio de estado.
- `0x41` desconocido: `ignored` con el id recibido, no `success`.
- Test que recorra cada función y compruebe que su `outcome` coincide con la
  matriz de S4.

**Criterio de aceptación.** Ninguna rama devuelve `success` sin cambio de estado
a menos que `outcome === 'ignored'` y haya motivo; el informe puede listar los
mensajes ignorados.

**Por qué.** Un no-op que responde «ok» sobrevive años; es exactamente lo que ha
pasado con `0x4E`.

#### S2 — Política de canal `0x3n` y eco `[Paridad]`

**Problema.** El canal del emisor se lee, se guarda en `result.midiChannel` y se
ecoa en los ACK y en los volcados: eso ya está bien. Lo que no existe es una
política: el plugin acepta un `0x40` dirigido al canal 16 igual que al 1. Con dos
instancias en el mismo bus, o emulando un equipo, eso aplica el mensaje dos veces.

**Propuesta.**

- `acceptAllChannels` (por defecto `true` en plugin, `false` en modo equipo) y
  `deviceChannel` cuando I8 implemente Global Data.
- Nunca filtrar los ACK de entrada (`0x23`/`0x24`), que son del equipo al host.
- Tests: `0x3n` para n = 0..15, eco correcto en ACK y volcado, y frame de otro
  canal ignorado cuando el filtro está activo.

**Criterio de aceptación.** Con filtro activo, un dump de otro canal no cambia
estado y el motivo queda registrado; el eco sigue usando el canal del emisor.

**Por qué.** Es barato y evita el caso más difícil de depurar: dos instancias
respondiendo al mismo mensaje.

#### S3 — Identidad y formato SysEx propios de Supersix `[Supersix]`

**Problema.** `0x58` y 254 B son el contrato de la familia MS2000/microKORG. El
estado de Supersix (32 voces, 512 DWGs, 8 Virtual Patches, divisiones 0..15) no
cabe, y si se emite como `0x58` el archivo miente: M3/I1 lo interpretarán como
MS2000 o microKORG y un equipo real lo leería mal.

**Propuesta.**

- Identificador de familia propio de Supersix y formato versionado de programa y
  banco, con un **núcleo de 254 B compatible** para poder extraer la parte fiel.
- Nunca se emite en MS2000/microKORG; el BankManager lo reconoce y lo asigna a
  slots Supersix, y la exportación a `0x58` queda como conversión explícita.
- Test de ida y vuelta y de rechazo cuando el perfil destino no es Supersix.

**Criterio de aceptación.** Un volcado Supersix conserva todo su estado, no se
confunde con `0x58` y no puede escribirse en un slot fiel sin conversión avisada.

**Por qué.** Es la libertad de Supersix sin contaminar a los otros dos perfiles,
que es la regla del proyecto.

#### S4 — Matriz de cobertura de funciones por perfil `[Ambos]`

**Problema.** La cobertura real (`0x10`, `0x0E`, `0x1C`, `0x40`, `0x41`, `0x4C`,
`0x11`, `0x4E`, `0x23`/`0x24`) solo se puede reconstruir leyendo el `if/else`.
No hay forma de saber si una función falta, se ignora a propósito o se rechaza,
y `0x4E` demuestra que una rama muerta puede quedarse años.

**Propuesta.**

- Tabla `code × perfil × outcome` (`applied`, `ignored`, `unsupported`,
  `rejected`, `n/a`) como dato, generada desde una fuente única y publicada en
  B4.
- Test que compruebe que cada código declarado tiene rama y cada rama tiene
  declaración; la matriz y S1 comparten el mismo vocabulario.
- Incluir el tamaño mínimo y el payload esperado por código (6 B sin payload,
  297 B, 37.163 B…).

**Criterio de aceptación.** Añadir una función nueva exige una fila; quitar una
rama hace fallar el test; la doc del protocolo se genera de la matriz.

**Por qué.** Es la forma más barata de que el protocolo deje de ser arqueología.

---

## 15. Coherencia de perfiles y cobertura C++/Web

> **Estado:** revisión 2026-11-16. Nada implementado. Complementa a M3/M4 (perfil
> y política única), I5 (manifiesto), I7 (vectores), X4 (detección por payload) y
> F1 (fixtures): aquí va lo que hace que esas piezas no diverjan entre capas.

### 15.1 Lo verificado esta pasada

1. **`Scripts/hardware_profiles.js` solo contiene `HARDWARE_ARP_RESOLUTION`**
   (`minIndex: 2`, `maxIndex: 7`). El «manifiesto de capacidades» de I5 existe
   como archivo, pero todavía no es la tabla canónica que I5 describe.
2. **El ROM de fábrica está duplicado sin gate.** `factoryPreloadRom.gen.js`
   declara «Auto-generated from Source/State/MS2000FactoryPreloadData.h
   (128 x 254 bytes = 32,512 bytes)», pero ningún script de `Scripts/` lo genera
   ni lo comprueba: `package.json` solo tiene `check:registry` y `check:wasm`.
   Si el header C++ cambia, el WebUI sigue sirviendo 32.512 B obsoletos y nadie
   se entera.
3. **Hay tres detectores con reglas distintas.** C++ `rawLooksLikeMicrokorg`
   (con guardia de bits reservados), JS `detectKorgSynthModeFromRaw` (una línea:
   `(0x0E | 0x0F) !== 0`) y JS `detectKorgProgramProfile` (recorre tramas y
   perfiles de payload). El de una línea es justamente el que decide cambiar el
   perfil del motor en `app.js`.
4. **El import cambia el perfil global sin preguntar.** `app.js` llama a
   `bridge.setSynthProfile(1)` cuando detecta un payload microKORG y el modo
   activo no es 1. No es lo mismo que asignar perfil a un slot: cambia el motor
   del proyecto.
5. **No hay prueba diferencial C++↔JS.** `uxMasterPlanParity.test.js` es solo
   JS y I7 propone vectores de códec, no comparar la salida completa de las dos
   implementaciones para el mismo estado.

### 15.2 Fichas absorbidas

Estas ideas no mantienen una ficha propia: su contenido ya vive en la fila
canónica del roadmap y en la ficha indicada. Así no hay dos descripciones de la
misma regla.

| ID | Canónico | Qué se conserva |
|---|---|---|
| **C1** | **F3 + N18** | La cadena versionada de fixtures queda en F3; el preflight de artefactos generados (ROM de fábrica, registry, contratos, wasm) en N18. |
| **C2** | **S4 + W8** | La matriz de funciones del protocolo por perfil queda en S4; el mapa de tests por capa y el gate agregado en W8. |
| **C3** | **I7 + X3** | Los vectores de conformidad JS↔C++ quedan en I7; el pipeline completo de banco en X3. |
| **C4** | **X4 + F4** | La regla única de detección queda en X4; los goldens de borde y el centinela en F4. |
| **C5** | **I12** | La precedencia de perfil, `ProfileResolution` y el consentimiento ya están en I12. |

---

## 16. arpResolution y fixtures Korg: lo que queda

> **Estado:** revisión 2026-11-16. Nada implementado. Complementa a I5/N13
> (tabla canónica y offsets), F1–F6 (fixtures) y X4/F4 (bordes de detección).

### 16.1 Lo verificado esta pasada

1. **La cobertura JS es buena.** Existen `arpResolutionOptions.test.js` (6 vs 16),
   `arpResolutionClamp.test.js` (tabla 0..15 → 2..7),
   `arpResolutionExportGuard.test.js` (bloquea 0, 1 y 8..15),
   `arpResolutionCodec.test.js` (los seis valores, `0x23 = valor − 2`) y C++
   `testEngineArpResolutionClamp`. No hace falta repetirla.
2. **El clamp no distingue perfiles en el import.** `ARP_RES_TABLE` es
   `[2..7]` y el decodificador hace `ARP_RES_TABLE[Math.min(5, raw[0x23])]`: un
   `0x23 = 9` se convierte en **1/4 (7)** sin aviso, en cualquier perfil.
3. **El encoder también recorta en silencio.** `raw[0x23] =
   clampByte(round(valor) − 2, 0, 5)`; solo el *guard* de exportación evita la
   degradación, así que cualquier ruta que no lo llame (preview, banco, un futuro
   caller) escribe 1/4 donde había 1/2.
4. **`0x41` no aplica el clamp de perfil.** En `applyParameterChange41` hay
   ramas para `ArpRange`, `SeqLastStep`, `EqFreq`, `EqGain`, `SeqMotionInv` y
   `GatePercent`, pero **no para `Xform::ArpRes`**: un `0x41` con `0x23 = 10` en
   microKORG guarda 10, el motor suena 7 y la exportación se bloquea después.
5. **El WASM no tiene prueba de comportamiento.** `WasmBridge.cpp` recorta
   `arpResolutionRaw_` a 0..15 y llama a `setMicroKorgProfile(isMicroKorg)`, pero
   los tests `wasm*` son de bridge, host, banner y fecha: no hay ninguno que
   compare la tabla de clamp ni el `0x23` exportado.
6. **El fixture declara el offset pero no el valor esperado.** `fixture.json`
   tiene `arpResolution: 35`, y sin embargo la expectativa semántica (2..7, label
   «1/12») vive en el código de cada test. No hay golden con `0x23` fuera de
   2..7 ni con arp apagado y resolución distinta de la de INIT.

### 16.2 Fichas

#### R4 — `0x41` con clamp de perfil para `arpResolution` `[Paridad]`

**Problema.** `MS2000HardwareProgram::applyParameterChange41` no trata
`Xform::ArpRes`: asigna `engineVal = value14` sin recortar. En microKORG, un
editor externo (o el bridge) puede enviar `0x23 = 10`; el APVTS guarda 10, el
motor recorta a 7 al sonar y `getArpResolutionExportIssue` bloquea la
exportación. Tres capas con tres valores distintos del mismo parámetro.

**Propuesta.**

- Rama `ArpRes`: en microKORG, recortar a 2..7 y registrar `clamped`; en MS2000,
  aceptar 0..5 del hardware y recortar el resto; en Advanced/Supersix, 0..15.
- Lo mismo en `buildParameterChangeForEngineParam` al emitir, para no mandar un
  `0x23` que el equipo no entiende.
- Test: `0x41 0x23 = 10` en microKORG deja 7 (no 10), con `outcome = clamped`
  (S1); en MS2000 y Advanced, el valor esperado por perfil.

**Criterio de aceptación.** El valor guardado, el que suena y el que se exporta
son el mismo tras cualquier `0x41`; el recorte queda registrado.

**Por qué.** Es la única incoherencia de `arpResolution` que hoy se puede
provocar desde fuera del plugin con un mensaje válido.

#### R3 — Política para `0x23` fuera de rango y fin del recorte silencioso `[Ambos]`

**Problema.** `ARP_RES_TABLE[Math.min(5, raw[0x23])]` hace que `0x23 = 9` sea
1/4 sin decirlo, y el encoder hace `clampByte(valor − 2, 0, 5)`, que degrada
1/2 a 1/4 si alguien no llamó al guard. El resultado depende de qué ruta se usó,
no del archivo.

**Propuesta.**

- Política única y explícita por perfil: MS2000/microKORG, `0x23 > 5` → `clamped`
  con motivo y valor original conservado para el round-trip si se decide
  preservar el byte; archivo corrupto → `rejected`.
- El encoder **falla** en vez de recortar cuando el valor no es representable;
  el recorte de preview sigue siendo explícito y separado.
- Tests: `0x23` 6, 7, 9, 127 en import y export, en ambos perfiles, con el
  `outcome` de S1.
- Nota Supersix: mientras no exista S3, un programa con 8..15 no se puede
  exportar a `0x58`; el bloqueo debe ser explícito (`unsupported`), no un
  recorte a 1/4.

**Criterio de aceptación.** Ningún valor de `0x23` cambia de significado sin un
`outcome` que lo declare; importar y reexportar un archivo fuera de rango no
produce un byte distinto sin aviso.

**Por qué.** Un byte fuera de rango es el caso típico de archivo de otra versión
o de otro perfil; convertirlo en 1/4 es exactamente el tipo de pérdida silenciosa
que el resto del roadmap intenta eliminar.

#### R2 — Matriz de fixtures de resolución y `expectedParams` `[Ambos]`

**Problema.** El manifiesto declara dónde está `0x23` pero no qué significa: los
tests repiten a mano «2..7», «1/12» y «valor − 2». No hay fixture con los seis
valores, ni con `0x23` fuera de rango, ni con arp apagado y resolución no INIT.

**Propuesta.**

- Añadir `expectedParams` al `fixture.json` (nombre, `arpResolution`,
  `arpResolutionLabel`, `arpGate`, `kbdOctave`, `triggerLength`,
  `triggerPattern`, `profile`) y consumirlo desde `WebUI/tests/helpers` y desde
  `DSPCoreTests`, en vez de repetir números.
- Programa fixture por valor de hardware (seis) generado por
  `make_golden.mjs --variant`, más dos de borde: `0x23 = 9` (fuera de rango) y
  arp apagado con `0x25 = +2`.
- Mantener un solo `.syx` versionado por caso y el hash en el manifiesto.

**Criterio de aceptación.** Cambiar una expectativa se hace en el manifiesto y
fallan ambos lados; los seis valores y los dos bordes tienen fixture propio.

**Por qué.** El fixture es el contrato entre capas; si la semántica vive en los
tests, cada capa puede interpretar el mismo byte de forma distinta.

**ID absorbido:** **R1 → W4** (§22.3). W4 cubre la paridad de
comportamiento WASM 16×3 y las transiciones; no se duplica aquí.

---

## 17. Política de arpResolution y su exportación

> **Estado:** revisión 2026-11-16. P3 implementado (guard nativo + test); P1, P2
> (política por slot) y P4 siguen abiertos. Extiende R3 (§16): aquella
> trata el valor fuera de rango en el códec; esta, quién decide, dónde se aplica
> y qué pasa con un banco entero.

### 17.1 Lo verificado esta pasada

1. **El C++ no bloquea: recorta.** `Xform::ArpRes` decodifica
   `min(fieldValue, 5) + 2` y codifica `clamp(iv, 2, 7) − 2`. El comentario dice
   «la división más cercana», pero es un clamp: `0x23 = 9` → 1/4 y un APVTS
   con 11 → `0x23 = 5` (1/4), sin aviso.
2. **El guard existe solo en JS.** `bridgeCore.send` intercepta
   `exportSysexProgram` y `exportSysexBank`, y `lcdProgrammer`/`app.js` avisan;
   no hay equivalente en `createProgramDumpForProfile` ni en
   `buildAllDataDump`. Cualquier ruta nativa (menú del host, banco) degrada en
   silencio.
3. **El guard de banco mira el valor vivo, no los slots.** Bloquea
   `exportSysexBank` con `paramStore.get('arpResolution')`, no con el `0x23` de
   cada plaza. O bloquea un banco entero por el programa activo, o no ve el
   problema de una plaza concreta.
4. **Hay una contradicción sobre el MS2000.** `hardware_profiles.js` y el
   comentario de `Xform::ArpRes` dicen que el hardware solo expone `0x23 = 0..5`;
   `arpResolution.js` dice que «MS2000 y Advanced usan las 16» y
   `arpResolutionOptions.test.js` exige 16 opciones para `synthMode = 0`.
5. **El DSP del MS2000 usa las 16.** `SynthEngine.cpp` solo llama a
   `setMicroKorgProfile(true)` con `synthMode == 1`; en MS2000 el arpegiador
   acepta 0..15, incluidas divisiones que el formato no puede escribir.
6. **El mensaje del guard es prosa.** `getArpResolutionExportIssue` devuelve
   `message` en inglés; UI, informe y telemetría no tienen un código estable.

### 17.2 Ranking

| # | ID | Idea | Ámbito | Por qué |
|---|----|------|--------|---------|
| 1 | **P1** | **Resolver 6 vs 16 en MS2000 y alinear UI, DSP y exportación** | Paridad | El repo se contradice y el DSP del MS2000 suena divisiones que el formato no guarda |
| 2 | **P3** | **Guard en el borde nativo: decidir en C++, no solo en JS** | Ambos | Hoy el JS bloquea y el C++ recorta: la misma acción tiene dos resultados |
| 3 | **P2** | **Política de banco: un slot no representable** | Ambos | El guard de banco usa el valor vivo, no el de cada plaza |
| 4 | **P4** | **Código de error estable para bloquear/recortar** | Ambos | UI, informe y telemetría dependen de una frase en inglés |

### 17.3 Fichas

#### P1 — Resolver 6 vs 16 en MS2000 y alinear UI, DSP y exportación `[Paridad]`

**Problema.** Tres piezas no coinciden: el comentario de `Xform::ArpRes` y
`hardware_profiles.js` afirman 6 divisiones de hardware; `arpResolution.js` y su
test afirman 16 para MS2000; y el arpegiador del MS2000 (`setMicroKorgProfile`
solo en microKORG) acepta las 16. Si el hardware tiene 6, el DSP del MS2000 no es
fiel y la UI ofrece valores que no se pueden exportar.

**Propuesta.**

- Decidir con la MIDI Implementation/manual del MS2000 (no con un comentario) y
  dejarlo en una sola fila de capacidad (I5) con evidencia y fecha.
- Alinear las tres capas con esa decisión: opciones de UI, clamp del arpegiador
  en `SynthEngine`/`WasmBridge` y representabilidad en `0x23`.
- Si el MS2000 tuviera 16, entonces el formato debe poder escribirlas (y hoy no:
  `0x23` es 0..5) y habría que documentar la extensión; si tiene 6, MS2000 y
  microKORG comparten clamp y solo Advanced conserva 16.

**Criterio de aceptación.** Las tres capas dan el mismo conjunto para
`synthMode = 0`, con un test que falla si UI, DSP y exportación discrepan; la
decisión queda citada con su fuente.

**Por qué.** Es la raíz de la política: sin saber cuántas divisiones tiene el
equipo, el guard es un parche sobre una ambigüedad.

#### P3 — Guard en el borde nativo: decidir en C++, no solo en JS `[Ambos]`

**Problema.** `bridgeCore.send` bloquea la exportación si el valor no es
representable, pero el C++ que construye las tramas no: `Xform::ArpRes`
recorta a 1/4. Si la exportación entra por una ruta nativa (menú del host, banco,
un futuro consumidor del bridge nativo), el mismo botón produce un archivo
distinto según el camino.

**Propuesta.**

- Una función C++ `ExportDecision` por programa (`representable` /
  `clamped(value, reason)` / `unsupported`), usada por `createProgramDumpForProfile`
  y `buildAllDataDump`; el clamp deja de ser implícito en `Xform::ArpRes`.
- Exponerla al bridge para que la UI muestre el mismo motivo que el host.
- Test: exportar con `arpResolution = 11` por la ruta nativa devuelve
  `unsupported`, no `0x23 = 5`.

**Criterio de aceptación.** Ninguna ruta de exportación escribe un `0x23`
distinto del valor efectivo sin una decisión explícita; C++ y JS dan el mismo
veredicto para los 16 valores.

**Por qué.** El guard que no cubre todas las rutas no es una política: es una
suerte.

#### P2 — Política de banco: un slot no representable `[Ambos]`

**Problema.** El guard de `exportSysexBank` usa `paramStore.get('arpResolution')`
(la del programa activo), no el `0x23` de cada plaza. No puede ver una plaza
problemática, y puede bloquear un banco entero por un valor vivo que solo afecta
a la plaza activa.

**Propuesta.**

- Definir la política: (a) bloquear el banco y listar las plazas afectadas, o
  (b) exportar con esas plazas neutralizadas a 1/4 y un informe por slot. Elegir
  una y documentarla; no mezclar.
- El chequeo recorre los 128 `raw[0x23]` (y el valor vivo solo para la plaza
  activa, que se refresca desde el APVTS).
- El informe (X7) lista plaza, valor y acción.

**Criterio de aceptación.** Un banco con una plaza no representable produce el
mismo resultado por cualquier entry point y el informe nombra la plaza; un banco
con todas las plazas válidas nunca se bloquea.

**Por qué.** Un guard que mira el valor equivocado falla en las dos direcciones:
bloquea de más y no ve el slot malo.

#### P4 — Código de error estable para bloquear/recortar `[Ambos]`

**Problema.** `getArpResolutionExportIssue` devuelve `message` en inglés; la UI
muestra «EXPORT BLOCKED / USE 1/24..1/4» y el informe no tiene un identificador
que pueda traducir o comparar.

**Propuesta.** `{ code: 'arp_resolution_not_representable', index, label,
profile, action }` con el vocabulario de N3/S1; la prosa queda como
presentación. Tests que comparen códigos, no frases.

**Criterio de aceptación.** Cambiar el texto no rompe tests ni telemetría; el
informe agrupa por código.

**Por qué.** Es barato y hace que el bloqueo sea auditable y traducible.

---

## 18. Salud del motor: sample rate, estabilidad numérica, confianza y estado

> **Estado:** revisión 2026-11-16. Nada implementado. Mira el motor y el estado,
> no el protocolo ni el banco; complementa M7 (parseo fuera del audio thread) y
> la línea de calibración contra el oráculo.

### 18.1 Lo verificado esta pasada

1. **El motor se prueba a una tasa fija por suite.** `DummyProcessor` prepara
   `engine.prepare(44100.0, 480)`; otros casos usan 48000; la EQ comparada prueba
   32/44.1/48 kHz y el portamento compara 44.1/96 solo en su fórmula. No he visto
   ningún `SynthEngine::prepare(96000)` en los tests.
2. **No hay guardas numéricas en `Source/Core`.** La búsqueda de
   `isnan`/`isFinite`/denormal no devuelve nada; existe
   `DSPUtils::validateSampleRate`, pero no un saneado de la señal por bloque.
3. **Hay banco de pruebas de CPU, pero no es una puerta.**
   `Tools/Benchmarks/ProcessBlockBenchmark.cpp` fija 48 kHz/512 y un presupuesto
   de ~10,7 ms por bloque; no he visto que se ejecute en un check ni que cubra
   32 voces + FX + vocoder.
4. **El estado nativo está versionado (v1/v2) y el del host no.** El bloque de
   presets tiene migración y tests; el estado del plugin (APVTS) no declara
   versión ni tiene prueba de «proyecto viejo abierto con build nuevo».
5. **No hay mapa de confianza de fidelidad.** El roadmap y los DOCS dicen qué
   está medido contra el oráculo (INIT, 8 presets, EG/LFO contra tablas), pero no
   existe una tabla única que diga, por módulo DSP, «medido / derivado del
   firmware / supuesto».

### 18.2 Ranking

| # | ID | Idea | Ámbito | Por qué |
|---|----|------|--------|---------|
| 1 | **Q1** | **Matriz de sample rate del motor completo (44.1/48/96)** | Paridad | Los coeficientes de filtro/EG/LFO/arp deben ser invariantes y solo se prueban a una tasa por suite |
| 2 | **Q2** | **Saneado numérico y test de extremos** | Paridad | Un NaN o un denormal en `Source/Core` puede envenenar la salida o disparar la CPU sin que nada lo detecte |
| 3 | **Q3** | **Mapa de confianza de fidelidad por módulo DSP** | Paridad | Sin él, «fiel al original» no distingue lo medido de lo supuesto |
| 4 | **Q4** | **Render determinista + presupuesto de CPU como puerta** | Ambos | El benchmark existe pero no bloquea; una regresión de rendimiento o un render no determinista pasan inadvertidos |
| 5 | **Q5** | **Versión del estado del plugin y matriz de migración** | Ambos | Los presets nativos migran; el proyecto del DAW no tiene versión ni prueba de compatibilidad |

### 18.3 Fichas

#### Q1 — Matriz de sample rate del motor completo `[Paridad]`

**Problema.** Las suites preparan el motor a 44,1 kHz o a 48 kHz según el caso, y
96 kHz solo aparece en la fórmula del portamento y en la EQ comparada. Un error
de coeficiente dependiente de la tasa (filtro, EG, LFO, arp, delay) puede pasar
con una tasa y fallar con otra.

**Propuesta.**

- Un test de motor que prepare el mismo preset a 44,1, 48 y 96 kHz y compare
  magnitudes invariantes: frecuencia de corte medida, tiempo de EG al 63 %,
  periodo del LFO, pasos por segundo del arp y tiempo de delay.
- Tolerancias explícitas por magnitud (cents, %, muestras), no igualdad de
  muestras.
- Cubrir también el vocoder y el Mod FX, que son los que más cambian con la tasa.

**Criterio de aceptación.** Las tres tasas dan las mismas magnitudes dentro de
la tolerancia declarada; un coeficiente mal escalado falla con la tasa y la
magnitud en el mensaje.

**Por qué.** 96 kHz es una configuración real de estudio y hoy es la tasa menos
probada del motor.

#### Q2 — Saneado numérico y test de extremos `[Paridad]`

**Problema.** En `Source/Core` no hay comprobaciones de NaN/Inf ni de denormales.
Una resonancia extrema, un feedback de delay al máximo o un vocoder con entrada
silenciosa pueden producir NaN o denormales; el NaN se propaga y el denormal
multiplica la CPU sin avisar.

**Propuesta.**

- Saneado por bloque en la salida del motor (y por voz en los puntos de riesgo):
  si un valor no es finito, sustituirlo por 0 y contar el evento; flush-to-zero
  para denormales.
- Test de extremos: presets con resonancia máxima, delay feedback 100 %, LFO a
  máxima velocidad, vocoder sin entrada; el render debe ser finito y el contador
  de saneados, cero en los presets normales.
- Exponer el contador en el diagnóstico (sin spam de log por muestra).

**Criterio de aceptación.** Ningún preset produce NaN/Inf en la salida; los
presets normales no disparan el saneado; el coste medido es despreciable.

**Por qué.** Un NaN es el fallo más caro de diagnosticar en un plugin: suena a
silencio o a caos y no deja rastro.

#### Q3 — Mapa de confianza de fidelidad por módulo DSP `[Paridad]`

**Problema.** El proyecto afirma fidelidad al hardware, pero la evidencia está
repartida: INIT y 8 presets medidos contra el oráculo, EG/LFO contra tablas del
firmware, filtro contra la ROM, arp contra la MIDI Implementation. No hay una
tabla que diga qué módulo está **medido**, cuál **derivado** y cuál **supuesto**,
ni con qué fecha y contra qué fuente.

**Propuesta.**

- `DOCS/fidelity_map.md` con una fila por módulo (osciladores, filtro, EG1/EG2,
  LFO1/2, Mod FX, Delay, EQ, Vocoder, Arp, Mod Seq, Voice allocation) y tres
  columnas: estado (`measured`/`derived`/`assumed`), fuente y fecha, y el test que
  lo respalda.
- Regla: un módulo `assumed` no puede usarse como argumento de paridad en una
  discusión; la fila debe enlazar su medición pendiente.
- Generar la tabla desde las etiquetas de los tests (W8) para que no envejezca.

**Criterio de aceptación.** Cualquier afirmación de fidelidad se puede situar en
una fila con evidencia; los módulos `assumed` tienen una tarea de medición
asociada.

**Por qué.** Es la diferencia entre «creo que es fiel» y «sé dónde es fiel y
dónde no», y orienta el esfuerzo de calibración mejor que cualquier lista de
deseos.

#### Q4 — Render determinista + presupuesto de CPU como puerta `[Ambos]`

**Problema.** Existe `ProcessBlockBenchmark` con presupuesto de 10,7 ms, pero no
se ejecuta como check y no cubre el peor caso (32 voces, Layer, vocoder, delay y
Mod FX). Tampoco hay prueba de que dos renders del mismo preset sean idénticos:
una fuente de aleatoriedad o un estado no reiniciado pasaría inadvertido.

**Propuesta.**

- Test de determinismo: renderizar dos veces el mismo preset con el mismo estado
  inicial y comparar hash de muestras.
- Convertir el benchmark en puerta con umbrales por perfil (MS2000/microKORG y
  Supersix) y peor caso declarado.
- Publicar el resultado en el informe de CI (W8), no como log suelto.

**Criterio de aceptación.** Un render repetido da el mismo hash; superar el
presupuesto falla con el preset y el tiempo medido.

**Por qué.** Rendimiento y determinismo son fidelidad práctica: un preset que
suena distinto en cada render no es comparable con el oráculo.

#### Q5 — Versión del estado del plugin y matriz de migración `[Ambos]`

**Problema.** El bloque nativo de presets tiene v1/v2 y migración probada, pero
el estado del plugin (APVTS) no declara versión. Un proyecto guardado con un
build antiguo se abre sin saber qué campos faltan, y B1 añadirá un campo más
(`kbdOctave`) que necesitará su propia migración.

**Propuesta.**

- `stateVersion` en el estado del plugin y una matriz de migración por versión
  (campos añadidos, defaults, campos retirados).
- Test: cargar un estado v1 y v2 guardado por fixtures y comprobar que los
  parámetros resultantes son los esperados, sin inventar valores.
- Reutilizar la política de B1: un campo nuevo ausente se declara, no se
  interpreta como 0.

**Criterio de aceptación.** Abrir un estado viejo produce un estado conocido y
documentado; ningún campo nuevo aparece con un valor inventado.

**Por qué.** Es el mismo problema que B1 resuelve para el banco, pero en el
archivo que el usuario guarda en su proyecto de DAW, que es el que más le importa.

### 18.4 Regla

Todo lo anterior es **paridad y salud del motor**: Q1/Q2 corrigen fidelidad, Q3 la
hace auditable, Q4/Q5 protegen el resultado. Nada autoriza a cambiar el DSP de
MS2000/microKORG para acomodar Supersix; Supersix puede tener sus propias tasas,
voces y presupuesto, pero no puede relajar estas pruebas para los perfiles fieles.

---

## 19. Ampliación 2026-11-16 — Exportación, host empaquetado, audio thread y Supersix

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> Extiende §17 (P3 ya cerró el borde C++) y usa N18/W8 (C1/C2 absorbidos), y aplica la regla de §1
> (Supersix libre, fieles intactos). No repite N2 (importación), N8 (códecs),
> Q4 (rendimiento) ni B3 (tests del banco): cada ficha dice qué añade.

### 19.1 Lo verificado esta pasada

- **La exportación `.syx` tiene cuatro productores y tres guardas distintas.** El
  inspector (`app.js::onExport`) valida con `getArpResolutionExportIssue`; el
  guardado y el auto-export pasan por `BridgeCore.send`; el host nativo ya bloquea
  en `BridgeActions` (P3, 2026-11-16); el banco bloquea en
  `WebUI/abdbank/src/core/syxExport.js` (añadido a mano en esta pasada). Que hoy
  no haya agujero es el resultado de cuatro revisiones, no de una arquitectura.
- **`WebUI/abdbank` es una copia sincronizada y volvió a editarse a mano.** El
  guard del banco y la propagación de `blockedReason` viven hoy solo en la copia;
  el origen (`ABDBankManager`/`ABDShared`) no los tiene. `package.json` ya declara
  `@abdsynths/bank-manager-ui` como dependencia de workspace, así que el iframe
  podría consumir el paquete en vez de la copia.
- **Falta un artefacto generado en este checkout.** Sin
  `WebUI/src/contracts/gen/modelContracts.gen.js`, tests como
  `hostModelAnnouncement.test.js` o `arpResolutionExportGuard.test.js` fallan en
  aislamiento con `TypeError: Cannot read properties of undefined (reading
  'modelId')` en `hostModel.js:26`; el error no dice qué regenerar ni con qué
  comando. N18 propone un `--check`, pero no un preflight que evite el rojo.
- **El plugin empaquetado no tiene prueba de extremo a extremo.** El cableado del
  bridge se comprueba con mocks (`ABDKnob`, `LcdProgrammer`) y con lectura del
  fuente de `app.js` (aserción de cableado del gate); WebView2, el
  `ResourceProvider` y `window.__synthBridge` solo se ejercitan a mano.
- **No hay presupuesto ni puerta de RT-safety.** Ninguna prueba afirma que
  `processBlock` no asigne, no bloquee y no registre; Q4 mide CPU y determinismo,
  no tiempo real.
- **El display del gate ya está alineado en tres superficies distintas.** La
  WebUI y el parámetro nativo del host muestran 0..100 % en los tres perfiles;
  el registro declara `displayScale` y el APVTS conserva 0..127. N7 queda cerrada
  sin rama por `synthMode`.
- **No existe nada de MPE, microtuning, oversampling, undo ni puerta de
  accesibilidad.** Son las ausencias que más pesan en producto, no en paridad.

### 19.2 Ranking

El orden combina riesgo de pérdida, coste de oportunidad y si la idea desbloquea
(o bloquea) a otras. No es un orden de implementación.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 51 | **B5** | **Un solo BankManager: eliminar el fork `WebUI/abdbank`** | Ambos | Cada edición manual en la copia agranda la deriva; el guard del banco ya vive solo ahí. Es la fuente única que AGENTS.md exige y la deuda que más crece. | Nuevo |
| 52 | **N17** | **Un solo productor de `.syx` y test de perímetro** | Ambos | El bypass de esta sesión no fue un bug de una función, sino de cuatro productores con guardas distintas. P3 cierra el C++ actual, no la clase de regresión. | Nuevo |
| 53 | **Q6** | **Puerta de RT-safety del audio thread** | Ambos | Un `new`, un lock o un log en `processBlock` produce clics que ninguna suite de paridad detecta; hoy no hay ni presupuesto ni prueba. | Nuevo |
| 54 | **T1** | **E2E del plugin empaquetado (WebView2) en host real** | Ambos | Las regresiones de cableado (formateador del knob, guard, eco del LCD) solo se ven en el plugin real; las suites actuales las taparían. | Nuevo |
| 55 | **N18** | **Preflight de artefactos generados y error accionable** | Ambos | Un checkout sin contratos generados falla con un `TypeError` opaco; un `pretest` y un error con el comando exacto convierten rojo en acción. | Nuevo |
| 56 | **X8** | **MPE y microtuning en Supersix** | Supersix | La libertad con más valor de producto y la que no puede existir en los perfiles fieles; aislada por N1, no toca la paridad. | Nuevo |
| 57 | **X9** | **Oversampling opcional en Supersix** | Supersix | Reduce el alias de los VA sin cambiar MS2000/microKORG (forzado OFF) y con latencia declarada. | Nuevo |
| 58 | **N19** | **Contrato y hardening del bridge WebView2** | Ambos | El bridge ejecuta acciones privilegiadas desde JS sin esquema, tamaño ni origen; es la mayor superficie de confianza del plugin. | Nuevo |
| 59 | **U1** | **Undo/redo de edición en la WebUI** | Ambos | Editar es destructivo hasta el WRITE y solo existe COMPARE A/B; un arrastre accidental no se deshace. | Nuevo |
| 60 | **U2** | **Puerta de accesibilidad y teclado** | Ambos | La UI imita un panel físico; sin gate, foco, etiquetas y contraste se rompen sin aviso. | Nuevo |

### 19.3 Fichas

#### B5 — Un solo BankManager: eliminar el fork `WebUI/abdbank` `[Ambos]`

**Problema.** `WebUI/abdbank/` es un artefacto sincronizado desde
`ABDBankManager`/`ABDShared` (AGENTS.md prohíbe editarlo a mano como fork). En
esta pasada el guard de `0x23` y la propagación de `blockedReason` se añadieron
solo a la copia (`src/core/syxExport.js`, `src/core/exportEngine.js`); el origen
no los tiene. El ROADMAP ya registra que `ABDBankManager` conserva offsets
antiguos (`0x71`, `0x0C`/`0x25`) hasta regenerar sus contratos, y
`package.json` ya declara `@abdsynths/bank-manager-ui` como dependencia de
workspace: la infraestructura para consumir el paquete existe, pero el iframe
sigue cargando la copia.

**Propuesta.**

- Inventariar qué existe solo en la copia (bridge, contratos, `app.js` del banco)
  y **fusionarlo primero en el origen**; el guard del banco y su test son el
  primer candidato.
- Cambiar el iframe para consumir el paquete compartido (fuente o build
  versionado) y **borrar `WebUI/abdbank/src`** del repo; dejar solo el manifiesto
  del artefacto y su versión/hash.
- Gate: `check:bankmanager` compara el hash del paquete con el que declara el
  manifiesto y falla si alguien vuelve a editar una copia local.
- Regla de cambio: una feature del banco se implementa en el origen, se publica
  y el host la recibe sin tocar archivos del iframe.

**Criterio de aceptación.** No queda código del banco duplicado en este repo; un
cambio en el paquete compartido aparece en el plugin sin copiar archivos; una
edición local no declarada rompe CI; el guard de `0x23` y su test viven en el
origen y los consumen los dos repos.

**Por qué.** La copia ya costó dos incidentes (offsets divergentes y guard
manual); cada sincronización futura es una ocasión de perder un arreglo. Eliminar
el fork es más barato que sincronizarlo bien para siempre.

**No duplica.** B1–B4 (KBD por programa, hardware, tests y doc del banco) y N5
(perfil por slot) siguen siendo válidos; B5 cambia dónde viven, no qué hacen.

#### N17 — Un solo productor de `.syx` y test de perímetro `[Ambos]`

**Problema.** Hoy producen `.syx` cuatro caminos: inspector (`app.js::onExport`),
guardado (`saveCurrentPatch` → `BridgeCore`), host nativo
(`exportSysexProgram`/`exportSysexBank` en `BridgeActions`) y banco
(`buildSyxFile` en el iframe). Cada uno tiene su guarda, y `getSysExHexDump`
produce bytes sin descargar. La revisión de esta sesión encontró dos caminos sin
guarda (nativo y banco); P3 cerró el nativo actual, pero nada impide que un botón
nuevo, un menú del host o un diagnóstico vuelva a estampar tramas Korg por su
cuenta.

**Propuesta.**

- Un `ExportRequest { kind: program|bank|hex, source: live|slot, profile,
  resolution }` y un `ExportPlan { bytes, outcome, reasons[] }` con el vocabulario
  de N3/P4.
- Un solo productor por lenguaje: `WebUI/src/contracts/sysexExport.js` (usado por
  inspector, guardado y banco) y `SysExExporter` en C++ (usado por
  `BridgeActions`); `BridgeCore` deja de decidir y pide el plan.
- Test de perímetro: el test falla si aparece `buildKorgProgramDumpFrame`,
  `buildKorgBankDumpFrame`, `createProgramDumpForProfile` o
  `buildHardwareBankDumpResponse` fuera de esos módulos (lista blanca explícita).
- `getSysExHexDump` devuelve el mismo `outcome` que la exportación, no solo hex.

**Criterio de aceptación.** Añadir un productor fuera del módulo rompe CI; la
misma petición da el mismo `outcome` y los mismos bytes en JS y C++ (reutiliza
los vectores de I7/N8); un valor bloqueado no genera descarga ni hex «válido» sin
aviso.

**Por qué.** P3 arregló el agujero de hoy; N17 elimina la clase de agujero. Además
retira la lógica de guarda duplicada en tres sitios, que es donde se desincroniza.

**No duplica.** N2 es el pipeline de **importación**; P3 es la decisión C++ que
N17 reutiliza; N17 aporta el producto único y el gate arquitectónico.

#### Q6 — Puerta de RT-safety del audio thread `[Ambos]`

**Problema.** No hay presupuesto declarado ni prueba que afirme que el camino de
`processBlock` no asigna memoria, no toma locks y no escribe logs. Q2 cubre
NaN/denormales y Q4 CPU/determinismo, pero ninguno detecta una allocación oculta
en un callback, que es la causa clásica de clics y de `dropouts` que el usuario
atribuye al motor.

**Propuesta.**

- Hook de allocación solo en tests (sobrescribir `operator new` o el allocator de
  JUCE en la unidad de test) alrededor de `processBlock` y de los callbacks que
  tocan el motor; contador de allocaciones por bloque.
- Detector de locks (mutex instrumentado) y de `juce::Logger` en el mismo tramo;
  `juce::ScopedNoDenormals` verificado en el render.
- Auditoría de hilos: qué callback corre en audio thread (parámetros, MIDI, timers,
  `AsyncUpdater`) y cuáles pueden moverse al message thread; documentar el
  presupuesto por bloque.
- Gate en CI: warmup permitido, estado estacionario con 0 allocaciones y 0 locks;
  si falla, el informe nombra archivo y función.

**Criterio de aceptación.** Introducir un `std::vector::push_back`, un `new`, un
`std::function` que captura o un `juce::ScopedLock` en el camino caliente rompe el
test con nombre y línea; un preset de 32 voces + FX + vocoder pasa el presupuesto
de Q4 sin allocaciones en régimen.

**Por qué.** La paridad no sirve si el plugin cruje; y una allocación es invisible
tanto para los goldens como para el benchmark actual.

**No duplica.** Q4 pone techo de CPU; Q6 prohíbe el comportamiento no determinista
que produce clics.

#### T1 — E2E del plugin empaquetado (WebView2) en host real `[Ambos]`

**Problema.** Las regresiones de cableado se detectan hoy con mocks y con
aserciones sobre el texto de `app.js`: el test del formateador del gate tuvo que
leer el fuente para probar que el knob y el eco del LCD lo usaban. Eso no cubre
`ResourceProvider`, `window.__synthBridge`, la carga del iframe del banco, el
`alert` de exportación bloqueada ni el diálogo de descarga reales.

**Propuesta.**

- Arnés: compilar el plugin, instanciarlo en un host mínimo (o
  `juce::AudioPluginHost`) y abrir el editor WebView2 con puerto de depuración
  remota.
- Playwright por CDP sobre el WebView2 real; guion de humo: INIT, mover el gate y
  ver `Value: 50%` en el LCD, poner `arpResolution` 1/1 y comprobar que la
  exportación se bloquea y no descarga, abrir el banco y exportar un `.syx`.
- Artefactos: captura y log del bridge por caso; ejecución en CI de Windows con
  timeout acotado.

**Criterio de aceptación.** Quitar `displayFormatter: formatArpGateDisplay` del
knob, el guard del inspector o la guarda nativa hace fallar el E2E; el guion no
necesita pasos manuales y distingue «plugin no arrancó» de «aserción funcional».

**Por qué.** Es la única capa donde el usuario ve el producto; las suites
unitarias siguen verdes exactamente en las regresiones que más duelen.

**No duplica.** W8 agrega suites; T1 añade la capa empaquetada que ninguna suite
ejecuta.

#### N18 — Preflight de artefactos generados y error accionable `[Ambos]`

**Problema.** En este checkout falta
`WebUI/src/contracts/gen/modelContracts.gen.js`: dos tests fallan en aislamiento
con `TypeError: Cannot read properties of undefined (reading 'modelId')` en
`hostModel.js:26`. El mensaje no identifica el artefacto ni el comando, así que
parece un fallo de lógica. N18 propone un `check:generated`, pero un checkout
limpio sigue rojo antes de poder ejecutarlo.

**Propuesta.**

- `pretest`/`prebuild`: generar contratos, registry y ROM de fábrica (o verificar
  y salir con el comando exacto).
- Contrato de error: si un artefacto falta o está desfasado, lanzar
  `MissingGeneratedArtifact(path, npm run generate:...)` en vez de dejar que un
  `undefined` reviente lejos.
- CI desde clon limpio: `npm ci && npm test` sin pasos ocultos.

**Criterio de aceptación.** Un clon limpio ejecuta `npm test` sin `TypeError`
opaco; borrar un `.gen` produce una línea con la ruta y el comando; `--check` y
`pretest` dan el mismo veredicto.

**Por qué.** Un rojo por entorno enseña al equipo a ignorar el rojo, que es el
peor estado posible para una suite de paridad.

**No duplica.** F3/N18 cubren el gate de artefactos; N18 añade el preflight y el mensaje que
hacen que el gate sea utilizable.

#### X8 — MPE y microtuning en Supersix `[Supersix]`

**Problema.** Supersix es el modo libre, pero hoy comparte límites con los
fieles: no hay expresión por nota ni afinaciones alternativas. Son las dos
funciones que un VA moderno espera y que el hardware original no puede tener, así
que no compiten con la paridad si se aislan bien.

**Propuesta.**

- MPE: canal por nota, bend por nota con rango configurable, aftertouch y
  timbre/CC74 en la matriz de modulación; activación explícita en Supersix.
- Microtuning: importar Scala (`.scl`/`.kbm`) a una tabla por instancia, mostrada
  en Supersix; sin tocar la afinación de MS2000/microKORG.
- Todo el camino nuevo detrás de `isSupersix()` y cubierto por N1: un render de
  MS2000/microKORG debe ser bit a bit idéntico con la función activa o inactiva.
- Persistencia con Q5 (versión de estado) y exportación: el estado extendido no
  cabe en 254 B; hasta S3, no se exporta (se declara `unsupported`).

**Criterio de aceptación.** El mismo preset fiel produce el mismo hash con MPE y
microtuning activos; una nota MPE solo afecta a su voz; la tabla sobrevive a
guardar/cargar el proyecto; el `.syx` de un perfil fiel no cambia.

**Por qué.** Es valor de producto que no se puede conseguir en los modos fieles y
que, aislado, no arriesga la razón de ser del proyecto.

**No duplica.** N1 define el perímetro; X8 lo usa. S3 sigue siendo el formato
extendido de exportación.

#### X9 — Oversampling opcional en Supersix `[Supersix]`

**Problema.** Los osciladores VA y los shapers generan alias en las formas con
esquinas; no hay opción de sobremuestreo ni presupuesto de latencia declarado.
Los perfiles fieles no deben cambiar, porque el hardware es DSP a tasa fija.

**Propuesta.**

- 2x/4x alrededor de la etapa de oscilador + shaper/distorsión, con filtro de
  media banda y compensación de fase en el camino seco.
- Solo Supersix; en MS2000/microKORG forzado OFF y test de diferencia nula.
- Latencia declarada al host y coste medido con Q4; por defecto OFF.

**Criterio de aceptación.** Con 2x/4x baja el alias medido en un barrido de tonos
sin alterar la respuesta en banda; los perfiles fieles dan hash idéntico; la
latencia reportada coincide con la real.

**Por qué.** Es una mejora de calidad audible y barata de aislar; hacerlo solo en
Supersix evita romper la fidelidad y el determinismo de los goldens.

**No duplica.** Q1/Q4 miden tasas y CPU; X9 añade una opción de calidad con
latencia, no un cambio de motor fiel.

#### N19 — Contrato y hardening del bridge WebView2 `[Ambos]`

**Problema.** `BridgeActions::handleJsEvent` ejecuta acciones muy distintas
(actualizador, exportación de ficheros, MIDI, estado) desde mensajes de la página
sin un esquema versionado, límites de tamaño ni comprobación de origen
documentados. Un bug de la UI o contenido inyectado puede invocar acciones
privilegiadas; además, un mensaje enorme puede costar memoria o tiempo.

**Propuesta.**

- Esquema versionado por acción (`action`, `payload`, límites por campo), rechazo
  de desconocidos y de tamaños fuera de rango con código estable (P4/S1).
- Origen/canal: validar el frame que envía (synth vs iframe del banco) y separar
  acciones privilegiadas tras una capacidad explícita.
- Auditoría: log de acciones con tamaño y resultado; corpus de mensajes
  malformados, gigantes y de origen ajeno como test.

**Criterio de aceptación.** Ningún mensaje inválido llega a una acción
privilegiada; cada acción declara y respeta su límite; el corpus de abuso no
cambia el estado ni bloquea el audio thread.

**Por qué.** El WebView es la mayor superficie del plugin y el bridge es su
frontera de confianza; hoy la confianza es implícita.

**No duplica.** N12/N14 endurecen el parser SysEx; N19 endurece el canal JS→host.

#### U1 — Undo/redo de edición en la WebUI `[Ambos]`

**Problema.** La edición es destructiva hasta el WRITE: solo existe COMPARE A/B
contra el preset guardado. Un arrastre accidental en un knob o un cambio de
página no se puede deshacer, y el usuario no tiene historial de qué cambió.

**Propuesta.**

- Pila acotada de deltas de parámetros en `paramStore`, coalescida por gesto
  (`beginGesture`/`endGesture`) para que un arrastre sea un paso.
- Ctrl+Z / Ctrl+Shift+Z y botones en el LCD; aviso `UNDO <PARAM>`; sin escribir
  en el APVTS hasta que el valor se restaure.
- Alcance: edición del programa actual; cargar preset o escribir plaza limpia el
  historial. Tope de memoria declarado.

**Criterio de aceptación.** N ediciones se deshacen en orden inverso y se rehacen;
un arrastre cuenta como un paso; cargar un preset limpia la pila; el uso de
memoria está acotado y probado.

**Por qué.** Es la protección más barata contra la pérdida de trabajo en una UI
de knobs, y no toca el motor ni el formato.

#### U2 — Puerta de accesibilidad y teclado `[Ambos]`

**Problema.** La UI imita un panel físico con controles propios (knobs, sliders,
segmented, drawers). El foco, las etiquetas ARIA y el contraste se han ido
cubriendo a mano; no hay una prueba que impida que un drawer nuevo se abra sin
foco, que un knob no responda a las flechas o que un modal deje escapar el foco.

**Propuesta.**

- `axe-core` sobre las superficies principales (panel, drawers, LCD, banco) vía
  Playwright/T1, con umbral 0 violaciones.
- Guion solo-teclado: abrir/cerrar drawer, mover knobs con flechas, recorrer el
  LCD, confirmar WRITE, cerrar modales con Escape y comprobar que el foco vuelve
  al control de origen (reutiliza `overlayFocus`).
- Revisar contraste de los tokens de tema y etiquetas accesibles de los iconos.

**Criterio de aceptación.** Cero violaciones de axe en las superficies cubiertas;
el guion de teclado pasa completo; un modal no permite foco fuera mientras está
abierto.

**Por qué.** Es barato ahora y caro después; además mejora el uso real de un
panel que se maneja con teclado y ratón.

### 19.4 Orden y regla

**Orden sugerido.** B5 (antes de añadir nada más al banco, para no duplicar
trabajo) → N17 y N18 en el mismo sprint (ambos son baratos y desbloquean CI
fiable) → Q6 → T1 (usa N17/N18 como invariantes) → N19 → X8 → X9 → U1 → U2. X8 y
X9 no empiezan sin el test de aislamiento de N1.

**Regla.** Nada de esta sección autoriza a cambiar el DSP de MS2000/microKORG.
X8 y X9 viven detrás de `isSupersix()` y su criterio incluye un hash idéntico en
los perfiles fieles; si eso falla, la idea se rechaza, no se ajusta el golden.

---

## 20. Ampliación 2026-11-16 — Selector de resolución y paridad con el hardware

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> Extiende §16 (R2/R4) y §17 (P1–P4), que deciden el valor y la exportación;
> aquí se trata **la superficie donde el usuario elige**: qué opciones ve, qué
> etiqueta lee y qué ocurre cuando el valor guardado no es el que suena.

### 20.1 Lo verificado esta pasada

- **El selector ofrece 16 opciones en MS2000 y Advanced, y 6 en microKORG.**
  `renderArpDrawer` pasa `arpResolutionOptions(synthMode)` a `ABDSegmented` y un
  `valueResolver` que aplica `clampArpResolution`; el valor guardado no se
  reescribe (A2). Los tests cubren las opciones y el clamp puros, no el cableado
  del drawer.
- **El eco del LCD no usa el perfil.** `LcdProgrammer.showParameterFeedback`
  formatea cualquier `choice` con `PARAM_LOOKUP.arpResolution.choices[Math.round(value)]`.
  Con `arpResolution = 11` guardado y perfil microKORG, el selector muestra 1/4
  (resuelve a 7) y el eco escribe `Value: 1/1`. Es la misma clase de incoherencia
  que el test de cableado del gate acaba de cubrir, pero sin test ni formateador
  compartido.
- **MS2000 y Advanced pueden elegir valores que la exportación bloquea.**
  `getArpResolutionExportIssue` rechaza 0..1 y 8..15, pero el selector no marca
  esas opciones; el usuario solo se entera al exportar (P2/P3). En Advanced
  (Supersix) pasa lo mismo, aunque el modo se presente como libre.
- **El randomizador ya es seguro por construcción.** La rejilla compartida elige
  `3,3,5,6,7`, todos dentro de 2..7; no hace falta una ficha para él.
- **La etiqueta de microKORG y la del registro coinciden en los seis valores**
  (1/24..1/4). Lo que no está decidido es si MS2000 tiene 6 o 16 (P1): el
  selector enseña 16 y el formato solo guarda 2..7.
- **No hay ninguna prueba de que el drawer pase opciones/resolver ni de que el
  eco use el valor efectivo.** `arpResolutionOptions.test.js` y
  `arpResolutionClamp.test.js` prueban el helper aislado; el cableado queda
  verde aunque se borre.

### 20.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **P1** | **Decidir seis vs dieciséis y alinear el selector** | Paridad | Es la raíz: si MS2000 tiene seis, el selector está ofreciendo diez divisiones que el hardware no tiene. | Reabre A1 |
| 2 | **R4** | **`0x41` con clamp de perfil antes de que el selector lo muestre** | Paridad | Un mensaje MIDI válido deja guardado 10, sonando 7 y el selector en 7: tres valores del mismo parámetro. | Nuevo (§16) |
| 3 | **S5** | **Formateador por perfil compartido por selector y eco LCD** | Ambos | Hoy el eco puede nombrar una división que el perfil no toca; el selector y el LCD deben decir lo mismo. | Nuevo |
| 4 | **S6** | **Estado por opción: hardware, exportable o Supersix** | Ambos | El aviso de «no exportable» llega al final del flujo; en el momento de elegir es donde sirve. | Nuevo |
| 5 | **S7** | **Divergencia guardado/efectivo visible y accionable** | Ambos | El patch puede guardar 1/1 y sonar 1/4 sin que nada lo diga; es lo que hace que el bloqueo de exportación parezca aleatorio. | Nuevo |
| 6 | **X10** | **Supersix: paleta extendida y rate libre** | Supersix | El modo libre no debería heredar el techo de 16 divisiones ni la prohibición de exportarlas. | Nuevo |
| 7 | **R2** | **Fixtures con `expectedParams` también para el selector** | Ambos | La expectativa «microKORG = seis etiquetas» debe vivir en el manifiesto, no en un test suelto. | Nuevo (§16) |
| 8 | **N4** | **Manifiesto de capacidades como fuente del selector** | Ambos | Opciones, clamp, guard y exportación repiten la misma tabla en cuatro sitios. | Nuevo (§3) |
| 9 | **S8** | **Audición del selector** | Ambos | La resolución se elige de oído; un preview evita exportar para probar. | Nuevo |

### 20.3 Fichas

#### S5 — Un formateador de resolución por perfil para selector y eco LCD `[Ambos]`

**Problema.** Hay dos caminos para nombrar la misma división. El selector usa
`arpResolutionOptions(synthMode)` + `clampArpResolution`; el eco del LCD usa
`PARAM_LOOKUP.arpResolution.choices[Math.round(value)]`, sin perfil. Con el valor
11 guardado y perfil microKORG, el selector pinta 1/4 y el LCD dice `Value: 1/1`.
No existe test del cableado del drawer ni del eco, así que el fallo puede
convivir con toda la suite en verde.

**Propuesta.**

- `formatArpResolutionDisplay(value, synthMode)` en `contracts/arpResolution.js`:
  devuelve la etiqueta efectiva, el `status` (N3) y, si difiere, la etiqueta
  guardada.
- `showParameterFeedback` recibe el display de resolución como ya recibe el del
  gate (`formatArpGateDisplay`), en vez de caer en `spec.choices`.
- El selector construye sus opciones y su etiqueta desde la misma función; nada
  de dos tablas.
- Test de cableado: montar el drawer real con `ABDSegmented` (jsdom, doble del
  `Segmented` compartido) y el `LcdProgrammer` real; 16 valores × 3 perfiles deben
  dar la misma etiqueta en ambos; borrar el `valueResolver` o el display debe
  romper el test.

**Criterio de aceptación.** Para cualquier valor 0..15 y cualquier perfil, el
selector y el eco muestran la misma etiqueta; con 11 en microKORG ambos dicen
1/4; un cambio de opciones o de resolver sin tocar el eco falla.

**Por qué.** Un panel que dice dos cosas distintas del mismo parámetro no es un
problema estético: es la señal que hace desconfiar de todo el editor.

**No duplica.** N3 define la proyección con estado y motivo; S5 la lleva a las dos
superficies. N7 es la unidad del gate; aquí es la etiqueta de la división.

#### S6 — Estado por opción: hardware, exportable o Supersix `[Ambos]`

**Problema.** El selector de MS2000/Advanced ofrece las 16 divisiones y solo al
exportar se descubre que 0..1 y 8..15 no caben en `0x23`. En Advanced, que es el
modo libre, la misma política bloquea 8..15. No hay pista visual ni motivo en la
opción; el usuario elige, guarda y falla después.

**Propuesta.**

- `arpResolutionCapabilities(synthMode)` por valor: `{ selectable, exportable,
  wireByte, state: exact|export_only|supersix_only, reason }` generado desde el
  manifiesto de capacidades (N4/I5), no escrito a mano en la UI.
- El selector pinta la opción con su estado (badge o deshabilitada) y un tooltip
  con el byte `0x23` y los pasos por segundo; el guard de exportación consume la
  misma tabla (P3/P4).
- En Supersix, las divisiones extendidas se marcan `supersix_only` y su
  exportación Korg queda `unsupported` hasta S3; el modo no finge que puede
  escribirlas.

**Criterio de aceptación.** Para los 16 valores × 3 perfiles, el estado que
muestra el selector coincide con el veredicto del guard; ninguna opción
seleccionable produce un bloqueo sorpresa; una tabla distinta entre UI y C++
rompe un test compartido.

**Por qué.** La política de exportación es correcta pero llega tarde: el momento
barato para decir «esto no se puede guardar» es antes de elegir.

**No duplica.** P2/P3 deciden en el borde de exportación; N6 hace el dry-run del
archivo; S6 mueve la capacidad al selector y la comparte con el guard.

#### S7 — Divergencia guardado/efectivo visible y accionable `[Ambos]`

**Problema.** A2 decidió no reescribir el valor guardado al cambiar de perfil: un
patch MS2000 con 1/1 abierto en microKORG suena 1/4 y el selector lo muestra,
pero el APVTS sigue en 11. Nada indica esa diferencia; al guardar la plaza el
C++ escribe 1/4 y al exportar se bloquea. El usuario ve tres resultados para una
sola decisión sin saber por qué.

**Propuesta.**

- En el drawer, junto al selector: `ST 1/1 → 1/4` cuando guardado y efectivo
  difieren, con el estado de N3 y el motivo del perfil.
- Acción explícita «USE 1/4» que escribe el efectivo en el APVTS (gesto normal,
  undo con U1) y, opcionalmente, una preferencia «normalizar al cambiar de
  perfil» con consentimiento (I12), nunca silenciosa.
- El mismo aviso en el eco del LCD y en el informe de guardado/exportación.

**Criterio de aceptación.** Cambiar de MS2000 a microKORG con 11 muestra ambos
valores; la acción deja APVTS, selector, motor y exportación en el mismo valor;
sin acción, nada se reescribe y el bloqueo de exportación nombra el valor
guardado.

**Por qué.** La diferencia invisible es la causa de que el guard parezca
arbitrario; hacerla visible convierte una política en una decisión del usuario.

**No duplica.** A2 fija la política; N3 produce el estado; S7 lo enseña y ofrece
la acción.

#### X10 — Supersix: paleta extendida de divisiones y rate libre `[Supersix]`

**Problema.** Supersix se presenta como libertad total, pero el selector sigue
ofreciendo exactamente las 16 divisiones Korg y la exportación bloquea 8..15.
No hay tresillos ni puntillos fuera de la tabla, ni una tasa libre en ms/Hz, y el
motor no tiene por qué limitarse a esa rejilla.

**Propuesta.**

- Ampliar la paleta solo en Supersix: puntillos (1/4., 1/8.), tresillos no
  presentes, compases irregulares (5/4, 7/8) y una tasa libre en ms o Hz por
  pasos.
- Motor: el reloj del arp acepta un periodo racional/decimal además de la tabla;
  los perfiles fieles siguen entrando por la tabla de 6/16 sin tocar el DSP.
- Exportación: el estado extendido no cabe en `0x58`; hasta S3 se declara
  `unsupported` y no se recorta. Guardado de proyecto con Q5.
- Test de aislamiento (N1): un preset MS2000/microKORG da hash idéntico con la
  paleta extendida activa o inactiva.

**Criterio de aceptación.** El selector de Supersix ofrece las divisiones nuevas
y la tasa libre; el arp las reproduce con el periodo medido; los perfiles fieles
no cambian ni un byte; exportar a Korg un valor extendido devuelve `unsupported`
con motivo.

**Por qué.** Es la libertad que el modo promete y la que el formato Korg no puede
dar; aislada, no compite con la paridad.

**No duplica.** S3 define el formato extendido; X10 define qué puede elegir el
selector y cómo lo reproduce el motor.

#### S8 — Audición del selector (preview del arp) `[Ambos]`

**Problema.** La resolución es una decisión musical, pero se elige leyendo
etiquetas: 1/24, 1/16, 1/12… no dicen cómo suena el patrón a ese paso. Probar
requiere salir del drawer, tocar y volver.

**Propuesta.**

- Botón «AUDITION» en el drawer: mantiene el arp actual (nota sostenida o figura
  del Mod Seq) durante 2–4 compases a la resolución seleccionada, respetando
  gate, swing y tempo; al soltar, para y restaura el estado.
- Sin escribir en el APVTS ni en la plaza; usa el mismo reloj que el motor (N9).
- En el banco, la audición usa el perfil del slot (N5), no el modo vivo.

**Criterio de aceptación.** El preview suena al periodo de la división elegida
(medido en el test de reloj), no altera el patch ni el historial, y se detiene al
soltar o al cerrar el drawer.

**Por qué.** Reduce el ciclo de prueba a un gesto y hace que el selector se elija
por oído, que es como se elige en el hardware.

### 20.4 Orden y regla

**Orden sugerido.** P1 decide la tabla; después R4 (para que el valor guardado no
diverja al recibir MIDI) y S5 (para que las dos superficies digan lo mismo). S6 y
S7 son el mismo sprint: capacidad visible y divergencia visible comparten el
estado de N3. X10 depende de N1 y S3. S8 puede esperar a que el reloj sea único
(N9) para no duplicar temporización.

**Regla.** Nada de esta sección cambia lo que suena en MS2000/microKORG: P1 y R4
son paridad; S5–S7 son presentación y estado; X10 y S8 viven detrás de
`isSupersix()` o no tocan el motor fiel. Si un cambio de selector altera un render
fiel, se rechaza.

---

## 21. Ampliación 2026-11-16 — Motor del arpegiador y hoja de ruta de su paridad

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> §16/§17 deciden el valor de `arpResolution` y su exportación; §20 la superficie
> donde se elige. Aquí se trata **el motor**: orden, fase, apagado de notas,
> temporización y qué control existe en cada perfil.

### 21.1 Lo verificado esta pasada

- **Un paso como máximo por bloque.** `Arpeggiator::processStep(numSamples)`
  acumula muestras y dispara como mucho un paso por llamada; el gate se comprueba
  una vez por bloque. `ArpNoteEvent` no lleva offset y `SynthEngine` aplica los
  eventos al principio del bloque. Con buffer 2048 a 48 kHz, 1/48 a 300 BPM
  (800 muestras/paso) necesita 2,56 pasos por bloque y solo suena uno.
- **`keySync_` es inerte.** El motor llama a `setKeySync(getParam(arpKeySync))`,
  pero el miembro no se lee en `noteOn`, `noteOff` ni `processStep`. `noteOn`
  reinicia la fase siempre que el acorde pasa de vacío a una nota, con Key Sync
  On u Off.
- **`Alt2` puede leer fuera del vector.** Con una nota y rango 1,
  `generatedPattern_.size() == 1`; la rama Alt2 hace
  `patternIndex_ = generatedPattern_.size() - 2` sobre `size_t`, es decir
  `SIZE_MAX`, y el siguiente paso indexa `generatedPattern_[SIZE_MAX]`.
  `setOctaveRange` reconstruye sin recortar `patternIndex_`, y `setType` no
  reconstruye: pasar de Up a Down no invierte el patrón hasta que cambia el acorde.
- **Hay `noteOn` sin `noteOff`.** El gate se mide con `samplesPerStep_` sin swing;
  con swing el paso corto dura la mitad y el siguiente disparo ocurre con la nota
  anterior activa, que se sobrescribe sin apagarse. La rama de máscara pone
  `currentNoteActive_ = false` sin emitir evento. `Trigger` enciende todo el
  acorde pero solo rastrea `generatedPattern_[0]`; el resto no recibe off.
- **El transporte solo reinicia el Mod Seq.** En `isPlaying && !wasHostPlaying_`
  se resetean las filas del secuenciador; el arp conserva su fase. `hostPpqPosition_`
  se guarda y el arp no lo usa.
- **Swing se aplica en los tres perfiles.** `SynthEngine` llama a `setSwing`
  siempre y la UI muestra SWING siempre; el registro lo declara con
  `sysexOffset: null`, el layout nativo escribe el byte 0x24 solo en microKORG y
  `factoryPresets` también. No consta mapeo MS2000.
- **Cobertura actual del arp:** `testArpeggiatorMicroKorgResolution`,
  `testEngineArpResolutionClamp` y `testArpeggiatorSwing` (estadístico, con
  round-trip de `ARP_SWING`). No hay test de orden de tipos, latch, máscara,
  Trigger, Key Sync, propiedad on/off ni tamaño de bloque.

### 21.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **V1** | **Índice de patrón seguro** | Paridad | Lectura fuera del vector alcanzable con una nota, Alt2 y rango 1; es un fallo de seguridad, no de gusto. | Nuevo |
| 2 | **V2** | **Key Sync real** | Paridad | Un control visible que no cambia nada enseña al usuario a desconfiar del resto del panel. | Nuevo |
| 3 | **V3** | **Apagado de nota garantizado** | Paridad | Notas colgadas con gate alto y swing, y acordes de Trigger que no se apagan. | Nuevo |
| 4 | **V4** | **Sample-accurate y catch-up** | Paridad | El tempo del arp cambia con el buffer del DAW; con 2048 el patrón se arrastra. | Nuevo |
| 5 | **V5** | **Fase y transporte del host** | Ambos | El arp no se alinea al empezar a tocar; el PPQ está disponible y no se usa. | Nuevo |
| 6 | **V6** | **Swing por perfil** | Paridad | Los tres perfiles (MS2000, microKORG, Advanced) tienen swing de arpegiador. El MS2000 lo documenta el byte `0x24` en su MIDI Implementation (`0..127 = 0..+100 %, 128..255 = -100..-1 %`); microKORG y Advanced comparten la misma funcionalidad. El control SWING en la UI afecta a los tres perfiles mediante `setSwing` en SynthEngine y WasmBridge. | Actualizado |

> **Estado:** documento de ideas. Nada de lo listado aquí se ha empezado.
> **Última revisión:** 2026-11-16 (sección 23: integración de `arpResolution`
> con automatización, controles, banco y Supersix).
> **Ejecución:** `ROADMAP.md` sigue siendo la fuente de verdad de las tareas
> comprometidas. Este archivo evita duplicarlas, explica el porqué y prioriza lo
> que todavía no tiene sitio en el roadmap.

---

## 1. Regla de producto: Supersix no es paridad

- **MS2000 (`synthMode = 0`) y microKORG (`synthMode = 1`)** son modos de
  **paridad**. A nivel de DSP no se cambia su comportamiento sin evidencia
  (MIDI Implementation, manual, emulador o hardware) y sin un test que demuestre
  que el cambio no altera el resultado de los otros modos fieles.
- **Supersix** es el modo libre. Puede añadir voces, ondas, modulación, pasos,
  resoluciones o cualquier extensión creativa. Lo que no puede es filtrar
  comportamiento nuevo hacia MS2000/microKORG.
- En el árbol actual **no existe la cadena `Supersix`**: el perfil libre se llama
  **Advanced** (`synthMode = 2`). En este documento se usa «Supersix» como nombre
  de producto y «Advanced» como nombre actual del código. Renombrarlo es una
  decisión aparte; hasta entonces, cualquier implementación debe hablar de
  `synthMode = 2` y no inventar un cuarto perfil.
- Toda idea de este documento declara su ámbito:
  `[Paridad]`, `[Supersix]` o `[Ambos]`.

Consecuencia práctica: una idea que solo tenga sentido en Supersix **no debe**
resolver un problema de MS2000/microKORG cambiando el DSP fiel. Si el problema
es de paridad, se corrige con evidencia y se prueba contra el original.

---

## 2. Lo que esta revisión ha verificado

No se ha implementado nada. Estas son las comprobaciones que cambian el orden de
las propuestas:

1. **`ROADMAP.md` y la especificación del MS2000 se contradicen.**
   - `DOCS/MS2000_SysEx_Spec.md` (byte `0x23`) documenta
     `0..5 = 1/24, 1/16, 1/12, 1/8, 1/6, 1/4`.
   - `DOCS/ReMS2000-main/ReMS2000.panel` usa un combo de seis valores para
     `cbArpResolution` y randomiza `0..5`.
   - `ROADMAP.md` (revisión A1) afirma que **MS2000 conserva 16**. Esa lectura no
     está sostenida por la evidencia que el propio roadmap cita.
2. **La premisa literal de la propuesta 1 no coincide con el código actual.**
   `arpResolutionOptions` **no** recorta 0 y 1 en MS2000: devuelve los 16 valores;
   el filtro 2..7 se aplica solo a microKORG. El problema real es peor: la UI de
   MS2000 ofrece divisiones que el hardware no tiene y el motor las acepta.
3. **La propuesta 2 ya está resuelta en la UI y en la exportación web.**
   `effectiveArpResolution` recorta al leer (11 → 7 en microKORG) sin reescribir
   el APVTS, y `getArpResolutionExportIssue` bloquea lo no representable. Lo que
   queda es la frontera nativa/automatización (M5), no un clamp dentro del
   drawer.
4. **La propuesta 3 está resuelta en la WebUI y en el host.** `formatArpGateDisplay`
   muestra 0..100 % en MS2000, microKORG y Advanced, y el knob y el eco del LCD
   comparten ese formateador. El registro declara `displayScale` 0..100 % y el
   parámetro nativo usa `withStringFromValueFunction` sin rama por perfil.
5. **La propuesta 4 ya tiene guard.** `getArpResolutionExportIssue` rechaza
   0..1 y 8..15 antes de escribir `0x23`; el bridge emite
   `sysexExportBlocked`. No hay que volver a diseñarlo, salvo para la frontera
   nativa.
6. **La propuesta 6 ya tiene test de códec.** `arpResolutionCodec.test.js`
   cubre 2..7 ↔ 0..5 sobre los golden. Si MS2000 son seis, el test debe exigir
   que 0..1 no sean seleccionables, no solo que el byte se escriba bien.
7. **La propuesta 9 ya existe, pero fija la política equivocada.**
   `testEngineArpResolutionClamp` comprueba 0/11/15 en MS2000 y espera que se
   conserven. Si el oracle confirma seis, hay que cambiar las expectativas, no
   añadir otro test paralelo.
8. **Ya hay una base de perfiles.** `Scripts/hardware_profiles.js` y
   `ARP_RESOLUTION_HARDWARE` existen; el roadmap aplazó una tabla universal por
   prematura. La contradicción de resolución demuestra que ese aplazamiento ya
   no es gratis.

---

## 3. Ranking de valor

El orden combina impacto en fidelidad, riesgo de pérdida de datos y coste de
oportunidad. No es un orden de implementación: varias ideas se solapan y deben
entrar juntas.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **P0 CERRADO** | **MS2000: seis resoluciones, no dieciséis** | Paridad | Resuelta: el `DOCS/MS2000_SysEx_Spec.md:105` documento que `0x23` = 0..5 (seis divisiones: 1/24, 1/16, 1/12, 1/8, 1/6, 1/4). El `WebUI/src/contracts/arpResolution.js` filtra por perfil y `BridgeActions.cpp` bloquea 8..15 para MS2000/microKORG. El motor APVTS usa 0..127 pero el export guard sincroniza a 0x23. Aceptación: fidelidad recuperada; no hay duplicidad con el roadmap A1. | Hecho 2026-11-17 |
| 2 | **N1** | **Perímetro Supersix/paridad con test de aislamiento DSP** | Ambos | Convierte la regla «Supersix libre, fieles intactos» en una prueba que falla si una función nueva se filtra a MS2000/microKORG. | Nuevo |
| 3 | **N2** | **Pipeline único de importación `.syx` + `ImportPlan`** | Ambos | El cambio reciente vive en un solo handler; el BankManager y futuras entradas pueden volver a olvidar el perfil. Un plan único hace imposible esa clase de regresión. | Nuevo |
| 4 | **N3** | **Proyección de perfil observable (sin coerciones silenciosas)** | Paridad | Resolución, gate, timbre, DWGS y Mod Seq se recortan en sitios distintos sin decir qué se perdió. Una proyección única devuelve valor, estado y motivo. | Nuevo |
| 5 | **N4** | **Manifiesto de capacidades por perfil, generado** | Ambos | La regla de resolución está duplicada en JS, `SynthEngine`, `WasmBridge`, `Arpeggiator` y tests. Sin una fuente generada, la próxima regla se implementará otra vez en tres sitios. | Nuevo (promueve la idea 5) |
| 6 | **N5** | **Perfil y procedencia por slot en el banco** | Ambos | El banco es el consumidor real del selector; exportar un slot microKORG con la app en MS2000 no puede depender del modo vivo. Ya está en el punto 7 del roadmap; falta la procedencia. | Roadmap #7 |
| 7 | **N6** | **Diagnóstico y dry-run de import/export** | Ambos | Una trama inválida hoy devuelve `null` sin explicación y un banco puede recortar programas sin que el usuario vea cuáles. | Nuevo |
| 8 | **N7** | **Contrato de unidad del gate** | Paridad | El wire (NRPN/CC 00 0A) es 0..100 %; el motor nativo del APVTS es 0..127 sin transformar; el display web projeta 0..100 % en los tres perfiles mediante `displayScale: { min: 0, max: 127, unit: 'count' }`. El registro declara el unit=`count` y el host proyecta a `%` sin rama por perfil. **Hecha 2026-11-16:** el registro `ParameterRegistry.gen.*` declara `displayScale`. **Pendiente:** test C++ `testEngineArpGateProfileMirror` que confirme el layout nativo: raw 0..127 en MS2000/Advanced, porcentaje en microKORG, y que sin fuente de perfil se queda en crudo. *Hecho 2026-11-17:* fix `Xform::GatePercent` en `fromEngineValue` (`Source/MIDI/MS2000HardwareProgram.h`).
| 9 | **N8** | **Vectores de conformidad JS ↔ C++** | Paridad | Los dos lados comparten fixture, pero no vectores de detección/decodificación/reencode. Un desfase de dos posiciones en `0x23` puede pasar en un lado y no en el otro. | Nuevo |
| 10 | **N9** | **Reloj musical único (arp, Mod Seq, Delay, LFO)** | Ambos | Hay varias tablas de división con etiquetas y pasos por beat duplicados. Unificarlas evita otra discrepancia seis/16 y prepara Supersix. | Nuevo |
| 11 | **N10** | **Ingreso MIDI con guardrails y auditoría** | Paridad | NRPN/CC y la automatización del host no pasan por la UI; pueden escribir valores fuera de perfil sin que nadie lo vea. | Roadmap #5 / M5 |
| 12 | **N11** | **Defaults y corpus de paridad por perfil** | Paridad | El INIT y el gate por defecto pueden no coincidir con el hardware; hoy solo hay un golden por perfil y no se recorren los 128 presets. | Nuevo |
| 13 | **N12** | **Robustez del detector de importación** | Ambos | El detector recorre bytes arbitrarios y un banco `0x4C` se desempaqueta una vez por programa. En archivos grandes puede bloquear la UI. | Nuevo |
| 14 | **N13** | **Tabla de offsets y semántica por perfil, generada** | Ambos | La confusión `0x0C`/`0x0E`/`0x25` ya se ha repetido varias veces en roadmap, código y tests; una tabla canónica generada la hace imposible de reintroducir. | Nuevo (2026-11-16) |
| 15 | **N14** | **Estricto en el códec: 7 bits, longitud exacta, sin bytes de sobra** | Ambos | `unpackKorg7to8` ignora el payload sobrante y acepta bytes ≥ `0x80`; un archivo corrupto se convierte en datos plausibles. | Nuevo (2026-11-16) |
| 16 | **N15** | **Corpus legado de `.syx` de versiones anteriores** | Ambos | Los arreglos de `0x71`, `0x58` y offsets cambian la salida; sin corpus legado, una corrección puede romper los archivos que el usuario ya tiene. | Nuevo (2026-11-16) |
| 17 | **N16** | **Una sola política de nombres al importar** | Ambos | Hoy conviven tres: nombre crudo de 12 B, `getProgramAddress(i)` y `"program_" + i`. El usuario ve etiquetas distintas según la ruta. | Nuevo (2026-11-16) |
| 18 | **B1** | **KBD Octave por programa en la memoria nativa** | Paridad | El bloque nativo de 384 B no tiene hueco para `0x25`: presets y `.abdbank` no conservan el valor por plaza. Ver §12.2. | Nuevo (2026-11-16) |
| 19 | **B2** | **Protocolo de validación con hardware real** | Paridad | Sin checklist ni evidencia, la paridad del banco es una conclusión del código; el emulador disponible es MS2000. Ver §12.2. | Nuevo (2026-11-16) |
| 20 | **B3** | **Pruebas del Bank Manager: banco, captura y persistencia** | Ambos | Los `abdbank*` cubren export e import, no `.abdbank`, captura, recarga ni drag-and-drop. Ver §12.2. | Nuevo (2026-11-16) |
| 21 | **B4** | **Documentación normativa del banco** | Ambos | No hay spec del banco `0x4C` y el README del fixture ya contradice al código en `0x25`. Ver §12.2. | Nuevo (2026-11-16) |
| 22 | **D1** | **Registro de decisiones de paridad (ADR corto)** | Paridad | Las decisiones ya tomadas se reabren porque viven en prosa fechada. Ver §12.2. | Nuevo (2026-11-16) |
| 23 | **D2** | **Changelog de formato con impacto en archivos de usuario** | Ambos | Cada arreglo cambia el significado de un `.syx` antiguo y el usuario no tiene registro. Ver §12.2. | Nuevo (2026-11-16) |
| 24 | **K1** | **Contrato de transposición explícito y probado** | Paridad | El keybed transpone y el MIDI entrante no: hoy solo está en comentarios, sin pruebas. Ver §13.2. | Nuevo (2026-11-16) |
| 25 | **K2** | **Sin CC/NRPN de KBD Octave en el original** | Paridad | El roadmap #5 lo lista como pendiente y la implementación rev. 1.4 no define mensaje para él. Ver §13.2. | Nuevo (2026-11-16) |
| 26 | **K3** | **Un solo dueño del shift y UI que lo muestre** | Ambos | El valor es invisible y dos caminos podrían aplicarlo. Ver §13.2. | Nuevo (2026-11-16) |
| 27 | **K4** | **Vectores de borde del byte con signo** | Ambos | Falta `−1 = 0xFF` y la identidad MS2000 con APVTS distinto del raw. Ver §13.2. | Nuevo (2026-11-16) |
| 28 | **K5** | **Transposición real como libertad de Supersix** | Supersix | Libertad que los modos fieles no pueden tener. Ver §13.2. | Nuevo (2026-11-16) |
| 29 | **S1** | **Prohibido el éxito silencioso en el parser SysEx** | Paridad | `0x41` desconocido y `0x4E` responden éxito sin cambiar nada. Ver §14.2. | Nuevo (2026-11-16) |
| 30 | **S2** | **Política de canal `0x3n` y eco** | Paridad | El eco ya es correcto; falta decidir el filtrado y probarlo. Ver §14.2. | Nuevo (2026-11-16) |
| 31 | **S3** | **Identidad y formato SysEx propios de Supersix** | Supersix | `0x58`/254 B no pueden llevar el estado extendido. Ver §14.2. | Nuevo (2026-11-16) |
| 32 | **S4** | **Matriz de cobertura de funciones por perfil** | Ambos | La cobertura solo se reconstruye leyendo el `if/else`. Ver §14.2. | Nuevo (2026-11-16) |
| 33 | **C4** | **Un solo detector, tres implementaciones** | Ambos | El detector de una línea decide el perfil del motor y no coincide con el C++. Ver §10.2 X4. | Alias de X4 |
| 34 | **C5** | **Precedencia de perfil con motivo y consentimiento** | Ambos | Cuatro fuentes de perfil y un cambio global silencioso al importar. Ver ROADMAP I12. | Alias de I12 |
| 35 | **C3** | **Diferencial C++↔JS sobre presets y golden** | Ambos | Dos implementaciones que nadie compara byte a byte. Ver ROADMAP I7. | Alias de I7 |
| 36 | **C1** | **Gate de artefactos generados (ROM incluido)** | Ambos | 32.512 B duplicados sin comprobación. Ver ROADMAP N18/F3. | Alias de F3/N18 |
| 37 | **C2** | **Matriz de cobertura por capa + gate agregado** | Ambos | La cobertura C++/Web solo se sabe leyendo dos suites. Ver ROADMAP S4/W8. | Alias de S4/W8 |
| 38 | **R4** | **`0x41` con clamp de perfil para `arpResolution`** | Paridad | Guarda 10, suena 7 y bloquea la exportación. Ver §16.2. | Nuevo (2026-11-16) |
| 39 | **R3** | **`0x23` fuera de rango y fin del recorte silencioso** | Ambos | `0x23 = 9` se convierte en 1/4 sin aviso. Ver §16.2. | Nuevo (2026-11-16) |
| 40 | **R2** | **Matriz de fixtures y `expectedParams`** | Ambos | Las expectativas semánticas viven en el código, no en el manifiesto. Ver §16.2. | Nuevo (2026-11-16) |
| 41 | **R1** | **Paridad de comportamiento del WASM** | Ambos | La tercera capa no tiene prueba de clamp. Ver §22.3 W4. | Alias de W4 |
| 42 | **P1** | **Resolver 6 vs 16 en MS2000 y alinear las capas** | Paridad | El repo se contradice y el DSP del MS2000 usa divisiones no representables. Ver §17.3. | Nuevo (2026-11-16) |
| 43 | **P3** | **Guard en el borde nativo (C++)** | Ambos | El JS bloquea y el C++ recorta: dos resultados para la misma acción. Ver §17.3. Hecho 2026-11-16: `arpResolutionExportIssue` en `BridgeActions` bloquea programa y banco, con test C++. | Hecho (2026-11-16) |
| 44 | **P2** | **Política de banco: un slot no representable** | Ambos | El guard de banco usa el valor vivo, no el de cada plaza. Ver §17.3. Parcial 2026-11-16: `buildSyxFile` bloquea el fichero entero si un raw trae `0x23 > 5`, pero la política por slot y el traslado al origen compartido siguen abiertos (ver B5). | Parcial (2026-11-16) |
| 45 | **P4** | **Código de error estable para bloquear/recortar** | Ambos | UI e informe dependen de una frase en inglés. Ver §17.3. | Nuevo (2026-11-16) |
| 46 | **Q1** | **Matriz de sample rate del motor (44.1/48/96)** | Paridad | 96 kHz es la tasa menos probada y los coeficientes deben ser invariantes. Ver §18.3. | Nuevo (2026-11-16) |
| 47 | **Q2** | **Saneado numérico y test de extremos** | Paridad | Sin guardas de NaN/denormal en `Source/Core`. Ver §18.3. | Nuevo (2026-11-16) |
| 48 | **Q3** | **Mapa de confianza de fidelidad por módulo** | Paridad | «Fiel» sin distinguir medido/derivado/supuesto no es verificable. Ver §18.3. | Nuevo (2026-11-16) |
| 49 | **Q4** | **Render determinista + CPU como puerta** | Ambos | El benchmark existe pero no bloquea y no hay test de repetición. Ver §18.3. | Nuevo (2026-11-16) |
| 50 | **Q5** | **Versión del estado del plugin y migración** | Ambos | El proyecto del DAW no tiene versión ni compatibilidad probada. Ver §18.3. | Nuevo (2026-11-16) |
| 51 | **B5** | **Un solo BankManager: eliminar el fork `WebUI/abdbank`** | Ambos | El guard del banco se añadió a mano en la copia sincronizada; el origen compartido queda atrás y cada edición agranda la deriva. Ver §19.3. | Nuevo (2026-11-16) |
| 52 | **N17** | **Un solo productor de `.syx` y test de perímetro** | Ambos | El bypass de esta sesión no fue un bug de una función, sino de tener cuatro productores con guardas distintas. P3 cierra el C++ actual, no la clase de regresión. Ver §19.3. | Nuevo (2026-11-16) |
| 53 | **Q6** | **Puerta de RT-safety del audio thread** | Ambos | No hay prueba que impida una allocación, un lock o un log dentro de `processBlock`; es la causa típica de clics que ninguna suite detecta. Ver §19.3. | Nuevo (2026-11-16) |
| 54 | **T1** | **E2E del plugin empaquetado (WebView2) en host real** | Ambos | El cableado del bridge solo se prueba con mocks y regex; una regresión en el plugin real no la ve ninguna suite. Ver §19.3. | Nuevo (2026-11-16) |
| 55 | **N18** | **Preflight de artefactos generados y error accionable** | Ambos | En este checkout falta `modelContracts.gen.js` y dos tests fallan en aislamiento con un `TypeError` que no dice qué regenerar. Ver §19.3. | Nuevo (2026-11-16) |
| 56 | **X8** | **MPE y microtuning en Supersix** | Supersix | Es la libertad de producto con más valor añadido y no existe en los perfiles fieles; debe nacer aislada por N1. Ver §19.3. | Nuevo (2026-11-16) |
| 57 | **X9** | **Oversampling opcional en Supersix** | Supersix | El alias de los osciladores VA se puede reducir sin tocar la fidelidad (OFF en MS2000/microKORG) y con latencia declarada. Ver §19.3. | Nuevo (2026-11-16) |
| 58 | **N19** | **Contrato y hardening del bridge WebView2** | Ambos | `handleJsEvent` ejecuta acciones privilegiadas (updater, ficheros) sin esquema, tamaño ni origen declarados. Ver §19.3. | Nuevo (2026-11-16) |
| 59 | **U1** | **Undo/redo de edición en la WebUI** | Ambos | Editar es destructivo hasta el WRITE y solo existe COMPARE A/B; un arrastre accidental no se puede deshacer. Ver §19.3. | Nuevo (2026-11-16) |
| 60 | **U2** | **Puerta de accesibilidad y teclado** | Ambos | La UI imita un panel físico con controles propios; sin gate, el foco y las etiquetas se rompen sin que nadie lo note. Ver §19.3. | Nuevo (2026-11-16) |
| 61 | **S5** | **Un formateador de resolución por perfil para selector y eco LCD** | Ambos | El selector muestra 1/4 y el eco del LCD puede escribir 1/1 para el mismo valor guardado. Ver §20.3. | Nuevo (2026-11-16) |
| 62 | **S6** | **Estado por opción: hardware, exportable o Supersix** | Ambos | El selector ofrece valores que la exportación bloquea después; el aviso llega tarde. Ver §20.3. | Nuevo (2026-11-16) |
| 63 | **S7** | **Divergencia guardado/efectivo visible y accionable** | Ambos | A2 conserva el valor guardado; hoy no hay forma de ver que el patch dice 1/1 y suena 1/4. Ver §20.3. | Nuevo (2026-11-16) |
| 64 | **X10** | **Supersix: paleta extendida de divisiones y rate libre** | Supersix | El modo libre sigue limitado a las 16 divisiones del Korg y no puede exportarlas. Ver §20.3. | Nuevo (2026-11-16) |
| 65 | **S8** | **Audición del selector (preview del arp)** | Ambos | La resolución es una decisión musical y hoy solo se elige por etiqueta. Ver §20.3. | Nuevo (2026-11-16) |
| 66 | **V1** | **Índice de patrón seguro (Alt2 de una nota, rango y tipo en caliente)** | Paridad | `Alt2` con una nota y rango 1 calcula `size - 2` sobre `size_t`: lectura fuera del vector. Ver §21.3. | Nuevo (2026-11-16) |
| 67 | **V2** | **Key Sync real: el parámetro hoy no se lee** | Paridad | `arpKeySync` existe en UI, APVTS y layout nativo, pero `keySync_` no interviene en el disparo. Ver §21.3. | Nuevo (2026-11-16) |
| 68 | **V3** | **Apagado de nota garantizado (gate, swing, rest y Trigger)** | Paridad | Hay caminos que encienden una nota sin emitir su `noteOff`; con gate 100 % y swing quedan voces colgadas. Ver §21.3. | Nuevo (2026-11-16) |
| 69 | **V4** | **Programación sample-accurate y catch-up por bloque** | Paridad | Un paso por bloque y eventos al inicio del buffer: el tempo del arp depende del tamaño de bloque. Ver §21.3. | Nuevo (2026-11-16) |
| 70 | **V5** | **Fase y transporte del host** | Ambos | Al arrancar el transporte se reinicia el Mod Seq y no el arp; el PPQ se guarda y no se usa. Ver §21.3. | Nuevo (2026-11-16) |
| 71 | **V6** | **Auditoría de Swing por perfil** | Paridad | `arpSwing` se aplica en los tres perfiles pero solo microKORG tiene byte nativo; falta decidir si MS2000 lo tiene. Ver §21.3. | Nuevo (2026-11-16) |
| 72 | **V7** | **Latch fiel al soltar** | Paridad | Apagar Latch con teclas pulsadas borra el patrón en vez de dejar de retener. Ver §21.3. | Nuevo (2026-11-16) |
| 73 | **V8** | **Corpus de eventos y puerta de paridad del arp** | Ambos | No hay golden de orden, latch, máscara ni Trigger; V1–V3 podrían volver sin que la suite lo note. Ver §21.3. | Nuevo (2026-11-16) |
| 74 | **W1** | **Matriz de conformidad 16×3 generada y compartida** | Ambos | La regla vive en cinco implementaciones y cada suite prueba una parte distinta. Ver §22.3. | Nuevo (2026-11-16) |
| 75 | **W2** | **Matriz de transiciones de perfil 3×3** | Paridad | El motor C++ no prueba microKORG→Advanced y el WASM tiene una restauración propia sin test. Ver §22.3. | Nuevo (2026-11-16) |
| 76 | **W3** | **Guard nativo completo 16×3 y hex dump** | Paridad | El test nativo solo cubre Advanced con 11; MS2000, microKORG heredado y el volcado hex no se ejercitan. Ver §22.3. | Nuevo (2026-11-16) |
| 77 | **W4** | **Paridad SynthEngine ↔ WasmBridge** | Ambos | `arpResolutionRaw_` y el recorte del perfil están duplicados; ninguna prueba ejecuta la ruta WASM. Ver §22.3. | Nuevo (2026-11-16) |
| 78 | **W5** | **Códec e importación de 0x23 fuera de rango** | Paridad | `min(raw,5)` convierte un byte inválido en 1/4 sin avisar y la reexportación lo reescribe. Ver §22.3. | Nuevo (2026-11-16) |
| 79 | **W6** | **Recall de estado y preset con valor fuera de rejilla** | Ambos | A2 conserva el crudo, pero no hay prueba de guardar/cargar un proyecto con 11 y cambiar de perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 80 | **W7** | **Invariantes de randomizer, factory y presets por perfil** | Ambos | El randomizer comparte rejilla, pero nada afirma que lo generado sea exportable en cada perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 81 | **W8** | **Mapa de cobertura y puerta de CI** | Ambos | La cobertura está repartida en ocho ficheros sin una vista única de comportamiento × perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 82 | **Y1** | **Cambio de resolución sin salto de fase** | Paridad | `setSyncResolution` recalcula la duración y deja el contador: el paso siguiente llega antes o tarde. Ver §23.3. | Nuevo (2026-11-16) |
| 83 | **Y2** | **Dominio de automatización y valor efectivo** | Ambos | El host escribe 0..15 sin pasar por la UI; el motor recorta su copia y el lane sigue diciendo 1/1. Ver §23.3. | Nuevo (2026-11-16) |
| 84 | **Y3** | **Etiquetas por perfil generadas en el registro** | Ambos | Cada consumidor filtra o indexa la misma lista de 16 a su manera. Ver §23.3. | Nuevo (2026-11-16) |
| 85 | **Y4** | **Paso por encoder/teclado sobre la rejilla del perfil** | Ambos | El selector no tiene paso ni salto: flechas y encoder pueden caer en valores no representables. Ver §23.3. | Nuevo (2026-11-16) |
| 86 | **Y5** | **Perfil de la plaza como autoridad del guard** | Paridad | El guard usa el modo vivo; una plaza con otro perfil se exporta con el veredicto equivocado. Ver §23.3. | Nuevo (2026-11-16) |
| 87 | **Y6** | **Supersix: rate modulable y por paso** | Supersix | La resolución es estática incluso en el modo libre; X10 amplía la paleta, no la modulación. Ver §23.3. | Nuevo (2026-11-16) |

---

## 4. Fichas de las ideas

### P0 — MS2000: seis resoluciones, no dieciséis `[Paridad]`

**Problema.** La decisión A1 del roadmap afirma 16 para MS2000, pero la
especificación y ReMS2000 documentan seis. El código actual hace lo peor de los
dos mundos: la UI de MS2000 ofrece 0..15 y el DSP los acepta; la exportación
bloquea 0..1 y 8..15, así que el usuario puede preparar un sonido que luego no
puede guardar.

**Evidencia que hay que resolver antes de tocar código.**

1. `DOCS/MS2000_SysEx_Spec.md:105`: `0x23` = 0..5.
2. `DOCS/ReMS2000-main/ReMS2000.panel` (`cbArpResolution`): combo de seis
   valores; el randomizador usa 0..5.
3. `ROADMAP.md`, revisión A1: afirma 16. La cita no sostiene esa conclusión.
4. `WebUI/src/contracts/arpResolution.js`: MS2000 y Advanced reciben los 16.
5. `Source/Core/SynthEngine.cpp:660-662`: solo microKORG recorta.
6. `Source/Wasm/WasmBridge.cpp:395 y 502`: solo microKORG recorta.
7. `Source/DSP/Sequencer/Arpeggiator.cpp:99-106`: solo microKORG recorta.
8. `Source/Tests/DSPCoreTests.cpp:4700-4713`: fija 16 para MS2000.

**Recomendación.** Fijar **seis** para MS2000. La carga de la prueba está en
quien defienda 16: la spec y ReMS2000 coinciden en 0..5. El oracle sirve para
confirmar y documentar la decisión, no para mantener indefinidamente una
ambigüedad que ya afecta a la UI y a la exportación.

**Oracle propuesto (sin implementar).** Ejecutar un programa con `0x23 = 6..15`
en el emulador MS2000 (`ms2000_emulator.exe`) y observar el periodo del arp o el
valor que devuelve el dump. Si el emulador no está disponible, usar hardware o la
MIDI Implementation oficial. Guardar el resultado en `DOCS/MS2000_SysEx_Spec.md`
con la fecha y la fuente. La decisión no debe quedar en «un documento dice X y el
roadmap dice Y».

**Si el oracle confirma seis.**

- `ARP_RESOLUTION_HARDWARE` deja de ser un único 2..7 y pasa a ser una máscara
  por perfil.
- `arpResolutionOptions` filtra también MS2000; la UI no debe ofrecer 0..1 ni
  8..15.
- `clampArpResolution` se aplica a MS2000 y microKORG; Supersix conserva 0..15.
- `SynthEngine`, `WasmBridge` y `Arpeggiator` dejan de usar
  `synthMode == 1` como sinónimo de «hardware de seis»; el perfil debe llevar
  la capacidad.
- `testEngineArpResolutionClamp` cambia sus expectativas: MS2000 0 → 2, 11 → 7,
  15 → 7; Advanced conserva 0/11/15.
- El guard de exportación sigue siendo 2..7; si la UI ya no ofrece el resto, el
  guard pasa a ser una defensa de frontera, no la única barrera.
- `arpResolutionCodec.test.js` sigue cubriendo 2..7 ↔ 0..5 y añade que 0..1 no
  son seleccionables en MS2000.

**Criterio de aceptación.** Selector, APVTS, motor nativo, WASM, SysEx, NRPN y
tests dicen lo mismo para los tres perfiles. Ningún camino de MS2000 acepta
0..1 ni 8..15; ninguno de Supersix los recorta.

**Por qué es la primera.** No es una preferencia de UI: es fidelidad de hardware
y elimina la contradicción que hoy contamina roadmap, tests y exportación.

---

### N1 — Perímetro Supersix/paridad con test de aislamiento DSP `[Ambos]`

**Problema.** Las condiciones `synthMode ==` están repartidas por `SynthEngine`,
`WasmBridge`, `Arpeggiator`, `VoiceManager`, `SynthProfile` y la UI. Una función
nueva de Supersix puede activarse por accidente en MS2000/microKORG, y no hay
ninguna prueba que compare el render fiel con las extensiones apagadas.

**Propuesta.**

- Definir una lista explícita de capacidades exclusivas de Supersix: 32 voces,
  512 DWGS, 8 slots de Virtual Patch, Mod Seq extendido y divisiones 0..15.
  La máscara de 8 pasos **no** es exclusiva: microKORG también la tiene. La
  lista debe vivir en el manifiesto de N4, no en prosa.
- Añadir `RenderParityGuardTests` (C++ y/o WASM):
  - renderizar el mismo MIDI y los mismos parámetros en `synthMode = 0` y `1`;
  - repetir con cada capacidad Supersix en su valor extremo (por ejemplo,
    `osc1DwgsWave = 511`, `modSeqOn = 1` y 8 slots de Virtual Patch);
  - comparar muestra a muestra o hash contra el render base.
- Añadir el mismo guard a la frontera SysEx/NRPN: un `0x41` o un CC que activa
  una capacidad Supersix no debe cambiar el estado audible de MS2000/microKORG.
- Regla de revisión: un nuevo `if (synthMode == 2)` en DSP debe venir con un test
  que demuestre que 0/1 no cambian.

**Criterio de aceptación.** Si una extensión exclusiva de Supersix se filtra a
un modo fiel, el test falla con el parámetro y la muestra exactos. El render de
MS2000 y microKORG es idéntico con esas extensiones en cualquier valor. Las
capacidades compartidas (por ejemplo, la máscara de 8 pasos de microKORG) se
prueban aparte y no entran en este guard.

**Por qué.** Es la formulación ejecutable de la regla del usuario. Sin este
guard, cada feature de Supersix es una oportunidad de romper la paridad.

---

### N2 — Pipeline único de importación `.syx` + `ImportPlan` `[Ambos]`

**Problema.** La detección de perfil reciente vive en
`triggerSysexFileInput` (`WebUI/src/app.js`). El BankManager tiene su propio
importador (`WebUI/abdbank`, artefacto sincronizado) y el menú nativo, el
drag-and-drop o una futura entrada pueden importar sin pasar por esa detección.
Además, el cambio de perfil ocurre sin explicar al usuario que toda la UI va a
cambiar de personalidad.

**Propuesta.**

- Extraer una función pura `planKorgImport(bytes, activeProfile)` que devuelva:

```js
{
  frames: [{ modelId, function, profile, programCount, valid, reason }],
  detectedProfile,          // 0 | 1 | null
  requiresProfileSwitch,    // bool
  targetProfile,            // 0 | 1 | 2
  mixedProfiles,            // bool
  ambiguous,                // 0x58 sin marca suficiente
  warnings: [{ code, frameIndex, message }],
  programs: [...],          // programas normalizados, si aplica
  reencodePolicy            // 'preserve-raw' | 'convert' | 'reject'
}
```

- Un único `applyImportPlan` en el bridge decide: importar, cambiar perfil y
  importar, o rechazar con motivo. Todos los entry points lo usan.
- Si hay cambio de perfil, mostrar un aviso con acción: «Se detectó microKORG;
  cambiar el perfil e importar» / «Cancelar». Para `0x71` (inequívoco) puede ser
  automático con aviso; para `0x58` ambiguo, preguntar.
- Si el archivo mezcla perfiles, no elegir uno en silencio: rechazar o pedir
  selección por programa/banco.
- Implementar el contrato en el origen compartido del BankManager, no editando
  a mano `WebUI/abdbank` (AGENTS.md).

**Criterio de aceptación.** Archivo individual, drag-and-drop, menú nativo,
BankManager y cualquier entrada futura comparten el mismo plan y los mismos
tests. Ningún import cambia el perfil sin un aviso o una regla explícita. Un
`.syx` malformado devuelve un motivo, no un `null` silencioso.

**Por qué.** El cambio actual resuelve el caso principal, pero deja la misma
trampa para el siguiente importador. Un plan único convierte «el llamador no se
acordó» en un error imposible de compilar/probar.

---

### N3 — Proyección de perfil observable (sin coerciones silenciosas) `[Paridad]`

**Problema.** `effectiveArpResolution`, `effectiveTimbreMode`,
`effectiveDwgsWave` y `effectiveModSeqOn` devuelven un valor, pero no dicen si
se recortó, se tradujo o se ignoró. El usuario guarda 1/1, entra en microKORG,
oye 1/4 y no sabe si el preset cambió. Lo mismo ocurre con el gate, el Split o
las 512 ondas.

**Propuesta.**

- Introducir una proyección pura:

```js
projectParam('arpResolution', 11, 1)
// { value: 7, stored: 11, status: 'clamped',
//   reason: 'microKORG 0x23 = 0..5', wireValue: 5 }
```

Estados mínimos: `exact`, `clamped`, `translated`, `ignored`, `blocked`.

- La UI, el LCD, la exportación, el bridge y el ingreso MIDI consumen el mismo
  resultado. El valor guardado no se reescribe salvo en una transición de perfil
  deliberada.
- Un `status !== 'exact'` se puede mostrar como badge, aviso de LCD o entrada en
  el informe de import/export (N6). En Supersix no se recorta por diseño; en
  MS2000/microKORG la coerción es legítima, pero debe ser visible.

**Criterio de aceptación.** Los casos 11 → 7, Split → Layer, Mod Seq → off,
DWGS 200 → 63 y gate 127 → 100 % devuelven el mismo objeto en UI y en tests.
Exportar un valor `blocked` no escribe bytes; exportar uno `clamped` avisa antes.

**Por qué.** Centraliza las reglas que hoy están en funciones `effective*`
separadas y convierte la pérdida de datos silenciosa en una decisión visible.

---

### N4 — Manifiesto de capacidades por perfil, generado `[Ambos]`

**Problema.** Una misma regla se implementa en JS, `SynthEngine`, `WasmBridge`,
`Arpeggiator`, `SysExManager` y tests. La resolución 6/16 es el caso actual; el
gate, DWGS, timbre y Mod Seq tienen el mismo patrón. `Scripts/hardware_profiles.js`
ya existe, pero solo cubre una parte y el roadmap aplazó ampliarlo.

**Propuesta.**

- Convertir `Scripts/hardware_profiles.js` en la tabla canónica de capacidades:

```js
ms2000:   { parity: true,  arp: { min: 2, max: 7, wireMin: 0, wireMax: 5 },
            gate: { wire: 'percent', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'split', 'layer', 'vocoder'],
            dwgsMax: 63, modSeq: true, vocoderBands: 16, voices: 4 },
microkorg:{ parity: true,  arp: { min: 2, max: 7, wireMin: 0, wireMax: 5 },
            gate: { wire: 'percent', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'layer', 'vocoder'],
            dwgsMax: 63, modSeq: false, vocoderBands: 8, voices: 4 },
supersix: { parity: false, arp: { min: 0, max: 15 },
            gate: { wire: 'internal', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'split', 'layer', 'vocoder'],
            dwgsMax: 511, modSeq: true, vocoderBands: 16, voices: 32 }
```

- Generar `ProfileCapabilities.gen.js` y `.gen.h` desde ese manifiesto, igual
  que ya se hace con `ARP_RESOLUTION_HARDWARE`.
- Añadir un `--check` de CI que falle si los artefactos no coinciden.
- Sustituir las comparaciones `synthMode == 1/2` de capacidades por consultas a
  la tabla. Las condiciones de *transición* (apagar Mod Seq, etc.) pueden seguir
  siendo código, pero deben documentarse aparte.

**Criterio de aceptación.** Cambiar una capacidad se hace en un solo archivo y
se propaga a JS/C++/tests. No queda ningún literal 6/16/63/511/8/16 duplicado
fuera de la tabla y de los fixtures.

**Por qué.** Es la cura de la enfermedad, no del síntoma. Sin ella, P0 se
arreglará en un sitio y volverá a desalinearse en el siguiente perfil.

---

### N5 — Perfil y procedencia por slot en el banco `[Ambos]`

**Problema.** El banco guarda `modelId`, pero el patch no guarda el perfil con el
que fue creado. El export del banco usa `rawData`/contratos y no lleva el perfil
del slot; el clamp depende del modo vivo de la UI. Un slot creado en Supersix
con 1/1 puede exportarse dentro de un banco microKORG y convertirse en 1/4.

**Propuesta.**

- Añadir al slot: `profile`, `modelId`, `sourceFunction` (`0x40`/`0x4C`),
  `sourceHash`, `detectedBy` (`header`/`pattern`/`user`).
- El contrato compartido del BankManager expone y conserva ese perfil; el
  export elige el códec por slot, no por el `synthMode` global.
- Al importar un banco, conservar la procedencia y mostrar un resumen por slot.
- Migrar los bancos existentes con un valor por defecto explícito (`ms2000` si
  no hay marca), sin reescribir `rawData`.

**Criterio de aceptación.** Exportar un slot microKORG con la app en MS2000
conserva sus bytes y su perfil; reimportarlo lo devuelve al mismo perfil. Un
slot sin perfil no se exporta a ciegas. El banco MS2000 queda byte a byte igual.

**Por qué.** El banco es el consumidor real del selector; sin perfil por slot,
la fidelidad depende de que el usuario recuerde en qué modo abrió la app.

---

### N6 — Diagnóstico y dry-run de import/export `[Ambos]`

**Problema.** `decodeKorgProgramDump` devuelve `null` para una trama truncada,
sin motivo. El guard de exportación emite un aviso genérico. Un banco puede
mostrar 128 slots y exportar solo algunos sin que el usuario vea el diff.

**Propuesta.**

- `ImportReport` y `ExportReport` con:
  - frames válidos/inválidos y motivo (`sin F7`, tamaño, modelo, función,
    payload > 0x7F, perfil ambiguo);
  - perfil detectado y perfil activo;
  - parámetros `clamped`/`ignored` (reutiliza N3);
  - bytes que cambiarían y hash del resultado.
- Un modo «dry-run» calcula el `.syx` de salida sin escribir ni enviar.
- En import de un programa válido, el informe puede ser un toast; en banco,
  archivo mixto o cambio de perfil, abrir una revisión antes de aplicar.
- En export, mostrar «se bloquearán N programas» y permitir cancelar.

**Criterio de aceptación.** Un archivo malformado explica por qué no se importó.
Un banco muestra exactamente qué slots se exportan, se bloquean o se recortan.
El dry-run produce el mismo hash que el export real.

**Por qué.** La fidelidad no sirve si el usuario no puede saber qué se perdió.
Además, convierte N2/N3 en algo visible y depurable.

---

### N7 — Contrato de unidad del gate `[Paridad]`

**Problema.** Hay tres representaciones: el wire `0x22` (0..100 %), el
APVTS/motor (0..127) y el display web (0..100 % en los tres perfiles). El nativo
no declaraba unidad y el host mostraba el valor crudo, así que el mismo valor se
leía distinto en host y web. **Resuelto 2026-11-16:** el registro declara
`displayScale` y el parámetro nativo proyecta el texto a 0..100 % sin cambiar el
APVTS; el formateador web ya no tiene rama por perfil.

**Propuesta.**

- Declarar en el registro `unit: 'percent'`, `wireRange: [0, 100]`,
  `engineRange: [0, 127]`, `display: 'raw' | 'percent'` por perfil.
- Una única `GateProjection` con `wirePercent`, `engineValue` y `displayValue`.
- Aplicarla en el códec, `MS2000HardwareProgram`, `MIDIMap`, el parámetro nativo
  (string de host) y la UI.
- MS2000 muestra `0..100 %` (la spec del wire), aunque el motor conserve
  `0..127` como resolución interna.
- Tests de frontera `0/50/80/100/127` en ambos perfiles, incluido el default
  declarado (100) y el INIT (`0x22 = 80 %` → `102/127`).

**Criterio de aceptación.** El mismo gate se lee con la misma unidad en host,
web, LCD y dump; el wire nunca sale de 0..100; el default está documentado y
probado. No quedan conversiones `*127/100` ad hoc.

**Por qué.** Es la propuesta 3 llevada hasta el final: no basta con que el knob
y el LCD coincidan si el host sigue mostrando otro número.

---

### N8 — Vectores de conformidad JS ↔ C++ `[Paridad]`

**Problema.** Los tests JS y C++ comparten fixtures, pero no una lista de
vectores esperados. Un cambio en el desempaquetado 7→8 o en la inferencia de
perfil puede pasar en un lado y no en el otro; el golden de 297 B solo cubre un
programa.

**Propuesta.**

- `fixtures/sysex/conformance/*.json` con:
  - `frameHex`, `modelId`, `function`, `profile`, `activeProfile`;
  - `raw254` esperado, `params` clave, `encoded254` esperado;
  - `detectedProfile`, `error` esperado.
- Casos: `0x40` MS2000/microKORG, `0x4C` banco, `0x71`, `0x58` ambiguo,
  truncado, sin `F7`, payload > 0x7F, tamaño 288/291/297, `0x23` 0..5/0..15.
- Generarlos desde una fuente independiente (golden/manual), no desde el
  decoder que se quiere probar. El test de ambos lados consume el mismo JSON.
- Hash de los vectores en CI para detectar cambios accidentales.

**Criterio de aceptación.** El mismo vector pasa en Vitest y en `DSPCoreTests`.
Un cambio de bytes en un lado falla en el otro con el caso exacto.

**Por qué.** Es barato y cierra la clase de bug que motivó el detector actual:
dos implementaciones que se parecen pero no son la misma.

---

### N9 — Reloj musical único `[Ambos]`

**Problema.** Arp usa 16/6 divisiones, Mod Seq 16, Delay Sync 15 y LFO Sync
Note otra tabla. Las etiquetas, los pasos por beat y los índices de wire se
repiten; un cambio en una tabla puede desincronizar el motor y el display.

**Propuesta.**

- Un `ClockDivision` canónico: id, etiqueta, `stepsPerBeat`, índice de wire por
  perfil, disponibilidad (`ms2000`/`microkorg`/`supersix`).
- `projectDivision(divisionId, profile)` con la misma semántica de N3.
- Usarlo en arp, Mod Seq, Delay y LFO; Supersix puede exponer la rejilla
  completa sin tocar las tablas fieles.
- Test de tiempos: misma división → mismo `samplesPerStep` en todos los
  consumidores.

**Criterio de aceptación.** Una sola tabla; ningún `1/24`/`1/16`/`1/4` duplicado
en constantes de UI y DSP. Cambiar una división se hace una vez.

**Por qué.** La resolución del arp no es un caso aislado: es el primer síntoma
de un vocabulario rítmico duplicado. Unificarlo evita el siguiente.

---

### N10 — Ingreso MIDI con guardrails y auditoría `[Paridad]`

**Problema.** NRPN/CC, la automatización del host y el bridge pueden escribir
`arpResolution`, `osc1DwgsWave`, `timbreMode` o `modSeqOn` sin pasar por la UI.
El mapa ya distingue perfiles y omite el `0,9` de `arpLastStep` en el microKORG
original; quedan las demás diferencias de mapa y el gate ya usa la escala 0..100 % compartida.

**Propuesta.**

- `sanitizeForProfile(paramId, value, profile)` en `MIDIMap`/`BridgeActions`,
  construido sobre N3/N4.
- Tabla NRPN/CC por perfil; `0,9` ya está retirado del microKORG original. Completar las diferencias restantes de Mod Seq/vocoder/KBD Octave.
- Registrar cada coerción (`MidiCoercion`) en telemetría con perfil, parámetro,
  valor recibido y valor aplicado.
- Test de límites 0/1/15/127 para MS2000, microKORG y Supersix.

**Criterio de aceptación.** Ningún mensaje MIDI deja el APVTS en un valor
inválido para el perfil. El DAW ve el mismo comportamiento que la UI y las
coerciones quedan auditadas.

**Por qué.** La UI no es la única frontera; si el guard solo vive allí, un DAW
puede reproducir el bug de resolución sin abrir el drawer.

---

### N11 — Defaults y corpus de paridad por perfil `[Paridad]`

**Problema.** El INIT y el gate por defecto pueden no coincidir con el hardware:
el registro declara `100` como default y el INIT usa `0x22 = 80 %` → `102/127`.
Solo hay un golden por perfil y no se recorren los 128 presets de fábrica en un
round-trip completo.

**Propuesta.**

- Definir un INIT por perfil (`ms2000`, `microkorg`, `supersix`) con gate,
  resolución, timbre y arp coherentes.
- Test de corpus: los 128 presets de fábrica de MS2000 pasan por
  decode → encode → decode y conservan bytes modelados, no modelados y
  centinelas.
- Añadir un golden de render por perfil fiel, con el mismo MIDI y los mismos
  parámetros, para detectar deriva DSP.
- Documentar qué defaults son de hardware y cuáles son de producto.

**Criterio de aceptación.** Todos los presets hacen round-trip sin pérdida;
los defaults de MS2000/microKORG están justificados contra el hardware; Supersix
puede tener defaults propios.

**Por qué.** El corpus es la red de seguridad que falta: un solo golden no
demuestra que el códec sirva para 128 programas.

---

### N12 — Robustez del detector de importación `[Ambos]`

**Problema.** `detectKorgProgramProfile` recorre el archivo byte a byte y, para
un banco `0x4C`, llama a `decodeKorgProgramDump` por cada índice; cada llamada
vuelve a desempaquetar el banco completo. En un archivo grande o un banco de
128 programas esto es trabajo repetido y puede bloquear la UI.

**Propuesta.**

- Un splitter de tramas de una pasada y un decode de banco cacheado por frame.
- Límites de tamaño/número de tramas y cancelación/progreso para archivos
  grandes.
- Tests de rendimiento con 128 programas y con un archivo de varios MB.
- Devolver el mismo `ImportPlan` de N2, no una API paralela.

**Criterio de aceptación.** Un banco de 128 programas se analiza una sola vez
por frame; la UI sigue respondiendo; un archivo patológico se rechaza con
motivo, no congela la app.

**Por qué.** Es una deuda del cambio reciente y una defensa básica de UX; no
cambia el sonido, pero evita que una importación legítima parezca un cuelgue.

---

## 5. Las nueve propuestas originales: dónde queda cada una

| # | Propuesta | Veredicto | Dónde vive |
|---|-----------|-----------|------------|
| 1 | Decidir si MS2000 tiene seis o 16 y alinear las tres capas | **Abierta y primera.** La evidencia apunta a seis; el roadmap dice 16. La premisa de que `arpResolutionOptions` recorta 0/1 en MS2000 es falsa: hoy le da 0..15. | **P0**; corrige A1 |
| 2 | Normalizar `arpResolution` al cambiar de perfil, no al abrir el drawer | **Ya cubierta en UI/export:** `effectiveArpResolution` recorta al leer y el guard bloquea. Queda la frontera nativa/automatización. No se duplica el clamp. | A2 + M5 |
| 3 | Display del gate según el perfil | **Hecha en web y host:** `formatArpGateDisplay` y el parámetro nativo muestran 0..100 % en MS2000/microKORG/Advanced. | A5 + **N7** |
| 4 | Política explícita para Advanced 8..15 al exportar | **Hecha en web:** `getArpResolutionExportIssue` bloquea 0..1 y 8..15 antes de `0x23`. La frontera nativa sigue en M5. | A3 |
| 5 | Tabla única de capacidades por perfil | **Pospuesta en el roadmap; se promueve.** La contradicción de resolución demuestra que ya no es prematura. | **N4** |
| 6 | Test de ida y vuelta de `arpResolution` por el códec de 254 B | **Hecha** para 2..7 ↔ 0..5. Si MS2000 son seis, añadir que 0..1 no son seleccionables; no crear otro test. | A4 |
| 7 | Perfil por slot en el banco | **Ya está** en el punto 7 del roadmap. Se amplía con procedencia. | #7 + **N5** |
| 8 | NRPN/CC de resolución por perfil | **Ya está** en el punto 5 del roadmap. Se amplía con auditoría. | #5 + **N10** |
| 9 | Test C++ del clamp por perfil | **Ya existe**, pero fija 16 para MS2000. Hay que corregir sus expectativas, no añadir otro test. | A1 |

**Conclusión:** de las nueve, solo la 1 exige reabrir una decisión; la 2, 4 y 6
están cubiertas o casi cubiertas; la 3 y la 9 están parcialmente cubiertas; la
5, 7 y 8 ya están en el roadmap con otro ID. Las ideas nuevas son N1–N4 y
N6–N12.

---

## 6. Decisiones abiertas que bloquean o cambian el orden

| ID | Decisión | Impacto | Recomendación |
|----|----------|---------|---------------|
| D1 | ¿MS2000 tiene seis o 16 resoluciones? | P0, N4, N8, N9 | Oracle contra emulador/hardware antes de tocar código. La evidencia actual favorece seis. |
| D2 | ¿MS2000 muestra gate 0..127 o 0..100 %? | N7, A5 | **Resuelto:** el display web y el parámetro nativo muestran 0..100 %; el motor conserva 0..127. |
| D3 | ¿Supersix se llama Advanced o se renombra? | UI, docs, tests | Mantener `Advanced` en código y `Supersix` como alias de producto hasta que haya decisión. |
| D4 | ¿Import de `0x58` con perfil distinto: auto-switch, preguntar o rechazar? | N2 | `0x71` automático; `0x58` con patrón claro, preguntar; banco mixto, rechazar. |
| D5 | ¿El valor guardado se normaliza al cambiar de perfil o solo se proyecta? | N3, M5 | Mantener el guardado (como A2) y proyectar; normalizar solo si el usuario lo pide explícitamente. |

---

## 7. Orden recomendado

1. **D1/P0** — resolución MS2000 con oracle y corrección de A1/tests.
2. **N4** — manifiesto de capacidades, para que la corrección no se repita.
3. **N1** — guard de aislamiento Supersix/paridad.
4. **N3** — proyección observable y avisos de coerción.
5. **N2** — pipeline único de importación y aviso de cambio de perfil.
6. **N6** — diagnóstico/dry-run, que hace visible N2/N3.
7. **N7** — unidad del gate.
8. **N5** — perfil/procedencia por slot (con #7).
9. **N8** — vectores JS ↔ C++.
10. **N9** — reloj musical único.
11. **N10** — guardrails MIDI.
12. **N11** — defaults/corpus.
13. **N12** — robustez del detector.

N4 y N1 pueden ir en paralelo después de D1. N2 depende de N3 para el informe;
N6 depende de N2/N3. N5 y N7 pueden entrar antes si el banco o el host son la
prioridad del usuario.

---

## 8. Lo que no se propone

- **No** crear un `MicroKorgHardwareProgram` separado ni un segundo layout: la
  fuente única sigue siendo el contrato/wrapper actual (ver M1/M2 del roadmap).
- **No** editar a mano `WebUI/abdbank`: es un artefacto sincronizado desde
  `ABDBankManager`/`ABDShared`. Los cambios van al origen compartido.
- **No** cambiar el DSP de MS2000/microKORG para acomodar una función de
  Supersix. Si una feature solo tiene sentido libre, se queda en `synthMode = 2`.
- **No** duplicar tareas ya cerradas (A3, A4, #7, #5) solo para que aparezcan en
  este documento. Se referencian por ID.
- **No** añadir una tabla universal sin generación ni `--check`: una tabla a mano
  sería otra copia que se desincroniza.
- **No** implementar las invariantes de exportación microKORG (§10, X1) como un
  cuarto bloque de literales en el exportador web: el saneado debe salir de la
  misma definición que ya usan el C++ y la lectura efectiva, o volverá a
  desalinearse en cuanto cambie un offset.

---

## 9. Criterio para aceptar una idea nueva en el roadmap

Una idea pasa de este documento a `ROADMAP.md` cuando cumple:

1. **Modo declarado:** dice si es paridad o Supersix, y qué modos no puede tocar.
2. **Evidencia:** la decisión de comportamiento cita manual, MIDI Implementation,
   emulador, hardware o un test de paridad; no solo una preferencia.
3. **Criterio de aceptación observable:** un test, un byte, un render o un
   mensaje de UI concreto.
4. **Fuente única:** no crea una segunda tabla, un segundo códec o un segundo
   modelo de perfil.
5. **Coste y dependencia:** cabe en una tarea con ID y no bloquea A1 sin
   necesidad.

Este documento no sustituye al roadmap: solo evita que una idea valiosa se
pierda o que se implemente dos veces con criterios distintos.

---

## 10. microKORG: exportación (Layer, Split, Mod Seq, banco `0x4C` y tests)

> **Estado:** propuestas verificadas contra el árbol actual (2026-11-16). Nada
> implementado. Complementa a M1/M3/M5, #7, I1/I2/I4/I5 y N3/N5/N6 del roadmap.
>
> **Consolidación §10–§16:** una ficha por idea. Los IDs canónicos de ejecución
> son X1–X7, F1–F6, B1–B4, D1–D2, K1–K5, S1–S4 y R2–R4 del roadmap. E1–E7 se
> conservan como alias (E1→X1, E2→X4, E3+E4→X5, E5→X3, E6→X6, E7→X7) y
> C1–C5/R1 quedan absorbidos por F3/N18, S4/W8, I7/X3, X4/F4, I12 y W4. Los
> rankings locales se retiran: el ranking global está en §3 y las filas de
> ejecución en `ROADMAP.md`.

### 10.1 Lo que ya hace el árbol (y lo que no)

1. **El C++ sanea la exportación microKORG; el JS del BankManager no.**
   `MicroKorgHardwareProgram::sanitizeRawForExport()`
   (`Source/MIDI/MicroKorgHardwareProgram.h:194-203`) fija Voice Mode = Layer
   (bits 4,5 de `0x10`), reparto **2+2** (bits 6,7 = `01`) y apaga el Mod Seq
   de **ambos** timbres (`SEQ_FLAGS` bit 7, T1 y T2). Se aplica por plaza en
   `buildProgramDump()` (`:231-241`) y en `buildAllDataDump()` (`:251-263`), y
   `SysExManager::buildHardwareBankDumpResponse()` lo usa para el banco entero
   (`Source/MIDI/SysExManager.cpp:790-794`) saneando **sobre una copia**: el
   banco recibido del equipo conserva su raw.
2. **`buildSyxFile()` no sanea nada.** `WebUI/abdbank/src/core/syxExport.js`
   copia `patch.rawData` tal cual al flujo de 128 × 254 B y lo empaqueta una
   sola vez. Un programa Split o con Mod Seq activo sale intacto por la vía
   web y saneado por la vía nativa: el mismo banco produce dos `.syx`
   distintos según el botón.
3. **La rama de banco decide por `bank.modelId`, no por plaza.** Si el banco
   es `korg-microkorg`, **todas** las plazas entran en el único `0x4C`; el
   `profile`/`modelId` de cada slot solo se consulta en la rama de tramas
   individuales. Un banco mixto exportado como microKORG empaqueta plazas
   MS2000 con semántica microKORG sin avisar.
4. **`buildKorgProgramDumpFrame`/`buildKorgBankDumpFrame` rellenan y recortan
   en silencio.** `buildKorgProgramDumpFrame` copia `raw.subarray(0, 254)` sobre
   un buffer a cero; `buildKorgBankDumpFrame` hace lo mismo por plaza y deja a
   cero las plazas ausentes. Es cómodo, pero no distingue «plaza vacía» de
   «plaza borrada» y convierte un raw de 384 B en los primeros 254 B.
5. **El discriminador de perfil no coincide entre JS y C++.**
   `detectKorgSynthModeFromRaw()` (`WebUI/abdbank/src/contracts/korg7to8.js:34`)
   devuelve microKORG con solo `(0x0E | 0x0F) != 0`; el C++
   (`SysExManager.cpp:61-80`) exige además que los bits reservados de `0x0E`
   estén a cero. Un programa microKORG con arpegio OFF y máscara `0x00`
   (0x0E = 0x0F = 0) se relee como MS2000 en JS, y un MS2000 con centinelas en
   esos bytes se lee como microKORG en JS y como MS2000 en C++.
6. **La cobertura de banco usa 128 plazas idénticas.**
   `WebUI/tests/unit/abdbankMicrokorgBankExport.test.js` rellena las 128 con el
   mismo `MICRO_RAW` y solo comprueba la plaza 0 y la 127; no puede detectar un
   desplazamiento de índice intermedio, una plaza saneada de más ni una
   invariante aplicada a las 127 que debían conservarse.

### 10.2 Fichas

#### E1 (X1) — Saneado de exportación compartido C++ ↔ web `[Paridad]`

**Problema.** `sanitizeRawForExport()` es la única definición ejecutable de las
invariantes de exportación microKORG, y vive en C++. La web las aplica **al
leer** (`effectiveTimbreMode`, `effectiveModSeqOn` en
`WebUI/src/contracts/synthProfile.js:72-80`) y al calcular el reparto de voces
(`WebUI/src/contracts/voiceQuota.js`), pero no al **escribir**. Resultado: la
misma plaza Split 3+1 / Mod Seq ON sale como Layer 2+2 / Mod Seq OFF por
`exportSysexBank` y tal cual por el botón `.syx` del BankManager.

**Propuesta.**

- Una función pura `projectMicrokorgExport(raw254)` (JS) que replique exactamente
  `sanitizeRawForExport`: `0x10` bits 4,5 = Layer; `0x10` bits 6,7 = `01`;
  `SEQ_FLAGS` bit 7 a 0 en `0x26+ti::SEQ_FLAGS` y en `0x92+ti::SEQ_FLAGS`.
  Devuelve una copia; **nunca** muta `rawData` del slot.
- Consumirla en `buildSyxFile()` para la rama de banco microKORG (por plaza,
  antes de concatenar el flujo) y en la rama de trama individual cuando el
  perfil efectivo sea microKORG.
- Mantener la regla de oro: el saneado es de **salida**. El slot, el banco y el
  `.abdbank` conservan el raw original para poder volver a MS2000 sin pérdida.
- No duplicar el literal de los offsets en JS: derivarlos del mapa de campos ya
  compartido o de la tabla de capacidades (N4). La cuarta copia de la invariante
  es justo lo que hay que evitar.

**Criterio de aceptación.** Un banco con plazas Split, Layer 1+3, Mod Seq ON y
Vocoder exporta por la vía web exactamente los mismos bytes que
`buildAllDataDump` en C++ para las mismas 128 plazas; el `rawData` de entrada
queda intacto después de exportar; MS2000 no cambia ni un byte.

**Por qué.** Es la divergencia de paridad más directa que queda en la
exportación y la única que produce dos archivos distintos para el mismo banco.

#### E2 (X4) — `0x58` con huella de payload, no solo `0x0E/0x0F` `[Paridad]`

**Problema.** El ID es de familia y el perfil se infiere de dos bytes. Un
microKORG legítimo con arpegio apagado (`0x0E = 0x0F = 0`) es indistinguible de
un MS2000, así que al reimportar se resuelve como MS2000 y la prueba de perfil
deja de comprobarlo. Además el predicado JS no tiene la guardia de bits
reservados que sí tiene el C++, de modo que los dos lados ya discrepan en los
extremos (centinelas y máscaras imposibles).

**Propuesta.**

- Igualar primero el predicado JS al C++: `(0x0E & 0xF8) === 0` y
  `0x0F` en rango, antes de mirar si son distintos de cero. Sin esa guardia, el
  JS acepta como microKORG bytes que el C++ rechaza.
- Añadir una huella secundaria de payload para el caso «arpegio a cero»: bytes
  que el MS2000 deja sin uso y el microKORG no (`0x25` KBD Octave con signo
  válido, layout de vocoder de 8 canales, tamaño/posición de bloques de timbre).
  La huella **no decide sola**: suma indicios y, si no hay mayoría clara, el
  import pide confirmación (M3/I1) en vez de elegir por el modo vivo.
- Persistir el perfil resuelto en el slot (N5) para que la reexportación no
  dependa de volver a adivinar.
- Prohibido: decidir el perfil por `synthMode` activo. `0x71` sigue siendo
  inequívoco y solo de entrada.

**Criterio de aceptación.** Un `0x58` microKORG con `0x0E = 0x0F = 0` se importa
como microKORG (o se pregunta) y se reexporta conservando `0x25`; un `0x58`
MS2000 con centinelas `0xC3` en `0x0E` no se clasifica como microKORG en JS ni
en C++; ambos lados coinciden en la tabla de casos.

**Por qué.** Es la causa concreta de que la prueba de perfil haya dejado de
comprobar el modelo: el discriminador no cubre el caso normal de un patch
microKORG con el arpegiador apagado.

#### E3/E4 (X5) — Banco mixto, plazas ausentes y raw nativo `[Paridad]`

**Problema.** `buildKorgBankDumpFrame` rellena a cero las plazas ausentes y
recorta cualquier raw a 254 B; un slot borrado y un slot con INIT son
indistinguibles, y un raw nativo de 384 B se exporta como sus primeros 254 B.
Además `buildSyxFile` decide por `bank.modelId`: si el banco es microKORG,
ignora el `profile` de cada slot y mete plazas MS2000 en el mismo `0x4C`; si es
MS2000, emite `0x40` por plaza. El mismo banco cambia de comportamiento según
la etiqueta, no según su contenido.

**Propuesta.**

- Resolver la identidad por plaza (`resolveSlotIdentity`) antes de elegir
  contenedor: `0x4C` solo si **todas** son microKORG; con mezcla, tramas
  `0x40` por plaza o rechazo con motivo, nunca un `0x4C` que reinterpreta
  plazas ajenas.
- Política única: plaza ausente → INIT explícito anunciado o bloqueo con
  índice; raw < 254 → rechazo; raw > 254 → rechazo salvo formato nativo con
  conversión declarada; raw = 254 → exportación.
- Devolver el resultado por plaza (`exported`, `blocked`, `padded`) y
  reutilizar `ExportReport` de N6/I4; si el usuario fuerza «exportar como
  microKORG», mostrar cuántas plazas se reinterpretan.
- Documentar la decisión junto a I2, no como rama implícita del exportador.

**Criterio de aceptación.** Un banco con 100 plazas reales y 28 huecos no genera
un `.syx` de 128 plazas en silencio; un banco 127 microKORG + 1 MS2000 no se
emite como `0x4C` sin aviso; un raw de 384 B no produce un frame de 254 B por
accidente; el archivo reimportado conserva los perfiles.

**Por qué.** Un archivo que «parece válido» pero lleva 28 programas a cero es
peor que un error: el hardware lo acepta y borra memoria. Y el banco mixto es el
caso real de un banco de trabajo.

#### E5 (X3) — Fixture de banco heterogéneo y «las otras 127 intactas» `[Ambos]`

**Problema.** El test de banco usa 128 copias del mismo programa. Eso prueba el
empaquetado del flujo, no la preservación por plaza: un `slot * 254` mal
calculado, un saneado aplicado a todas las plazas o una plaza escrita dos veces
pasa desapercibido.

**Propuesta.**

- Banco sintético de 128 plazas **distintas**: 1 Split 3+1, 1 Mod Seq ON, 1
  Vocoder, 1 con `0x0E/0x0F` a cero, 1 con `0x25` distinto, 1 con arpegio
  máximo, y el resto con un byte centinela por índice (`raw[0x00] = slot`).
- Aserciones: la plaza activa sale saneada (Layer 2+2, Mod Seq off); las otras
  127 salen **byte a byte** iguales al raw de entrada; el desplazamiento por
  plaza se verifica con el centinela.
- Un caso gemelo con el mismo banco por la ruta C++ que compare el frame
  completo (o, si no hay build, un vector conformance de I7/N8).
- Eliminar la aserción «no mide 297» del caso de 384 B: se sustituye por la
  política de X5.

**Criterio de aceptación.** Cambiar un byte de una plaza intermedia rompe el
test con el índice exacto; sanear una plaza que no toca también lo rompe.

**Por qué.** Sin esto, X1 puede implementarse mal y pasar en verde: el banco
test actual no distingue «saneado correcto» de «saneado global».

#### E6 (X6) — Fuente de verdad del slot activo al exportar `[Ambos]`

**Problema.** La exportación escribe `patch.rawData`. Si el usuario editó el
programa activo en el panel y esos cambios viven en el APVTS pero no se han
volcado al slot, el `.syx` contiene la versión anterior. No hay error ni aviso:
el archivo es válido y está obsoleto.

**Propuesta.**

- Definir en un solo sitio de dónde sale cada plaza al exportar: raw guardado
  para las plazas no activas; para la activa, decidir explícitamente entre
  «volcar el estado vivo» (captura) o «usar el raw guardado» (snapshot), y
  mostrarlo en el informe (X7).
- Si se elige captura, la captura pasa por el mismo saneado de X1.
- Test «editar → exportar → reimportar»: cambiar longitud/máscara del arp, KBD
  Octave y timbre en el editor y comprobar que el `.syx` refleja el cambio.

**Criterio de aceptación.** Editar un parámetro y exportar produce un archivo
distinto; no editar produce el mismo archivo. La elección está documentada y es
la misma en la UI, el BankManager y el bridge.

**Por qué.** Es el fallo clásico de un librarian: el archivo exportado no es lo
que se está oyendo.

#### E7 (X7) — Informe de exportación por plaza `[Ambos]`

**Problema.** Hoy el exportador devuelve `warnings`, `skippedCount` y
`exportedCount`. No dice qué plazas se sanearon, cuáles se bloquearon por
perfil ni qué bytes cambiaron. Con X1/X5 activos, esa información pasa a ser
necesaria para no romper la confianza del usuario.

**Propuesta.**

- Añadir por plaza `{ index, profile, action: 'exported' | 'sanitized' |
  'blocked', changes: [{ byte, from, to }] }` sobre el `ExportReport` de N6/I4.
- Dry-run: calcular el `.syx` y su hash sin descargar.
- En export de banco, resumen «N exportadas, M saneadas, K bloqueadas» con
  detalle expandible; en export de programa, un toast con lo saneado.

**Criterio de aceptación.** El hash del dry-run coincide con el del archivo
real; cada byte saneado aparece con su offset y su valor anterior; una plaza
bloqueada no desaparece del informe.

**Por qué.** X1 sin X7 convierte una normalización legítima en una pérdida
silenciosa: exactamente lo que N3 intenta evitar.

### 10.3 Encaje con el roadmap (no duplicar)

| Idea | Ya cubierto por | Lo que falta y justifica la ficha |
|------|-----------------|-----------------------------------|
| X1 / E1 | M5 (guardrails de frontera), I5 (tabla de capacidades) | M5 habla de valores inválidos que llegan del bridge/automatización; no de que el **exportador web** aplique las invariantes del perfil. El guard de X2 forma parte de X1. |
| X4 / E2 | M3, I1 (ambigüedad `0x58`), C4 (detector único) | Nadie documenta que un microKORG con arpegio OFF se detecte como MS2000, ni que el predicado JS no tenga la guardia de bits reservados del C++. C4 queda absorbido por X4. |
| X5 / E3+E4 | N6/I4 (informes), #7 (perfil por slot), I2 | No hay política escrita para plaza ausente, raw corto y raw nativo, ni una decisión por plaza para el banco mixto. |
| X3 / E5 | N8/I7 (vectores de conformidad) | Los vectores cubren tramas; no cubren un banco heterogéneo con preservación por plaza. |
| X6 / E6 | N6 (dry-run) | Falta decidir la fuente de verdad del slot activo al exportar. |
| X7 / E7 | N3 (proyección), N6 (informe) | Solo aporta el formato por plaza del export; no crea otra proyección. C2 y R1 no se duplican aquí: viven en W8 y W4 (alias absorbidos). |

**Orden sugerido dentro de la sección:** X1 → X4 → X5 → X3 → X6 → X7.
X1 y X3 van juntas (código + la prueba que lo fija); X4 depende de la
persistencia de perfil de N5; X7 usa el informe de N6 y no debe adelantarse.

**Regla de producto que aplica:** MS2000 y microKORG son paridad; el saneado de
exportación es una proyección de salida, no un cambio de DSP, y no puede alterar
ningún byte de MS2000. Supersix no se recorta: si algún día necesita exportar
sus 512 ondas o sus divisiones 0..15, tendrá su propia política y no reutilizará
estas invariantes.

---

## 11. El camino microKORG/SysEx completo: qué falta de verdad

> **Estado:** revisión 2026-11-16 sobre el árbol actual. Nada implementado.
> Esta sección **no repite** X1–X7 ni F1–F6 del roadmap, ni M1–M10/I1–I11/N1–N12:
> solo añade lo que no tenía sitio y da el orden de valor del conjunto.

### 11.1 Mapa de lo ya cubierto (para no duplicar)

| Bloque | Dónde vive | Cubre |
|---|---|---|
| Export y saneado | ROADMAP **X1–X7** + §10.2 | Layer 2+2, Mod Seq off, lista blanca, banco heterogéneo, banco mixto, informe |
| Fixture e integridad | ROADMAP **F1–F6** | Gate `check:fixtures`, hash en consumidores, cadena versionada, goldens de borde, corpus malformado |
| Banco y perfil por slot | ROADMAP **M1–M10**, **#7/N5** | `0x4C` completo, KBD Octave, ambigüedad, perfil persistido |
| Interoperabilidad | ROADMAP **I1–I11** | Procedencia, contrato de conversión, aislamiento Supersix, pipeline, capacidades, PC/Bank, vectores |
| Import/export y diagnóstico | BRAINSTORM **N2/N3/N6/N12** | `ImportPlan`, proyección observable, dry-run, detector robusto |

### 11.2 Fichas

#### N13 — Tabla de offsets y semántica por perfil, generada `[Ambos]`

**Problema.** La semántica de un mismo byte vive en cinco sitios que pueden
discrepar: el mapa del roadmap, `fixture.json:expectedOffsets`, los comentarios
de `MS2000HardwareProgram.h`/`MicroKorgHardwareProgram.h`, el mapa `G` de
`make_golden.mjs` y el decodificador de `factoryPresets.js`. No es hipotético:
`ROADMAP.md` documenta una corrección el 2026-11-13 precisamente porque `0x0C` se
tomaba por arp y `0x25` por arp en vez de KBD Octave.

**Propuesta.**

- Un `Scripts/korg_offsets.js` como fuente única: por offset, nombre del campo,
  perfiles en los que existe, rango, transformación y si es modelado,
  preservado o ignorado.
- Generar desde ahí: `fixture.json:expectedOffsets`, la tabla de cobertura (#9),
  los nombres de campo del contrato y una tabla Markdown para `DOCS/`, con
  `--check` en CI (mismo patrón que `check:registry`).
- El decodificador consume la tabla; no vuelve a escribir literales de offset.
- La tabla no decide comportamiento: declara dónde vive cada byte. Las reglas
  efectivas siguen en N3/N4.

**Criterio de aceptación.** Cambiar la posición de un byte se hace en un archivo;
`--check` falla si el fixture, la doc o el contrato no coinciden. Un test de
mutación mueve `0x25` una posición en la tabla y el round-trip falla con el
nombre del campo, no con un offset suelto.

**Por qué.** Es la clase de error que más veces ha reaparecido en este camino y
la más barata de erradicar: no cambia DSP, solo elimina copias.

#### N14 — Códec estricto: 7 bits, longitud exacta y sin bytes de sobra `[Ambos]`

**Problema.** `unpackKorg7to8()` recorre el payload mientras `offset < rawSize` y
se detiene al llenar el buffer: **el payload sobrante se ignora sin avisar**. Y
en `raw[offset++] = payload[i + j] | (msb << 7)` un byte con el bit 7 puesto se
acepta tal cual, así que un payload que no es 7 bits limpio produce un raw
«válido» con bits altos. Un archivo con 298 bytes o con `0x80` en el cuerpo se
importa como si nada.

**Propuesta.**

- Validar en el códec: todos los bytes del payload `< 0x80`, control y datos
  consumidos exactamente, y `payload.length === korgPackedSize(rawSize)`. Si no,
  devolver un error estructurado (`{ code, offset, expected, got }`), no `null`.
- Política de compatibilidad explícita y única: el modo tolerante (ignorar sobra)
  queda solo para el corpus legado N15, con nombre y motivo; el import normal es
  estricto.
- Rechazar explícitamente un banco `0x4C` que no rinda 128 × 254 B exactos
  (hoy un payload de sobra se acepta y se descarta).
- Tests: 297/298/288 B, control con bit 7, datos `0x80`/`0xFF`, grupo final
  incompleto, banco de 127 y de 129 plazas.

**Criterio de aceptación.** Ningún archivo malformado produce un programa
importable; el error identifica el offset y el motivo. Un archivo válido sigue
funcionando byte a byte.

**Por qué.** La tolerancia silenciosa del códec es la puerta por la que entran
todos los demás errores de este camino: si el parser inventa bytes, cualquier
validación posterior compara contra datos falsos.

#### N15 — Corpus legado de `.syx` de versiones anteriores `[Ambos]`

**Problema.** Este camino ya cambió la salida al menos tres veces: emisión de
`0x71` → `0x58`, corrección de offsets `0x0C`/`0x25` → `0x0E`/`0x0F`, y
`sanitizeRawForExport` en el banco. Los archivos exportados por versiones
anteriores siguen en discos de usuarios y en presets de sesiones guardadas. No
hay ni un fixture que represente «lo que producíamos antes».

**Propuesta.**

- Congelar un corpus pequeño con procedencia declarada (versión y fecha):
  1. programa `0x71` de 297 B; 2. banco `0x4C` con plazas sin sanear;
  3. programa con `0x0C`/`0x25` en la interpretación antigua; 4. concatenación
  de 128 tramas `0x40` (export antiguo del banco); 5. `.abdbank` con manifiesto
  sin `profile`.
- Cada caso declara el resultado esperado: se importa con qué perfil, se
  reinterpreta o se rechaza con motivo. Nunca «se importa en silencio con otra
  semántica».
- El corpus vive con los demás fixtures y se ejecuta en ambos lados.

**Criterio de aceptación.** Un archivo de cada versión anterior se importa o se
rechaza con motivo explícito; ningún caso cambia de perfil sin aviso. Añadir un
caso nuevo es añadir un archivo y su expectativa, no código.

**Por qué.** Cada arreglo de paridad es, para el usuario, un cambio de formato.
Sin corpus legado, la mejora de hoy es la incompatibilidad de mañana.

#### N16 — Una sola política de nombres, modelo y perfil al importar `[Ambos]`

**Problema.** Conviven tres políticas de nombre: `importEngine` usa
`contract.extractPatchName(rawData)` (los 12 B reales), el `parseDumpResponse`
de microKORG usa `getProgramAddress(i)` (`A.01`) y el `parseKorgDumpResponse`
compartido usa `"program_" + i`. El mismo banco muestra nombres distintos según
la ruta, y solo una refleja el archivo. Además `parseKorgDumpResponse` fija
`modelId: "korg-microkorg"` y `profile: 1` para cualquier contrato que lo
herede, incluido MS2000: el nombre, el modelo y el perfil se inventan en el
mismo sitio.

**Propuesta.**

- Una función `programNameFromRaw(raw)` en el contrato compartido: 12 B ASCII,
  recorte de espacios, fallback al direccionamiento **solo** si el nombre está
  vacío o no imprimible.
- Sustituir las tres políticas por esa llamada; `"program_N"` desaparece.
- `modelId` y `profile` salen del contrato, no de literales; el contrato MS2000
  devuelve MS2000.
- Test: el golden importado por `0x40`, por banco `0x4C` y por `parseFile`
  devuelve `MK GOLDEN` en los tres casos, con el `modelId` del contrato; un
  programa MS2000 no se etiqueta como microKORG.

**Criterio de aceptación.** Un programa con nombre en el raw nunca se etiqueta
con su dirección o con un índice; un programa sin nombre usa el direccionamiento
del modelo; nombre, `modelId` y `profile` coinciden en las tres rutas.

**Por qué.** El nombre es el identificador que el usuario usa para decidir qué
exporta; si cambia según la ruta, el banco parece otro. El modelo y el perfil
arrastran el mismo error a la exportación y al banco.

### 11.3 Orden y reglas

**Orden:** X1+X3 → X4+F4 → N13 → F1+F2+F3 → N14 → X5+F5 → N15 → N16 →
X6+X7 → estructura (I2/I4/I5/N2/N4). N13 y F1 se adelantan si se prevé más de
un cambio de offsets a corto plazo; N14 debe entrar antes de ampliar el corpus
malformado para que los casos tengan una respuesta definida.

**Regla de producto:** todo lo anterior es **paridad**. Nada de esta sección
autoriza cambiar DSP, bytes ni límites de MS2000/microKORG para acomodar una
función de Supersix; si un fixture falla, se revisa el código primero.

**No se propone (por falta de evidencia):** una política de ACK `0x23`/`0x24` o
de ritmo de transferencia MIDI. El protocolo documenta el acuse y el código lo
reconoce, pero no hay síntoma medido de pérdida por ráfaga; inventar una latencia
sin medición sería tan malo como ignorarla. Queda como pregunta abierta, no como
tarea.

---

## 12. Banco microKORG: memoria nativa, hardware y documentación

> **Estado:** revisión 2026-11-16 sobre el árbol actual. Nada implementado.
> Complementa a M1–M10/#7 (banco y perfil), F1–F6 (fixture) y §10/§11 (export y
> camino completo); no los sustituye.

### 12.1 Lo verificado esta pasada

1. **KBD Octave no existe en la memoria nativa.** `MS2000ProgramData::isAPVTSOnlyParam()`
   devuelve `true` para `kbdOctave`, `getStorageOffsetById(kbdOctave) == -1` y el
   propio `DSPCoreTests` lo fija: «KBD Octave is APVTS/SysEx-only and has no slot
   in the 384-byte native block». El hueco es de diseño, y el comentario del
   propio código lo justifica («excluirlo conserva el layout de presets
   existentes y evita que un bloque antiguo cargue un valor inventado»). Ojo con
   el mapa: lo que el header rotula «Reservado» (`0x10B..0x17F`) **no está
   libre** — `NON_SYSEX_START = 0x10B` y ahí viven los parámetros sin byte SysEx
   (tempo en `0x170`, arp target en `0x172`); el espacio realmente libre es solo
   la cola hasta `0x17F`.

   **Matiz que importa para no exagerar:** `hardwareBank_` guarda el raw de 254 B
   por plaza y conserva el `0x25` que llegó del equipo; el problema es el banco
   **nativo** (`bank_`, 384 B), que alimenta los presets y el `.abdbank`, y
   cualquier `0x0E` reconstruido desde él cuando no hay banco de hardware
   cargado. En cada volcado el slot activo se re-captura del APVTS, así que ahí
   el valor es de la sesión, no del slot.
2. **La documentación del banco no existe como documento.** Hay un buen README de
   formato en `fixtures/sysex/korg-microkorg/README.md` (TABLE 1, tres tamaños,
   contenido del golden, comandos de validación), pero no hay
   `DOCS/microKORG_SysEx_Spec.md` y el README **no cubre el banco `0x4C`**
   (37.163 B, 128 × 254, direccionamiento A/B × 8), ni las invariantes de
   saneado. Además está desactualizado: dice que `0x25` es «KBD Octave (no
   modelado)» cuando ya es un parámetro real del APVTS con su captura y su
   aplicación.
3. **Las pruebas del Bank Manager son de exportación.** En
   `WebUI/abdbank/src/tests/` solo hay cuatro archivos (dos de `korg58`, el
   diff de arp y el golden de banco) y en `WebUI/tests/unit` los `abdbank*`
   cubren export, import E2E y perfil por slot. No hay prueba de `.abdbank`
   (ZIP) con 128 plazas y perfiles, ni de captura desde el host, ni de
   persistencia, ni de arrastrar-y-soltar.

### 12.2 Fichas

#### B1 — KBD Octave por programa en la memoria nativa `[Paridad]`

**Problema.** El hardware guarda KBD Octave **dentro de cada programa** (`0x25`,
−3…+3). La memoria nativa de presets (`bank_`, 384 B) no tiene campo para él:
`isAPVTSOnlyParam(kbdOctave)` lo excluye a propósito. Consecuencia: al guardar un
preset microKORG en la memoria propia, al exportar/importar `.abdbank`, o al
reconstruir un `0x0E` cuando no hay banco de hardware cargado, el `0x25` de cada
plaza no tiene de dónde salir (queda el byte de la plantilla, o el del APVTS para
la plaza activa). El raw de `hardwareBank_` sí lo conserva por plaza mientras
exista, pero es otro almacén y no cubre presets. **El `.abdbank` sí conserva el `0x25` por plaza** (raw de 254 B), pero el problema es el banco nativo `bank_` de 384 B que alimenta los presets. En un volcado de 128 plazas, las
127 no activas son las que más lo evidencian.

**Propuesta.**

- Decidir el almacenamiento con dos opciones explícitas (o ambas):
  (a) **v3 del bloque nativo** de 384 B usando **solo los bytes libres al final**
  (verificar antes el último offset ocupado por los parámetros `sysex: false`:
  tempo `0x170`, arp target `0x172`), sin tocar los 253 offsets SysEx ni mover
  bytes existentes, con migración v1/v2; (b) **metadato por slot** en el
  manifiesto `.abdbank` y en el IPC de captura, que no toca el layout nativo.
- Si la cola libre no alcanza, (b) es la opción por defecto y (a) queda
  descartada: no se acepta mover el offset de ningún parámetro existente para
  hacer sitio a `kbdOctave`.
- La migración **no inventa** el valor: un banco antiguo carga con «sin dato»
  explícito y la UI decide (0 por defecto visible, no silencioso).
- El perfil MS2000 no cambia: su `0x25` sigue siendo un byte crudo preservado.

**Criterio de aceptación.** Un programa microKORG con KBD Octave `−3` y otro con
`+3` sobreviven a capturar → guardar → reiniciar → leer banco → exportar, en la
plaza que sea; el `0x25` de cada una de las 128 se conserva; un banco antiguo se
migra declarando el hueco; MS2000 exporta los mismos bytes que antes.

**Por qué.** Es pérdida de datos silenciosa en la ruta que el usuario usa para
conservar sus sonidos, y es el único campo del programa microKORG que hoy no
viaja con el programa.

#### B2 — Protocolo de validación con hardware real `[Paridad]`

**Problema.** El punto #3 del roadmap pide una captura autorizada para tener un
fixture real, pero no define **cómo se valida** el banco contra un equipo: qué se
le manda, qué se lee de vuelta, qué se observa en el panel y qué cuenta como
prueba. Sin eso, cualquier afirmación de paridad del banco (Layer 2+2, Mod Seq
off, KBD Octave, máscara de 8 pasos) es una conclusión del código, y el único
emulador disponible es del MS2000.

**Propuesta.**

- Un `DOCS/validation/microKORG_hardware_checklist.md` con pasos y resultado
esperado: enviar un `0x4C` de 128 plazas, pedir `0x0E`, comparar byte a byte y
por hash; comprobar en el panel que una plaza Split aparece como Layer 2+2; que
el Mod Seq no está disponible; que cada plaza conserva su KBD Octave; que la
máscara y la longitud del arp se oyen como se declaró; que el gate responde a
0/50/100 %.
- Evidencia adjunta: `.syx` de ida, `.syx` de vuelta, hash, firmware, fecha,
canal MIDI y modelo exacto. Sin evidencia no hay «verificado».
- Estados por ítem: `pass`, `fail`, `unverified` (con motivo). Un release que
toque SysEx cita el checklist o marca los ítems abiertos.

**Criterio de aceptación.** Existe un checklist ejecutable con evidencia para
cada ítem; el estado global de paridad de banco se puede leer de un vistazo y
nadie declara paridad sin él.

**Por qué.** La diferencia entre «el código hace Layer 2+2» y «el equipo lo
acepta y lo muestra» es la única que importa para fidelidad, y hoy no está
puenteada.

#### B3 — Pruebas del Bank Manager: banco, captura y persistencia `[Ambos]`

**Problema.** Los `abdbank*` actuales prueban export, import E2E y perfil por
slot. Falta justo lo que usa el usuario: `.abdbank` (ZIP) de 128 plazas con
perfiles mixtos y vuelta, captura desde el host (perfil y `0x25` por plaza),
persistencia tras recargar y arrastrar-y-soltar un `.syx` de banco.

**Propuesta.**

- Matriz de rutas × propiedades, una prueba por ruta: (1) exportar `.abdbank` →
  importar → mismos `rawData`, `modelId`, `profile` y `kbdOctave`; (2) captura
  desde host → banco → export `.syx` conserva perfil y `0x25`; (3) recarga de la
  base local → mismos slots; (4) drag-and-drop de `.syx` 0x4C → 128 plazas;
  (5) guardar en plaza (`preset.write`) no toca las demás.
- Reusar los fixtures de F5/N15 para las rutas de error.

**Criterio de aceptación.** Perder el perfil o el KBD Octave en cualquiera de
esas cinco rutas rompe una prueba con nombre propio; ninguna prueba depende del
orden de las demás.

**Por qué.** El BankManager es el librarian del producto; si su cobertura es solo
de exportación, la pérdida de datos aparece en la ruta menos testeada.

#### B4 — Documentación normativa del banco `[Ambos]`

**Problema.** No hay `DOCS/microKORG_SysEx_Spec.md`; el README del fixture cubre
el programa pero **no el banco `0x4C`**, no menciona las invariantes de saneado y
ha quedado desactualizado en `0x25` («no modelado» frente a parámetro real). Las
listas de validación del README tampoco incluyen los tests de banco.

**Propuesta.**

- `DOCS/microKORG_SysEx_Spec.md` (o capítulo propio dentro de
  `MS2000_SysEx_Spec.md`) con: TABLE 1/2/3, layout del banco `0x4C`
  (128 × 254 → 32.512 B → 37.163 B de trama), direccionamiento A/B × 8, mapa de
  `0x41` compartido y excluido, semántica de KBD Octave, e invariantes de
  exportación (Layer 2+2, Mod Seq off) con su motivo.
- Las tablas de bytes se **generan** desde N13; el documento no es una copia
  manual.
- El README del fixture queda como punto de entrada y se corrige: `0x25`
  modelado, comandos de validación completos (incluye los tests de banco).

**Criterio de aceptación.** Un lector nuevo responde con un solo documento qué es
el byte X, cómo es la trama de banco y cómo validarla; no hay ninguna afirmación
del documento que contradiga el código.

**Por qué.** La documentación es la única defensa contra volver a discutir
`0x0E`/`0x25`/`0x0C`; hoy esa discusión ya ha costado dos correcciones.

#### D1 — Registro de decisiones de paridad (ADR corto) `[Paridad]`

**Problema.** Decisiones ya tomadas —`0x58` es familia, `0x71` solo entrada,
seis resoluciones frente a 16, Layer 2+2, Mod Seq off, gate 0..100 %— viven en
prosa fechada del roadmap o en comentarios. Cada revisión las vuelve a abrir y
el mismo tema se decide dos veces con criterios distintos.

**Propuesta.** Entradas cortas (`DOCS/decisions/KORG-00X.md`): contexto,
evidencia, decisión, consecuencia y **dónde se hace cumplir** (archivo y test).
Regla: un cambio de comportamiento de paridad cita un ADR; cambiarlo exige otro.

**Criterio de aceptación.** Toda decisión de paridad en código tiene ADR; ninguna
se reabre sin uno nuevo; el roadmap enlaza el ADR en vez de repetir el razonamiento.

**Por qué.** El coste no es escribirlos: es que sin ellos cada sesión reconstruye
la misma discusión.

#### D2 — Changelog de formato con impacto en archivos de usuario `[Ambos]`

**Problema.** El formato que emitimos ya cambió (0x71 → 0x58, offsets, saneado de
banco). Un usuario con `.syx` de una versión anterior no tiene forma de saber qué
tiene ni qué hará la app con él.

**Propuesta.** `DOCS/korg-format-changelog.md` con fecha, versión, qué cambió en
los bytes, cómo reconocer un archivo antiguo y qué hace la app al importarlo
(enlaza al corpus N15). Cada cambio que altere bytes exportados añade entrada y
caso de corpus.

**Criterio de aceptación.** Ningún cambio de formato sale sin entrada; el corpus
legado y el changelog se referencian mutuamente.

**Por qué.** Convierte un cambio técnico en algo que el usuario puede entender y
que soporte puede usar para diagnosticar un archivo raro.

### 12.3 Orden y reglas

**Orden:** B1 → B2 → B3 → B4 → D1 → D2. B1 es pérdida de datos y va primero;
B2 depende de acceso a hardware y puede avanzar en paralelo como checklist vacío;
B3 y B4 se benefician de B1 (documentar y probar lo que ya se guarda); D1/D2 son
higiene barata que evita reabrir lo cerrado.

**Regla de producto:** todo es **paridad**. B1 no puede cambiar el `0x25` del
MS2000 ni el DSP; B2 no puede declarar «verificado» sin evidencia; B3/B4 no
pueden relajar una expectativa para que pase un caso. Supersix sigue libre y no
hereda ninguna de estas restricciones.

---

## 13. KBD Octave: contrato, MIDI, UI y vectores

> **Estado:** revisión 2026-11-16. Nada implementado. M2 del roadmap sigue
> abierto pero su descripción está desactualizada: el APVTS ya existe.

### 13.1 Lo verificado esta pasada

1. **El keybed es quien transpone.** `WebUI/src/app.js` (`setupKeyboard`)
   conecta `onOctaveChange` → `bridge.setParam('kbdOctave', …)` y
   `paramStore.onChange('kbdOctave', applyKbdOctaveFromParam)`, con el guard
   `syncingKbdOctave`; expone `window.__kbd`.
2. **El motor no lo lee.** En `Source/Core/Voice.cpp`, `kbdOctaves` es keyboard
   tracking del filtro, no transposición; no hay ninguna otra lectura de
   `kbdOctave` en `Source/` fuera de captura/aplicación del programa.
3. **La intención está escrita, no probada.** `MicroKorgHardwareProgram.h`
   declara «solo desplaza el teclado local; el MIDI entrante se procesa con
   octave shift 0 (manual)» y `app.js` lo repite; ningún test comprueba que una
   nota del host salga sin transponer ni que las del arp hereden el shift.
4. **No hay CC/NRPN.** El registro declara `kbdOctave` con `cc: null`, y la
   implementación original solo define NRPN `00 02`/`00 03`/`00 04`/`00 07`/
   `00 0A` (el `00 03` es el rango de octavas del arp, no este parámetro).
5. **Codificación ya cubierta a medias.** `factoryPresets.js` decodifica solo en
   microKORG (`undefined` en MS2000) y codifica con clamp −3..+3 en complemento a
   dos; hay tests de clamp (`0xE5 → −3 → 0xFD`) y de preservación del raw en
   MS2000, pero no un vector completo ni el caso `−1 = 0xFF`.

### 13.2 Fichas

#### K1 — Contrato de transposición explícito y probado `[Paridad]`

**Problema.** La regla «el keybed transpone, el MIDI entrante no» es la decisión
más importante de KBD Octave y no tiene ni un test. Está en dos comentarios y en
el comportamiento actual, así que un refactor del keybed o del bridge puede
invertirla sin que nada falle.

**Propuesta.**

- Declarar el contrato en un sitio (B4 o ADR de D1): keybed local sí; MIDI del
  host, DIN y teclado virtual de entrada no; arp hereda del keybed; export
  `0x25` = valor del APVTS.
- Tres pruebas: (a) keybed en `+2` envía la nota +24; (b) nota del host con `+2`
  sale sin cambio; (c) con arp activo, las notas generadas corresponden al
  keybed desplazado.

**Criterio de aceptación.** Las tres pruebas existen y fallan si alguien
transpone el MIDI entrante o deja de transponer el keybed.

**Por qué.** Es la única decisión de KBD Octave que, si se invierte, deja de ser
fiel al original; el resto son bytes.

#### K2 — Sin CC/NRPN en el original: decidirlo y documentarlo `[Paridad]`

**Problema.** El roadmap #5 dice «pendiente completar las diferencias restantes
del mapa microKORG (Mod Seq, vocoder y **KBD Octave**)», lo que suena a que falta
un mensaje por implementar. La implementación original no define ninguno para
KBD Octave: `00 03` es el rango de octavas del arp. El registro ya lo declara
`cc: null`, pero la fila del roadmap invita a lo contrario.

**Propuesta.**

- Corregir #5: el microKORG omite `arpLastStep (0,9)` y **no expone KBD Octave**;
  lo pendiente es Mod Seq y vocoder, no este parámetro.
- Regla: en MS2000/microKORG el mapa fiel no incluye `kbdOctave`; un CC/NRPN
  solo puede existir como extensión de Supersix/Advanced (K5).
- Test: `findByParamId(kbdOctave, MicroKorg)` es nulo; el mapeo de Supersix
  sí, si se implementa.

**Criterio de aceptación.** Nadie puede «completar» el mapa añadiendo un mensaje
que el original no tiene; la decisión está escrita y probada.

**Por qué.** Un CC inventado no rompe bytes, pero rompe la fidelidad de control:
el usuario enviaría un mensaje que el equipo real ignora.

#### K3 — Un solo dueño del shift y UI que lo muestre `[Ambos]`

**Problema.** Hoy transpone el keybed (JS) y el motor no lee el parámetro; el
guard `syncingKbdOctave` evita bucles, pero nada impide que otro camino (bridge,
preset, automatización) aplique el shift una segunda vez. Además el valor es
invisible: el usuario no ve en qué octava está y, al cargar un programa
microKORG con `0x25 = +2`, el teclado cambia sin indicador que lo explique.

**Propuesta.**

- Un solo dueño: el keybed aplica el shift; el motor no. Documentarlo junto a K1.
- Indicador visible (−3..+3) en el teclado o el LCD, sincronizado por
  `paramStore`, y sin reenviar notas al restaurar.
- Test de «cargar programa ⇒ indicador actualizado, una nota por pulsación».

**Criterio de aceptación.** Cargar un programa con `0x25 = +2` deja el indicador
en +2 y no duplica notas; ninguna ruta aplica el shift dos veces.

**Por qué.** El estado correcto pero invisible se convierte en soporte («suena
una octava más y no sé por qué») y el doble dueño es la receta del bug de octava
doblada.

**Pendiente de verificar:** si ya existe un knob visible de `kbdOctave` en el
editor; el registro lo declara en el grupo `Keyboard`, pero no he confirmado el
render.

#### K4 — Vectores de borde del byte con signo `[Ambos]`

**Problema.** Hay clamp probado (`0xE5 → −3`) y preservación del raw en MS2000,
pero faltan los bordes que más se rompen: `−1 = 0xFF` y `+3 = 0x03`, y falta
probar que un APVTS con `+3` en perfil MS2000 **no** escribe `0x25`.

**Propuesta.** Un vector compartido JS/C++ con seis casos: `−3 → 0xFD`,
`−1 → 0xFF`, `0 → 0x00`, `+3 → 0x03`, import `0xE5 → −3`, y export MS2000 con
APVTS `+3` = byte del raw de origen.

**Criterio de aceptación.** El vector corre en Vitest y en `DSPCoreTests`; cambiar
cualquier caso rompe ambos lados con el mismo nombre.

**Por qué.** `−1` es el error clásico de complemento a dos y la identidad MS2000
es la regla que impide contaminar el perfil fiel con un parámetro del otro.

#### K5 — Transposición real como libertad de Supersix `[Supersix]`

**Problema.** En Supersix no hay razón para heredar la restricción «solo teclado
local»: si el usuario quiere que el desplazamiento afecte al MIDI entrante o al
motor, debería poder.

**Propuesta.** Flag de capacidad por perfil (`transposesIncomingMidi`,
`transposesEngine`), falso en MS2000/microKORG y configurable en
Supersix/Advanced; el DSP recibe la transposición solo si el flag está activo.

**Criterio de aceptación.** En Supersix, activarlo transpone las notas del host y
el motor; el mismo ajuste en MS2000/microKORG no altera ni una nota ni un byte.

**Por qué.** Es exactamente la frontera que el usuario marcó: libertad total en
Supersix, fidelidad byte a byte en los otros dos.

---

## 14. Protocolo SysEx del perfil microKORG: lo que el equipo responde

> **Estado:** revisión 2026-11-16. Nada implementado. Cubre la superficie de
> mensajes (no los bytes del programa, que están en §10/§11, ni el banco, §12).

### 14.1 Lo verificado esta pasada

1. **Hay éxitos silenciosos.** En `SysExManager::parseSysEx`, la rama `0x41`
   pone `result.success = true` aunque `decodeParameterChangePayload` falle o
   `dispatchParameterChange41` devuelva cadena vacía (parámetro desconocido). La
   rama `0x4E` (Mode Change) responde éxito y **no cambia nada**. Una función no
   soportada devuelve `success = false` con `errorMessage`, pero sin respuesta.
2. **El canal se lee y se ecoa, pero no filtra.** `result.midiChannel = channel`
   y `korgAck` construye `F0 42 3n 58 23/24 F7` con el canal del emisor; las
   respuestas de volcado usan ese mismo canal. No hay ninguna comprobación de que
   el `0x3n` coincida con un canal configurado.
3. **El contrato compartido etiqueta por su cuenta.** `parseKorgDumpResponse`
   devuelve `modelId: "korg-microkorg"`, `profile: 1` y `name: "program_" + i`
   para cualquier contrato que lo herede, incluido el MS2000. N16 cubre el
   nombre; el modelo y el perfil son el mismo defecto por otra puerta.
4. **No hay formato SysEx para Supersix.** El identificador de familia es `0x58`
   y el programa son 254 B; 32 voces, 512 DWGs, 8 Virtual Patches o divisiones
   0..15 no caben ahí. I3 aísla el DSP, pero no define qué se emite por el cable.
5. **La cobertura de funciones no está enumerada.** `0x10`, `0x0E`, `0x1C`,
   `0x40`, `0x41`, `0x4C`, `0x11`, `0x4E`, `0x23`/`0x24` viven en una cadena de
   `if/else` con resultados asimétricos; no hay tabla ni test que las recorra.

### 14.2 Fichas

#### S1 — Resultado explícito: prohibido el éxito silencioso `[Paridad]`

**Problema.** Tres ramas del parser dicen «bien» sin haber hecho nada: `0x41`
con payload que no decodifica, `0x41` con parámetro desconocido y `0x4E` (Mode
Change). El bridge, el informe (X7/N6) y la telemetría leen `success` y no pueden
saber si el mensaje se aplicó o se ignoró.

**Propuesta.**

- Un campo `outcome` en `SysExParseResult` con el vocabulario de N3: `applied`,
  `ignored`, `unsupported`, `rejected`, más `reason` (id o código).
- `0x4E`: implementarlo o declararlo `unsupported` explícito; nunca `success`
  sin cambio de estado.
- `0x41` desconocido: `ignored` con el id recibido, no `success`.
- Test que recorra cada función y compruebe que su `outcome` coincide con la
  matriz de S4.

**Criterio de aceptación.** Ninguna rama devuelve `success` sin cambio de estado
a menos que `outcome === 'ignored'` y haya motivo; el informe puede listar los
mensajes ignorados.

**Por qué.** Un no-op que responde «ok» sobrevive años; es exactamente lo que ha
pasado con `0x4E`.

#### S2 — Política de canal `0x3n` y eco `[Paridad]`

**Problema.** El canal del emisor se lee, se guarda en `result.midiChannel` y se
ecoa en los ACK y en los volcados: eso ya está bien. Lo que no existe es una
política: el plugin acepta un `0x40` dirigido al canal 16 igual que al 1. Con dos
instancias en el mismo bus, o emulando un equipo, eso aplica el mensaje dos veces.

**Propuesta.**

- `acceptAllChannels` (por defecto `true` en plugin, `false` en modo equipo) y
  `deviceChannel` cuando I8 implemente Global Data.
- Nunca filtrar los ACK de entrada (`0x23`/`0x24`), que son del equipo al host.
- Tests: `0x3n` para n = 0..15, eco correcto en ACK y volcado, y frame de otro
  canal ignorado cuando el filtro está activo.

**Criterio de aceptación.** Con filtro activo, un dump de otro canal no cambia
estado y el motivo queda registrado; el eco sigue usando el canal del emisor.

**Por qué.** Es barato y evita el caso más difícil de depurar: dos instancias
respondiendo al mismo mensaje.

#### S3 — Identidad y formato SysEx propios de Supersix `[Supersix]`

**Problema.** `0x58` y 254 B son el contrato de la familia MS2000/microKORG. El
estado de Supersix (32 voces, 512 DWGs, 8 Virtual Patches, divisiones 0..15) no
cabe, y si se emite como `0x58` el archivo miente: M3/I1 lo interpretarán como
MS2000 o microKORG y un equipo real lo leería mal.

**Propuesta.**

- Identificador de familia propio de Supersix y formato versionado de programa y
  banco, con un **núcleo de 254 B compatible** para poder extraer la parte fiel.
- Nunca se emite en MS2000/microKORG; el BankManager lo reconoce y lo asigna a
  slots Supersix, y la exportación a `0x58` queda como conversión explícita.
- Test de ida y vuelta y de rechazo cuando el perfil destino no es Supersix.

**Criterio de aceptación.** Un volcado Supersix conserva todo su estado, no se
confunde con `0x58` y no puede escribirse en un slot fiel sin conversión avisada.

**Por qué.** Es la libertad de Supersix sin contaminar a los otros dos perfiles,
que es la regla del proyecto.

#### S4 — Matriz de cobertura de funciones por perfil `[Ambos]`

**Problema.** La cobertura real (`0x10`, `0x0E`, `0x1C`, `0x40`, `0x41`, `0x4C`,
`0x11`, `0x4E`, `0x23`/`0x24`) solo se puede reconstruir leyendo el `if/else`.
No hay forma de saber si una función falta, se ignora a propósito o se rechaza,
y `0x4E` demuestra que una rama muerta puede quedarse años.

**Propuesta.**

- Tabla `code × perfil × outcome` (`applied`, `ignored`, `unsupported`,
  `rejected`, `n/a`) como dato, generada desde una fuente única y publicada en
  B4.
- Test que compruebe que cada código declarado tiene rama y cada rama tiene
  declaración; la matriz y S1 comparten el mismo vocabulario.
- Incluir el tamaño mínimo y el payload esperado por código (6 B sin payload,
  297 B, 37.163 B…).

**Criterio de aceptación.** Añadir una función nueva exige una fila; quitar una
rama hace fallar el test; la doc del protocolo se genera de la matriz.

**Por qué.** Es la forma más barata de que el protocolo deje de ser arqueología.

---

## 15. Coherencia de perfiles y cobertura C++/Web

> **Estado:** revisión 2026-11-16. Nada implementado. Complementa a M3/M4 (perfil
> y política única), I5 (manifiesto), I7 (vectores), X4 (detección por payload) y
> F1 (fixtures): aquí va lo que hace que esas piezas no diverjan entre capas.

### 15.1 Lo verificado esta pasada

1. **`Scripts/hardware_profiles.js` solo contiene `HARDWARE_ARP_RESOLUTION`**
   (`minIndex: 2`, `maxIndex: 7`). El «manifiesto de capacidades» de I5 existe
   como archivo, pero todavía no es la tabla canónica que I5 describe.
2. **El ROM de fábrica está duplicado sin gate.** `factoryPreloadRom.gen.js`
   declara «Auto-generated from Source/State/MS2000FactoryPreloadData.h
   (128 x 254 bytes = 32,512 bytes)», pero ningún script de `Scripts/` lo genera
   ni lo comprueba: `package.json` solo tiene `check:registry` y `check:wasm`.
   Si el header C++ cambia, el WebUI sigue sirviendo 32.512 B obsoletos y nadie
   se entera.
3. **Hay tres detectores con reglas distintas.** C++ `rawLooksLikeMicrokorg`
   (con guardia de bits reservados), JS `detectKorgSynthModeFromRaw` (una línea:
   `(0x0E | 0x0F) !== 0`) y JS `detectKorgProgramProfile` (recorre tramas y
   perfiles de payload). El de una línea es justamente el que decide cambiar el
   perfil del motor en `app.js`.
4. **El import cambia el perfil global sin preguntar.** `app.js` llama a
   `bridge.setSynthProfile(1)` cuando detecta un payload microKORG y el modo
   activo no es 1. No es lo mismo que asignar perfil a un slot: cambia el motor
   del proyecto.
5. **No hay prueba diferencial C++↔JS.** `uxMasterPlanParity.test.js` es solo
   JS y I7 propone vectores de códec, no comparar la salida completa de las dos
   implementaciones para el mismo estado.

### 15.2 Fichas absorbidas

Estas ideas no mantienen una ficha propia: su contenido ya vive en la fila
canónica del roadmap y en la ficha indicada. Así no hay dos descripciones de la
misma regla.

| ID | Canónico | Qué se conserva |
|---|---|---|
| **C1** | **F3 + N18** | La cadena versionada de fixtures queda en F3; el preflight de artefactos generados (ROM de fábrica, registry, contratos, wasm) en N18. |
| **C2** | **S4 + W8** | La matriz de funciones del protocolo por perfil queda en S4; el mapa de tests por capa y el gate agregado en W8. |
| **C3** | **I7 + X3** | Los vectores de conformidad JS↔C++ quedan en I7; el pipeline completo de banco en X3. |
| **C4** | **X4 + F4** | La regla única de detección queda en X4; los goldens de borde y el centinela en F4. |
| **C5** | **I12** | La precedencia de perfil, `ProfileResolution` y el consentimiento ya están en I12. |

---

## 16. arpResolution y fixtures Korg: lo que queda

> **Estado:** revisión 2026-11-16. Nada implementado. Complementa a I5/N13
> (tabla canónica y offsets), F1–F6 (fixtures) y X4/F4 (bordes de detección).

### 16.1 Lo verificado esta pasada

1. **La cobertura JS es buena.** Existen `arpResolutionOptions.test.js` (6 vs 16),
   `arpResolutionClamp.test.js` (tabla 0..15 → 2..7),
   `arpResolutionExportGuard.test.js` (bloquea 0, 1 y 8..15),
   `arpResolutionCodec.test.js` (los seis valores, `0x23 = valor − 2`) y C++
   `testEngineArpResolutionClamp`. No hace falta repetirla.
2. **El clamp no distingue perfiles en el import.** `ARP_RES_TABLE` es
   `[2..7]` y el decodificador hace `ARP_RES_TABLE[Math.min(5, raw[0x23])]`: un
   `0x23 = 9` se convierte en **1/4 (7)** sin aviso, en cualquier perfil.
3. **El encoder también recorta en silencio.** `raw[0x23] =
   clampByte(round(valor) − 2, 0, 5)`; solo el *guard* de exportación evita la
   degradación, así que cualquier ruta que no lo llame (preview, banco, un futuro
   caller) escribe 1/4 donde había 1/2.
4. **`0x41` no aplica el clamp de perfil.** En `applyParameterChange41` hay
   ramas para `ArpRange`, `SeqLastStep`, `EqFreq`, `EqGain`, `SeqMotionInv` y
   `GatePercent`, pero **no para `Xform::ArpRes`**: un `0x41` con `0x23 = 10` en
   microKORG guarda 10, el motor suena 7 y la exportación se bloquea después.
5. **El WASM no tiene prueba de comportamiento.** `WasmBridge.cpp` recorta
   `arpResolutionRaw_` a 0..15 y llama a `setMicroKorgProfile(isMicroKorg)`, pero
   los tests `wasm*` son de bridge, host, banner y fecha: no hay ninguno que
   compare la tabla de clamp ni el `0x23` exportado.
6. **El fixture declara el offset pero no el valor esperado.** `fixture.json`
   tiene `arpResolution: 35`, y sin embargo la expectativa semántica (2..7, label
   «1/12») vive en el código de cada test. No hay golden con `0x23` fuera de
   2..7 ni con arp apagado y resolución distinta de la de INIT.

### 16.2 Fichas

#### R4 — `0x41` con clamp de perfil para `arpResolution` `[Paridad]`

**Problema.** `MS2000HardwareProgram::applyParameterChange41` no trata
`Xform::ArpRes`: asigna `engineVal = value14` sin recortar. En microKORG, un
editor externo (o el bridge) puede enviar `0x23 = 10`; el APVTS guarda 10, el
motor recorta a 7 al sonar y `getArpResolutionExportIssue` bloquea la
exportación. Tres capas con tres valores distintos del mismo parámetro.

**Propuesta.**

- Rama `ArpRes`: en microKORG, recortar a 2..7 y registrar `clamped`; en MS2000,
  aceptar 0..5 del hardware y recortar el resto; en Advanced/Supersix, 0..15.
- Lo mismo en `buildParameterChangeForEngineParam` al emitir, para no mandar un
  `0x23` que el equipo no entiende.
- Test: `0x41 0x23 = 10` en microKORG deja 7 (no 10), con `outcome = clamped`
  (S1); en MS2000 y Advanced, el valor esperado por perfil.

**Criterio de aceptación.** El valor guardado, el que suena y el que se exporta
son el mismo tras cualquier `0x41`; el recorte queda registrado.

**Por qué.** Es la única incoherencia de `arpResolution` que hoy se puede
provocar desde fuera del plugin con un mensaje válido.

#### R3 — Política para `0x23` fuera de rango y fin del recorte silencioso `[Ambos]`

**Problema.** `ARP_RES_TABLE[Math.min(5, raw[0x23])]` hace que `0x23 = 9` sea
1/4 sin decirlo, y el encoder hace `clampByte(valor − 2, 0, 5)`, que degrada
1/2 a 1/4 si alguien no llamó al guard. El resultado depende de qué ruta se usó,
no del archivo.

**Propuesta.**

- Política única y explícita por perfil: MS2000/microKORG, `0x23 > 5` → `clamped`
  con motivo y valor original conservado para el round-trip si se decide
  preservar el byte; archivo corrupto → `rejected`.
- El encoder **falla** en vez de recortar cuando el valor no es representable;
  el recorte de preview sigue siendo explícito y separado.
- Tests: `0x23` 6, 7, 9, 127 en import y export, en ambos perfiles, con el
  `outcome` de S1.
- Nota Supersix: mientras no exista S3, un programa con 8..15 no se puede
  exportar a `0x58`; el bloqueo debe ser explícito (`unsupported`), no un
  recorte a 1/4.

**Criterio de aceptación.** Ningún valor de `0x23` cambia de significado sin un
`outcome` que lo declare; importar y reexportar un archivo fuera de rango no
produce un byte distinto sin aviso.

**Por qué.** Un byte fuera de rango es el caso típico de archivo de otra versión
o de otro perfil; convertirlo en 1/4 es exactamente el tipo de pérdida silenciosa
que el resto del roadmap intenta eliminar.

#### R2 — Matriz de fixtures de resolución y `expectedParams` `[Ambos]`

**Problema.** El manifiesto declara dónde está `0x23` pero no qué significa: los
tests repiten a mano «2..7», «1/12» y «valor − 2». No hay fixture con los seis
valores, ni con `0x23` fuera de rango, ni con arp apagado y resolución no INIT.

**Propuesta.**

- Añadir `expectedParams` al `fixture.json` (nombre, `arpResolution`,
  `arpResolutionLabel`, `arpGate`, `kbdOctave`, `triggerLength`,
  `triggerPattern`, `profile`) y consumirlo desde `WebUI/tests/helpers` y desde
  `DSPCoreTests`, en vez de repetir números.
- Programa fixture por valor de hardware (seis) generado por
  `make_golden.mjs --variant`, más dos de borde: `0x23 = 9` (fuera de rango) y
  arp apagado con `0x25 = +2`.
- Mantener un solo `.syx` versionado por caso y el hash en el manifiesto.

**Criterio de aceptación.** Cambiar una expectativa se hace en el manifiesto y
fallan ambos lados; los seis valores y los dos bordes tienen fixture propio.

**Por qué.** El fixture es el contrato entre capas; si la semántica vive en los
tests, cada capa puede interpretar el mismo byte de forma distinta.

**ID absorbido:** **R1 → W4** (§22.3). W4 cubre la paridad de
comportamiento WASM 16×3 y las transiciones; no se duplica aquí.

---

## 17. Política de arpResolution y su exportación

> **Estado:** revisión 2026-11-16. P3 implementado (guard nativo + test); P1, P2
> (política por slot) y P4 siguen abiertos. Extiende R3 (§16): aquella
> trata el valor fuera de rango en el códec; esta, quién decide, dónde se aplica
> y qué pasa con un banco entero.

### 17.1 Lo verificado esta pasada

1. **El C++ no bloquea: recorta.** `Xform::ArpRes` decodifica
   `min(fieldValue, 5) + 2` y codifica `clamp(iv, 2, 7) − 2`. El comentario dice
   «la división más cercana», pero es un clamp: `0x23 = 9` → 1/4 y un APVTS
   con 11 → `0x23 = 5` (1/4), sin aviso.
2. **El guard existe solo en JS.** `bridgeCore.send` intercepta
   `exportSysexProgram` y `exportSysexBank`, y `lcdProgrammer`/`app.js` avisan;
   no hay equivalente en `createProgramDumpForProfile` ni en
   `buildAllDataDump`. Cualquier ruta nativa (menú del host, banco) degrada en
   silencio.
3. **El guard de banco mira el valor vivo, no los slots.** Bloquea
   `exportSysexBank` con `paramStore.get('arpResolution')`, no con el `0x23` de
   cada plaza. O bloquea un banco entero por el programa activo, o no ve el
   problema de una plaza concreta.
4. **Hay una contradicción sobre el MS2000.** `hardware_profiles.js` y el
   comentario de `Xform::ArpRes` dicen que el hardware solo expone `0x23 = 0..5`;
   `arpResolution.js` dice que «MS2000 y Advanced usan las 16» y
   `arpResolutionOptions.test.js` exige 16 opciones para `synthMode = 0`.
5. **El DSP del MS2000 usa las 16.** `SynthEngine.cpp` solo llama a
   `setMicroKorgProfile(true)` con `synthMode == 1`; en MS2000 el arpegiador
   acepta 0..15, incluidas divisiones que el formato no puede escribir.
6. **El mensaje del guard es prosa.** `getArpResolutionExportIssue` devuelve
   `message` en inglés; UI, informe y telemetría no tienen un código estable.

### 17.2 Ranking

| # | ID | Idea | Ámbito | Por qué |
|---|----|------|--------|---------|
| 1 | **P1** | **Resolver 6 vs 16 en MS2000 y alinear UI, DSP y exportación** | Paridad | El repo se contradice y el DSP del MS2000 suena divisiones que el formato no guarda |
| 2 | **P3** | **Guard en el borde nativo: decidir en C++, no solo en JS** | Ambos | Hoy el JS bloquea y el C++ recorta: la misma acción tiene dos resultados |
| 3 | **P2** | **Política de banco: un slot no representable** | Ambos | El guard de banco usa el valor vivo, no el de cada plaza |
| 4 | **P4** | **Código de error estable para bloquear/recortar** | Ambos | UI, informe y telemetría dependen de una frase en inglés |

### 17.3 Fichas

#### P1 — Resolver 6 vs 16 en MS2000 y alinear UI, DSP y exportación `[Paridad]`

**Problema.** Tres piezas no coinciden: el comentario de `Xform::ArpRes` y
`hardware_profiles.js` afirman 6 divisiones de hardware; `arpResolution.js` y su
test afirman 16 para MS2000; y el arpegiador del MS2000 (`setMicroKorgProfile`
solo en microKORG) acepta las 16. Si el hardware tiene 6, el DSP del MS2000 no es
fiel y la UI ofrece valores que no se pueden exportar.

**Propuesta.**

- Decidir con la MIDI Implementation/manual del MS2000 (no con un comentario) y
  dejarlo en una sola fila de capacidad (I5) con evidencia y fecha.
- Alinear las tres capas con esa decisión: opciones de UI, clamp del arpegiador
  en `SynthEngine`/`WasmBridge` y representabilidad en `0x23`.
- Si el MS2000 tuviera 16, entonces el formato debe poder escribirlas (y hoy no:
  `0x23` es 0..5) y habría que documentar la extensión; si tiene 6, MS2000 y
  microKORG comparten clamp y solo Advanced conserva 16.

**Criterio de aceptación.** Las tres capas dan el mismo conjunto para
`synthMode = 0`, con un test que falla si UI, DSP y exportación discrepan; la
decisión queda citada con su fuente.

**Por qué.** Es la raíz de la política: sin saber cuántas divisiones tiene el
equipo, el guard es un parche sobre una ambigüedad.

#### P3 — Guard en el borde nativo: decidir en C++, no solo en JS `[Ambos]`

**Problema.** `bridgeCore.send` bloquea la exportación si el valor no es
representable, pero el C++ que construye las tramas no: `Xform::ArpRes`
recorta a 1/4. Si la exportación entra por una ruta nativa (menú del host, banco,
un futuro consumidor del bridge nativo), el mismo botón produce un archivo
distinto según el camino.

**Propuesta.**

- Una función C++ `ExportDecision` por programa (`representable` /
  `clamped(value, reason)` / `unsupported`), usada por `createProgramDumpForProfile`
  y `buildAllDataDump`; el clamp deja de ser implícito en `Xform::ArpRes`.
- Exponerla al bridge para que la UI muestre el mismo motivo que el host.
- Test: exportar con `arpResolution = 11` por la ruta nativa devuelve
  `unsupported`, no `0x23 = 5`.

**Criterio de aceptación.** Ninguna ruta de exportación escribe un `0x23`
distinto del valor efectivo sin una decisión explícita; C++ y JS dan el mismo
veredicto para los 16 valores.

**Por qué.** El guard que no cubre todas las rutas no es una política: es una
suerte.

#### P2 — Política de banco: un slot no representable `[Ambos]`

**Problema.** El guard de `exportSysexBank` usa `paramStore.get('arpResolution')`
(la del programa activo), no el `0x23` de cada plaza. No puede ver una plaza
problemática, y puede bloquear un banco entero por un valor vivo que solo afecta
a la plaza activa.

**Propuesta.**

- Definir la política: (a) bloquear el banco y listar las plazas afectadas, o
  (b) exportar con esas plazas neutralizadas a 1/4 y un informe por slot. Elegir
  una y documentarla; no mezclar.
- El chequeo recorre los 128 `raw[0x23]` (y el valor vivo solo para la plaza
  activa, que se refresca desde el APVTS).
- El informe (X7) lista plaza, valor y acción.

**Criterio de aceptación.** Un banco con una plaza no representable produce el
mismo resultado por cualquier entry point y el informe nombra la plaza; un banco
con todas las plazas válidas nunca se bloquea.

**Por qué.** Un guard que mira el valor equivocado falla en las dos direcciones:
bloquea de más y no ve el slot malo.

#### P4 — Código de error estable para bloquear/recortar `[Ambos]`

**Problema.** `getArpResolutionExportIssue` devuelve `message` en inglés; la UI
muestra «EXPORT BLOCKED / USE 1/24..1/4» y el informe no tiene un identificador
que pueda traducir o comparar.

**Propuesta.** `{ code: 'arp_resolution_not_representable', index, label,
profile, action }` con el vocabulario de N3/S1; la prosa queda como
presentación. Tests que comparen códigos, no frases.

**Criterio de aceptación.** Cambiar el texto no rompe tests ni telemetría; el
informe agrupa por código.

**Por qué.** Es barato y hace que el bloqueo sea auditable y traducible.

---

## 18. Salud del motor: sample rate, estabilidad numérica, confianza y estado

> **Estado:** revisión 2026-11-16. Nada implementado. Mira el motor y el estado,
> no el protocolo ni el banco; complementa M7 (parseo fuera del audio thread) y
> la línea de calibración contra el oráculo.

### 18.1 Lo verificado esta pasada

1. **El motor se prueba a una tasa fija por suite.** `DummyProcessor` prepara
   `engine.prepare(44100.0, 480)`; otros casos usan 48000; la EQ comparada prueba
   32/44.1/48 kHz y el portamento compara 44.1/96 solo en su fórmula. No he visto
   ningún `SynthEngine::prepare(96000)` en los tests.
2. **No hay guardas numéricas en `Source/Core`.** La búsqueda de
   `isnan`/`isFinite`/denormal no devuelve nada; existe
   `DSPUtils::validateSampleRate`, pero no un saneado de la señal por bloque.
3. **Hay banco de pruebas de CPU, pero no es una puerta.**
   `Tools/Benchmarks/ProcessBlockBenchmark.cpp` fija 48 kHz/512 y un presupuesto
   de ~10,7 ms por bloque; no he visto que se ejecute en un check ni que cubra
   32 voces + FX + vocoder.
4. **El estado nativo está versionado (v1/v2) y el del host no.** El bloque de
   presets tiene migración y tests; el estado del plugin (APVTS) no declara
   versión ni tiene prueba de «proyecto viejo abierto con build nuevo».
5. **No hay mapa de confianza de fidelidad.** El roadmap y los DOCS dicen qué
   está medido contra el oráculo (INIT, 8 presets, EG/LFO contra tablas), pero no
   existe una tabla única que diga, por módulo DSP, «medido / derivado del
   firmware / supuesto».

### 18.2 Ranking

| # | ID | Idea | Ámbito | Por qué |
|---|----|------|--------|---------|
| 1 | **Q1** | **Matriz de sample rate del motor completo (44.1/48/96)** | Paridad | Los coeficientes de filtro/EG/LFO/arp deben ser invariantes y solo se prueban a una tasa por suite |
| 2 | **Q2** | **Saneado numérico y test de extremos** | Paridad | Un NaN o un denormal en `Source/Core` puede envenenar la salida o disparar la CPU sin que nada lo detecte |
| 3 | **Q3** | **Mapa de confianza de fidelidad por módulo DSP** | Paridad | Sin él, «fiel al original» no distingue lo medido de lo supuesto |
| 4 | **Q4** | **Render determinista + presupuesto de CPU como puerta** | Ambos | El benchmark existe pero no bloquea; una regresión de rendimiento o un render no determinista pasan inadvertidos |
| 5 | **Q5** | **Versión del estado del plugin y matriz de migración** | Ambos | Los presets nativos migran; el proyecto del DAW no tiene versión ni prueba de compatibilidad |

### 18.3 Fichas

#### Q1 — Matriz de sample rate del motor completo `[Paridad]`

**Problema.** Las suites preparan el motor a 44,1 kHz o a 48 kHz según el caso, y
96 kHz solo aparece en la fórmula del portamento y en la EQ comparada. Un error
de coeficiente dependiente de la tasa (filtro, EG, LFO, arp, delay) puede pasar
con una tasa y fallar con otra.

**Propuesta.**

- Un test de motor que prepare el mismo preset a 44,1, 48 y 96 kHz y compare
  magnitudes invariantes: frecuencia de corte medida, tiempo de EG al 63 %,
  periodo del LFO, pasos por segundo del arp y tiempo de delay.
- Tolerancias explícitas por magnitud (cents, %, muestras), no igualdad de
  muestras.
- Cubrir también el vocoder y el Mod FX, que son los que más cambian con la tasa.

**Criterio de aceptación.** Las tres tasas dan las mismas magnitudes dentro de
la tolerancia declarada; un coeficiente mal escalado falla con la tasa y la
magnitud en el mensaje.

**Por qué.** 96 kHz es una configuración real de estudio y hoy es la tasa menos
probada del motor.

#### Q2 — Saneado numérico y test de extremos `[Paridad]`

**Problema.** En `Source/Core` no hay comprobaciones de NaN/Inf ni de denormales.
Una resonancia extrema, un feedback de delay al máximo o un vocoder con entrada
silenciosa pueden producir NaN o denormales; el NaN se propaga y el denormal
multiplica la CPU sin avisar.

**Propuesta.**

- Saneado por bloque en la salida del motor (y por voz en los puntos de riesgo):
  si un valor no es finito, sustituirlo por 0 y contar el evento; flush-to-zero
  para denormales.
- Test de extremos: presets con resonancia máxima, delay feedback 100 %, LFO a
  máxima velocidad, vocoder sin entrada; el render debe ser finito y el contador
  de saneados, cero en los presets normales.
- Exponer el contador en el diagnóstico (sin spam de log por muestra).

**Criterio de aceptación.** Ningún preset produce NaN/Inf en la salida; los
presets normales no disparan el saneado; el coste medido es despreciable.

**Por qué.** Un NaN es el fallo más caro de diagnosticar en un plugin: suena a
silencio o a caos y no deja rastro.

#### Q3 — Mapa de confianza de fidelidad por módulo DSP `[Paridad]`

**Problema.** El proyecto afirma fidelidad al hardware, pero la evidencia está
repartida: INIT y 8 presets medidos contra el oráculo, EG/LFO contra tablas del
firmware, filtro contra la ROM, arp contra la MIDI Implementation. No hay una
tabla que diga qué módulo está **medido**, cuál **derivado** y cuál **supuesto**,
ni con qué fecha y contra qué fuente.

**Propuesta.**

- `DOCS/fidelity_map.md` con una fila por módulo (osciladores, filtro, EG1/EG2,
  LFO1/2, Mod FX, Delay, EQ, Vocoder, Arp, Mod Seq, Voice allocation) y tres
  columnas: estado (`measured`/`derived`/`assumed`), fuente y fecha, y el test que
  lo respalda.
- Regla: un módulo `assumed` no puede usarse como argumento de paridad en una
  discusión; la fila debe enlazar su medición pendiente.
- Generar la tabla desde las etiquetas de los tests (W8) para que no envejezca.

**Criterio de aceptación.** Cualquier afirmación de fidelidad se puede situar en
una fila con evidencia; los módulos `assumed` tienen una tarea de medición
asociada.

**Por qué.** Es la diferencia entre «creo que es fiel» y «sé dónde es fiel y
dónde no», y orienta el esfuerzo de calibración mejor que cualquier lista de
deseos.

#### Q4 — Render determinista + presupuesto de CPU como puerta `[Ambos]`

**Problema.** Existe `ProcessBlockBenchmark` con presupuesto de 10,7 ms, pero no
se ejecuta como check y no cubre el peor caso (32 voces, Layer, vocoder, delay y
Mod FX). Tampoco hay prueba de que dos renders del mismo preset sean idénticos:
una fuente de aleatoriedad o un estado no reiniciado pasaría inadvertido.

**Propuesta.**

- Test de determinismo: renderizar dos veces el mismo preset con el mismo estado
  inicial y comparar hash de muestras.
- Convertir el benchmark en puerta con umbrales por perfil (MS2000/microKORG y
  Supersix) y peor caso declarado.
- Publicar el resultado en el informe de CI (W8), no como log suelto.

**Criterio de aceptación.** Un render repetido da el mismo hash; superar el
presupuesto falla con el preset y el tiempo medido.

**Por qué.** Rendimiento y determinismo son fidelidad práctica: un preset que
suena distinto en cada render no es comparable con el oráculo.

#### Q5 — Versión del estado del plugin y matriz de migración `[Ambos]`

**Problema.** El bloque nativo de presets tiene v1/v2 y migración probada, pero
el estado del plugin (APVTS) no declara versión. Un proyecto guardado con un
build antiguo se abre sin saber qué campos faltan, y B1 añadirá un campo más
(`kbdOctave`) que necesitará su propia migración.

**Propuesta.**

- `stateVersion` en el estado del plugin y una matriz de migración por versión
  (campos añadidos, defaults, campos retirados).
- Test: cargar un estado v1 y v2 guardado por fixtures y comprobar que los
  parámetros resultantes son los esperados, sin inventar valores.
- Reutilizar la política de B1: un campo nuevo ausente se declara, no se
  interpreta como 0.

**Criterio de aceptación.** Abrir un estado viejo produce un estado conocido y
documentado; ningún campo nuevo aparece con un valor inventado.

**Por qué.** Es el mismo problema que B1 resuelve para el banco, pero en el
archivo que el usuario guarda en su proyecto de DAW, que es el que más le importa.

### 18.4 Regla

Todo lo anterior es **paridad y salud del motor**: Q1/Q2 corrigen fidelidad, Q3 la
hace auditable, Q4/Q5 protegen el resultado. Nada autoriza a cambiar el DSP de
MS2000/microKORG para acomodar Supersix; Supersix puede tener sus propias tasas,
voces y presupuesto, pero no puede relajar estas pruebas para los perfiles fieles.

---

## 19. Ampliación 2026-11-16 — Exportación, host empaquetado, audio thread y Supersix

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> Extiende §17 (P3 ya cerró el borde C++) y usa N18/W8 (C1/C2 absorbidos), y aplica la regla de §1
> (Supersix libre, fieles intactos). No repite N2 (importación), N8 (códecs),
> Q4 (rendimiento) ni B3 (tests del banco): cada ficha dice qué añade.

### 19.1 Lo verificado esta pasada

- **La exportación `.syx` tiene cuatro productores y tres guardas distintas.** El
  inspector (`app.js::onExport`) valida con `getArpResolutionExportIssue`; el
  guardado y el auto-export pasan por `BridgeCore.send`; el host nativo ya bloquea
  en `BridgeActions` (P3, 2026-11-16); el banco bloquea en
  `WebUI/abdbank/src/core/syxExport.js` (añadido a mano en esta pasada). Que hoy
  no haya agujero es el resultado de cuatro revisiones, no de una arquitectura.
- **`WebUI/abdbank` es una copia sincronizada y volvió a editarse a mano.** El
  guard del banco y la propagación de `blockedReason` viven hoy solo en la copia;
  el origen (`ABDBankManager`/`ABDShared`) no los tiene. `package.json` ya declara
  `@abdsynths/bank-manager-ui` como dependencia de workspace, así que el iframe
  podría consumir el paquete en vez de la copia.
- **Falta un artefacto generado en este checkout.** Sin
  `WebUI/src/contracts/gen/modelContracts.gen.js`, tests como
  `hostModelAnnouncement.test.js` o `arpResolutionExportGuard.test.js` fallan en
  aislamiento con `TypeError: Cannot read properties of undefined (reading
  'modelId')` en `hostModel.js:26`; el error no dice qué regenerar ni con qué
  comando. N18 propone un `--check`, pero no un preflight que evite el rojo.
- **El plugin empaquetado no tiene prueba de extremo a extremo.** El cableado del
  bridge se comprueba con mocks (`ABDKnob`, `LcdProgrammer`) y con lectura del
  fuente de `app.js` (aserción de cableado del gate); WebView2, el
  `ResourceProvider` y `window.__synthBridge` solo se ejercitan a mano.
- **No hay presupuesto ni puerta de RT-safety.** Ninguna prueba afirma que
  `processBlock` no asigne, no bloquee y no registre; Q4 mide CPU y determinismo,
  no tiempo real.
- **El display del gate ya está alineado en tres superficies distintas.** La
  WebUI y el parámetro nativo del host muestran 0..100 % en los tres perfiles;
  el registro declara `displayScale` y el APVTS conserva 0..127. N7 queda cerrada
  sin rama por `synthMode`.
- **No existe nada de MPE, microtuning, oversampling, undo ni puerta de
  accesibilidad.** Son las ausencias que más pesan en producto, no en paridad.

### 19.2 Ranking

El orden combina riesgo de pérdida, coste de oportunidad y si la idea desbloquea
(o bloquea) a otras. No es un orden de implementación.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 51 | **B5** | **Un solo BankManager: eliminar el fork `WebUI/abdbank`** | Ambos | Cada edición manual en la copia agranda la deriva; el guard del banco ya vive solo ahí. Es la fuente única que AGENTS.md exige y la deuda que más crece. | Nuevo |
| 52 | **N17** | **Un solo productor de `.syx` y test de perímetro** | Ambos | El bypass de esta sesión no fue un bug de una función, sino de cuatro productores con guardas distintas. P3 cierra el C++ actual, no la clase de regresión. | Nuevo |
| 53 | **Q6** | **Puerta de RT-safety del audio thread** | Ambos | Un `new`, un lock o un log en `processBlock` produce clics que ninguna suite de paridad detecta; hoy no hay ni presupuesto ni prueba. | Nuevo |
| 54 | **T1** | **E2E del plugin empaquetado (WebView2) en host real** | Ambos | Las regresiones de cableado (formateador del knob, guard, eco del LCD) solo se ven en el plugin real; las suites actuales las taparían. | Nuevo |
| 55 | **N18** | **Preflight de artefactos generados y error accionable** | Ambos | Un checkout sin contratos generados falla con un `TypeError` opaco; un `pretest` y un error con el comando exacto convierten rojo en acción. | Nuevo |
| 56 | **X8** | **MPE y microtuning en Supersix** | Supersix | La libertad con más valor de producto y la que no puede existir en los perfiles fieles; aislada por N1, no toca la paridad. | Nuevo |
| 57 | **X9** | **Oversampling opcional en Supersix** | Supersix | Reduce el alias de los VA sin cambiar MS2000/microKORG (forzado OFF) y con latencia declarada. | Nuevo |
| 58 | **N19** | **Contrato y hardening del bridge WebView2** | Ambos | El bridge ejecuta acciones privilegiadas desde JS sin esquema, tamaño ni origen; es la mayor superficie de confianza del plugin. | Nuevo |
| 59 | **U1** | **Undo/redo de edición en la WebUI** | Ambos | Editar es destructivo hasta el WRITE y solo existe COMPARE A/B; un arrastre accidental no se deshace. | Nuevo |
| 60 | **U2** | **Puerta de accesibilidad y teclado** | Ambos | La UI imita un panel físico; sin gate, foco, etiquetas y contraste se rompen sin aviso. | Nuevo |

### 19.3 Fichas

#### B5 — Un solo BankManager: eliminar el fork `WebUI/abdbank` `[Ambos]`

**Problema.** `WebUI/abdbank/` es un artefacto sincronizado desde
`ABDBankManager`/`ABDShared` (AGENTS.md prohíbe editarlo a mano como fork). En
esta pasada el guard de `0x23` y la propagación de `blockedReason` se añadieron
solo a la copia (`src/core/syxExport.js`, `src/core/exportEngine.js`); el origen
no los tiene. El ROADMAP ya registra que `ABDBankManager` conserva offsets
antiguos (`0x71`, `0x0C`/`0x25`) hasta regenerar sus contratos, y
`package.json` ya declara `@abdsynths/bank-manager-ui` como dependencia de
workspace: la infraestructura para consumir el paquete existe, pero el iframe
sigue cargando la copia.

**Propuesta.**

- Inventariar qué existe solo en la copia (bridge, contratos, `app.js` del banco)
  y **fusionarlo primero en el origen**; el guard del banco y su test son el
  primer candidato.
- Cambiar el iframe para consumir el paquete compartido (fuente o build
  versionado) y **borrar `WebUI/abdbank/src`** del repo; dejar solo el manifiesto
  del artefacto y su versión/hash.
- Gate: `check:bankmanager` compara el hash del paquete con el que declara el
  manifiesto y falla si alguien vuelve a editar una copia local.
- Regla de cambio: una feature del banco se implementa en el origen, se publica
  y el host la recibe sin tocar archivos del iframe.

**Criterio de aceptación.** No queda código del banco duplicado en este repo; un
cambio en el paquete compartido aparece en el plugin sin copiar archivos; una
edición local no declarada rompe CI; el guard de `0x23` y su test viven en el
origen y los consumen los dos repos.

**Por qué.** La copia ya costó dos incidentes (offsets divergentes y guard
manual); cada sincronización futura es una ocasión de perder un arreglo. Eliminar
el fork es más barato que sincronizarlo bien para siempre.

**No duplica.** B1–B4 (KBD por programa, hardware, tests y doc del banco) y N5
(perfil por slot) siguen siendo válidos; B5 cambia dónde viven, no qué hacen.

#### N17 — Un solo productor de `.syx` y test de perímetro `[Ambos]`

**Problema.** Hoy producen `.syx` cuatro caminos: inspector (`app.js::onExport`),
guardado (`saveCurrentPatch` → `BridgeCore`), host nativo
(`exportSysexProgram`/`exportSysexBank` en `BridgeActions`) y banco
(`buildSyxFile` en el iframe). Cada uno tiene su guarda, y `getSysExHexDump`
produce bytes sin descargar. La revisión de esta sesión encontró dos caminos sin
guarda (nativo y banco); P3 cerró el nativo actual, pero nada impide que un botón
nuevo, un menú del host o un diagnóstico vuelva a estampar tramas Korg por su
cuenta.

**Propuesta.**

- Un `ExportRequest { kind: program|bank|hex, source: live|slot, profile,
  resolution }` y un `ExportPlan { bytes, outcome, reasons[] }` con el vocabulario
  de N3/P4.
- Un solo productor por lenguaje: `WebUI/src/contracts/sysexExport.js` (usado por
  inspector, guardado y banco) y `SysExExporter` en C++ (usado por
  `BridgeActions`); `BridgeCore` deja de decidir y pide el plan.
- Test de perímetro: el test falla si aparece `buildKorgProgramDumpFrame`,
  `buildKorgBankDumpFrame`, `createProgramDumpForProfile` o
  `buildHardwareBankDumpResponse` fuera de esos módulos (lista blanca explícita).
- `getSysExHexDump` devuelve el mismo `outcome` que la exportación, no solo hex.

**Criterio de aceptación.** Añadir un productor fuera del módulo rompe CI; la
misma petición da el mismo `outcome` y los mismos bytes en JS y C++ (reutiliza
los vectores de I7/N8); un valor bloqueado no genera descarga ni hex «válido» sin
aviso.

**Por qué.** P3 arregló el agujero de hoy; N17 elimina la clase de agujero. Además
retira la lógica de guarda duplicada en tres sitios, que es donde se desincroniza.

**No duplica.** N2 es el pipeline de **importación**; P3 es la decisión C++ que
N17 reutiliza; N17 aporta el producto único y el gate arquitectónico.

#### Q6 — Puerta de RT-safety del audio thread `[Ambos]`

**Problema.** No hay presupuesto declarado ni prueba que afirme que el camino de
`processBlock` no asigna memoria, no toma locks y no escribe logs. Q2 cubre
NaN/denormales y Q4 CPU/determinismo, pero ninguno detecta una allocación oculta
en un callback, que es la causa clásica de clics y de `dropouts` que el usuario
atribuye al motor.

**Propuesta.**

- Hook de allocación solo en tests (sobrescribir `operator new` o el allocator de
  JUCE en la unidad de test) alrededor de `processBlock` y de los callbacks que
  tocan el motor; contador de allocaciones por bloque.
- Detector de locks (mutex instrumentado) y de `juce::Logger` en el mismo tramo;
  `juce::ScopedNoDenormals` verificado en el render.
- Auditoría de hilos: qué callback corre en audio thread (parámetros, MIDI, timers,
  `AsyncUpdater`) y cuáles pueden moverse al message thread; documentar el
  presupuesto por bloque.
- Gate en CI: warmup permitido, estado estacionario con 0 allocaciones y 0 locks;
  si falla, el informe nombra archivo y función.

**Criterio de aceptación.** Introducir un `std::vector::push_back`, un `new`, un
`std::function` que captura o un `juce::ScopedLock` en el camino caliente rompe el
test con nombre y línea; un preset de 32 voces + FX + vocoder pasa el presupuesto
de Q4 sin allocaciones en régimen.

**Por qué.** La paridad no sirve si el plugin cruje; y una allocación es invisible
tanto para los goldens como para el benchmark actual.

**No duplica.** Q4 pone techo de CPU; Q6 prohíbe el comportamiento no determinista
que produce clics.

#### T1 — E2E del plugin empaquetado (WebView2) en host real `[Ambos]`

**Problema.** Las regresiones de cableado se detectan hoy con mocks y con
aserciones sobre el texto de `app.js`: el test del formateador del gate tuvo que
leer el fuente para probar que el knob y el eco del LCD lo usaban. Eso no cubre
`ResourceProvider`, `window.__synthBridge`, la carga del iframe del banco, el
`alert` de exportación bloqueada ni el diálogo de descarga reales.

**Propuesta.**

- Arnés: compilar el plugin, instanciarlo en un host mínimo (o
  `juce::AudioPluginHost`) y abrir el editor WebView2 con puerto de depuración
  remota.
- Playwright por CDP sobre el WebView2 real; guion de humo: INIT, mover el gate y
  ver `Value: 50%` en el LCD, poner `arpResolution` 1/1 y comprobar que la
  exportación se bloquea y no descarga, abrir el banco y exportar un `.syx`.
- Artefactos: captura y log del bridge por caso; ejecución en CI de Windows con
  timeout acotado.

**Criterio de aceptación.** Quitar `displayFormatter: formatArpGateDisplay` del
knob, el guard del inspector o la guarda nativa hace fallar el E2E; el guion no
necesita pasos manuales y distingue «plugin no arrancó» de «aserción funcional».

**Por qué.** Es la única capa donde el usuario ve el producto; las suites
unitarias siguen verdes exactamente en las regresiones que más duelen.

**No duplica.** W8 agrega suites; T1 añade la capa empaquetada que ninguna suite
ejecuta.

#### N18 — Preflight de artefactos generados y error accionable `[Ambos]`

**Problema.** En este checkout falta
`WebUI/src/contracts/gen/modelContracts.gen.js`: dos tests fallan en aislamiento
con `TypeError: Cannot read properties of undefined (reading 'modelId')` en
`hostModel.js:26`. El mensaje no identifica el artefacto ni el comando, así que
parece un fallo de lógica. N18 propone un `check:generated`, pero un checkout
limpio sigue rojo antes de poder ejecutarlo.

**Propuesta.**

- `pretest`/`prebuild`: generar contratos, registry y ROM de fábrica (o verificar
  y salir con el comando exacto).
- Contrato de error: si un artefacto falta o está desfasado, lanzar
  `MissingGeneratedArtifact(path, npm run generate:...)` en vez de dejar que un
  `undefined` reviente lejos.
- CI desde clon limpio: `npm ci && npm test` sin pasos ocultos.

**Criterio de aceptación.** Un clon limpio ejecuta `npm test` sin `TypeError`
opaco; borrar un `.gen` produce una línea con la ruta y el comando; `--check` y
`pretest` dan el mismo veredicto.

**Por qué.** Un rojo por entorno enseña al equipo a ignorar el rojo, que es el
peor estado posible para una suite de paridad.

**No duplica.** F3/N18 cubren el gate de artefactos; N18 añade el preflight y el mensaje que
hacen que el gate sea utilizable.

#### X8 — MPE y microtuning en Supersix `[Supersix]`

**Problema.** Supersix es el modo libre, pero hoy comparte límites con los
fieles: no hay expresión por nota ni afinaciones alternativas. Son las dos
funciones que un VA moderno espera y que el hardware original no puede tener, así
que no compiten con la paridad si se aislan bien.

**Propuesta.**

- MPE: canal por nota, bend por nota con rango configurable, aftertouch y
  timbre/CC74 en la matriz de modulación; activación explícita en Supersix.
- Microtuning: importar Scala (`.scl`/`.kbm`) a una tabla por instancia, mostrada
  en Supersix; sin tocar la afinación de MS2000/microKORG.
- Todo el camino nuevo detrás de `isSupersix()` y cubierto por N1: un render de
  MS2000/microKORG debe ser bit a bit idéntico con la función activa o inactiva.
- Persistencia con Q5 (versión de estado) y exportación: el estado extendido no
  cabe en 254 B; hasta S3, no se exporta (se declara `unsupported`).

**Criterio de aceptación.** El mismo preset fiel produce el mismo hash con MPE y
microtuning activos; una nota MPE solo afecta a su voz; la tabla sobrevive a
guardar/cargar el proyecto; el `.syx` de un perfil fiel no cambia.

**Por qué.** Es valor de producto que no se puede conseguir en los modos fieles y
que, aislado, no arriesga la razón de ser del proyecto.

**No duplica.** N1 define el perímetro; X8 lo usa. S3 sigue siendo el formato
extendido de exportación.

#### X9 — Oversampling opcional en Supersix `[Supersix]`

**Problema.** Los osciladores VA y los shapers generan alias en las formas con
esquinas; no hay opción de sobremuestreo ni presupuesto de latencia declarado.
Los perfiles fieles no deben cambiar, porque el hardware es DSP a tasa fija.

**Propuesta.**

- 2x/4x alrededor de la etapa de oscilador + shaper/distorsión, con filtro de
  media banda y compensación de fase en el camino seco.
- Solo Supersix; en MS2000/microKORG forzado OFF y test de diferencia nula.
- Latencia declarada al host y coste medido con Q4; por defecto OFF.

**Criterio de aceptación.** Con 2x/4x baja el alias medido en un barrido de tonos
sin alterar la respuesta en banda; los perfiles fieles dan hash idéntico; la
latencia reportada coincide con la real.

**Por qué.** Es una mejora de calidad audible y barata de aislar; hacerlo solo en
Supersix evita romper la fidelidad y el determinismo de los goldens.

**No duplica.** Q1/Q4 miden tasas y CPU; X9 añade una opción de calidad con
latencia, no un cambio de motor fiel.

#### N19 — Contrato y hardening del bridge WebView2 `[Ambos]`

**Problema.** `BridgeActions::handleJsEvent` ejecuta acciones muy distintas
(actualizador, exportación de ficheros, MIDI, estado) desde mensajes de la página
sin un esquema versionado, límites de tamaño ni comprobación de origen
documentados. Un bug de la UI o contenido inyectado puede invocar acciones
privilegiadas; además, un mensaje enorme puede costar memoria o tiempo.

**Propuesta.**

- Esquema versionado por acción (`action`, `payload`, límites por campo), rechazo
  de desconocidos y de tamaños fuera de rango con código estable (P4/S1).
- Origen/canal: validar el frame que envía (synth vs iframe del banco) y separar
  acciones privilegiadas tras una capacidad explícita.
- Auditoría: log de acciones con tamaño y resultado; corpus de mensajes
  malformados, gigantes y de origen ajeno como test.

**Criterio de aceptación.** Ningún mensaje inválido llega a una acción
privilegiada; cada acción declara y respeta su límite; el corpus de abuso no
cambia el estado ni bloquea el audio thread.

**Por qué.** El WebView es la mayor superficie del plugin y el bridge es su
frontera de confianza; hoy la confianza es implícita.

**No duplica.** N12/N14 endurecen el parser SysEx; N19 endurece el canal JS→host.

#### U1 — Undo/redo de edición en la WebUI `[Ambos]`

**Problema.** La edición es destructiva hasta el WRITE: solo existe COMPARE A/B
contra el preset guardado. Un arrastre accidental en un knob o un cambio de
página no se puede deshacer, y el usuario no tiene historial de qué cambió.

**Propuesta.**

- Pila acotada de deltas de parámetros en `paramStore`, coalescida por gesto
  (`beginGesture`/`endGesture`) para que un arrastre sea un paso.
- Ctrl+Z / Ctrl+Shift+Z y botones en el LCD; aviso `UNDO <PARAM>`; sin escribir
  en el APVTS hasta que el valor se restaure.
- Alcance: edición del programa actual; cargar preset o escribir plaza limpia el
  historial. Tope de memoria declarado.

**Criterio de aceptación.** N ediciones se deshacen en orden inverso y se rehacen;
un arrastre cuenta como un paso; cargar un preset limpia la pila; el uso de
memoria está acotado y probado.

**Por qué.** Es la protección más barata contra la pérdida de trabajo en una UI
de knobs, y no toca el motor ni el formato.

#### U2 — Puerta de accesibilidad y teclado `[Ambos]`

**Problema.** La UI imita un panel físico con controles propios (knobs, sliders,
segmented, drawers). El foco, las etiquetas ARIA y el contraste se han ido
cubriendo a mano; no hay una prueba que impida que un drawer nuevo se abra sin
foco, que un knob no responda a las flechas o que un modal deje escapar el foco.

**Propuesta.**

- `axe-core` sobre las superficies principales (panel, drawers, LCD, banco) vía
  Playwright/T1, con umbral 0 violaciones.
- Guion solo-teclado: abrir/cerrar drawer, mover knobs con flechas, recorrer el
  LCD, confirmar WRITE, cerrar modales con Escape y comprobar que el foco vuelve
  al control de origen (reutiliza `overlayFocus`).
- Revisar contraste de los tokens de tema y etiquetas accesibles de los iconos.

**Criterio de aceptación.** Cero violaciones de axe en las superficies cubiertas;
el guion de teclado pasa completo; un modal no permite foco fuera mientras está
abierto.

**Por qué.** Es barato ahora y caro después; además mejora el uso real de un
panel que se maneja con teclado y ratón.

### 19.4 Orden y regla

**Orden sugerido.** B5 (antes de añadir nada más al banco, para no duplicar
trabajo) → N17 y N18 en el mismo sprint (ambos son baratos y desbloquean CI
fiable) → Q6 → T1 (usa N17/N18 como invariantes) → N19 → X8 → X9 → U1 → U2. X8 y
X9 no empiezan sin el test de aislamiento de N1.

**Regla.** Nada de esta sección autoriza a cambiar el DSP de MS2000/microKORG.
X8 y X9 viven detrás de `isSupersix()` y su criterio incluye un hash idéntico en
los perfiles fieles; si eso falla, la idea se rechaza, no se ajusta el golden.

---

## 20. Ampliación 2026-11-16 — Selector de resolución y paridad con el hardware

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> Extiende §16 (R2/R4) y §17 (P1–P4), que deciden el valor y la exportación;
> aquí se trata **la superficie donde el usuario elige**: qué opciones ve, qué
> etiqueta lee y qué ocurre cuando el valor guardado no es el que suena.

### 20.1 Lo verificado esta pasada

- **El selector ofrece 16 opciones en MS2000 y Advanced, y 6 en microKORG.**
  `renderArpDrawer` pasa `arpResolutionOptions(synthMode)` a `ABDSegmented` y un
  `valueResolver` que aplica `clampArpResolution`; el valor guardado no se
  reescribe (A2). Los tests cubren las opciones y el clamp puros, no el cableado
  del drawer.
- **El eco del LCD no usa el perfil.** `LcdProgrammer.showParameterFeedback`
  formatea cualquier `choice` con `PARAM_LOOKUP.arpResolution.choices[Math.round(value)]`.
  Con `arpResolution = 11` guardado y perfil microKORG, el selector muestra 1/4
  (resuelve a 7) y el eco escribe `Value: 1/1`. Es la misma clase de incoherencia
  que el test de cableado del gate acaba de cubrir, pero sin test ni formateador
  compartido.
- **MS2000 y Advanced pueden elegir valores que la exportación bloquea.**
  `getArpResolutionExportIssue` rechaza 0..1 y 8..15, pero el selector no marca
  esas opciones; el usuario solo se entera al exportar (P2/P3). En Advanced
  (Supersix) pasa lo mismo, aunque el modo se presente como libre.
- **El randomizador ya es seguro por construcción.** La rejilla compartida elige
  `3,3,5,6,7`, todos dentro de 2..7; no hace falta una ficha para él.
- **La etiqueta de microKORG y la del registro coinciden en los seis valores**
  (1/24..1/4). Lo que no está decidido es si MS2000 tiene 6 o 16 (P1): el
  selector enseña 16 y el formato solo guarda 2..7.
- **No hay ninguna prueba de que el drawer pase opciones/resolver ni de que el
  eco use el valor efectivo.** `arpResolutionOptions.test.js` y
  `arpResolutionClamp.test.js` prueban el helper aislado; el cableado queda
  verde aunque se borre.

### 20.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **P1** | **Decidir seis vs dieciséis y alinear el selector** | Paridad | Es la raíz: si MS2000 tiene seis, el selector está ofreciendo diez divisiones que el hardware no tiene. | Reabre A1 |
| 2 | **R4** | **`0x41` con clamp de perfil antes de que el selector lo muestre** | Paridad | Un mensaje MIDI válido deja guardado 10, sonando 7 y el selector en 7: tres valores del mismo parámetro. | Nuevo (§16) |
| 3 | **S5** | **Formateador por perfil compartido por selector y eco LCD** | Ambos | Hoy el eco puede nombrar una división que el perfil no toca; el selector y el LCD deben decir lo mismo. | Nuevo |
| 4 | **S6** | **Estado por opción: hardware, exportable o Supersix** | Ambos | El aviso de «no exportable» llega al final del flujo; en el momento de elegir es donde sirve. | Nuevo |
| 5 | **S7** | **Divergencia guardado/efectivo visible y accionable** | Ambos | El patch puede guardar 1/1 y sonar 1/4 sin que nada lo diga; es lo que hace que el bloqueo de exportación parezca aleatorio. | Nuevo |
| 6 | **X10** | **Supersix: paleta extendida y rate libre** | Supersix | El modo libre no debería heredar el techo de 16 divisiones ni la prohibición de exportarlas. | Nuevo |
| 7 | **R2** | **Fixtures con `expectedParams` también para el selector** | Ambos | La expectativa «microKORG = seis etiquetas» debe vivir en el manifiesto, no en un test suelto. | Nuevo (§16) |
| 8 | **N4** | **Manifiesto de capacidades como fuente del selector** | Ambos | Opciones, clamp, guard y exportación repiten la misma tabla en cuatro sitios. | Nuevo (§3) |
| 9 | **S8** | **Audición del selector** | Ambos | La resolución se elige de oído; un preview evita exportar para probar. | Nuevo |

### 20.3 Fichas

#### S5 — Un formateador de resolución por perfil para selector y eco LCD `[Ambos]`

**Problema.** Hay dos caminos para nombrar la misma división. El selector usa
`arpResolutionOptions(synthMode)` + `clampArpResolution`; el eco del LCD usa
`PARAM_LOOKUP.arpResolution.choices[Math.round(value)]`, sin perfil. Con el valor
11 guardado y perfil microKORG, el selector pinta 1/4 y el LCD dice `Value: 1/1`.
No existe test del cableado del drawer ni del eco, así que el fallo puede
convivir con toda la suite en verde.

**Propuesta.**

- `formatArpResolutionDisplay(value, synthMode)` en `contracts/arpResolution.js`:
  devuelve la etiqueta efectiva, el `status` (N3) y, si difiere, la etiqueta
  guardada.
- `showParameterFeedback` recibe el display de resolución como ya recibe el del
  gate (`formatArpGateDisplay`), en vez de caer en `spec.choices`.
- El selector construye sus opciones y su etiqueta desde la misma función; nada
  de dos tablas.
- Test de cableado: montar el drawer real con `ABDSegmented` (jsdom, doble del
  `Segmented` compartido) y el `LcdProgrammer` real; 16 valores × 3 perfiles deben
  dar la misma etiqueta en ambos; borrar el `valueResolver` o el display debe
  romper el test.

**Criterio de aceptación.** Para cualquier valor 0..15 y cualquier perfil, el
selector y el eco muestran la misma etiqueta; con 11 en microKORG ambos dicen
1/4; un cambio de opciones o de resolver sin tocar el eco falla.

**Por qué.** Un panel que dice dos cosas distintas del mismo parámetro no es un
problema estético: es la señal que hace desconfiar de todo el editor.

**No duplica.** N3 define la proyección con estado y motivo; S5 la lleva a las dos
superficies. N7 es la unidad del gate; aquí es la etiqueta de la división.

#### S6 — Estado por opción: hardware, exportable o Supersix `[Ambos]`

**Problema.** El selector de MS2000/Advanced ofrece las 16 divisiones y solo al
exportar se descubre que 0..1 y 8..15 no caben en `0x23`. En Advanced, que es el
modo libre, la misma política bloquea 8..15. No hay pista visual ni motivo en la
opción; el usuario elige, guarda y falla después.

**Propuesta.**

- `arpResolutionCapabilities(synthMode)` por valor: `{ selectable, exportable,
  wireByte, state: exact|export_only|supersix_only, reason }` generado desde el
  manifiesto de capacidades (N4/I5), no escrito a mano en la UI.
- El selector pinta la opción con su estado (badge o deshabilitada) y un tooltip
  con el byte `0x23` y los pasos por segundo; el guard de exportación consume la
  misma tabla (P3/P4).
- En Supersix, las divisiones extendidas se marcan `supersix_only` y su
  exportación Korg queda `unsupported` hasta S3; el modo no finge que puede
  escribirlas.

**Criterio de aceptación.** Para los 16 valores × 3 perfiles, el estado que
muestra el selector coincide con el veredicto del guard; ninguna opción
seleccionable produce un bloqueo sorpresa; una tabla distinta entre UI y C++
rompe un test compartido.

**Por qué.** La política de exportación es correcta pero llega tarde: el momento
barato para decir «esto no se puede guardar» es antes de elegir.

**No duplica.** P2/P3 deciden en el borde de exportación; N6 hace el dry-run del
archivo; S6 mueve la capacidad al selector y la comparte con el guard.

#### S7 — Divergencia guardado/efectivo visible y accionable `[Ambos]`

**Problema.** A2 decidió no reescribir el valor guardado al cambiar de perfil: un
patch MS2000 con 1/1 abierto en microKORG suena 1/4 y el selector lo muestra,
pero el APVTS sigue en 11. Nada indica esa diferencia; al guardar la plaza el
C++ escribe 1/4 y al exportar se bloquea. El usuario ve tres resultados para una
sola decisión sin saber por qué.

**Propuesta.**

- En el drawer, junto al selector: `ST 1/1 → 1/4` cuando guardado y efectivo
  difieren, con el estado de N3 y el motivo del perfil.
- Acción explícita «USE 1/4» que escribe el efectivo en el APVTS (gesto normal,
  undo con U1) y, opcionalmente, una preferencia «normalizar al cambiar de
  perfil» con consentimiento (I12), nunca silenciosa.
- El mismo aviso en el eco del LCD y en el informe de guardado/exportación.

**Criterio de aceptación.** Cambiar de MS2000 a microKORG con 11 muestra ambos
valores; la acción deja APVTS, selector, motor y exportación en el mismo valor;
sin acción, nada se reescribe y el bloqueo de exportación nombra el valor
guardado.

**Por qué.** La diferencia invisible es la causa de que el guard parezca
arbitrario; hacerla visible convierte una política en una decisión del usuario.

**No duplica.** A2 fija la política; N3 produce el estado; S7 lo enseña y ofrece
la acción.

#### X10 — Supersix: paleta extendida de divisiones y rate libre `[Supersix]`

**Problema.** Supersix se presenta como libertad total, pero el selector sigue
ofreciendo exactamente las 16 divisiones Korg y la exportación bloquea 8..15.
No hay tresillos ni puntillos fuera de la tabla, ni una tasa libre en ms/Hz, y el
motor no tiene por qué limitarse a esa rejilla.

**Propuesta.**

- Ampliar la paleta solo en Supersix: puntillos (1/4., 1/8.), tresillos no
  presentes, compases irregulares (5/4, 7/8) y una tasa libre en ms o Hz por
  pasos.
- Motor: el reloj del arp acepta un periodo racional/decimal además de la tabla;
  los perfiles fieles siguen entrando por la tabla de 6/16 sin tocar el DSP.
- Exportación: el estado extendido no cabe en `0x58`; hasta S3 se declara
  `unsupported` y no se recorta. Guardado de proyecto con Q5.
- Test de aislamiento (N1): un preset MS2000/microKORG da hash idéntico con la
  paleta extendida activa o inactiva.

**Criterio de aceptación.** El selector de Supersix ofrece las divisiones nuevas
y la tasa libre; el arp las reproduce con el periodo medido; los perfiles fieles
no cambian ni un byte; exportar a Korg un valor extendido devuelve `unsupported`
con motivo.

**Por qué.** Es la libertad que el modo promete y la que el formato Korg no puede
dar; aislada, no compite con la paridad.

**No duplica.** S3 define el formato extendido; X10 define qué puede elegir el
selector y cómo lo reproduce el motor.

#### S8 — Audición del selector (preview del arp) `[Ambos]`

**Problema.** La resolución es una decisión musical, pero se elige leyendo
etiquetas: 1/24, 1/16, 1/12… no dicen cómo suena el patrón a ese paso. Probar
requiere salir del drawer, tocar y volver.

**Propuesta.**

- Botón «AUDITION» en el drawer: mantiene el arp actual (nota sostenida o figura
  del Mod Seq) durante 2–4 compases a la resolución seleccionada, respetando
  gate, swing y tempo; al soltar, para y restaura el estado.
- Sin escribir en el APVTS ni en la plaza; usa el mismo reloj que el motor (N9).
- En el banco, la audición usa el perfil del slot (N5), no el modo vivo.

**Criterio de aceptación.** El preview suena al periodo de la división elegida
(medido en el test de reloj), no altera el patch ni el historial, y se detiene al
soltar o al cerrar el drawer.

**Por qué.** Reduce el ciclo de prueba a un gesto y hace que el selector se elija
por oído, que es como se elige en el hardware.

### 20.4 Orden y regla

**Orden sugerido.** P1 decide la tabla; después R4 (para que el valor guardado no
diverja al recibir MIDI) y S5 (para que las dos superficies digan lo mismo). S6 y
S7 son el mismo sprint: capacidad visible y divergencia visible comparten el
estado de N3. X10 depende de N1 y S3. S8 puede esperar a que el reloj sea único
(N9) para no duplicar temporización.

**Regla.** Nada de esta sección cambia lo que suena en MS2000/microKORG: P1 y R4
son paridad; S5–S7 son presentación y estado; X10 y S8 viven detrás de
`isSupersix()` o no tocan el motor fiel. Si un cambio de selector altera un render
fiel, se rechaza.

---

## 21. Ampliación 2026-11-16 — Motor del arpegiador y hoja de ruta de su paridad

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> §16/§17 deciden el valor de `arpResolution` y su exportación; §20 la superficie
> donde se elige. Aquí se trata **el motor**: orden, fase, apagado de notas,
> temporización y qué control existe en cada perfil.

### 21.1 Lo verificado esta pasada

- **Un paso como máximo por bloque.** `Arpeggiator::processStep(numSamples)`
  acumula muestras y dispara como mucho un paso por llamada; el gate se comprueba
  una vez por bloque. `ArpNoteEvent` no lleva offset y `SynthEngine` aplica los
  eventos al principio del bloque. Con buffer 2048 a 48 kHz, 1/48 a 300 BPM
  (800 muestras/paso) necesita 2,56 pasos por bloque y solo suena uno.
- **`keySync_` es inerte.** El motor llama a `setKeySync(getParam(arpKeySync))`,
  pero el miembro no se lee en `noteOn`, `noteOff` ni `processStep`. `noteOn`
  reinicia la fase siempre que el acorde pasa de vacío a una nota, con Key Sync
  On u Off.
- **`Alt2` puede leer fuera del vector.** Con una nota y rango 1,
  `generatedPattern_.size() == 1`; la rama Alt2 hace
  `patternIndex_ = generatedPattern_.size() - 2` sobre `size_t`, es decir
  `SIZE_MAX`, y el siguiente paso indexa `generatedPattern_[SIZE_MAX]`.
  `setOctaveRange` reconstruye sin recortar `patternIndex_`, y `setType` no
  reconstruye: pasar de Up a Down no invierte el patrón hasta que cambia el acorde.
- **Hay `noteOn` sin `noteOff`.** El gate se mide con `samplesPerStep_` sin swing;
  con swing el paso corto dura la mitad y el siguiente disparo ocurre con la nota
  anterior activa, que se sobrescribe sin apagarse. La rama de máscara pone
  `currentNoteActive_ = false` sin emitir evento. `Trigger` enciende todo el
  acorde pero solo rastrea `generatedPattern_[0]`; el resto no recibe off.
- **El transporte solo reinicia el Mod Seq.** En `isPlaying && !wasHostPlaying_`
  se resetean las filas del secuenciador; el arp conserva su fase. `hostPpqPosition_`
  se guarda y el arp no lo usa.
- **Swing se aplica en los tres perfiles.** `SynthEngine` llama a `setSwing`
  siempre y la UI muestra SWING siempre; el registro lo declara con
  `sysexOffset: null`, el layout nativo escribe el byte 0x24 solo en microKORG y
  `factoryPresets` también. No consta mapeo MS2000.
- **Cobertura actual del arp:** `testArpeggiatorMicroKorgResolution`,
  `testEngineArpResolutionClamp` y `testArpeggiatorSwing` (estadístico, con
  round-trip de `ARP_SWING`). No hay test de orden de tipos, latch, máscara,
  Trigger, Key Sync, propiedad on/off ni tamaño de bloque.

### 21.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **V1** | **Índice de patrón seguro** | Paridad | Lectura fuera del vector alcanzable con una nota, Alt2 y rango 1; es un fallo de seguridad, no de gusto. | Nuevo |
| 2 | **V2** | **Key Sync real** | Paridad | Un control visible que no cambia nada enseña al usuario a desconfiar del resto del panel. | Nuevo |
| 3 | **V3** | **Apagado de nota garantizado** | Paridad | Notas colgadas con gate alto y swing, y acordes de Trigger que no se apagan. | Nuevo |
| 4 | **V4** | **Sample-accurate y catch-up** | Paridad | El tempo del arp cambia con el buffer del DAW; con 2048 el patrón se arrastra. | Nuevo |
| 5 | **V5** | **Fase y transporte del host** | Ambos | El arp no se alinea al empezar a tocar; el PPQ está disponible y no se usa. | Nuevo |
| 6 | **V6** | **Swing por perfil** | Paridad | Los tres perfiles (MS2000, microKORG, Advanced) tienen swing de arpegiador. El MS2000 lo documenta el byte `0x24` en su MIDI Implementation (`0..127 = 0..+100 %, 128..255 = -100..-1 %`); microKORG y Advanced comparten la misma funcionalidad. El control SWING en la UI afecta a los tres perfiles mediante `setSwing` en SynthEngine y WasmBridge. | Actualizado |
| 7 | **V7** | **Latch fiel al soltar** | Paridad | Apagar Latch en directo corta el patrón aunque las teclas sigan pulsadas. | Nuevo |
| 8 | **V8** | **Corpus de eventos del arp** | Ambos | Sin golden, los arreglos de V1–V3 no quedan protegidos y la paridad sigue siendo prosa. | Nuevo |

### 21.3 Fichas

#### V1 — Índice de patrón seguro `[Paridad]`

**Problema.** Tres caminos dejan `patternIndex_` fuera del patrón:
`Alt2` con una nota y rango 1 (`size - 2` sobre `size_t` → `SIZE_MAX`); reducir
`arpRange` mientras suena un Alt (se reconstruye el vector sin tocar el índice);
y `setType(Down)` con notas sostenidas, que no reconstruye y sigue sonando
ascendente hasta el siguiente cambio de acorde.

**Propuesta.**

- `rebuildPattern()` normaliza `patternIndex_` y `patternDirection_` al nuevo
tamaño; `setType` reconstruye cuando el tipo cambia.
- Un helper `currentPatternIndex()` que siempre devuelva un índice válido, usado
  por Up/Down/Alt1/Alt2/Random/Trigger, en vez de aritmética repartida.
- Test de integridad por tipo × tamaño 1..16 × cambios en caliente (rango, tipo,
  notas), ejecutado también bajo ASan en la compilación de tests.

**Criterio de aceptación.** Ningún tipo con una nota y rango 1..4 lee fuera del
vector; Down suena descendente en el mismo paso en que se elige; cambiar rango o
tipo mientras suena no deja índice fuera de rango ni notas colgadas; ASan limpio.

**Por qué.** Es un fallo de memoria alcanzable con un dedo y un valor de rango,
no un caso teórico; y el Down que no cambia hasta soltar es un fallo audible.

**No duplica.** Q2 es saneado NaN/denormal; R2 son fixtures de resolución; V1 es
integridad de índices del arp.

#### V2 — Key Sync real `[Paridad]`

**Problema.** `arpKeySync` está en el registro, en el APVTS, en la UI y en el
layout nativo, y `SynthEngine` lo pasa a `setKeySync`, pero `keySync_` no
interviene en ninguna decisión: `noteOn` reinicia la fase siempre que el acorde
pasa de vacío a una nota. On y Off suenan igual.

**Propuesta.**

- Semántica explícita y por perfil: Off = no reiniciar la fase al cambiar de
  acorde; On = reiniciar en el primer `noteOn` del acorde (documentar si el
  hardware reinicia en cada nota o solo al pasar de vacío).
- Test de tiempos de evento con la misma secuencia MIDI y Key Sync On/Off, no
  solo del setter.

**Criterio de aceptación.** Con Off, añadir o cambiar notas conserva la fase (el
siguiente paso llega en el mismo instante que sin el cambio); con On, el primer
noteOn alinea al paso 0; el parámetro deja de ser inerte y se prueba a través del
motor.

**Por qué.** Un control que no hace nada es peor que un control ausente: el
usuario cree haber cambiado el comportamiento y culpa al resto del motor.

**No duplica.** V5 es la fase respecto al transporte; V2 es la fase respecto a
las notas.

#### V8 — Corpus de eventos y puerta de paridad del arpeggiador [Paridad]

**Problema.** No hay corpus table-driven que cubra todos los tipos × perfiles × rangos × máscara × gate × Key Sync. Sin golden, los arreglos de V1–V3 no quedan protegidos y la paridad es indistinguible del ruido. Un cambio en `rebuildPattern()`, `setType()`, `setOctaveRange()`, `setKeySync()` o en el layout de `0x22`/`0x23`/`0x24` puede romper la paridad sin que la suite lo note.

**Formato del golden de eventos.** Cada entrada es un JSON con: `profile`, `type`, `octaveRange`, `heldNotes`, `rangeSteps`, `keySync`, `gatePercent`, `swingPercent`, `stepMask` (opcional), y `expected` con `patternIndexStart`, `patternDirectionStart`, `firstStepNote`, `latchBehavior`, `keySyncEffect`. Restricciones: `heldNotes` notas MIDI únicas y ordenadas; `rangeSteps` 1..16; `stepMask` longitud 8 para microKOR/Advanced.

**Casos por tipo.** **Up:** `patternIndex_` incrementa 1 cada paso, dirección siempre `true`. **Down:** Igual incremento pero `patternDirection_` queda `false` después de reverse. **Alt1:** Incremento lineal, `patternDirection_` siempre `true`. **Alt2:** Crítico con 1 nota y rangeSteps=1: `patternIndex_ = size - 2` sobre `size_t` → `SIZE_MAX` (fallo sin V1 fix); con fix, clamp a [0, size-1]. **Random:** `rngState_` selecciona nota; `patternIndex_`/`patternDirection_` aún se normalizan. **Trigger:** Enciende todo el acorde; solo rastrea `generatedPattern_[0]` para noteOff.

**Rango.** `octaveRange`: 1..4 (MS2000/microKORG), 1..8 (Advanced). `rangeSteps`: 1..16, efectivo 1..6 para MS2000/microKORG por clamp `0x23`, 1..16 para Advanced. **Golden case por perfil:** MS2000/microKORG: rangeSteps 1..6, máscara 8-step opcional. Advanced: rangeSteps 1..16, máscara 8-step opcional.

**Máscara (stepMask).** `stepMask_[8]`: bit 1 = paso activo, 0 = reposo. Aplica en `processStep()` después de generar la nota: si `stepMaskEnabled_ && !stepMask_[curStep]`, nota no suena pero índice avanza. **Golden case:** `stepMask = [true,true,false,true,false,true,false,false]` con 3 notas: pasos 0,1,3 suenan, paso 2 reposo pero índice avanza.

**Gate.** `gatePercent`: 0..100%, proyecto UI 0..100% desde motor 0..127. Byte `0x22` del SysEx usa 0..100% tanto en MS2000 como microKORG. **Golden case:** `gatePercent = 50` (≈64/127) → display `"50%"`, byte `0x22` = 64, `engineGate() == 64.0` round-trip.

**Swing.** `swingPercent`: -100..+100, factor en `stepDuration`. Paso par: duración normal; impar: 1.5x (o 0.5x si negativo). **Golden case:** `swingPercent = 50` con 2 notas: paso par duración normal, impar 1.5x, siguiente disparo con nota anterior activa still sounding.

**Key Sync.** `keySync_`: Off = conserva fase al cambiar de acorde; On = reinicia en primer `noteOn` del acorde. **Golden case:** Misma secuencia MIDI con Key Sync On/Off: On alinea al paso 0 después de cambiar de acorde; Off mantiene fase persistente.

**Comportamiento por perfil.**

| Feature | MS2000 | microKORG | Advanced |
|---|---|---|---|
| `octaveRange` | 1..4 | 1..4 | 1..8 |
| `rangeSteps` efectivo | 1..6 (clamp 0x23) | 1..6 (clamp 0x23) | 1..16 |
| `stepMask` | No (solo bytes 0x0E/0x0F) | Sí, 8-step rhythm mask | Sí, 8-step rhythm mask |
| `byte 0x22` gate | 0..100% | 0..100% | 0..100% (mismo hardware) |
| `byte 0x23` resolution | 0..5 → 1/24..1/4 | 0..5 → 1/24..1/4 | 0..15 (todas las divisiones) |
| `Key Sync` comportamiento | Inerte (igual que mK) | Inerte | Inerte (pending perfil definición) |

**¿Qué debe fallar con diff legible.**

| Fallo | Descripción | Diff esperado |
|---|---|---|
| **F1** | `Alt2` con 1 nota y rangeSteps=1 lee fuera del vector | `index out of bounds: generatedPattern_.size()=1, patternIndex_=SIZE_MAX` |
| **F2** | `setOctaveRange(1)` mientras suena Alt no recorta `patternIndex_` | `patternIndex_=SIZE_MAX after setOctaveRange from 4 to 1` |
| **F3** | `setType(Down)` con notas sostenidas no reconstruye; suena ascendente hasta cambio de acorde | `patternDirection_ stays true after setType(Down) with 3 held notes` |
| **F4** | `Key Sync Off` no conserva fase al cambiar de acorde | `phase not preserved after allNotesOff→noteOn with keySync=false` |
| **F5** | `stepMask` índice 8+ causa comportamiento indefinido | `stepMask index 8 out of bounds for array of size 8` |
| **F6** | `gatePercent=100` con `swingPercent≠0` deja voces colgadas | `currentNoteActive_ stays true after gate=100% + swing≠0` |
| **F7** | `rangeSteps=16` en microKORG/MS2000 debería estar clampado a 6 | `rangeSteps=16 accepted for microKORG without export guard block` |

**Criterio de aceptación.** Ningún tipo con una nota y rango 1..4 lee fuera del vector; Down suena descendente en el mismo paso en que se elige; cambiar rango o tipo mientras suena no deja índice fuera de rango ni notas colgadas; Key Sync On/Off tiene efecto observable; el gate y swing se comportan según la especificación por perfil; el corpus corre en la suite nativa; un cambio de orden, latch o Trigger falla con diff; cubre 6 tipos × 3 perfiles y los casos de V1–V3; no necesita hardware.

**Por qué.** Convierte la paridad del arp en una propiedad comprobable y protege los arreglos de esta sección. No duplica: V1 es integridad de índices; V2 es Key Sync; V3 es apagado de nota; R2 es resolución; W4 es paridad JS↔C++. V8 es cobertura completa.

**Estado actual.** Sin golden: los arreglos de V1–V3 no quedan protegidos y la paridad sigue siendo prosa. Una vez definido este corpus, los tests de integridad (V1–V3) pueden referenciarlo y ejecutarse contra los tres perfiles bajo ASan.# ABDMS2000 — BRAINSTORM de seguimiento

> **Estado:** documento de ideas. Nada de lo listado aquí se ha empezado.
> **Última revisión:** 2026-11-16 (sección 23: integración de `arpResolution`
> con automatización, controles, banco y Supersix).
> **Ejecución:** `ROADMAP.md` sigue siendo la fuente de verdad de las tareas
> comprometidas. Este archivo evita duplicarlas, explica el porqué y prioriza lo
> que todavía no tiene sitio en el roadmap.

---

## 1. Regla de producto: Supersix no es paridad

- **MS2000 (`synthMode = 0`) y microKORG (`synthMode = 1`)** son modos de
  **paridad**. A nivel de DSP no se cambia su comportamiento sin evidencia
  (MIDI Implementation, manual, emulador o hardware) y sin un test que demuestre
  que el cambio no altera el resultado de los otros modos fieles.
- **Supersix** es el modo libre. Puede añadir voces, ondas, modulación, pasos,
  resoluciones o cualquier extensión creativa. Lo que no puede es filtrar
  comportamiento nuevo hacia MS2000/microKORG.
- En el árbol actual **no existe la cadena `Supersix`**: el perfil libre se llama
  **Advanced** (`synthMode = 2`). En este documento se usa «Supersix» como nombre
  de producto y «Advanced» como nombre actual del código. Renombrarlo es una
  decisión aparte; hasta entonces, cualquier implementación debe hablar de
  `synthMode = 2` y no inventar un cuarto perfil.
- Toda idea de este documento declara su ámbito:
  `[Paridad]`, `[Supersix]` o `[Ambos]`.

Consecuencia práctica: una idea que solo tenga sentido en Supersix **no debe**
resolver un problema de MS2000/microKORG cambiando el DSP fiel. Si el problema
es de paridad, se corrige con evidencia y se prueba contra el original.

---

## 2. Lo que esta revisión ha verificado

No se ha implementado nada. Estas son las comprobaciones que cambian el orden de
las propuestas:

1. **`ROADMAP.md` y la especificación del MS2000 se contradicen.**
   - `DOCS/MS2000_SysEx_Spec.md` (byte `0x23`) documenta
     `0..5 = 1/24, 1/16, 1/12, 1/8, 1/6, 1/4`.
   - `DOCS/ReMS2000-main/ReMS2000.panel` usa un combo de seis valores para
     `cbArpResolution` y randomiza `0..5`.
   - `ROADMAP.md` (revisión A1) afirma que **MS2000 conserva 16**. Esa lectura no
     está sostenida por la evidencia que el propio roadmap cita.
2. **La premisa literal de la propuesta 1 no coincide con el código actual.**
   `arpResolutionOptions` **no** recorta 0 y 1 en MS2000: devuelve los 16 valores;
   el filtro 2..7 se aplica solo a microKORG. El problema real es peor: la UI de
   MS2000 ofrece divisiones que el hardware no tiene y el motor las acepta.
3. **La propuesta 2 ya está resuelta en la UI y en la exportación web.**
   `effectiveArpResolution` recorta al leer (11 → 7 en microKORG) sin reescribir
   el APVTS, y `getArpResolutionExportIssue` bloquea lo no representable. Lo que
   queda es la frontera nativa/automatización (M5), no un clamp dentro del
   drawer.
4. **La propuesta 3 está resuelta en la WebUI y en el host.** `formatArpGateDisplay`
   muestra 0..100 % en MS2000, microKORG y Advanced, y el knob y el eco del LCD
   comparten ese formateador. El registro declara `displayScale` 0..100 % y el
   parámetro nativo usa `withStringFromValueFunction` sin rama por perfil.
5. **La propuesta 4 ya tiene guard.** `getArpResolutionExportIssue` rechaza
   0..1 y 8..15 antes de escribir `0x23`; el bridge emite
   `sysexExportBlocked`. No hay que volver a diseñarlo, salvo para la frontera
   nativa.
6. **La propuesta 6 ya tiene test de códec.** `arpResolutionCodec.test.js`
   cubre 2..7 ↔ 0..5 sobre los golden. Si MS2000 son seis, el test debe exigir
   que 0..1 no sean seleccionables, no solo que el byte se escriba bien.
7. **La propuesta 9 ya existe, pero fija la política equivocada.**
   `testEngineArpResolutionClamp` comprueba 0/11/15 en MS2000 y espera que se
   conserven. Si el oracle confirma seis, hay que cambiar las expectativas, no
   añadir otro test paralelo.
8. **Ya hay una base de perfiles.** `Scripts/hardware_profiles.js` y
   `ARP_RESOLUTION_HARDWARE` existen; el roadmap aplazó una tabla universal por
   prematura. La contradicción de resolución demuestra que ese aplazamiento ya
   no es gratis.

---

## 3. Ranking de valor

El orden combina impacto en fidelidad, riesgo de pérdida de datos y coste de
oportunidad. No es un orden de implementación: varias ideas se solapan y deben
entrar juntas.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **P0 CERRADO** | **MS2000: seis resoluciones, no dieciséis** | Paridad | Resuelta: el `DOCS/MS2000_SysEx_Spec.md:105` documento que `0x23` = 0..5 (seis divisiones: 1/24, 1/16, 1/12, 1/8, 1/6, 1/4). El `WebUI/src/contracts/arpResolution.js` filtra por perfil y `BridgeActions.cpp` bloquea 8..15 para MS2000/microKORG. El motor APVTS usa 0..127 pero el export guard sincroniza a 0x23. Aceptación: fidelidad recuperada; no hay duplicidad con el roadmap A1. | Hecho 2026-11-17 |
| 2 | **N1** | **Perímetro Supersix/paridad con test de aislamiento DSP** | Ambos | Convierte la regla «Supersix libre, fieles intactos» en una prueba que falla si una función nueva se filtra a MS2000/microKORG. | Nuevo |
| 3 | **N2** | **Pipeline único de importación `.syx` + `ImportPlan`** | Ambos | El cambio reciente vive en un solo handler; el BankManager y futuras entradas pueden volver a olvidar el perfil. Un plan único hace imposible esa clase de regresión. | Nuevo |
| 4 | **N3** | **Proyección de perfil observable (sin coerciones silenciosas)** | Paridad | Resolución, gate, timbre, DWGS y Mod Seq se recortan en sitios distintos sin decir qué se perdió. Una proyección única devuelve valor, estado y motivo. | Nuevo |
| 5 | **N4** | **Manifiesto de capacidades por perfil, generado** | Ambos | La regla de resolución está duplicada en JS, `SynthEngine`, `WasmBridge`, `Arpeggiator` y tests. Sin una fuente generada, la próxima regla se implementará otra vez en tres sitios. | Nuevo (promueve la idea 5) |
| 6 | **N5** | **Perfil y procedencia por slot en el banco** | Ambos | El banco es el consumidor real del selector; exportar un slot microKORG con la app en MS2000 no puede depender del modo vivo. Ya está en el punto 7 del roadmap; falta la procedencia. | Roadmap #7 |
| 7 | **N6** | **Diagnóstico y dry-run de import/export** | Ambos | Una trama inválida hoy devuelve `null` sin explicación y un banco puede recortar programas sin que el usuario vea cuáles. | Nuevo |
| 8 | **N7** | **Contrato de unidad del gate** | Paridad | El wire (NRPN/CC 00 0A) es 0..100 %; el motor nativo del APVTS es 0..127 sin transformar; el display web projeta 0..100 % en los tres perfiles mediante `displayScale: { min: 0, max: 127, unit: 'count' }`. El registro declara el unit=`count` y el host proyecta a `%` sin rama por perfil. **Hecha 2026-11-16:** el registro `ParameterRegistry.gen.*` declara `displayScale`. **Pendiente:** test C++ `testEngineArpGateProfileMirror` que confirme el layout nativo: raw 0..127 en MS2000/Advanced, porcentaje en microKORG, y que sin fuente de perfil se queda en crudo. *Hecho 2026-11-17:* fix `Xform::GatePercent` en `fromEngineValue` (`Source/MIDI/MS2000HardwareProgram.h`).
| 9 | **N8** | **Vectores de conformidad JS ↔ C++** | Paridad | Los dos lados comparten fixture, pero no vectores de detección/decodificación/reencode. Un desfase de dos posiciones en `0x23` puede pasar en un lado y no en el otro. | Nuevo |
| 10 | **N9** | **Reloj musical único (arp, Mod Seq, Delay, LFO)** | Ambos | Hay varias tablas de división con etiquetas y pasos por beat duplicados. Unificarlas evita otra discrepancia seis/16 y prepara Supersix. | Nuevo |
| 11 | **N10** | **Ingreso MIDI con guardrails y auditoría** | Paridad | NRPN/CC y la automatización del host no pasan por la UI; pueden escribir valores fuera de perfil sin que nadie lo vea. | Roadmap #5 / M5 |
| 12 | **N11** | **Defaults y corpus de paridad por perfil** | Paridad | El INIT y el gate por defecto pueden no coincidir con el hardware; hoy solo hay un golden por perfil y no se recorren los 128 presets. | Nuevo |
| 13 | **N12** | **Robustez del detector de importación** | Ambos | El detector recorre bytes arbitrarios y un banco `0x4C` se desempaqueta una vez por programa. En archivos grandes puede bloquear la UI. | Nuevo |
| 14 | **N13** | **Tabla de offsets y semántica por perfil, generada** | Ambos | La confusión `0x0C`/`0x0E`/`0x25` ya se ha repetido varias veces en roadmap, código y tests; una tabla canónica generada la hace imposible de reintroducir. | Nuevo (2026-11-16) |
| 15 | **N14** | **Estricto en el códec: 7 bits, longitud exacta, sin bytes de sobra** | Ambos | `unpackKorg7to8` ignora el payload sobrante y acepta bytes ≥ `0x80`; un archivo corrupto se convierte en datos plausibles. | Nuevo (2026-11-16) |
| 16 | **N15** | **Corpus legado de `.syx` de versiones anteriores** | Ambos | Los arreglos de `0x71`, `0x58` y offsets cambian la salida; sin corpus legado, una corrección puede romper los archivos que el usuario ya tiene. | Nuevo (2026-11-16) |
| 17 | **N16** | **Una sola política de nombres al importar** | Ambos | Hoy conviven tres: nombre crudo de 12 B, `getProgramAddress(i)` y `"program_" + i`. El usuario ve etiquetas distintas según la ruta. | Nuevo (2026-11-16) |
| 18 | **B1** | **KBD Octave por programa en la memoria nativa** | Paridad | El bloque nativo de 384 B no tiene hueco para `0x25`: presets y `.abdbank` no conservan el valor por plaza. Ver §12.2. | Nuevo (2026-11-16) |
| 19 | **B2** | **Protocolo de validación con hardware real** | Paridad | Sin checklist ni evidencia, la paridad del banco es una conclusión del código; el emulador disponible es MS2000. Ver §12.2. | Nuevo (2026-11-16) |
| 20 | **B3** | **Pruebas del Bank Manager: banco, captura y persistencia** | Ambos | Los `abdbank*` cubren export e import, no `.abdbank`, captura, recarga ni drag-and-drop. Ver §12.2. | Nuevo (2026-11-16) |
| 21 | **B4** | **Documentación normativa del banco** | Ambos | No hay spec del banco `0x4C` y el README del fixture ya contradice al código en `0x25`. Ver §12.2. | Nuevo (2026-11-16) |
| 22 | **D1** | **Registro de decisiones de paridad (ADR corto)** | Paridad | Las decisiones ya tomadas se reabren porque viven en prosa fechada. Ver §12.2. | Nuevo (2026-11-16) |
| 23 | **D2** | **Changelog de formato con impacto en archivos de usuario** | Ambos | Cada arreglo cambia el significado de un `.syx` antiguo y el usuario no tiene registro. Ver §12.2. | Nuevo (2026-11-16) |
| 24 | **K1** | **Contrato de transposición explícito y probado** | Paridad | El keybed transpone y el MIDI entrante no: hoy solo está en comentarios, sin pruebas. Ver §13.2. | Nuevo (2026-11-16) |
| 25 | **K2** | **Sin CC/NRPN de KBD Octave en el original** | Paridad | El roadmap #5 lo lista como pendiente y la implementación rev. 1.4 no define mensaje para él. Ver §13.2. | Nuevo (2026-11-16) |
| 26 | **K3** | **Un solo dueño del shift y UI que lo muestre** | Ambos | El valor es invisible y dos caminos podrían aplicarlo. Ver §13.2. | Nuevo (2026-11-16) |
| 27 | **K4** | **Vectores de borde del byte con signo** | Ambos | Falta `−1 = 0xFF` y la identidad MS2000 con APVTS distinto del raw. Ver §13.2. | Nuevo (2026-11-16) |
| 28 | **K5** | **Transposición real como libertad de Supersix** | Supersix | Libertad que los modos fieles no pueden tener. Ver §13.2. | Nuevo (2026-11-16) |
| 29 | **S1** | **Prohibido el éxito silencioso en el parser SysEx** | Paridad | `0x41` desconocido y `0x4E` responden éxito sin cambiar nada. Ver §14.2. | Nuevo (2026-11-16) |
| 30 | **S2** | **Política de canal `0x3n` y eco** | Paridad | El eco ya es correcto; falta decidir el filtrado y probarlo. Ver §14.2. | Nuevo (2026-11-16) |
| 31 | **S3** | **Identidad y formato SysEx propios de Supersix** | Supersix | `0x58`/254 B no pueden llevar el estado extendido. Ver §14.2. | Nuevo (2026-11-16) |
| 32 | **S4** | **Matriz de cobertura de funciones por perfil** | Ambos | La cobertura solo se reconstruye leyendo el `if/else`. Ver §14.2. | Nuevo (2026-11-16) |
| 33 | **C4** | **Un solo detector, tres implementaciones** | Ambos | El detector de una línea decide el perfil del motor y no coincide con el C++. Ver §10.2 X4. | Alias de X4 |
| 34 | **C5** | **Precedencia de perfil con motivo y consentimiento** | Ambos | Cuatro fuentes de perfil y un cambio global silencioso al importar. Ver ROADMAP I12. | Alias de I12 |
| 35 | **C3** | **Diferencial C++↔JS sobre presets y golden** | Ambos | Dos implementaciones que nadie compara byte a byte. Ver ROADMAP I7. | Alias de I7 |
| 36 | **C1** | **Gate de artefactos generados (ROM incluido)** | Ambos | 32.512 B duplicados sin comprobación. Ver ROADMAP N18/F3. | Alias de F3/N18 |
| 37 | **C2** | **Matriz de cobertura por capa + gate agregado** | Ambos | La cobertura C++/Web solo se sabe leyendo dos suites. Ver ROADMAP S4/W8. | Alias de S4/W8 |
| 38 | **R4** | **`0x41` con clamp de perfil para `arpResolution`** | Paridad | Guarda 10, suena 7 y bloquea la exportación. Ver §16.2. | Nuevo (2026-11-16) |
| 39 | **R3** | **`0x23` fuera de rango y fin del recorte silencioso** | Ambos | `0x23 = 9` se convierte en 1/4 sin aviso. Ver §16.2. | Nuevo (2026-11-16) |
| 40 | **R2** | **Matriz de fixtures y `expectedParams`** | Ambos | Las expectativas semánticas viven en el código, no en el manifiesto. Ver §16.2. | Nuevo (2026-11-16) |
| 41 | **R1** | **Paridad de comportamiento del WASM** | Ambos | La tercera capa no tiene prueba de clamp. Ver §22.3 W4. | Alias de W4 |
| 42 | **P1** | **Resolver 6 vs 16 en MS2000 y alinear las capas** | Paridad | El repo se contradice y el DSP del MS2000 usa divisiones no representables. Ver §17.3. | Nuevo (2026-11-16) |
| 43 | **P3** | **Guard en el borde nativo (C++)** | Ambos | El JS bloquea y el C++ recorta: dos resultados para la misma acción. Ver §17.3. Hecho 2026-11-16: `arpResolutionExportIssue` en `BridgeActions` bloquea programa y banco, con test C++. | Hecho (2026-11-16) |
| 44 | **P2** | **Política de banco: un slot no representable** | Ambos | El guard de banco usa el valor vivo, no el de cada plaza. Ver §17.3. Parcial 2026-11-16: `buildSyxFile` bloquea el fichero entero si un raw trae `0x23 > 5`, pero la política por slot y el traslado al origen compartido siguen abiertos (ver B5). | Parcial (2026-11-16) |
| 45 | **P4** | **Código de error estable para bloquear/recortar** | Ambos | UI e informe dependen de una frase en inglés. Ver §17.3. | Nuevo (2026-11-16) |
| 46 | **Q1** | **Matriz de sample rate del motor (44.1/48/96)** | Paridad | 96 kHz es la tasa menos probada y los coeficientes deben ser invariantes. Ver §18.3. | Nuevo (2026-11-16) |
| 47 | **Q2** | **Saneado numérico y test de extremos** | Paridad | Sin guardas de NaN/denormal en `Source/Core`. Ver §18.3. | Nuevo (2026-11-16) |
| 48 | **Q3** | **Mapa de confianza de fidelidad por módulo** | Paridad | «Fiel» sin distinguir medido/derivado/supuesto no es verificable. Ver §18.3. | Nuevo (2026-11-16) |
| 49 | **Q4** | **Render determinista + CPU como puerta** | Ambos | El benchmark existe pero no bloquea y no hay test de repetición. Ver §18.3. | Nuevo (2026-11-16) |
| 50 | **Q5** | **Versión del estado del plugin y migración** | Ambos | El proyecto del DAW no tiene versión ni compatibilidad probada. Ver §18.3. | Nuevo (2026-11-16) |
| 51 | **B5** | **Un solo BankManager: eliminar el fork `WebUI/abdbank`** | Ambos | El guard del banco se añadió a mano en la copia sincronizada; el origen compartido queda atrás y cada edición agranda la deriva. Ver §19.3. | Nuevo (2026-11-16) |
| 52 | **N17** | **Un solo productor de `.syx` y test de perímetro** | Ambos | El bypass de esta sesión no fue un bug de una función, sino de tener cuatro productores con guardas distintas. P3 cierra el C++ actual, no la clase de regresión. Ver §19.3. | Nuevo (2026-11-16) |
| 53 | **Q6** | **Puerta de RT-safety del audio thread** | Ambos | No hay prueba que impida una allocación, un lock o un log dentro de `processBlock`; es la causa típica de clics que ninguna suite detecta. Ver §19.3. | Nuevo (2026-11-16) |
| 54 | **T1** | **E2E del plugin empaquetado (WebView2) en host real** | Ambos | El cableado del bridge solo se prueba con mocks y regex; una regresión en el plugin real no la ve ninguna suite. Ver §19.3. | Nuevo (2026-11-16) |
| 55 | **N18** | **Preflight de artefactos generados y error accionable** | Ambos | En este checkout falta `modelContracts.gen.js` y dos tests fallan en aislamiento con un `TypeError` que no dice qué regenerar. Ver §19.3. | Nuevo (2026-11-16) |
| 56 | **X8** | **MPE y microtuning en Supersix** | Supersix | Es la libertad de producto con más valor añadido y no existe en los perfiles fieles; debe nacer aislada por N1. Ver §19.3. | Nuevo (2026-11-16) |
| 57 | **X9** | **Oversampling opcional en Supersix** | Supersix | El alias de los osciladores VA se puede reducir sin tocar la fidelidad (OFF en MS2000/microKORG) y con latencia declarada. Ver §19.3. | Nuevo (2026-11-16) |
| 58 | **N19** | **Contrato y hardening del bridge WebView2** | Ambos | `handleJsEvent` ejecuta acciones privilegiadas (updater, ficheros) sin esquema, tamaño ni origen declarados. Ver §19.3. | Nuevo (2026-11-16) |
| 59 | **U1** | **Undo/redo de edición en la WebUI** | Ambos | Editar es destructivo hasta el WRITE y solo existe COMPARE A/B; un arrastre accidental no se puede deshacer. Ver §19.3. | Nuevo (2026-11-16) |
| 60 | **U2** | **Puerta de accesibilidad y teclado** | Ambos | La UI imita un panel físico con controles propios; sin gate, el foco y las etiquetas se rompen sin que nadie lo note. Ver §19.3. | Nuevo (2026-11-16) |
| 61 | **S5** | **Un formateador de resolución por perfil para selector y eco LCD** | Ambos | El selector muestra 1/4 y el eco del LCD puede escribir 1/1 para el mismo valor guardado. Ver §20.3. | Nuevo (2026-11-16) |
| 62 | **S6** | **Estado por opción: hardware, exportable o Supersix** | Ambos | El selector ofrece valores que la exportación bloquea después; el aviso llega tarde. Ver §20.3. | Nuevo (2026-11-16) |
| 63 | **S7** | **Divergencia guardado/efectivo visible y accionable** | Ambos | A2 conserva el valor guardado; hoy no hay forma de ver que el patch dice 1/1 y suena 1/4. Ver §20.3. | Nuevo (2026-11-16) |
| 64 | **X10** | **Supersix: paleta extendida de divisiones y rate libre** | Supersix | El modo libre sigue limitado a las 16 divisiones del Korg y no puede exportarlas. Ver §20.3. | Nuevo (2026-11-16) |
| 65 | **S8** | **Audición del selector (preview del arp)** | Ambos | La resolución es una decisión musical y hoy solo se elige por etiqueta. Ver §20.3. | Nuevo (2026-11-16) |
| 66 | **V1** | **Índice de patrón seguro (Alt2 de una nota, rango y tipo en caliente)** | Paridad | `Alt2` con una nota y rango 1 calcula `size - 2` sobre `size_t`: lectura fuera del vector. Ver §21.3. | Nuevo (2026-11-16) |
| 67 | **V2** | **Key Sync real: el parámetro hoy no se lee** | Paridad | `arpKeySync` existe en UI, APVTS y layout nativo, pero `keySync_` no interviene en el disparo. Ver §21.3. | Nuevo (2026-11-16) |
| 68 | **V3** | **Apagado de nota garantizado (gate, swing, rest y Trigger)** | Paridad | Hay caminos que encienden una nota sin emitir su `noteOff`; con gate 100 % y swing quedan voces colgadas. Ver §21.3. | Nuevo (2026-11-16) |
| 69 | **V4** | **Programación sample-accurate y catch-up por bloque** | Paridad | Un paso por bloque y eventos al inicio del buffer: el tempo del arp depende del tamaño de bloque. Ver §21.3. | Nuevo (2026-11-16) |
| 70 | **V5** | **Fase y transporte del host** | Ambos | Al arrancar el transporte se reinicia el Mod Seq y no el arp; el PPQ se guarda y no se usa. Ver §21.3. | Nuevo (2026-11-16) |
| 71 | **V6** | **Auditoría de Swing por perfil** | Paridad | `arpSwing` se aplica en los tres perfiles pero solo microKORG tiene byte nativo; falta decidir si MS2000 lo tiene. Ver §21.3. | Nuevo (2026-11-16) |
| 72 | **V7** | **Latch fiel al soltar** | Paridad | Apagar Latch con teclas pulsadas borra el patrón en vez de dejar de retener. Ver §21.3. | Nuevo (2026-11-16) |
| 73 | **V8** | **Corpus de eventos y puerta de paridad del arp** | Ambos | No hay golden de orden, latch, máscara ni Trigger; V1–V3 podrían volver sin que la suite lo note. Ver §21.3. | Nuevo (2026-11-16) |
| 74 | **W1** | **Matriz de conformidad 16×3 generada y compartida** | Ambos | La regla vive en cinco implementaciones y cada suite prueba una parte distinta. Ver §22.3. | Nuevo (2026-11-16) |
| 75 | **W2** | **Matriz de transiciones de perfil 3×3** | Paridad | El motor C++ no prueba microKORG→Advanced y el WASM tiene una restauración propia sin test. Ver §22.3. | Nuevo (2026-11-16) |
| 76 | **W3** | **Guard nativo completo 16×3 y hex dump** | Paridad | El test nativo solo cubre Advanced con 11; MS2000, microKORG heredado y el volcado hex no se ejercitan. Ver §22.3. | Nuevo (2026-11-16) |
| 77 | **W4** | **Paridad SynthEngine ↔ WasmBridge** | Ambos | `arpResolutionRaw_` y el recorte del perfil están duplicados; ninguna prueba ejecuta la ruta WASM. Ver §22.3. | Nuevo (2026-11-16) |
| 78 | **W5** | **Códec e importación de 0x23 fuera de rango** | Paridad | `min(raw,5)` convierte un byte inválido en 1/4 sin avisar y la reexportación lo reescribe. Ver §22.3. | Nuevo (2026-11-16) |
| 79 | **W6** | **Recall de estado y preset con valor fuera de rejilla** | Ambos | A2 conserva el crudo, pero no hay prueba de guardar/cargar un proyecto con 11 y cambiar de perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 80 | **W7** | **Invariantes de randomizer, factory y presets por perfil** | Ambos | El randomizer comparte rejilla, pero nada afirma que lo generado sea exportable en cada perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 81 | **W8** | **Mapa de cobertura y puerta de CI** | Ambos | La cobertura está repartida en ocho ficheros sin una vista única de comportamiento × perfil. Ver §22.3. | Nuevo (2026-11-16) |
| 82 | **Y1** | **Cambio de resolución sin salto de fase** | Paridad | `setSyncResolution` recalcula la duración y deja el contador: el paso siguiente llega antes o tarde. Ver §23.3. | Nuevo (2026-11-16) |
| 83 | **Y2** | **Dominio de automatización y valor efectivo** | Ambos | El host escribe 0..15 sin pasar por la UI; el motor recorta su copia y el lane sigue diciendo 1/1. Ver §23.3. | Nuevo (2026-11-16) |
| 84 | **Y3** | **Etiquetas por perfil generadas en el registro** | Ambos | Cada consumidor filtra o indexa la misma lista de 16 a su manera. Ver §23.3. | Nuevo (2026-11-16) |
| 85 | **Y4** | **Paso por encoder/teclado sobre la rejilla del perfil** | Ambos | El selector no tiene paso ni salto: flechas y encoder pueden caer en valores no representables. Ver §23.3. | Nuevo (2026-11-16) |
| 86 | **Y5** | **Perfil de la plaza como autoridad del guard** | Paridad | El guard usa el modo vivo; una plaza con otro perfil se exporta con el veredicto equivocado. Ver §23.3. | Nuevo (2026-11-16) |
| 87 | **Y6** | **Supersix: rate modulable y por paso** | Supersix | La resolución es estática incluso en el modo libre; X10 amplía la paleta, no la modulación. Ver §23.3. | Nuevo (2026-11-16) |

---

## 4. Fichas de las ideas

### P0 — MS2000: seis resoluciones, no dieciséis `[Paridad]`

**Problema.** La decisión A1 del roadmap afirma 16 para MS2000, pero la
especificación y ReMS2000 documentan seis. El código actual hace lo peor de los
dos mundos: la UI de MS2000 ofrece 0..15 y el DSP los acepta; la exportación
bloquea 0..1 y 8..15, así que el usuario puede preparar un sonido que luego no
puede guardar.

**Evidencia que hay que resolver antes de tocar código.**

1. `DOCS/MS2000_SysEx_Spec.md:105`: `0x23` = 0..5.
2. `DOCS/ReMS2000-main/ReMS2000.panel` (`cbArpResolution`): combo de seis
   valores; el randomizador usa 0..5.
3. `ROADMAP.md`, revisión A1: afirma 16. La cita no sostiene esa conclusión.
4. `WebUI/src/contracts/arpResolution.js`: MS2000 y Advanced reciben los 16.
5. `Source/Core/SynthEngine.cpp:660-662`: solo microKORG recorta.
6. `Source/Wasm/WasmBridge.cpp:395 y 502`: solo microKORG recorta.
7. `Source/DSP/Sequencer/Arpeggiator.cpp:99-106`: solo microKORG recorta.
8. `Source/Tests/DSPCoreTests.cpp:4700-4713`: fija 16 para MS2000.

**Recomendación.** Fijar **seis** para MS2000. La carga de la prueba está en
quien defienda 16: la spec y ReMS2000 coinciden en 0..5. El oracle sirve para
confirmar y documentar la decisión, no para mantener indefinidamente una
ambigüedad que ya afecta a la UI y a la exportación.

**Oracle propuesto (sin implementar).** Ejecutar un programa con `0x23 = 6..15`
en el emulador MS2000 (`ms2000_emulator.exe`) y observar el periodo del arp o el
valor que devuelve el dump. Si el emulador no está disponible, usar hardware o la
MIDI Implementation oficial. Guardar el resultado en `DOCS/MS2000_SysEx_Spec.md`
con la fecha y la fuente. La decisión no debe quedar en «un documento dice X y el
roadmap dice Y».

**Si el oracle confirma seis.**

- `ARP_RESOLUTION_HARDWARE` deja de ser un único 2..7 y pasa a ser una máscara
  por perfil.
- `arpResolutionOptions` filtra también MS2000; la UI no debe ofrecer 0..1 ni
  8..15.
- `clampArpResolution` se aplica a MS2000 y microKORG; Supersix conserva 0..15.
- `SynthEngine`, `WasmBridge` y `Arpeggiator` dejan de usar
  `synthMode == 1` como sinónimo de «hardware de seis»; el perfil debe llevar
  la capacidad.
- `testEngineArpResolutionClamp` cambia sus expectativas: MS2000 0 → 2, 11 → 7,
  15 → 7; Advanced conserva 0/11/15.
- El guard de exportación sigue siendo 2..7; si la UI ya no ofrece el resto, el
  guard pasa a ser una defensa de frontera, no la única barrera.
- `arpResolutionCodec.test.js` sigue cubriendo 2..7 ↔ 0..5 y añade que 0..1 no
  son seleccionables en MS2000.

**Criterio de aceptación.** Selector, APVTS, motor nativo, WASM, SysEx, NRPN y
tests dicen lo mismo para los tres perfiles. Ningún camino de MS2000 acepta
0..1 ni 8..15; ninguno de Supersix los recorta.

**Por qué es la primera.** No es una preferencia de UI: es fidelidad de hardware
y elimina la contradicción que hoy contamina roadmap, tests y exportación.

---

### N1 — Perímetro Supersix/paridad con test de aislamiento DSP `[Ambos]`

**Problema.** Las condiciones `synthMode ==` están repartidas por `SynthEngine`,
`WasmBridge`, `Arpeggiator`, `VoiceManager`, `SynthProfile` y la UI. Una función
nueva de Supersix puede activarse por accidente en MS2000/microKORG, y no hay
ninguna prueba que compare el render fiel con las extensiones apagadas.

**Propuesta.**

- Definir una lista explícita de capacidades exclusivas de Supersix: 32 voces,
  512 DWGS, 8 slots de Virtual Patch, Mod Seq extendido y divisiones 0..15.
  La máscara de 8 pasos **no** es exclusiva: microKORG también la tiene. La
  lista debe vivir en el manifiesto de N4, no en prosa.
- Añadir `RenderParityGuardTests` (C++ y/o WASM):
  - renderizar el mismo MIDI y los mismos parámetros en `synthMode = 0` y `1`;
  - repetir con cada capacidad Supersix en su valor extremo (por ejemplo,
    `osc1DwgsWave = 511`, `modSeqOn = 1` y 8 slots de Virtual Patch);
  - comparar muestra a muestra o hash contra el render base.
- Añadir el mismo guard a la frontera SysEx/NRPN: un `0x41` o un CC que activa
  una capacidad Supersix no debe cambiar el estado audible de MS2000/microKORG.
- Regla de revisión: un nuevo `if (synthMode == 2)` en DSP debe venir con un test
  que demuestre que 0/1 no cambian.

**Criterio de aceptación.** Si una extensión exclusiva de Supersix se filtra a
un modo fiel, el test falla con el parámetro y la muestra exactos. El render de
MS2000 y microKORG es idéntico con esas extensiones en cualquier valor. Las
capacidades compartidas (por ejemplo, la máscara de 8 pasos de microKORG) se
prueban aparte y no entran en este guard.

**Por qué.** Es la formulación ejecutable de la regla del usuario. Sin este
guard, cada feature de Supersix es una oportunidad de romper la paridad.

---

### N2 — Pipeline único de importación `.syx` + `ImportPlan` `[Ambos]`

**Problema.** La detección de perfil reciente vive en
`triggerSysexFileInput` (`WebUI/src/app.js`). El BankManager tiene su propio
importador (`WebUI/abdbank`, artefacto sincronizado) y el menú nativo, el
drag-and-drop o una futura entrada pueden importar sin pasar por esa detección.
Además, el cambio de perfil ocurre sin explicar al usuario que toda la UI va a
cambiar de personalidad.

**Propuesta.**

- Extraer una función pura `planKorgImport(bytes, activeProfile)` que devuelva:

```js
{
  frames: [{ modelId, function, profile, programCount, valid, reason }],
  detectedProfile,          // 0 | 1 | null
  requiresProfileSwitch,    // bool
  targetProfile,            // 0 | 1 | 2
  mixedProfiles,            // bool
  ambiguous,                // 0x58 sin marca suficiente
  warnings: [{ code, frameIndex, message }],
  programs: [...],          // programas normalizados, si aplica
  reencodePolicy            // 'preserve-raw' | 'convert' | 'reject'
}
```

- Un único `applyImportPlan` en el bridge decide: importar, cambiar perfil y
  importar, o rechazar con motivo. Todos los entry points lo usan.
- Si hay cambio de perfil, mostrar un aviso con acción: «Se detectó microKORG;
  cambiar el perfil e importar» / «Cancelar». Para `0x71` (inequívoco) puede ser
  automático con aviso; para `0x58` ambiguo, preguntar.
- Si el archivo mezcla perfiles, no elegir uno en silencio: rechazar o pedir
  selección por programa/banco.
- Implementar el contrato en el origen compartido del BankManager, no editando
  a mano `WebUI/abdbank` (AGENTS.md).

**Criterio de aceptación.** Archivo individual, drag-and-drop, menú nativo,
BankManager y cualquier entrada futura comparten el mismo plan y los mismos
tests. Ningún import cambia el perfil sin un aviso o una regla explícita. Un
`.syx` malformado devuelve un motivo, no un `null` silencioso.

**Por qué.** El cambio actual resuelve el caso principal, pero deja la misma
trampa para el siguiente importador. Un plan único convierte «el llamador no se
acordó» en un error imposible de compilar/probar.

---

### N3 — Proyección de perfil observable (sin coerciones silenciosas) `[Paridad]`

**Problema.** `effectiveArpResolution`, `effectiveTimbreMode`,
`effectiveDwgsWave` y `effectiveModSeqOn` devuelven un valor, pero no dicen si
se recortó, se tradujo o se ignoró. El usuario guarda 1/1, entra en microKORG,
oye 1/4 y no sabe si el preset cambió. Lo mismo ocurre con el gate, el Split o
las 512 ondas.

**Propuesta.**

- Introducir una proyección pura:

```js
projectParam('arpResolution', 11, 1)
// { value: 7, stored: 11, status: 'clamped',
//   reason: 'microKORG 0x23 = 0..5', wireValue: 5 }
```

Estados mínimos: `exact`, `clamped`, `translated`, `ignored`, `blocked`.

- La UI, el LCD, la exportación, el bridge y el ingreso MIDI consumen el mismo
  resultado. El valor guardado no se reescribe salvo en una transición de perfil
  deliberada.
- Un `status !== 'exact'` se puede mostrar como badge, aviso de LCD o entrada en
  el informe de import/export (N6). En Supersix no se recorta por diseño; en
  MS2000/microKORG la coerción es legítima, pero debe ser visible.

**Criterio de aceptación.** Los casos 11 → 7, Split → Layer, Mod Seq → off,
DWGS 200 → 63 y gate 127 → 100 % devuelven el mismo objeto en UI y en tests.
Exportar un valor `blocked` no escribe bytes; exportar uno `clamped` avisa antes.

**Por qué.** Centraliza las reglas que hoy están en funciones `effective*`
separadas y convierte la pérdida de datos silenciosa en una decisión visible.

---

### N4 — Manifiesto de capacidades por perfil, generado `[Ambos]`

**Problema.** Una misma regla se implementa en JS, `SynthEngine`, `WasmBridge`,
`Arpeggiator`, `SysExManager` y tests. La resolución 6/16 es el caso actual; el
gate, DWGS, timbre y Mod Seq tienen el mismo patrón. `Scripts/hardware_profiles.js`
ya existe, pero solo cubre una parte y el roadmap aplazó ampliarlo.

**Propuesta.**

- Convertir `Scripts/hardware_profiles.js` en la tabla canónica de capacidades:

```js
ms2000:   { parity: true,  arp: { min: 2, max: 7, wireMin: 0, wireMax: 5 },
            gate: { wire: 'percent', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'split', 'layer', 'vocoder'],
            dwgsMax: 63, modSeq: true, vocoderBands: 16, voices: 4 },
microkorg:{ parity: true,  arp: { min: 2, max: 7, wireMin: 0, wireMax: 5 },
            gate: { wire: 'percent', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'layer', 'vocoder'],
            dwgsMax: 63, modSeq: false, vocoderBands: 8, voices: 4 },
supersix: { parity: false, arp: { min: 0, max: 15 },
            gate: { wire: 'internal', engine: [0, 127], display: 'percent' },
            timbre: ['single', 'split', 'layer', 'vocoder'],
            dwgsMax: 511, modSeq: true, vocoderBands: 16, voices: 32 }
```

- Generar `ProfileCapabilities.gen.js` y `.gen.h` desde ese manifiesto, igual
  que ya se hace con `ARP_RESOLUTION_HARDWARE`.
- Añadir un `--check` de CI que falle si los artefactos no coinciden.
- Sustituir las comparaciones `synthMode == 1/2` de capacidades por consultas a
  la tabla. Las condiciones de *transición* (apagar Mod Seq, etc.) pueden seguir
  siendo código, pero deben documentarse aparte.

**Criterio de aceptación.** Cambiar una capacidad se hace en un solo archivo y
se propaga a JS/C++/tests. No queda ningún literal 6/16/63/511/8/16 duplicado
fuera de la tabla y de los fixtures.

**Por qué.** Es la cura de la enfermedad, no del síntoma. Sin ella, P0 se
arreglará en un sitio y volverá a desalinearse en el siguiente perfil.

---

### N5 — Perfil y procedencia por slot en el banco `[Ambos]`

**Problema.** El banco guarda `modelId`, pero el patch no guarda el perfil con el
que fue creado. El export del banco usa `rawData`/contratos y no lleva el perfil
del slot; el clamp depende del modo vivo de la UI. Un slot creado en Supersix
con 1/1 puede exportarse dentro de un banco microKORG y convertirse en 1/4.

**Propuesta.**

- Añadir al slot: `profile`, `modelId`, `sourceFunction` (`0x40`/`0x4C`),
  `sourceHash`, `detectedBy` (`header`/`pattern`/`user`).
- El contrato compartido del BankManager expone y conserva ese perfil; el
  export elige el códec por slot, no por el `synthMode` global.
- Al importar un banco, conservar la procedencia y mostrar un resumen por slot.
- Migrar los bancos existentes con un valor por defecto explícito (`ms2000` si
  no hay marca), sin reescribir `rawData`.

**Criterio de aceptación.** Exportar un slot microKORG con la app en MS2000
conserva sus bytes y su perfil; reimportarlo lo devuelve al mismo perfil. Un
slot sin perfil no se exporta a ciegas. El banco MS2000 queda byte a byte igual.

**Por qué.** El banco es el consumidor real del selector; sin perfil por slot,
la fidelidad depende de que el usuario recuerde en qué modo abrió la app.

---

### N6 — Diagnóstico y dry-run de import/export `[Ambos]`

**Problema.** `decodeKorgProgramDump` devuelve `null` para una trama truncada,
sin motivo. El guard de exportación emite un aviso genérico. Un banco puede
mostrar 128 slots y exportar solo algunos sin que el usuario vea el diff.

**Propuesta.**

- `ImportReport` y `ExportReport` con:
  - frames válidos/inválidos y motivo (`sin F7`, tamaño, modelo, función,
    payload > 0x7F, perfil ambiguo);
  - perfil detectado y perfil activo;
  - parámetros `clamped`/`ignored` (reutiliza N3);
  - bytes que cambiarían y hash del resultado.
- Un modo «dry-run» calcula el `.syx` de salida sin escribir ni enviar.
- En import de un programa válido, el informe puede ser un toast; en banco,
  archivo mixto o cambio de perfil, abrir una revisión antes de aplicar.
- En export, mostrar «se bloquearán N programas» y permitir cancelar.

**Criterio de aceptación.** Un archivo malformado explica por qué no se importó.
Un banco muestra exactamente qué slots se exportan, se bloquean o se recortan.
El dry-run produce el mismo hash que el export real.

**Por qué.** La fidelidad no sirve si el usuario no puede saber qué se perdió.
Además, convierte N2/N3 en algo visible y depurable.

---

### N7 — Contrato de unidad del gate `[Paridad]`

**Problema.** Hay tres representaciones: el wire `0x22` (0..100 %), el
APVTS/motor (0..127) y el display web (0..100 % en los tres perfiles). El nativo
no declaraba unidad y el host mostraba el valor crudo, así que el mismo valor se
leía distinto en host y web. **Resuelto 2026-11-16:** el registro declara
`displayScale` y el parámetro nativo proyecta el texto a 0..100 % sin cambiar el
APVTS; el formateador web ya no tiene rama por perfil.

**Propuesta.**

- Declarar en el registro `unit: 'percent'`, `wireRange: [0, 100]`,
  `engineRange: [0, 127]`, `display: 'raw' | 'percent'` por perfil.
- Una única `GateProjection` con `wirePercent`, `engineValue` y `displayValue`.
- Aplicarla en el códec, `MS2000HardwareProgram`, `MIDIMap`, el parámetro nativo
  (string de host) y la UI.
- MS2000 muestra `0..100 %` (la spec del wire), aunque el motor conserve
  `0..127` como resolución interna.
- Tests de frontera `0/50/80/100/127` en ambos perfiles, incluido el default
  declarado (100) y el INIT (`0x22 = 80 %` → `102/127`).

**Criterio de aceptación.** El mismo gate se lee con la misma unidad en host,
web, LCD y dump; el wire nunca sale de 0..100; el default está documentado y
probado. No quedan conversiones `*127/100` ad hoc.

**Por qué.** Es la propuesta 3 llevada hasta el final: no basta con que el knob
y el LCD coincidan si el host sigue mostrando otro número.

---

### N8 — Vectores de conformidad JS ↔ C++ `[Paridad]`

**Problema.** Los tests JS y C++ comparten fixtures, pero no una lista de
vectores esperados. Un cambio en el desempaquetado 7→8 o en la inferencia de
perfil puede pasar en un lado y no en el otro; el golden de 297 B solo cubre un
programa.

**Propuesta.**

- `fixtures/sysex/conformance/*.json` con:
  - `frameHex`, `modelId`, `function`, `profile`, `activeProfile`;
  - `raw254` esperado, `params` clave, `encoded254` esperado;
  - `detectedProfile`, `error` esperado.
- Casos: `0x40` MS2000/microKORG, `0x4C` banco, `0x71`, `0x58` ambiguo,
  truncado, sin `F7`, payload > 0x7F, tamaño 288/291/297, `0x23` 0..5/0..15.
- Generarlos desde una fuente independiente (golden/manual), no desde el
  decoder que se quiere probar. El test de ambos lados consume el mismo JSON.
- Hash de los vectores en CI para detectar cambios accidentales.

**Criterio de aceptación.** El mismo vector pasa en Vitest y en `DSPCoreTests`.
Un cambio de bytes en un lado falla en el otro con el caso exacto.

**Por qué.** Es barato y cierra la clase de bug que motivó el detector actual:
dos implementaciones que se parecen pero no son la misma.

---

### N9 — Reloj musical único `[Ambos]`

**Problema.** Arp usa 16/6 divisiones, Mod Seq 16, Delay Sync 15 y LFO Sync
Note otra tabla. Las etiquetas, los pasos por beat y los índices de wire se
repiten; un cambio en una tabla puede desincronizar el motor y el display.

**Propuesta.**

- Un `ClockDivision` canónico: id, etiqueta, `stepsPerBeat`, índice de wire por
  perfil, disponibilidad (`ms2000`/`microkorg`/`supersix`).
- `projectDivision(divisionId, profile)` con la misma semántica de N3.
- Usarlo en arp, Mod Seq, Delay y LFO; Supersix puede exponer la rejilla
  completa sin tocar las tablas fieles.
- Test de tiempos: misma división → mismo `samplesPerStep` en todos los
  consumidores.

**Criterio de aceptación.** Una sola tabla; ningún `1/24`/`1/16`/`1/4` duplicado
en constantes de UI y DSP. Cambiar una división se hace una vez.

**Por qué.** La resolución del arp no es un caso aislado: es el primer síntoma
de un vocabulario rítmico duplicado. Unificarlo evita el siguiente.

---

### N10 — Ingreso MIDI con guardrails y auditoría `[Paridad]`

**Problema.** NRPN/CC, la automatización del host y el bridge pueden escribir
`arpResolution`, `osc1DwgsWave`, `timbreMode` o `modSeqOn` sin pasar por la UI.
El mapa ya distingue perfiles y omite el `0,9` de `arpLastStep` en el microKORG
original; quedan las demás diferencias de mapa y el gate ya usa la escala 0..100 % compartida.

**Propuesta.**

- `sanitizeForProfile(paramId, value, profile)` en `MIDIMap`/`BridgeActions`,
  construido sobre N3/N4.
- Tabla NRPN/CC por perfil; `0,9` ya está retirado del microKORG original. Completar las diferencias restantes de Mod Seq/vocoder/KBD Octave.
- Registrar cada coerción (`MidiCoercion`) en telemetría con perfil, parámetro,
  valor recibido y valor aplicado.
- Test de límites 0/1/15/127 para MS2000, microKORG y Supersix.

**Criterio de aceptación.** Ningún mensaje MIDI deja el APVTS en un valor
inválido para el perfil. El DAW ve el mismo comportamiento que la UI y las
coerciones quedan auditadas.

**Por qué.** La UI no es la única frontera; si el guard solo vive allí, un DAW
puede reproducir el bug de resolución sin abrir el drawer.

---

### N11 — Defaults y corpus de paridad por perfil `[Paridad]`

**Problema.** El INIT y el gate por defecto pueden no coincidir con el hardware:
el registro declara `100` como default y el INIT usa `0x22 = 80 %` → `102/127`.
Solo hay un golden por perfil y no se recorren los 128 presets de fábrica en un
round-trip completo.

**Propuesta.**

- Definir un INIT por perfil (`ms2000`, `microkorg`, `supersix`) con gate,
  resolución, timbre y arp coherentes.
- Test de corpus: los 128 presets de fábrica de MS2000 pasan por
  decode → encode → decode y conservan bytes modelados, no modelados y
  centinelas.
- Añadir un golden de render por perfil fiel, con el mismo MIDI y los mismos
  parámetros, para detectar deriva DSP.
- Documentar qué defaults son de hardware y cuáles son de producto.

**Criterio de aceptación.** Todos los presets hacen round-trip sin pérdida;
los defaults de MS2000/microKORG están justificados contra el hardware; Supersix
puede tener defaults propios.

**Por qué.** El corpus es la red de seguridad que falta: un solo golden no
demuestra que el códec sirva para 128 programas.

---

### N12 — Robustez del detector de importación `[Ambos]`

**Problema.** `detectKorgProgramProfile` recorre el archivo byte a byte y, para
un banco `0x4C`, llama a `decodeKorgProgramDump` por cada índice; cada llamada
vuelve a desempaquetar el banco completo. En un archivo grande o un banco de
128 programas esto es trabajo repetido y puede bloquear la UI.

**Propuesta.**

- Un splitter de tramas de una pasada y un decode de banco cacheado por frame.
- Límites de tamaño/número de tramas y cancelación/progreso para archivos
  grandes.
- Tests de rendimiento con 128 programas y con un archivo de varios MB.
- Devolver el mismo `ImportPlan` de N2, no una API paralela.

**Criterio de aceptación.** Un banco de 128 programas se analiza una sola vez
por frame; la UI sigue respondiendo; un archivo patológico se rechaza con
motivo, no congela la app.

**Por qué.** Es una deuda del cambio reciente y una defensa básica de UX; no
cambia el sonido, pero evita que una importación legítima parezca un cuelgue.

---

## 5. Las nueve propuestas originales: dónde queda cada una

| # | Propuesta | Veredicto | Dónde vive |
|---|-----------|-----------|------------|
| 1 | Decidir si MS2000 tiene seis o 16 y alinear las tres capas | **Abierta y primera.** La evidencia apunta a seis; el roadmap dice 16. La premisa de que `arpResolutionOptions` recorta 0/1 en MS2000 es falsa: hoy le da 0..15. | **P0**; corrige A1 |
| 2 | Normalizar `arpResolution` al cambiar de perfil, no al abrir el drawer | **Ya cubierta en UI/export:** `effectiveArpResolution` recorta al leer y el guard bloquea. Queda la frontera nativa/automatización. No se duplica el clamp. | A2 + M5 |
| 3 | Display del gate según el perfil | **Hecha en web y host:** `formatArpGateDisplay` y el parámetro nativo muestran 0..100 % en MS2000/microKORG/Advanced. | A5 + **N7** |
| 4 | Política explícita para Advanced 8..15 al exportar | **Hecha en web:** `getArpResolutionExportIssue` bloquea 0..1 y 8..15 antes de `0x23`. La frontera nativa sigue en M5. | A3 |
| 5 | Tabla única de capacidades por perfil | **Pospuesta en el roadmap; se promueve.** La contradicción de resolución demuestra que ya no es prematura. | **N4** |
| 6 | Test de ida y vuelta de `arpResolution` por el códec de 254 B | **Hecha** para 2..7 ↔ 0..5. Si MS2000 son seis, añadir que 0..1 no son seleccionables; no crear otro test. | A4 |
| 7 | Perfil por slot en el banco | **Ya está** en el punto 7 del roadmap. Se amplía con procedencia. | #7 + **N5** |
| 8 | NRPN/CC de resolución por perfil | **Ya está** en el punto 5 del roadmap. Se amplía con auditoría. | #5 + **N10** |
| 9 | Test C++ del clamp por perfil | **Ya existe**, pero fija 16 para MS2000. Hay que corregir sus expectativas, no añadir otro test. | A1 |

**Conclusión:** de las nueve, solo la 1 exige reabrir una decisión; la 2, 4 y 6
están cubiertas o casi cubiertas; la 3 y la 9 están parcialmente cubiertas; la
5, 7 y 8 ya están en el roadmap con otro ID. Las ideas nuevas son N1–N4 y
N6–N12.

---

## 6. Decisiones abiertas que bloquean o cambian el orden

| ID | Decisión | Impacto | Recomendación |
|----|----------|---------|---------------|
| D1 | ¿MS2000 tiene seis o 16 resoluciones? | P0, N4, N8, N9 | Oracle contra emulador/hardware antes de tocar código. La evidencia actual favorece seis. |
| D2 | ¿MS2000 muestra gate 0..127 o 0..100 %? | N7, A5 | **Resuelto:** el display web y el parámetro nativo muestran 0..100 %; el motor conserva 0..127. |
| D3 | ¿Supersix se llama Advanced o se renombra? | UI, docs, tests | Mantener `Advanced` en código y `Supersix` como alias de producto hasta que haya decisión. |
| D4 | ¿Import de `0x58` con perfil distinto: auto-switch, preguntar o rechazar? | N2 | `0x71` automático; `0x58` con patrón claro, preguntar; banco mixto, rechazar. |
| D5 | ¿El valor guardado se normaliza al cambiar de perfil o solo se proyecta? | N3, M5 | Mantener el guardado (como A2) y proyectar; normalizar solo si el usuario lo pide explícitamente. |

---

## 7. Orden recomendado

1. **D1/P0** — resolución MS2000 con oracle y corrección de A1/tests.
2. **N4** — manifiesto de capacidades, para que la corrección no se repita.
3. **N1** — guard de aislamiento Supersix/paridad.
4. **N3** — proyección observable y avisos de coerción.
5. **N2** — pipeline único de importación y aviso de cambio de perfil.
6. **N6** — diagnóstico/dry-run, que hace visible N2/N3.
7. **N7** — unidad del gate.
8. **N5** — perfil/procedencia por slot (con #7).
9. **N8** — vectores JS ↔ C++.
10. **N9** — reloj musical único.
11. **N10** — guardrails MIDI.
12. **N11** — defaults/corpus.
13. **N12** — robustez del detector.

N4 y N1 pueden ir en paralelo después de D1. N2 depende de N3 para el informe;
N6 depende de N2/N3. N5 y N7 pueden entrar antes si el banco o el host son la
prioridad del usuario.

---

## 8. Lo que no se propone

- **No** crear un `MicroKorgHardwareProgram` separado ni un segundo layout: la
  fuente única sigue siendo el contrato/wrapper actual (ver M1/M2 del roadmap).
- **No** editar a mano `WebUI/abdbank`: es un artefacto sincronizado desde
  `ABDBankManager`/`ABDShared`. Los cambios van al origen compartido.
- **No** cambiar el DSP de MS2000/microKORG para acomodar una función de
  Supersix. Si una feature solo tiene sentido libre, se queda en `synthMode = 2`.
- **No** duplicar tareas ya cerradas (A3, A4, #7, #5) solo para que aparezcan en
  este documento. Se referencian por ID.
- **No** añadir una tabla universal sin generación ni `--check`: una tabla a mano
  sería otra copia que se desincroniza.
- **No** implementar las invariantes de exportación microKORG (§10, X1) como un
  cuarto bloque de literales en el exportador web: el saneado debe salir de la
  misma definición que ya usan el C++ y la lectura efectiva, o volverá a
  desalinearse en cuanto cambie un offset.

---

## 9. Criterio para aceptar una idea nueva en el roadmap

Una idea pasa de este documento a `ROADMAP.md` cuando cumple:

1. **Modo declarado:** dice si es paridad o Supersix, y qué modos no puede tocar.
2. **Evidencia:** la decisión de comportamiento cita manual, MIDI Implementation,
   emulador, hardware o un test de paridad; no solo una preferencia.
3. **Criterio de aceptación observable:** un test, un byte, un render o un
   mensaje de UI concreto.
4. **Fuente única:** no crea una segunda tabla, un segundo códec o un segundo
   modelo de perfil.
5. **Coste y dependencia:** cabe en una tarea con ID y no bloquea A1 sin
   necesidad.

Este documento no sustituye al roadmap: solo evita que una idea valiosa se
pierda o que se implemente dos veces con criterios distintos.

---

## 10. microKORG: exportación (Layer, Split, Mod Seq, banco `0x4C` y tests)

> **Estado:** propuestas verificadas contra el árbol actual (2026-11-16). Nada
> implementado. Complementa a M1/M3/M5, #7, I1/I2/I4/I5 y N3/N5/N6 del roadmap.
>
> **Consolidación §10–§16:** una ficha por idea. Los IDs canónicos de ejecución
> son X1–X7, F1–F6, B1–B4, D1–D2, K1–K5, S1–S4 y R2–R4 del roadmap. E1–E7 se
> conservan como alias (E1→X1, E2→X4, E3+E4→X5, E5→X3, E6→X6, E7→X7) y
> C1–C5/R1 quedan absorbidos por F3/N18, S4/W8, I7/X3, X4/F4, I12 y W4. Los
> rankings locales se retiran: el ranking global está en §3 y las filas de
> ejecución en `ROADMAP.md`.

### 10.1 Lo que ya hace el árbol (y lo que no)

1. **El C++ sanea la exportación microKORG; el JS del BankManager no.**
   `MicroKorgHardwareProgram::sanitizeRawForExport()`
   (`Source/MIDI/MicroKorgHardwareProgram.h:194-203`) fija Voice Mode = Layer
   (bits 4,5 de `0x10`), reparto **2+2** (bits 6,7 = `01`) y apaga el Mod Seq
   de **ambos** timbres (`SEQ_FLAGS` bit 7, T1 y T2). Se aplica por plaza en
   `buildProgramDump()` (`:231-241`) y en `buildAllDataDump()` (`:251-263`), y
   `SysExManager::buildHardwareBankDumpResponse()` lo usa para el banco entero
   (`Source/MIDI/SysExManager.cpp:790-794`) saneando **sobre una copia**: el
   banco recibido del equipo conserva su raw.
2. **`buildSyxFile()` no sanea nada.** `WebUI/abdbank/src/core/syxExport.js`
   copia `patch.rawData` tal cual al flujo de 128 × 254 B y lo empaqueta una
   sola vez. Un programa Split o con Mod Seq activo sale intacto por la vía
   web y saneado por la vía nativa: el mismo banco produce dos `.syx`
   distintos según el botón.
3. **La rama de banco decide por `bank.modelId`, no por plaza.** Si el banco
   es `korg-microkorg`, **todas** las plazas entran en el único `0x4C`; el
   `profile`/`modelId` de cada slot solo se consulta en la rama de tramas
   individuales. Un banco mixto exportado como microKORG empaqueta plazas
   MS2000 con semántica microKORG sin avisar.
4. **`buildKorgProgramDumpFrame`/`buildKorgBankDumpFrame` rellenan y recortan
   en silencio.** `buildKorgProgramDumpFrame` copia `raw.subarray(0, 254)` sobre
   un buffer a cero; `buildKorgBankDumpFrame` hace lo mismo por plaza y deja a
   cero las plazas ausentes. Es cómodo, pero no distingue «plaza vacía» de
   «plaza borrada» y convierte un raw de 384 B en los primeros 254 B.
5. **El discriminador de perfil no coincide entre JS y C++.**
   `detectKorgSynthModeFromRaw()` (`WebUI/abdbank/src/contracts/korg7to8.js:34`)
   devuelve microKORG con solo `(0x0E | 0x0F) != 0`; el C++
   (`SysExManager.cpp:61-80`) exige además que los bits reservados de `0x0E`
   estén a cero. Un programa microKORG con arpegio OFF y máscara `0x00`
   (0x0E = 0x0F = 0) se relee como MS2000 en JS, y un MS2000 con centinelas en
   esos bytes se lee como microKORG en JS y como MS2000 en C++.
6. **La cobertura de banco usa 128 plazas idénticas.**
   `WebUI/tests/unit/abdbankMicrokorgBankExport.test.js` rellena las 128 con el
   mismo `MICRO_RAW` y solo comprueba la plaza 0 y la 127; no puede detectar un
   desplazamiento de índice intermedio, una plaza saneada de más ni una
   invariante aplicada a las 127 que debían conservarse.

### 10.2 Fichas

#### E1 (X1) — Saneado de exportación compartido C++ ↔ web `[Paridad]`

**Problema.** `sanitizeRawForExport()` es la única definición ejecutable de las
invariantes de exportación microKORG, y vive en C++. La web las aplica **al
leer** (`effectiveTimbreMode`, `effectiveModSeqOn` en
`WebUI/src/contracts/synthProfile.js:72-80`) y al calcular el reparto de voces
(`WebUI/src/contracts/voiceQuota.js`), pero no al **escribir**. Resultado: la
misma plaza Split 3+1 / Mod Seq ON sale como Layer 2+2 / Mod Seq OFF por
`exportSysexBank` y tal cual por el botón `.syx` del BankManager.

**Propuesta.**

- Una función pura `projectMicrokorgExport(raw254)` (JS) que replique exactamente
  `sanitizeRawForExport`: `0x10` bits 4,5 = Layer; `0x10` bits 6,7 = `01`;
  `SEQ_FLAGS` bit 7 a 0 en `0x26+ti::SEQ_FLAGS` y en `0x92+ti::SEQ_FLAGS`.
  Devuelve una copia; **nunca** muta `rawData` del slot.
- Consumirla en `buildSyxFile()` para la rama de banco microKORG (por plaza,
  antes de concatenar el flujo) y en la rama de trama individual cuando el
  perfil efectivo sea microKORG.
- Mantener la regla de oro: el saneado es de **salida**. El slot, el banco y el
  `.abdbank` conservan el raw original para poder volver a MS2000 sin pérdida.
- No duplicar el literal de los offsets en JS: derivarlos del mapa de campos ya
  compartido o de la tabla de capacidades (N4). La cuarta copia de la invariante
  es justo lo que hay que evitar.

**Criterio de aceptación.** Un banco con plazas Split, Layer 1+3, Mod Seq ON y
Vocoder exporta por la vía web exactamente los mismos bytes que
`buildAllDataDump` en C++ para las mismas 128 plazas; el `rawData` de entrada
queda intacto después de exportar; MS2000 no cambia ni un byte.

**Por qué.** Es la divergencia de paridad más directa que queda en la
exportación y la única que produce dos archivos distintos para el mismo banco.

#### E2 (X4) — `0x58` con huella de payload, no solo `0x0E/0x0F` `[Paridad]`

**Problema.** El ID es de familia y el perfil se infiere de dos bytes. Un
microKORG legítimo con arpegio apagado (`0x0E = 0x0F = 0`) es indistinguible de
un MS2000, así que al reimportar se resuelve como MS2000 y la prueba de perfil
deja de comprobarlo. Además el predicado JS no tiene la guardia de bits
reservados que sí tiene el C++, de modo que los dos lados ya discrepan en los
extremos (centinelas y máscaras imposibles).

**Propuesta.**

- Igualar primero el predicado JS al C++: `(0x0E & 0xF8) === 0` y
  `0x0F` en rango, antes de mirar si son distintos de cero. Sin esa guardia, el
  JS acepta como microKORG bytes que el C++ rechaza.
- Añadir una huella secundaria de payload para el caso «arpegio a cero»: bytes
  que el MS2000 deja sin uso y el microKORG no (`0x25` KBD Octave con signo
  válido, layout de vocoder de 8 canales, tamaño/posición de bloques de timbre).
  La huella **no decide sola**: suma indicios y, si no hay mayoría clara, el
  import pide confirmación (M3/I1) en vez de elegir por el modo vivo.
- Persistir el perfil resuelto en el slot (N5) para que la reexportación no
  dependa de volver a adivinar.
- Prohibido: decidir el perfil por `synthMode` activo. `0x71` sigue siendo
  inequívoco y solo de entrada.

**Criterio de aceptación.** Un `0x58` microKORG con `0x0E = 0x0F = 0` se importa
como microKORG (o se pregunta) y se reexporta conservando `0x25`; un `0x58`
MS2000 con centinelas `0xC3` en `0x0E` no se clasifica como microKORG en JS ni
en C++; ambos lados coinciden en la tabla de casos.

**Por qué.** Es la causa concreta de que la prueba de perfil haya dejado de
comprobar el modelo: el discriminador no cubre el caso normal de un patch
microKORG con el arpegiador apagado.

#### E3/E4 (X5) — Banco mixto, plazas ausentes y raw nativo `[Paridad]`

**Problema.** `buildKorgBankDumpFrame` rellena a cero las plazas ausentes y
recorta cualquier raw a 254 B; un slot borrado y un slot con INIT son
indistinguibles, y un raw nativo de 384 B se exporta como sus primeros 254 B.
Además `buildSyxFile` decide por `bank.modelId`: si el banco es microKORG,
ignora el `profile` de cada slot y mete plazas MS2000 en el mismo `0x4C`; si es
MS2000, emite `0x40` por plaza. El mismo banco cambia de comportamiento según
la etiqueta, no según su contenido.

**Propuesta.**

- Resolver la identidad por plaza (`resolveSlotIdentity`) antes de elegir
  contenedor: `0x4C` solo si **todas** son microKORG; con mezcla, tramas
  `0x40` por plaza o rechazo con motivo, nunca un `0x4C` que reinterpreta
  plazas ajenas.
- Política única: plaza ausente → INIT explícito anunciado o bloqueo con
  índice; raw < 254 → rechazo; raw > 254 → rechazo salvo formato nativo con
  conversión declarada; raw = 254 → exportación.
- Devolver el resultado por plaza (`exported`, `blocked`, `padded`) y
  reutilizar `ExportReport` de N6/I4; si el usuario fuerza «exportar como
  microKORG», mostrar cuántas plazas se reinterpretan.
- Documentar la decisión junto a I2, no como rama implícita del exportador.

**Criterio de aceptación.** Un banco con 100 plazas reales y 28 huecos no genera
un `.syx` de 128 plazas en silencio; un banco 127 microKORG + 1 MS2000 no se
emite como `0x4C` sin aviso; un raw de 384 B no produce un frame de 254 B por
accidente; el archivo reimportado conserva los perfiles.

**Por qué.** Un archivo que «parece válido» pero lleva 28 programas a cero es
peor que un error: el hardware lo acepta y borra memoria. Y el banco mixto es el
caso real de un banco de trabajo.

#### E5 (X3) — Fixture de banco heterogéneo y «las otras 127 intactas» `[Ambos]`

**Problema.** El test de banco usa 128 copias del mismo programa. Eso prueba el
empaquetado del flujo, no la preservación por plaza: un `slot * 254` mal
calculado, un saneado aplicado a todas las plazas o una plaza escrita dos veces
pasa desapercibido.

**Propuesta.**

- Banco sintético de 128 plazas **distintas**: 1 Split 3+1, 1 Mod Seq ON, 1
  Vocoder, 1 con `0x0E/0x0F` a cero, 1 con `0x25` distinto, 1 con arpegio
  máximo, y el resto con un byte centinela por índice (`raw[0x00] = slot`).
- Aserciones: la plaza activa sale saneada (Layer 2+2, Mod Seq off); las otras
  127 salen **byte a byte** iguales al raw de entrada; el desplazamiento por
  plaza se verifica con el centinela.
- Un caso gemelo con el mismo banco por la ruta C++ que compare el frame
  completo (o, si no hay build, un vector conformance de I7/N8).
- Eliminar la aserción «no mide 297» del caso de 384 B: se sustituye por la
  política de X5.

**Criterio de aceptación.** Cambiar un byte de una plaza intermedia rompe el
test con el índice exacto; sanear una plaza que no toca también lo rompe.

**Por qué.** Sin esto, X1 puede implementarse mal y pasar en verde: el banco
test actual no distingue «saneado correcto» de «saneado global».

#### E6 (X6) — Fuente de verdad del slot activo al exportar `[Ambos]`

**Problema.** La exportación escribe `patch.rawData`. Si el usuario editó el
programa activo en el panel y esos cambios viven en el APVTS pero no se han
volcado al slot, el `.syx` contiene la versión anterior. No hay error ni aviso:
el archivo es válido y está obsoleto.

**Propuesta.**

- Definir en un solo sitio de dónde sale cada plaza al exportar: raw guardado
  para las plazas no activas; para la activa, decidir explícitamente entre
  «volcar el estado vivo» (captura) o «usar el raw guardado» (snapshot), y
  mostrarlo en el informe (X7).
- Si se elige captura, la captura pasa por el mismo saneado de X1.
- Test «editar → exportar → reimportar»: cambiar longitud/máscara del arp, KBD
  Octave y timbre en el editor y comprobar que el `.syx` refleja el cambio.

**Criterio de aceptación.** Editar un parámetro y exportar produce un archivo
distinto; no editar produce el mismo archivo. La elección está documentada y es
la misma en la UI, el BankManager y el bridge.

**Por qué.** Es el fallo clásico de un librarian: el archivo exportado no es lo
que se está oyendo.

#### E7 (X7) — Informe de exportación por plaza `[Ambos]`

**Problema.** Hoy el exportador devuelve `warnings`, `skippedCount` y
`exportedCount`. No dice qué plazas se sanearon, cuáles se bloquearon por
perfil ni qué bytes cambiaron. Con X1/X5 activos, esa información pasa a ser
necesaria para no romper la confianza del usuario.

**Propuesta.**

- Añadir por plaza `{ index, profile, action: 'exported' | 'sanitized' |
  'blocked', changes: [{ byte, from, to }] }` sobre el `ExportReport` de N6/I4.
- Dry-run: calcular el `.syx` y su hash sin descargar.
- En export de banco, resumen «N exportadas, M saneadas, K bloqueadas» con
  detalle expandible; en export de programa, un toast con lo saneado.

**Criterio de aceptación.** El hash del dry-run coincide con el del archivo
real; cada byte saneado aparece con su offset y su valor anterior; una plaza
bloqueada no desaparece del informe.

**Por qué.** X1 sin X7 convierte una normalización legítima en una pérdida
silenciosa: exactamente lo que N3 intenta evitar.

### 10.3 Encaje con el roadmap (no duplicar)

| Idea | Ya cubierto por | Lo que falta y justifica la ficha |
|------|-----------------|-----------------------------------|
| X1 / E1 | M5 (guardrails de frontera), I5 (tabla de capacidades) | M5 habla de valores inválidos que llegan del bridge/automatización; no de que el **exportador web** aplique las invariantes del perfil. El guard de X2 forma parte de X1. |
| X4 / E2 | M3, I1 (ambigüedad `0x58`), C4 (detector único) | Nadie documenta que un microKORG con arpegio OFF se detecte como MS2000, ni que el predicado JS no tenga la guardia de bits reservados del C++. C4 queda absorbido por X4. |
| X5 / E3+E4 | N6/I4 (informes), #7 (perfil por slot), I2 | No hay política escrita para plaza ausente, raw corto y raw nativo, ni una decisión por plaza para el banco mixto. |
| X3 / E5 | N8/I7 (vectores de conformidad) | Los vectores cubren tramas; no cubren un banco heterogéneo con preservación por plaza. |
| X6 / E6 | N6 (dry-run) | Falta decidir la fuente de verdad del slot activo al exportar. |
| X7 / E7 | N3 (proyección), N6 (informe) | Solo aporta el formato por plaza del export; no crea otra proyección. C2 y R1 no se duplican aquí: viven en W8 y W4 (alias absorbidos). |

**Orden sugerido dentro de la sección:** X1 → X4 → X5 → X3 → X6 → X7.
X1 y X3 van juntas (código + la prueba que lo fija); X4 depende de la
persistencia de perfil de N5; X7 usa el informe de N6 y no debe adelantarse.

**Regla de producto que aplica:** MS2000 y microKORG son paridad; el saneado de
exportación es una proyección de salida, no un cambio de DSP, y no puede alterar
ningún byte de MS2000. Supersix no se recorta: si algún día necesita exportar
sus 512 ondas o sus divisiones 0..15, tendrá su propia política y no reutilizará
estas invariantes.

---

## 11. El camino microKORG/SysEx completo: qué falta de verdad

> **Estado:** revisión 2026-11-16 sobre el árbol actual. Nada implementado.
> Esta sección **no repite** X1–X7 ni F1–F6 del roadmap, ni M1–M10/I1–I11/N1–N12:
> solo añade lo que no tenía sitio y da el orden de valor del conjunto.

### 11.1 Mapa de lo ya cubierto (para no duplicar)

| Bloque | Dónde vive | Cubre |
|---|---|---|
| Export y saneado | ROADMAP **X1–X7** + §10.2 | Layer 2+2, Mod Seq off, lista blanca, banco heterogéneo, banco mixto, informe |
| Fixture e integridad | ROADMAP **F1–F6** | Gate `check:fixtures`, hash en consumidores, cadena versionada, goldens de borde, corpus malformado |
| Banco y perfil por slot | ROADMAP **M1–M10**, **#7/N5** | `0x4C` completo, KBD Octave, ambigüedad, perfil persistido |
| Interoperabilidad | ROADMAP **I1–I11** | Procedencia, contrato de conversión, aislamiento Supersix, pipeline, capacidades, PC/Bank, vectores |
| Import/export y diagnóstico | BRAINSTORM **N2/N3/N6/N12** | `ImportPlan`, proyección observable, dry-run, detector robusto |

### 11.2 Fichas

#### N13 — Tabla de offsets y semántica por perfil, generada `[Ambos]`

**Problema.** La semántica de un mismo byte vive en cinco sitios que pueden
discrepar: el mapa del roadmap, `fixture.json:expectedOffsets`, los comentarios
de `MS2000HardwareProgram.h`/`MicroKorgHardwareProgram.h`, el mapa `G` de
`make_golden.mjs` y el decodificador de `factoryPresets.js`. No es hipotético:
`ROADMAP.md` documenta una corrección el 2026-11-13 precisamente porque `0x0C` se
tomaba por arp y `0x25` por arp en vez de KBD Octave.

**Propuesta.**

- Un `Scripts/korg_offsets.js` como fuente única: por offset, nombre del campo,
  perfiles en los que existe, rango, transformación y si es modelado,
  preservado o ignorado.
- Generar desde ahí: `fixture.json:expectedOffsets`, la tabla de cobertura (#9),
  los nombres de campo del contrato y una tabla Markdown para `DOCS/`, con
  `--check` en CI (mismo patrón que `check:registry`).
- El decodificador consume la tabla; no vuelve a escribir literales de offset.
- La tabla no decide comportamiento: declara dónde vive cada byte. Las reglas
  efectivas siguen en N3/N4.

**Criterio de aceptación.** Cambiar la posición de un byte se hace en un archivo;
`--check` falla si el fixture, la doc o el contrato no coinciden. Un test de
mutación mueve `0x25` una posición en la tabla y el round-trip falla con el
nombre del campo, no con un offset suelto.

**Por qué.** Es la clase de error que más veces ha reaparecido en este camino y
la más barata de erradicar: no cambia DSP, solo elimina copias.

#### N14 — Códec estricto: 7 bits, longitud exacta y sin bytes de sobra `[Ambos]`

**Problema.** `unpackKorg7to8()` recorre el payload mientras `offset < rawSize` y
se detiene al llenar el buffer: **el payload sobrante se ignora sin avisar**. Y
en `raw[offset++] = payload[i + j] | (msb << 7)` un byte con el bit 7 puesto se
acepta tal cual, así que un payload que no es 7 bits limpio produce un raw
«válido» con bits altos. Un archivo con 298 bytes o con `0x80` en el cuerpo se
importa como si nada.

**Propuesta.**

- Validar en el códec: todos los bytes del payload `< 0x80`, control y datos
  consumidos exactamente, y `payload.length === korgPackedSize(rawSize)`. Si no,
  devolver un error estructurado (`{ code, offset, expected, got }`), no `null`.
- Política de compatibilidad explícita y única: el modo tolerante (ignorar sobra)
  queda solo para el corpus legado N15, con nombre y motivo; el import normal es
  estricto.
- Rechazar explícitamente un banco `0x4C` que no rinda 128 × 254 B exactos
  (hoy un payload de sobra se acepta y se descarta).
- Tests: 297/298/288 B, control con bit 7, datos `0x80`/`0xFF`, grupo final
  incompleto, banco de 127 y de 129 plazas.

**Criterio de aceptación.** Ningún archivo malformado produce un programa
importable; el error identifica el offset y el motivo. Un archivo válido sigue
funcionando byte a byte.

**Por qué.** La tolerancia silenciosa del códec es la puerta por la que entran
todos los demás errores de este camino: si el parser inventa bytes, cualquier
validación posterior compara contra datos falsos.

#### N15 — Corpus legado de `.syx` de versiones anteriores `[Ambos]`

**Problema.** Este camino ya cambió la salida al menos tres veces: emisión de
`0x71` → `0x58`, corrección de offsets `0x0C`/`0x25` → `0x0E`/`0x0F`, y
`sanitizeRawForExport` en el banco. Los archivos exportados por versiones
anteriores siguen en discos de usuarios y en presets de sesiones guardadas. No
hay ni un fixture que represente «lo que producíamos antes».

**Propuesta.**

- Congelar un corpus pequeño con procedencia declarada (versión y fecha):
  1. programa `0x71` de 297 B; 2. banco `0x4C` con plazas sin sanear;
  3. programa con `0x0C`/`0x25` en la interpretación antigua; 4. concatenación
  de 128 tramas `0x40` (export antiguo del banco); 5. `.abdbank` con manifiesto
  sin `profile`.
- Cada caso declara el resultado esperado: se importa con qué perfil, se
  reinterpreta o se rechaza con motivo. Nunca «se importa en silencio con otra
  semántica».
- El corpus vive con los demás fixtures y se ejecuta en ambos lados.

**Criterio de aceptación.** Un archivo de cada versión anterior se importa o se
rechaza con motivo explícito; ningún caso cambia de perfil sin aviso. Añadir un
caso nuevo es añadir un archivo y su expectativa, no código.

**Por qué.** Cada arreglo de paridad es, para el usuario, un cambio de formato.
Sin corpus legado, la mejora de hoy es la incompatibilidad de mañana.

#### N16 — Una sola política de nombres, modelo y perfil al importar `[Ambos]`

**Problema.** Conviven tres políticas de nombre: `importEngine` usa
`contract.extractPatchName(rawData)` (los 12 B reales), el `parseDumpResponse`
de microKORG usa `getProgramAddress(i)` (`A.01`) y el `parseKorgDumpResponse`
compartido usa `"program_" + i`. El mismo banco muestra nombres distintos según
la ruta, y solo una refleja el archivo. Además `parseKorgDumpResponse` fija
`modelId: "korg-microkorg"` y `profile: 1` para cualquier contrato que lo
herede, incluido MS2000: el nombre, el modelo y el perfil se inventan en el
mismo sitio.

**Propuesta.**

- Una función `programNameFromRaw(raw)` en el contrato compartido: 12 B ASCII,
  recorte de espacios, fallback al direccionamiento **solo** si el nombre está
  vacío o no imprimible.
- Sustituir las tres políticas por esa llamada; `"program_N"` desaparece.
- `modelId` y `profile` salen del contrato, no de literales; el contrato MS2000
  devuelve MS2000.
- Test: el golden importado por `0x40`, por banco `0x4C` y por `parseFile`
  devuelve `MK GOLDEN` en los tres casos, con el `modelId` del contrato; un
  programa MS2000 no se etiqueta como microKORG.

**Criterio de aceptación.** Un programa con nombre en el raw nunca se etiqueta
con su dirección o con un índice; un programa sin nombre usa el direccionamiento
del modelo; nombre, `modelId` y `profile` coinciden en las tres rutas.

**Por qué.** El nombre es el identificador que el usuario usa para decidir qué
exporta; si cambia según la ruta, el banco parece otro. El modelo y el perfil
arrastran el mismo error a la exportación y al banco.

### 11.3 Orden y reglas

**Orden:** X1+X3 → X4+F4 → N13 → F1+F2+F3 → N14 → X5+F5 → N15 → N16 →
X6+X7 → estructura (I2/I4/I5/N2/N4). N13 y F1 se adelantan si se prevé más de
un cambio de offsets a corto plazo; N14 debe entrar antes de ampliar el corpus
malformado para que los casos tengan una respuesta definida.

**Regla de producto:** todo lo anterior es **paridad**. Nada de esta sección
autoriza cambiar DSP, bytes ni límites de MS2000/microKORG para acomodar una
función de Supersix; si un fixture falla, se revisa el código primero.

**No se propone (por falta de evidencia):** una política de ACK `0x23`/`0x24` o
de ritmo de transferencia MIDI. El protocolo documenta el acuse y el código lo
reconoce, pero no hay síntoma medido de pérdida por ráfaga; inventar una latencia
sin medición sería tan malo como ignorarla. Queda como pregunta abierta, no como
tarea.

---

## 12. Banco microKORG: memoria nativa, hardware y documentación

> **Estado:** revisión 2026-11-16 sobre el árbol actual. Nada implementado.
> Complementa a M1–M10/#7 (banco y perfil), F1–F6 (fixture) y §10/§11 (export y
> camino completo); no los sustituye.

### 12.1 Lo verificado esta pasada

1. **KBD Octave no existe en la memoria nativa.** `MS2000ProgramData::isAPVTSOnlyParam()`
   devuelve `true` para `kbdOctave`, `getStorageOffsetById(kbdOctave) == -1` y el
   propio `DSPCoreTests` lo fija: «KBD Octave is APVTS/SysEx-only and has no slot
   in the 384-byte native block». El hueco es de diseño, y el comentario del
   propio código lo justifica («excluirlo conserva el layout de presets
   existentes y evita que un bloque antiguo cargue un valor inventado»). Ojo con
   el mapa: lo que el header rotula «Reservado» (`0x10B..0x17F`) **no está
   libre** — `NON_SYSEX_START = 0x10B` y ahí viven los parámetros sin byte SysEx
   (tempo en `0x170`, arp target en `0x172`); el espacio realmente libre es solo
   la cola hasta `0x17F`.

   **Matiz que importa para no exagerar:** `hardwareBank_` guarda el raw de 254 B
   por plaza y conserva el `0x25` que llegó del equipo; el problema es el banco
   **nativo** (`bank_`, 384 B), que alimenta los presets y el `.abdbank`, y
   cualquier `0x0E` reconstruido desde él cuando no hay banco de hardware
   cargado. En cada volcado el slot activo se re-captura del APVTS, así que ahí
   el valor es de la sesión, no del slot.
2. **La documentación del banco no existe como documento.** Hay un buen README de
   formato en `fixtures/sysex/korg-microkorg/README.md` (TABLE 1, tres tamaños,
   contenido del golden, comandos de validación), pero no hay
   `DOCS/microKORG_SysEx_Spec.md` y el README **no cubre el banco `0x4C`**
   (37.163 B, 128 × 254, direccionamiento A/B × 8), ni las invariantes de
   saneado. Además está desactualizado: dice que `0x25` es «KBD Octave (no
   modelado)» cuando ya es un parámetro real del APVTS con su captura y su
   aplicación.
3. **Las pruebas del Bank Manager son de exportación.** En
   `WebUI/abdbank/src/tests/` solo hay cuatro archivos (dos de `korg58`, el
   diff de arp y el golden de banco) y en `WebUI/tests/unit` los `abdbank*`
   cubren export, import E2E y perfil por slot. No hay prueba de `.abdbank`
   (ZIP) con 128 plazas y perfiles, ni de captura desde el host, ni de
   persistencia, ni de arrastrar-y-soltar.

### 12.2 Fichas

#### B1 — KBD Octave por programa en la memoria nativa `[Paridad]`

**Problema.** El hardware guarda KBD Octave **dentro de cada programa** (`0x25`,
−3…+3). La memoria nativa de presets (`bank_`, 384 B) no tiene campo para él:
`isAPVTSOnlyParam(kbdOctave)` lo excluye a propósito. Consecuencia: al guardar un
preset microKORG en la memoria propia, al exportar/importar `.abdbank`, o al
reconstruir un `0x0E` cuando no hay banco de hardware cargado, el `0x25` de cada
plaza no tiene de dónde salir (queda el byte de la plantilla, o el del APVTS para
la plaza activa). El raw de `hardwareBank_` sí lo conserva por plaza mientras
exista, pero es otro almacén y no cubre presets. **El `.abdbank` sí conserva el `0x25` por plaza** (raw de 254 B), pero el problema es el banco nativo `bank_` de 384 B que alimenta los presets. En un volcado de 128 plazas, las
127 no activas son las que más lo evidencian.

**Propuesta.**

- Decidir el almacenamiento con dos opciones explícitas (o ambas):
  (a) **v3 del bloque nativo** de 384 B usando **solo los bytes libres al final**
  (verificar antes el último offset ocupado por los parámetros `sysex: false`:
  tempo `0x170`, arp target `0x172`), sin tocar los 253 offsets SysEx ni mover
  bytes existentes, con migración v1/v2; (b) **metadato por slot** en el
  manifiesto `.abdbank` y en el IPC de captura, que no toca el layout nativo.
- Si la cola libre no alcanza, (b) es la opción por defecto y (a) queda
  descartada: no se acepta mover el offset de ningún parámetro existente para
  hacer sitio a `kbdOctave`.
- La migración **no inventa** el valor: un banco antiguo carga con «sin dato»
  explícito y la UI decide (0 por defecto visible, no silencioso).
- El perfil MS2000 no cambia: su `0x25` sigue siendo un byte crudo preservado.

**Criterio de aceptación.** Un programa microKORG con KBD Octave `−3` y otro con
`+3` sobreviven a capturar → guardar → reiniciar → leer banco → exportar, en la
plaza que sea; el `0x25` de cada una de las 128 se conserva; un banco antiguo se
migra declarando el hueco; MS2000 exporta los mismos bytes que antes.

**Por qué.** Es pérdida de datos silenciosa en la ruta que el usuario usa para
conservar sus sonidos, y es el único campo del programa microKORG que hoy no
viaja con el programa.

#### B2 — Protocolo de validación con hardware real `[Paridad]`

**Problema.** El punto #3 del roadmap pide una captura autorizada para tener un
fixture real, pero no define **cómo se valida** el banco contra un equipo: qué se
le manda, qué se lee de vuelta, qué se observa en el panel y qué cuenta como
prueba. Sin eso, cualquier afirmación de paridad del banco (Layer 2+2, Mod Seq
off, KBD Octave, máscara de 8 pasos) es una conclusión del código, y el único
emulador disponible es del MS2000.

**Propuesta.**

- Un `DOCS/validation/microKORG_hardware_checklist.md` con pasos y resultado
esperado: enviar un `0x4C` de 128 plazas, pedir `0x0E`, comparar byte a byte y
por hash; comprobar en el panel que una plaza Split aparece como Layer 2+2; que
el Mod Seq no está disponible; que cada plaza conserva su KBD Octave; que la
máscara y la longitud del arp se oyen como se declaró; que el gate responde a
0/50/100 %.
- Evidencia adjunta: `.syx` de ida, `.syx` de vuelta, hash, firmware, fecha,
canal MIDI y modelo exacto. Sin evidencia no hay «verificado».
- Estados por ítem: `pass`, `fail`, `unverified` (con motivo). Un release que
toque SysEx cita el checklist o marca los ítems abiertos.

**Criterio de aceptación.** Existe un checklist ejecutable con evidencia para
cada ítem; el estado global de paridad de banco se puede leer de un vistazo y
nadie declara paridad sin él.

**Por qué.** La diferencia entre «el código hace Layer 2+2» y «el equipo lo
acepta y lo muestra» es la única que importa para fidelidad, y hoy no está
puenteada.

#### B3 — Pruebas del Bank Manager: banco, captura y persistencia `[Ambos]`

**Problema.** Los `abdbank*` actuales prueban export, import E2E y perfil por
slot. Falta justo lo que usa el usuario: `.abdbank` (ZIP) de 128 plazas con
perfiles mixtos y vuelta, captura desde el host (perfil y `0x25` por plaza),
persistencia tras recargar y arrastrar-y-soltar un `.syx` de banco.

**Propuesta.**

- Matriz de rutas × propiedades, una prueba por ruta: (1) exportar `.abdbank` →
  importar → mismos `rawData`, `modelId`, `profile` y `kbdOctave`; (2) captura
  desde host → banco → export `.syx` conserva perfil y `0x25`; (3) recarga de la
  base local → mismos slots; (4) drag-and-drop de `.syx` 0x4C → 128 plazas;
  (5) guardar en plaza (`preset.write`) no toca las demás.
- Reusar los fixtures de F5/N15 para las rutas de error.

**Criterio de aceptación.** Perder el perfil o el KBD Octave en cualquiera de
esas cinco rutas rompe una prueba con nombre propio; ninguna prueba depende del
orden de las demás.

**Por qué.** El BankManager es el librarian del producto; si su cobertura es solo
de exportación, la pérdida de datos aparece en la ruta menos testeada.

#### B4 — Documentación normativa del banco `[Ambos]`

**Problema.** No hay `DOCS/microKORG_SysEx_Spec.md`; el README del fixture cubre
el programa pero **no el banco `0x4C`**, no menciona las invariantes de saneado y
ha quedado desactualizado en `0x25` («no modelado» frente a parámetro real). Las
listas de validación del README tampoco incluyen los tests de banco.

**Propuesta.**

- `DOCS/microKORG_SysEx_Spec.md` (o capítulo propio dentro de
  `MS2000_SysEx_Spec.md`) con: TABLE 1/2/3, layout del banco `0x4C`
  (128 × 254 → 32.512 B → 37.163 B de trama), direccionamiento A/B × 8, mapa de
  `0x41` compartido y excluido, semántica de KBD Octave, e invariantes de
  exportación (Layer 2+2, Mod Seq off) con su motivo.
- Las tablas de bytes se **generan** desde N13; el documento no es una copia
  manual.
- El README del fixture queda como punto de entrada y se corrige: `0x25`
  modelado, comandos de validación completos (incluye los tests de banco).

**Criterio de aceptación.** Un lector nuevo responde con un solo documento qué es
el byte X, cómo es la trama de banco y cómo validarla; no hay ninguna afirmación
del documento que contradiga el código.

**Por qué.** La documentación es la única defensa contra volver a discutir
`0x0E`/`0x25`/`0x0C`; hoy esa discusión ya ha costado dos correcciones.

#### D1 — Registro de decisiones de paridad (ADR corto) `[Paridad]`

**Problema.** Decisiones ya tomadas —`0x58` es familia, `0x71` solo entrada,
seis resoluciones frente a 16, Layer 2+2, Mod Seq off, gate 0..100 %— viven en
prosa fechada del roadmap o en comentarios. Cada revisión las vuelve a abrir y
el mismo tema se decide dos veces con criterios distintos.

**Propuesta.** Entradas cortas (`DOCS/decisions/KORG-00X.md`): contexto,
evidencia, decisión, consecuencia y **dónde se hace cumplir** (archivo y test).
Regla: un cambio de comportamiento de paridad cita un ADR; cambiarlo exige otro.

**Criterio de aceptación.** Toda decisión de paridad en código tiene ADR; ninguna
se reabre sin uno nuevo; el roadmap enlaza el ADR en vez de repetir el razonamiento.

**Por qué.** El coste no es escribirlos: es que sin ellos cada sesión reconstruye
la misma discusión.

#### D2 — Changelog de formato con impacto en archivos de usuario `[Ambos]`

**Problema.** El formato que emitimos ya cambió (0x71 → 0x58, offsets, saneado de
banco). Un usuario con `.syx` de una versión anterior no tiene forma de saber qué
tiene ni qué hará la app con él.

**Propuesta.** `DOCS/korg-format-changelog.md` con fecha, versión, qué cambió en
los bytes, cómo reconocer un archivo antiguo y qué hace la app al importarlo
(enlaza al corpus N15). Cada cambio que altere bytes exportados añade entrada y
caso de corpus.

**Criterio de aceptación.** Ningún cambio de formato sale sin entrada; el corpus
legado y el changelog se referencian mutuamente.

**Por qué.** Convierte un cambio técnico en algo que el usuario puede entender y
que soporte puede usar para diagnosticar un archivo raro.

### 12.3 Orden y reglas

**Orden:** B1 → B2 → B3 → B4 → D1 → D2. B1 es pérdida de datos y va primero;
B2 depende de acceso a hardware y puede avanzar en paralelo como checklist vacío;
B3 y B4 se benefician de B1 (documentar y probar lo que ya se guarda); D1/D2 son
higiene barata que evita reabrir lo cerrado.

**Regla de producto:** todo es **paridad**. B1 no puede cambiar el `0x25` del
MS2000 ni el DSP; B2 no puede declarar «verificado» sin evidencia; B3/B4 no
pueden relajar una expectativa para que pase un caso. Supersix sigue libre y no
hereda ninguna de estas restricciones.

---

## 13. KBD Octave: contrato, MIDI, UI y vectores

> **Estado:** revisión 2026-11-16. Nada implementado. M2 del roadmap sigue
> abierto pero su descripción está desactualizada: el APVTS ya existe.

### 13.1 Lo verificado esta pasada

1. **El keybed es quien transpone.** `WebUI/src/app.js` (`setupKeyboard`)
   conecta `onOctaveChange` → `bridge.setParam('kbdOctave', …)` y
   `paramStore.onChange('kbdOctave', applyKbdOctaveFromParam)`, con el guard
   `syncingKbdOctave`; expone `window.__kbd`.
2. **El motor no lo lee.** En `Source/Core/Voice.cpp`, `kbdOctaves` es keyboard
   tracking del filtro, no transposición; no hay ninguna otra lectura de
   `kbdOctave` en `Source/` fuera de captura/aplicación del programa.
3. **La intención está escrita, no probada.** `MicroKorgHardwareProgram.h`
   declara «solo desplaza el teclado local; el MIDI entrante se procesa con
   octave shift 0 (manual)» y `app.js` lo repite; ningún test comprueba que una
   nota del host salga sin transponer ni que las del arp hereden el shift.
4. **No hay CC/NRPN.** El registro declara `kbdOctave` con `cc: null`, y la
   implementación original solo define NRPN `00 02`/`00 03`/`00 04`/`00 07`/
   `00 0A` (el `00 03` es el rango de octavas del arp, no este parámetro).
5. **Codificación ya cubierta a medias.** `factoryPresets.js` decodifica solo en
   microKORG (`undefined` en MS2000) y codifica con clamp −3..+3 en complemento a
   dos; hay tests de clamp (`0xE5 → −3 → 0xFD`) y de preservación del raw en
   MS2000, pero no un vector completo ni el caso `−1 = 0xFF`.

### 13.2 Fichas

#### K1 — Contrato de transposición explícito y probado `[Paridad]`

**Problema.** La regla «el keybed transpone, el MIDI entrante no» es la decisión
más importante de KBD Octave y no tiene ni un test. Está en dos comentarios y en
el comportamiento actual, así que un refactor del keybed o del bridge puede
invertirla sin que nada falle.

**Propuesta.**

- Declarar el contrato en un sitio (B4 o ADR de D1): keybed local sí; MIDI del
  host, DIN y teclado virtual de entrada no; arp hereda del keybed; export
  `0x25` = valor del APVTS.
- Tres pruebas: (a) keybed en `+2` envía la nota +24; (b) nota del host con `+2`
  sale sin cambio; (c) con arp activo, las notas generadas corresponden al
  keybed desplazado.

**Criterio de aceptación.** Las tres pruebas existen y fallan si alguien
transpone el MIDI entrante o deja de transponer el keybed.

**Por qué.** Es la única decisión de KBD Octave que, si se invierte, deja de ser
fiel al original; el resto son bytes.

#### K2 — Sin CC/NRPN en el original: decidirlo y documentarlo `[Paridad]`

**Problema.** El roadmap #5 dice «pendiente completar las diferencias restantes
del mapa microKORG (Mod Seq, vocoder y **KBD Octave**)», lo que suena a que falta
un mensaje por implementar. La implementación original no define ninguno para
KBD Octave: `00 03` es el rango de octavas del arp. El registro ya lo declara
`cc: null`, pero la fila del roadmap invita a lo contrario.

**Propuesta.**

- Corregir #5: el microKORG omite `arpLastStep (0,9)` y **no expone KBD Octave**;
  lo pendiente es Mod Seq y vocoder, no este parámetro.
- Regla: en MS2000/microKORG el mapa fiel no incluye `kbdOctave`; un CC/NRPN
  solo puede existir como extensión de Supersix/Advanced (K5).
- Test: `findByParamId(kbdOctave, MicroKorg)` es nulo; el mapeo de Supersix
  sí, si se implementa.

**Criterio de aceptación.** Nadie puede «completar» el mapa añadiendo un mensaje
que el original no tiene; la decisión está escrita y probada.

**Por qué.** Un CC inventado no rompe bytes, pero rompe la fidelidad de control:
el usuario enviaría un mensaje que el equipo real ignora.

#### K3 — Un solo dueño del shift y UI que lo muestre `[Ambos]`

**Problema.** Hoy transpone el keybed (JS) y el motor no lee el parámetro; el
guard `syncingKbdOctave` evita bucles, pero nada impide que otro camino (bridge,
preset, automatización) aplique el shift una segunda vez. Además el valor es
invisible: el usuario no ve en qué octava está y, al cargar un programa
microKORG con `0x25 = +2`, el teclado cambia sin indicador que lo explique.

**Propuesta.**

- Un solo dueño: el keybed aplica el shift; el motor no. Documentarlo junto a K1.
- Indicador visible (−3..+3) en el teclado o el LCD, sincronizado por
  `paramStore`, y sin reenviar notas al restaurar.
- Test de «cargar programa ⇒ indicador actualizado, una nota por pulsación».

**Criterio de aceptación.** Cargar un programa con `0x25 = +2` deja el indicador
en +2 y no duplica notas; ninguna ruta aplica el shift dos veces.

**Por qué.** El estado correcto pero invisible se convierte en soporte («suena
una octava más y no sé por qué») y el doble dueño es la receta del bug de octava
doblada.

**Pendiente de verificar:** si ya existe un knob visible de `kbdOctave` en el
editor; el registro lo declara en el grupo `Keyboard`, pero no he confirmado el
render.

#### K4 — Vectores de borde del byte con signo `[Ambos]`

**Problema.** Hay clamp probado (`0xE5 → −3`) y preservación del raw en MS2000,
pero faltan los bordes que más se rompen: `−1 = 0xFF` y `+3 = 0x03`, y falta
probar que un APVTS con `+3` en perfil MS2000 **no** escribe `0x25`.

**Propuesta.** Un vector compartido JS/C++ con seis casos: `−3 → 0xFD`,
`−1 → 0xFF`, `0 → 0x00`, `+3 → 0x03`, import `0xE5 → −3`, y export MS2000 con
APVTS `+3` = byte del raw de origen.

**Criterio de aceptación.** El vector corre en Vitest y en `DSPCoreTests`; cambiar
cualquier caso rompe ambos lados con el mismo nombre.

**Por qué.** `−1` es el error clásico de complemento a dos y la identidad MS2000
es la regla que impide contaminar el perfil fiel con un parámetro del otro.

#### K5 — Transposición real como libertad de Supersix `[Supersix]`

**Problema.** En Supersix no hay razón para heredar la restricción «solo teclado
local»: si el usuario quiere que el desplazamiento afecte al MIDI entrante o al
motor, debería poder.

**Propuesta.** Flag de capacidad por perfil (`transposesIncomingMidi`,
`transposesEngine`), falso en MS2000/microKORG y configurable en
Supersix/Advanced; el DSP recibe la transposición solo si el flag está activo.

**Criterio de aceptación.** En Supersix, activarlo transpone las notas del host y
el motor; el mismo ajuste en MS2000/microKORG no altera ni una nota ni un byte.

**Por qué.** Es exactamente la frontera que el usuario marcó: libertad total en
Supersix, fidelidad byte a byte en los otros dos.

---

## 14. Protocolo SysEx del perfil microKORG: lo que el equipo responde

> **Estado:** revisión 2026-11-16. Nada implementado. Cubre la superficie de
> mensajes (no los bytes del programa, que están en §10/§11, ni el banco, §12).

### 14.1 Lo verificado esta pasada

1. **Hay éxitos silenciosos.** En `SysExManager::parseSysEx`, la rama `0x41`
   pone `result.success = true` aunque `decodeParameterChangePayload` falle o
   `dispatchParameterChange41` devuelva cadena vacía (parámetro desconocido). La
   rama `0x4E` (Mode Change) responde éxito y **no cambia nada**. Una función no
   soportada devuelve `success = false` con `errorMessage`, pero sin respuesta.
2. **El canal se lee y se ecoa, pero no filtra.** `result.midiChannel = channel`
   y `korgAck` construye `F0 42 3n 58 23/24 F7` con el canal del emisor; las
   respuestas de volcado usan ese mismo canal. No hay ninguna comprobación de que
   el `0x3n` coincida con un canal configurado.
3. **El contrato compartido etiqueta por su cuenta.** `parseKorgDumpResponse`
   devuelve `modelId: "korg-microkorg"`, `profile: 1` y `name: "program_" + i`
   para cualquier contrato que lo herede, incluido el MS2000. N16 cubre el
   nombre; el modelo y el perfil son el mismo defecto por otra puerta.
4. **No hay formato SysEx para Supersix.** El identificador de familia es `0x58`
   y el programa son 254 B; 32 voces, 512 DWGs, 8 Virtual Patches o divisiones
   0..15 no caben ahí. I3 aísla el DSP, pero no define qué se emite por el cable.
5. **La cobertura de funciones no está enumerada.** `0x10`, `0x0E`, `0x1C`,
   `0x40`, `0x41`, `0x4C`, `0x11`, `0x4E`, `0x23`/`0x24` viven en una cadena de
   `if/else` con resultados asimétricos; no hay tabla ni test que las recorra.

### 14.2 Fichas

#### S1 — Resultado explícito: prohibido el éxito silencioso `[Paridad]`

**Problema.** Tres ramas del parser dicen «bien» sin haber hecho nada: `0x41`
con payload que no decodifica, `0x41` con parámetro desconocido y `0x4E` (Mode
Change). El bridge, el informe (X7/N6) y la telemetría leen `success` y no pueden
saber si el mensaje se aplicó o se ignoró.

**Propuesta.**

- Un campo `outcome` en `SysExParseResult` con el vocabulario de N3: `applied`,
  `ignored`, `unsupported`, `rejected`, más `reason` (id o código).
- `0x4E`: implementarlo o declararlo `unsupported` explícito; nunca `success`
  sin cambio de estado.
- `0x41` desconocido: `ignored` con el id recibido, no `success`.
- Test que recorra cada función y compruebe que su `outcome` coincide con la
  matriz de S4.

**Criterio de aceptación.** Ninguna rama devuelve `success` sin cambio de estado
a menos que `outcome === 'ignored'` y haya motivo; el informe puede listar los
mensajes ignorados.

**Por qué.** Un no-op que responde «ok» sobrevive años; es exactamente lo que ha
pasado con `0x4E`.

#### S2 — Política de canal `0x3n` y eco `[Paridad]`

**Problema.** El canal del emisor se lee, se guarda en `result.midiChannel` y se
ecoa en los ACK y en los volcados: eso ya está bien. Lo que no existe es una
política: el plugin acepta un `0x40` dirigido al canal 16 igual que al 1. Con dos
instancias en el mismo bus, o emulando un equipo, eso aplica el mensaje dos veces.

**Propuesta.**

- `acceptAllChannels` (por defecto `true` en plugin, `false` en modo equipo) y
  `deviceChannel` cuando I8 implemente Global Data.
- Nunca filtrar los ACK de entrada (`0x23`/`0x24`), que son del equipo al host.
- Tests: `0x3n` para n = 0..15, eco correcto en ACK y volcado, y frame de otro
  canal ignorado cuando el filtro está activo.

**Criterio de aceptación.** Con filtro activo, un dump de otro canal no cambia
estado y el motivo queda registrado; el eco sigue usando el canal del emisor.

**Por qué.** Es barato y evita el caso más difícil de depurar: dos instancias
respondiendo al mismo mensaje.

#### S3 — Identidad y formato SysEx propios de Supersix `[Supersix]`

**Problema.** `0x58` y 254 B son el contrato de la familia MS2000/microKORG. El
estado de Supersix (32 voces, 512 DWGs, 8 Virtual Patches, divisiones 0..15) no
cabe, y si se emite como `0x58` el archivo miente: M3/I1 lo interpretarán como
MS2000 o microKORG y un equipo real lo leería mal.

**Propuesta.**

- Identificador de familia propio de Supersix y formato versionado de programa y
  banco, con un **núcleo de 254 B compatible** para poder extraer la parte fiel.
- Nunca se emite en MS2000/microKORG; el BankManager lo reconoce y lo asigna a
  slots Supersix, y la exportación a `0x58` queda como conversión explícita.
- Test de ida y vuelta y de rechazo cuando el perfil destino no es Supersix.

**Criterio de aceptación.** Un volcado Supersix conserva todo su estado, no se
confunde con `0x58` y no puede escribirse en un slot fiel sin conversión avisada.

**Por qué.** Es la libertad de Supersix sin contaminar a los otros dos perfiles,
que es la regla del proyecto.

#### S4 — Matriz de cobertura de funciones por perfil `[Ambos]`

**Problema.** La cobertura real (`0x10`, `0x0E`, `0x1C`, `0x40`, `0x41`, `0x4C`,
`0x11`, `0x4E`, `0x23`/`0x24`) solo se puede reconstruir leyendo el `if/else`.
No hay forma de saber si una función falta, se ignora a propósito o se rechaza,
y `0x4E` demuestra que una rama muerta puede quedarse años.

**Propuesta.**

- Tabla `code × perfil × outcome` (`applied`, `ignored`, `unsupported`,
  `rejected`, `n/a`) como dato, generada desde una fuente única y publicada en
  B4.
- Test que compruebe que cada código declarado tiene rama y cada rama tiene
  declaración; la matriz y S1 comparten el mismo vocabulario.
- Incluir el tamaño mínimo y el payload esperado por código (6 B sin payload,
  297 B, 37.163 B…).

**Criterio de aceptación.** Añadir una función nueva exige una fila; quitar una
rama hace fallar el test; la doc del protocolo se genera de la matriz.

**Por qué.** Es la forma más barata de que el protocolo deje de ser arqueología.

---

## 15. Coherencia de perfiles y cobertura C++/Web

> **Estado:** revisión 2026-11-16. Nada implementado. Complementa a M3/M4 (perfil
> y política única), I5 (manifiesto), I7 (vectores), X4 (detección por payload) y
> F1 (fixtures): aquí va lo que hace que esas piezas no diverjan entre capas.

### 15.1 Lo verificado esta pasada

1. **`Scripts/hardware_profiles.js` solo contiene `HARDWARE_ARP_RESOLUTION`**
   (`minIndex: 2`, `maxIndex: 7`). El «manifiesto de capacidades» de I5 existe
   como archivo, pero todavía no es la tabla canónica que I5 describe.
2. **El ROM de fábrica está duplicado sin gate.** `factoryPreloadRom.gen.js`
   declara «Auto-generated from Source/State/MS2000FactoryPreloadData.h
   (128 x 254 bytes = 32,512 bytes)», pero ningún script de `Scripts/` lo genera
   ni lo comprueba: `package.json` solo tiene `check:registry` y `check:wasm`.
   Si el header C++ cambia, el WebUI sigue sirviendo 32.512 B obsoletos y nadie
   se entera.
3. **Hay tres detectores con reglas distintas.** C++ `rawLooksLikeMicrokorg`
   (con guardia de bits reservados), JS `detectKorgSynthModeFromRaw` (una línea:
   `(0x0E | 0x0F) !== 0`) y JS `detectKorgProgramProfile` (recorre tramas y
   perfiles de payload). El de una línea es justamente el que decide cambiar el
   perfil del motor en `app.js`.
4. **El import cambia el perfil global sin preguntar.** `app.js` llama a
   `bridge.setSynthProfile(1)` cuando detecta un payload microKORG y el modo
   activo no es 1. No es lo mismo que asignar perfil a un slot: cambia el motor
   del proyecto.
5. **No hay prueba diferencial C++↔JS.** `uxMasterPlanParity.test.js` es solo
   JS y I7 propone vectores de códec, no comparar la salida completa de las dos
   implementaciones para el mismo estado.

### 15.2 Fichas absorbidas

Estas ideas no mantienen una ficha propia: su contenido ya vive en la fila
canónica del roadmap y en la ficha indicada. Así no hay dos descripciones de la
misma regla.

| ID | Canónico | Qué se conserva |
|---|---|---|
| **C1** | **F3 + N18** | La cadena versionada de fixtures queda en F3; el preflight de artefactos generados (ROM de fábrica, registry, contratos, wasm) en N18. |
| **C2** | **S4 + W8** | La matriz de funciones del protocolo por perfil queda en S4; el mapa de tests por capa y el gate agregado en W8. |
| **C3** | **I7 + X3** | Los vectores de conformidad JS↔C++ quedan en I7; el pipeline completo de banco en X3. |
| **C4** | **X4 + F4** | La regla única de detección queda en X4; los goldens de borde y el centinela en F4. |
| **C5** | **I12** | La precedencia de perfil, `ProfileResolution` y el consentimiento ya están en I12. |

---

## 16. arpResolution y fixtures Korg: lo que queda

> **Estado:** revisión 2026-11-16. Nada implementado. Complementa a I5/N13
> (tabla canónica y offsets), F1–F6 (fixtures) y X4/F4 (bordes de detección).

### 16.1 Lo verificado esta pasada

1. **La cobertura JS es buena.** Existen `arpResolutionOptions.test.js` (6 vs 16),
   `arpResolutionClamp.test.js` (tabla 0..15 → 2..7),
   `arpResolutionExportGuard.test.js` (bloquea 0, 1 y 8..15),
   `arpResolutionCodec.test.js` (los seis valores, `0x23 = valor − 2`) y C++
   `testEngineArpResolutionClamp`. No hace falta repetirla.
2. **El clamp no distingue perfiles en el import.** `ARP_RES_TABLE` es
   `[2..7]` y el decodificador hace `ARP_RES_TABLE[Math.min(5, raw[0x23])]`: un
   `0x23 = 9` se convierte en **1/4 (7)** sin aviso, en cualquier perfil.
3. **El encoder también recorta en silencio.** `raw[0x23] =
   clampByte(round(valor) − 2, 0, 5)`; solo el *guard* de exportación evita la
   degradación, así que cualquier ruta que no lo llame (preview, banco, un futuro
   caller) escribe 1/4 donde había 1/2.
4. **`0x41` no aplica el clamp de perfil.** En `applyParameterChange41` hay
   ramas para `ArpRange`, `SeqLastStep`, `EqFreq`, `EqGain`, `SeqMotionInv` y
   `GatePercent`, pero **no para `Xform::ArpRes`**: un `0x41` con `0x23 = 10` en
   microKORG guarda 10, el motor suena 7 y la exportación se bloquea después.
5. **El WASM no tiene prueba de comportamiento.** `WasmBridge.cpp` recorta
   `arpResolutionRaw_` a 0..15 y llama a `setMicroKorgProfile(isMicroKorg)`, pero
   los tests `wasm*` son de bridge, host, banner y fecha: no hay ninguno que
   compare la tabla de clamp ni el `0x23` exportado.
6. **El fixture declara el offset pero no el valor esperado.** `fixture.json`
   tiene `arpResolution: 35`, y sin embargo la expectativa semántica (2..7, label
   «1/12») vive en el código de cada test. No hay golden con `0x23` fuera de
   2..7 ni con arp apagado y resolución distinta de la de INIT.

### 16.2 Fichas

#### R4 — `0x41` con clamp de perfil para `arpResolution` `[Paridad]`

**Problema.** `MS2000HardwareProgram::applyParameterChange41` no trata
`Xform::ArpRes`: asigna `engineVal = value14` sin recortar. En microKORG, un
editor externo (o el bridge) puede enviar `0x23 = 10`; el APVTS guarda 10, el
motor recorta a 7 al sonar y `getArpResolutionExportIssue` bloquea la
exportación. Tres capas con tres valores distintos del mismo parámetro.

**Propuesta.**

- Rama `ArpRes`: en microKORG, recortar a 2..7 y registrar `clamped`; en MS2000,
  aceptar 0..5 del hardware y recortar el resto; en Advanced/Supersix, 0..15.
- Lo mismo en `buildParameterChangeForEngineParam` al emitir, para no mandar un
  `0x23` que el equipo no entiende.
- Test: `0x41 0x23 = 10` en microKORG deja 7 (no 10), con `outcome = clamped`
  (S1); en MS2000 y Advanced, el valor esperado por perfil.

**Criterio de aceptación.** El valor guardado, el que suena y el que se exporta
son el mismo tras cualquier `0x41`; el recorte queda registrado.

**Por qué.** Es la única incoherencia de `arpResolution` que hoy se puede
provocar desde fuera del plugin con un mensaje válido.

#### R3 — Política para `0x23` fuera de rango y fin del recorte silencioso `[Ambos]`

**Problema.** `ARP_RES_TABLE[Math.min(5, raw[0x23])]` hace que `0x23 = 9` sea
1/4 sin decirlo, y el encoder hace `clampByte(valor − 2, 0, 5)`, que degrada
1/2 a 1/4 si alguien no llamó al guard. El resultado depende de qué ruta se usó,
no del archivo.

**Propuesta.**

- Política única y explícita por perfil: MS2000/microKORG, `0x23 > 5` → `clamped`
  con motivo y valor original conservado para el round-trip si se decide
  preservar el byte; archivo corrupto → `rejected`.
- El encoder **falla** en vez de recortar cuando el valor no es representable;
  el recorte de preview sigue siendo explícito y separado.
- Tests: `0x23` 6, 7, 9, 127 en import y export, en ambos perfiles, con el
  `outcome` de S1.
- Nota Supersix: mientras no exista S3, un programa con 8..15 no se puede
  exportar a `0x58`; el bloqueo debe ser explícito (`unsupported`), no un
  recorte a 1/4.

**Criterio de aceptación.** Ningún valor de `0x23` cambia de significado sin un
`outcome` que lo declare; importar y reexportar un archivo fuera de rango no
produce un byte distinto sin aviso.

**Por qué.** Un byte fuera de rango es el caso típico de archivo de otra versión
o de otro perfil; convertirlo en 1/4 es exactamente el tipo de pérdida silenciosa
que el resto del roadmap intenta eliminar.

#### R2 — Matriz de fixtures de resolución y `expectedParams` `[Ambos]`

**Problema.** El manifiesto declara dónde está `0x23` pero no qué significa: los
tests repiten a mano «2..7», «1/12» y «valor − 2». No hay fixture con los seis
valores, ni con `0x23` fuera de rango, ni con arp apagado y resolución no INIT.

**Propuesta.**

- Añadir `expectedParams` al `fixture.json` (nombre, `arpResolution`,
  `arpResolutionLabel`, `arpGate`, `kbdOctave`, `triggerLength`,
  `triggerPattern`, `profile`) y consumirlo desde `WebUI/tests/helpers` y desde
  `DSPCoreTests`, en vez de repetir números.
- Programa fixture por valor de hardware (seis) generado por
  `make_golden.mjs --variant`, más dos de borde: `0x23 = 9` (fuera de rango) y
  arp apagado con `0x25 = +2`.
- Mantener un solo `.syx` versionado por caso y el hash en el manifiesto.

**Criterio de aceptación.** Cambiar una expectativa se hace en el manifiesto y
fallan ambos lados; los seis valores y los dos bordes tienen fixture propio.

**Por qué.** El fixture es el contrato entre capas; si la semántica vive en los
tests, cada capa puede interpretar el mismo byte de forma distinta.

**ID absorbido:** **R1 → W4** (§22.3). W4 cubre la paridad de
comportamiento WASM 16×3 y las transiciones; no se duplica aquí.

---

## 17. Política de arpResolution y su exportación

> **Estado:** revisión 2026-11-16. P3 implementado (guard nativo + test); P1, P2
> (política por slot) y P4 siguen abiertos. Extiende R3 (§16): aquella
> trata el valor fuera de rango en el códec; esta, quién decide, dónde se aplica
> y qué pasa con un banco entero.

### 17.1 Lo verificado esta pasada

1. **El C++ no bloquea: recorta.** `Xform::ArpRes` decodifica
   `min(fieldValue, 5) + 2` y codifica `clamp(iv, 2, 7) − 2`. El comentario dice
   «la división más cercana», pero es un clamp: `0x23 = 9` → 1/4 y un APVTS
   con 11 → `0x23 = 5` (1/4), sin aviso.
2. **El guard existe solo en JS.** `bridgeCore.send` intercepta
   `exportSysexProgram` y `exportSysexBank`, y `lcdProgrammer`/`app.js` avisan;
   no hay equivalente en `createProgramDumpForProfile` ni en
   `buildAllDataDump`. Cualquier ruta nativa (menú del host, banco) degrada en
   silencio.
3. **El guard de banco mira el valor vivo, no los slots.** Bloquea
   `exportSysexBank` con `paramStore.get('arpResolution')`, no con el `0x23` de
   cada plaza. O bloquea un banco entero por el programa activo, o no ve el
   problema de una plaza concreta.
4. **Hay una contradicción sobre el MS2000.** `hardware_profiles.js` y el
   comentario de `Xform::ArpRes` dicen que el hardware solo expone `0x23 = 0..5`;
   `arpResolution.js` dice que «MS2000 y Advanced usan las 16» y
   `arpResolutionOptions.test.js` exige 16 opciones para `synthMode = 0`.
5. **El DSP del MS2000 usa las 16.** `SynthEngine.cpp` solo llama a
   `setMicroKorgProfile(true)` con `synthMode == 1`; en MS2000 el arpegiador
   acepta 0..15, incluidas divisiones que el formato no puede escribir.
6. **El mensaje del guard es prosa.** `getArpResolutionExportIssue` devuelve
   `message` en inglés; UI, informe y telemetría no tienen un código estable.

### 17.2 Ranking

| # | ID | Idea | Ámbito | Por qué |
|---|----|------|--------|---------|
| 1 | **P1** | **Resolver 6 vs 16 en MS2000 y alinear UI, DSP y exportación** | Paridad | El repo se contradice y el DSP del MS2000 suena divisiones que el formato no guarda |
| 2 | **P3** | **Guard en el borde nativo: decidir en C++, no solo en JS** | Ambos | Hoy el JS bloquea y el C++ recorta: la misma acción tiene dos resultados |
| 3 | **P2** | **Política de banco: un slot no representable** | Ambos | El guard de banco usa el valor vivo, no el de cada plaza |
| 4 | **P4** | **Código de error estable para bloquear/recortar** | Ambos | UI, informe y telemetría dependen de una frase en inglés |

### 17.3 Fichas

#### P1 — Resolver 6 vs 16 en MS2000 y alinear UI, DSP y exportación `[Paridad]`

**Problema.** Tres piezas no coinciden: el comentario de `Xform::ArpRes` y
`hardware_profiles.js` afirman 6 divisiones de hardware; `arpResolution.js` y su
test afirman 16 para MS2000; y el arpegiador del MS2000 (`setMicroKorgProfile`
solo en microKORG) acepta las 16. Si el hardware tiene 6, el DSP del MS2000 no es
fiel y la UI ofrece valores que no se pueden exportar.

**Propuesta.**

- Decidir con la MIDI Implementation/manual del MS2000 (no con un comentario) y
  dejarlo en una sola fila de capacidad (I5) con evidencia y fecha.
- Alinear las tres capas con esa decisión: opciones de UI, clamp del arpegiador
  en `SynthEngine`/`WasmBridge` y representabilidad en `0x23`.
- Si el MS2000 tuviera 16, entonces el formato debe poder escribirlas (y hoy no:
  `0x23` es 0..5) y habría que documentar la extensión; si tiene 6, MS2000 y
  microKORG comparten clamp y solo Advanced conserva 16.

**Criterio de aceptación.** Las tres capas dan el mismo conjunto para
`synthMode = 0`, con un test que falla si UI, DSP y exportación discrepan; la
decisión queda citada con su fuente.

**Por qué.** Es la raíz de la política: sin saber cuántas divisiones tiene el
equipo, el guard es un parche sobre una ambigüedad.

#### P3 — Guard en el borde nativo: decidir en C++, no solo en JS `[Ambos]`

**Problema.** `bridgeCore.send` bloquea la exportación si el valor no es
representable, pero el C++ que construye las tramas no: `Xform::ArpRes`
recorta a 1/4. Si la exportación entra por una ruta nativa (menú del host, banco,
un futuro consumidor del bridge nativo), el mismo botón produce un archivo
distinto según el camino.

**Propuesta.**

- Una función C++ `ExportDecision` por programa (`representable` /
  `clamped(value, reason)` / `unsupported`), usada por `createProgramDumpForProfile`
  y `buildAllDataDump`; el clamp deja de ser implícito en `Xform::ArpRes`.
- Exponerla al bridge para que la UI muestre el mismo motivo que el host.
- Test: exportar con `arpResolution = 11` por la ruta nativa devuelve
  `unsupported`, no `0x23 = 5`.

**Criterio de aceptación.** Ninguna ruta de exportación escribe un `0x23`
distinto del valor efectivo sin una decisión explícita; C++ y JS dan el mismo
veredicto para los 16 valores.

**Por qué.** El guard que no cubre todas las rutas no es una política: es una
suerte.

#### P2 — Política de banco: un slot no representable `[Ambos]`

**Problema.** El guard de `exportSysexBank` usa `paramStore.get('arpResolution')`
(la del programa activo), no el `0x23` de cada plaza. No puede ver una plaza
problemática, y puede bloquear un banco entero por un valor vivo que solo afecta
a la plaza activa.

**Propuesta.**

- Definir la política: (a) bloquear el banco y listar las plazas afectadas, o
  (b) exportar con esas plazas neutralizadas a 1/4 y un informe por slot. Elegir
  una y documentarla; no mezclar.
- El chequeo recorre los 128 `raw[0x23]` (y el valor vivo solo para la plaza
  activa, que se refresca desde el APVTS).
- El informe (X7) lista plaza, valor y acción.

**Criterio de aceptación.** Un banco con una plaza no representable produce el
mismo resultado por cualquier entry point y el informe nombra la plaza; un banco
con todas las plazas válidas nunca se bloquea.

**Por qué.** Un guard que mira el valor equivocado falla en las dos direcciones:
bloquea de más y no ve el slot malo.

#### P4 — Código de error estable para bloquear/recortar `[Ambos]`

**Problema.** `getArpResolutionExportIssue` devuelve `message` en inglés; la UI
muestra «EXPORT BLOCKED / USE 1/24..1/4» y el informe no tiene un identificador
que pueda traducir o comparar.

**Propuesta.** `{ code: 'arp_resolution_not_representable', index, label,
profile, action }` con el vocabulario de N3/S1; la prosa queda como
presentación. Tests que comparen códigos, no frases.

**Criterio de aceptación.** Cambiar el texto no rompe tests ni telemetría; el
informe agrupa por código.

**Por qué.** Es barato y hace que el bloqueo sea auditable y traducible.

---

## 18. Salud del motor: sample rate, estabilidad numérica, confianza y estado

> **Estado:** revisión 2026-11-16. Nada implementado. Mira el motor y el estado,
> no el protocolo ni el banco; complementa M7 (parseo fuera del audio thread) y
> la línea de calibración contra el oráculo.

### 18.1 Lo verificado esta pasada

1. **El motor se prueba a una tasa fija por suite.** `DummyProcessor` prepara
   `engine.prepare(44100.0, 480)`; otros casos usan 48000; la EQ comparada prueba
   32/44.1/48 kHz y el portamento compara 44.1/96 solo en su fórmula. No he visto
   ningún `SynthEngine::prepare(96000)` en los tests.
2. **No hay guardas numéricas en `Source/Core`.** La búsqueda de
   `isnan`/`isFinite`/denormal no devuelve nada; existe
   `DSPUtils::validateSampleRate`, pero no un saneado de la señal por bloque.
3. **Hay banco de pruebas de CPU, pero no es una puerta.**
   `Tools/Benchmarks/ProcessBlockBenchmark.cpp` fija 48 kHz/512 y un presupuesto
   de ~10,7 ms por bloque; no he visto que se ejecute en un check ni que cubra
   32 voces + FX + vocoder.
4. **El estado nativo está versionado (v1/v2) y el del host no.** El bloque de
   presets tiene migración y tests; el estado del plugin (APVTS) no declara
   versión ni tiene prueba de «proyecto viejo abierto con build nuevo».
5. **No hay mapa de confianza de fidelidad.** El roadmap y los DOCS dicen qué
   está medido contra el oráculo (INIT, 8 presets, EG/LFO contra tablas), pero no
   existe una tabla única que diga, por módulo DSP, «medido / derivado del
   firmware / supuesto».

### 18.2 Ranking

| # | ID | Idea | Ámbito | Por qué |
|---|----|------|--------|---------|
| 1 | **Q1** | **Matriz de sample rate del motor completo (44.1/48/96)** | Paridad | Los coeficientes de filtro/EG/LFO/arp deben ser invariantes y solo se prueban a una tasa por suite |
| 2 | **Q2** | **Saneado numérico y test de extremos** | Paridad | Un NaN o un denormal en `Source/Core` puede envenenar la salida o disparar la CPU sin que nada lo detecte |
| 3 | **Q3** | **Mapa de confianza de fidelidad por módulo DSP** | Paridad | Sin él, «fiel al original» no distingue lo medido de lo supuesto |
| 4 | **Q4** | **Render determinista + presupuesto de CPU como puerta** | Ambos | El benchmark existe pero no bloquea; una regresión de rendimiento o un render no determinista pasan inadvertidos |
| 5 | **Q5** | **Versión del estado del plugin y matriz de migración** | Ambos | Los presets nativos migran; el proyecto del DAW no tiene versión ni prueba de compatibilidad |

### 18.3 Fichas

#### Q1 — Matriz de sample rate del motor completo `[Paridad]`

**Problema.** Las suites preparan el motor a 44,1 kHz o a 48 kHz según el caso, y
96 kHz solo aparece en la fórmula del portamento y en la EQ comparada. Un error
de coeficiente dependiente de la tasa (filtro, EG, LFO, arp, delay) puede pasar
con una tasa y fallar con otra.

**Propuesta.**

- Un test de motor que prepare el mismo preset a 44,1, 48 y 96 kHz y compare
  magnitudes invariantes: frecuencia de corte medida, tiempo de EG al 63 %,
  periodo del LFO, pasos por segundo del arp y tiempo de delay.
- Tolerancias explícitas por magnitud (cents, %, muestras), no igualdad de
  muestras.
- Cubrir también el vocoder y el Mod FX, que son los que más cambian con la tasa.

**Criterio de aceptación.** Las tres tasas dan las mismas magnitudes dentro de
la tolerancia declarada; un coeficiente mal escalado falla con la tasa y la
magnitud en el mensaje.

**Por qué.** 96 kHz es una configuración real de estudio y hoy es la tasa menos
probada del motor.

#### Q2 — Saneado numérico y test de extremos `[Paridad]`

**Problema.** En `Source/Core` no hay comprobaciones de NaN/Inf ni de denormales.
Una resonancia extrema, un feedback de delay al máximo o un vocoder con entrada
silenciosa pueden producir NaN o denormales; el NaN se propaga y el denormal
multiplica la CPU sin avisar.

**Propuesta.**

- Saneado por bloque en la salida del motor (y por voz en los puntos de riesgo):
  si un valor no es finito, sustituirlo por 0 y contar el evento; flush-to-zero
  para denormales.
- Test de extremos: presets con resonancia máxima, delay feedback 100 %, LFO a
  máxima velocidad, vocoder sin entrada; el render debe ser finito y el contador
  de saneados, cero en los presets normales.
- Exponer el contador en el diagnóstico (sin spam de log por muestra).

**Criterio de aceptación.** Ningún preset produce NaN/Inf en la salida; los
presets normales no disparan el saneado; el coste medido es despreciable.

**Por qué.** Un NaN es el fallo más caro de diagnosticar en un plugin: suena a
silencio o a caos y no deja rastro.

#### Q3 — Mapa de confianza de fidelidad por módulo DSP `[Paridad]`

**Problema.** El proyecto afirma fidelidad al hardware, pero la evidencia está
repartida: INIT y 8 presets medidos contra el oráculo, EG/LFO contra tablas del
firmware, filtro contra la ROM, arp contra la MIDI Implementation. No hay una
tabla que diga qué módulo está **medido**, cuál **derivado** y cuál **supuesto**,
ni con qué fecha y contra qué fuente.

**Propuesta.**

- `DOCS/fidelity_map.md` con una fila por módulo (osciladores, filtro, EG1/EG2,
  LFO1/2, Mod FX, Delay, EQ, Vocoder, Arp, Mod Seq, Voice allocation) y tres
  columnas: estado (`measured`/`derived`/`assumed`), fuente y fecha, y el test que
  lo respalda.
- Regla: un módulo `assumed` no puede usarse como argumento de paridad en una
  discusión; la fila debe enlazar su medición pendiente.
- Generar la tabla desde las etiquetas de los tests (W8) para que no envejezca.

**Criterio de aceptación.** Cualquier afirmación de fidelidad se puede situar en
una fila con evidencia; los módulos `assumed` tienen una tarea de medición
asociada.

**Por qué.** Es la diferencia entre «creo que es fiel» y «sé dónde es fiel y
dónde no», y orienta el esfuerzo de calibración mejor que cualquier lista de
deseos.

#### Q4 — Render determinista + presupuesto de CPU como puerta `[Ambos]`

**Problema.** Existe `ProcessBlockBenchmark` con presupuesto de 10,7 ms, pero no
se ejecuta como check y no cubre el peor caso (32 voces, Layer, vocoder, delay y
Mod FX). Tampoco hay prueba de que dos renders del mismo preset sean idénticos:
una fuente de aleatoriedad o un estado no reiniciado pasaría inadvertido.

**Propuesta.**

- Test de determinismo: renderizar dos veces el mismo preset con el mismo estado
  inicial y comparar hash de muestras.
- Convertir el benchmark en puerta con umbrales por perfil (MS2000/microKORG y
  Supersix) y peor caso declarado.
- Publicar el resultado en el informe de CI (W8), no como log suelto.

**Criterio de aceptación.** Un render repetido da el mismo hash; superar el
presupuesto falla con el preset y el tiempo medido.

**Por qué.** Rendimiento y determinismo son fidelidad práctica: un preset que
suena distinto en cada render no es comparable con el oráculo.

#### Q5 — Versión del estado del plugin y matriz de migración `[Ambos]`

**Problema.** El bloque nativo de presets tiene v1/v2 y migración probada, pero
el estado del plugin (APVTS) no declara versión. Un proyecto guardado con un
build antiguo se abre sin saber qué campos faltan, y B1 añadirá un campo más
(`kbdOctave`) que necesitará su propia migración.

**Propuesta.**

- `stateVersion` en el estado del plugin y una matriz de migración por versión
  (campos añadidos, defaults, campos retirados).
- Test: cargar un estado v1 y v2 guardado por fixtures y comprobar que los
  parámetros resultantes son los esperados, sin inventar valores.
- Reutilizar la política de B1: un campo nuevo ausente se declara, no se
  interpreta como 0.

**Criterio de aceptación.** Abrir un estado viejo produce un estado conocido y
documentado; ningún campo nuevo aparece con un valor inventado.

**Por qué.** Es el mismo problema que B1 resuelve para el banco, pero en el
archivo que el usuario guarda en su proyecto de DAW, que es el que más le importa.

### 18.4 Regla

Todo lo anterior es **paridad y salud del motor**: Q1/Q2 corrigen fidelidad, Q3 la
hace auditable, Q4/Q5 protegen el resultado. Nada autoriza a cambiar el DSP de
MS2000/microKORG para acomodar Supersix; Supersix puede tener sus propias tasas,
voces y presupuesto, pero no puede relajar estas pruebas para los perfiles fieles.

---

## 19. Ampliación 2026-11-16 — Exportación, host empaquetado, audio thread y Supersix

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> Extiende §17 (P3 ya cerró el borde C++) y usa N18/W8 (C1/C2 absorbidos), y aplica la regla de §1
> (Supersix libre, fieles intactos). No repite N2 (importación), N8 (códecs),
> Q4 (rendimiento) ni B3 (tests del banco): cada ficha dice qué añade.

### 19.1 Lo verificado esta pasada

- **La exportación `.syx` tiene cuatro productores y tres guardas distintas.** El
  inspector (`app.js::onExport`) valida con `getArpResolutionExportIssue`; el
  guardado y el auto-export pasan por `BridgeCore.send`; el host nativo ya bloquea
  en `BridgeActions` (P3, 2026-11-16); el banco bloquea en
  `WebUI/abdbank/src/core/syxExport.js` (añadido a mano en esta pasada). Que hoy
  no haya agujero es el resultado de cuatro revisiones, no de una arquitectura.
- **`WebUI/abdbank` es una copia sincronizada y volvió a editarse a mano.** El
  guard del banco y la propagación de `blockedReason` viven hoy solo en la copia;
  el origen (`ABDBankManager`/`ABDShared`) no los tiene. `package.json` ya declara
  `@abdsynths/bank-manager-ui` como dependencia de workspace, así que el iframe
  podría consumir el paquete en vez de la copia.
- **Falta un artefacto generado en este checkout.** Sin
  `WebUI/src/contracts/gen/modelContracts.gen.js`, tests como
  `hostModelAnnouncement.test.js` o `arpResolutionExportGuard.test.js` fallan en
  aislamiento con `TypeError: Cannot read properties of undefined (reading
  'modelId')` en `hostModel.js:26`; el error no dice qué regenerar ni con qué
  comando. N18 propone un `--check`, pero no un preflight que evite el rojo.
- **El plugin empaquetado no tiene prueba de extremo a extremo.** El cableado del
  bridge se comprueba con mocks (`ABDKnob`, `LcdProgrammer`) y con lectura del
  fuente de `app.js` (aserción de cableado del gate); WebView2, el
  `ResourceProvider` y `window.__synthBridge` solo se ejercitan a mano.
- **No hay presupuesto ni puerta de RT-safety.** Ninguna prueba afirma que
  `processBlock` no asigne, no bloquee y no registre; Q4 mide CPU y determinismo,
  no tiempo real.
- **El display del gate ya está alineado en tres superficies distintas.** La
  WebUI y el parámetro nativo del host muestran 0..100 % en los tres perfiles;
  el registro declara `displayScale` y el APVTS conserva 0..127. N7 queda cerrada
  sin rama por `synthMode`.
- **No existe nada de MPE, microtuning, oversampling, undo ni puerta de
  accesibilidad.** Son las ausencias que más pesan en producto, no en paridad.

### 19.2 Ranking

El orden combina riesgo de pérdida, coste de oportunidad y si la idea desbloquea
(o bloquea) a otras. No es un orden de implementación.

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 51 | **B5** | **Un solo BankManager: eliminar el fork `WebUI/abdbank`** | Ambos | Cada edición manual en la copia agranda la deriva; el guard del banco ya vive solo ahí. Es la fuente única que AGENTS.md exige y la deuda que más crece. | Nuevo |
| 52 | **N17** | **Un solo productor de `.syx` y test de perímetro** | Ambos | El bypass de esta sesión no fue un bug de una función, sino de cuatro productores con guardas distintas. P3 cierra el C++ actual, no la clase de regresión. | Nuevo |
| 53 | **Q6** | **Puerta de RT-safety del audio thread** | Ambos | Un `new`, un lock o un log en `processBlock` produce clics que ninguna suite de paridad detecta; hoy no hay ni presupuesto ni prueba. | Nuevo |
| 54 | **T1** | **E2E del plugin empaquetado (WebView2) en host real** | Ambos | Las regresiones de cableado (formateador del knob, guard, eco del LCD) solo se ven en el plugin real; las suites actuales las taparían. | Nuevo |
| 55 | **N18** | **Preflight de artefactos generados y error accionable** | Ambos | Un checkout sin contratos generados falla con un `TypeError` opaco; un `pretest` y un error con el comando exacto convierten rojo en acción. | Nuevo |
| 56 | **X8** | **MPE y microtuning en Supersix** | Supersix | La libertad con más valor de producto y la que no puede existir en los perfiles fieles; aislada por N1, no toca la paridad. | Nuevo |
| 57 | **X9** | **Oversampling opcional en Supersix** | Supersix | Reduce el alias de los VA sin cambiar MS2000/microKORG (forzado OFF) y con latencia declarada. | Nuevo |
| 58 | **N19** | **Contrato y hardening del bridge WebView2** | Ambos | El bridge ejecuta acciones privilegiadas desde JS sin esquema, tamaño ni origen; es la mayor superficie de confianza del plugin. | Nuevo |
| 59 | **U1** | **Undo/redo de edición en la WebUI** | Ambos | Editar es destructivo hasta el WRITE y solo existe COMPARE A/B; un arrastre accidental no se deshace. | Nuevo |
| 60 | **U2** | **Puerta de accesibilidad y teclado** | Ambos | La UI imita un panel físico; sin gate, foco, etiquetas y contraste se rompen sin aviso. | Nuevo |

### 19.3 Fichas

#### B5 — Un solo BankManager: eliminar el fork `WebUI/abdbank` `[Ambos]`

**Problema.** `WebUI/abdbank/` es un artefacto sincronizado desde
`ABDBankManager`/`ABDShared` (AGENTS.md prohíbe editarlo a mano como fork). En
esta pasada el guard de `0x23` y la propagación de `blockedReason` se añadieron
solo a la copia (`src/core/syxExport.js`, `src/core/exportEngine.js`); el origen
no los tiene. El ROADMAP ya registra que `ABDBankManager` conserva offsets
antiguos (`0x71`, `0x0C`/`0x25`) hasta regenerar sus contratos, y
`package.json` ya declara `@abdsynths/bank-manager-ui` como dependencia de
workspace: la infraestructura para consumir el paquete existe, pero el iframe
sigue cargando la copia.

**Propuesta.**

- Inventariar qué existe solo en la copia (bridge, contratos, `app.js` del banco)
  y **fusionarlo primero en el origen**; el guard del banco y su test son el
  primer candidato.
- Cambiar el iframe para consumir el paquete compartido (fuente o build
  versionado) y **borrar `WebUI/abdbank/src`** del repo; dejar solo el manifiesto
  del artefacto y su versión/hash.
- Gate: `check:bankmanager` compara el hash del paquete con el que declara el
  manifiesto y falla si alguien vuelve a editar una copia local.
- Regla de cambio: una feature del banco se implementa en el origen, se publica
  y el host la recibe sin tocar archivos del iframe.

**Criterio de aceptación.** No queda código del banco duplicado en este repo; un
cambio en el paquete compartido aparece en el plugin sin copiar archivos; una
edición local no declarada rompe CI; el guard de `0x23` y su test viven en el
origen y los consumen los dos repos.

**Por qué.** La copia ya costó dos incidentes (offsets divergentes y guard
manual); cada sincronización futura es una ocasión de perder un arreglo. Eliminar
el fork es más barato que sincronizarlo bien para siempre.

**No duplica.** B1–B4 (KBD por programa, hardware, tests y doc del banco) y N5
(perfil por slot) siguen siendo válidos; B5 cambia dónde viven, no qué hacen.

#### N17 — Un solo productor de `.syx` y test de perímetro `[Ambos]`

**Problema.** Hoy producen `.syx` cuatro caminos: inspector (`app.js::onExport`),
guardado (`saveCurrentPatch` → `BridgeCore`), host nativo
(`exportSysexProgram`/`exportSysexBank` en `BridgeActions`) y banco
(`buildSyxFile` en el iframe). Cada uno tiene su guarda, y `getSysExHexDump`
produce bytes sin descargar. La revisión de esta sesión encontró dos caminos sin
guarda (nativo y banco); P3 cerró el nativo actual, pero nada impide que un botón
nuevo, un menú del host o un diagnóstico vuelva a estampar tramas Korg por su
cuenta.

**Propuesta.**

- Un `ExportRequest { kind: program|bank|hex, source: live|slot, profile,
  resolution }` y un `ExportPlan { bytes, outcome, reasons[] }` con el vocabulario
  de N3/P4.
- Un solo productor por lenguaje: `WebUI/src/contracts/sysexExport.js` (usado por
  inspector, guardado y banco) y `SysExExporter` en C++ (usado por
  `BridgeActions`); `BridgeCore` deja de decidir y pide el plan.
- Test de perímetro: el test falla si aparece `buildKorgProgramDumpFrame`,
  `buildKorgBankDumpFrame`, `createProgramDumpForProfile` o
  `buildHardwareBankDumpResponse` fuera de esos módulos (lista blanca explícita).
- `getSysExHexDump` devuelve el mismo `outcome` que la exportación, no solo hex.

**Criterio de aceptación.** Añadir un productor fuera del módulo rompe CI; la
misma petición da el mismo `outcome` y los mismos bytes en JS y C++ (reutiliza
los vectores de I7/N8); un valor bloqueado no genera descarga ni hex «válido» sin
aviso.

**Por qué.** P3 arregló el agujero de hoy; N17 elimina la clase de agujero. Además
retira la lógica de guarda duplicada en tres sitios, que es donde se desincroniza.

**No duplica.** N2 es el pipeline de **importación**; P3 es la decisión C++ que
N17 reutiliza; N17 aporta el producto único y el gate arquitectónico.

#### Q6 — Puerta de RT-safety del audio thread `[Ambos]`

**Problema.** No hay presupuesto declarado ni prueba que afirme que el camino de
`processBlock` no asigna memoria, no toma locks y no escribe logs. Q2 cubre
NaN/denormales y Q4 CPU/determinismo, pero ninguno detecta una allocación oculta
en un callback, que es la causa clásica de clics y de `dropouts` que el usuario
atribuye al motor.

**Propuesta.**

- Hook de allocación solo en tests (sobrescribir `operator new` o el allocator de
  JUCE en la unidad de test) alrededor de `processBlock` y de los callbacks que
  tocan el motor; contador de allocaciones por bloque.
- Detector de locks (mutex instrumentado) y de `juce::Logger` en el mismo tramo;
  `juce::ScopedNoDenormals` verificado en el render.
- Auditoría de hilos: qué callback corre en audio thread (parámetros, MIDI, timers,
  `AsyncUpdater`) y cuáles pueden moverse al message thread; documentar el
  presupuesto por bloque.
- Gate en CI: warmup permitido, estado estacionario con 0 allocaciones y 0 locks;
  si falla, el informe nombra archivo y función.

**Criterio de aceptación.** Introducir un `std::vector::push_back`, un `new`, un
`std::function` que captura o un `juce::ScopedLock` en el camino caliente rompe el
test con nombre y línea; un preset de 32 voces + FX + vocoder pasa el presupuesto
de Q4 sin allocaciones en régimen.

**Por qué.** La paridad no sirve si el plugin cruje; y una allocación es invisible
tanto para los goldens como para el benchmark actual.

**No duplica.** Q4 pone techo de CPU; Q6 prohíbe el comportamiento no determinista
que produce clics.

#### T1 — E2E del plugin empaquetado (WebView2) en host real `[Ambos]`

**Problema.** Las regresiones de cableado se detectan hoy con mocks y con
aserciones sobre el texto de `app.js`: el test del formateador del gate tuvo que
leer el fuente para probar que el knob y el eco del LCD lo usaban. Eso no cubre
`ResourceProvider`, `window.__synthBridge`, la carga del iframe del banco, el
`alert` de exportación bloqueada ni el diálogo de descarga reales.

**Propuesta.**

- Arnés: compilar el plugin, instanciarlo en un host mínimo (o
  `juce::AudioPluginHost`) y abrir el editor WebView2 con puerto de depuración
  remota.
- Playwright por CDP sobre el WebView2 real; guion de humo: INIT, mover el gate y
  ver `Value: 50%` en el LCD, poner `arpResolution` 1/1 y comprobar que la
  exportación se bloquea y no descarga, abrir el banco y exportar un `.syx`.
- Artefactos: captura y log del bridge por caso; ejecución en CI de Windows con
  timeout acotado.

**Criterio de aceptación.** Quitar `displayFormatter: formatArpGateDisplay` del
knob, el guard del inspector o la guarda nativa hace fallar el E2E; el guion no
necesita pasos manuales y distingue «plugin no arrancó» de «aserción funcional».

**Por qué.** Es la única capa donde el usuario ve el producto; las suites
unitarias siguen verdes exactamente en las regresiones que más duelen.

**No duplica.** W8 agrega suites; T1 añade la capa empaquetada que ninguna suite
ejecuta.

#### N18 — Preflight de artefactos generados y error accionable `[Ambos]`

**Problema.** En este checkout falta
`WebUI/src/contracts/gen/modelContracts.gen.js`: dos tests fallan en aislamiento
con `TypeError: Cannot read properties of undefined (reading 'modelId')` en
`hostModel.js:26`. El mensaje no identifica el artefacto ni el comando, así que
parece un fallo de lógica. N18 propone un `check:generated`, pero un checkout
limpio sigue rojo antes de poder ejecutarlo.

**Propuesta.**

- `pretest`/`prebuild`: generar contratos, registry y ROM de fábrica (o verificar
  y salir con el comando exacto).
- Contrato de error: si un artefacto falta o está desfasado, lanzar
  `MissingGeneratedArtifact(path, npm run generate:...)` en vez de dejar que un
  `undefined` reviente lejos.
- CI desde clon limpio: `npm ci && npm test` sin pasos ocultos.

**Criterio de aceptación.** Un clon limpio ejecuta `npm test` sin `TypeError`
opaco; borrar un `.gen` produce una línea con la ruta y el comando; `--check` y
`pretest` dan el mismo veredicto.

**Por qué.** Un rojo por entorno enseña al equipo a ignorar el rojo, que es el
peor estado posible para una suite de paridad.

**No duplica.** F3/N18 cubren el gate de artefactos; N18 añade el preflight y el mensaje que
hacen que el gate sea utilizable.

#### X8 — MPE y microtuning en Supersix `[Supersix]`

**Problema.** Supersix es el modo libre, pero hoy comparte límites con los
fieles: no hay expresión por nota ni afinaciones alternativas. Son las dos
funciones que un VA moderno espera y que el hardware original no puede tener, así
que no compiten con la paridad si se aislan bien.

**Propuesta.**

- MPE: canal por nota, bend por nota con rango configurable, aftertouch y
  timbre/CC74 en la matriz de modulación; activación explícita en Supersix.
- Microtuning: importar Scala (`.scl`/`.kbm`) a una tabla por instancia, mostrada
  en Supersix; sin tocar la afinación de MS2000/microKORG.
- Todo el camino nuevo detrás de `isSupersix()` y cubierto por N1: un render de
  MS2000/microKORG debe ser bit a bit idéntico con la función activa o inactiva.
- Persistencia con Q5 (versión de estado) y exportación: el estado extendido no
  cabe en 254 B; hasta S3, no se exporta (se declara `unsupported`).

**Criterio de aceptación.** El mismo preset fiel produce el mismo hash con MPE y
microtuning activos; una nota MPE solo afecta a su voz; la tabla sobrevive a
guardar/cargar el proyecto; el `.syx` de un perfil fiel no cambia.

**Por qué.** Es valor de producto que no se puede conseguir en los modos fieles y
que, aislado, no arriesga la razón de ser del proyecto.

**No duplica.** N1 define el perímetro; X8 lo usa. S3 sigue siendo el formato
extendido de exportación.

#### X9 — Oversampling opcional en Supersix `[Supersix]`

**Problema.** Los osciladores VA y los shapers generan alias en las formas con
esquinas; no hay opción de sobremuestreo ni presupuesto de latencia declarado.
Los perfiles fieles no deben cambiar, porque el hardware es DSP a tasa fija.

**Propuesta.**

- 2x/4x alrededor de la etapa de oscilador + shaper/distorsión, con filtro de
  media banda y compensación de fase en el camino seco.
- Solo Supersix; en MS2000/microKORG forzado OFF y test de diferencia nula.
- Latencia declarada al host y coste medido con Q4; por defecto OFF.

**Criterio de aceptación.** Con 2x/4x baja el alias medido en un barrido de tonos
sin alterar la respuesta en banda; los perfiles fieles dan hash idéntico; la
latencia reportada coincide con la real.

**Por qué.** Es una mejora de calidad audible y barata de aislar; hacerlo solo en
Supersix evita romper la fidelidad y el determinismo de los goldens.

**No duplica.** Q1/Q4 miden tasas y CPU; X9 añade una opción de calidad con
latencia, no un cambio de motor fiel.

#### N19 — Contrato y hardening del bridge WebView2 `[Ambos]`

**Problema.** `BridgeActions::handleJsEvent` ejecuta acciones muy distintas
(actualizador, exportación de ficheros, MIDI, estado) desde mensajes de la página
sin un esquema versionado, límites de tamaño ni comprobación de origen
documentados. Un bug de la UI o contenido inyectado puede invocar acciones
privilegiadas; además, un mensaje enorme puede costar memoria o tiempo.

**Propuesta.**

- Esquema versionado por acción (`action`, `payload`, límites por campo), rechazo
  de desconocidos y de tamaños fuera de rango con código estable (P4/S1).
- Origen/canal: validar el frame que envía (synth vs iframe del banco) y separar
  acciones privilegiadas tras una capacidad explícita.
- Auditoría: log de acciones con tamaño y resultado; corpus de mensajes
  malformados, gigantes y de origen ajeno como test.

**Criterio de aceptación.** Ningún mensaje inválido llega a una acción
privilegiada; cada acción declara y respeta su límite; el corpus de abuso no
cambia el estado ni bloquea el audio thread.

**Por qué.** El WebView es la mayor superficie del plugin y el bridge es su
frontera de confianza; hoy la confianza es implícita.

**No duplica.** N12/N14 endurecen el parser SysEx; N19 endurece el canal JS→host.

#### U1 — Undo/redo de edición en la WebUI `[Ambos]`

**Problema.** La edición es destructiva hasta el WRITE: solo existe COMPARE A/B
contra el preset guardado. Un arrastre accidental en un knob o un cambio de
página no se puede deshacer, y el usuario no tiene historial de qué cambió.

**Propuesta.**

- Pila acotada de deltas de parámetros en `paramStore`, coalescida por gesto
  (`beginGesture`/`endGesture`) para que un arrastre sea un paso.
- Ctrl+Z / Ctrl+Shift+Z y botones en el LCD; aviso `UNDO <PARAM>`; sin escribir
  en el APVTS hasta que el valor se restaure.
- Alcance: edición del programa actual; cargar preset o escribir plaza limpia el
  historial. Tope de memoria declarado.

**Criterio de aceptación.** N ediciones se deshacen en orden inverso y se rehacen;
un arrastre cuenta como un paso; cargar un preset limpia la pila; el uso de
memoria está acotado y probado.

**Por qué.** Es la protección más barata contra la pérdida de trabajo en una UI
de knobs, y no toca el motor ni el formato.

#### U2 — Puerta de accesibilidad y teclado `[Ambos]`

**Problema.** La UI imita un panel físico con controles propios (knobs, sliders,
segmented, drawers). El foco, las etiquetas ARIA y el contraste se han ido
cubriendo a mano; no hay una prueba que impida que un drawer nuevo se abra sin
foco, que un knob no responda a las flechas o que un modal deje escapar el foco.

**Propuesta.**

- `axe-core` sobre las superficies principales (panel, drawers, LCD, banco) vía
  Playwright/T1, con umbral 0 violaciones.
- Guion solo-teclado: abrir/cerrar drawer, mover knobs con flechas, recorrer el
  LCD, confirmar WRITE, cerrar modales con Escape y comprobar que el foco vuelve
  al control de origen (reutiliza `overlayFocus`).
- Revisar contraste de los tokens de tema y etiquetas accesibles de los iconos.

**Criterio de aceptación.** Cero violaciones de axe en las superficies cubiertas;
el guion de teclado pasa completo; un modal no permite foco fuera mientras está
abierto.

**Por qué.** Es barato ahora y caro después; además mejora el uso real de un
panel que se maneja con teclado y ratón.

### 19.4 Orden y regla

**Orden sugerido.** B5 (antes de añadir nada más al banco, para no duplicar
trabajo) → N17 y N18 en el mismo sprint (ambos son baratos y desbloquean CI
fiable) → Q6 → T1 (usa N17/N18 como invariantes) → N19 → X8 → X9 → U1 → U2. X8 y
X9 no empiezan sin el test de aislamiento de N1.

**Regla.** Nada de esta sección autoriza a cambiar el DSP de MS2000/microKORG.
X8 y X9 viven detrás de `isSupersix()` y su criterio incluye un hash idéntico en
los perfiles fieles; si eso falla, la idea se rechaza, no se ajusta el golden.

---

## 20. Ampliación 2026-11-16 — Selector de resolución y paridad con el hardware

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> Extiende §16 (R2/R4) y §17 (P1–P4), que deciden el valor y la exportación;
> aquí se trata **la superficie donde el usuario elige**: qué opciones ve, qué
> etiqueta lee y qué ocurre cuando el valor guardado no es el que suena.

### 20.1 Lo verificado esta pasada

- **El selector ofrece 16 opciones en MS2000 y Advanced, y 6 en microKORG.**
  `renderArpDrawer` pasa `arpResolutionOptions(synthMode)` a `ABDSegmented` y un
  `valueResolver` que aplica `clampArpResolution`; el valor guardado no se
  reescribe (A2). Los tests cubren las opciones y el clamp puros, no el cableado
  del drawer.
- **El eco del LCD no usa el perfil.** `LcdProgrammer.showParameterFeedback`
  formatea cualquier `choice` con `PARAM_LOOKUP.arpResolution.choices[Math.round(value)]`.
  Con `arpResolution = 11` guardado y perfil microKORG, el selector muestra 1/4
  (resuelve a 7) y el eco escribe `Value: 1/1`. Es la misma clase de incoherencia
  que el test de cableado del gate acaba de cubrir, pero sin test ni formateador
  compartido.
- **MS2000 y Advanced pueden elegir valores que la exportación bloquea.**
  `getArpResolutionExportIssue` rechaza 0..1 y 8..15, pero el selector no marca
  esas opciones; el usuario solo se entera al exportar (P2/P3). En Advanced
  (Supersix) pasa lo mismo, aunque el modo se presente como libre.
- **El randomizador ya es seguro por construcción.** La rejilla compartida elige
  `3,3,5,6,7`, todos dentro de 2..7; no hace falta una ficha para él.
- **La etiqueta de microKORG y la del registro coinciden en los seis valores**
  (1/24..1/4). Lo que no está decidido es si MS2000 tiene 6 o 16 (P1): el
  selector enseña 16 y el formato solo guarda 2..7.
- **No hay ninguna prueba de que el drawer pase opciones/resolver ni de que el
  eco use el valor efectivo.** `arpResolutionOptions.test.js` y
  `arpResolutionClamp.test.js` prueban el helper aislado; el cableado queda
  verde aunque se borre.

### 20.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **P1** | **Decidir seis vs dieciséis y alinear el selector** | Paridad | Es la raíz: si MS2000 tiene seis, el selector está ofreciendo diez divisiones que el hardware no tiene. | Reabre A1 |
| 2 | **R4** | **`0x41` con clamp de perfil antes de que el selector lo muestre** | Paridad | Un mensaje MIDI válido deja guardado 10, sonando 7 y el selector en 7: tres valores del mismo parámetro. | Nuevo (§16) |
| 3 | **S5** | **Formateador por perfil compartido por selector y eco LCD** | Ambos | Hoy el eco puede nombrar una división que el perfil no toca; el selector y el LCD deben decir lo mismo. | Nuevo |
| 4 | **S6** | **Estado por opción: hardware, exportable o Supersix** | Ambos | El aviso de «no exportable» llega al final del flujo; en el momento de elegir es donde sirve. | Nuevo |
| 5 | **S7** | **Divergencia guardado/efectivo visible y accionable** | Ambos | El patch puede guardar 1/1 y sonar 1/4 sin que nada lo diga; es lo que hace que el bloqueo de exportación parezca aleatorio. | Nuevo |
| 6 | **X10** | **Supersix: paleta extendida y rate libre** | Supersix | El modo libre no debería heredar el techo de 16 divisiones ni la prohibición de exportarlas. | Nuevo |
| 7 | **R2** | **Fixtures con `expectedParams` también para el selector** | Ambos | La expectativa «microKORG = seis etiquetas» debe vivir en el manifiesto, no en un test suelto. | Nuevo (§16) |
| 8 | **N4** | **Manifiesto de capacidades como fuente del selector** | Ambos | Opciones, clamp, guard y exportación repiten la misma tabla en cuatro sitios. | Nuevo (§3) |
| 9 | **S8** | **Audición del selector** | Ambos | La resolución se elige de oído; un preview evita exportar para probar. | Nuevo |

### 20.3 Fichas

#### S5 — Un formateador de resolución por perfil para selector y eco LCD `[Ambos]`

**Problema.** Hay dos caminos para nombrar la misma división. El selector usa
`arpResolutionOptions(synthMode)` + `clampArpResolution`; el eco del LCD usa
`PARAM_LOOKUP.arpResolution.choices[Math.round(value)]`, sin perfil. Con el valor
11 guardado y perfil microKORG, el selector pinta 1/4 y el LCD dice `Value: 1/1`.
No existe test del cableado del drawer ni del eco, así que el fallo puede
convivir con toda la suite en verde.

**Propuesta.**

- `formatArpResolutionDisplay(value, synthMode)` en `contracts/arpResolution.js`:
  devuelve la etiqueta efectiva, el `status` (N3) y, si difiere, la etiqueta
  guardada.
- `showParameterFeedback` recibe el display de resolución como ya recibe el del
  gate (`formatArpGateDisplay`), en vez de caer en `spec.choices`.
- El selector construye sus opciones y su etiqueta desde la misma función; nada
  de dos tablas.
- Test de cableado: montar el drawer real con `ABDSegmented` (jsdom, doble del
  `Segmented` compartido) y el `LcdProgrammer` real; 16 valores × 3 perfiles deben
  dar la misma etiqueta en ambos; borrar el `valueResolver` o el display debe
  romper el test.

**Criterio de aceptación.** Para cualquier valor 0..15 y cualquier perfil, el
selector y el eco muestran la misma etiqueta; con 11 en microKORG ambos dicen
1/4; un cambio de opciones o de resolver sin tocar el eco falla.

**Por qué.** Un panel que dice dos cosas distintas del mismo parámetro no es un
problema estético: es la señal que hace desconfiar de todo el editor.

**No duplica.** N3 define la proyección con estado y motivo; S5 la lleva a las dos
superficies. N7 es la unidad del gate; aquí es la etiqueta de la división.

#### S6 — Estado por opción: hardware, exportable o Supersix `[Ambos]`

**Problema.** El selector de MS2000/Advanced ofrece las 16 divisiones y solo al
exportar se descubre que 0..1 y 8..15 no caben en `0x23`. En Advanced, que es el
modo libre, la misma política bloquea 8..15. No hay pista visual ni motivo en la
opción; el usuario elige, guarda y falla después.

**Propuesta.**

- `arpResolutionCapabilities(synthMode)` por valor: `{ selectable, exportable,
  wireByte, state: exact|export_only|supersix_only, reason }` generado desde el
  manifiesto de capacidades (N4/I5), no escrito a mano en la UI.
- El selector pinta la opción con su estado (badge o deshabilitada) y un tooltip
  con el byte `0x23` y los pasos por segundo; el guard de exportación consume la
  misma tabla (P3/P4).
- En Supersix, las divisiones extendidas se marcan `supersix_only` y su
  exportación Korg queda `unsupported` hasta S3; el modo no finge que puede
  escribirlas.

**Criterio de aceptación.** Para los 16 valores × 3 perfiles, el estado que
muestra el selector coincide con el veredicto del guard; ninguna opción
seleccionable produce un bloqueo sorpresa; una tabla distinta entre UI y C++
rompe un test compartido.

**Por qué.** La política de exportación es correcta pero llega tarde: el momento
barato para decir «esto no se puede guardar» es antes de elegir.

**No duplica.** P2/P3 deciden en el borde de exportación; N6 hace el dry-run del
archivo; S6 mueve la capacidad al selector y la comparte con el guard.

#### S7 — Divergencia guardado/efectivo visible y accionable `[Ambos]`

**Problema.** A2 decidió no reescribir el valor guardado al cambiar de perfil: un
patch MS2000 con 1/1 abierto en microKORG suena 1/4 y el selector lo muestra,
pero el APVTS sigue en 11. Nada indica esa diferencia; al guardar la plaza el
C++ escribe 1/4 y al exportar se bloquea. El usuario ve tres resultados para una
sola decisión sin saber por qué.

**Propuesta.**

- En el drawer, junto al selector: `ST 1/1 → 1/4` cuando guardado y efectivo
  difieren, con el estado de N3 y el motivo del perfil.
- Acción explícita «USE 1/4» que escribe el efectivo en el APVTS (gesto normal,
  undo con U1) y, opcionalmente, una preferencia «normalizar al cambiar de
  perfil» con consentimiento (I12), nunca silenciosa.
- El mismo aviso en el eco del LCD y en el informe de guardado/exportación.

**Criterio de aceptación.** Cambiar de MS2000 a microKORG con 11 muestra ambos
valores; la acción deja APVTS, selector, motor y exportación en el mismo valor;
sin acción, nada se reescribe y el bloqueo de exportación nombra el valor
guardado.

**Por qué.** La diferencia invisible es la causa de que el guard parezca
arbitrario; hacerla visible convierte una política en una decisión del usuario.

**No duplica.** A2 fija la política; N3 produce el estado; S7 lo enseña y ofrece
la acción.

#### X10 — Supersix: paleta extendida de divisiones y rate libre `[Supersix]`

**Problema.** Supersix se presenta como libertad total, pero el selector sigue
ofreciendo exactamente las 16 divisiones Korg y la exportación bloquea 8..15.
No hay tresillos ni puntillos fuera de la tabla, ni una tasa libre en ms/Hz, y el
motor no tiene por qué limitarse a esa rejilla.

**Propuesta.**

- Ampliar la paleta solo en Supersix: puntillos (1/4., 1/8.), tresillos no
  presentes, compases irregulares (5/4, 7/8) y una tasa libre en ms o Hz por
  pasos.
- Motor: el reloj del arp acepta un periodo racional/decimal además de la tabla;
  los perfiles fieles siguen entrando por la tabla de 6/16 sin tocar el DSP.
- Exportación: el estado extendido no cabe en `0x58`; hasta S3 se declara
  `unsupported` y no se recorta. Guardado de proyecto con Q5.
- Test de aislamiento (N1): un preset MS2000/microKORG da hash idéntico con la
  paleta extendida activa o inactiva.

**Criterio de aceptación.** El selector de Supersix ofrece las divisiones nuevas
y la tasa libre; el arp las reproduce con el periodo medido; los perfiles fieles
no cambian ni un byte; exportar a Korg un valor extendido devuelve `unsupported`
con motivo.

**Por qué.** Es la libertad que el modo promete y la que el formato Korg no puede
dar; aislada, no compite con la paridad.

**No duplica.** S3 define el formato extendido; X10 define qué puede elegir el
selector y cómo lo reproduce el motor.

#### S8 — Audición del selector (preview del arp) `[Ambos]`

**Problema.** La resolución es una decisión musical, pero se elige leyendo
etiquetas: 1/24, 1/16, 1/12… no dicen cómo suena el patrón a ese paso. Probar
requiere salir del drawer, tocar y volver.

**Propuesta.**

- Botón «AUDITION» en el drawer: mantiene el arp actual (nota sostenida o figura
  del Mod Seq) durante 2–4 compases a la resolución seleccionada, respetando
  gate, swing y tempo; al soltar, para y restaura el estado.
- Sin escribir en el APVTS ni en la plaza; usa el mismo reloj que el motor (N9).
- En el banco, la audición usa el perfil del slot (N5), no el modo vivo.

**Criterio de aceptación.** El preview suena al periodo de la división elegida
(medido en el test de reloj), no altera el patch ni el historial, y se detiene al
soltar o al cerrar el drawer.

**Por qué.** Reduce el ciclo de prueba a un gesto y hace que el selector se elija
por oído, que es como se elige en el hardware.

### 20.4 Orden y regla

**Orden sugerido.** P1 decide la tabla; después R4 (para que el valor guardado no
diverja al recibir MIDI) y S5 (para que las dos superficies digan lo mismo). S6 y
S7 son el mismo sprint: capacidad visible y divergencia visible comparten el
estado de N3. X10 depende de N1 y S3. S8 puede esperar a que el reloj sea único
(N9) para no duplicar temporización.

**Regla.** Nada de esta sección cambia lo que suena en MS2000/microKORG: P1 y R4
son paridad; S5–S7 son presentación y estado; X10 y S8 viven detrás de
`isSupersix()` o no tocan el motor fiel. Si un cambio de selector altera un render
fiel, se rechaza.

---

## 21. Ampliación 2026-11-16 — Motor del arpegiador y hoja de ruta de su paridad

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> §16/§17 deciden el valor de `arpResolution` y su exportación; §20 la superficie
> donde se elige. Aquí se trata **el motor**: orden, fase, apagado de notas,
> temporización y qué control existe en cada perfil.

### 21.1 Lo verificado esta pasada

- **Un paso como máximo por bloque.** `Arpeggiator::processStep(numSamples)`
  acumula muestras y dispara como mucho un paso por llamada; el gate se comprueba
  una vez por bloque. `ArpNoteEvent` no lleva offset y `SynthEngine` aplica los
  eventos al principio del bloque. Con buffer 2048 a 48 kHz, 1/48 a 300 BPM
  (800 muestras/paso) necesita 2,56 pasos por bloque y solo suena uno.
- **`keySync_` es inerte.** El motor llama a `setKeySync(getParam(arpKeySync))`,
  pero el miembro no se lee en `noteOn`, `noteOff` ni `processStep`. `noteOn`
  reinicia la fase siempre que el acorde pasa de vacío a una nota, con Key Sync
  On u Off.
- **`Alt2` puede leer fuera del vector.** Con una nota y rango 1,
  `generatedPattern_.size() == 1`; la rama Alt2 hace
  `patternIndex_ = generatedPattern_.size() - 2` sobre `size_t`, es decir
  `SIZE_MAX`, y el siguiente paso indexa `generatedPattern_[SIZE_MAX]`.
  `setOctaveRange` reconstruye sin recortar `patternIndex_`, y `setType` no
  reconstruye: pasar de Up a Down no invierte el patrón hasta que cambia el acorde.
- **Hay `noteOn` sin `noteOff`.** El gate se mide con `samplesPerStep_` sin swing;
  con swing el paso corto dura la mitad y el siguiente disparo ocurre con la nota
  anterior activa, que se sobrescribe sin apagarse. La rama de máscara pone
  `currentNoteActive_ = false` sin emitir evento. `Trigger` enciende todo el
  acorde pero solo rastrea `generatedPattern_[0]`; el resto no recibe off.
- **El transporte solo reinicia el Mod Seq.** En `isPlaying && !wasHostPlaying_`
  se resetean las filas del secuenciador; el arp conserva su fase. `hostPpqPosition_`
  se guarda y el arp no lo usa.
- **Swing se aplica en los tres perfiles.** `SynthEngine` llama a `setSwing`
  siempre y la UI muestra SWING siempre; el registro lo declara con
  `sysexOffset: null`, el layout nativo escribe el byte 0x24 solo en microKORG y
  `factoryPresets` también. No consta mapeo MS2000.
- **Cobertura actual del arp:** `testArpeggiatorMicroKorgResolution`,
  `testEngineArpResolutionClamp` y `testArpeggiatorSwing` (estadístico, con
  round-trip de `ARP_SWING`). No hay test de orden de tipos, latch, máscara,
  Trigger, Key Sync, propiedad on/off ni tamaño de bloque.

### 21.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **V1** | **Índice de patrón seguro** | Paridad | Lectura fuera del vector alcanzable con una nota, Alt2 y rango 1; es un fallo de seguridad, no de gusto. | Nuevo |
| 2 | **V2** | **Key Sync real** | Paridad | Un control visible que no cambia nada enseña al usuario a desconfiar del resto del panel. | Nuevo |
| 3 | **V3** | **Apagado de nota garantizado** | Paridad | Notas colgadas con gate alto y swing, y acordes de Trigger que no se apagan. | Nuevo |
| 4 | **V4** | **Sample-accurate y catch-up** | Paridad | El tempo del arp cambia con el buffer del DAW; con 2048 el patrón se arrastra. | Nuevo |
| 5 | **V5** | **Fase y transporte del host** | Ambos | El arp no se alinea al empezar a tocar; el PPQ está disponible y no se usa. | Nuevo |
| 6 | **V6** | **Swing por perfil** | Paridad | Si el MS2000 no tiene swing, el modo fiel está alterado por un control inventado. | Nuevo |
| 7 | **V7** | **Latch fiel al soltar** | Paridad | Apagar Latch en directo corta el patrón aunque las teclas sigan pulsadas. | Nuevo |
| 8 | **V8** | **Corpus de eventos del arp** | Ambos | Sin golden, los arreglos de V1–V3 no quedan protegidos y la paridad sigue siendo prosa. | Nuevo |

### 21.3 Fichas

#### V1 — Índice de patrón seguro `[Paridad]`

**Problema.** Tres caminos dejan `patternIndex_` fuera del patrón:
`Alt2` con una nota y rango 1 (`size - 2` sobre `size_t` → `SIZE_MAX`); reducir
`arpRange` mientras suena un Alt (se reconstruye el vector sin tocar el índice);
y `setType(Down)` con notas sostenidas, que no reconstruye y sigue sonando
ascendente hasta el siguiente cambio de acorde.

**Propuesta.**

- `rebuildPattern()` normaliza `patternIndex_` y `patternDirection_` al nuevo
tamaño; `setType` reconstruye cuando el tipo cambia.
- Un helper `currentPatternIndex()` que siempre devuelva un índice válido, usado
  por Up/Down/Alt1/Alt2/Random/Trigger, en vez de aritmética repartida.
- Test de integridad por tipo × tamaño 1..16 × cambios en caliente (rango, tipo,
  notas), ejecutado también bajo ASan en la compilación de tests.

**Criterio de aceptación.** Ningún tipo con una nota y rango 1..4 lee fuera del
vector; Down suena descendente en el mismo paso en que se elige; cambiar rango o
tipo mientras suena no deja índice fuera de rango ni notas colgadas; ASan limpio.

**Por qué.** Es un fallo de memoria alcanzable con un dedo y un valor de rango,
no un caso teórico; y el Down que no cambia hasta soltar es un fallo audible.

**No duplica.** Q2 es saneado NaN/denormal; R2 son fixtures de resolución; V1 es
integridad de índices del arp.

#### V2 — Key Sync real `[Paridad]`

**Problema.** `arpKeySync` está en el registro, en el APVTS, en la UI y en el
layout nativo, y `SynthEngine` lo pasa a `setKeySync`, pero `keySync_` no
interviene en ninguna decisión: `noteOn` reinicia la fase siempre que el acorde
pasa de vacío a una nota. On y Off suenan igual.

**Propuesta.**

- Semántica explícita y por perfil: Off = no reiniciar la fase al cambiar de
  acorde; On = reiniciar en el primer `noteOn` del acorde (documentar si el
  hardware reinicia en cada nota o solo al pasar de vacío).
- Test de tiempos de evento con la misma secuencia MIDI y Key Sync On/Off, no
  solo del setter.

**Criterio de aceptación.** Con Off, añadir o cambiar notas conserva la fase (el
siguiente paso llega en el mismo instante que sin el cambio); con On, el primer
noteOn alinea al paso 0; el parámetro deja de ser inerte y se prueba a través del
motor.

**Por qué.** Un control que no hace nada es peor que un control ausente: el
usuario cree haber cambiado el comportamiento y culpa al resto del motor.

**No duplica.** V5 es la fase respecto al transporte; V2 es la fase respecto a
las notas.

#### V3 — Apagado de nota garantizado `[Paridad]`

**Problema.** El gate se calcula con la duración sin swing; con swing el paso
corto dura la mitad y el siguiente `noteOn` llega con la nota anterior todavía
activa, que se sobrescribe sin `noteOff`. La máscara apaga el estado sin emitir
evento. `Trigger` enciende el acorde completo pero solo rastrea la primera nota,
así que el resto no se apaga ni en el rest ni al desactivar el arp.

**Propuesta.**

- Invariante: todo `noteOn` del arp tiene su `noteOff`; antes de cualquier on,
  rest o desactivación se apaga lo que esté sonando.
- En Trigger, guardar el conjunto de notas disparadas y apagarlas juntas.
- Gate calculado sobre la duración real del paso (con swing), no sobre la base.
- Test de voces activas del arp tras rest, cambio de tipo, Latch Off y Arp Off.

**Criterio de aceptación.** El contador de voces del arp vuelve a cero tras un
rest, un cambio de tipo, Latch Off y Arp Off; con gate 100 % y swing ±100 % no
queda ninguna nota; Trigger con máscara no deja el acorde sonando.

**Por qué.** Las notas colgadas son el fallo más visible del arp y el que más
desconfianza genera; el hardware no las produce.

**No duplica.** Q2/Q6 cubren NaN y RT-safety, no la propiedad de eventos.

#### V4 — Programación sample-accurate y catch-up por bloque `[Paridad]`

**Problema.** `processStep(numSamples)` dispara como máximo un paso por llamada y
comprueba el gate una vez por bloque; `ArpNoteEvent` no lleva offset y el motor
los aplica al inicio del buffer. El jitter es de hasta un bloque, y con buffers
grandes se pierden pasos: a 48 kHz y 300 BPM, 1/48 son 800 muestras, así que un
bloque de 2048 necesita 2,56 pasos y solo suena uno.

**Propuesta.**

- Bucle de pasos dentro del bloque con acumulador; cada evento lleva
  `sampleOffset` y se aplica en su muestra.
- Tope de pasos por bloque para evitar un bucle patológico con rates absurdos
  (necesario para X10).
- Tests con buffers 32/64/512/2048 y tasas 44,1/48/96 kHz midiendo pasos/s y
  offset del primer evento.

**Criterio de aceptación.** 37,5 pasos/s medidos con buffer 2048 igual que con
64; desfase entre ambos menor de una muestra; no se pierde ningún paso; el golden
de buffer pequeño no cambia salvo por la rejilla de muestras.

**Por qué.** La fidelidad rítmica es el producto del arp; hoy depende del tamaño
de bloque que elija el DAW.

**No duplica.** Q1 compara tasas con tolerancias; N9 unifica tablas; V4 decide
**cuándo** se emiten los eventos.

#### V5 — Fase y transporte del host `[Ambos]`

**Problema.** Al arrancar el transporte se reinician las filas del Mod Seq, pero
no el arp. `hostPpqPosition_` se guarda y el arp no lo usa: un start en el compás
3 puede caer a mitad de paso, y stop/start o un loop no son deterministas.

**Propuesta.**

- Decidir y documentar la semántica: (a) reiniciar la fase en
  `isPlaying && !wasHostPlaying_`, como el Mod Seq, para los perfiles fieles;
  (b) alinear al PPQ (`paso = floor(ppq × pasosPorBeat)`) como opción de
  Supersix, donde la libertad de reloj es legítima.
- Test de start en posiciones arbitrarias, loop y stop/start.

**Criterio de aceptación.** Dos start en el mismo compás producen los mismos
tiempos de evento; el primer paso cae en la rejilla o en el desfase documentado;
el loop no duplica ni salta pasos; el timbre no cambia.

**Por qué.** En un plugin, un arp que no se alinea con el transporte se percibe
como roto aunque el DSP sea fiel al original.

**No duplica.** V2 es la fase respecto a las notas; N9 son las tablas; V5 es el
transporte del host.

#### V6 — Auditoría de Swing por perfil `[Paridad]`

**Problema.** `arpSwing` se cablea en los tres perfiles, la UI muestra SWING
siempre y el motor aplica el valor; sin embargo el registro lo declara con
`sysexOffset: null`, el layout nativo solo escribe 0x24 en microKORG y
`factoryPresets` también. Si el MS2000 no tiene swing, el modo fiel está alterado
por un control que el hardware no tiene; si lo tiene, falta el mapeo y el test.

**Propuesta.**

- Decisión escrita con fuente (manual del MS2000 o MIDI Implementation) y fecha.
- Si no existe en MS2000: ocultar el control en ese perfil y forzar swing 0 en el
  motor (microKORG y Advanced conservan -100..+100).
- Si existe: documentar byte, transformación y fixture, y añadir el caso al
  corpus V8.

**Criterio de aceptación.** La decisión está enlazada desde el registro; un preset
MS2000 con swing 0 da hash idéntico antes y después; el control no aparece donde
el hardware no lo tiene; microKORG conserva su rango completo.

**Por qué.** Es exactamente la regla del proyecto: libertad total en Supersix,
fidelidad al original en MS2000 y microKORG.

**No duplica.** P1 decide la resolución; V3 usa el swing como caso de gate; V6
decide si el control existe en cada perfil.

#### V7 — Latch fiel al soltar `[Paridad]`

**Problema.** `setLatch(false)` limpia `heldNotes_` y `physicallyHeldCount_`
aunque haya teclas físicamente pulsadas: al apagar Latch el arp se corta en vez
de seguir hasta soltar. Además, un `noteOn` duplicado (teclado y MIDI a la vez)
incrementa el contador pero el vector deduplica, así que el `noteOff` deja el
contador descuadrado y el latch puede creer que aún hay notas.

**Propuesta.**

- Modelo de estado explícito: multiset de notas físicas, conjunto de notas
  retenidas y transición Latch Off = dejar de retener, no borrar.
- Tests de noteOn duplicado, noteOff sin noteOn y Latch On/Off con teclas
  pulsadas.

**Criterio de aceptación.** Latch Off con teclas sigue sonando hasta soltarlas;
el release limpia; los duplicados no dejan notas retenidas; Arp Off y panic
limpian todo.

**Por qué.** Es la función más usada del arp en directo; cortar el patrón al
apagarla es un fallo de escenario.

**No duplica.** V2 es fase; V3 es apagado de notas; V7 es retención de notas.

#### V8 — Corpus de eventos y puerta de paridad del arp `[Ambos]`

**Problema.** Solo hay tests de resolución (clase y motor) y de swing
estadístico. Nada fija el orden de Up/Down/Alt1/Alt2, el latch, la máscara,
Trigger, Key Sync ni la propiedad on/off, así que V1–V3 podrían arreglarse y
volver a romperse sin que la suite lo note.

**Propuesta.**

- Corpus table-driven por perfil: para cada tipo × rango × `lastStep`/máscara ×
  gate × swing × Key Sync, una secuencia MIDI de entrada y la lista esperada de
  eventos (nota, on/off, paso). Golden en texto legible y diff del primer evento
  divergente.
- Enlazar la fila «Arp» de Q3 con este corpus como su evidencia.

**Criterio de aceptación.** El corpus corre en la suite nativa; un cambio de
orden, latch o Trigger falla con diff; cubre 6 tipos × 3 perfiles y los casos de
V1–V3; no necesita hardware.

**Por qué.** Convierte la paridad del arp en una propiedad comprobable y protege
los arreglos de esta sección.

**No duplica.** R2 es resolución; Q4 es determinismo de render; Q3 es el mapa de
confianza, al que V8 aporta la evidencia del arp.

### 21.4 Orden y regla

**Orden sugerido.** V1 primero (seguridad). V2 y V3 comparten el mismo estado de
notas y conviene resolverlos juntos. V4 antes de V5: sin offsets por muestra, la
alineación al transporte no se puede medir. V6 es una decisión de producto que
puede cerrarse con el manual en paralelo. V7 depende del modelo de estado de V2.
V8 se escribe al final, con los casos de V1–V3 ya fijados, y queda como puerta.

**Regla.** V1–V4, V6 y V7 son paridad: no cambian el timbre, corrigen cuándo y
cómo se disparan las notas que el hardware ya dispara. V5 es semántica de host y
debe declararse; cualquier opción de alineación libre vive en Supersix. Si un
cambio de esta sección altera un render fiel con el mismo estado inicial, se
rechaza.

---

## 22. Ampliación 2026-11-16 — Cobertura de `arpResolution` y de los tres perfiles

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> §16/§17 deciden la política, §20 la superficie, §21 el motor. Aquí se trata
> **qué está probado y qué no** en la intersección `arpResolution` × perfil.

### 22.1 Inventario verificado de la cobertura actual

**JavaScript (vitest).**

- `arpResolutionOptions.test.js`: opciones 16 en MS2000 y Advanced, 6 en
  microKORG (valores y etiquetas); `effectiveArpResolution` no reescribe el store.
- `arpResolutionClamp.test.js`: los 16 valores en los tres perfiles, incluidos
  negativos y 16.
- `arpResolutionCodec.test.js`: fixture MS2000 (`0x23 = 1` → 3) y microKORG
  (`0x23 = 2` → 4); barrido sintético 2..7 con ida y vuelta.
- `arpResolutionExportGuard.test.js`: los 16 valores en MS2000 y Advanced;
  microKORG valida el efectivo y deja pasar 0, 8, 11 y 15 sin reescribir.
- `lcdProgrammerWriteArpResolution.test.js`: Advanced con 11 se guarda en la
  plaza y el export se bloquea; con 2 se guarda y exporta.
- `abdbankSyxArpResolutionGuard.test.js`: guard del banco en la copia
  `WebUI/abdbank` (2 comprobaciones; ver B5/P2).
- `abdSegmented.test.js`: el selector muestra 7 con 11 guardado y no escribe en
  el bridge (caso genérico, opciones inyectadas a mano).
- `randomizer.test.js`: `arpResolution` y `modSeqResolution` comparten rejilla y
  caen en `[3, 5, 6, 7]` para 15 semillas.

**C++ (suite nativa).**

- `testArpeggiatorMicroKorgResolution`: 11→7 y 0→2; al entrar en microKORG se
  recorta; MS2000/Advanced conservan 0 y 15.
- `testEngineArpResolutionClamp`: MS2000 0/11/15, microKORG 0→2, 11→7 y 5,
  Advanced 0/11/15, Advanced→MS2000 conserva 11, Advanced→microKORG recorta a 7.
- `testArpResolutionExportGuardNative`: solo Advanced, 11 bloquea programa y
  banco, 5 exporta.

**Huecos comprobados.**

- **No hay ninguna prueba de `WasmBridge`** para `arpResolution`; el test de ese
  fichero solo inspecciona texto para LFO/Key Sync.
- **Falta microKORG→Advanced** en la suite nativa, que es justo la transición que
  `WasmBridge` resuelve con `arpResolutionRaw_`.
- **El guard nativo no se prueba** con MS2000, con microKORG heredando 0/8/11/15
  ni con `getSysExHexDump` (banderas `arpResolutionBlocked/Index/Message`).
- **No se prueba el códec con `0x23 > 5`**: el decode hace `min(raw, 5) + 2`, así
  que un byte 6..127 se convierte en 1/4 sin aviso, y una reexportación lo
  reescribe como 5.
- **No hay prueba de recall**: guardar un proyecto/preset con 11, cargarlo y
  cambiar de perfil (A2) no está cubierto; Q5 solo cubre versión de estado.
- **No hay invariante de exportabilidad** para randomizer/factory: el test solo
  compara rejillas, no que lo generado se pueda exportar en cada perfil.

### 22.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **W1** | **Matriz 16×3 generada y compartida** | Ambos | Cinco implementaciones y cinco coberturas parciales: una sola tabla las obliga a coincidir. | Nuevo |
| 2 | **W2** | **Transiciones 3×3** | Paridad | La vuelta microKORG→Advanced no se prueba y es donde el WASM guarda un crudo aparte. | Nuevo |
| 3 | **W3** | **Guard nativo completo y hex dump** | Paridad | Es la última barrera y solo se ejercita un caso de Advanced. | Nuevo |
| 4 | **W4** | **Paridad SynthEngine ↔ WasmBridge** | Ambos | El preview WASM puede divergir del plugin sin que ninguna suite lo vea. | Nuevo |
| 5 | **W5** | **Códec e import fuera de rango** | Paridad | Un byte inválido se normaliza en silencio y se reescribe al exportar. | Nuevo |
| 6 | **W6** | **Recall de estado y preset** | Ambos | Es el camino más común del usuario y el que A2 dejó deliberadamente divergente. | Nuevo |
| 7 | **W7** | **Invariantes de contenido generado** | Ambos | Un randomizer puede producir un patch que no exporta sin que nadie lo afirme. | Nuevo |
| 8 | **W8** | **Mapa de cobertura y puerta** | Ambos | Sin vista única, el próximo hueco se descubre en uso, no en CI. | Nuevo |

### 22.3 Fichas

#### W1 — Matriz de conformidad 16×3 generada y compartida `[Ambos]`

**Problema.** La regla de resolución está implementada en `arpResolution.js`,
`Arpeggiator`, `SynthEngine`, `WasmBridge` y `BridgeActions`, y cada suite prueba
una rebanada distinta. Un cambio en una copia puede pasar verde porque otra
suite cubre el caso vecino.

**Propuesta.**

- Generar desde el registro una tabla `docs/arpResolution_matrix.json` con, para
  cada perfil y cada valor 0..15: efectivo, exportable, etiqueta y byte `0x23`.
- Consumirla en vitest (helpers y guard JS) y en la suite nativa (arpegiador,
  engine y guard), con el mismo orden de casos y el mismo mensaje de fallo.
- Un check de CI que falle si la tabla no se regenera o si una implementación se
  desvía de ella.

**Criterio de aceptación.** Las dos suites leen la misma tabla; alterar solo una
implementación produce el mismo caso fallido en ambas; 16×3 casos cubiertos sin
listas escritas a mano.

**Por qué.** Es la forma barata de que cinco copias no vuelvan a divergir: el
coste de mantener la tabla es menor que el de descubrir la discrepancia en un
`.syx` exportado.

**No duplica.** N4 propone la fuente de verdad; W1 es la suite de conformidad que
la verifica. R2 son fixtures de presets, no la matriz de reglas.

#### W2 — Matriz de transiciones de perfil 3×3 `[Paridad]`

**Problema.** La suite nativa prueba Advanced→MS2000→Advanced→microKORG, pero no
microKORG→Advanced, que es donde el motor debe recuperar el crudo guardado.
`WasmBridge` lo hace con `arpResolutionRaw_` y el plugin lo hace leyendo el APVTS;
ninguno de los dos caminos está probado en esa dirección.

**Propuesta.**

- Tabla de 3×3 transiciones (origen × destino) con valores representativos 0, 1,
  3, 7, 8, 11 y 15; para cada par: valor guardado intacto, efectivo del perfil de
  destino y veredicto de exportación.
- Ejecutarla en el motor nativo y en el WASM; incluye cambiar de perfil mientras
  suena el arp y comprobar que el siguiente paso usa la nueva división.

**Criterio de aceptación.** microKORG con 11 guardado vuelve a Advanced en 11 y a
MS2000 en 11; microKORG nunca deja el efectivo fuera de 2..7; el APVTS no cambia
en ninguna transición; el export coincide con el veredicto de la tabla.

**Por qué.** La transición de vuelta es la que el usuario hace al comparar
perfiles; si el crudo se pierde, el patch queda degradado sin aviso.

**No duplica.** W1 es la matriz de valores; W2 es la secuencia de estados.

#### W3 — Guard nativo completo 16×3 y hex dump `[Paridad]`

**Problema.** `testArpResolutionExportGuardNative` solo usa Advanced con 11 y 5.
No se prueba MS2000, ni microKORG con un valor heredado, ni las banderas del
volcado hex, que es la otra superficie donde el frame se muestra recortado.

**Propuesta.**

- Recorrer los 16 valores en los tres perfiles para `exportSysexProgram`,
  `exportSysexBank` y `getSysExHexDump`; comprobar tipo de evento, índice y
  etiqueta, y que el mensaje coincida con el de JS.
- Incluir un caso de banco con la plaza activa bloqueada y otro con la plaza
  activa representable.

**Criterio de aceptación.** 48 casos por acción, con el mismo veredicto que W1;
microKORG con 11 no bloquea y MS2000 con 11 sí; el hex dump marca
`arpResolutionBlocked` exactamente cuando el export se bloquearía.

**Por qué.** El guard nativo es la última barrera cuando otra ruta pide el frame;
hoy su cobertura es un caso, no una propiedad.

**No duplica.** P3 implementó el guard; W3 es su matriz de pruebas. S6 propone
mostrar el estado en el selector, no probar el borde nativo.

#### W4 — Paridad SynthEngine ↔ WasmBridge `[Ambos]`

**Problema.** `SynthEngine` lee el APVTS en cada bloque y `WasmBridge` guarda
`arpResolutionRaw_` y recorta una copia interna. Son dos implementaciones del
mismo contrato y ninguna prueba ejecuta la ruta WASM para resolución.

**Propuesta.**

- Un test que aplique la misma secuencia de `setParam`/`synthMode` a ambas
  implementaciones y compare `getSyncResolution()` efectivo y el crudo tras cada
  paso; en WASM, si no es instanciable de forma nativa, un test de contrato sobre
  el fichero que verifique las mismas ramas y una prueba E2E del build.
- Enlazarlo con la tabla de W2.

**Criterio de aceptación.** Ambas rutas dan el mismo efectivo para 16×3 y las
mismas transiciones; una divergencia en `arpResolutionRaw_` falla con el paso y
el perfil identificados.

**Por qué.** El preview WASM es lo que ve el usuario en la WebUI; una divergencia
ahí no rompe el plugin pero sí la confianza en lo que edita.

**No duplica.** N4 enumera las copias como motivación; W4 las compara en
ejecución.

#### W5 — Códec e importación de `0x23` fuera de rango `[Paridad]`

**Problema.** `Xform::ArpRes` decodifica `min(raw, 5) + 2`, así que un `0x23` de 6
a 127 se convierte en 1/4 sin aviso; al reexportar se escribe 5. El encoder hace
lo simétrico con 0..1 y 8..15. La exportación bloquea antes, pero la importación
no tiene política declarada ni prueba.

**Propuesta.**

- Decidir y documentar: rechazar el fichero, avisar y normalizar, o conservar el
  patch marcado como «normalizado al importar».
- Probar `0x23` = 0..5, 6, 7, 127 en los tres perfiles; el barrido 2..7 de ida y
  vuelta; y que las rutas con guard nunca alcanzan el plegado del encoder.

**Criterio de aceptación.** La política está escrita y cubierta; un raw inválido
no se convierte en 1/4 sin que el resultado lo declare; el round-trip 2..7 sigue
siendo exacto en MS2000 y microKORG.

**Por qué.** Un byte corrupto o de otra herramienta no debe cambiar el patch en
silencio ni producir un `.syx` distinto al original sin explicación.

**No duplica.** N14 endereza el contenedor (7 bits, longitud, bytes de sobra);
W5 es el valor semántico de `0x23`. N15 es el corpus legado.

#### W6 — Recall de estado y preset con valor fuera de rejilla `[Ambos]`

**Problema.** A2 decide conservar el crudo en el APVTS, pero no hay prueba de
guardar un proyecto o un preset con 11, cargarlo en microKORG y volver a
Advanced. Es el camino más común y el que hace visible la diferencia entre lo
guardado y lo que suena.

**Propuesta.**

- Test de round-trip de estado (APVTS) y de preset nativo con 0, 3, 7, 8 y 11 en
  los tres perfiles: el crudo se conserva, el efectivo se recalcula y el export
  conserva su veredicto tras cargar.
- Un caso de cargar un estado guardado en Advanced dentro de una instancia en
  microKORG y viceversa, con la UI mostrando la divergencia (S7).

**Criterio de aceptación.** Cargar no reescribe `arpResolution`; el efectivo del
perfil activo coincide con W1; exportar tras cargar da el mismo resultado que
antes de guardar; el proyecto viejo no queda bloqueado por un valor heredado.

**Por qué.** Si el recall degrada el patch, la política de A2 se vuelve una
pérdida de datos silenciosa.

**No duplica.** Q5 es versión y migración del estado; W6 es la semántica de este
campo a través del ciclo guardar/cargar.

#### W7 — Invariantes de randomizer, factory y presets por perfil `[Ambos]`

**Problema.** El randomizer elige la rejilla compartida y el test comprueba que
coincide con la del Mod Seq, pero no que el resultado sea exportable en el perfil
activo. Tampoco hay barrido de los presets de fábrica contra la matriz.

**Propuesta.**

- Para N semillas × 3 perfiles: `arpResolution` efectivo dentro de 2..7 en
  microKORG y veredicto de export igual al de W1; ningún patch generado debe
  quedar bloqueado por un valor que el propio randomizer no eligió.
- Barrido de los 128 presets de fábrica (o del corpus disponible) por perfil con
  la misma expectativa.

**Criterio de aceptación.** 0 violaciones en el barrido; añadir un valor nuevo a
la rejilla del randomizer sin actualizar la matriz rompe el test con el perfil y
la semilla.

**Por qué.** Convierte «el randomizer es seguro por construcción» en una
propiedad comprobada, y detecta presets de fábrica incompatibles con microKORG.

**No duplica.** N11 es defaults y corpus de paridad; W7 es la invariante de
contenido generado para este campo.

#### W8 — Mapa de cobertura y puerta de CI `[Ambos]`

**Problema.** La cobertura de `arpResolution` está en ocho ficheros JS y tres
bloques C++, sin una vista de comportamiento × perfil. Los huecos de §22.1 no se
ven leyendo la suite en verde.

**Propuesta.**

- Una tabla en documentación (comportamiento × perfil × test que lo cubre ×
  estado) generada o revisada junto con W1, con los huecos marcados como
  «pendiente» y enlazados a su ficha.
- Un check de CI que exija que la matriz W1 exista, esté regenerada y sea
  consumida por ambas suites; sin él, el mapa es prosa.

**Criterio de aceptación.** El mapa lista los 48 casos base y las transiciones;
un caso sin test aparece como pendiente, no se omite; el check falla si la matriz
o su consumo desaparecen.

**Por qué.** La cobertura es un activo mantenido: sin vista y sin puerta, vuelve
a dispersarse en la siguiente función que toque el perfil.

**No duplica.** Q3 es confianza de fidelidad por módulo; W8 es cobertura de
pruebas de un parámetro y sus perfiles.

### 22.4 Orden y regla

**Orden sugerido.** W1 primero: sin la tabla, W2–W7 repiten listas. W2 y W3 en el
mismo sprint (transiciones y borde nativo). W4 depende de que W2 fije la
secuencia. W5 y W6 son independientes. W7 consume W1. W8 se cierra al final, con
la matriz y las suites ya enlazadas.

**Regla.** Todo lo de esta sección es cobertura: no cambia el DSP ni la política.
Si una prueba revela una divergencia, se corrige según la regla de perfiles
(microKORG 2..7 efectivo; MS2000/Advanced conservan el crudo y bloquean lo no
representable); ninguna prueba de esta sección autoriza a relajar la fidelidad de
MS2000/microKORG ni a ampliar la rejilla de Supersix.

---

## 23. Ampliación 2026-11-16 — Integración de `arpResolution`

> **Estado:** revisión 2026-11-16. Nada de esta sección está implementado.
> §16/§17 fijan la política, §20 la superficie de edición, §21 el motor y §22 la
> cobertura. Aquí se trata **cómo entra y sale el valor**: automatización,
> controles, etiquetas, banco y modulación.

### 23.1 Lo verificado esta pasada

- **El retiming no conserva la fase.** `setSyncResolution` cambia
  `syncStepsPerBeat_` y llama a `setTempoBPM`, que recalcula `samplesPerStep_`,
  pero deja `stepSampleCounter_` como estaba. Cambiar de 1/48 a 1/24 a mitad de
  paso retrasa el siguiente disparo; el cambio inverso lo adelanta. Lo mismo pasa
  al cambiar de perfil, al automatizar la resolución o al mover el tempo.
- **El host escribe el crudo.** `arpResolution` es un `Choice` 0..15 para todos
  los perfiles y `synthMode` es otro parámetro. La automatización del DAW escribe
  0..15 sin pasar por `arpResolutionOptions`, `clampArpResolution` ni el guard; el
  motor recorta solo su copia y el lane sigue mostrando, por ejemplo, 1/1.
- **No hay una etiqueta por perfil en los datos.** El registro expone una sola
  lista `choices` de 16; `arpResolutionOptions` filtra a 2..7, el eco del LCD
  indexa la lista cruda (S5) y cualquier otro consumidor tendría que repetir el
  filtro.
- **El selector no tiene modelo de paso.** `ABDSegmented` ofrece `setValue` y un
  `valueResolver`, pero no hay `step()` ni salto de valores no seleccionables, ni
  manejo de flechas o rueda. Con 6 opciones se puede seguir recorriendo 0..15 si
  el valor viene de otro perfil.
- **El guard usa el modo vivo.** `arpResolutionExportIssue` llama a
  `getSynthProfile(apvts)`; la política por plaza (P2) sigue pendiente y el perfil
  de plaza (N5) no existe todavía, así que hoy no hay una autoridad por plaza.
- **Supersix no modula la resolución.** X10 propone ampliar la paleta y el rate
  libre, pero el rate sigue siendo un valor estático; no hay destino de matriz de
  modulación ni lane por paso.
- **Los tests no miden el cambio en caliente.** W2 comprueba que el efectivo del
  perfil de destino es correcto, no que el siguiente evento caiga en el instante
  esperado tras el cambio.

### 23.2 Ranking

| # | ID | Idea | Ámbito | Por qué merece la pena | Estado |
|---|----|------|--------|------------------------|--------|
| 1 | **Y1** | **Retiming sin salto de fase** | Paridad | Es el defecto audible de cada cambio de perfil o automatización; el hardware no da un paso doble ni un silencio. | Nuevo |
| 2 | **Y2** | **Automatización y valor efectivo** | Ambos | El DAW es la única vía que hoy evade todos los guards y muestra un valor que no suena. | Nuevo |
| 3 | **Y3** | **Etiquetas por perfil generadas** | Ambos | Sin datos por perfil, cada superficie vuelve a inventar su filtro y aparece otro «1/1» en microKORG. | Nuevo |
| 4 | **Y4** | **Paso por encoder/teclado** | Ambos | Un control físico tiene detents; el selector debe saltar lo que el perfil no puede seleccionar. | Nuevo |
| 5 | **Y5** | **Perfil de la plaza como autoridad** | Paridad | Sin esto, el mismo slot se exporta distinto según el modo que esté abierto en el editor. | Nuevo |
| 6 | **Y6** | **Supersix: rate modulable** | Supersix | Libertad de producto real y aislada: el rate deja de ser un número fijo. | Nuevo |

### 23.3 Fichas

#### Y1 — Cambio de resolución sin salto de fase `[Paridad]`

**Problema.** El contador de muestras sigue creciendo con la duración antigua
mientras `samplesPerStep_` ya es la nueva. Si el paso se acorta, el siguiente
disparo ocurre antes de tiempo (o dos pasos casi seguidos); si se alarga, llega
tarde. Pasa al cambiar de perfil, al automatizar `arpResolution` y al mover el
tempo, y ninguna prueba mide el evento alrededor del cambio.

**Propuesta.**

- Política explícita: conservar la fase musical (proporción del paso actual) o
  conservar el tiempo hasta el siguiente paso. Documentar cuál coincide con el
  hardware y usarla en los perfiles fieles.
- Implementar el reescalado del contador en un único punto, junto al recálculo de
  `samplesPerStep_`; el gate se recalcula con la duración nueva.
- Test de eventos alrededor del cambio: 1/48→1/24, 1/24→1/48, cambio de perfil y
  salto de tempo, con el instante esperado del siguiente on/off.

**Criterio de aceptación.** No hay dos `noteOn` en la misma muestra ni un hueco
mayor que un paso; el siguiente evento cae en el instante definido por la
política; sin cambio de valor, el golden de eventos es idéntico.

**Por qué.** Es el fallo que el usuario oye al comparar perfiles o al dibujar una
automatización: el patrón tropieza justo cuando cambia la división.

**No duplica.** V4 decide cómo se emiten varios pasos por bloque; W2 comprueba el
valor efectivo, no el instante; V5 es la fase respecto al transporte.

#### Y2 — Dominio de automatización y valor efectivo `[Ambos]`

**Problema.** La automatización del host escribe `arpResolution` en 0..15 sin
pasar por la UI ni por el guard. En microKORG el motor recorta su copia, pero el
lane, el eco y el proyecto siguen diciendo 1/1; al exportar, la política cambia
según el perfil. El usuario ve tres valores y ninguno es el que suena.

**Propuesta.**

- Evaluar y elegir una de tres vías: un parámetro de solo lectura con el valor
  efectivo para UI/telemetría; un rango o proxy dependiente del perfil expuesto al
  host; o normalizar el APVTS al cambiar de perfil, con gesto y undo (I12/U1).
- La opción elegida debe respetar A2 (no reescribir en silencio) y ser visible en
  el lane del DAW, no solo en la WebUI.
- Test con automatización grabada en Advanced a 11 y reproducción en microKORG.

**Criterio de aceptación.** Una automatización con 11 en microKORG muestra el
efectivo 7 en la superficie del host y en la UI; el crudo sigue siendo 11 si la
política es conservar; el veredicto de exportación coincide con W1; ningún cambio
ocurre sin gesto ni aviso.

**Por qué.** Es la única entrada que hoy evade S5, S6, S7 y el guard a la vez; un
proyecto puede sonar a 1/4 mientras el lane afirma 1/1.

**No duplica.** R4 es el clamp de `0x41`; N10 son guardrails MIDI; S7 muestra la
divergencia en la UI; Y2 es el dominio del parámetro para el host.

#### Y3 — Etiquetas por perfil generadas en el registro `[Ambos]`

**Problema.** El registro tiene una única lista de 16 etiquetas. Unos
consumidores filtran 2..7, otros indexan la lista cruda y otros reciben opciones
inyectadas a mano, así que la etiqueta correcta depende de que cada superficie se
acuerde de aplicar el perfil.

**Propuesta.**

- Generar en el registro `choicesByProfile` (MS2000, microKORG, Advanced) desde la
  misma especificación generada que ya produce `displayScale`, y exponer las seis de
  microKORG como dato, no como filtro de UI.
- `arpResolutionOptions`, el eco del LCD, los tooltips y cualquier vista de banco
  consumen esa lista; Supersix recibe la suya (X10).
- Test de contrato: ningún consumidor indexa `PARAM_LOOKUP.arpResolution.choices`
  directamente para mostrar una división.

**Criterio de aceptación.** Cambiar una etiqueta o un rango en la especificación
actualiza las tres listas y la matriz W1 sin tocar UI; microKORG no puede mostrar
1/1 por ninguna superficie; el registro sigue siendo la única fuente.

**Por qué.** Es la corrección sistémica del mismo fallo que S5 arregla en dos
superficies: mientras la lista de 16 sea la única, aparecerá otra vista que la
lea sin filtro.

**No duplica.** S5 es el formateador de selector y LCD; N4 es el manifiesto de
capacidades; Y3 son los datos de presentación generados.

#### Y4 — Paso por encoder/teclado sobre la rejilla del perfil `[Ambos]`

**Problema.** `ABDSegmented` no tiene modelo de paso: `setValue` resuelve el valor
recibido, pero no hay forma de avanzar al siguiente valor *seleccionable* del
perfil. Con flechas, rueda o un encoder relativo se puede caer en 0, 1 u 8..15,
que en microKORG no existen y en MS2000/Advanced no son exportables.

**Propuesta.**

- Helper `stepArpResolution(value, delta, synthMode, opts)` que recorra solo la
  lista del perfil, con wrap, y que en MS2000/Advanced omita por defecto lo no
  exportable (con modificador para alcanzarlo, si se decide).
- Cablearlo en las flechas, la rueda y el encoder relativo del drawer, usando la
  misma lista generada de Y3.

**Criterio de aceptación.** Un paso nunca deja el selector en un valor que el
perfil no puede seleccionar; en los extremos hace wrap; el valor escrito en el
APVTS es solo el elegido; en Supersix el paso es libre.

**Por qué.** El panel imita un control físico con detents; si el paso atraviesa
valores imposibles, el usuario aprende que el selector no es fiable.

**No duplica.** S6 marca el estado de cada opción; P1 decide cuántas existen; Y4
es la navegación entre ellas.

#### Y5 — Perfil de la plaza como autoridad del guard `[Paridad]`

**Problema.** El guard decide con `getSynthProfile(apvts)`, es decir, con el modo
vivo del editor. La política por plaza (P2) y el perfil de plaza (N5) aún no
existen; cuando existan, exportar una plaza microKORG mientras el editor está en
Advanced usaría el veredicto de Advanced (o al revés), y el mismo slot se
exportaría distinto según lo que estuviera abierto.

**Propuesta.**

- Pasar el perfil de la plaza explícitamente a la función de política y al guard,
  con una sola `resolutionPolicyForProfile(profile)` compartida por programa,
  banco y hex dump.
- Matriz plaza × modo vivo: el veredicto depende solo de la plaza; el modo vivo
  solo decide la edición.

**Criterio de aceptación.** Una plaza microKORG con 11 exporta como 1/4 aunque el
editor esté en Advanced; una plaza Advanced con 11 bloquea aunque el editor esté
en microKORG; ningún veredicto cambia al cambiar de modo sin cambiar de plaza.

**Por qué.** Es la integración banco-editor: sin una autoridad por plaza, el
resultado de exportar depende del estado de la ventana, que es la clase de
inconsistencia que más cuesta reproducir.

**No duplica.** P2 es la política por plaza; N5 es el perfil de plaza; Y5 es qué
perfil usa el guard de resolución.

#### Y6 — Supersix: rate modulable y por paso `[Supersix]`

**Problema.** Incluso en Supersix la resolución es un valor estático. X10 amplía
la paleta y permite un rate libre, pero no que el rate cambie por modulación o
por paso; es una de las libertades musicales que el modo libre podría ofrecer sin
tocar los perfiles fieles.

**Propuesta.**

- Añadir un destino de matriz de modulación para el rate del arp (o una lane de
  rate por paso en el Mod Seq), activo solo bajo `isSupersix()`.
- Modos de respuesta declarados: continuo (ms/Hz) o discreto sobre la paleta de
  X10; el estado y la exportación propia se guardan con Q5/S3.
- Test de aislamiento (N1): un preset MS2000/microKORG da hash idéntico con el
  destino presente o ausente; el motor fiel lo ignora.

**Criterio de aceptación.** La modulación cambia el periodo medido del arp en
Supersix; en MS2000/microKORG no hay cambio de hash ni de eventos; la UI solo
muestra el destino en Supersix; exportar a Korg lo declara no soportado.

**Por qué.** Es libertad de producto con valor musical real (polirritmia,
aceleraciones, ritmos generativos) y queda aislada por la regla de siempre.

**No duplica.** X10 es la paleta y el rate libre; N1 es el aislamiento; Y6 es la
modulación del rate.

### 23.4 Orden y regla

**Orden sugerido.** Y1 primero: es el defecto audible y no depende de decisiones
de producto. Y2 después, porque necesita una política (A2/I12/U1) y condiciona la
UI y el host. Y3 antes de Y4: el paso necesita la lista generada. Y5 puede ir en
paralelo con P2/N5, pero no antes. Y6 al final, cuando X10 y N1 estén cerrados.

**Regla.** Y1, Y4 y Y5 son paridad: no cambian el timbre, solo el instante, la
navegación o la autoridad del guard. Y2 y Y3 son presentación y contrato, y no
pueden reescribir el crudo sin gesto. Y6 vive detrás de `isSupersix()`; si un
preset fiel cambia de hash, se rechaza.
