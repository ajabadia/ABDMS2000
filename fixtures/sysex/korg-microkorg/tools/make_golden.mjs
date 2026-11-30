// Genera y verifica los fixtures de `golden/`: el programa base
// `microkorg-table1.syx` y las variantes de resolución del arp (2..7, el borde
// 0x23 = 9 y arp apagado con KBD Octave +2).
//
// La plantilla INIT de 254 B está congelada en `tools/init-template.json`; este
// script NO lee constantes del código C++. Así, un cambio en las constantes del
// motor no puede reescribir los fixtures silenciosamente.
//
// Los programas no son volcados de hardware: son fixtures derivados de la
// TABLE 1 de la MIDI Implementation del microKORG (rev. 1.4), con valores
// legibles en los bytes globales. Sirven para fijar los offsets documentados
// (arpegiador en 0x0E/0x0F, gate 0..100 en 0x22, resolución en 0x23 y KBD
// Octave en 0x25).
//
// Por defecto genera cada trama en memoria y comprueba que coincide byte a byte
// con el `.syx` versionado. Si no coincide, falla sin tocarlo.
//
//   node fixtures/sysex/korg-microkorg/tools/make_golden.mjs
//   node fixtures/sysex/korg-microkorg/tools/make_golden.mjs --write
//   node fixtures/sysex/korg-microkorg/tools/make_golden.mjs --variant arp-6
//   node fixtures/sysex/korg-microkorg/tools/make_golden.mjs --variant=arp-6 --write
//
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'golden');
const templateFile = join(here, 'init-template.json');
const shouldWrite = process.argv.includes('--write');
const variantArg =
  process.argv.find((arg) => arg.startsWith('--variant='))?.slice('--variant='.length) ??
  (() => {
    const index = process.argv.indexOf('--variant');
    return index >= 0 ? process.argv[index + 1] : undefined;
  })();

// ── Plantilla INIT del MS2000 congelada en el fixture ───────────────────────
const template = JSON.parse(readFileSync(templateFile, 'utf8'));
const init = template.init;
if (template.programSize !== 254 || !Array.isArray(init) || init.length !== 254) {
  throw new Error(
    `init-template.json: se esperaban 254 bytes, hay ${Array.isArray(init) ? init.length : 'sin init'}`,
  );
}
if (!init.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255)) {
  throw new Error('init-template.json: todos los bytes deben ser enteros 0..255');
}

// ── Casos versionados ───────────────────────────────────────────────────────
// `arpResolution` es el índice efectivo del motor (2..7); `arpResolutionRaw`
// es el byte físico 0x23 (0..5, o 9 en el borde fuera de rango).
const VARIANTS = [
  {
    id: 'base',
    file: 'microkorg-table1.syx',
    name: 'MK GOLDEN',
    arpResolution: 4,
    arpResolutionRaw: 2,
    arpResolutionLabel: '1/12',
    arpOn: true,
  },
  { id: 'arp-2', file: 'arp-2.syx', name: 'ARP 1/24', arpResolution: 2, arpResolutionRaw: 0, arpResolutionLabel: '1/24', arpOn: true },
  { id: 'arp-3', file: 'arp-3.syx', name: 'ARP 1/16', arpResolution: 3, arpResolutionRaw: 1, arpResolutionLabel: '1/16', arpOn: true },
  { id: 'arp-4', file: 'arp-4.syx', name: 'ARP 1/12', arpResolution: 4, arpResolutionRaw: 2, arpResolutionLabel: '1/12', arpOn: true },
  { id: 'arp-5', file: 'arp-5.syx', name: 'ARP 1/8', arpResolution: 5, arpResolutionRaw: 3, arpResolutionLabel: '1/8', arpOn: true },
  { id: 'arp-6', file: 'arp-6.syx', name: 'ARP 1/6', arpResolution: 6, arpResolutionRaw: 4, arpResolutionLabel: '1/6', arpOn: true },
  { id: 'arp-7', file: 'arp-7.syx', name: 'ARP 1/4', arpResolution: 7, arpResolutionRaw: 5, arpResolutionLabel: '1/4', arpOn: true },
  // 0x23 = 9 queda fuera de la tabla física de seis; el decodificador lo
  // normaliza a 7 (1/4). El fixture conserva el byte 9 para que el borde sea real.
  { id: 'arp-edge-9', file: 'arp-edge-9.syx', name: 'ARP EDGE 9', arpResolution: 7, arpResolutionRaw: 9, arpResolutionLabel: '1/4', arpOn: true },
  // Arp apagado con resolución no INIT y KBD Octave +2: apagar el arp no debe
  // borrar ni la resolución ni el desplazamiento del teclado.
  { id: 'arp-off', file: 'arp-off.syx', name: 'ARP OFF', arpResolution: 7, arpResolutionRaw: 5, arpResolutionLabel: '1/4', arpOn: false },
];

const variants = variantArg
  ? VARIANTS.filter((variant) => variant.id === variantArg)
  : VARIANTS;
