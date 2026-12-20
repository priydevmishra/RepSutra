/**
 * Stylised, muscular "Blender mannequin" built from three.js primitives, plus a tiny pose
 * system for exercise demos. Units are metres, the floor is y = 0 and the figure faces +z.
 *
 * The torso is a joint chain (pelvis → spine → chest → neck). Arms and legs are posed with
 * two-bone IK: a pose names where each hand grip and ankle should be and which way the elbow
 * or knee points, which keeps hands glued to bars and feet planted without hand-tuned angles.
 */
import {
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type V3 = [number, number, number];
export const D = Math.PI / 180;

/** Hand target: grip point in body space, or chest space when `c` is set. */
export type Limb = { p: V3; pole: V3; c?: 1 };
/** Ankle target; pitch/yaw in degrees, world-relative (0 = flat, toes forward). */
export type Foot = { p: V3; pole: V3; pitch: number; yaw: number };
export type Pose = {
  root: V3;
  rot: V3;
  spine: V3;
  chest: V3;
  head: V3;
  lh: Limb;
  rh: Limb;
  lf: Foot;
  rf: Foot;
};

export const LEN = { upper: 0.29, fore: 0.26, grip: 0.045, thigh: 0.43, shin: 0.41 };

/* ---------- pose helpers ---------- */

export const mx = (v: V3): V3 => [-v[0], v[1], v[2]];

export const STAND: Pose = {
  root: [0, 0.98, 0],
  rot: [0, 0, 0],
  spine: [0, 0, 0],
  chest: [0, 0, 0],
  head: [0, 0, 0],
  lh: { p: [0.235, 0.86, 0.03], pole: [0.2, 0, -1] },
  rh: { p: [-0.235, 0.86, 0.03], pole: [-0.2, 0, -1] },
  lf: { p: [0.11, 0.08, 0], pole: [0.1, 0, 1], pitch: 0, yaw: 8 },
  rf: { p: [-0.11, 0.08, 0], pole: [-0.1, 0, 1], pitch: 0, yaw: -8 },
};

export type PoseIn = Partial<Omit<Pose, 'lf' | 'rf'>> & {
  /** Symmetric arms: given for the left (+x) side, mirrored for the right. */
  arms?: Limb;
  /** Symmetric legs, same convention. */
  legs?: Partial<Foot> & { p: V3 };
  lf?: Partial<Foot> & { p: V3 };
  rf?: Partial<Foot> & { p: V3 };
};

export function pose(o: PoseIn, base: Pose = STAND): Pose {
  const { arms: _a, legs: _l, lf: _lf, rf: _rf, ...rest } = o;
  const out: Pose = { ...base, ...rest };
  if (o.arms) {
    out.lh = o.arms;
    out.rh = { p: mx(o.arms.p), pole: mx(o.arms.pole), c: o.arms.c };
  }
  if (o.legs) {
    const l = { ...base.lf, ...o.legs };
    out.lf = l;
    out.rf = { p: mx(l.p), pole: mx(l.pole), pitch: l.pitch, yaw: -l.yaw };
  }
  if (o.lf) out.lf = { ...base.lf, ...o.lf };
  if (o.rf) out.rf = { ...base.rf, ...o.rf };
  return out;
}

type Lerpable = number | Lerpable[] | { [k: string]: Lerpable | undefined };
function lerpAny<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * t) as T;
  if (Array.isArray(a)) return a.map((x, i) => lerpAny(x, (b as Lerpable[])[i], t)) as T;
  if (a && typeof a === 'object') {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(a)) {
      const av = (a as Record<string, unknown>)[k];
      const bv = (b as Record<string, unknown>)[k];
      o[k] = typeof av === 'number' && typeof bv !== 'number' ? av : lerpAny(av, bv ?? av, t);
    }
    return o as T;
  }
  return a;
}
export const lerpPose = (a: Pose, b: Pose, t: number) => lerpAny(a, b, t);

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

