#pragma once

#include "SynthCore/GrooveArpeggiator.h"

#include <algorithm>
#include <vector>

namespace ABDMS2000
{

enum class ArpType
{
    Up = 0,
    Down,
    Alt1,
    Alt2,
    Random,
    Trigger
};

struct ArpNoteEvent
{
    int midiNote { 60 };
    float velocity { 0.8f };
    bool isNoteOn { true };
};

/**
 * @brief Compatibility adapter for ABDMS2000 delegating to abd::synth::GrooveArpeggiator (ABDShared::SynthCore).
 */
class Arpeggiator
{
public:
    Arpeggiator() noexcept
    {
        core_.setPatternLength(8);
        core_.setPatternMaskEnabled(true);
        core_.setKeySync(true);
        core_.setGateTime(0.8f);
        core_.setSyncResolution(3);
    }

    static float syncResolutionToStepsPerBeat(int idx) noexcept
    {
        return abd::synth::GrooveArpeggiator::syncResolutionToStepsPerBeat(idx);
    }

    void prepare(double sampleRate) noexcept { core_.prepare(sampleRate); }
    void reset() noexcept { core_.reset(); }

    void setEnabled(bool enabled) noexcept { core_.setEnabled(enabled); }
    [[nodiscard]] bool isEnabled() const noexcept { return core_.isEnabled(); }

    void setType(ArpType type) noexcept;
    void setOctaveRange(int octaves1to4) noexcept { core_.setOctaveRange(std::clamp(octaves1to4, 1, 4)); }
    void setGateTime(float gate0to1) noexcept { core_.setGateTime(std::clamp(gate0to1, 0.05f, 1.0f)); }
    void setTempoBPM(float bpm) noexcept { core_.setTempoBPM(bpm); }
    void setSyncResolution(int idx) noexcept { core_.setSyncResolution(idx); }
    void setLatch(bool latch) noexcept
    {
        core_.setLatchMode(latch ? abd::synth::GrooveLatchMode::LatchReArm : abd::synth::GrooveLatchMode::Off);
    }
    void setSwing(float swingPercent) noexcept { core_.setSwingPercent(swingPercent); }
    [[nodiscard]] float getSwing() const noexcept { return core_.getSwingPercent(); }
    void setKeySync(bool keySync) noexcept { core_.setKeySync(keySync); }

    void setStepMask(int stepIdx, bool active) noexcept
    {
        if (stepIdx >= 0 && stepIdx < 8)
            core_.setStepActive(stepIdx, active);
    }
    [[nodiscard]] bool getStepMask(int stepIdx) const noexcept
    {
        return (stepIdx >= 0 && stepIdx < 8) ? core_.isStepActive(stepIdx) : true;
    }
    void setLastStep(int lastStep) noexcept { core_.setPatternLength(std::clamp(lastStep, 1, 8)); }
    [[nodiscard]] int getLastStep() const noexcept { return core_.getPatternLength(); }
    void setStepMaskEnabled(bool enabled) noexcept { core_.setPatternMaskEnabled(enabled); }
    [[nodiscard]] bool isStepMaskEnabled() const noexcept { return core_.isPatternMaskEnabled(); }

    void noteOn(int midiNote, float velocity) noexcept { core_.noteOn(midiNote, velocity); }
    void noteOff(int midiNote) noexcept { core_.noteOff(midiNote); }
    void allNotesOff() noexcept { core_.allNotesOff(); }

    bool processStep(int numSamples, std::vector<ArpNoteEvent>& outEvents) noexcept;

private:
    abd::synth::GrooveArpeggiator core_ {};
};

} // namespace ABDMS2000
