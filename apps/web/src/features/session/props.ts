/**
 * Simple equipment props for the exercise demos. Static props are placed once; attached props
 * (bars, dumbbells, cables, pads) follow the figure through `update(state)` every frame.
 * Everything lives in the figure's body space.
 */
import { CylinderGeometry, Group, Mesh, Object3D, TorusGeometry, Vector3 } from 'three';
import { box, D, ellipsoid, stretch, tube, type Mats, type RigState, type V3 } from './rig.ts';

export type Prop = { obj: Object3D; update?: (s: RigState) => void; frame?: boolean };

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const v = () => new Vector3();

function cyl(mats: Mats, key: keyof Mats, r: number, len: number, axis: 'x' | 'y' | 'z' = 'x') {
  const m = new Mesh(new CylinderGeometry(r, r, len, 28), mats[key]);
  m.castShadow = m.receiveShadow = true;
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}

export function makeKit(m: Mats) {
  const stat = (...objs: Object3D[]): Prop => {
    const g = new Group();
    g.add(...objs);
    return { obj: g };
  };
  const big = (p: Prop): Prop => ({ ...p, frame: false });

  /** Bar of length `len` along x, with `plates` plates of radius `pr` per side. */
  const barMesh = (len: number, pr: number, plates: number, sleeve = true) => {
    const g = new Group();
    g.add(cyl(m, 'chrome', 0.014, len));
    if (sleeve) {
      const inner = len / 2 - 0.36;
      for (const s of [-1, 1]) {
        const sl = cyl(m, 'chrome', 0.025, 0.36);
        sl.position.x = s * (inner + 0.18);
        const collar = cyl(m, 'steel', 0.04, 0.03);
        collar.position.x = s * inner;
        g.add(sl, collar);
        for (let k = 0; k < plates; k++) {
          const pl = cyl(m, 'plate', pr - k * 0.03, 0.045);
          pl.position.x = s * (inner + 0.045 + k * 0.05);
          const rim = new Mesh(new TorusGeometry(pr - k * 0.03, 0.012, 8, 40), m.plate);
          rim.rotation.y = Math.PI / 2;
          rim.position.x = pl.position.x;
          g.add(pl, rim);
        }
      }
    }
    return g;
  };

  const between = (g: Object3D, s: RigState) => {
    g.position.addVectors(s.grip[0], s.grip[1]).multiplyScalar(0.5);
    const d = v().subVectors(s.grip[0], s.grip[1]);
    if (d.lengthSq() > 1e-6) g.quaternion.setFromUnitVectors(X, d.normalize());
  };

  const dumbbellMesh = () => {
    const g = new Group();
    g.add(cyl(m, 'chrome', 0.017, 0.16));
    for (const s of [-1, 1]) {
      const head = cyl(m, 'plate', 0.055, 0.075);
      head.position.x = s * 0.115;
      const cap = cyl(m, 'steel', 0.04, 0.012);
      cap.position.x = s * 0.157;
      g.add(head, cap);
    }
    return g;
  };

  const kit = {
    stat,
    big,
    pad: (size: V3, pos: V3, rotX = 0) => stat(box(m.pad, size, pos, rotX, 0.03)),
    post: (a: V3, b: V3, r = 0.028) => stat(tube(m.frame, a, b, r)),
    floorMat: (z0: number, z1: number, w = 0.62) =>
      stat(box(m.mat, [w, 0.012, z1 - z0], [0, 0.006, (z0 + z1) / 2], 0, 0.006)),

    /** Flat bench along z, pad top at h. */
    bench: (z0: number, z1: number, h = 0.45, w = 0.3) => {
      const len = z1 - z0;
      const zc = (z0 + z1) / 2;
      const parts: Object3D[] = [box(m.pad, [w, 0.08, len], [0, h - 0.04, zc], 0, 0.03)];
      for (const z of [z0 + 0.12, z1 - 0.12]) {
        parts.push(tube(m.frame, [0, 0.04, z], [0, h - 0.08, z], 0.03));
        parts.push(box(m.frame, [w + 0.14, 0.04, 0.07], [0, 0.02, z], 0, 0.015));
      }
      parts.push(tube(m.frame, [0, h - 0.1, z0 + 0.12], [0, h - 0.1, z1 - 0.12], 0.025));
      return stat(...parts);
    },
    /** Bench across x (for bench dips). */
    benchX: (z: number, h = 0.45, len = 1.1) => {
      const parts: Object3D[] = [
        box(m.pad, [len, 0.08, 0.3], [0, h - 0.04, z], 0, 0.03),
        box(m.frame, [len - 0.24, 0.04, 0.05], [0, h - 0.1, z], 0, 0.015),
      ];
      for (const x of [-len / 2 + 0.12, len / 2 - 0.12]) {
        const leg = tube(m.frame, [x, 0.04, z], [x, h - 0.08, z], 0.03);
        parts.push(leg, box(m.frame, [0.07, 0.04, 0.42], [x, 0.02, z], 0, 0.015));
      }
      return stat(...parts);
    },
    /** Seat + back pad for seated machines. Back pad leans back by `lean` degrees. */
    seat: (seatY: number, backCenter: V3, lean: number, backLen = 0.62, seatZ = 0.06) =>
      stat(
        box(m.pad, [0.36, 0.08, 0.4], [0, seatY - 0.04, seatZ], 0, 0.03),
        box(m.pad, [0.34, backLen, 0.08], backCenter, -lean, 0.03),
        tube(m.frame, [0, 0.04, seatZ], [0, seatY - 0.08, seatZ], 0.035),
        box(m.frame, [0.5, 0.04, 0.5], [0, 0.02, seatZ - 0.05], 0, 0.015),
        tube(
          m.frame,
          [0, seatY - 0.1, seatZ - 0.05],
          [backCenter[0], backCenter[1], backCenter[2] - 0.06],
          0.03,
        ),
      ),
    column: (x: number, z: number, h = 2.2) =>
      big(
        stat(
          box(m.frame, [0.16, h, 0.16], [x, h / 2, z], 0, 0.02),
          box(m.frame, [0.5, 0.05, 0.5], [x, 0.025, z], 0, 0.015),
        ),
      ),

    barbell: (len = 2.0, pr = 0.225, plates = 2): Prop => {
      const g = barMesh(len, pr, plates);
      return { obj: g, update: (s) => between(g, s) };
    },
    /** Cable bar / handle (no plates), optionally with a cable to `anchor`. */
    handle: (len: number, anchor?: V3): Prop => {
      const g = new Group();
      const bar = cyl(m, 'chrome', 0.015, len);
      const grips = [-1, 1].map((s) => {
        const gr = cyl(m, 'rubber', 0.02, len * 0.32);
        gr.position.x = s * len * 0.3;
        return gr;
      });
      g.add(bar, ...grips);
      const cable = new Mesh(new CylinderGeometry(1, 1, 1, 8), m.cable);
      const holder = new Group();
      holder.add(g);
      if (anchor) holder.add(cable, pulley(anchor));
      const a = new Vector3(...(anchor ?? [0, 0, 0]));
      return {
        obj: holder,
        update: (s) => {
          between(g, s);
          if (anchor) stretch(cable, g.position, a, 0.005);
        },
      };
    },
    /** Rope attachment: two short rope ends at the grips, joined to a cable. */
    rope: (anchor: V3): Prop => {
      const g = new Group();
      const ends = [0, 1].map(() => {
        const r = new Mesh(new CylinderGeometry(1, 1, 1, 12), m.rubber);
        r.castShadow = true;
        g.add(r);
        return r;
      });
      const cable = new Mesh(new CylinderGeometry(1, 1, 1, 8), m.cable);
      g.add(cable, pulley(anchor));
      const a = new Vector3(...anchor);
      const mid = v();
      return {
        obj: g,
        update: (s) => {
          mid.addVectors(s.grip[0], s.grip[1]).multiplyScalar(0.5);
          const toA = v().subVectors(a, mid).normalize().multiplyScalar(0.12);
          const knot = v().copy(mid).add(toA);
          stretch(ends[0]!, s.grip[0], knot, 0.016);
          stretch(ends[1]!, s.grip[1], knot, 0.016);
          stretch(cable, knot, a, 0.005);
        },
      };
    },
    /** One stirrup handle in hand `i` with a cable to `anchor`. */
    stirrup: (i: 0 | 1, anchor: V3): Prop => {
      const g = new Group();
      const grip = cyl(m, 'rubber', 0.02, 0.11);
      g.add(grip);
      const cable = new Mesh(new CylinderGeometry(1, 1, 1, 8), m.cable);
      const holder = new Group();
      holder.add(g, cable, pulley(anchor));
      const a = new Vector3(...anchor);
      return {
        obj: holder,
        update: (s) => {
          g.position.copy(s.grip[i]);
          g.quaternion.copy(s.handQ[i]);
          stretch(cable, s.grip[i], a, 0.005);
        },
      };
    },
    /** Dumbbell in each hand; `axis` is the hand-frame axis the handle runs along. */
    dumbbells: (axis: 'x' | 'z' = 'x', hands: (0 | 1)[] = [0, 1]): Prop => {
      const g = new Group();
      const dbs = hands.map(() => {
        const d = dumbbellMesh();
        g.add(d);
        return d;
      });
      return {
        obj: g,
        update: (s) => {
          hands.forEach((h, k) => {
            const d = dbs[k]!;
            d.position.copy(s.grip[h]);
            d.quaternion.copy(s.handQ[h]);
            if (axis === 'z') d.rotateY(Math.PI / 2);
          });
        },
      };
    },
    /** One dumbbell held vertically in both hands (goblet squat, overhead extension). */
    dbHeld: (offset = -0.07): Prop => {
      const d = dumbbellMesh();
      return {
        obj: d,
        update: (s) => {
          d.position.addVectors(s.grip[0], s.grip[1]).multiplyScalar(0.5);
          d.position.y += offset;
          d.quaternion.setFromUnitVectors(X, Y);
        },
      };
    },
    kettlebell: (): Prop => {
      const g = new Group();
      const bell = ellipsoid(m.plate, [0.105, 0.1, 0.105], [0, -0.13, 0]);
      const handle = new Mesh(new TorusGeometry(0.055, 0.014, 10, 32, Math.PI), m.plate);
      handle.position.y = -0.04;
      handle.rotation.z = Math.PI;
      handle.castShadow = true;
      g.add(bell, handle);
      const dir = v();
      return {
        obj: g,
        update: (s) => {
          g.position.addVectors(s.grip[0], s.grip[1]).multiplyScalar(0.5);
          dir.subVectors(s.grip[0], s.wrist[0]).add(v().subVectors(s.grip[1], s.wrist[1]));
          dir.normalize();
          g.quaternion.setFromUnitVectors(Y, dir.negate());
        },
      };
    },
    /** Machine handle in each hand with a lever back to a pivot. */
    levers: (pivots: [V3, V3]): Prop => {
      const g = new Group();
      const parts = [0, 1].map((i) => {
        const grip = cyl(m, 'rubber', 0.021, 0.13);
        const lever = new Mesh(new CylinderGeometry(1, 1, 1, 12), m.frame);
        lever.castShadow = true;
        g.add(grip, lever);
        return { grip, lever, pivot: new Vector3(...pivots[i]!) };
      });
      return {
        obj: g,
        update: (s) => {
          parts.forEach((p, i) => {
            p.grip.position.copy(s.grip[i as 0 | 1]);
            p.grip.quaternion.copy(s.handQ[i as 0 | 1]);
            stretch(p.lever, s.grip[i as 0 | 1], p.pivot, 0.022);
          });
        },
      };
    },
    /** Pad roller in front of (side 1) or behind (side -1) the ankles. */
    anklePad: (side: 1 | -1, pole: V3): Prop => {
      const r = cyl(m, 'pad', 0.06, 0.4);
      const pv = new Vector3(...pole);
      const sh = v();
      const f = v();
      return {
        obj: r,
        update: (s) => {
          r.position.addVectors(s.ankle[0], s.ankle[1]).multiplyScalar(0.5);
          sh.subVectors(s.ankle[0], s.knee[0]).normalize();
          f.copy(pv).addScaledVector(sh, -pv.dot(sh)).normalize();
          r.position.addScaledVector(f, side * 0.1).addScaledVector(sh, -0.03);
        },
      };
    },
    /** Pad that rides with the chest (shoulder pads, hack-squat back pad). */
    chestPad: (size: V3, local: V3): Prop => {
      const b = box(m.pad, size, [0, 0, 0], 0, 0.03);
      const g = new Group();
      g.add(b);
      return {
        obj: g,
        update: (s) => {
          s.fromChest(local, g.position);
          const o = s.fromChest([0, 0, 0]);
          const up = s.fromChest([0, 1, 0]).sub(o).normalize();
          g.quaternion.setFromUnitVectors(Y, up);
        },
      };
    },
    /** Pad that rides under the knees (assisted pull-up). */
    kneePad: (): Prop => {
      const g = new Group();
      g.add(box(m.pad, [0.42, 0.07, 0.3], [0, 0, 0], 0, 0.03));
      return {
        obj: g,
        update: (s) => {
          g.position.addVectors(s.knee[0], s.knee[1]).multiplyScalar(0.5);
          g.position.y -= 0.085;
          g.position.z -= 0.06;
        },
      };
    },
    /** Leg-press sled under the feet, sliding along `dir`. */
    sled: (dir: V3): Prop => {
      const d = new Vector3(...dir).normalize();
      const g = new Group();
      g.add(box(m.frame, [0.7, 0.55, 0.05], [0, 0, 0], 0, 0.02));
      return {
        obj: g,
        update: (s) => {
          g.position.addVectors(s.ankle[0], s.ankle[1]).multiplyScalar(0.5);
          g.position.addScaledVector(d, 0.11);
          g.quaternion.setFromUnitVectors(Z, d);
        },
      };
    },
    /** Seat that slides with the pelvis (rower). */
    pelvisSeat: (dy = -0.12): Prop => {
      const g = new Group();
      g.add(box(m.pad, [0.3, 0.06, 0.3], [0, 0, 0], 0, 0.025));
      return {
        obj: g,
        update: (s) => {
          g.position.set(0, 0, 0).applyMatrix4(s.pelvis.matrix);
          g.position.y += dy;
          g.position.x = 0;
        },
      };
    },
    /** Pedal under each foot, plus optional crank arms to a centre. */
    pedals: (crank?: V3): Prop => {
      const g = new Group();
      const c = crank ? new Vector3(...crank) : null;
      const parts = [0, 1].map(() => {
        const pedal = box(m.rubber, [0.1, 0.025, 0.12], [0, 0, 0], 0, 0.008);
        const arm = new Mesh(new CylinderGeometry(1, 1, 1, 10), m.steel);
        g.add(pedal);
        if (c) g.add(arm);
        return { pedal, arm };
      });
      return {
        obj: g,
        update: (s) => {
          parts.forEach((p, i) => {
            const a = s.ankle[i as 0 | 1];
            p.pedal.position.set(a.x, a.y - 0.085, a.z + 0.04);
            if (c) {
              const hub = v().set(p.pedal.position.x * 0.6, c.y, c.z);
              stretch(p.arm, hub, p.pedal.position, 0.012);
            }
          });
        },
      };
    },
    /** Long handles from the hands down to floor pivots (elliptical). */
    poles: (pivots: [V3, V3]): Prop => {
      const g = new Group();
      const parts = [0, 1].map((i) => {
        const pole = new Mesh(new CylinderGeometry(1, 1, 1, 12), m.frame);
        pole.castShadow = true;
        const grip = cyl(m, 'rubber', 0.022, 0.16, 'y');
        g.add(pole, grip);
        return { pole, grip, pivot: new Vector3(...pivots[i]!) };
      });
      return {
        obj: g,
        update: (s) => {
          parts.forEach((p, i) => {
            const gp = s.grip[i as 0 | 1];
            stretch(p.pole, gp, p.pivot, 0.018);
            p.grip.position.copy(gp);
          });
        },
      };
    },
    pullupBar: (y: number, w = 0.62) =>
      stat(
        (() => {
          const b = cyl(m, 'chrome', 0.017, w * 2 + 0.1);
          b.position.y = y;
          return b;
        })(),
      ),
    pullupFrame: (y: number, w = 0.62) =>
      big(
        stat(
          tube(m.frame, [w, 0, 0], [w, y + 0.05, 0], 0.035),
          tube(m.frame, [-w, 0, 0], [-w, y + 0.05, 0], 0.035),
          box(m.frame, [0.08, 0.04, 0.9], [w, 0.02, 0], 0, 0.015),
          box(m.frame, [0.08, 0.04, 0.9], [-w, 0.02, 0], 0, 0.015),
        ),
      ),
    dipBars: (y: number, x = 0.27) =>
      stat(
        ...[-1, 1].flatMap((s) => [
          (() => {
            const b = cyl(m, 'chrome', 0.02, 0.7, 'z');
            b.position.set(s * x, y, 0.05);
            return b;
          })(),
          tube(m.frame, [s * x, 0, -0.28], [s * x, y, -0.28], 0.03),
          tube(m.frame, [s * x, 0, 0.38], [s * x, y, 0.38], 0.03),
        ]),
      ),
    rack: (z: number, h = 2.1, w = 0.62) =>
      big(
        stat(
          ...[-1, 1].flatMap((s) => [
            box(m.frame, [0.07, h, 0.07], [s * w, h / 2, z], 0, 0.01),
            box(m.frame, [0.1, 0.04, 0.6], [s * w, 0.02, z], 0, 0.01),
            box(m.accent, [0.05, 0.05, 0.12], [s * (w - 0.03), 1.4, z + 0.07], 0, 0.01),
          ]),
          box(m.frame, [w * 2 + 0.07, 0.07, 0.07], [0, h, z], 0, 0.01),
        ),
      ),
    smithRails: (x = 0.58, z = -0.05, h = 2.1) =>
      big(
        stat(
          ...[-1, 1].flatMap((s) => [
            tube(m.chrome, [s * x, 0, z], [s * x, h, z], 0.018),
            box(m.frame, [0.12, 0.04, 0.3], [s * x, 0.02, z], 0, 0.01),
          ]),
        ),
      ),
    treadmill: (incline = 0) => {
      const g = new Group();
      const deck = new Group();
      deck.add(
        box(m.frame, [0.78, 0.12, 1.75], [0, 0.06, 0], 0, 0.03),
        box(m.rubber, [0.56, 0.02, 1.62], [0, 0.125, 0], 0, 0.008),
      );
      deck.position.y = 0.04;
      deck.rotation.x = -incline * D;
      g.add(deck);
      for (const s of [-1, 1]) {
        g.add(tube(m.frame, [s * 0.36, 0.15, 0.78], [s * 0.36, 1.28, 0.72], 0.03));
        g.add(tube(m.chrome, [s * 0.36, 1.05, 0.72], [s * 0.36, 1.05, 0.25], 0.018));
      }
      g.add(box(m.frame, [0.82, 0.24, 0.12], [0, 1.32, 0.74], -20, 0.03));
      return big({ obj: g });
    },
    bike: (crank: V3) => {
      const g = new Group();
      const [, cy, cz] = crank;
      g.add(
        box(m.pad, [0.18, 0.06, 0.26], [0, 0.87, -0.27], 0, 0.03),
        tube(m.frame, [0, 0.84, -0.25], [0, cy, cz - 0.08], 0.035),
        tube(m.frame, [0, cy, cz], [0, 0.95, 0.5], 0.04),
        tube(m.frame, [-0.26, 1.0, 0.52], [0.26, 1.0, 0.52], 0.02),
        tube(m.frame, [0, 0.95, 0.5], [0, 1.0, 0.52], 0.03),
        box(m.frame, [0.6, 0.05, 0.08], [0, 0.03, -0.45], 0, 0.015),
        box(m.frame, [0.6, 0.05, 0.08], [0, 0.03, 0.62], 0, 0.015),
        tube(m.frame, [0, 0.04, -0.45], [0, cy, cz - 0.08], 0.035),
        tube(m.frame, [0, 0.04, 0.62], [0, 0.95, 0.5], 0.035),
      );
      const fly = cyl(m, 'steel', 0.21, 0.05);
      fly.position.set(0, 0.42, 0.42);
      const hub = cyl(m, 'chrome', 0.05, 0.12);
      hub.position.set(0, cy, cz);
      g.add(fly, hub);
      return { obj: g };
    },
    elliptical: (ground: number) =>
      big(
        stat(
          box(m.frame, [0.5, 0.1, 1.6], [0, 0.05, 0.1], 0, 0.03),
          box(m.frame, [0.3, ground - 0.05, 0.3], [0, ground / 2, 0.75], 0, 0.03),
          tube(m.frame, [0, ground, 0.75], [0, 1.3, 0.62], 0.04),
          box(m.frame, [0.32, 0.2, 0.1], [0, 1.35, 0.6], -20, 0.03),
        ),
      ),
    rower: () =>
      big(
        stat(
          box(m.chrome, [0.12, 0.06, 2.0], [0, 0.27, -0.15], 0, 0.02),
          box(m.frame, [0.5, 0.05, 0.08], [0, 0.025, -1.1], 0, 0.015),
          tube(m.frame, [0, 0.03, -1.1], [0, 0.24, -1.1], 0.03),
          box(m.frame, [0.34, 0.5, 0.36], [0, 0.32, 1.05], 0, 0.08),
          box(m.frame, [0.5, 0.05, 0.3], [0, 0.025, 1.0], 0, 0.015),
        ),
      ),
    rowerFeet: () =>
      stat(
        box(m.frame, [0.14, 0.3, 0.04], [0.13, 0.22, 0.47], -35, 0.015),
        box(m.frame, [0.14, 0.3, 0.04], [-0.13, 0.22, 0.47], -35, 0.015),
      ),
  };
  return kit;

  function pulley(at: V3) {
    const g = new Group();
    const wheel = new Mesh(new CylinderGeometry(0.045, 0.045, 0.03, 20), m.steel);
    wheel.rotation.z = Math.PI / 2;
    const housing = box(m.frame, [0.06, 0.12, 0.12], [0, 0, 0], 0, 0.02);
    g.add(wheel, housing);
    g.position.set(...at);
    return g;
  }
}
export type Kit = ReturnType<typeof makeKit>;