/** Piecewise keyframes over p ∈ [0, 1), eased in and out at every key. */
export function keys(k: [number, Pose][]): (p: number) => Pose {
  return (p) => {
    if (p <= k[0]![0]) return k[0]![1];
    for (let i = 1; i < k.length; i++) {
      const [t1, b] = k[i]!;
      const [t0, a] = k[i - 1]!;
      if (p <= t1) return lerpPose(a, b, ease((p - t0) / (t1 - t0 || 1)));
    }
    return k[k.length - 1]![1];
  };
}

/**
 * One rep: hold at the start, lift (concentric) in ~1.2 s, short squeeze, lower slower
 * (eccentric). `via` adds a midpoint for arcs such as flys and raises.
 */
export function rep(start: Pose, end: Pose, via?: Pose): (p: number) => Pose {
  if (!via)
    return keys([
      [0.06, start],
      [0.4, end],
      [0.5, end],
      [0.94, start],
    ]);
  return keys([
    [0.06, start],
    [0.24, via],
    [0.4, end],
    [0.5, end],
    [0.72, via],
    [0.94, start],
  ]);
}

/* ---------- materials ---------- */

export function makeMaterials() {
  return {
    skin: new MeshPhysicalMaterial({
      color: '#b77b56',
      roughness: 0.52,
      metalness: 0,
      sheen: 0.35,
      sheenColor: '#ffd2b5',
      sheenRoughness: 0.55,
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
    }),
    shorts: new MeshPhysicalMaterial({
      color: '#1f2a36',
      roughness: 0.82,
      sheen: 0.6,
      sheenColor: '#5b6b7d',
      sheenRoughness: 0.6,
    }),
    hair: new MeshStandardMaterial({ color: '#17110e', roughness: 0.88 }),
    shoe: new MeshPhysicalMaterial({ color: '#23272c', roughness: 0.55, clearcoat: 0.3 }),
    sole: new MeshStandardMaterial({ color: '#eceef0', roughness: 0.6 }),
    sock: new MeshStandardMaterial({ color: '#e9e9e6', roughness: 0.85 }),
    accent: new MeshPhysicalMaterial({
      color: '#18b39a',
      roughness: 0.35,
      clearcoat: 0.8,
    }),
    // Equipment, matching the procedural machines.
    frame: new MeshPhysicalMaterial({
      color: '#2c3036',
      metalness: 0.55,
      roughness: 0.42,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
    }),
    chrome: new MeshStandardMaterial({ color: '#e6e8ea', metalness: 1, roughness: 0.16 }),
    steel: new MeshStandardMaterial({ color: '#4a4d52', metalness: 0.85, roughness: 0.38 }),
    plate: new MeshStandardMaterial({ color: '#17181a', metalness: 0.2, roughness: 0.7 }),
    pad: new MeshPhysicalMaterial({
      color: '#1d1e21',
      roughness: 0.58,
      sheen: 0.7,
      sheenRoughness: 0.45,
      sheenColor: '#6b6f76',
      clearcoat: 0.15,
    }),
    rubber: new MeshStandardMaterial({ color: '#141516', roughness: 0.92 }),
    cable: new MeshStandardMaterial({ color: '#0e0f10', metalness: 0.3, roughness: 0.5 }),
    mat: new MeshStandardMaterial({ color: '#2a3a44', roughness: 0.95 }),
  };
}
export type Mats = ReturnType<typeof makeMaterials>;

/* ---------- geometry helpers ---------- */

const SPHERE = new SphereGeometry(1, 32, 24);
const CYL = new CylinderGeometry(1, 1, 1, 20);

