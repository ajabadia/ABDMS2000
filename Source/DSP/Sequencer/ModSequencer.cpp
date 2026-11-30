#include "ModSequencer.h"
#include <algorithm>
#include <cmath>

namespace ABDMS2000
{

// MS2000 canonical Mod Seq Resolution → steps per beat (cbSeqResolution 0..15)
static constexpr float kModSeqResolutionStepsPerBeat[16] = {
    12.0f,        // 0:  1/48
    8.0f,         // 1:  1/32
    6.0f,         // 2:  1/24
    4.0f,         // 3:  1/16
    3.0f,         // 4:  1/12
    8.0f / 3.0f,  // 5:  3/32
    2.0f,         // 6:  1/8
    1.5f,         // 7:  1/6
    4.0f / 3.0f,  // 8:  3/16
    1.0f,         // 9:  1/4
    0.75f,        // 10: 1/3
    2.0f / 3.0f,  // 11: 3/8
    0.5f,         // 12: 1/2
    0.375f,       // 13: 2/3
    1.0f / 3.0f,  // 14: 3/4
    0.25f         // 15: 1/1
};

float ModSequencer::syncResolutionToStepsPerBeat(int idx) noexcept
{
    if (idx < 0 || idx > 15)
        return kModSeqResolutionStepsPerBeat[3];
    return kModSeqResolutionStepsPerBeat[idx];
}

void ModSequencer::syncTrackCore(size_t t) noexcept
{
    const size_t tim = t / TRACKS_PER_TIMBRE;
    const auto& tr = tracks_[t];
    auto& core = cores_[t];

    core.setEnabled(enabled_);
    core.setStraightSwing(true);
    core.setMasterBpm(bpm_);
    core.setStepQuarters(1.0f / syncStepsPerBeat_[tim]);
    core.setLength(std::clamp(tr.length, 1, 16));
    core.setOneShot(tr.oneShot, true);

    static constexpr abd::synth::ControlSeqDirection kDirs[4] = {
        abd::synth::ControlSeqDirection::Forward,
        abd::synth::ControlSeqDirection::Backward,
        abd::synth::ControlSeqDirection::Bounce,
        abd::synth::ControlSeqDirection::Random
    };
    const int dirIdx = std::clamp(static_cast<int>(tr.mode), 0, 3);
    core.setDirection(kDirs[dirIdx]);
    core.setMotion(tr.motion == ModSeqMotion::Smooth
        ? abd::synth::ControlSeqMotion::SmoothLinear
        : abd::synth::ControlSeqMotion::Step);

    for (size_t s = 0; s < NUM_STEPS; ++s)
        core.setStep(static_cast<int>(s + 1), tr.steps[s]);
}

void ModSequencer::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    static constexpr float kDefaultTrack1[16] = {
        0.15f, 0.40f, 0.75f, 0.30f, 0.90f, 0.55f, 0.20f, 0.85f, 0.35f, 0.65f, 0.45f, 0.95f, 0.25f, 0.70f, 0.50f, 0.10f};
    static constexpr float kDefaultTrack2[16] = {
        0.50f, 0.50f, 0.75f, 0.50f, 0.62f, 0.50f, 0.83f, 0.50f, 0.50f, 0.75f, 0.50f, 0.62f, 0.83f, 0.75f, 0.62f, 0.50f};
    static constexpr float kDefaultTrack3[16] = {
        0.20f, 0.80f, 0.30f, 0.70f, 0.10f, 0.90f, 0.40f, 0.60f, 0.25f, 0.75f, 0.35f, 0.65f, 0.15f, 0.85f, 0.50f, 0.50f};

    for (size_t t = 0; t < NUM_TRACKS; ++t)
    {
        const float* defaults = (t % TRACKS_PER_TIMBRE == 0)   ? kDefaultTrack1
                                : (t % TRACKS_PER_TIMBRE == 1) ? kDefaultTrack2
                                                               : kDefaultTrack3;
        tracks_[t].length = static_cast<int>(NUM_STEPS);
        for (size_t s = 0; s < NUM_STEPS; ++s)
            tracks_[t].steps[s] = defaults[s];
        cores_[t].setRandomSeed(0x12345678u + static_cast<std::uint32_t>(t) * 1013u);
        cores_[t].prepare(sampleRate_);
        syncTrackCore(t);
    }
    reset();
}

void ModSequencer::reset() noexcept
{
    for (size_t t = 0; t < NUM_TRACKS; ++t)
    {
        syncTrackCore(t);
        cores_[t].reset();
    }
}

void ModSequencer::setTempoBPM(float bpm) noexcept
{
    bpm_ = std::clamp(bpm, 20.0f, 300.0f);
    for (size_t t = 0; t < NUM_TRACKS; ++t)
        cores_[t].setMasterBpm(bpm_);
}

void ModSequencer::setSyncResolution(int idx) noexcept
{
    const float spb = syncResolutionToStepsPerBeat(idx);
    syncStepsPerBeat_[0] = spb;
    syncStepsPerBeat_[1] = spb;
    for (size_t t = 0; t < NUM_TRACKS; ++t)
        cores_[t].setStepQuarters(1.0f / spb);
}

void ModSequencer::setTimbreSyncResolution(bool second, int idx) noexcept
{
    const size_t tim = second ? 1u : 0u;
    syncStepsPerBeat_[tim] = syncResolutionToStepsPerBeat(idx);
    const size_t first = tim * TRACKS_PER_TIMBRE;
    for (size_t t = first; t < first + TRACKS_PER_TIMBRE; ++t)
        cores_[t].setStepQuarters(1.0f / syncStepsPerBeat_[tim]);
}

void ModSequencer::triggerKeySync(size_t firstTrack, size_t count) noexcept
{
    const size_t end = std::min(NUM_TRACKS, firstTrack + count);
    for (size_t t = firstTrack; t < end; ++t)
    {
        syncTrackCore(t);
        cores_[t].reset();
    }
}

void ModSequencer::advanceClock(int numSamples) noexcept
{
    if (!enabled_)
        return;
    for (size_t t = 0; t < NUM_TRACKS; ++t)
    {
        syncTrackCore(t);
        cores_[t].advanceBlock(numSamples);
    }
}

float ModSequencer::getTrackOutput(size_t trackIndex) const noexcept
{
    if (!enabled_)
        return 0.0f;
    return cores_[trackIndex % NUM_TRACKS].getCurrentValue();
}

}  // namespace ABDMS2000
