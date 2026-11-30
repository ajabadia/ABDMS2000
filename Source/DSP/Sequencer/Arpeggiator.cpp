#include "Arpeggiator.h"

namespace ABDMS2000
{

void Arpeggiator::setType(ArpType type) noexcept
{
    using Motif = abd::synth::GrooveArpMotif;
    switch (type)
    {
        case ArpType::Up:      core_.setMotif(Motif::Up); break;
        case ArpType::Down:    core_.setMotif(Motif::Down); break;
        case ArpType::Alt1:    core_.setMotif(Motif::Alt1Inclusive); break;
        case ArpType::Alt2:    core_.setMotif(Motif::Alt2Exclusive); break;
        case ArpType::Random:  core_.setMotif(Motif::Random); break;
        case ArpType::Trigger: core_.setMotif(Motif::ChordTrigger); break;
    }
}

bool Arpeggiator::processStep(int numSamples, std::vector<ArpNoteEvent>& outEvents) noexcept
{
    core_.generate(numSamples, [&outEvents](const abd::synth::GrooveArpeggiator::NoteEvent& ev) {
        outEvents.push_back(ArpNoteEvent { ev.note, ev.velocity, ev.isNoteOn });
    });
    return !outEvents.empty();
}

} // namespace ABDMS2000