function shadowed<T extends Object3D>(o: T): T {
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

export function ellipsoid(mat: Material, r: V3, pos: V3, rot?: V3) {
  const m = shadowed(new Mesh(SPHERE, mat));
  m.scale.set(...r);
  m.position.set(...pos);
  if (rot) m.rotation.set(rot[0] * D, rot[1] * D, rot[2] * D);
  return m;
}

/** Limb shell: profile of [t, radius] with t from 0 (joint) to 1 (end), hanging along -y. */
function lathe(mat: Material, profile: [number, number][], len: number, sz = 1) {
  const pts = [...profile].sort((a, b) => b[0] - a[0]).map(([t, r]) => new Vector2(r, -t * len));
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  pts.unshift(new Vector2(0.001, first.y - 0.004));
  pts.push(new Vector2(0.001, last.y + 0.004));
  const m = shadowed(new Mesh(new LatheGeometry(pts, 28), mat));
  m.scale.z = sz;
  return m;
}

/** Torso shell: profile of [y, half-width] going up, depth = width × sz. */
function torso(mat: Material, profile: [number, number][], sz: number) {
  const pts = profile.map(([y, r]) => new Vector2(r, y));
  const f = pts[0]!;
  const l = pts[pts.length - 1]!;
  pts.unshift(new Vector2(0.001, f.y - 0.01));
  pts.push(new Vector2(0.001, l.y + 0.004));
  const m = shadowed(new Mesh(new LatheGeometry(pts, 48), mat));
  m.scale.z = sz;
  return m;
}

/** A tube between two points (static). */
export function tube(mat: Material, a: V3, b: V3, r: number) {
  const m = shadowed(new Mesh(CYL, mat));
  stretch(m, new Vector3(...a), new Vector3(...b), r);
  return m;
}
const UP = new Vector3(0, 1, 0);
const _d = new Vector3();
/** Point a unit cylinder from a to b with radius r. */
export function stretch(m: Object3D, a: Vector3, b: Vector3, r: number) {
  _d.subVectors(b, a);
  const len = _d.length() || 1e-4;
  m.position.copy(a).addScaledVector(_d, 0.5);
  m.quaternion.setFromUnitVectors(UP, _d.divideScalar(len));
  m.scale.set(r, len, r);
}

export function box(mat: Material, size: V3, pos: V3, rotX = 0, radius = 0.02) {
  const m = shadowed(
    new Mesh(
      new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(radius, ...size) * 0.99),
      mat,
    ),
  );
  m.position.set(...pos);
  m.rotation.x = rotX * D;
  return m;
}

/* ---------- the figure ---------- */

export type RigState = {
  grip: [Vector3, Vector3];
  wrist: [Vector3, Vector3];
  /** Hand frames: x across the palm, y up the forearm, z toward the biceps side. */
  handQ: [Quaternion, Quaternion];
  ankle: [Vector3, Vector3];
  knee: [Vector3, Vector3];
  chest: Object3D;
  pelvis: Object3D;
  /** Chest-space point to body space. */
  fromChest: (v: V3, out?: Vector3) => Vector3;
};

export type Figure = {
  root: Group;
  apply: (p: Pose) => void;
  state: RigState;
};

