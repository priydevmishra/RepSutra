/**
 * Movement patterns: one keyframed animation per family of exercises, reused across every
 * exercise that moves the same way. Positions are hand grips / ankles in metres (see rig.ts),
 * given for the left (+x) side and mirrored unless both sides are spelled out.
 */
import type { Kit, Prop } from './props.ts';
import { keys, pose, rep, STAND, type Pose, type PoseIn, type V3 } from './rig.ts';

export type Pattern = {
  /** Seconds per loop. */
  dur: number;
  /** Turn the scene so the camera sees the clearest side. */
  yaw?: number;
  pose: (p: number) => Pose;
  props?: (k: Kit) => Prop[];
  /** Realistic body only: finger curl, 0 = open hand, 1 = tight fist (default 0.8). */
  fist?: number;
  /** Realistic body only: extra forearm roll in degrees (+90 turns forward-facing palms to face the body). */
  palm?: number;
};

const TAU = Math.PI * 2;
const SEAT_LEGS = { p: [0.13, 0.08, 0.46] as V3, pole: [0.15, 0.4, 1] as V3, yaw: 6 };

/* ---------- shared bases ---------- */

// Lying face up on a flat bench (pad top 0.45), head toward -z, feet on the floor.
const supine = pose({
  root: [0, 0.56, 0.35],
  rot: [-90, 0, 0],
  legs: { p: [0.26, 0.08, 0.8], pole: [0.3, 1, 0.3] },
});
const benchProps = (k: Kit) => [k.bench(-0.62, 0.52)];

// Seated upright on a machine seat (top 0.47) with a back pad.
const seated = (lean = 12) => pose({ root: [0, 0.57, 0], rot: [-lean, 0, 0], legs: SEAT_LEGS });
const seatProps = (k: Kit, lean = 12) => {
  const r = (lean * Math.PI) / 180;
  // Back pad just behind the spine.
  const c: [number, number, number] = [
    0,
    0.57 + 0.34 * Math.cos(r) - 0.13 * Math.sin(r),
    -0.34 * Math.sin(r) - 0.13 * Math.cos(r),
  ];
  return k.seat(0.47, c, lean);
};

const p = (o: PoseIn, base: Pose = STAND) => pose(o, base);

/* ---------- patterns ---------- */

