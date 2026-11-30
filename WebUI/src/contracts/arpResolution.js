/** Ópciones del selector de resolución del arpegiador.
 * El índice del registry es el valor del parámetro (10 = 3/4, 11 = 1/1).
 * Cada perfil tiene su propio mapped range: microKORG usa 0..5 (1/48..1/4),
 * Advanced usa 0..15.
 */
import { PARAM_LOOKUP } from './registry.gen.js';
const PROFILE_BY_SYNTH_MODE = ['ms2000', 'microkorg', 'advanced'];
const capabilitiesForProfile = (profile) => (
  profile === 'advanced' || profile === 'supersix'
    ? { arp: { minIndex: 0, maxIndex: 15, wireMax: 15 } }
    : { arp: { minIndex: 2, maxIndex: 7, wireMax: 5 } }
);
export function getModSeqExportIssue(synthMode = 0) {
  const profile = PROFILE_BY_SYNTH_MODE[synthMode] ?? 'microkorg';
  const isMicro = Number(synthMode) === 1;
  // microKORG: Mod Seq explicitly inhibited, export issue
  if (isMicro) {
    return {
      synthMode: 1,
      profile: 'microkorg',
      modSeqOn: 0,
      message: 'CC#89 (Mod Seq) is inhibited in microKORG profile; export produces silent Mod Seq.'
    };
  }
  // MS2000/Advanced: Mod Seq supported
  return null;
}

// Valid arp resolution index range per profile.
// MicroKORG/MS2000: 0..5 (wire 0..5 → 1/48..1/4)
// Advanced/Supersix: 0..15 (wire 0..15)
const arpResolutionExportRange = {
  microkorg: { min: 0, max: 5 },
  ms2000: { min: 0, max: 5 },
  advanced: { min: 0, max: 15 },
  supersix: { min: 0, max: 15 }
};

// Helper: check if profile is microKORG or MS2000
const isMicroKorgOrMs2000 = (profile) =>
  profile === 'microkorg' || profile === 'ms2000';

// Labels de resolución del arpegiador por perfil, consistentes con el matrix
const arpResolutionLabelsMicrokorg = ['1/48', '1/32', '1/24', '1/16', '1/12', '1/8'];
const arpResolutionLabelsMs2000 = ['1/48', '1/32', '1/24', '1/16', '1/12', '1/8'];
const arpResolutionLabelsSupersix = [
  '1/48', '1/32', '1/24', '1/16', '1/12', '1/8', '1/8', '1/8', '1/4', '1/4',
  '1/3', '1/2', '3/4', '2/1', '3/1', '4/1'
];

/** Retorna el etiqueta visual para la resolución del arp, con conciencia de perfil.
 * - Toma el valor crudo del parámetro y el modo sintético/perfil.
 * - Para microKORG (y MS2000): remapea un índice 0..5 a 1/48..1/4.
 * - Para Advanced/Supersix: usa el range completo 0..15.
 * - El valor 11 en microKORG muestra "1/4" (máx. del range wire 0..5).
 */
export function formatArpResolutionDisplay(value, synthMode) {
  const profile = PROFILE_BY_SYNTH_MODE[synthMode] ?? 'microkorg';

  // MicroKORG/MS2000: values 0..5 son válidos, mapean a wire 0..5 → labels 1/48..1/8
  if (isMicroKorgOrMs2000(profile)) {
    const n = Math.round(Number(value) || 0);
    // microKORG/MS2000: internal indices 2..7, wire = n - 2 (0..5)
    // labels: wire 0→1/48, wire 1→1/32, wire 2→1/24, wire 3→1/16, wire 4→1/12, wire 5→1/8
    const wire = Math.max(0, Math.min(5, n - 2)); // clamp wire a 0..5
    const labels = profile === 'microkorg' ? arpResolutionLabelsMicrokorg : arpResolutionLabelsMs2000;
    return labels[wire] ?? `#${wire}`;
  }

  // Advanced/Supersix: values 0..15 son válidos
  const n = Math.round(Number(value) || 0);
  const effective = Math.max(0, Math.min(15, n)); // clamp a 0..15
  const labels = arpResolutionLabelsSupersix;
  return labels[effective] ?? `#${effective}`;
}

