/**
 * ABDMS2000 — SharedAssets Segmented wrapper sobre UnitKit (index <-> APVTS value).
 */
import { mountKitSegmented } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { MS2K_UNIT_ID, createMs2kBridge, readInitialParam } from './unitKitBridge.js';

export class ABDSegmented {
    constructor(container, options = {}) {
        this.container = container;
        this.paramId = options.paramId || '';
        this.label = options.label || '';
        this.rawOptions = options.options || [];
        this.layout = options.layout || 'row';
        this.size = options.size || 'md';
        this.variant = options.variant || 'strip';
        this.onChange = options.onChange || null;
        this.valueToIndex = new Map();
        this.indexToValue = new Map();

        const choices = this.rawOptions.map((opt, idx) => {
            if (typeof opt === 'object' && opt !== null) {
                const val = opt.value !== undefined ? opt.value : idx;
                this.valueToIndex.set(val, idx);
                this.indexToValue.set(idx, val);
                return { value: val, label: opt.label, glyph: opt.iconSvg || '' };
            }
            this.valueToIndex.set(idx, idx);
            this.indexToValue.set(idx, idx);
            return { value: idx, label: String(opt), glyph: '' };
        });

        const initialValue = readInitialParam(this.paramId, options.value !== undefined ? options.value : 0);
        const initialIndex = this.findIndexByValue(initialValue);

        this._bridgeAdapter = createMs2kBridge({ paramId: this.paramId, onChange: this.onChange, atomicGesture: true });
        const mounted = mountKitSegmented(container, null, this._bridgeAdapter, {
            id: this.paramId,
            domId: options.id,
            label: this.label,
            variant: this.variant,
            choices,
            defaultValue: this.indexToValue.get(initialIndex) ?? initialIndex,
        }, { unitId: MS2K_UNIT_ID, skin: options.skin || 'ms2000' });

        this.cell = mounted.cell;
        this.segmented = mounted.control;
        if (options.disabled) this.segmented.setDisabled(options.disabled);
        if (this.layout && this.layout !== 'row') this.segmented.wrapper.classList.add(`abd-segmented--${this.layout}`);
        if (options.className) this.segmented.wrapper.classList.add(options.className);
        if (this.paramId) paramStore.register(this.paramId, this);
    }

    findIndexByValue(value) {
        const n = Math.round(Number(value));
        for (let i = 0; i < this.rawOptions.length; i++) {
            const opt = this.rawOptions[i];
            if (typeof opt === 'object' && opt !== null) {
                if (opt.value === value || opt.value === n) return i;
            } else if (i === value || i === n) {
                return i;
            }
        }
        return 0;
    }

    handleChange(idx) {
        this.segmented.setValue(idx);
        const realVal = this.indexToValue.get(idx) ?? idx;
        this._bridgeAdapter.setParam(this.paramId, realVal);
    }

    setValue(value, notify = false) {
        let idx = this.valueToIndex.get(value);
        if (idx === undefined) idx = this.valueToIndex.get(Math.round(Number(value)));
        if (idx === undefined) idx = this.findIndexByValue(value);
        this.segmented.setValue(idx ?? 0);
        if (notify && this.onChange) this.onChange(this.indexToValue.get(idx) ?? idx, this.paramId);
    }

    getValue() {
        const idx = this.segmented.getValue();
        return this.indexToValue.get(idx) ?? idx;
    }

    setDisabled(spec) { this.segmented.setDisabled(spec); }
    isDivergent() { return this.segmented.isDivergent(); }

    destroy() {
        if (this.paramId) paramStore.unregister(this.paramId, this);
        this.segmented.destroy();
        this.cell?.remove?.();
    }
}