export const PATTERNS: Record<string, Pattern> = {
  idle: {
    dur: 4,
    fist: 0.25,
    palm: 90,
    pose: keys([
      [0, STAND],
      [0.5, p({ chest: [-2, 0, 0], root: [0, 0.985, 0] })],
      [1, STAND],
    ]),
  },

  /* chest */
  bench: {
    dur: 3.6,
    yaw: -30,
    pose: rep(
      p({ arms: { p: [0.3, 1.1, -0.1], pole: [0.8, -0.4, 0.4] } }, supine),
      p({ arms: { p: [0.3, 0.76, -0.02], pole: [0.8, -0.5, 0.5] } }, supine),
    ),
    props: (k) => [...benchProps(k), k.barbell()],
  },
  fly: {
    dur: 3.8,
    yaw: -30,
    pose: rep(
      p({ arms: { p: [0.1, 1.08, -0.1], pole: [1, -0.3, 0] } }, supine),
      p({ arms: { p: [0.62, 0.68, -0.1], pole: [0.3, -1, 0] } }, supine),
      p({ arms: { p: [0.45, 0.98, -0.1], pole: [0.6, -0.8, 0] } }, supine),
    ),
    props: (k) => [...benchProps(k), k.dumbbells('x')],
  },
  incline_db: {
    dur: 3.6,
    yaw: -25,
    pose: rep(
      p({
        root: [0, 0.58, 0],
        rot: [-55, 0, 0],
        legs: { p: [0.22, 0.08, 0.58], pole: [0.2, 1, 0.6] },
        arms: { p: [0.28, 0.95, -0.3], pole: [1, -0.8, 0.1] },
      }),
      p({
        root: [0, 0.58, 0],
        rot: [-55, 0, 0],
        legs: { p: [0.22, 0.08, 0.58], pole: [0.2, 1, 0.6] },
        arms: { p: [0.15, 1.42, -0.34], pole: [1, -0.3, 0] },
      }),
    ),
    props: (k) => [
      k.pad([0.32, 0.08, 0.4], [0, 0.43, 0.02]),
      k.pad([0.32, 0.8, 0.08], [0, 0.68, -0.37], -55),
      k.post([0, 0.04, 0], [0, 0.39, 0]),
      k.post([0, 0.3, 0], [0, 0.5, -0.45]),
      k.dumbbells('z'),
    ],
  },
  incline_smith: {
    dur: 3.6,
    yaw: -25,
    pose: rep(
      p({
        root: [0, 0.58, 0],
        rot: [-55, 0, 0],
        legs: { p: [0.22, 0.08, 0.58], pole: [0.2, 1, 0.6] },
        arms: { p: [0.3, 0.97, -0.25], pole: [1, -0.8, 0.1] },
      }),
      p({
        root: [0, 0.58, 0],
        rot: [-55, 0, 0],
        legs: { p: [0.22, 0.08, 0.58], pole: [0.2, 1, 0.6] },
        arms: { p: [0.3, 1.42, -0.3], pole: [1, -0.3, 0] },
      }),
    ),
    props: (k) => [
      k.pad([0.32, 0.08, 0.4], [0, 0.43, 0.02]),
      k.pad([0.32, 0.8, 0.08], [0, 0.68, -0.37], -55),
      k.post([0, 0.04, 0], [0, 0.39, 0]),
      k.barbell(1.8, 0.2, 1),
      k.smithRails(0.62, -0.28),
    ],
  },
  pushup: {
    dur: 3,
    fist: 0.1,
    yaw: -60,
    pose: rep(
      p({
        root: [0, 0.467, 0.153],
        rot: [71.4, 0, 0],
        arms: { p: [0.28, 0.04, 0.62], pole: [0.5, 0.3, -1] },
        legs: { p: [0.1, 0.18, -0.7], pole: [0, -1, 0], pitch: 50, yaw: 0 },
      }),
      p({
        root: [0, 0.258, 0.196],
        rot: [85, 0, 0],
        arms: { p: [0.28, 0.04, 0.62], pole: [0.5, 0.4, -1] },
        legs: { p: [0.1, 0.18, -0.7], pole: [0, -1, 0], pitch: 50, yaw: 0 },
      }),
    ),
    props: (k) => [k.floorMat(-0.9, 0.85, 0.7)],
  },
  chestpress: {
    dur: 3.4,
    yaw: -40,
    pose: rep(
      p({ arms: { p: [0.27, 1.02, 0.08], pole: [1, -0.3, -0.7] } }, seated()),
      p({ arms: { p: [0.2, 1.03, 0.55], pole: [1, -0.5, -0.3] } }, seated()),
    ),
    props: (k) => [
      seatProps(k),
      k.levers([
        [0.45, 1.05, -0.2],
        [-0.45, 1.05, -0.2],
      ]),
    ],
  },
  pecdeck: {
    dur: 3.6,
    yaw: -20,
    pose: rep(
      p({ arms: { p: [0.68, 1.05, -0.05], pole: [0.2, -1, -0.6] } }, seated()),
      p({ arms: { p: [0.09, 1.05, 0.48], pole: [0.4, -1, -0.2] } }, seated()),
      p({ arms: { p: [0.5, 1.05, 0.36], pole: [0.2, -1, -0.4] } }, seated()),
    ),
    props: (k) => [
      seatProps(k),
      k.levers([
        [0.24, 1.25, -0.12],
        [-0.24, 1.25, -0.12],
      ]),
    ],
  },
  revpecdeck: {
    dur: 3.6,
    yaw: -20,
    pose: rep(
      p({ rot: [4, 0, 0], arms: { p: [0.1, 1.0, 0.52], pole: [0, -1, -0.3] } }, seated(0)),
      p({ rot: [4, 0, 0], arms: { p: [0.68, 1.0, -0.02], pole: [0, -1, 0] } }, seated(0)),
      p({ rot: [4, 0, 0], arms: { p: [0.5, 1.0, 0.36], pole: [0, -1, -0.2] } }, seated(0)),
    ),
    props: (k) => [
      k.pad([0.36, 0.08, 0.4], [0, 0.43, 0.06]),
      k.post([0, 0.04, 0.06], [0, 0.39, 0.06]),
      k.pad([0.3, 0.5, 0.08], [0, 0.88, 0.2]),
      k.post([0, 0.4, 0.3], [0, 0.7, 0.28]),
      k.levers([
        [0.24, 1.25, 0.55],
        [-0.24, 1.25, 0.55],
      ]),
    ],
  },
  cablefly: {
    dur: 3.6,
    yaw: -15,
    pose: rep(
      p({
        root: [0, 0.97, 0],
        rot: [12, 0, 0],
        lf: { p: [0.13, 0.08, 0.18] },
        rf: { p: [-0.13, 0.12, -0.25], pitch: 25 },
        arms: { p: [0.72, 1.55, 0.0], pole: [0.3, -0.5, -1] },
      }),
      p({
        root: [0, 0.97, 0],
        rot: [12, 0, 0],
        lf: { p: [0.13, 0.08, 0.18] },
        rf: { p: [-0.13, 0.12, -0.25], pitch: 25 },
        arms: { p: [0.08, 1.05, 0.48], pole: [0.3, -0.5, -1] },
      }),
      p({
        root: [0, 0.97, 0],
        rot: [12, 0, 0],
        lf: { p: [0.13, 0.08, 0.18] },
        rf: { p: [-0.13, 0.12, -0.25], pitch: 25 },
        arms: { p: [0.45, 1.25, 0.4], pole: [0.3, -0.5, -1] },
      }),
    ),
    props: (k) => [
      k.stirrup(0, [1.05, 2.05, -0.15]),
      k.stirrup(1, [-1.05, 2.05, -0.15]),
      k.column(1.15, -0.15),
      k.column(-1.15, -0.15),
    ],
  },

  /* back */
  deadlift: {
    dur: 3.8,
    yaw: 0,
    pose: rep(
      p({
        root: [0, 0.58, -0.3],
        rot: [58, 0, 0],
        arms: { p: [0.24, 0.225, 0.08], pole: [0.2, 0, -1] },
        legs: { p: [0.13, 0.08, 0], pole: [0.3, 0, 1], yaw: 8 },
        head: [-25, 0, 0],
      }),
      p({
        arms: { p: [0.24, 0.87, 0.06], pole: [0.2, 0, -1] },
        legs: { p: [0.13, 0.08, 0], pole: [0.3, 0, 1], yaw: 8 },
      }),
    ),
    props: (k) => [k.barbell()],
  },
  rdl: {
    dur: 3.8,
    yaw: 0,
    pose: rep(
      p({
        arms: { p: [0.24, 0.87, 0.06], pole: [0.2, 0, -1] },
        legs: { p: [0.12, 0.08, 0], pole: [0.2, 0, 1] },
      }),
      p({
        root: [0, 0.9, -0.22],
        rot: [76, 0, 0],
        head: [-30, 0, 0],
        arms: { p: [0.24, 0.42, 0.2], pole: [0.2, 0, -1] },
        legs: { p: [0.12, 0.08, 0], pole: [0.2, 0, 1] },
      }),
    ),
    props: (k) => [k.barbell()],
  },
  bbrow: {
    dur: 3.2,
    yaw: 0,
    pose: rep(
      p({
        root: [0, 0.9, -0.16],
        rot: [60, 0, 0],
        head: [-30, 0, 0],
        arms: { p: [0.24, 0.56, 0.3], pole: [0.3, 0.3, -1] },
        legs: { p: [0.13, 0.08, 0], pole: [0.2, 0, 1] },
      }),
      p({
        root: [0, 0.9, -0.16],
        rot: [60, 0, 0],
        head: [-30, 0, 0],
        arms: { p: [0.24, 0.84, 0.1], pole: [0.3, 0.8, -0.6] },
        legs: { p: [0.13, 0.08, 0], pole: [0.2, 0, 1] },
      }),
    ),
    props: (k) => [k.barbell()],
  },
  dbrow: {
    dur: 3.2,
    yaw: 120,
    pose: rep(
      p({
        root: [0, 0.88, -0.1],
        rot: [70, 0, 0],
        head: [-30, 0, 0],
        lh: { p: [0.3, 0.47, 0.42], pole: [0.3, 0, -1] },
        rh: { p: [-0.22, 0.42, 0.36], pole: [-0.2, 0.3, -1] },
        lf: { p: [0.22, 0.08, 0.02], pole: [0.3, 0, 1] },
        rf: { p: [-0.22, 0.08, -0.2], pole: [-0.2, 0, 1] },
      }),
      p({
        root: [0, 0.88, -0.1],
        rot: [70, 0, 0],
        head: [-30, 0, 0],
        lh: { p: [0.3, 0.47, 0.42], pole: [0.3, 0, -1] },
        rh: { p: [-0.22, 0.84, 0.12], pole: [-0.1, 0.8, -0.6] },
        lf: { p: [0.22, 0.08, 0.02], pole: [0.3, 0, 1] },
        rf: { p: [-0.22, 0.08, -0.2], pole: [-0.2, 0, 1] },
      }),
    ),
    props: (k) => [
      k.dumbbells('z', [1]),
      (() => {
        const b = k.bench(-0.1, 1.0, 0.45, 0.3);
        b.obj.position.x = 0.32;
        return b;
      })(),
    ],
  },
  pullup: {
    dur: 3.6,
    yaw: -25,
    pose: rep(
      p({
        root: [0, 1.21, -0.02],
        arms: { p: [0.33, 2.25, 0], pole: [1, -0.4, 0.3] },
        legs: { p: [0.07, 0.4, -0.18], pole: [0, 0, 1], pitch: 40, yaw: 0 },
      }),
      p({
        root: [0, 1.6, -0.06],
        rot: [-10, 0, 0],
        arms: { p: [0.33, 2.25, 0], pole: [1, -0.6, 0.4] },
        legs: { p: [0.07, 0.8, -0.24], pole: [0, 0, 1], pitch: 40, yaw: 0 },
      }),
    ),
    props: (k) => [k.pullupBar(2.25), k.pullupFrame(2.25)],
  },
  assisted: {
    dur: 3.6,
    yaw: -35,
    pose: rep(
      p({
        root: [0, 1.21, -0.02],
        arms: { p: [0.33, 2.25, 0], pole: [1, -0.4, 0.3] },
        legs: { p: [0.1, 0.78, -0.42], pole: [0, -0.2, 1], pitch: 100, yaw: 0 },
      }),
      p({
        root: [0, 1.6, -0.06],
        rot: [-8, 0, 0],
        arms: { p: [0.33, 2.25, 0], pole: [1, -0.6, 0.4] },
        legs: { p: [0.1, 1.17, -0.44], pole: [0, -0.2, 1], pitch: 100, yaw: 0 },
      }),
    ),
    props: (k) => [k.pullupBar(2.25), k.pullupFrame(2.25), k.kneePad()],
  },
  hlr: {
    dur: 3.4,
    yaw: -60,
    pose: rep(
      p({
        root: [0, 1.21, -0.02],
        arms: { p: [0.33, 2.25, 0], pole: [1, -0.2, 0.2] },
        legs: { p: [0.1, 0.38, 0.02], pole: [0, 0, 1], pitch: 30, yaw: 0 },
      }),
      p({
        root: [0, 1.23, -0.1],
        rot: [-14, 0, 0],
        arms: { p: [0.33, 2.25, 0], pole: [1, -0.2, 0.2] },
        legs: { p: [0.1, 1.08, 0.78], pole: [0, 0.3, 1], pitch: -30, yaw: 0 },
      }),
    ),
    props: (k) => [k.pullupBar(2.25), k.pullupFrame(2.25)],
  },
  pulldown: {
    dur: 3.4,
    yaw: -30,
    pose: rep(
      p({
        root: [0, 0.59, 0],
        rot: [-10, 0, 0],
        legs: SEAT_LEGS,
        arms: { p: [0.42, 1.6, -0.02], pole: [1, -0.3, -0.2] },
      }),
      p({
        root: [0, 0.59, 0],
        rot: [-14, 0, 0],
        legs: SEAT_LEGS,
        arms: { p: [0.4, 1.08, 0.12], pole: [1, -0.5, -0.3] },
      }),
    ),
    props: (k) => [
      k.pad([0.36, 0.08, 0.4], [0, 0.45, 0.06]),
      k.post([0, 0.04, 0.06], [0, 0.41, 0.06]),
      k.pad([0.44, 0.09, 0.14], [0, 0.66, 0.34]),
      k.post([0, 0.6, 0.36], [0, 0.3, 0.5]),
      k.handle(1.15, [0, 2.2, 0.02]),
      k.column(0, -0.4, 2.3),
    ],
  },
  seatedrow: {
    dur: 3.4,
    yaw: -52,
    pose: rep(
      p({
        root: [0, 0.55, 0],
        rot: [15, 0, 0],
        legs: { p: [0.13, 0.34, 0.62], pole: [0.2, 1, 0], pitch: -50, yaw: 0 },
        arms: { p: [0.08, 0.8, 0.66], pole: [0.5, -1, 0] },
      }),
      p({
        root: [0, 0.55, 0],
        rot: [-4, 0, 0],
        legs: { p: [0.13, 0.34, 0.62], pole: [0.2, 1, 0], pitch: -50, yaw: 0 },
        arms: { p: [0.1, 0.8, 0.18], pole: [0.3, -0.3, -1] },
      }),
    ),
    props: (k) => [
      k.pad([0.32, 0.08, 0.7], [0, 0.41, 0.0]),
      k.post([0, 0.04, -0.2], [0, 0.37, -0.2]),
      k.post([0, 0.04, 0.2], [0, 0.37, 0.2]),
      k.pad([0.44, 0.34, 0.05], [0, 0.32, 0.72], -30),
      k.handle(0.22, [0, 0.72, 1.25]),
      k.column(0, 1.38, 2.0),
    ],
  },
  straightarm: {
    dur: 3.4,
    yaw: -52,
    pose: rep(
      p({
        root: [0, 0.96, -0.08],
        rot: [25, 0, 0],
        legs: { p: [0.13, 0.08, 0.02], pole: [0.2, 0, 1] },
        arms: { p: [0.22, 1.75, 0.58], pole: [0, 0.2, -1] },
      }),
      p({
        root: [0, 0.96, -0.08],
        rot: [25, 0, 0],
        legs: { p: [0.13, 0.08, 0.02], pole: [0.2, 0, 1] },
        arms: { p: [0.22, 0.88, 0.32], pole: [0, 0.2, -1] },
      }),
      p({
        root: [0, 0.96, -0.08],
        rot: [25, 0, 0],
        legs: { p: [0.13, 0.08, 0.02], pole: [0.2, 0, 1] },
        arms: { p: [0.22, 1.3, 0.7], pole: [0, 0.2, -1] },
      }),
    ),
    props: (k) => [k.handle(0.62, [0, 2.15, 0.95]), k.column(0, 1.1, 2.3)],
  },

  /* legs */
  squat: {
    dur: 3.8,
    yaw: 0,
    pose: rep(
      p({
        arms: { p: [0.42, 0.24, -0.1], pole: [0.3, -1, -0.5], c: 1 },
        legs: { p: [0.17, 0.08, 0], pole: [0.35, 0, 1], yaw: 18 },
      }),
      p({
        root: [0, 0.56, -0.24],
        rot: [38, 0, 0],
        head: [-20, 0, 0],
        arms: { p: [0.42, 0.24, -0.1], pole: [0.3, -1, -0.5], c: 1 },
        legs: { p: [0.17, 0.08, 0], pole: [0.35, 0, 1], yaw: 18 },
      }),
    ),
    props: (k) => [k.barbell(), k.rack(-0.5)],
  },
  goblet: {
    dur: 3.6,
    yaw: -50,
    pose: rep(
      p({
        arms: { p: [0.06, 0.06, 0.24], pole: [0.3, -1, 0.1], c: 1 },
        legs: { p: [0.18, 0.08, 0], pole: [0.35, 0, 1], yaw: 20 },
      }),
      p({
        root: [0, 0.54, -0.2],
        rot: [28, 0, 0],
        head: [-15, 0, 0],
        arms: { p: [0.06, 0.06, 0.24], pole: [0.3, -1, 0.1], c: 1 },
        legs: { p: [0.18, 0.08, 0], pole: [0.35, 0, 1], yaw: 20 },
      }),
    ),
    props: (k) => [k.dbHeld(-0.04)],
  },
  bwsquat: {
    dur: 3.2,
    fist: 0.2,
    yaw: -50,
    pose: rep(
      p({
        arms: { p: [0.17, 0.2, 0.52], pole: [0.3, -1, 0], c: 1 },
        legs: { p: [0.17, 0.08, 0], pole: [0.35, 0, 1], yaw: 18 },
      }),
      p({
        root: [0, 0.55, -0.22],
        rot: [34, 0, 0],
        head: [-18, 0, 0],
        chest: [-6, 0, 0],
        arms: { p: [0.17, 0.26, 0.52], pole: [0.3, -1, 0], c: 1 },
        legs: { p: [0.17, 0.08, 0], pole: [0.35, 0, 1], yaw: 18 },
      }),
    ),
  },
  hacksquat: {
    dur: 3.8,
    yaw: -60,
    pose: rep(
      p({
        root: [0, 0.95, -0.1],
        rot: [-6, 0, 0],
        arms: { p: [0.3, 0.32, 0.08], pole: [0.3, -1, -0.3], c: 1 },
        legs: { p: [0.17, 0.08, 0.25], pole: [0.35, 0, 1], yaw: 15 },
      }),
      p({
        root: [0, 0.58, -0.14],
        rot: [10, 0, 0],
        arms: { p: [0.3, 0.32, 0.08], pole: [0.3, -1, -0.3], c: 1 },
        legs: { p: [0.17, 0.08, 0.25], pole: [0.35, 0, 1], yaw: 15 },
      }),
    ),
    props: (k) => [
      k.chestPad([0.38, 0.7, 0.07], [0, -0.05, -0.18]),
      k.chestPad([0.12, 0.07, 0.2], [0.13, 0.27, -0.03]),
      k.chestPad([0.12, 0.07, 0.2], [-0.13, 0.27, -0.03]),
      k.smithRails(0.45, -0.42),
    ],
  },
  legpress: {
    dur: 3.8,
    yaw: -80,
    pose: rep(
      p({
        root: [0, 0.47, 0],
        rot: [-50, 0, 0],
        arms: { p: [0.3, 0.42, 0.05], pole: [1, 0, -0.3] },
        legs: { p: [0.15, 0.91, 0.69], pole: [0.25, 0.8, -0.6], pitch: -127, yaw: 10 },
      }),
      p({
        root: [0, 0.47, 0],
        rot: [-50, 0, 0],
        arms: { p: [0.3, 0.42, 0.05], pole: [1, 0, -0.3] },
        legs: { p: [0.15, 0.73, 0.45], pole: [0.25, 0.8, -0.6], pitch: -127, yaw: 10 },
      }),
    ),
    props: (k) => [
      k.pad([0.38, 0.08, 0.4], [0, 0.34, 0.03]),
      k.pad([0.38, 0.75, 0.08], [0, 0.6, -0.36], -50),
      k.post([0, 0.04, 0.0], [0, 0.3, 0.0]),
      k.post([0, 0.04, -0.6], [0, 0.4, -0.5]),
      k.sled([0, 0.6, 0.8]),
      k.big(k.post([0.42, 0.25, 0.2], [0.42, 1.45, 1.8], 0.03)),
      k.big(k.post([-0.42, 0.25, 0.2], [-0.42, 1.45, 1.8], 0.03)),
    ],
  },
  lunge: {
    dur: 3.8,
    yaw: -75,
    pose: rep(
      p({
        root: [0, 0.93, -0.03],
        arms: { p: [0.24, -0.38, 0.04], pole: [0.1, 0, -1], c: 1 },
        lf: { p: [0.12, 0.08, 0.36], pole: [0.1, 0.2, 1] },
        rf: { p: [-0.12, 0.19, -0.44], pole: [0, -1, 0.6], pitch: 50 },
      }),
      p({
        root: [0, 0.53, -0.04],
        arms: { p: [0.24, -0.38, 0.04], pole: [0.1, 0, -1], c: 1 },
        lf: { p: [0.12, 0.08, 0.36], pole: [0.1, 0.2, 1] },
        rf: { p: [-0.12, 0.19, -0.44], pole: [0, -1, 0.6], pitch: 50 },
      }),
    ),
    props: (k) => [k.dumbbells('z')],
  },
  legext: {
    dur: 3.4,
    yaw: -75,
    pose: rep(
      p({
        root: [0, 0.62, -0.05],
        rot: [-8, 0, 0],
        arms: { p: [0.28, 0.55, 0.05], pole: [1, 0, -0.3] },
        legs: { p: [0.11, 0.175, 0.52], pole: [0.1, 0.6, 1], pitch: -20, yaw: 0 },
      }),
      p({
        root: [0, 0.62, -0.05],
        rot: [-8, 0, 0],
        arms: { p: [0.28, 0.55, 0.05], pole: [1, 0, -0.3] },
        legs: { p: [0.11, 0.63, 0.78], pole: [0.1, 0.6, 1], pitch: -75, yaw: 0 },
      }),
    ),
    props: (k) => [
      k.pad([0.36, 0.08, 0.44], [0, 0.53, 0.14]),
      k.pad([0.36, 0.62, 0.08], [0, 0.9, -0.17], -8),
      k.post([0, 0.04, 0.12], [0, 0.49, 0.12]),
      k.post([0, 0.5, 0.0], [0, 0.65, -0.18]),
      k.anklePad(1, [0.1, 0.6, 1]),
    ],
  },
  legcurl: {
    dur: 3.4,
    yaw: -75,
    pose: rep(
      p({
        root: [0, 0.58, 0],
        rot: [90, 0, 0],
        arms: { p: [0.24, 0.42, 0.56], pole: [1, 0.3, 0] },
        legs: { p: [0.11, 0.57, -0.89], pole: [0, -1, 0], pitch: 95, yaw: 0 },
      }),
      p({
        root: [0, 0.58, 0],
        rot: [90, 0, 0],
        arms: { p: [0.24, 0.42, 0.56], pole: [1, 0.3, 0] },
        legs: { p: [0.11, 0.945, -0.35], pole: [0, -1, 0], pitch: 165, yaw: 0 },
      }),
    ),
    props: (k) => [k.bench(-0.5, 0.72, 0.48), k.anklePad(-1, [0, -1, 0])],
  },
  calf: {
    dur: 2.8,
    yaw: -30,
    pose: rep(
      p({
        root: [0, 1.03, 0],
        arms: { p: [0.3, 0.33, 0.12], pole: [1, -1, 0], c: 1 },
        legs: { p: [0.11, 0.13, 0], pole: [0.1, 0, 1], pitch: -15, yaw: 4 },
      }),
      p({
        root: [0, 1.13, -0.02],
        arms: { p: [0.3, 0.33, 0.12], pole: [1, -1, 0], c: 1 },
        legs: { p: [0.11, 0.23, -0.02], pole: [0.1, 0, 1], pitch: 38, yaw: 4 },
      }),
    ),
    props: (k) => [
      k.pad([0.5, 0.06, 0.16], [0, 0.03, 0.14]),
      k.chestPad([0.12, 0.07, 0.2], [0.13, 0.27, -0.03]),
      k.chestPad([0.12, 0.07, 0.2], [-0.13, 0.27, -0.03]),
    ],
  },

  /* shoulders */
  ohp: {
    dur: 3.4,
    yaw: 0,
    pose: rep(
      p({
        arms: { p: [0.25, 1.5, 0.16], pole: [0.35, -1, 0.6] },
        legs: { p: [0.14, 0.08, 0], pole: [0.2, 0, 1], yaw: 10 },
      }),
      p({
        arms: { p: [0.25, 2.0, 0.0], pole: [1, 0, 0] },
        legs: { p: [0.14, 0.08, 0], pole: [0.2, 0, 1], yaw: 10 },
      }),
    ),
    props: (k) => [k.barbell(2.0, 0.2, 1)],
  },
  dbpress: {
    dur: 3.4,
    yaw: -25,
    pose: rep(
      p({ arms: { p: [0.36, 1.1, -0.02], pole: [1, -0.6, 0.1] } }, seated(6)),
      p({ arms: { p: [0.2, 1.6, -0.05], pole: [1, -0.2, 0] } }, seated(6)),
    ),
    props: (k) => [seatProps(k, 6), k.dumbbells('z')],
  },
  machinepress: {
    dur: 3.4,
    yaw: -25,
    pose: rep(
      p({ arms: { p: [0.34, 1.12, 0.02], pole: [1, -0.6, 0.1] } }, seated(6)),
      p({ arms: { p: [0.24, 1.58, 0.0], pole: [1, -0.2, 0] } }, seated(6)),
    ),
    props: (k) => [
      seatProps(k, 6),
      k.levers([
        [0.4, 1.0, -0.35],
        [-0.4, 1.0, -0.35],
      ]),
    ],
  },
  lateral: {
    dur: 3.2,
    yaw: -10,
    pose: rep(
      p({ arms: { p: [0.2, 0.88, 0.1], pole: [0.3, 0.2, -1] } }),
      p({ arms: { p: [0.74, 1.42, 0.08], pole: [0, 0.3, -1] } }),
      p({ arms: { p: [0.58, 1.06, 0.1], pole: [0.3, 0.3, -1] } }),
    ),
    props: (k) => [k.dumbbells('z')],
  },
  cablelateral: {
    dur: 3.2,
    yaw: -10,
    pose: rep(
      p({
        lh: { p: [0.47, 1.15, 0], pole: [0.2, -1, -0.3] },
        rh: { p: [0.02, 0.92, 0.14], pole: [-0.3, 0.2, -1] },
      }),
      p({
        lh: { p: [0.47, 1.15, 0], pole: [0.2, -1, -0.3] },
        rh: { p: [-0.72, 1.4, 0.08], pole: [0, 0.3, -1] },
      }),
      p({
        lh: { p: [0.47, 1.15, 0], pole: [0.2, -1, -0.3] },
        rh: { p: [-0.5, 1.02, 0.14], pole: [-0.3, 0.3, -1] },
      }),
    ),
    props: (k) => [k.stirrup(1, [0.5, 0.12, -0.2]), k.column(0.6, -0.3)],
  },
  facepull: {
    dur: 3.2,
    yaw: -52,
    pose: rep(
      p({
        rot: [-5, 0, 0],
        legs: { p: [0.14, 0.08, 0], pole: [0.2, 0, 1] },
        arms: { p: [0.07, 1.55, 0.58], pole: [0.5, -0.6, -0.2] },
      }),
      p({
        rot: [-5, 0, 0],
        legs: { p: [0.14, 0.08, 0], pole: [0.2, 0, 1] },
        arms: { p: [0.24, 1.66, 0.14], pole: [1, 0.4, -0.4] },
      }),
    ),
    props: (k) => [k.rope([0, 1.65, 1.3]), k.column(0, 1.42, 2.3)],
  },

  /* arms */
  curl: curlPattern(0.22, 'bar'),
  ezcurl: curlPattern(0.17, 'ez'),
  hammer: curlPattern(0.22, 'hammer'),
  cablecurl: curlPattern(0.2, 'cable'),
  pushdown: {
    dur: 3,
    yaw: -52,
    pose: rep(
      p({
        root: [0, 0.97, -0.02],
        rot: [8, 0, 0],
        legs: { p: [0.13, 0.08, 0], pole: [0.2, 0, 1] },
        arms: { p: [0.19, 1.21, 0.33], pole: [0.1, -1, -0.3] },
      }),
      p({
        root: [0, 0.97, -0.02],
        rot: [8, 0, 0],
        legs: { p: [0.13, 0.08, 0], pole: [0.2, 0, 1] },
        arms: { p: [0.19, 0.87, 0.09], pole: [0.1, -1, -0.3] },
      }),
    ),
    props: (k) => [k.handle(0.42, [0, 2.15, 0.4]), k.column(0, 0.55, 2.3)],
  },
  skull: {
    dur: 3.4,
    yaw: -60,
    pose: rep(
      p({ arms: { p: [0.16, 1.12, -0.14], pole: [0, 0.3, -1] } }, supine),
      p({ arms: { p: [0.16, 0.8, -0.5], pole: [0, 1, 0.2] } }, supine),
    ),
    props: (k) => [...benchProps(k), ezBar(k)],
  },
  dips: {
    dur: 3.4,
    yaw: -60,
    pose: rep(
      p({
        root: [0, 1.355, -0.02],
        arms: { p: [0.27, 1.25, 0.04], pole: [0.15, 0, -1] },
        legs: { p: [0.07, 0.6, -0.25], pole: [0, 0, 1], pitch: 30, yaw: 0 },
      }),
      p({
        root: [0, 1.036, -0.1],
        rot: [15, 0, 0],
        arms: { p: [0.27, 1.25, 0.04], pole: [0.15, 0, -1] },
        legs: { p: [0.07, 0.29, -0.32], pole: [0, 0, 1], pitch: 30, yaw: 0 },
      }),
    ),
    props: (k) => [k.dipBars(1.25)],
  },
  ohext: {
    dur: 3.4,
    yaw: -60,
    pose: rep(
      p({
        arms: { p: [0.035, 2.0, 0.02], pole: [0.4, 1, 0.5] },
        legs: { p: [0.13, 0.08, 0], pole: [0.2, 0, 1] },
      }),
      p({
        arms: { p: [0.035, 1.58, -0.22], pole: [0.3, 1, 0.4] },
        legs: { p: [0.13, 0.08, 0], pole: [0.2, 0, 1] },
      }),
    ),
    props: (k) => [k.dbHeld(-0.06)],
  },
  benchdip: {
    dur: 3.2,
    fist: 0.1,
    yaw: -70,
    pose: rep(
      p({
        root: [0, 0.58, -0.17],
        arms: { p: [0.2, 0.47, -0.32], pole: [0.1, 0, -1] },
        legs: { p: [0.12, 0.08, 0.62], pole: [0.1, 1, 0.2], pitch: -20, yaw: 0 },
      }),
      p({
        root: [0, 0.3, -0.15],
        rot: [6, 0, 0],
        arms: { p: [0.2, 0.47, -0.32], pole: [0.1, 0, -1] },
        legs: { p: [0.12, 0.08, 0.62], pole: [0.1, 1, 0.2], pitch: -20, yaw: 0 },
      }),
    ),
    props: (k) => [k.benchX(-0.45)],
  },

  /* core */
  plank: {
    dur: 4,
    fist: 0.1,
    yaw: -70,
    pose: keys([
      [0, plankPose(0)],
      [0.5, plankPose(1)],
      [1, plankPose(0)],
    ]),
    props: (k) => [k.floorMat(-0.95, 1.0, 0.7)],
  },
  crunch: {
    dur: 3,
    fist: 0.3,
    yaw: -70,
    pose: rep(crunchPose(0), crunchPose(1)),
    props: (k) => [k.floorMat(-0.7, 0.85, 0.7)],
  },
  cablecrunch: {
    dur: 3.2,
    yaw: -52,
    pose: rep(
      p({
        root: [0, 0.56, 0.08],
        rot: [10, 0, 0],
        arms: { p: [0.07, 0.36, 0.13], pole: [0.4, -1, 0.3], c: 1 },
        legs: { p: [0.12, 0.09, -0.34], pole: [0, -1, 1], pitch: 175, yaw: 0 },
      }),
      p({
        root: [0, 0.52, 0.02],
        rot: [30, 0, 0],
        spine: [25, 0, 0],
        chest: [22, 0, 0],
        arms: { p: [0.07, 0.36, 0.13], pole: [0.4, -1, 0.3], c: 1 },
        legs: { p: [0.12, 0.09, -0.34], pole: [0, -1, 1], pitch: 175, yaw: 0 },
      }),
    ),
    props: (k) => [k.rope([0, 2.15, 0.35]), k.column(0, 0.5, 2.3), k.floorMat(-0.6, 0.6, 0.6)],
  },
  kbswing: {
    dur: 2.2,
    yaw: -70,
    pose: (() => {
      const bottom = p({
        root: [0, 0.86, -0.2],
        rot: [55, 0, 0],
        head: [-25, 0, 0],
        arms: { p: [0.03, 0.62, -0.08], pole: [0, 0.3, -1] },
        legs: { p: [0.17, 0.08, 0], pole: [0.3, 0, 1], yaw: 15 },
      });
      const mid = p({
        root: [0, 0.94, -0.08],
        rot: [20, 0, 0],
        arms: { p: [0.03, 0.88, 0.3], pole: [0, 0.3, -1] },
        legs: { p: [0.17, 0.08, 0], pole: [0.3, 0, 1], yaw: 15 },
      });
      const top = p({
        root: [0, 0.98, 0],
        rot: [-3, 0, 0],
        arms: { p: [0.03, 1.44, 0.58], pole: [0, 0.3, -1] },
        legs: { p: [0.17, 0.08, 0], pole: [0.3, 0, 1], yaw: 15 },
      });
      return keys([
        [0, bottom],
        [0.16, mid],
        [0.32, top],
        [0.42, top],
        [0.62, mid],
        [0.8, bottom],
        [1, bottom],
      ]);
    })(),
    props: (k) => [k.kettlebell()],
  },

  /* cardio */
  inclinewalk: {
    dur: 1.25,
    fist: 0.35,
    palm: 90,
    yaw: 115,
    pose: (t) => gait(t, { stride: 0.3, lift: 0.07, incline: 8, lean: 7, run: false }),
    props: (k) => [k.treadmill(8)],
  },
  walk: {
    dur: 1.15,
    fist: 0.35,
    palm: 90,
    yaw: 115,
    pose: (t) => gait(t, { stride: 0.32, lift: 0.07, incline: 0, lean: 2, run: false }),
    props: (k) => [k.treadmill(0)],
  },
  run: {
    dur: 0.72,
    fist: 0.35,
    palm: 90,
    yaw: 115,
    pose: (t) => gait(t, { stride: 0.42, lift: 0.2, incline: 0, lean: 8, run: true }),
    props: (k) => [k.treadmill(0)],
  },
  bike: {
    dur: 0.95,
    yaw: 115,
    pose: (t) => bikePose(t),
    props: (k) => [k.bike(BIKE_CRANK), k.pedals(BIKE_CRANK)],
  },
  elliptical: {
    dur: 1.3,
    yaw: 115,
    pose: (t) => ellipticalPose(t),
    props: (k) => [
      k.elliptical(0.25),
      k.pedals(),
      k.poles([
        [0.25, 0.3, 0.62],
        [-0.25, 0.3, 0.62],
      ]),
    ],
  },
  rowing: {
    dur: 2.6,
    yaw: 115,
    pose: rowPose(),
    props: (k) => [k.rower(), k.rowerFeet(), k.pelvisSeat(), k.handle(0.5, [0, 0.42, 0.9])],
  },
};