export function buildFigure(m: Mats): Figure {
  const root = new Group();
  const pelvis = new Object3D();
  const spine = new Object3D();
  const chest = new Object3D();
  const neck = new Object3D();
  root.add(pelvis);
  pelvis.add(spine);
  spine.position.y = 0.08;
  spine.add(chest);
  chest.position.y = 0.2;
  chest.add(neck);
  neck.position.set(0, 0.24, -0.01);

  // Pelvis: shorts.
  pelvis.add(
    ellipsoid(m.shorts, [0.165, 0.122, 0.122], [0, -0.035, -0.005]),
    ellipsoid(m.shorts, [0.085, 0.09, 0.08], [0.068, -0.065, -0.05]),
    ellipsoid(m.shorts, [0.085, 0.09, 0.08], [-0.068, -0.065, -0.05]),
  );
  // Abdomen: a smooth V-taper shell with a subtle six-pack.
  spine.add(
    torso(
      m.skin,
      [
        [-0.1, 0.148],
        [-0.03, 0.14],
        [0.06, 0.13],
        [0.15, 0.142],
        [0.21, 0.146],
        [0.26, 0.13],
      ],
      0.72,
    ),
  );
  for (const y of [0.025, 0.075, 0.125])
    for (const x of [-0.033, 0.033])
      spine.add(ellipsoid(m.skin, [0.033, 0.024, 0.009], [x, y, 0.089 - y * 0.03]));
  // Chest: ribcage shell, pecs, lats (V-taper), traps, delts.
  chest.add(
    torso(
      m.skin,
      [
        [-0.07, 0.11],
        [-0.01, 0.148],
        [0.04, 0.162],
        [0.09, 0.172],
        [0.14, 0.182],
        [0.2, 0.178],
        [0.245, 0.15],
        [0.275, 0.09],
        [0.29, 0.03],
      ],
      0.68,
    ),
    ellipsoid(m.skin, [0.086, 0.056, 0.028], [0.068, 0.138, 0.1], [-8, 0, 10]),
    ellipsoid(m.skin, [0.086, 0.056, 0.028], [-0.068, 0.138, 0.1], [-8, 0, -10]),
    ellipsoid(m.skin, [0.05, 0.12, 0.07], [0.135, 0.07, -0.035], [0, 0, -14]),
    ellipsoid(m.skin, [0.05, 0.12, 0.07], [-0.135, 0.07, -0.035], [0, 0, 14]),
    ellipsoid(m.skin, [0.11, 0.055, 0.065], [0, 0.225, -0.035]),
    ellipsoid(m.skin, [0.068, 0.074, 0.074], [0.198, 0.185, -0.01]),
    ellipsoid(m.skin, [0.068, 0.074, 0.074], [-0.198, 0.185, -0.01]),
  );
  // Neck and head (stylised: hair, jaw, nose and ears, no face).
  const neckMesh = shadowed(new Mesh(CYL, m.skin));
  neckMesh.scale.set(0.05, 0.13, 0.052);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);
  const head = new Group();
  head.position.set(0, 0.135, 0.01);
  neck.add(head);
  const cap = shadowed(
    new Mesh(new SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), m.hair),
  );
  cap.scale.set(0.097, 0.114, 0.106);
  cap.position.set(0, 0.022, -0.006);
  cap.rotation.x = -22 * D;
  head.add(
    ellipsoid(m.skin, [0.09, 0.106, 0.098], [0, 0.02, 0]),
    ellipsoid(m.skin, [0.064, 0.046, 0.064], [0, -0.045, 0.018]),
    cap,
    ellipsoid(m.skin, [0.012, 0.022, 0.018], [0, 0.0, 0.098]),
    ellipsoid(m.skin, [0.016, 0.028, 0.02], [0.09, 0.006, -0.005]),
    ellipsoid(m.skin, [0.016, 0.028, 0.02], [-0.09, 0.006, -0.005]),
  );

  const seg = () => {
    const g = new Group();
    root.add(g);
    return g;
  };
  const upper = [seg(), seg()] as const;
  const fore = [seg(), seg()] as const;
  const hand = [seg(), seg()] as const;
  const thigh = [seg(), seg()] as const;
  const shin = [seg(), seg()] as const;
  const foot = [seg(), seg()] as const;
  const handGeo = new RoundedBoxGeometry(0.07, 0.095, 0.042, 3, 0.018);
  const shoeGeo = new RoundedBoxGeometry(0.096, 0.072, 0.255, 3, 0.03);
  const soleGeo = new RoundedBoxGeometry(0.102, 0.022, 0.265, 2, 0.009);

  for (const i of [0, 1] as const) {
    upper[i].add(
      lathe(
        m.skin,
        [
          [0, 0.052],
          [0.12, 0.056],
          [0.38, 0.055],
          [0.62, 0.05],
          [0.85, 0.042],
          [1, 0.04],
        ],
        LEN.upper,
        1.05,
      ),
      ellipsoid(m.skin, [0.037, 0.078, 0.035], [0, -0.14, 0.025]),
      ellipsoid(m.skin, [0.041, 0.09, 0.034], [0, -0.11, -0.027]),
    );
    fore[i].add(
      ellipsoid(m.skin, [0.041, 0.041, 0.041], [0, 0, 0]),
      lathe(
        m.skin,
        [
          [0, 0.043],
          [0.18, 0.047],
          [0.45, 0.04],
          [0.8, 0.029],
          [1, 0.027],
        ],
        LEN.fore,
      ),
    );
    const h = shadowed(new Mesh(handGeo, m.skin));
    h.position.set(0, -0.05, 0.004);
    hand[i].add(h);
    thigh[i].add(
      lathe(
        m.skin,
        [
          [0, 0.088],
          [0.2, 0.087],
          [0.5, 0.076],
          [0.8, 0.058],
          [1, 0.05],
        ],
        LEN.thigh,
        1.06,
      ),
      lathe(
        m.shorts,
        [
          [0, 0.1],
          [0.25, 0.097],
          [0.42, 0.091],
        ],
        LEN.thigh,
        1.07,
      ),
      ellipsoid(m.skin, [0.06, 0.14, 0.052], [0, -0.25, 0.034]),
      ellipsoid(m.skin, [0.055, 0.13, 0.046], [0, -0.23, -0.034]),
    );
    shin[i].add(
      ellipsoid(m.skin, [0.049, 0.05, 0.05], [0, 0, 0.006]),
      lathe(
        m.skin,
        [
          [0, 0.05],
          [0.22, 0.053],
          [0.55, 0.042],
          [0.82, 0.031],
          [1, 0.03],
        ],
        LEN.shin,
      ),
      ellipsoid(m.skin, [0.046, 0.1, 0.046], [0, -0.13, -0.03]),
      lathe(
        m.sock,
        [
          [0.8, 0.036],
          [1, 0.035],
        ],
        LEN.shin,
      ),
    );
    const shoe = shadowed(new Mesh(shoeGeo, m.shoe));
    shoe.position.set(0, -0.036, 0.06);
    const sole = shadowed(new Mesh(soleGeo, m.sole));
    sole.position.set(0, -0.07, 0.06);
    const stripe = ellipsoid(m.accent, [0.05, 0.012, 0.07], [0, -0.03, 0.05]);
    foot[i].add(shoe, sole, stripe);
  }

  // Self-shadowing aliases badly at phone resolutions; the body only casts.
  root.traverse((o) => (o.receiveShadow = false));

  const state: RigState = {
    grip: [new Vector3(), new Vector3()],
    wrist: [new Vector3(), new Vector3()],
    handQ: [new Quaternion(), new Quaternion()],
    ankle: [new Vector3(), new Vector3()],
    knee: [new Vector3(), new Vector3()],
    chest,
    pelvis,
    fromChest: () => new Vector3(),
  };

  const inv = new Matrix4();
  const chestM = new Matrix4();
  const pelvisM = new Matrix4();
  const S = new Vector3();
  const T = new Vector3();
  const P = new Vector3();
  const E = new Vector3();
  const W = new Vector3();
  const tmp = new Vector3();
  const eul = new Euler();
  state.fromChest = (v, out = new Vector3()) => out.set(...v).applyMatrix4(chestM);

  const apply = (p: Pose) => {
    pelvis.position.set(...p.root);
    pelvis.rotation.set(p.rot[0] * D, p.rot[1] * D, p.rot[2] * D, 'YXZ');
    spine.rotation.set(p.spine[0] * D, p.spine[1] * D, p.spine[2] * D);
    chest.rotation.set(p.chest[0] * D, p.chest[1] * D, p.chest[2] * D);
    neck.rotation.set(p.head[0] * D, p.head[1] * D, p.head[2] * D);
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    chestM.multiplyMatrices(inv, chest.matrixWorld);
    pelvisM.multiplyMatrices(inv, pelvis.matrixWorld);

    for (const i of [0, 1] as const) {
      const sx = i === 0 ? 1 : -1;
      const limb = i === 0 ? p.lh : p.rh;
      S.set(0.2 * sx, 0.2, -0.01).applyMatrix4(chestM);
      T.set(...limb.p);
      P.set(...limb.pole);
      if (limb.c) {
        T.applyMatrix4(chestM);
        P.transformDirection(chestM);
      }
      solve(S, T, P, LEN.upper, LEN.fore + LEN.grip, E, state.grip[i]);
      W.subVectors(state.grip[i], E).normalize().multiplyScalar(LEN.fore).add(E);
      state.wrist[i].copy(W);
      tmp.copy(P).negate();
      orient(upper[i], S, E, tmp);
      orient(fore[i], E, W, tmp);
      hand[i].position.copy(W);
      hand[i].quaternion.copy(fore[i].quaternion);
      state.handQ[i].copy(fore[i].quaternion);

      const f = i === 0 ? p.lf : p.rf;
      S.set(0.095 * sx, -0.06, 0).applyMatrix4(pelvisM);
      T.set(...f.p);
      P.set(...f.pole);
      solve(S, T, P, LEN.thigh, LEN.shin, E, state.ankle[i]);
      state.knee[i].copy(E);
      orient(thigh[i], S, E, P);
      orient(shin[i], E, state.ankle[i], P);
      foot[i].position.copy(state.ankle[i]);
      foot[i].quaternion.setFromEuler(eul.set(f.pitch * D, f.yaw * D, 0, 'YXZ'));
    }
  };

  return { root, apply, state };
}