if (variants.length === 0) {
  throw new Error(
    `--variant desconocido: ${variantArg}; usa uno de ${VARIANTS.map((v) => v.id).join(', ')}`,
  );
}

// ── Bytes globales comunes (TABLE 1, offsets reales) ────────────────────────
const GLOBAL_BYTES = {
  0x0c: 0x00, 0x0d: 0x00,          // dummy
  0x0e: 0x03,                      // Trigger Length: 0-based -> 4 pasos
  0x0f: 0x5a,                      // Trigger Pattern: pasos 2, 4, 5 y 7 ON
  0x10: 0x00,                      // Voice Mode Single, Timbre Voice 0
  0x11: 0x00,                      // escala C, Equal
  0x12: 0x3c,                      // dummy en microKORG
  0x13: 0x00, 0x14: 0x28, 0x15: 0x00, 0x16: 0x00,   // Delay
  0x17: 0x28, 0x18: 0x00, 0x19: 0x00,               // MOD FX
  0x1a: 0x10, 0x1b: 0x40, 0x1c: 0x0e, 0x1d: 0x40,   // EQ
  0x1e: 0x00, 0x1f: 0x8c,                           // Tempo 140 BPM
  0x21: 0x32,                      // tipo Alt1 (2), rango 4 octavas (3)
  0x22: 0x32,                      // GATE 50 %
  0x24: 0xe7,                      // SWING -25 %
  0x25: 0x02,                      // KBD Octave +2
  0x20: 0x91,                      // arp ON, latch OFF, target Timbre 1, key sync ON
};

function programNameBytes(name) {
  const padded = String(name).padEnd(12, ' ').slice(0, 12);
  return [...padded].map((char) => char.charCodeAt(0));
}

// ── Empaquetado 7→8 de Korg (sin relleno en el grupo final) ─────────────────
function pack8to7(data) {
  const out = [];
  for (let i = 0; i < data.length; i += 7) {
    const chunk = data.slice(i, Math.min(i + 7, data.length));
    let msb = 0;
    for (let b = 0; b < chunk.length; b++) if (chunk[b] & 0x80) msb |= 1 << b;
    out.push(msb);
    for (const byte of chunk) out.push(byte & 0x7f);
  }
  return out;
}

function buildVariant(variant) {
  const raw = Uint8Array.from(init);
  raw.set(programNameBytes(variant.name), 0);
  for (const [offset, value] of Object.entries(GLOBAL_BYTES)) {
    raw[Number(offset)] = value;
  }
  raw[0x20] = variant.arpOn ? (raw[0x20] | 0x80) : (raw[0x20] & ~0x80);
  raw[0x23] = variant.arpResolutionRaw;

  const payload = pack8to7(raw);
  if (payload.length !== 291) throw new Error(`payload: ${payload.length}, se esperaban 291`);
  const frame = [0xf0, 0x42, 0x30, 0x58, 0x40, ...payload, 0xf7];
  if (frame.length !== 297) throw new Error(`trama: ${frame.length}, se esperaban 297`);

  return { raw, payload, frame: Buffer.from(frame), hash: createHash('sha256').update(Buffer.from(frame)).digest('hex') };
}

// ── Comprobación/escritura de cada fixture ──────────────────────────────────
mkdirSync(outDir, { recursive: true });

for (const variant of variants) {
  const file = join(outDir, variant.file);
  const { raw, payload, frame: generated, hash } = buildVariant(variant);
  let existing;
  try {
    existing = readFileSync(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (!existing) {
    if (!shouldWrite) {
      throw new Error(`no existe ${file}; ejecuta este script con --write para crearlo`);
    }
    writeFileSync(file, generated);
    console.log(
      `creado ${file}: ${raw.length} B raw -> ${payload.length} B payload -> ${generated.length} B trama (sha256 ${hash})`,
    );
  } else if (!existing.equals(generated)) {
    const firstDiff = existing.findIndex((byte, index) => byte !== generated[index]);
    const detail = firstDiff >= 0
      ? `primer byte distinto en 0x${firstDiff.toString(16).toUpperCase()}: versionado 0x${existing[firstDiff].toString(16).padStart(2, '0').toUpperCase()}, generado 0x${generated[firstDiff].toString(16).padStart(2, '0').toUpperCase()}`
      : `longitudes distintas: versionado ${existing.length} B, generado ${generated.length} B`;
    if (!shouldWrite) {
      throw new Error(
        `${file} no coincide con el generador (${detail}). ` +
        'No se ha modificado; usa --write solo si el cambio es intencionado.',
      );
    }
    writeFileSync(file, generated);
    console.log(`actualizado ${file}: ${detail} (sha256 ${hash})`);
  } else {
    console.log(
      `OK ${file}: ${raw.length} B raw -> ${payload.length} B payload -> ${generated.length} B trama; ` +
      `reproduce exactamente el .syx versionado (sha256 ${hash})`,
    );
  }
}