/* ---------- pattern builders ---------- */

function ezBar(k: Kit) {
  return k.barbell(1.25, 0.15, 1);
}

function curlPattern(x: number, kind: 'bar' | 'ez' | 'hammer' | 'cable'): Pattern {
  const legs = { p: [0.13, 0.08, 0] as V3, pole: [0.2, 0, 1] as V3 };
  const pole: V3 = [0.1, -1, -0.35];
  return {
    dur: 3,
    yaw: kind === 'cable' ? -52 : kind === 'hammer' ? -40 : 0,
    pose: rep(
      p({ legs, arms: { p: [x, 0.88, 0.09], pole } }),
      p({ legs, arms: { p: [x - 0.01, 1.4, 0.18], pole } }),
      p({ legs, arms: { p: [x, 1.08, 0.3], pole } }),
    ),
    props: (k) =>
      kind === 'hammer'
        ? [k.dumbbells('z')]
        : kind === 'ez'
          ? [ezBar(k)]
          : kind === 'cable'
            ? [k.handle(0.5, [0, 0.15, 0.85]), k.column(0, 1.0, 2.0)]
            : [k.barbell(1.4, 0.16, 1)],
  };
}

function plankPose(b: number) {
  return p({
    root: [0, 0.277 + 0.004 * b, 0.145],
    rot: [83.8, 0, 0],
    chest: [-1.5 * b, 0, 0],
    head: [-10, 0, 0],
    arms: { p: [0.12, 0.05, 0.88], pole: [0.1, -1, -0.2] },
    legs: { p: [0.1, 0.18, -0.75], pole: [0, -1, 0], pitch: 50, yaw: 0 },
  });
}