/* ---------- IK ---------- */

const _dir = new Vector3();
const _pp = new Vector3();
/** Two-bone IK: elbow/knee `outMid` bends toward `pole`; `outEnd` is the reachable end. */
export function solve(
  s: Vector3,
  t: Vector3,
  pole: Vector3,
  l1: number,
  l2: number,
  outMid: Vector3,
  outEnd: Vector3,
) {
  _dir.subVectors(t, s);
  let len = _dir.length();
  if (len < 1e-5) _dir.set(0, -1, 0);
  else _dir.divideScalar(len);
  len = Math.min(Math.max(len, Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.002);
  const cosA = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  _pp.copy(pole).addScaledVector(_dir, -pole.dot(_dir));
  if (_pp.lengthSq() < 1e-8) _pp.set(0, 0, 1).addScaledVector(_dir, -_dir.z);
  _pp.normalize();
  outMid
    .copy(s)
    .addScaledVector(_dir, l1 * cosA)
    .addScaledVector(_pp, l1 * sinA);
  outEnd.copy(s).addScaledVector(_dir, len);
}

const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _m = new Matrix4();
/** Segment hangs along local -y from `from` to `to`; local +z faces `front`. */
function orient(g: Object3D, from: Vector3, to: Vector3, front: Vector3) {
  _y.subVectors(from, to).normalize();
  _z.copy(front).addScaledVector(_y, -front.dot(_y));
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize();
  _x.crossVectors(_y, _z).normalize();
  _m.makeBasis(_x, _y, _z);
  g.position.copy(from);
  g.quaternion.setFromRotationMatrix(_m);
}

export function disposeTree(root: Object3D) {
  const geos = new Set<BufferGeometry>();
  const mats = new Set<Material>();
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.geometry && mesh.geometry !== SPHERE && mesh.geometry !== CYL) geos.add(mesh.geometry);
    if (mesh.material) for (const mm of [mesh.material].flat()) mats.add(mm);
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((mm) => mm.dispose());
}
