/**
 * Realistic human body for the exercise demos.
 *
 * public/models/human.glb is built offline by assets-pipeline/human/build_human.py from
 * MakeHuman's CC0 base mesh: one smooth skinned mesh (no joint seams), vertex-coloured skin,
 * shorts and shoes, and 16 baked muscle-region weights. Its joints are fitted to the procedural
 * rig in rig.ts, so the existing poses drive it: the invisible rig still solves every pose (and
 * keeps props working), then this module copies the result onto the body's bones. Arms and
 * legs are re-solved with two-bone IK from the body's own shoulders and hips, spine and neck
 * bends are spread over the body's vertebrae, and fingers curl around whatever is held.
 *
 * The file is parsed here directly (it has a fixed, known layout), which avoids pulling
 * GLTFLoader into the demo chunk.
 */
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Group,
  Matrix4,
  MeshPhysicalMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Vector3,
  Vector4,
  type Object3D,
} from 'three';
import { D, solve, type Figure, type Pose } from './rig.ts';

type Accessor = { bufferView: number; componentType: number; count: number; type: string };
type Node = {
  name: string;
  translation?: number[];
  children?: number[];
  extras?: { tail: number[] };
};
type Gltf = {
  nodes: Node[];
  accessors: Accessor[];
  bufferViews: { byteOffset: number; byteLength: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  skins: { joints: number[]; inverseBindMatrices: number }[];
  extras: { muscles: string[]; zones: Zones; posScale: number };
};

/** Rest-pose heights (m) of clothing edges; the shader draws them per pixel. */
export type Zones = {
  hem: number;
  bandLo: number;
  bandHi: number;
  sockLo: number;
  sockHi: number;
  shoe: number;
  sole: number;
  maxX: number;
};

export type HumanAsset = {
  geometry: BufferGeometry;
  nodes: Node[];
  joints: number[];
  ibm: Float32Array;
  muscles: string[];
  zones: Zones;
  /** Metres per unit of the normalised int16 positions. */
  scale: number;
};

const SIZE: Record<string, number> = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 };

export function parseHuman(buf: ArrayBuffer): HumanAsset {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a glb');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen))) as Gltf;
  const bin = 20 + jsonLen + 8;
  const read = (i: number) => {
    const a = json.accessors[i]!;
    const v = json.bufferViews[a.bufferView]!;
    const n = a.count * SIZE[a.type]!;
    const off = bin + v.byteOffset;
    if (a.componentType === 5126) return new Float32Array(buf, off, n);
    if (a.componentType === 5123) return new Uint16Array(buf, off, n);
    if (a.componentType === 5122) return new Int16Array(buf, off, n);
    if (a.componentType === 5120) return new Int8Array(buf, off, n);
    return new Uint8Array(buf, off, n);
  };
  const prim = json.meshes[0]!.primitives[0]!;
  const at = prim.attributes;
  const g = new BufferGeometry();
  // Positions are int16 over ±posScale metres (undone by the skin's bind matrix), normals int8.
  g.setAttribute('position', new BufferAttribute(read(at.POSITION!), 3, true));
  g.setAttribute('normal', new BufferAttribute(read(at.NORMAL!), 3, true));
  g.setAttribute('color', new BufferAttribute(read(at.COLOR_0!), 3, true));
  g.setAttribute('skinIndex', new BufferAttribute(read(at.JOINTS_0!), 4));
  g.setAttribute('skinWeight', new BufferAttribute(read(at.WEIGHTS_0!), 4, true));
  // Two strongest muscle regions per vertex: (index, weight 0–255, index, weight).
  g.setAttribute('muscle', new BufferAttribute(read(at._MUSCLE!), 4));
  g.setIndex(new BufferAttribute(read(prim.indices), 1));
  g.computeBoundingSphere();
  const scale = json.extras.posScale;
  const skin = json.skins[0]!;
  return {
    geometry: g,
    nodes: json.nodes,
    joints: skin.joints,
    ibm: read(skin.inverseBindMatrices) as Float32Array,
    muscles: json.extras.muscles,
    zones: json.extras.zones,
    scale,
  };
}