function crunchPose(b: number) {
  return p({
    root: [0, 0.115, 0.2],
    rot: [-90, 0, 0],
    spine: [18 * b, 0, 0],
    chest: [22 * b, 0, 0],
    head: [10 * b, 0, 0],
    arms: { p: [0.12, 0.38, -0.01], pole: [1, 0.3, 0.2], c: 1 },
    legs: { p: [0.14, 0.08, 0.62], pole: [0.2, 1, 0] },
  });
}

function gait(
  t: number,
  o: { stride: number; lift: number; incline: number; lean: number; run: boolean },
): Pose {
  const a = t * TAU;
  const slope = Math.tan((o.incline * Math.PI) / 180);
  const ground = (z: number) => 0.17 + slope * z;
  const foot = (ph: number, x: number) => {
    const z = o.stride * Math.sin(ph);
    const swing = Math.max(0, Math.cos(ph));
    const y = ground(z) + 0.08 + o.lift * Math.pow(swing, 1.6);
    const pitch = -o.incline + 22 * Math.max(0, -Math.sin(ph)) * (1 - swing) - 12 * swing;
    return { p: [x, y, z] as V3, pole: [0.1 * Math.sign(x), 0, 1] as V3, pitch, yaw: 0 };
  };
  const bob = o.run ? 0.035 * Math.abs(Math.cos(a)) : 0.015 * Math.cos(2 * a);
  const hand = (ph: number, x: number) =>
    o.run
      ? {
          p: [x, ground(0) + 1.1 + 0.05 * Math.sin(ph), 0.1 - 0.17 * Math.sin(ph)] as V3,
          pole: [0.1 * Math.sign(x), -0.4, -1] as V3,
        }
      : {
          p: [x, ground(0) + 0.88 + 0.03 * Math.abs(Math.sin(ph)), 0.04 - 0.2 * Math.sin(ph)] as V3,
          pole: [0.1 * Math.sign(x), 0, -1] as V3,
        };
  return pose({
    root: [0, ground(0) + (o.run ? 0.93 : 0.96) + bob, -0.02],
    rot: [o.lean, 6 * Math.sin(a), 0],
    chest: [0, -9 * Math.sin(a), 0],
    lf: foot(a, 0.1),
    rf: foot(a + Math.PI, -0.1),
    lh: hand(a, o.run ? 0.2 : 0.235),
    rh: hand(a + Math.PI, o.run ? -0.2 : -0.235),
  });
}