/** Convierte un valor rawByte0x23 al wire índice para un perfil dado.
 * MicroKORG/MS2000: raw 0..5 → wire 0..5, raw 6..15 → wire 5 (blocked)
 * Advanced/Supersix: raw 0..15 → wire 0..15
 */
function rawByteToWire(rawByte0x23, synthMode) {
  const profile = PROFILE_BY_SYNTH_MODE[synthMode] ?? 'microkorg';

  // microKORG/MS2000: raw 0..5 → wire 0..5, raw 6..15 → wireMax=5
  if (isMicroKorgOrMs2000(profile)) {
    if (rawByte0x23 >= 0 && rawByte0x23 <= 5) {
      return rawByte0x23; // raw value IS the wire (0..5)
    }
    return 5; // wireMax, values 6..15 se clampanean a wireMax
  }

  // Advanced/Supersix: raw 0..15 → wire 0..15
  if (profile === 'supersix') {
    return Math.max(0, Math.min(15, rawByte0x23));
  }

  return 0;
}

/** Política de fase al cambiar arpResolution.
 * Define cómo se preserva o reinicia el fase del arpegiador cuando la resolución cambia.
 * - Cuando arpResolution cambia de un valor a otro, el stepSampleCounter_ se reescala
 *   proporcionalmente para mantener la posición fraccional en el nuevo ritmo.
 * - La política es: newWire = round(oldWire * newWireRange / oldWireRange)
 *   redondeado al rango wire válido del perfil destino.
 * - Esto asegura transiciones suaves entre 1/48 y 1/24, y entre perfiles.
 * - stepSampleCounter_ se reescalara en un solo punto: en el policy rescaler.
 * - NOTA importante: Cuando newRawByte0x23 es 0, el newStepSampleCounter se establece
 *   en el minIndex del perfil (la mínima resolución). No se intenta preservar proporción.
 * - Cuando cambian perfiles, el newStepSampleCounter se toma del newRawByte directamente.
 */
export function computeArpPhasePolicy(oldRawByte0x23, oldSynthMode, newRawByte0x23, newSynthMode) {
  const oldProfile = PROFILE_BY_SYNTH_MODE[oldSynthMode] ?? 'microkorg';
  const newProfile = PROFILE_BY_SYNTH_MODE[newSynthMode] ?? 'microkorg';

  // Si no hay cambio en el raw byte y mismo perfil, no hay reescalado
  if (oldRawByte0x23 === newRawByte0x23 && oldSynthMode === newSynthMode) {
    return { newStepSampleCounter: oldRawByte0x23, phasePreserved: true };
  }

  // Si newRawByte0x23 es 0, el newStepSampleCounter es el minIndex del perfil
  // (la mínima resolución, ej. 1/48 para microKORG)
  if (newRawByte0x23 === 0) {
    const newCaps = capabilitiesForProfile(newProfile);
    const newEffective = newCaps.arp.minIndex; // minIndex para 1/48
    const phasePreserved = oldRawByte0x23 === newRawByte0x23;
    return { newStepSampleCounter: newEffective, phasePreserved };
  }

  // Si cambian perfiles, el newStepSampleCounter es el effective directo del newRawByte
  // para el nuevo perfil. No se intenta preservar proporción entre rangos diferentes.
  if (oldProfile !== newProfile) {
    const newCaps = capabilitiesForProfile(newProfile);
    const newEffective = newCaps.arp.minIndex + rawByteToWire(newRawByte0x23, newSynthMode);
    const phasePreserved = oldRawByte0x23 === newRawByte0x23;
    return { newStepSampleCounter: newEffective, phasePreserved };
  }

  // Mismo perfil: aplicar reescalado proporcional
  const oldCaps = capabilitiesForProfile(oldProfile);
  const newCaps = capabilitiesForProfile(newProfile);

  // Obtener wire old y new
  const oldWire = rawByteToWire(oldRawByte0x23, oldSynthMode);
  const newWire = rawByteToWire(newRawByte0x23, newSynthMode);

  // Rangos de wire: microKORG/MS2000 es 0..5 (6 valores), Advanced es 0..15 (16 valores)
  const oldWireRange = 6; // oldCaps.arp.wireMax + 1;
  const newWireRange = 16; // newCaps.arp.wireMax + 1;

  // Si oldWire es 0, el newStepSampleCounter es el effective direct del newRawByte
  if (oldWire === 0) {
    const newEffective = newCaps.arp.minIndex + rawByteToWire(newRawByte0x23, newSynthMode);
    const phasePreserved = oldRawByte0x23 === newRawByte0x23;
    return { newStepSampleCounter: newEffective, phasePreserved };
  }

  // Reescalado proporcional: preservar la posición relativa en el nuevo rango
  const newWirePreserved = Math.round(oldWire * (newWireRange / oldWireRange));
  const newWireClamped = Math.max(0, Math.min(newCaps.arp.wireMax, newWirePreserved));
  const newEffective = newCaps.arp.minIndex + newWireClamped;

  // phasePreserved: true solo si mismo perfil y mismo raw byte
  const phasePreserved = oldRawByte0x23 === newRawByte0x23;

  return { newStepSampleCounter: newEffective, phasePreserved };
}

