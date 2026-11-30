# Fixture de centinelas — 254 B

`sentinel-254.bin` es un programa **raw de 254 B** derivado de la plantilla
INIT congelada en `../korg-microkorg/tools/init-template.json`. No es un volcado
de hardware.

Sirve para comprobar que `applyToAPVTS()` + `captureFromAPVTS()` no escriben los
bytes que el motor no modela. El test C++ que lo consume es
`[Test 32] 254-byte sentinel fixture` en `Source/Tests/DSPCoreTests.cpp`.

## Centinelas de byte completo

| Offset | Valor | Motivo |
|--------|-------|--------|
| `0x0C` | `0xA1` | Dummy global |
| `0x0D` | `0xB2` | Dummy global |
| `0x0E` | `0xC3` | Reservado en MS2000; Trigger Length en microKORG |
| `0x0F` | `0xD4` | Reservado en MS2000; Trigger Pattern en microKORG |
| `0x25` | `0xE5` | KBD Octave del microKORG (no modelado) |
| `0x26` | `0xF6` | MIDI channel del Timbre 1 (no modelado) |
| `0x31` | `0x87` | Byte 11 del Timbre 1 (sin uso) |
| `0x92` | `0x98` | MIDI channel del Timbre 2 (no modelado) |
| `0x9D` | `0xA9` | Byte 11 del Timbre 2 (sin uso) |

El test comprueba `0x0C`, `0x0D` y `0x25` en ambos perfiles; `0x0E` y `0x0F`
solo se exigen intactos en MS2000 porque el microKORG los modela. Los bytes 0 y
11 de cada timbre se exigen intactos en ambos.

## Bits reservados

El fixture activa también los bits que comparten byte con campos modelados:
`GLOBAL_FLAGS` (`0x0F`), `DELAY_FLAGS` (`0x70`), `ARP_FLAGS` (`0x0E`) y, en cada
timbre, `FLAGS` (`0x04`), `OSC2_FLAGS` (`0xCC`), `PORTAMENTO` (`0x80`),
`AMP_FLAGS` (`0xBE`), `LFO1_FLAGS` (`0xCC`), `LFO1_FLAGS2` (`0x60`),
`LFO2_FLAGS` (`0xCC`), `LFO2_FLAGS2` (`0x60`), `SEQ_FLAGS` (`0x20`) y el byte
de Motion de cada fila (`0xFE`).

El test no compara el byte entero de esos offsets: solo exige que la máscara
reservada sobreviva, porque los bits modelados sí pueden cambiar.

## Verificación

```bash
wc -c fixtures/sysex/korg-ms2000/sentinel/sentinel-254.bin
sha256sum fixtures/sysex/korg-ms2000/sentinel/sentinel-254.bin
```

SHA-256 actual:
`9cbc592c6c7d262f7b2a8d0a460cd02ed2da4fbddce146b6780b30495d1a6859`.
