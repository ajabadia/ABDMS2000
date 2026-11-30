/**
 * ABDMS2000 — Hardware-styled Synth Toggle Switch wrapper sobre UnitKit (0 / 1 boolean).
 */
import { mountKitHardwareSwitch } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { MS2K_UNIT_ID, createMs2kBridge, readInitialParam } from './unitKitBridge.js';

export class ABDSwitch {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.querySelector(container) : container;
        if (!this.container) throw new Error('ABDSwitch: container not found');

        this.paramId = options.paramId || '';
        this.label = options.label || 'SWITCH';
        this.size = options.size || 50;
        this.onChange = options.onChange || null;

        const initialValue = readInitialParam(
            this.paramId,
            options.defaultValue !== undefined ? options.defaultValue : 0,
        );
        const bridgeAdapter = createMs2kBridge({
            paramId: this.paramId,
            onChange: this.onChange,
            atomicGesture: true,
        });

        const mounted = mountKitHardwareSwitch(this.container, null, bridgeAdapter, {
            id: this.paramId,
            kind: 'hw-switch',
            label: this.label,
            size: this.size,
            defaultValue: initialValue > 0.5 ? 1 : 0,
        }, { unitId: MS2K_UNIT_ID, size: this.size });

        this.cell = mounted.cell;
        this.control = mounted.control;
        this.wrapper = mounted.control.wrapper;
        this.switchEl = mounted.control.switchEl;
        this.valueEl = mounted.control.valueEl;

        if (this.paramId) paramStore.register(this.paramId, this);
    }

    setValue(value, notify = false) {
        const next = value > 0.5 ? 1 : 0;
        const prev = this.getValue();
        this.control.setValue(next === 1);
        if (next !== prev && notify && this.onChange) this.onChange(next, this.paramId);
    }

    getValue() {
        return this.control.getValue() ? 1 : 0;
    }

    destroy() {
        if (this.paramId) paramStore.unregister(this.paramId, this);
        this.control.destroy();
        this.cell?.remove?.();
    }
}
