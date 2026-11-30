/**
 * ABDMS2000 — SharedAssets Knob wrapper sobre UnitKit (0..127 MIDI/APVTS <-> 0..1 normalized).
 */
import { mountKitKnob } from '@abdsynths/shared/components/unit-kit';
import { paramStore } from '../../contracts/paramStore.js';
import { bridge } from '../../bridge/bridgeCore.js';
import { MS2K_UNIT_ID, createMs2kBridge, readInitialParam } from './unitKitBridge.js';

export class ABDKnob {
    constructor(container, options = {}) {
        this.container = container;
        this.paramId = options.paramId || '';
        this.label = options.label || 'KNOB';
        this.min = options.min !== undefined ? options.min : 0;
        this.max = options.max !== undefined ? options.max : 127;
        this.defaultValue = options.defaultValue !== undefined ? options.defaultValue : 64;
        this.step = options.step !== undefined ? options.step : 1;
        this.isBipolar = options.isBipolar || false;
        this.displayFormatter = options.displayFormatter || ((v) => `${Math.round(v)}`);
        this.onChange = options.onChange || null;

        const initialValue = readInitialParam(this.paramId, this.defaultValue);
        this._lastClamped = initialValue;

        const adapter = createMs2kBridge({
            paramId: this.paramId,
            onDragStart: options.onDragStart,
            onDragEnd: () => {
                this.knob.setValue(this.toNorm(this._lastClamped));
                options.onDragEnd?.();
            },
            onChange: this.onChange,
        });
        this._bridgeAdapter = {
            beginGesture: adapter.beginGesture,
            endGesture: adapter.endGesture,
            setParam: (id, wire) => {
                if (wire === this._lastClamped) return;
                this._lastClamped = wire;
                this.knob.setValue(this.toNorm(wire));
                adapter.setParam(id, wire);
            },
        };

        const mounted = mountKitKnob(container, null, this._bridgeAdapter, {
            id: this.paramId,
            label: this.label,
            min: this.min,
            max: this.max,
            step: this.step,
            defaultValue: initialValue,
            bipolar: this.isBipolar,
            format: (v) => this.displayFormatter(v),
        }, {
            unitId: MS2K_UNIT_ID,
            skin: options.skin || 'ms2000',
            size: options.size || 48,
            showValue: false,
        });

        this.cell = mounted.cell;
        this.knob = mounted.knob;

        if (this.max - this.min === 1 && this.knob?.dial) {
            let downX = 0;
            let downY = 0;
            this.knob.dial.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
            this.knob.dial.addEventListener('pointerup', (e) => {
                if (Math.abs(e.clientX - downX) < 4 && Math.abs(e.clientY - downY) < 4) {
                    const next = this.getValue() > 0.5 ? 0 : 1;
                    this._lastClamped = next;
                    this.setValue(next, true);
                    if (this.paramId) {
                        bridge.beginGesture(this.paramId);
                        paramStore.set(this.paramId, next);
                        bridge.setParam(this.paramId, next);
                        bridge.endGesture(this.paramId);
                    }
                }
            });
        }

        if (this.paramId) paramStore.register(this.paramId, this);
    }

    toNorm(value) { return (value - this.min) / (this.max - this.min || 1); }
    fromNorm(norm) { return this.min + norm * (this.max - this.min); }

    handleChange(normVal) {
        const realVal = this.fromNorm(normVal);
        const clamped = Math.max(this.min, Math.min(this.max, Math.round(realVal / this.step) * this.step));
        this._bridgeAdapter.setParam(this.paramId, clamped);
    }

    setValue(value, notify = false) {
        const clamped = Math.max(this.min, Math.min(this.max, value));
        this._lastClamped = clamped;
        this.knob.setValue(this.toNorm(clamped));
        if (notify && this.onChange) this.onChange(clamped, this.paramId);
    }

    getValue() { return this.fromNorm(this.knob.getValue()); }

    destroy() {
        if (this.paramId) paramStore.unregister(this.paramId, this);
        this.knob.destroy();
        this.cell?.remove?.();
    }
}
