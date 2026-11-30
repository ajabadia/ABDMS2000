/**
 * ABDMS2000 — SharedAssets Select wrapper sobre UnitKit (index <-> APVTS value).
 */
import { mountKitSelect } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { MS2K_UNIT_ID, createMs2kBridge, readInitialParam } from './unitKitBridge.js';

export class ABDSelect {
    constructor(container, options = {}) {
        this.container = container;
        this.paramId = options.paramId || '';
        this.label = options.label || '';
        this.rawOptions = options.options || [];
        this.onChange = options.onChange || null;
        this.valueToIndex = new Map();
        this.indexToValue = new Map();
        this.hasExplicitValues = false;

        const choices = this.rawOptions.map((opt, idx) => {
            if (typeof opt === 'object' && opt !== null) {
                const val = opt.value !== undefined ? opt.value : idx;
                if (opt.value !== undefined) this.hasExplicitValues = true;
                this.valueToIndex.set(val, idx);
                this.indexToValue.set(idx, val);
                return { value: val, label: opt.label !== undefined ? opt.label : String(opt.value), note: opt.note };
            }
            this.valueToIndex.set(idx, idx);
            this.indexToValue.set(idx, idx);
            return { value: idx, label: String(opt) };
        });

        const fallback = options.value !== undefined ? options.value : (this.hasExplicitValues ? (this.rawOptions[0]?.value ?? 0) : 0);
        const initialValue = readInitialParam(this.paramId, fallback);
        const initialIndex = this.findIndexByValue(initialValue);

        this._bridgeAdapter = createMs2kBridge({ paramId: this.paramId, onChange: this.onChange, atomicGesture: true });
        const mounted = mountKitSelect(container, null, this._bridgeAdapter, {
            id: this.paramId,
            domId: options.id,
            label: this.label,
            choices,
            defaultValue: this.indexToValue.get(initialIndex) ?? initialIndex,
        }, { unitId: MS2K_UNIT_ID, skin: options.skin || 'ms2000' });

        this.cell = mounted.cell;
        this.select = mounted.control;
        if (options.disabled) this.select.setDisabled(options.disabled);
        if (this.paramId) paramStore.register(this.paramId, this);
    }

    findIndexByValue(value) {
        if (this.hasExplicitValues) {
            if (this.valueToIndex.has(value)) return this.valueToIndex.get(value);
            const n = Math.round(Number(value));
            if (this.valueToIndex.has(n)) return this.valueToIndex.get(n);
            for (let i = 0; i < this.rawOptions.length; i++) {
                if (this.rawOptions[i]?.value === n) return i;
            }
        }
        return this.clampIndex(value);
    }

    clampIndex(index) {
        const count = this.rawOptions.length;
        if (count === 0) return 0;
        const n = Math.round(Number(index));
        return Math.min(count - 1, Math.max(0, Number.isFinite(n) ? n : 0));
    }

    handleChange(idx) {
        const clamped = this.clampIndex(idx);
        this.select.setValue(clamped);
        const realVal = this.indexToValue.get(clamped) ?? clamped;
        this._bridgeAdapter.setParam(this.paramId, realVal);
    }

    setValue(value, notify = false) {
        const idx = this.findIndexByValue(value);
        this.select.setValue(idx);
        if (notify && this.onChange) this.onChange(this.indexToValue.get(idx) ?? idx, this.paramId);
    }

    getValue() {
        const idx = this.select.getValue();
        return this.indexToValue.get(idx) ?? idx;
    }

    setDisabled(spec) { this.select.setDisabled(spec); }
    isDivergent() { return this.select.isDivergent(); }

    destroy() {
        if (this.paramId) paramStore.unregister(this.paramId, this);
        this.select.destroy();
        this.cell?.remove?.();
    }
}
