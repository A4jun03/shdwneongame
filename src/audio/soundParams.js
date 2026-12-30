// Synthesis parameters for every weapon's gunshot. Every sound in the game is
// generated at runtime, so no recorded or licensed audio is needed.
//   freq/q    : bandpass shaping of the noise crack
//   decay     : seconds for the crack to fade
//   peak      : crack loudness
//   thumpHz   : starting pitch of the low body thump (sweeps down to 40 Hz)
//   thumpPeak : thump loudness
export const SHOT_SOUNDS = {
  pistol:  { freq: 1800, q: 1.2, decay: 0.12, peak: 0.5,  thumpHz: 160, thumpPeak: 0.35 },
  rifle:   { freq: 1300, q: 1.0, decay: 0.09, peak: 0.45, thumpHz: 120, thumpPeak: 0.3 },
  shotgun: { freq: 700,  q: 0.8, decay: 0.25, peak: 0.7,  thumpHz: 90,  thumpPeak: 0.6 },
  sniper:  { freq: 900,  q: 0.9, decay: 0.35, peak: 0.6,  thumpHz: 70,  thumpPeak: 0.7 },
};
