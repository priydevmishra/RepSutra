/**
 * Procedural gym equipment built from three.js primitives, used until real .glb models exist.
 * Units are metres, the floor is y = 0, the user-facing side points to +z.
 *
 * Each builder returns the model plus an optional `rep(p)` that poses the moving parts for a
 * phase p in [0, 1] (0 = rest). The viewer drives it with a slow sine so the machine reads as
 * "working" without being busy; thumbnails are rendered at rest.
 */
import {
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];
export type Built = { root: Group; rep?: (p: number) => void };

/* ---------- materials ---------- */

function makeMaterials() {
  return {
    // Graphite powder coat with a light clear coat: reads as painted steel.
    frame: new MeshPhysicalMaterial({
      color: '#2c3036',
      metalness: 0.55,
      roughness: 0.42,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
    }),
    // Brushed aluminium for shrouds, rails and cardio decks.
    alu: new MeshStandardMaterial({ color: '#c3c7cc', metalness: 0.9, roughness: 0.34 }),
    shroud: new MeshStandardMaterial({ color: '#4a4f57', metalness: 0.8, roughness: 0.4 }),
    chrome: new MeshStandardMaterial({ color: '#eef0f2', metalness: 1, roughness: 0.12 }),
    steel: new MeshStandardMaterial({ color: '#46494e', metalness: 0.85, roughness: 0.38 }),
    rubber: new MeshStandardMaterial({ color: '#141516', metalness: 0, roughness: 0.92 }),
    // Upholstery: dark vinyl with sheen so edges catch soft light.
    pad: new MeshPhysicalMaterial({
      color: '#1d1e21',
      metalness: 0,
      roughness: 0.58,
      sheen: 0.7,
      sheenRoughness: 0.45,
      sheenColor: '#6b6f76',
      clearcoat: 0.15,
      clearcoatRoughness: 0.6,
    }),
    grip: new MeshStandardMaterial({ color: '#1a1a1b', metalness: 0, roughness: 0.82 }),
    plastic: new MeshPhysicalMaterial({
      color: '#1e2125',
      metalness: 0.1,
      roughness: 0.45,
      clearcoat: 0.4,
    }),
    // The single brand accent, used sparingly on knobs and pins.
    accent: new MeshPhysicalMaterial({
      color: '#18b39a',
      metalness: 0.2,
      roughness: 0.35,
      clearcoat: 0.8,
    }),
    cable: new MeshStandardMaterial({ color: '#0e0f10', metalness: 0.3, roughness: 0.5 }),
    screen: new MeshStandardMaterial({
      color: '#0b1514',
      metalness: 0.2,
      roughness: 0.15,
      emissive: '#1a8f7f',
      emissiveIntensity: 0.35,
    }),
  };
}
type Mats = ReturnType<typeof makeMaterials>;

/* ---------- primitives ---------- */

const UP = new Vector3(0, 1, 0);

function mesh(g: BufferGeometry, m: Material, parent: Object3D, pos?: V3) {
  const o = new Mesh(g, m);
  o.castShadow = true;
  o.receiveShadow = true;
  if (pos) o.position.set(...pos);
  parent.add(o);
  return o;
}

/** Rounded box centred at pos. */
function box(p: Object3D, m: Material, size: V3, pos: V3, r = 0.008) {
  const rr = Math.min(r, size[0] / 2.01, size[1] / 2.01, size[2] / 2.01);
  return mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 2, rr), m, p, pos);
}