const BIKE_CRANK: V3 = [0, 0.33, 0.2];
function bikePose(t: number): Pose {
  const a = t * TAU;
  const R = 0.17;
  const foot = (ph: number, x: number) => ({
    p: [x, BIKE_CRANK[1] + R * Math.sin(ph) + 0.075, BIKE_CRANK[2] + R * Math.cos(ph) - 0.04] as V3,
    pole: [0.15 * Math.sign(x), 0.2, 1] as V3,
    pitch: 12 * Math.sin(ph),
    yaw: 0,
  });
  return pose({
    root: [0, 0.92, -0.26],
    rot: [40, 0, 0],
    head: [-28, 0, 0],
    arms: { p: [0.22, 1.02, 0.5], pole: [0.6, -0.5, -0.4] },
    lf: foot(a, 0.14),
    rf: foot(a + Math.PI, -0.14),
  });
}

function ellipticalPose(t: number): Pose {
  const a = t * TAU;
  const g = 0.25;
  const foot = (ph: number, x: number) => ({
    p: [x, g + 0.08 + 0.05 * Math.cos(ph), 0.2 * Math.sin(ph) - 0.05] as V3,
    pole: [0.1 * Math.sign(x), 0, 1] as V3,
    pitch: 8 * Math.cos(ph),
    yaw: 0,
  });
  const hand = (ph: number, x: number) => ({
    p: [x, g + 1.08, 0.28 - 0.12 * Math.sin(ph)] as V3,
    pole: [0.4 * Math.sign(x), -0.5, -1] as V3,
  });
  return pose({
    root: [0, g + 0.93 + 0.012 * Math.cos(2 * a), -0.06],
    rot: [4, 4 * Math.sin(a), 0],
    lf: foot(a, 0.12),
    rf: foot(a + Math.PI, -0.12),
    lh: hand(a + Math.PI, 0.25),
    rh: hand(a, -0.25),
  });
}

