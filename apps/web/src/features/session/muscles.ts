/**
 * Which body regions an exercise loads, for the red "working muscles" highlight on the 3D
 * demo. Region order matches the `muscles` list baked into public/models/human.glb.
 */
export const REGIONS = [
  'chest',
  'frontDelts',
  'sideDelts',
  'rearDelts',
  'biceps',
  'triceps',
  'forearms',
  'lats',
  'traps',
  'lowerBack',
  'abs',
  'obliques',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_LABEL: Record<Region, { en: string; hi: string }> = {
  chest: { en: 'Chest', hi: 'छाती' },
  frontDelts: { en: 'Front shoulders', hi: 'कंधे का आगे का हिस्सा' },
  sideDelts: { en: 'Side shoulders', hi: 'कंधे का बगल का हिस्सा' },
  rearDelts: { en: 'Rear shoulders', hi: 'कंधे का पीछे का हिस्सा' },
  biceps: { en: 'Biceps', hi: 'बाइसेप्स' },
  triceps: { en: 'Triceps', hi: 'ट्राइसेप्स' },
  forearms: { en: 'Forearms', hi: 'कलाई और फोरआर्म' },
  lats: { en: 'Lats (back sides)', hi: 'लैट्स (पीठ के किनारे)' },
  traps: { en: 'Upper back', hi: 'ऊपरी पीठ' },
  lowerBack: { en: 'Lower back', hi: 'निचली पीठ' },
  abs: { en: 'Abs', hi: 'पेट (एब्स)' },
  obliques: { en: 'Obliques (waist sides)', hi: 'कमर के किनारे' },
  glutes: { en: 'Glutes', hi: 'हिप्स (ग्लूट्स)' },
  quads: { en: 'Front thighs', hi: 'जांघ का आगे का हिस्सा' },
  hamstrings: { en: 'Back thighs', hi: 'जांघ का पीछे का हिस्सा' },
  calves: { en: 'Calves', hi: 'पिंडली' },
};

/** Main movers (full red) and helpers (lighter red), per seed exercise. */
type Load = { main: Region[]; help: Region[] };
const L = (main: Region[], help: Region[] = []): Load => ({ main, help });

const press = L(['chest'], ['frontDelts', 'triceps']);
const pull = L(['lats'], ['biceps', 'rearDelts', 'traps', 'forearms']);
const squat = L(['quads', 'glutes'], ['hamstrings', 'lowerBack', 'abs', 'calves']);
const ohp = L(['frontDelts', 'sideDelts'], ['triceps', 'traps', 'abs']);
const curl = L(['biceps'], ['forearms']);
const tri = L(['triceps'], ['frontDelts', 'chest']);
const walk = L(['quads', 'calves', 'glutes'], ['hamstrings']);

export const LOAD: Record<string, Load> = {
  barbell_bench_press: press,
  incline_db_press: L(['chest', 'frontDelts'], ['triceps']),
  machine_chest_press: press,
  smith_incline_press: L(['chest', 'frontDelts'], ['triceps']),
  push_up: L(['chest'], ['frontDelts', 'triceps', 'abs']),
  db_fly: L(['chest'], ['frontDelts', 'biceps']),
  pec_deck_fly: L(['chest'], ['frontDelts']),
  cable_crossover_fly: L(['chest'], ['frontDelts', 'biceps']),
  deadlift: L(['hamstrings', 'glutes', 'lowerBack'], ['quads', 'traps', 'lats', 'forearms']),
  pull_up: pull,
  assisted_pull_up: pull,
  lat_pulldown_wide: pull,
  seated_cable_row: L(['lats', 'traps'], ['biceps', 'rearDelts', 'forearms']),
  barbell_row: L(['lats', 'traps'], ['biceps', 'rearDelts', 'lowerBack', 'hamstrings']),
  one_arm_db_row: L(['lats', 'traps'], ['biceps', 'rearDelts']),
  straight_arm_pulldown: L(['lats'], ['triceps', 'rearDelts', 'abs']),
  back_squat: squat,
  leg_press: L(['quads', 'glutes'], ['hamstrings', 'calves']),
  hack_squat: L(['quads'], ['glutes', 'hamstrings']),
  goblet_squat: L(['quads', 'glutes'], ['hamstrings', 'abs', 'frontDelts']),
  romanian_deadlift: L(['hamstrings', 'glutes'], ['lowerBack', 'forearms', 'traps']),
  db_lunge: L(['quads', 'glutes'], ['hamstrings', 'calves', 'forearms']),
  bodyweight_squat: L(['quads', 'glutes'], ['hamstrings', 'calves']),
  leg_extension: L(['quads']),
  lying_leg_curl: L(['hamstrings'], ['calves', 'glutes']),
  standing_calf_raise: L(['calves']),
  overhead_press: ohp,
  seated_db_press: ohp,
  machine_shoulder_press: ohp,
  lateral_raise: L(['sideDelts'], ['frontDelts', 'traps']),
  cable_lateral_raise: L(['sideDelts'], ['frontDelts', 'traps']),
  face_pull: L(['rearDelts', 'traps'], ['sideDelts', 'biceps']),
  reverse_pec_deck: L(['rearDelts'], ['traps']),
  barbell_curl: curl,
  ez_bar_curl: curl,
  hammer_curl: L(['biceps', 'forearms']),
  cable_curl: curl,
  triceps_pushdown: L(['triceps'], ['forearms']),
  skull_crusher: L(['triceps']),
  dips: L(['triceps', 'chest'], ['frontDelts']),
  overhead_db_extension: L(['triceps']),
  bench_dip: tri,
  plank: L(['abs', 'obliques'], ['frontDelts', 'glutes', 'quads']),
  crunch: L(['abs'], ['obliques']),
  hanging_leg_raise: L(['abs'], ['obliques', 'forearms', 'lats']),
  cable_crunch: L(['abs'], ['obliques']),
  kettlebell_swing: L(['glutes', 'hamstrings'], ['lowerBack', 'abs', 'frontDelts', 'forearms']),
  treadmill_incline_walk: L(['glutes', 'calves', 'hamstrings'], ['quads']),
  treadmill_run: walk,
  stationary_bike: L(['quads'], ['glutes', 'calves', 'hamstrings']),
  elliptical: L(['quads', 'glutes'], ['hamstrings', 'calves', 'chest', 'lats']),
  rowing: L(['lats', 'quads'], ['glutes', 'hamstrings', 'biceps', 'traps', 'lowerBack']),
};

/** Seed muscle words → regions, for custom exercises with no entry above. */
const WORDS: Record<string, Region[]> = {
  chest: ['chest'],
  shoulders: ['frontDelts', 'sideDelts'],
  'rear delts': ['rearDelts'],
  triceps: ['triceps'],
  biceps: ['biceps'],
  forearms: ['forearms'],
  back: ['lats', 'traps'],
  'lower back': ['lowerBack'],
  core: ['abs', 'obliques'],
  abs: ['abs'],
  glutes: ['glutes'],
  hamstrings: ['hamstrings'],
  quads: ['quads'],
  legs: ['quads', 'glutes'],
  calves: ['calves'],
  cardio: ['quads', 'calves'],
};

export function loadFor(id: string, primary: string[] = [], secondary: string[] = []): Load {
  const known = LOAD[id];
  if (known) return known;
  const pick = (ws: string[]) => ws.flatMap((w) => WORDS[w.toLowerCase()] ?? []);
  const main = [...new Set(pick(primary))];
  return { main, help: [...new Set(pick(secondary))].filter((r) => !main.includes(r)) };
}

/** Per-region intensity (1 = main mover, 0.5 = helper), in REGIONS order. */
export function intensities(load: Load): number[] {
  return REGIONS.map((r) => (load.main.includes(r) ? 1 : load.help.includes(r) ? 0.5 : 0));
}