function orient(o: Object3D, a: Vector3, b: Vector3) {
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.copy(new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
}

/** Square steel tube from a to b. */
function tube(p: Object3D, m: Material, a: V3, b: V3, s = 0.06) {
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const o = box(p, m, [s, va.distanceTo(vb), s], [0, 0, 0], s * 0.18);
  orient(o, va, vb);
  return o;
}

/** Round rod from a to b. */
function rod(p: Object3D, m: Material, a: V3, b: V3, r = 0.014, seg = 20) {
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const o = mesh(new CylinderGeometry(r, r, va.distanceTo(vb), seg), m, p);
  orient(o, va, vb);
  return o;
}

/** Disc whose axis runs along x, y or z. */
function disc(
  p: Object3D,
  m: Material,
  r: number,
  t: number,
  pos: V3,
  axis: 'x' | 'y' | 'z',
  seg = 40,
) {
  const o = mesh(new CylinderGeometry(r, r, t, seg), m, p, pos);
  if (axis === 'x') o.rotation.z = Math.PI / 2;
  if (axis === 'z') o.rotation.x = Math.PI / 2;
  return o;
}

/** Upholstered pad: soft rounded cushion on a thin backing board. */
function pad(p: Object3D, M: Mats, size: V3, pos: V3, backing: 'y' | 'z' = 'y') {
  const g = new Group();
  g.position.set(...pos);
  p.add(g);
  const r = Math.min(size[0], size[1], size[2]) * 0.42;
  box(g, M.pad, size, [0, 0, 0], r);
  const b: V3 =
    backing === 'y'
      ? [size[0] * 0.92, 0.014, size[2] * 0.92]
      : [size[0] * 0.92, size[1] * 0.92, 0.014];
  const off: V3 = backing === 'y' ? [0, -size[1] / 2 - 0.006, 0] : [0, 0, -size[2] / 2 - 0.006];
  box(g, M.plastic, b, off, 0.005);
  return g;
}

/** Cylindrical foam roller pad along x. */
function roller(p: Object3D, M: Mats, len: number, r: number, pos: V3) {
  const g = new Group();
  g.position.set(...pos);
  p.add(g);
  const prof = [
    new Vector2(0, -len / 2),
    new Vector2(r * 0.85, -len / 2),
    new Vector2(r, -len / 2 + r * 0.25),
    new Vector2(r, len / 2 - r * 0.25),
    new Vector2(r * 0.85, len / 2),
    new Vector2(0, len / 2),
  ];
  const o = mesh(new LatheGeometry(prof, 32), M.pad, g);
  o.rotation.z = Math.PI / 2;
  rod(g, M.chrome, [-len / 2 - 0.03, 0, 0], [len / 2 + 0.03, 0, 0], 0.012);
  return g;
}

/** Olympic bumper/iron plate along x axis. */
function plate(p: Object3D, M: Mats, r: number, t: number, pos: V3, iron = false) {
  const g = new Group();
  g.position.set(...pos);
  p.add(g);
  const h = t / 2;
  const prof = [
    new Vector2(0.03, -h * 0.7),
    new Vector2(0.06, -h * 0.7),
    new Vector2(0.075, -h * 0.45),
    new Vector2(r * 0.82, -h * 0.45),
    new Vector2(r * 0.9, -h),
    new Vector2(r - 0.004, -h),
    new Vector2(r, -h + 0.004),
    new Vector2(r, h - 0.004),
    new Vector2(r - 0.004, h),
    new Vector2(r * 0.9, h),
    new Vector2(r * 0.82, h * 0.45),
    new Vector2(0.075, h * 0.45),
    new Vector2(0.06, h * 0.7),
    new Vector2(0.03, h * 0.7),
  ];
  const o = mesh(new LatheGeometry(prof, 48), iron ? M.steel : M.rubber, g);
  o.rotation.z = Math.PI / 2;
  disc(g, M.chrome, 0.034, t * 0.8, [0, 0, 0], 'x', 24);
  return g;
}

function pulley(p: Object3D, M: Mats, pos: V3, axis: 'x' | 'z', r = 0.055) {
  const g = new Group();
  g.position.set(...pos);
  p.add(g);
  disc(g, M.alu, r, 0.028, [0, 0, 0], axis);
  disc(g, M.chrome, r * 0.35, 0.034, [0, 0, 0], axis, 16);
  const side: V3 = axis === 'x' ? [0.006, r * 2.3, r * 2.3] : [r * 2.3, r * 2.3, 0.006];
  const o = axis === 'x' ? 0.026 : 0;
  const oz = axis === 'z' ? 0.026 : 0;
  box(g, M.frame, side, [o, 0, oz], 0.003);
  box(g, M.frame, side, [-o, 0, -oz], 0.003);
  return g;
}

function cable(p: Object3D, M: Mats, a: V3, b: V3) {
  return rod(p, M.cable, a, b, 0.0035, 8);
}

/** Selectorised weight stack, centred on (x, z), plates facing +z. Returns the movable top. */
function stack(p: Object3D, M: Mats, x: number, z: number, h = 1.95, n = 14) {
  const g = new Group();
  g.position.set(x, 0, z);
  p.add(g);
  const w = 0.32;
  const d = 0.13;
  // Uprights and caps.
  tube(g, M.frame, [-w / 2 - 0.07, 0, 0], [-w / 2 - 0.07, h, 0], 0.07);
  tube(g, M.frame, [w / 2 + 0.07, 0, 0], [w / 2 + 0.07, h, 0], 0.07);
  tube(g, M.frame, [-w / 2 - 0.1, h - 0.03, 0], [w / 2 + 0.1, h - 0.03, 0], 0.07);
  box(g, M.frame, [w + 0.3, 0.05, 0.38], [0, 0.025, 0], 0.01);
  // Guide rods.
  for (const s of [-1, 1]) rod(g, M.chrome, [s * 0.1, 0.05, 0], [s * 0.1, h - 0.06, 0], 0.011);
  // Rubber stops.
  for (const s of [-1, 1]) disc(g, M.rubber, 0.03, 0.04, [s * 0.1, 0.07, 0], 'y', 20);
  // Plates.
  const ph = 0.034;
  const base = 0.1;
  const moving = new Group();
  g.add(moving);
  for (let i = 0; i < n; i++) {
    const y = base + i * (ph + 0.004) + ph / 2;
    const parent = i >= n - 4 ? moving : g;
    box(parent, M.steel, [w, ph, d], [0, y, 0], 0.006);
    // Number stripe on the front face.
    box(parent, M.alu, [0.06, ph * 0.45, 0.002], [w / 2 - 0.05, y, d / 2 + 0.001], 0.001);
  }
  const top = base + n * (ph + 0.004);
  box(moving, M.frame, [w + 0.02, 0.05, d + 0.02], [0, top + 0.03, 0], 0.01);
  rod(moving, M.chrome, [0, top + 0.06, 0], [0, top + 0.16, 0], 0.012);
  // Selector pin with accent knob.
  const pinY = base + (n - 5) * (ph + 0.004) + ph / 2;
  rod(g, M.chrome, [0, pinY, 0], [0, pinY, d / 2 + 0.06], 0.005, 10).rotation.set(
    Math.PI / 2,
    0,
    0,
  );
  disc(g, M.accent, 0.016, 0.03, [0, pinY, d / 2 + 0.07], 'z', 20);
  // Back shroud panel.
  box(g, M.shroud, [w + 0.1, h - 0.25, 0.01], [0, (h - 0.25) / 2 + 0.12, -d / 2 - 0.05], 0.004);
  return { group: g, moving, topY: top + 0.16, w };
}

/** Base frame rectangle on the floor with rubber feet. */
function base(p: Object3D, M: Mats, x0: number, x1: number, z0: number, z1: number, s = 0.08) {
  const y = s / 2 + 0.012;
  tube(p, M.frame, [x0, y, z0], [x1, y, z0], s);
  tube(p, M.frame, [x0, y, z1], [x1, y, z1], s);
  tube(p, M.frame, [x0, y, z0], [x0, y, z1], s);
  tube(p, M.frame, [x1, y, z0], [x1, y, z1], s);
  for (const x of [x0, x1])
    for (const z of [z0, z1]) box(p, M.rubber, [s + 0.03, 0.014, s + 0.03], [x, 0.007, z], 0.004);
}

/** Pivoting group (so rep() can rotate it around a hinge). */
function hinge(p: Object3D, pos: V3) {
  const g = new Group();
  g.position.set(...pos);
  p.add(g);
  return g;
}

function handleGrip(p: Object3D, M: Mats, a: V3, b: V3, r = 0.017) {
  rod(p, M.chrome, a, b, r * 0.7);
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const mid = va.clone().lerp(vb, 0.5);
  const dir = vb.clone().sub(va);
  const len = dir.length() * 0.7;
  dir.normalize().multiplyScalar(len / 2);
  rod(p, M.grip, mid.clone().sub(dir).toArray() as V3, mid.clone().add(dir).toArray() as V3, r, 16);
}

/** Seat on an adjustable post with accent pop-pin. */
function seat(p: Object3D, M: Mats, pos: V3, w = 0.42, d = 0.38, h = 0.48) {
  const [x, , z] = pos;
  tube(p, M.frame, [x, 0.05, z], [x, h - 0.06, z], 0.07);
  tube(p, M.alu, [x, h - 0.25, z], [x, h - 0.04, z], 0.05);
  pad(p, M, [w, 0.08, d], [x, h, z]);
  disc(p, M.accent, 0.018, 0.04, [x + 0.055, h - 0.18, z], 'x', 18);
}

/* ---------- machines ---------- */

type Builder = (M: Mats, root: Group) => Built['rep'] | void;

const pressStation = (M: Mats, root: Group, kind: 'chest' | 'shoulder' | 'pec') => {
  base(root, M, -0.4, 0.4, -0.78, 0.42);
  const st = stack(root, M, 0, -0.7, 1.75, 12);
  // Seat + back pad.
  const seatH = kind === 'shoulder' ? 0.46 : 0.5;
  seat(root, M, [0, 0, 0.18], 0.44, 0.38, seatH);
  const back = hinge(root, [0, seatH + 0.42, -0.08]);
  back.rotation.x = kind === 'shoulder' ? -0.05 : -0.12;
  pad(back, M, [0.42, 0.72, 0.09], [0, 0, 0], 'z');
  tube(root, M.frame, [0, 0.06, -0.2], [0, seatH + 0.8, -0.2], 0.08);
  tube(root, M.frame, [0, seatH + 0.8, -0.2], [0, 1.75, -0.66], 0.08);
  // Pivot arms.
  const py = kind === 'shoulder' ? 1.62 : 1.55;
  const arms: Group[] = [];
  for (const s of [-1, 1]) {
    const pv = hinge(root, [s * 0.3, py, -0.28]);
    disc(pv, M.alu, 0.05, 0.06, [0, 0, 0], 'x', 24);
    if (kind === 'pec') {
      tube(pv, M.frame, [0, 0, 0], [s * 0.22, -0.05, 0.4], 0.055);
      tube(pv, M.frame, [s * 0.22, -0.05, 0.4], [s * 0.22, -0.55, 0.42], 0.05);
      pad(pv, M, [0.06, 0.42, 0.12], [s * 0.22, -0.42, 0.46], 'z');
    } else if (kind === 'chest') {
      tube(pv, M.frame, [0, 0, 0], [s * 0.04, -0.3, 0.5], 0.055);
      handleGrip(pv, M, [s * 0.04, -0.3, 0.5], [s * 0.04, -0.52, 0.56]);
      handleGrip(pv, M, [s * 0.04, -0.3, 0.5], [s * 0.2, -0.34, 0.54]);
    } else {
      tube(pv, M.frame, [0, 0, 0], [s * 0.04, -0.12, 0.34], 0.055);
      handleGrip(pv, M, [s * 0.04, -0.12, 0.34], [s * 0.04, -0.32, 0.34]);
    }
    arms.push(pv);
  }
  pulley(root, M, [0, 1.78, -0.7], 'x');
  cable(root, M, [0, 1.75, -0.7], [0, st.topY, -0.7]);
  return (p: number) => {
    arms.forEach((a, i) => {
      if (kind === 'pec') a.rotation.y = (i === 0 ? -1 : 1) * p * 0.75;
      else a.rotation.x = -p * 0.35;
    });
    st.moving.position.y = p * 0.22;
  };
};

const builders: Record<string, Builder> = {
  chest_press_machine: (M, r) => pressStation(M, r, 'chest'),
  shoulder_press_machine: (M, r) => pressStation(M, r, 'shoulder'),
  pec_deck: (M, r) => pressStation(M, r, 'pec'),

  lat_pulldown: (M, root) => {
    base(root, M, -0.45, 0.45, -0.75, 0.55);
    const st = stack(root, M, 0, -0.68, 2.05, 14);
    tube(root, M.frame, [0, 2.02, -0.68], [0, 2.1, 0.32], 0.08);
    pulley(root, M, [0, 2.02, 0.3], 'x');
    pulley(root, M, [0, 2.03, -0.66], 'x');
    tube(root, M.frame, [0, 0.06, 0.25], [0, 1.0, 0.25], 0.08);
    seat(root, M, [0, 0, 0.32], 0.42, 0.36, 0.5);
    // Thigh roller pads.
    tube(root, M.frame, [0, 0.62, 0.22], [0, 0.78, 0.22], 0.06);
    roller(root, M, 0.5, 0.055, [0, 0.8, 0.22]);
    const bar = new Group();
    root.add(bar);
    const by = 1.55;
    rod(bar, M.chrome, [-0.42, by, 0.28], [0.42, by, 0.28], 0.013);
    for (const s of [-1, 1]) {
      rod(bar, M.chrome, [s * 0.42, by, 0.28], [s * 0.6, by - 0.12, 0.28], 0.013);
      rod(bar, M.grip, [s * 0.44, by - 0.015, 0.28], [s * 0.58, by - 0.11, 0.28], 0.018);
    }
    const c = cable(bar, M, [0, by, 0.28], [0, 1.97, 0.3]);
    cable(root, M, [0, 1.99, -0.64], [0, st.topY, -0.68]);
    return (p) => {
      bar.position.y = -p * 0.45;
      c.scale.y = 1;
      st.moving.position.y = p * 0.45;
    };
  },

  seated_cable_row: (M, root) => {
    const st = stack(root, M, 0, -0.95, 1.6, 12);
    tube(root, M.frame, [0, 0.06, -0.85], [0, 0.06, 1.05], 0.1);
    tube(root, M.frame, [0, 0.06, 1.05], [0, 0.42, 1.05], 0.08);
    pad(root, M, [0.34, 0.08, 0.7], [0, 0.45, 0.6]);
    tube(root, M.frame, [0, 0.1, 0.6], [0, 0.4, 0.6], 0.06);
    // Foot plate.
    const fp = hinge(root, [0, 0.25, -0.35]);
    fp.rotation.x = -0.35;
    box(fp, M.alu, [0.5, 0.36, 0.03], [0, 0, 0], 0.01);
    tube(root, M.frame, [0, 0.08, -0.33], [0, 0.18, -0.33], 0.06);
    pulley(root, M, [0, 0.22, -0.82], 'x');
    const h = new Group();
    root.add(h);
    rod(h, M.chrome, [-0.08, 0.6, 0.0], [0, 0.6, -0.08], 0.012);
    rod(h, M.chrome, [0.08, 0.6, 0.0], [0, 0.6, -0.08], 0.012);
    for (const s of [-1, 1]) rod(h, M.grip, [s * 0.08, 0.58, 0.0], [s * 0.08, 0.66, 0.0], 0.018);
    cable(h, M, [0, 0.6, -0.08], [0, 0.24, -0.78]);
    cable(root, M, [0, 0.24, -0.86], [0, st.topY, -0.95]);
    return (p) => {
      h.position.z = p * 0.3;
      st.moving.position.y = p * 0.3;
    };
  },

  assisted_pullup_machine: (M, root) => {
    base(root, M, -0.55, 0.55, -0.7, 0.45);
    const st = stack(root, M, 0, -0.62, 1.7, 12);
    for (const s of [-1, 1]) {
      tube(root, M.frame, [s * 0.5, 0.06, -0.35], [s * 0.5, 2.25, -0.35], 0.09);
      tube(root, M.frame, [s * 0.5, 2.25, -0.35], [s * 0.42, 2.25, 0.18], 0.07);
      handleGrip(root, M, [s * 0.42, 2.25, 0.18], [s * 0.42, 2.1, 0.22]);
      handleGrip(root, M, [s * 0.42, 2.2, 0.0], [s * 0.2, 2.2, 0.0]);
      // Steps.
      box(root, M.alu, [0.22, 0.03, 0.2], [s * 0.36, 0.45, -0.1], 0.006);
      tube(root, M.frame, [s * 0.5, 0.45, -0.1], [s * 0.28, 0.45, -0.1], 0.04);
    }
    tube(root, M.frame, [-0.5, 2.25, -0.35], [0.5, 2.25, -0.35], 0.07);
    const knee = hinge(root, [0, 0.55, -0.3]);
    tube(knee, M.frame, [0, 0, 0], [0, 0.32, 0.5], 0.07);
    pad(knee, M, [0.5, 0.08, 0.3], [0, 0.38, 0.52]);
    cable(root, M, [0, 1.73, -0.62], [0, st.topY, -0.62]);
    return (p) => {
      knee.rotation.x = -p * 0.35;
      st.moving.position.y = p * 0.25;
    };
  },

  leg_press: (M, root) => {
    // 45° plate-loaded sled.
    const a = Math.PI / 4;
    base(root, M, -0.45, 0.45, -1.1, 0.9, 0.09);
    const rail = hinge(root, [0, 0.1, 0.1]);
    rail.rotation.x = a;
    for (const s of [-1, 1]) {
      tube(rail, M.frame, [s * 0.32, 0, -0.1], [s * 0.32, 0, -1.7], 0.08);
      rod(rail, M.chrome, [s * 0.32, 0.06, -0.15], [s * 0.32, 0.06, -1.65], 0.014).rotation.x =
        Math.PI / 2;
    }
    tube(root, M.frame, [-0.32, 0.06, -1.05], [-0.32, 1.25, -1.05], 0.08);
    tube(root, M.frame, [0.32, 0.06, -1.05], [0.32, 1.25, -1.05], 0.08);
    tube(root, M.frame, [-0.32, 1.25, -1.05], [0.32, 1.25, -1.05], 0.08);
    const sled = new Group();
    rail.add(sled);
    box(sled, M.alu, [0.7, 0.03, 0.55], [0, 0.12, -0.75], 0.01);
    box(sled, M.frame, [0.72, 0.1, 0.6], [0, 0.06, -0.75], 0.012);
    box(sled, M.alu, [0.72, 0.6, 0.03], [0, 0.38, -0.47], 0.012);
    box(sled, M.rubber, [0.68, 0.56, 0.006], [0, 0.38, -0.453], 0.003);
    for (const s of [-1, 1]) {
      rod(sled, M.chrome, [s * 0.36, 0.06, -0.95], [s * 0.6, 0.06, -0.95], 0.025);
      plate(sled, M, 0.22, 0.045, [s * 0.47, 0.06, -0.95]);
      plate(sled, M, 0.22, 0.045, [s * 0.52, 0.06, -0.95]);
    }
    // Seat and back.
    pad(root, M, [0.5, 0.08, 0.4], [0, 0.42, 0.55]);
    const back = hinge(root, [0, 0.72, 0.82]);
    back.rotation.set(0.75, Math.PI, 0);
    pad(back, M, [0.5, 0.7, 0.09], [0, 0, 0], 'z');
    tube(root, M.frame, [0, 0.06, 0.55], [0, 0.38, 0.55], 0.08);
    tube(root, M.frame, [0, 0.06, 0.9], [0, 0.5, 0.95], 0.07);
    for (const s of [-1, 1]) handleGrip(root, M, [s * 0.3, 0.45, 0.5], [s * 0.3, 0.45, 0.72]);
    return (p) => {
      sled.position.z = p * 0.35;
    };
  },

  leg_extension: (M, root) => {
    base(root, M, -0.4, 0.4, -0.8, 0.45);
    const st = stack(root, M, 0, -0.72, 1.5, 11);
    seat(root, M, [0, 0, 0.05], 0.44, 0.42, 0.52);
    const back = hinge(root, [0, 0.95, -0.2]);
    back.rotation.x = -0.15;
    pad(back, M, [0.42, 0.62, 0.09], [0, 0, 0], 'z');
    tube(root, M.frame, [0, 0.06, -0.3], [0, 0.8, -0.3], 0.08);
    for (const s of [-1, 1]) handleGrip(root, M, [s * 0.28, 0.5, 0.0], [s * 0.28, 0.5, 0.2]);
    tube(root, M.frame, [0.3, 0.06, 0.3], [0.3, 0.55, 0.3], 0.07);
    const arm = hinge(root, [0.3, 0.55, 0.3]);
    disc(arm, M.alu, 0.055, 0.06, [0, 0, 0], 'x', 24);
    tube(arm, M.frame, [-0.04, 0, 0], [-0.04, -0.38, 0.1], 0.055);
    tube(arm, M.frame, [-0.04, -0.38, 0.1], [-0.3, -0.38, 0.1], 0.04);
    roller(arm, M, 0.36, 0.06, [-0.3, -0.38, 0.1]);
    roller(root, M, 0.36, 0.055, [0, 0.62, 0.3]);
    cable(root, M, [0, 1.47, -0.72], [0, st.topY, -0.72]);
    pulley(root, M, [0, 1.48, -0.72], 'x');
    return (p) => {
      arm.rotation.x = -p * 1.1;
      st.moving.position.y = p * 0.3;
    };
  },

  leg_curl: (M, root) => {
    // Lying leg curl.
    base(root, M, -0.3, 0.3, -0.75, 0.8);
    const benchG = hinge(root, [0, 0.72, 0]);
    pad(benchG, M, [0.36, 0.09, 0.85], [0, 0, -0.25]);
    const hip = hinge(benchG, [0, 0.03, 0.22]);
    hip.rotation.x = -0.25;
    pad(hip, M, [0.36, 0.09, 0.38], [0, 0, 0.15]);
    tube(root, M.frame, [0, 0.06, -0.35], [0, 0.68, -0.35], 0.08);
    tube(root, M.frame, [0, 0.06, 0.45], [0, 0.68, 0.45], 0.08);
    for (const s of [-1, 1]) handleGrip(root, M, [s * 0.24, 0.62, -0.6], [s * 0.24, 0.78, -0.62]);
    const arm = hinge(root, [0.24, 0.82, 0.62]);
    disc(arm, M.alu, 0.05, 0.06, [0, 0, 0], 'x', 24);
    tube(arm, M.frame, [0, 0, 0], [0, 0.04, 0.32], 0.05);
    tube(arm, M.frame, [0, 0.04, 0.32], [-0.24, 0.04, 0.32], 0.04);
    roller(arm, M, 0.34, 0.055, [-0.24, 0.04, 0.32]);
    tube(root, M.frame, [0.3, 0.06, 0.62], [0.3, 0.82, 0.62], 0.07);
    const st = stack(root, M, 0.75, 0.1, 1.35, 10);
    st.group.rotation.y = -Math.PI / 2;
    return (p) => {
      arm.rotation.x = -p * 1.3;
      st.moving.position.y = p * 0.25;
    };
  },

  hack_squat: (M, root) => {
    const a = 0.85;
    base(root, M, -0.5, 0.5, -0.9, 0.9, 0.09);
    box(root, M.alu, [0.8, 0.04, 0.55], [0, 0.12, 0.55], 0.01);
    const rail = hinge(root, [0, 0.12, 0.35]);
    rail.rotation.x = a;
    for (const s of [-1, 1]) {
      tube(rail, M.frame, [s * 0.3, 0, 0], [s * 0.3, 0, -1.9], 0.08);
      rod(rail, M.chrome, [s * 0.3, 0.07, -0.05], [s * 0.3, 0.07, -1.85], 0.015).rotation.x =
        Math.PI / 2;
    }
    tube(root, M.frame, [-0.3, 0.06, -0.85], [-0.3, 1.38, -0.85], 0.08);
    tube(root, M.frame, [0.3, 0.06, -0.85], [0.3, 1.38, -0.85], 0.08);
    const car = new Group();
    rail.add(car);
    pad(car, M, [0.42, 0.09, 0.8], [0, 0.16, -0.9]);
    for (const s of [-1, 1]) {
      pad(car, M, [0.12, 0.14, 0.24], [s * 0.15, 0.28, -1.32]);
      handleGrip(car, M, [s * 0.3, 0.28, -1.2], [s * 0.3, 0.4, -1.2]);
      rod(car, M.chrome, [s * 0.32, 0.1, -1.15], [s * 0.6, 0.1, -1.15], 0.025);
      plate(car, M, 0.22, 0.045, [s * 0.48, 0.1, -1.15]);
    }
    return (p) => {
      car.position.z = p * 0.4;
    };
  },

  calf_raise_machine: (M, root) => {
    base(root, M, -0.45, 0.45, -0.75, 0.45);
    const st = stack(root, M, 0, -0.66, 1.9, 13);
    box(root, M.rubber, [0.55, 0.09, 0.22], [0, 0.1, 0.25], 0.02);
    for (const s of [-1, 1]) tube(root, M.frame, [s * 0.4, 0.06, -0.2], [s * 0.4, 1.9, -0.2], 0.08);
    const yoke = new Group();
    root.add(yoke);
    tube(yoke, M.frame, [-0.4, 1.45, -0.2], [0.4, 1.45, -0.2], 0.07);
    for (const s of [-1, 1]) {
      tube(yoke, M.frame, [s * 0.15, 1.45, -0.2], [s * 0.15, 1.45, 0.18], 0.06);
      pad(yoke, M, [0.14, 0.1, 0.28], [s * 0.15, 1.38, 0.2]);
      handleGrip(yoke, M, [s * 0.32, 1.45, -0.2], [s * 0.32, 1.45, 0.15]);
    }
    cable(root, M, [0, 1.87, -0.66], [0, st.topY, -0.66]);
    return (p) => {
      yoke.position.y = p * 0.1;
      st.moving.position.y = p * 0.1;
    };
  },

  smith_machine: (M, root) => {
    base(root, M, -1.05, 1.05, -0.5, 0.5, 0.09);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1])
        tube(root, M.frame, [sx * 1.0, 0.06, sz * 0.45], [sx * 1.0, 2.25, sz * 0.45], 0.085);
      tube(root, M.frame, [sx * 1.0, 2.25, -0.45], [sx * 1.0, 2.25, 0.45], 0.085);
      tube(root, M.frame, [sx * 1.0, 2.25, -0.45], [sx * 0.85, 2.25, -0.45], 0.06);
      tube(root, M.frame, [sx * 1.0, 0.1, 0], [sx * 0.86, 0.1, 0], 0.06);
      tube(root, M.frame, [sx * 1.0, 2.15, 0], [sx * 0.86, 2.15, 0], 0.06);
      rod(root, M.chrome, [sx * 0.86, 0.1, 0], [sx * 0.86, 2.15, 0], 0.016);
      // Safety stops.
      tube(root, M.alu, [sx * 0.86, 0.55, -0.2], [sx * 0.86, 0.55, 0.2], 0.05);
    }
    tube(root, M.frame, [-1, 2.25, 0.45], [1, 2.25, 0.45], 0.085);
    tube(root, M.frame, [-1, 2.25, -0.45], [1, 2.25, -0.45], 0.085);
    const bar = new Group();
    root.add(bar);
    const y = 1.3;
    rod(bar, M.chrome, [-1.12, y, 0], [1.12, y, 0], 0.014);
    for (const s of [-1, 1]) {
      box(bar, M.frame, [0.07, 0.12, 0.07], [s * 0.86, y, 0], 0.01);
      disc(bar, M.accent, 0.012, 0.04, [s * 0.86, y + 0.07, 0.04], 'z', 16);
      rod(bar, M.chrome, [s * 0.92, y, 0], [s * 1.2, y, 0], 0.025);
      plate(bar, M, 0.225, 0.05, [s * 0.96, y, 0]);
    }
    return (p) => {
      bar.position.y = -p * 0.45;
    };
  },

  cable_crossover: (M, root) => {
    const towers: { carriage: Group; st: ReturnType<typeof stack> }[] = [];
    for (const s of [-1, 1]) {
      const st = stack(root, M, s * 1.25, -0.1, 2.2, 15);
      st.group.rotation.y = (-s * Math.PI) / 2;
      // Adjustable pulley column.
      const cx = s * 1.0;
      rod(root, M.alu, [cx, 0.1, 0.12], [cx, 2.1, 0.12], 0.03, 24);
      const carriage = hinge(root, [cx, 1.2, 0.12]);
      box(carriage, M.frame, [0.1, 0.16, 0.1], [0, 0, 0], 0.015);
      disc(carriage, M.accent, 0.014, 0.04, [s * -0.06, 0, 0], 'x', 16);
      pulley(carriage, M, [-s * 0.07, -0.05, 0.08], 'z', 0.045);
      towers.push({ carriage, st });
    }
    tube(root, M.frame, [-1.25, 2.22, -0.1], [1.25, 2.22, -0.1], 0.09);
    tube(root, M.frame, [-1.25, 2.22, 0.12], [1.25, 2.22, 0.12], 0.07);
    handleGrip(root, M, [-0.45, 2.15, 0.12], [0.45, 2.15, 0.12], 0.018);
    const handles: Group[] = [];
    for (const s of [-1, 1]) {
      const h = new Group();
      root.add(h);
      const hx = s * 0.75;
      cable(h, M, [hx, 1.05, 0.32], [s * 0.93, 1.13, 0.2]);
      rod(h, M.chrome, [hx - 0.06, 1.0, 0.32], [hx, 1.05, 0.32], 0.007);
      rod(h, M.chrome, [hx + 0.06, 1.0, 0.32], [hx, 1.05, 0.32], 0.007);
      rod(h, M.grip, [hx - 0.06, 0.98, 0.32], [hx + 0.06, 0.98, 0.32], 0.016);
      handles.push(h);
    }
    return (p) => {
      handles.forEach((h, i) => {
        h.position.x = (i === 0 ? 1 : -1) * p * 0.35;
        h.position.z = p * 0.15;
      });
      towers.forEach((t) => (t.st.moving.position.y = p * 0.3));
    };
  },

  /* ---- free weights ---- */

  dumbbells: (M, root) => {
    for (const s of [-1, 1]) {
      tube(root, M.frame, [s * 0.72, 0.03, -0.25], [s * 0.72, 0.03, 0.25], 0.06);
      tube(root, M.frame, [s * 0.72, 0.03, 0.0], [s * 0.72, 0.8, -0.1], 0.07);
      tube(root, M.frame, [s * 0.72, 0.42, 0.18], [s * 0.72, 0.42, -0.3], 0.05);
      tube(root, M.frame, [s * 0.72, 0.78, 0.08], [s * 0.72, 0.78, -0.25], 0.05);
    }
    const shelf = (y: number, z: number) => {
      tube(root, M.frame, [-0.72, y, z - 0.07], [0.72, y, z - 0.07], 0.04);
      tube(root, M.frame, [-0.72, y, z + 0.07], [0.72, y, z + 0.07], 0.04);
    };
    shelf(0.44, 0.05);
    shelf(0.8, -0.1);
    const db = (x: number, y: number, z: number, r: number) => {
      const g = new Group();
      g.position.set(x, y + r, z);
      root.add(g);
      const hl = 0.13;
      handleGrip(g, M, [0, 0, -hl / 2 - 0.01], [0, 0, hl / 2 + 0.01], 0.016);
      for (const s of [-1, 1]) {
        const head = disc(g, M.rubber, r, r * 0.9, [0, 0, s * (hl / 2 + (r * 0.9) / 2)], 'z', 6);
        head.rotation.y = 0;
        head.rotation.x = Math.PI / 2;
        disc(g, M.chrome, r * 0.55, 0.004, [0, 0, s * (hl / 2 + r * 0.9 + 0.002)], 'z', 24);
      }
      g.rotation.y = 0;
    };
    const sizes = [0.045, 0.05, 0.055, 0.06, 0.065];
    sizes.forEach((r, i) => {
      const x = -0.6 + i * 0.3;
      db(x - 0.06, 0.46, 0.05, r);
      db(x + 0.06, 0.46, 0.05, r);
      db(x, 0.82, -0.1, r * 0.75);
    });
  },

  barbell: (M, root) => {
    const y = 0.225;
    rod(root, M.steel, [-0.66, y, 0], [0.66, y, 0], 0.014, 24);
    for (const s of [-1, 1]) {
      rod(root, M.chrome, [s * 0.66, y, 0], [s * 0.7, y, 0], 0.025);
      disc(root, M.chrome, 0.04, 0.02, [s * 0.67, y, 0], 'x', 24);
      rod(root, M.chrome, [s * 0.7, y, 0], [s * 1.08, y, 0], 0.025);
      plate(root, M, 0.225, 0.065, [s * 0.75, y, 0]);
      plate(root, M, 0.225, 0.065, [s * 0.82, y, 0]);
      plate(root, M, 0.16, 0.03, [s * 0.87, y, 0], true);
      disc(root, M.accent, 0.04, 0.025, [s * 0.9, y, 0], 'x', 24);
    }
  },

  ez_bar: (M, root) => {
    const y = 0.17;
    const pts: V3[] = [
      [-0.62, y, 0],
      [-0.3, y, 0],
      [-0.22, y, 0.05],
      [-0.14, y, 0],
      [-0.06, y, 0.05],
      [0.06, y, 0.05],
      [0.14, y, 0],
      [0.22, y, 0.05],
      [0.3, y, 0],
      [0.62, y, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) rod(root, M.chrome, pts[i]!, pts[i + 1]!, 0.013);
    for (const p of pts.slice(1, -1)) mesh(new SphereGeometry(0.013, 16, 12), M.chrome, root, p);
    for (const s of [-1, 1]) {
      rod(root, M.chrome, [s * 0.62, y, 0], [s * 0.85, y, 0], 0.024);
      plate(root, M, 0.17, 0.05, [s * 0.66, y, 0]);
      plate(root, M, 0.12, 0.03, [s * 0.71, y, 0], true);
      disc(root, M.accent, 0.035, 0.022, [s * 0.74, y, 0], 'x', 24);
    }
  },

  kettlebell: (M, root) => {
    const kb = (x: number, z: number, s: number, m: Material) => {
      const g = new Group();
      g.position.set(x, 0, z);
      g.scale.setScalar(s);
      root.add(g);
      const body = mesh(new SphereGeometry(0.11, 48, 32), m, g, [0, 0.11, 0]);
      body.scale.set(1, 0.95, 1);
      disc(g, m, 0.07, 0.02, [0, 0.01, 0], 'y', 32);
      const handle = mesh(new TorusGeometry(0.07, 0.016, 16, 48, Math.PI), M.steel, g, [0, 0.2, 0]);
      handle.scale.set(1, 1.1, 1);
      for (const sx of [-1, 1]) rod(g, M.steel, [sx * 0.07, 0.2, 0], [sx * 0.065, 0.16, 0], 0.017);
    };
    kb(-0.26, 0, 0.85, M.steel);
    kb(0.02, 0.05, 1, M.rubber);
    kb(0.3, -0.04, 1.15, M.steel);
  },

  flat_bench: (M, root) => {
    pad(root, M, [0.3, 0.09, 1.2], [0, 0.44, 0]);
    tube(root, M.frame, [0, 0.36, -0.5], [0, 0.36, 0.5], 0.07);
    for (const s of [-1, 1]) {
      tube(root, M.frame, [0, 0.36, s * 0.45], [0, 0.04, s * 0.5], 0.07);
      tube(root, M.frame, [-0.24, 0.04, s * 0.5], [0.24, 0.04, s * 0.5], 0.07);
      for (const x of [-0.24, 0.24])
        box(root, M.rubber, [0.08, 0.02, 0.08], [x, 0.01, s * 0.5], 0.005);
    }
  },

  adjustable_bench: (M, root) => {
    tube(root, M.frame, [0, 0.07, -0.65], [0, 0.07, 0.55], 0.08);
    for (const z of [-0.65, 0.55]) tube(root, M.frame, [-0.26, 0.04, z], [0.26, 0.04, z], 0.07);
    for (const s of [-1, 1]) disc(root, M.rubber, 0.045, 0.035, [s * 0.29, 0.045, -0.65], 'x', 24);
    tube(root, M.frame, [0, 0.07, 0.05], [0, 0.4, 0.05], 0.07);
    pad(root, M, [0.3, 0.08, 0.36], [0, 0.45, 0.25]);
    const back = hinge(root, [0, 0.47, 0.03]);
    back.rotation.x = 0.7;
    pad(back, M, [0.3, 0.08, 0.82], [0, 0, -0.41]);
    tube(back, M.frame, [0, -0.06, -0.05], [0, -0.06, -0.75], 0.06);
    // Ladder.
    tube(root, M.frame, [0, 0.11, -0.25], [0, 0.42, -0.42], 0.05);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      rod(
        root,
        M.chrome,
        [-0.04, 0.12 + t * 0.3, -0.26 - t * 0.16],
        [0.04, 0.12 + t * 0.3, -0.26 - t * 0.16],
        0.01,
      );
    }
    disc(root, M.accent, 0.022, 0.04, [0.05, 0.3, 0.05], 'x', 20);
    handleGrip(root, M, [-0.1, 0.07, 0.62], [0.1, 0.07, 0.62]);
  },

  squat_rack: (M, root) => {
    const W = 0.58;
    const D = 0.62;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        tube(root, M.frame, [sx * W, 0.04, sz * D], [sx * W, 2.25, sz * D], 0.075);
        // Hole strip.
        box(root, M.alu, [0.012, 1.9, 0.02], [sx * W, 1.1, sz * D + sz * 0.032], 0.003);
      }
      tube(root, M.frame, [sx * W, 0.04, -D], [sx * W, 0.04, D], 0.075);
      tube(root, M.frame, [sx * W, 2.25, -D], [sx * W, 2.25, D], 0.075);
      // J-hook and safety arm.
      box(root, M.frame, [0.07, 0.1, 0.1], [sx * W, 1.38, D + 0.07], 0.01);
      box(root, M.rubber, [0.06, 0.02, 0.08], [sx * W, 1.34, D + 0.1], 0.005);
      tube(root, M.alu, [sx * W, 0.7, -D], [sx * W, 0.7, D + 0.25], 0.05);
    }
    for (const sz of [-1, 1]) tube(root, M.frame, [-W, 2.25, sz * D], [W, 2.25, sz * D], 0.075);
    tube(root, M.frame, [-W, 0.04, -D], [W, 0.04, -D], 0.075);
    handleGrip(root, M, [-W, 2.18, D], [W, 2.18, D], 0.016);
    box(root, M.rubber, [1.1, 0.02, 1.2], [0, 0.01, 0], 0.005);
    const y = 1.42;
    rod(root, M.steel, [-0.66, y, D + 0.09], [0.66, y, D + 0.09], 0.014);
    for (const s of [-1, 1]) {
      rod(root, M.chrome, [s * 0.66, y, D + 0.09], [s * 1.08, y, D + 0.09], 0.025);
      plate(root, M, 0.225, 0.065, [s * 0.74, y, D + 0.09]);
      plate(root, M, 0.16, 0.03, [s * 0.8, y, D + 0.09], true);
    }
  },

  /* ---- bodyweight ---- */

  pullup_bar: (M, root) => {
    for (const s of [-1, 1]) {
      tube(root, M.frame, [s * 0.5, 0.04, -0.55], [s * 0.5, 0.04, 0.55], 0.08);
      tube(root, M.frame, [s * 0.5, 0.04, -0.1], [s * 0.5, 2.3, -0.1], 0.08);
      tube(root, M.frame, [s * 0.5, 0.04, 0.35], [s * 0.5, 1.2, -0.1], 0.06);
      tube(root, M.frame, [s * 0.5, 2.3, -0.1], [s * 0.5, 2.3, 0.3], 0.07);
      handleGrip(root, M, [s * 0.5, 2.3, 0.3], [s * 0.36, 2.24, 0.5]);
      for (const z of [-0.55, 0.55])
        box(root, M.rubber, [0.1, 0.02, 0.1], [s * 0.5, 0.01, z], 0.005);
    }
    handleGrip(root, M, [-0.5, 2.3, 0.15], [0.5, 2.3, 0.15], 0.018);
    tube(root, M.frame, [-0.5, 2.3, -0.1], [0.5, 2.3, -0.1], 0.07);
    tube(root, M.frame, [-0.5, 0.6, -0.1], [0.5, 0.6, -0.1], 0.06);
  },

  dip_station: (M, root) => {
    for (const s of [-1, 1]) {
      tube(root, M.frame, [s * 0.32, 0.04, -0.5], [s * 0.32, 0.04, 0.5], 0.08);
      tube(root, M.frame, [s * 0.32, 0.04, -0.35], [s * 0.3, 1.2, -0.3], 0.07);
      tube(root, M.frame, [s * 0.32, 0.04, 0.35], [s * 0.3, 1.2, 0.3], 0.07);
      handleGrip(root, M, [s * 0.3, 1.22, -0.4], [s * 0.3, 1.22, 0.45], 0.02);
      for (const z of [-0.5, 0.5])
        box(root, M.rubber, [0.1, 0.02, 0.1], [s * 0.32, 0.01, z], 0.005);
    }
    tube(root, M.frame, [-0.32, 0.04, -0.5], [0.32, 0.04, -0.5], 0.06);
    tube(root, M.frame, [-0.3, 0.7, -0.33], [0.3, 0.7, -0.33], 0.06);
    pad(root, M, [0.4, 0.06, 0.18], [0, 0.42, -0.42]);
  },

  /* ---- cardio ---- */

  treadmill: (M, root) => {
    // Deck.
    box(root, M.frame, [0.82, 0.16, 1.85], [0, 0.12, 0.1], 0.04);
    box(root, M.rubber, [0.56, 0.02, 1.7], [0, 0.205, 0.12], 0.008);
    for (const s of [-1, 1]) box(root, M.alu, [0.12, 0.025, 1.75], [s * 0.35, 0.21, 0.1], 0.008);
    // Rollers visible at the ends.
    const rear = disc(root, M.chrome, 0.04, 0.58, [0, 0.16, 1.0], 'x', 24);
    // Motor hood.
    box(root, M.plastic, [0.86, 0.26, 0.38], [0, 0.17, -0.92], 0.08);
    // Uprights, console, handrails.
    for (const s of [-1, 1]) {
      tube(root, M.alu, [s * 0.38, 0.25, -0.82], [s * 0.38, 1.3, -0.62], 0.07);
      tube(root, M.frame, [s * 0.38, 1.05, -0.6], [s * 0.38, 1.05, -0.2], 0.045);
      rod(root, M.grip, [s * 0.38, 1.05, -0.55], [s * 0.38, 1.05, -0.28], 0.024);
    }
    const con = hinge(root, [0, 1.36, -0.6]);
    con.rotation.x = -0.5;
    box(con, M.plastic, [0.8, 0.36, 0.08], [0, 0, 0], 0.03);
    box(con, M.screen, [0.42, 0.22, 0.01], [0, 0.02, 0.041], 0.006);
    handleGrip(root, M, [-0.3, 1.2, -0.48], [0.3, 1.2, -0.48], 0.02);
    // Belt slats give a sense of motion.
    const belt = new Group();
    root.add(belt);
    const slats: Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      slats.push(box(belt, M.cable, [0.55, 0.004, 0.012], [0, 0.217, -0.7 + i * 0.14], 0.002));
    }
    return (p) => {
      // p here is a running clock, not a rep phase.
      const off = (p * 0.14 * 6) % 0.14;
      slats.forEach((s, i) => (s.position.z = -0.7 + i * 0.14 + off));
      rear.rotation.x = p * 10;
    };
  },

  stationary_bike: (M, root) => {
    tube(root, M.frame, [0, 0.05, -0.45], [0, 0.05, 0.55], 0.08);
    for (const z of [-0.45, 0.55]) tube(root, M.frame, [-0.26, 0.04, z], [0.26, 0.04, z], 0.07);
    // Flywheel shroud and wheel.
    const fw = disc(root, M.chrome, 0.24, 0.04, [0, 0.38, 0.32], 'x', 64);
    disc(root, M.plastic, 0.27, 0.025, [0.045, 0.38, 0.32], 'x', 64);
    disc(root, M.plastic, 0.27, 0.025, [-0.045, 0.38, 0.32], 'x', 64);
    disc(root, M.accent, 0.04, 0.12, [0, 0.38, 0.32], 'x', 24);
    // Main frame.
    tube(root, M.frame, [0, 0.08, 0.3], [0, 0.95, 0.38], 0.08);
    tube(root, M.frame, [0, 0.08, -0.35], [0, 0.78, -0.22], 0.08);
    tube(root, M.frame, [0, 0.4, 0.0], [0, 0.4, 0.32], 0.06);
    tube(root, M.frame, [0, 0.4, 0.0], [0, 0.6, -0.27], 0.06);
    // Seat post + saddle.
    tube(root, M.alu, [0, 0.72, -0.24], [0, 0.98, -0.28], 0.05);
    const saddle = mesh(new SphereGeometry(0.1, 32, 16), M.pad, root, [0, 1.02, -0.3]);
    saddle.scale.set(1.1, 0.35, 1.6);
    // Bars.
    tube(root, M.alu, [0, 0.92, 0.38], [0, 1.12, 0.36], 0.05);
    rod(root, M.grip, [-0.24, 1.14, 0.36], [0.24, 1.14, 0.36], 0.02);
    for (const s of [-1, 1])
      rod(root, M.grip, [s * 0.24, 1.14, 0.36], [s * 0.22, 1.18, 0.55], 0.02);
    const con = hinge(root, [0, 1.25, 0.42]);
    con.rotation.x = -0.6;
    box(con, M.plastic, [0.2, 0.13, 0.04], [0, 0, 0], 0.015);
    box(con, M.screen, [0.14, 0.08, 0.005], [0, 0, 0.021], 0.003);
    // Crank and pedals.
    const crank = hinge(root, [0, 0.4, 0.02]);
    disc(crank, M.chrome, 0.09, 0.012, [0.06, 0, 0], 'x', 32);
    const pedals: Group[] = [];
    for (const s of [-1, 1]) {
      tube(crank, M.alu, [s * 0.08, 0, 0], [s * 0.08, s * 0.17, 0], 0.03);
      const pd = hinge(crank, [s * 0.14, s * 0.17, 0]);
      box(pd, M.rubber, [0.1, 0.025, 0.12], [0, 0, 0], 0.008);
      pedals.push(pd);
    }
    return (p) => {
      crank.rotation.x = p * 4;
      pedals.forEach((pd) => (pd.rotation.x = -p * 4));
      fw.rotation.x = p * 12;
    };
  },

  elliptical: (M, root) => {
    tube(root, M.frame, [0, 0.06, -0.9], [0, 0.06, 0.8], 0.1);
    for (const z of [-0.9, 0.8]) tube(root, M.frame, [-0.3, 0.04, z], [0.3, 0.04, z], 0.08);
    box(root, M.plastic, [0.3, 0.6, 0.55], [0, 0.4, -0.72], 0.12);
    disc(root, M.alu, 0.2, 0.31, [0, 0.42, -0.72], 'x', 48);
    tube(root, M.frame, [0, 0.06, 0.55], [0, 1.4, 0.55], 0.09);
    const con = hinge(root, [0, 1.42, 0.5]);
    con.rotation.x = -0.4;
    box(con, M.plastic, [0.32, 0.2, 0.05], [0, 0, 0], 0.02);
    box(con, M.screen, [0.22, 0.12, 0.006], [0, 0, 0.026], 0.004);
    const parts: { arm: Group; foot: Group; s: number }[] = [];
    for (const s of [-1, 1]) {
      const arm = hinge(root, [s * 0.12, 1.0, 0.55]);
      tube(arm, M.alu, [0, 0, 0], [0, 0.65, -0.12], 0.045);
      rod(arm, M.grip, [0, 0.45, -0.08], [0, 0.65, -0.12], 0.024);
      tube(arm, M.frame, [0, 0, 0], [0, -0.75, 0.0], 0.045);
      const foot = new Group();
      root.add(foot);
      tube(foot, M.alu, [s * 0.14, 0.3, 0.5], [s * 0.14, 0.42, -0.68], 0.05);
      box(foot, M.rubber, [0.14, 0.04, 0.36], [s * 0.14, 0.4, 0.05], 0.012);
      parts.push({ arm, foot, s });
    }
    return (p) => {
      const t = p * Math.PI * 2;
      parts.forEach(({ arm, foot, s }) => {
        arm.rotation.x = Math.sin(t + (s > 0 ? Math.PI : 0)) * 0.22;
        foot.position.z = Math.sin(t + (s > 0 ? Math.PI : 0)) * 0.12;
        foot.position.y = Math.cos(t + (s > 0 ? Math.PI : 0)) * 0.05;
      });
    };
  },

  rowing_machine: (M, root) => {
    // Monorail.
    tube(root, M.alu, [0, 0.38, -0.95], [0, 0.32, 1.25], 0.09);
    tube(root, M.frame, [-0.28, 0.04, 1.25], [0.28, 0.04, 1.25], 0.07);
    tube(root, M.frame, [0, 0.04, 1.25], [0, 0.3, 1.25], 0.06);
    // Flywheel cage.
    const fan = disc(root, M.plastic, 0.27, 0.22, [0, 0.42, -1.12], 'x', 48);
    disc(root, M.alu, 0.29, 0.02, [0.12, 0.42, -1.12], 'x', 48);
    disc(root, M.alu, 0.29, 0.02, [-0.12, 0.42, -1.12], 'x', 48);
    disc(root, M.accent, 0.04, 0.26, [0, 0.42, -1.12], 'x', 24);
    tube(root, M.frame, [-0.28, 0.04, -1.1], [0.28, 0.04, -1.1], 0.07);
    tube(root, M.frame, [0, 0.04, -1.1], [0, 0.2, -1.1], 0.06);
    // Footrests.
    for (const s of [-1, 1]) {
      const f = hinge(root, [s * 0.13, 0.42, -0.72]);
      f.rotation.x = -0.75;
      box(f, M.plastic, [0.12, 0.28, 0.03], [0, 0, 0], 0.012);
      box(f, M.rubber, [0.1, 0.03, 0.05], [0, 0.05, 0.02], 0.008);
    }
    // Console arm.
    tube(root, M.frame, [0, 0.42, -0.95], [0, 0.95, -0.8], 0.04);
    const con = hinge(root, [0, 0.97, -0.78]);
    con.rotation.x = 0.4;
    box(con, M.plastic, [0.2, 0.16, 0.04], [0, 0, 0], 0.015);
    box(con, M.screen, [0.15, 0.11, 0.005], [0, 0, 0.021], 0.003);
    // Seat and handle.
    const seatG = new Group();
    root.add(seatG);
    pad(seatG, M, [0.32, 0.06, 0.28], [0, 0.47, 0.5]);
    box(seatG, M.frame, [0.14, 0.05, 0.2], [0, 0.42, 0.5], 0.01);
    const handle = new Group();
    root.add(handle);
    rod(handle, M.grip, [-0.24, 0.6, -0.84], [0.24, 0.6, -0.84], 0.016);
    const strap = cable(handle, M, [0, 0.6, -0.84], [0, 0.45, -0.95]);
    return (p) => {
      const drive = Math.max(0, Math.sin(p * Math.PI * 2));
      seatG.position.z = -drive * 0.0 + (1 - drive) * -0.35;
      handle.position.z = drive * 0.75;
      strap.scale.y = 1 + drive * 5;
      strap.position.z = -0.9 + drive * 0.37;
      fan.rotation.x = p * 14;
    };
  },
};

/** Machines whose rep() takes a running clock instead of a 0..1 rep phase. */
export const CONTINUOUS = new Set(['treadmill', 'stationary_bike', 'elliptical', 'rowing_machine']);

const FALLBACK: Record<string, string> = {
  machine: 'chest_press_machine',
  free_weight: 'dumbbells',
  bodyweight: 'pullup_bar',
  cardio: 'treadmill',
};

export function hasMachine(id: string) {
  return id in builders;
}

export function buildMachine(id: string, category = 'machine'): Built {
  const root = new Group();
  const M = makeMaterials();
  const b = builders[id] ?? builders[FALLBACK[category] ?? 'chest_press_machine']!;
  const rep = b(M, root) ?? undefined;
  rep?.(0);
  return { root, rep };
}
