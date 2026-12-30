import { LEVEL_1 } from './level1.js';
import { LEVEL_2 } from './level2.js';
import { LEVEL_3 } from './level3.js';
import { LEVEL_4 } from './level4.js';
import { LEVEL_FINAL } from './finalShadow.js';

// Campaign order. Progress unlocks levels in this order.
export const LEVEL_ORDER = ['level1', 'level2', 'level3', 'level4', 'final'];

export const LEVELS = {
  level1: LEVEL_1,
  level2: LEVEL_2,
  level3: LEVEL_3,
  level4: LEVEL_4,
  final: LEVEL_FINAL,
};