/** Reescale stepSampleCounter_ en un solo punto para cambios de arpResolution.
 * Esto asegura que la posición fase se mantenga consistente al cambiar:
 * - Entre resoluciones 1/48 ↔ 1/24 (mismo perfil)
 * - Al cambiar de perfil (microKORG ↔ Advanced, etc.)
 * - Al cambiar de tempo (el counter se reescalara proporcionalmente)
 *
 * @param oldRawByte0x23 - valor raw del byte 0x23 viejo
 * @param oldSynthMode - modo sintetizador viejo
 * @param newRawByte0x23 - nuevo valor raw del byte 0x23
 * @param newSynthMode - nuevo modo sintetizador
 * @returns { newStepSampleCounter, phasePreserved }
 */
export function rescaleStepSampleCounter(oldRawByte0x23, oldSynthMode, newRawByte0x23, newSynthMode) {
  const policy = computeArpPhasePolicy(oldRawByte0x23, oldSynthMode, newRawByte0x23, newSynthMode);
  return policy.newStepSampleCounter;
}

/** Retorna el índice clampeado al range del perfil.
 * MS2000 y microKORG: clampea a 0..5 (effective 2..7).
 * Advanced: clampea a 0..15.
 */
export function clampArpResolution(value, synthMode) {
  const profile = PROFILE_BY_SYNTH_MODE[synthMode] ?? 'microkorg';
  const caps = capabilitiesForProfile(profile);
  const n = Math.round(Number(value) || 0);
  return Math.max(caps.arp.minIndex, Math.min(caps.arp.maxIndex, n));
}

/** Retorna el problema de exportación si la resolución no es representable.
 * Bloquea índices fuera del rango exportable para el perfil dado.
 * - MicroKORG/MS2000: bloquea fuera de 0..5
 * - Advanced/Supersix: bloquea fuera de 0..15
 */
export function getArpResolutionExportIssue(value, synthMode = 0) {
  const source = Number.isFinite(Number(value)) ? Math.round(Number(value)) : 3;
  const profile = PROFILE_BY_SYNTH_MODE[synthMode] ?? 'microkorg';
  const range = arpResolutionExportRange[profile] ?? arpResolutionExportRange.microkorg;
  const index = clampArpResolution(source, synthMode);
  if (index >= range.min && index <= range.max) return null;
  const label = PARAM_LOOKUP.arpResolution.choices[index] ?? `#${index}`;
  return {
    index,
    label,
    message: `Cannot export: arp resolution ${label} is not representable in 0x23 (1/24..1/4).`
  };
}