/**
 * ABDMS2000 — SharedAssets Slider/Fader wrapper sobre UnitKit (0..127 MIDI/APVTS <-> 0..1).
 */
import { mountKitFader, mountKitSlider } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { MS2K_UNIT_ID, createMs2kBridge, readInitialParam } from './unitKitBridge.js';

export class ABDSlider {
    constructor(container, options = {}) {
        this.container = container;
        this.paramId = options.paramId || '';
        this.label = options.label || '';
        this.min = options.min !== undefined ? options.min : 0;
        this.max = options.max !== undefined ? options.max : 127;
        this.defaultValue = options.defaultValue !== undefined ? options.defaultValue : 64;
        this.step = options.step !== undefined ? options.step : 1;
        this.isBipolar = options.isBipolar || false;
        this.orientation = options.orientation || 'vertical';
        this.unit = options.unit || '';
        this.displayFormatter = options.displayFormatter || ((v) => `${Math.round(v)}${this.unit ? ` ${this.unit}` : ''}`);
        this.onChange = options.onChange || null;

        const initialValue = readInitialParam(this.paramId, this.defaultValue);
        const bridgeAdapter = createMs2kBridge({
            paramId: this.paramId,
            onChange: this.onChange,
            onDragStart: options.onDragStart,
            onDragEnd: options.onDragEnd,
        });
        const spec = {
            id: this.paramId,
            label: this.label,
            min: this.min,
            max: this.max,
            step: this.step,
            defaultValue: initialValue,
            orientation: this.orientation,
            format: (v) => this.displayFormatter(v),
        };
        const length = options.length || (this.orientation === 'vertical' ? 80 : 160);
        const opts = { unitId: MS2K_UNIT_ID, skin: options.skin || 'ms2000', size: length, length, orientation: this.orientation };
        const mounted = this.orientation === 'vertical'
            ? mountKitFader(container, null, bridgeAdapter, spec, opts)
            : mountKitSlider(container, null, bridgeAdapter, spec, opts);

        this.cell = mounted.cell;
        this.slider = mounted.control;
        if (this.paramId) paramStore.register(this.paramId, this);
    }

    toNorm(value) { return (value - this.min) / (this.max - this.min || 1); }
    fromNorm(norm) { return this.min + norm * (this.max - this.min); }

    handleChange(normVal) {
        const clamped = Math.max(this.min, Math.min(this.max, Math.round(this.fromNorm(normVal) / this.step) * this.step));
        this.slider.setValue(this.toNorm(clamped));
        createMs2kBridge({ paramId: this.paramId, onChange: this.onChange }).setParam(this.paramId, clamped);
    }

    setValue(value, notify = false) {
        const clamped = Math.max(this.min, Math.min(this.max, value));
        this.slider.setValue(this.toNorm(clamped));
        if (notify && this.onChange) this.onChange(clamped, this.paramId);
    }

    getValue() { return this.fromNorm(this.slider.getValue()); }

    destroy() {
        if (this.paramId) paramStore.unregister(this.paramId, this);
        this.slider.destroy();
        this.cell?.remove?.();
    }
}
