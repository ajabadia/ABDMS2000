/**
 * ABDMS2000 — Adaptador UnitKit compartido para controles MS2000 / microKORG.
 */
import { registerUnitOverride } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { bridge } from '../../bridge/bridgeCore.js';

export const MS2K_UNIT_ID = 'ms2000_standalone';
registerUnitOverride(MS2K_UNIT_ID, { skin: 'ms2000', showKnobValue: false });

export function readInitialParam(paramId, fallback) {
  if (paramId) {
    const stored = paramStore.get(paramId);
    if (stored !== undefined) return stored;
  }
  return fallback;
}

export function createMs2kBridge({
  paramId = '',
  onChange = null,
  onDragStart = null,
  onDragEnd = null,
  atomicGesture = false,
} = {}) {
  return {
    setParam(_id, value) {
      if (paramId) {
        if (atomicGesture) bridge.beginGesture(paramId);
        paramStore.set(paramId, value);
        bridge.setParam(paramId, value);
        if (atomicGesture) bridge.endGesture(paramId);
      }
      onChange?.(value, paramId);
    },
    beginGesture() {
      if (paramId) bridge.beginGesture(paramId);
      onDragStart?.();
    },
    endGesture() {
      if (paramId) bridge.endGesture(paramId);
      onDragEnd?.();
    },
  };
}
