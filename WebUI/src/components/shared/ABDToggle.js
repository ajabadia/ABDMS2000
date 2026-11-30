/**
 * ABDMS2000 — SharedAssets Toggle wrapper sobre UnitKit / #param-<id> checkbox.
 */
import { mountKitToggle } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { bridge } from '../../bridge/bridgeCore.js';
import { MS2K_UNIT_ID, createMs2kBridge, readInitialParam } from './unitKitBridge.js';

export class ABDToggle {
    constructor(container, options = {}) {
        this.container = container;
        this.paramId = options.paramId || '';
        this.onChange = options.onChange || null;
        this.checkbox = container.querySelector(`#param-${this.paramId}`);
        const initialValue = readInitialParam(this.paramId, 0);

        if (this.checkbox) {
            this.checkbox.checked = initialValue > 0.5;
            this.checkbox.addEventListener('change', (e) => {
                const val = e.target.checked ? 1 : 0;
                if (this.paramId) {
                    bridge.beginGesture(this.paramId);
                    paramStore.set(this.paramId, val);
                    bridge.setParam(this.paramId, val);
                    bridge.endGesture(this.paramId);
                }
                this.onChange?.(val, this.paramId);
            });
        } else {
            const mounted = mountKitToggle(container, null, createMs2kBridge({
                paramId: this.paramId, onChange: this.onChange, atomicGesture: true,
            }), { id: this.paramId, label: options.label || '', defaultValue: initialValue > 0.5 ? 1 : 0 }, {
                unitId: MS2K_UNIT_ID, skin: options.skin || 'ms2000',
            });
            this.cell = mounted.cell;
            this.toggle = mounted.control;
        }

        if (this.paramId) paramStore.register(this.paramId, this);
    }

    setValue(value, notify = false) {
        const val = value > 0.5 ? 1 : 0;
        if (this.checkbox) this.checkbox.checked = val > 0.5;
        else this.toggle?.setValue(val > 0.5);
        if (notify && this.onChange) this.onChange(val, this.paramId);
    }

    getValue() {
        return this.checkbox ? (this.checkbox.checked ? 1 : 0) : (this.toggle?.getValue() ? 1 : 0);
    }

    destroy() {
        if (this.paramId) paramStore.unregister(this.paramId, this);
        this.toggle?.destroy?.();
        this.cell?.remove?.();
    }
}
