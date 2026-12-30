// Level 4: Underground Base. Low ceiling, bunker walls and the heaviest mix of enemies before the boss.
export const LEVEL_4 = {
  name: 'Underground Base',
  theme: { sky: [14, 10, 16], ground: 0x16141a, ceiling: 0x0b0a0d },
  obstacles: [
    { x: 900, halfWidth: 50, depth: 0.5, height: 120 },
    { x: 1700, halfWidth: 30, depth: 0.3, height: 200 },
    { x: 2400, halfWidth: 50, depth: 0.7, height: 120 },
  ],
  spawns: [
    { type: 'heavy', x: 1300, depth: 0.5 },
    { type: 'basic', x: 1800, depth: 0.4 },
    { type: 'sniper', x: 2500, depth: 0.2 },
    { type: 'fast', x: 2900, depth: 0.6 },
    { type: 'heavy', x: 3400, depth: 0.5 },
  ],
};