function rowPose() {
  const feet = { p: [0.12, 0.25, 0.4] as V3, pole: [0.2, 1, 0.2] as V3, pitch: -55, yaw: 0 };
  const catchP = p({
    root: [0, 0.45, -0.02],
    rot: [28, 0, 0],
    head: [-20, 0, 0],
    legs: feet,
    arms: { p: [0.12, 0.66, 0.76], pole: [0.3, -1, 0] },
  });
  const drive = p({
    root: [0, 0.45, -0.3],
    rot: [20, 0, 0],
    head: [-15, 0, 0],
    legs: feet,
    arms: { p: [0.12, 0.66, 0.5], pole: [0.3, -1, 0] },
  });
  const finish = p({
    root: [0, 0.45, -0.42],
    rot: [-18, 0, 0],
    legs: feet,
    arms: { p: [0.14, 0.78, -0.36], pole: [0.4, -0.3, -1] },
  });
  const away = p({
    root: [0, 0.45, -0.42],
    rot: [-12, 0, 0],
    legs: feet,
    arms: { p: [0.12, 0.62, 0.05], pole: [0.3, -1, 0] },
  });
  const over = p({
    root: [0, 0.45, -0.4],
    rot: [26, 0, 0],
    head: [-20, 0, 0],
    legs: feet,
    arms: { p: [0.12, 0.62, 0.38], pole: [0.3, -1, 0] },
  });
  return keys([
    [0, catchP],
    [0.14, drive],
    [0.3, finish],
    [0.36, finish],
    [0.5, away],
    [0.62, over],
    [1, catchP],
  ]);
}