let cached: Promise<HumanAsset> | null = null;
export function loadHuman(url: string): Promise<HumanAsset> {
  cached ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`human model ${r.status}`);
      return r.arrayBuffer();
    })
    .then(parseHuman)
    .catch((e: unknown) => {
      cached = null;
      throw e;
    });
  return cached;
}

/* ---------- muscle tint ---------- */

export type BodyMaterial = MeshPhysicalMaterial & {
  /** Per-region intensity 0..1 (REGIONS order). */
  setHeat: (v: number[]) => void;
  /** 0..1 strength of the red overlay, for a slow pulse. */
  setPulse: (v: number) => void;
};

export function bodyMaterial(asset: Pick<HumanAsset, 'zones' | 'scale'>): BodyMaterial {
  const z = asset.zones;
  const k = 1 / asset.scale; // the shader sees normalised rest positions
  const m = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0,
    sheen: 0.35,
    sheenRoughness: 0.7,
    sheenColor: 0xffc9a8,
  }) as BodyMaterial;
  const heat = new Float32Array(16);
  const pulse = { value: 0.9 };
  m.setHeat = (v) => heat.set(v.slice(0, 16));
  m.setPulse = (v) => (pulse.value = v);
  m.onBeforeCompile = (s) => {
    s.uniforms.uHeat = { value: heat };
    s.uniforms.uPulse = pulse;
    s.uniforms.uZ1 = { value: new Vector4(z.hem, z.bandLo, z.bandHi, z.maxX).multiplyScalar(k) };
    s.uniforms.uZ2 = { value: new Vector4(z.sockLo, z.sockHi, z.shoe, z.sole).multiplyScalar(k) };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 muscle;
uniform float uHeat[16];
varying float vHeat;
varying vec3 vRest;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vRest = position;
vHeat = (uHeat[int(muscle.x + 0.5)] * muscle.y + uHeat[int(muscle.z + 0.5)] * muscle.w) / 255.0;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uPulse;
uniform vec4 uZ1;
uniform vec4 uZ2;
varying float vHeat;
varying vec3 vRest;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// Clothing, drawn from the rest-pose position so edges stay crisp on a low-poly mesh.
float aa = fwidth(vRest.y) + 1e-4;
float y = vRest.y;
float inHips = 1.0 - smoothstep(uZ1.w * 0.96, uZ1.w, abs(vRest.x));
float shorts = smoothstep(uZ1.x - aa, uZ1.x + aa, y) * (1.0 - smoothstep(uZ1.z - aa, uZ1.z + aa, y)) * inHips;
float band = smoothstep(uZ1.y - aa, uZ1.y + aa, y) * shorts;
float sock = smoothstep(uZ2.x - aa, uZ2.x + aa, y) * (1.0 - smoothstep(uZ2.y - aa, uZ2.y + aa, y));
float shoe = 1.0 - smoothstep(uZ2.z - aa, uZ2.z + aa, y);
float sole = 1.0 - smoothstep(uZ2.w - aa, uZ2.w + aa, y);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.016, 0.026), shorts);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.33, 0.24), band);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.78, 0.75), sock);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.025, 0.032), shoe);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.84, 0.86), sole);
float cloth = max(shorts, max(sock, shoe));
{
  float h = clamp(vHeat, 0.0, 1.0);
  // Helpers glow orange-red, main movers deep red (linear colours).
  vec3 hot = mix(vec3(0.93, 0.2, 0.05), vec3(0.62, 0.012, 0.01), smoothstep(0.45, 0.95, h));
  diffuseColor.rgb = mix(diffuseColor.rgb, hot, smoothstep(0.04, 0.5, h) * uPulse * (1.0 - 0.25 * cloth));
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.92, cloth);`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
material.sheenColor *= 1.0 - cloth;`,
      );
  };
  m.customProgramCacheKey = () => 'repsutra-body';
  return m;
}

/* ---------- retargeting ---------- */

const GRIP = 0.075; // wrist joint → centre of the fist
const SPINE_LOW = ['spine05', 'spine04', 'spine03'];
const SPINE_UP = ['spine02', 'spine01'];
const NECK = ['neck01', 'neck02', 'neck03', 'head'];
const FINGERS = [2, 3, 4, 5];

const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const q1 = new Quaternion();
const q2 = new Quaternion();
const m1 = new Matrix4();
const m2 = new Matrix4();
const ID = new Quaternion();

