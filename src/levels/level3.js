// Level 3: Shadow Forest. Tall trunks block sight lines and shots; a fog layer reduces visibility.
export const LEVEL_3 = {
  name: 'Shadow Forest',
  theme: { sky: [6, 12, 10], ground: 0x0a120e, fog: 0.3 },
  obstacles: [
    { x: 600, halfWidth: 20, depth: 0.6, height: 260 },
    { x: 1400, halfWidth: 18, depth: 0.3, height: 240 },
    { x: 2100, halfWidth: 22, depth: 0.5, height: 280 },
    { x: 2800, halfWidth: 20, depth: 0.7, height: 250 },
  ],
  spawns: [
    { type: 'fast', x: 900, depth: 0.4 },
    { type: 'basic', x: 1500, depth: 0.6 },
    { type: 'basic', x: 2300, depth: 0.2 },
    { type: 'fast', x: 2600, depth: 0.8 },
    { type: 'sniper', x: 3100, depth: 0.5 },
  ],
};