/* ---------- exercise → pattern ---------- */

export const PATTERN_BY_EXERCISE: Record<string, string> = {
  barbell_bench_press: 'bench',
  incline_db_press: 'incline_db',
  machine_chest_press: 'chestpress',
  smith_incline_press: 'incline_smith',
  push_up: 'pushup',
  db_fly: 'fly',
  pec_deck_fly: 'pecdeck',
  cable_crossover_fly: 'cablefly',
  deadlift: 'deadlift',
  pull_up: 'pullup',
  assisted_pull_up: 'assisted',
  lat_pulldown_wide: 'pulldown',
  seated_cable_row: 'seatedrow',
  barbell_row: 'bbrow',
  one_arm_db_row: 'dbrow',
  straight_arm_pulldown: 'straightarm',
  back_squat: 'squat',
  leg_press: 'legpress',
  hack_squat: 'hacksquat',
  goblet_squat: 'goblet',
  romanian_deadlift: 'rdl',
  db_lunge: 'lunge',
  bodyweight_squat: 'bwsquat',
  leg_extension: 'legext',
  lying_leg_curl: 'legcurl',
  standing_calf_raise: 'calf',
  overhead_press: 'ohp',
  seated_db_press: 'dbpress',
  machine_shoulder_press: 'machinepress',
  lateral_raise: 'lateral',
  cable_lateral_raise: 'cablelateral',
  face_pull: 'facepull',
  reverse_pec_deck: 'revpecdeck',
  barbell_curl: 'curl',
  ez_bar_curl: 'ezcurl',
  hammer_curl: 'hammer',
  cable_curl: 'cablecurl',
  triceps_pushdown: 'pushdown',
  skull_crusher: 'skull',
  dips: 'dips',
  overhead_db_extension: 'ohext',
  bench_dip: 'benchdip',
  plank: 'plank',
  crunch: 'crunch',
  hanging_leg_raise: 'hlr',
  cable_crunch: 'cablecrunch',
  kettlebell_swing: 'kbswing',
  treadmill_incline_walk: 'inclinewalk',
  treadmill_run: 'run',
  stationary_bike: 'bike',
  elliptical: 'elliptical',
  rowing: 'rowing',
};

