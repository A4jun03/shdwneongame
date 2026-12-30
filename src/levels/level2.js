// Level 2: Dark Factory. Industrial floor with crates and machinery blocks.
export const LEVEL_2 = {
  name: 'Dark Factory',
  theme: { sky: [14, 13, 10], ground: 0x14130f },
  obstacles: [
    { x: 700, halfWidth: 60, depth: 0.4, height: 140 },
    { x: 1800, halfWidth: 40, depth: 0.7, height: 100 },
    { x: 2600, halfWidth: 50, depth: 0.5, height: 160 },
  ],
  spawns: [
    { type: 'basic', x: 1000, depth: 0.4 },
    { type: 'heavy', x: 1700, depth: 0.5 },
    { type: 'fast', x: 2200, depth: 0.7 },
    { type: 'basic', x: 2900, depth: 0.3 },
    { type: 'sniper', x: 3300, depth: 0.6 },
  ],
};