/** Rotation taking (restDir, restFront) to (dir, front); fronts are made perpendicular. */
function align(
  restDir: Vector3,
  restFront: Vector3,
  dir: Vector3,
  front: Vector3,
  out: Quaternion,
) {
  const basis = (d: Vector3, f: Vector3, m: Matrix4) => {
    const y = v1.copy(d).normalize();
    const z = v2.copy(f).addScaledVector(y, -f.dot(y));
    if (z.lengthSq() < 1e-8) z.set(0, 0, 1).addScaledVector(y, -y.z);
    z.normalize();
    const x = v3.crossVectors(y, z);
    return m.makeBasis(x, y, z);
  };
  basis(dir, front, m1);
  basis(restDir, restFront, m2);
  return out.setFromRotationMatrix(m1.multiply(m2.transpose()));
}

export type HumanOptions = { fist?: number; palm?: number };

/**
 * Wrap a procedural rig with the realistic body. The returned figure's `root` holds only the
 * body; `apply` poses the rig, then the body, and rewrites the rig's hand/foot state from the
 * body so props stay in the body's hands.
 */
export function createHuman(
  asset: HumanAsset,
  rig: Figure,
  material: BodyMaterial,
  opts: HumanOptions = {},
): Figure & { mesh: SkinnedMesh } {
  const root = new Group();
  const bones = asset.nodes.map((n) => {
    const b = n.name === 'Body' ? null : new Bone();
    if (b) {
      b.name = n.name;
      if (n.translation) b.position.fromArray(n.translation);
    }
    return b;
  });
  asset.nodes.forEach((n, i) => n.children?.forEach((c) => bones[i]?.add(bones[c]!)));
  const B: Record<string, Bone> = {};
  for (const b of bones) if (b) B[b.name] = b;
  const skelBones = asset.joints.map((j) => bones[j]!);
  const ibms = skelBones.map((_, i) => new Matrix4().fromArray(asset.ibm, i * 16));
  const mesh = new SkinnedMesh(asset.geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  root.add(mesh, B.root!);
  mesh.bind(
    new Skeleton(skelBones, ibms),
    new Matrix4().makeScale(asset.scale, asset.scale, asset.scale),
  );

  // Rest pose: every bone's rest rotation is identity, so rest heads are summed translations.
  const rest: Record<string, Vector3> = {};
  const walk = (b: Object3D, base: Vector3) => {
    const p = base.clone().add(b.position);
    rest[b.name] = p;
    b.children.forEach((c) => walk(c, p));
  };
  walk(B.root!, new Vector3());
  const tail: Record<string, Vector3> = {};
  asset.nodes.forEach((n) => n.extras && (tail[n.name] = new Vector3().fromArray(n.extras.tail)));
  const R = (n: string) => rest[n]!;
  const midHip0 = R('upperleg01.L').clone().add(R('upperleg01.R')).multiplyScalar(0.5);
  const hipFromRoot = midHip0.clone().sub(R('root'));

  type Side = {
    s: 'L' | 'R';
    upperDir: Vector3;
    foreDir: Vector3;
    armFront: Vector3;
    palm: Vector3;
    thighDir: Vector3;
    shinDir: Vector3;
    footYaw: number;
    curlAxis: Vector3;
    thumbAxis: Vector3;
  };
  const sides: Side[] = (['L', 'R'] as const).map((s) => {
    const sh = R(`upperarm01.${s}`);
    const el = R(`lowerarm01.${s}`);
    const wr = R(`wrist.${s}`);
    const upperDir = el.clone().sub(sh).normalize();
    const foreDir = wr.clone().sub(el).normalize();
    // The rest arm is slightly bent: the elbow points along `pole0`, the bend's front is -pole0.
    const mid = sh.clone().lerp(wr, 0.5);
    const armFront = mid.sub(el);
    if (armFront.lengthSq() < 1e-6) armFront.set(0, 0, 1);
    const fingerDir = R(`finger3-1.${s}`).clone().sub(wr).normalize();
    const across = R(`finger2-1.${s}`)
      .clone()
      .sub(R(`finger5-1.${s}`))
      .normalize();
    const palm = new Vector3().crossVectors(fingerDir, across).normalize();
    const sx = s === 'L' ? 1 : -1;
    if (palm.x * sx > 0) palm.negate(); // rest palms face the thighs
    const curlAxis = new Vector3().crossVectors(fingerDir, palm).normalize();
    const thumbDir = R(`finger1-3.${s}`)
      .clone()
      .sub(R(`finger1-1.${s}`))
      .normalize();
    const thumbAxis = new Vector3().crossVectors(thumbDir, palm).normalize();
    const hip = R(`upperleg01.${s}`);
    const kn = R(`lowerleg01.${s}`);
    const an = R(`foot.${s}`);
    const toe = (tail[`foot.${s}`] ?? an.clone().add(new Vector3(0, 0, 1))).clone().sub(an);
    return {
      s,
      upperDir,
      foreDir,
      armFront: armFront.normalize(),
      palm,
      thighDir: kn.clone().sub(hip).normalize(),
      shinDir: an.clone().sub(kn).normalize(),
      footYaw: Math.atan2(toe.x, toe.z),
      curlAxis,
      thumbAxis,
    };
  });
  const LEN = {
    upper: R('lowerarm01.L').distanceTo(R('upperarm01.L')),
    fore: R('wrist.L').distanceTo(R('lowerarm01.L')),
    thigh: R('lowerleg01.L').distanceTo(R('upperleg01.L')),
    shin: R('foot.L').distanceTo(R('lowerleg01.L')),
  };

  // Fingers are posed once: they only depend on the pattern.
  const fist = opts.fist ?? 0.8;
  for (const sd of sides) {
    for (const f of FINGERS)
      [0.9, 1.1, 0.8].forEach((k, j) =>
        B[`finger${f}-${j + 1}.${sd.s}`]?.quaternion.setFromAxisAngle(sd.curlAxis, fist * k * 1.25),
      );
    [0, 0.5, 0.7].forEach((k, j) =>
      B[`finger1-${j + 1}.${sd.s}`]?.quaternion.setFromAxisAngle(sd.thumbAxis, fist * k),
    );
  }

  const state = rig.state;
  const inv = new Matrix4();
  const chestM = new Matrix4();
  const Qp = new Quaternion();
  const Qs = new Quaternion();
  const Qc = new Quaternion();
  const Qh = new Quaternion();
  const S = new Vector3();
  const T = new Vector3();
  const P = new Vector3();
  const E = new Vector3();
  const G = new Vector3();
  const dir = new Vector3();
  const front = new Vector3();
  const tw = new Quaternion();
  const worldQ = new Quaternion();
  const qHalf = new Quaternion();
  const xAxis = new Vector3();
  const palmTwist = -(opts.palm ?? 0) * D;

  /** Body-space orientation of a bone (the body root sits at the rig root's origin). */
  const qOf = (b: Object3D, out: Quaternion) => {
    out.identity();
    for (let o: Object3D | null = b; o && o !== root; o = o.parent) out.premultiply(o.quaternion);
    return out;
  };
  const posOf = (b: Object3D, out: Vector3) => {
    root.updateMatrixWorld(true);
    return out.setFromMatrixPosition(
      m1.copy(inv.copy(root.matrixWorld).invert()).multiply(b.matrixWorld),
    );
  };
  /** Set a bone's local rotation so that its body-space rotation is `q`. */
  const setQ = (b: Object3D, q: Quaternion) => {
    qOf(b.parent!, worldQ);
    b.quaternion.copy(worldQ.invert().multiply(q));
  };
  const spread = (names: string[], q: Quaternion) => {
    for (const n of names) B[n]?.quaternion.slerpQuaternions(ID, q, 1 / names.length);
  };

  const apply = (p: Pose) => {
    rig.apply(p);
    // Pelvis: rig pelvis orientation; mid-hip on the rig's mid-hip.
    Qp.copy(rig.state.pelvis.quaternion);
    const rb = B.root!;
    rb.quaternion.copy(Qp);
    v1.set(0, -0.06, 0).applyQuaternion(Qp).add(rig.state.pelvis.position);
    rb.position.copy(hipFromRoot).applyQuaternion(Qp).negate().add(v1);
    spread(SPINE_LOW, Qs.setFromEuler(euler(p.spine)));
    spread(SPINE_UP, Qc.setFromEuler(euler(p.chest)));
    spread(NECK, Qh.setFromEuler(euler(p.head)));
    root.updateMatrixWorld(true);
    chestM.copy(state.chest.matrixWorld);

    sides.forEach((sd, i) => {
      const limb = i === 0 ? p.lh : p.rh;
      // Arm: shoulder → elbow → fist, aiming the fist at the rig's (reachable) grip.
      posOf(B[`upperarm01.${sd.s}`]!, S);
      T.copy(state.grip[i as 0 | 1]);
      P.set(...limb.pole);
      if (limb.c) P.transformDirection(chestM);
      solve(S, T, P, LEN.upper, LEN.fore + GRIP, E, G);
      front.copy(P).negate();
      setQ(
        B[`upperarm01.${sd.s}`]!,
        align(sd.upperDir, sd.armFront, dir.subVectors(E, S), front, q1),
      );
      B[`upperarm02.${sd.s}`]!.quaternion.identity();
      const foreQ = align(sd.foreDir, sd.armFront, dir.subVectors(G, E), front, q1);
      setQ(B[`lowerarm01.${sd.s}`]!, foreQ);
      // The hand's palm faces the bend's front, like the rig's hand frame (props rely on it),
      // rolled by the pattern's extra palm twist; half the roll goes to the mid-forearm bone.
      const handQ = align(sd.foreDir, sd.palm, dir, front, q2);
      if (palmTwist)
        handQ.premultiply(
          tw.setFromAxisAngle(v1.copy(dir).normalize(), -palmTwist * (sd.s === 'L' ? 1 : -1)),
        );
      const half = qHalf.slerpQuaternions(foreQ, handQ, 0.5);
      setQ(B[`lowerarm02.${sd.s}`]!, half);
      root.updateMatrixWorld(true);
      setQ(B[`wrist.${sd.s}`]!, handQ);
      // Report the body's real hand back to the props.
      state.grip[i as 0 | 1].copy(G);
      state.wrist[i as 0 | 1].copy(dir).normalize().multiplyScalar(LEN.fore).add(E);
      // Rig hand frame: y up the forearm, z toward the front, x across the palm.
      const y = v2.subVectors(E, G).normalize();
      const z = v3.copy(front).addScaledVector(y, -front.dot(y)).normalize();
      if (palmTwist) z.applyAxisAngle(y, palmTwist * (sd.s === 'L' ? 1 : -1));
      m2.makeBasis(xAxis.crossVectors(y, z), y, z);
      state.handQ[i as 0 | 1].setFromRotationMatrix(m2);

      // Leg: hip → knee → ankle at the rig's ankle; knee toward the pole.
      const f = i === 0 ? p.lf : p.rf;
      posOf(B[`upperleg01.${sd.s}`]!, S);
      T.copy(state.ankle[i as 0 | 1]);
      P.set(...f.pole);
      solve(S, T, P, LEN.thigh, LEN.shin, E, G);
      setQ(B[`upperleg01.${sd.s}`]!, align(sd.thighDir, FWD, dir.subVectors(E, S), P, q1));
      B[`upperleg02.${sd.s}`]!.quaternion.identity();
      setQ(B[`lowerleg01.${sd.s}`]!, align(sd.shinDir, FWD, dir.subVectors(G, E), P, q1));
      B[`lowerleg02.${sd.s}`]!.quaternion.identity();
      q1.setFromEuler(euler([f.pitch, f.yaw - sd.footYaw / D, 0], 'YXZ'));
      setQ(B[`foot.${sd.s}`]!, q1);
      state.knee[i as 0 | 1].copy(E);
      state.ankle[i as 0 | 1].copy(G);
    });
    root.updateMatrixWorld(true);
  };

  return { root, apply, state, mesh };
}

const FWD = new Vector3(0, 0, 1);
const _e = new Euler();
/** Degrees → Euler; the rig uses XYZ for spine, chest and neck, YXZ for the feet. */
function euler(v: [number, number, number], order: 'XYZ' | 'YXZ' = 'XYZ') {
  return _e.set(v[0] * D, v[1] * D, v[2] * D, order);
}