/** Best guess for custom exercises, from their name. */
const GUESS: [RegExp, string][] = [
  [/incline.*(press|bench)/i, 'incline_db'],
  [/bench press|floor press/i, 'bench'],
  [/push.?up/i, 'pushup'],
  [/pec deck|chest fly|fly/i, 'fly'],
  [/chest press/i, 'chestpress'],
  [/romanian|rdl|stiff/i, 'rdl'],
  [/deadlift/i, 'deadlift'],
  [/chin.?up|pull.?up/i, 'pullup'],
  [/pulldown/i, 'pulldown'],
  [/seated.*row|cable row/i, 'seatedrow'],
  [/row/i, 'bbrow'],
  [/leg press/i, 'legpress'],
  [/lunge|split squat/i, 'lunge'],
  [/goblet/i, 'goblet'],
  [/squat/i, 'squat'],
  [/leg extension/i, 'legext'],
  [/leg curl|hamstring curl/i, 'legcurl'],
  [/calf/i, 'calf'],
  [/lateral|side raise/i, 'lateral'],
  [/face pull|rear delt/i, 'facepull'],
  [/shoulder press|overhead press|military/i, 'ohp'],
  [/hammer/i, 'hammer'],
  [/curl/i, 'curl'],
  [/pushdown|pressdown/i, 'pushdown'],
  [/skull|extension/i, 'ohext'],
  [/dip/i, 'dips'],
  [/plank/i, 'plank'],
  [/crunch|sit.?up/i, 'crunch'],
  [/leg raise/i, 'hlr'],
  [/swing/i, 'kbswing'],
  [/run|jog/i, 'run'],
  [/walk|treadmill/i, 'walk'],
  [/bike|cycl/i, 'bike'],
  [/elliptical|cross.?trainer/i, 'elliptical'],
  [/row/i, 'rowing'],
];

export function patternFor(exerciseId: string, name?: string): string {
  const id = PATTERN_BY_EXERCISE[exerciseId];
  if (id) return id;
  if (name) for (const [re, pat] of GUESS) if (re.test(name)) return pat;
  return 'idle';
}
