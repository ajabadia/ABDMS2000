// Generated stub for host model announcement tests.
// This file provides the canonical host contract shape that the generated
// modelContracts.gen.js would normally provide. Without it, tests like
// hostModelAnnouncement.test.js fail with:
//   TypeError: Cannot read properties of undefined (reading 'modelId')
//
// The original is generated from ABDBankManager/Source/Contracts/Models/korg-ms2000.ts
// and scripts/generate_host_model_id.js, but is not included in this checkout.

// Canonical host contract - ABD SM002 (softsynth)
export const korgAbdSm002Contract = {
  modelId: 'abd-sm002',
  displayName: 'ABD SM002',
  manufacturer: 'ABDSynths',
  isSoftsynth: true,
  // Additional fields that may be referenced
  version: '1.0.0',
  description: 'ABD SM002 softsynth host model',
};

// Registry of all model contracts (minimum set for tests)
export const allModelContracts = [
  korgAbdSm002Contract,
  // Additional contracts could be added here as needed
];