// Level 1: Abandoned City. Spawns are [type, world x, depth lane].
// Combat test layout with one low wall to practise jumping and cover.
export const LEVEL_1 = {
  name: 'Abandoned City',
  theme: { sky: [8, 10, 18], ground: 0x0d0f14 },
  obstacles: [
    { x: 1200, halfWidth: 40, depth: 0.5, height: 90 },
  ],
  spawns: [
    { type: 'basic', x: 1000, depth: 0.5 },
    { type: 'basic', x: 1500, depth: 0.3 },
    { type: 'fast', x: 2100, depth: 0.7 },
    { type: 'heavy', x: 2600, depth: 0.5 },
    { type: 'sniper', x: 3200, depth: 0.2 },
  ],
};
