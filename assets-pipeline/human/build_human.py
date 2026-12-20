"""
Build apps/web/public/models/human.glb: a realistic, muscular young man for the exercise demos.

Source: the MakeHuman base mesh, targets, default skeleton and weights (all CC0, see
https://github.com/makehumancommunity/makehuman, folder makehuman/data). The script applies
morph targets (young athletic male), keeps the body and eyes, reduces the skeleton to the bones
the demos drive (spine, neck, arms, fingers, legs), paints skin / shorts / socks / shoes / hair
as vertex colours, and stores 16 soft muscle-region weights per vertex (_MUSCLE0..3) that the
app tints red for the muscles an exercise works.

Usage: python3 build_human.py <makehuman/data dir> <out.glb>
Needs numpy only.
"""

import os
import json
import struct
import sys

import numpy as np

MH, OUT = sys.argv[1], sys.argv[2]
HEIGHT = float(os.environ.get("HEIGHT", 1.78))  # metres
IDEAL = float(os.environ.get("IDEAL", 1))

# ---------- mesh ----------
verts, faces = [], []
group = None
for line in open(f"{MH}/3dobjs/base.obj"):
    if line.startswith("v "):
        verts.append([float(x) for x in line.split()[1:4]])
    elif line.startswith("g "):
        group = line.split()[1]
    elif line.startswith("f "):
        faces.append(([int(t.split("/")[0]) - 1 for t in line.split()[1:]], group))
V = np.array(verts, dtype=np.float64)


def apply(path, w):
    rows = [l.split() for l in open(f"{MH}/targets/{path}") if l.strip() and l[0] != "#"]
    a = np.array(rows, dtype=np.float64)
    np.add.at(V, a[:, 0].astype(int), w * a[:, 1:4])


# Young athletic man, mixed South-Asian-leaning ethnicity, lean (weight 0.4), max muscle.
for eth, w in (("asian", 0.4), ("caucasian", 0.4), ("african", 0.2)):
    apply(f"macrodetails/{eth}-male-young.target", w)
for wt, w in (("averageweight", 0.8), ("minweight", 0.2)):
    apply(f"macrodetails/universal-male-young-maxmuscle-{wt}.target", w)
    apply(f"macrodetails/height/male-young-maxmuscle-{wt}-maxheight.target", w * 0.3)
    apply(f"macrodetails/proportions/male-young-maxmuscle-{wt}-idealproportions.target", w * IDEAL)
for t, w in (
    ("torso/torso-vshape-incr.target", 0.45),
    ("torso/torso-muscle-pectoral-incr.target", 0.35),
    ("torso/torso-muscle-dorsi-incr.target", 0.4),
):
    apply(t, w)
for side in ("l", "r"):
    for t, w in (
        ("upperarm-muscle-incr", 0.35),
        ("upperarm-shoulder-muscle-incr", 0.35),
        ("lowerarm-muscle-incr", 0.2),
        ("upperleg-muscle-incr", 0.25),
        ("lowerleg-muscle-incr", 0.3),
    ):
        apply(f"armslegs/{side}-{t}.target", w)

KEEP = {"body", "helper-l-eye", "helper-r-eye"}
tris, eye = [], set()
for idx, g in faces:
    if g not in KEEP:
        continue
    if g != "body":
        eye.update(idx)
    for k in range(1, len(idx) - 1):
        tris.append((idx[0], idx[k], idx[k + 1]))
tris = np.array(tris)

# ---------- skeleton ----------
skel = json.load(open(f"{MH}/rigs/default.mhskel"))
joints = {k: V[v].mean(axis=0) for k, v in skel["joints"].items()}
bones = skel["bones"]


def head(b):
    return joints[bones[b]["head"]]


def tail(b):
    return joints[bones[b]["tail"]]


KEEP_BONES = ["root", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02",
              "neck03", "head"]
for s in ("L", "R"):
    KEEP_BONES += [f"{b}.{s}" for b in (
        "clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist",
        "metacarpal1", "metacarpal2", "metacarpal3", "metacarpal4",
        *[f"finger{f}-{j}" for f in range(1, 6) for j in range(1, 4)],
        "pelvis", "upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot")]
kept = set(KEEP_BONES)


def kept_ancestor(b):
    while b not in kept:
        b = bones[b]["parent"]
    return b


# ---------- units ----------
body_idx = np.unique(tris.ravel())
lo, hi = V[body_idx].min(axis=0), V[body_idx].max(axis=0)
s = HEIGHT / (hi[1] - lo[1])
mid_hip = (head("upperleg01.L") + head("upperleg01.R")) / 2
offset = np.array([-(lo[0] + hi[0]) / 2, -lo[1], -mid_hip[2]])


def M(p):
    return (np.asarray(p) + offset) * s


V = M(V)
joints = {k: M(v) for k, v in joints.items()}

# ---------- compact the vertex set ----------
remap = -np.ones(len(V), dtype=np.int64)
remap[body_idx] = np.arange(len(body_idx))
P = V[body_idx].astype(np.float32)
T = remap[tris].astype(np.uint16)
N = len(P)
is_eye = np.zeros(N, bool)
is_eye[remap[list(eye)]] = True

nrm = np.zeros_like(P)
a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
fn = np.cross(b - a, c - a)
for k in range(3):
    np.add.at(nrm, T[:, k], fn)
nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12

# ---------- skin weights ----------
W = np.zeros((N, len(KEEP_BONES)))
bidx = {b: i for i, b in enumerate(KEEP_BONES)}
for bone, pairs in json.load(open(f"{MH}/rigs/default_weights.mhw"))["weights"].items():
    j = bidx[kept_ancestor(bone)]
    for v, w in pairs:
        if remap[v] >= 0:
            W[remap[v], j] += w
order = np.argsort(-W, axis=1)[:, :4]
top = np.take_along_axis(W, order, axis=1)
top /= top.sum(axis=1, keepdims=True) + 1e-12
JOINTS = order.astype(np.uint8)
WEIGHTS = np.round(top * 255).astype(np.int32)
WEIGHTS[:, 0] += 255 - WEIGHTS.sum(axis=1)
WEIGHTS = WEIGHTS.astype(np.uint8)

# ---------- landmarks ----------
J = lambda name: joints[name]
H = {b: J(bones[b]["head"]) for b in KEEP_BONES}
sh = H["upperarm01.L"]
el = H["lowerarm01.L"]
wr = H["wrist.L"]
hip = H["upperleg01.L"]
kn = H["lowerleg01.L"]
an = H["foot.L"]
neck = H["neck01"]
headb = H["head"]
spine_y = np.array([H[b][1] for b in ("spine05", "spine04", "spine03", "spine02", "spine01", "neck01")])
spine_z = np.array([H[b][2] for b in ("spine05", "spine04", "spine03", "spine02", "spine01", "neck01")])

x, y, z = P[:, 0].astype(np.float64), P[:, 1].astype(np.float64), P[:, 2].astype(np.float64)
ax = np.abs(x)
zmid = np.interp(y, spine_y, spine_z) + 0.03  # torso centre is in front of the spine joints


def step(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def band(v, a, b, soft):
    return step(v, a - soft, a + soft) * (1 - step(v, b - soft, b + soft))


def seg(p0, p1):
    """t along p0→p1 and offset vector from the axis, for the mirrored (|x|) point."""
    q = np.stack([ax, y, z], axis=1)
    d = p1 - p0
    L2 = d @ d
    t = ((q - p0) @ d) / L2
    off = q - (p0 + np.outer(np.clip(t, 0, 1), d))
    return t, off, np.linalg.norm(off, axis=1)


dom = np.array(KEEP_BONES)[JOINTS[:, 0]]
on = lambda *names: np.isin(np.char.replace(np.char.replace(dom, ".L", ""), ".R", ""), names)

arm_bones = on("upperarm01", "upperarm02", "shoulder01")
fore_bones = on("lowerarm01", "lowerarm02")
thigh_bones = on("upperleg01", "upperleg02")
shin_bones = on("lowerleg01", "lowerleg02")
torso_bones = on("root", "spine05", "spine04", "spine03", "spine02", "spine01", "clavicle", "pelvis")

tU, oU, dU = seg(sh, el)
tF, oF, dF = seg(el, wr)
tT, oT, dT = seg(hip, kn)
tS, oS, dS = seg(kn, an)
front = lambda off: step(off[:, 2] / (np.linalg.norm(off, axis=1) + 1e-9), -0.15, 0.35)
back = lambda off: step(-off[:, 2] / (np.linalg.norm(off, axis=1) + 1e-9), -0.15, 0.35)
lateral = lambda off: step(off[:, 0] / (np.linalg.norm(off, axis=1) + 1e-9), 0.0, 0.5)

nipple_y = sh[1] - 0.17
navel_y = H["spine03"][1]
armpit_y = sh[1] - 0.08
fz = step(z - zmid, -0.02, 0.05)  # front of torso
bz = step(zmid - z, 0.0, 0.07)  # back of torso
dsh = np.linalg.norm(np.stack([ax, y, z], 1) - sh, axis=1)
armish = arm_bones | (dsh < 0.12)

MUSCLES = [
    # 0 chest
    torso_bones * fz * band(y, nipple_y - 0.06, sh[1] - 0.02, 0.03) * (1 - step(ax, sh[0] - 0.02, sh[0] + 0.04)),
    # 1 front delts
    armish * (1 - step(dsh, 0.09, 0.14)) * step(z - sh[2], -0.01, 0.04),
    # 2 side delts
    armish * (1 - step(dsh, 0.09, 0.14)) * step(ax - sh[0], 0.0, 0.04) * band(z - sh[2], -0.04, 0.04, 0.03),
    # 3 rear delts
    armish * (1 - step(dsh, 0.09, 0.14)) * step(sh[2] - z, -0.01, 0.04),
    # 4 biceps
    arm_bones * band(tU, 0.28, 0.92, 0.08) * front(oU),
    # 5 triceps
    arm_bones * band(tU, 0.2, 0.95, 0.08) * back(oU),
    # 6 forearms
    fore_bones * band(tF, 0.0, 0.75, 0.1),
    # 7 lats
    torso_bones * band(y, navel_y + 0.02, armpit_y + 0.02, 0.04) * step(ax, 0.06, 0.12) * step(zmid + 0.04 - z, 0, 0.06),
    # 8 traps / upper back
    (torso_bones | on("neck01", "neck02")) * bz * band(y, armpit_y - 0.02, neck[1] + 0.07, 0.03) * (1 - step(ax, sh[0] - 0.03, sh[0] + 0.03)),
    # 9 lower back
    torso_bones * bz * band(y, hip[1] + 0.04, navel_y + 0.04, 0.03) * (1 - step(ax, 0.08, 0.13)),
    # 10 abs
    torso_bones * fz * band(y, hip[1] + 0.06, nipple_y - 0.07, 0.03) * (1 - step(ax, 0.07, 0.1)),
    # 11 obliques
    torso_bones * band(y, hip[1] + 0.06, nipple_y - 0.05, 0.03) * band(ax, 0.08, 0.18, 0.03) * step(z - zmid, -0.06, 0.0),
    # 12 glutes
    (torso_bones | thigh_bones) * bz * band(y, hip[1] - 0.14, hip[1] + 0.1, 0.03) * step(ax, 0.01, 0.05),
    # 13 quads
    thigh_bones * band(tT, 0.1, 0.92, 0.08) * front(oT),
    # 14 hamstrings
    thigh_bones * band(tT, 0.15, 0.9, 0.08) * back(oT),
    # 15 calves
    shin_bones * band(tS, 0.05, 0.65, 0.08) * back(oS),
]
MU = np.clip(np.stack(MUSCLES, axis=1), 0, 1)
MU[is_eye] = 0
MUSCLE = (MU * 255).round().astype(np.uint8)

# ---------- vertex colours ----------
skin = np.array([0.69, 0.47, 0.34])
col = np.tile(skin, (N, 1))
# Shorts, waistband, socks and shoes are drawn per pixel by the app's shader (crisp edges).
# Short hair: scalp above the brow, more coverage at the back.
eye_y = np.mean([P[is_eye][:, 1]]) if is_eye.any() else headb[1] + 0.08
hz = headb[2]
hair = step(y, eye_y + 0.045 - 0.05 * step(hz - z, -0.02, 0.06), eye_y + 0.06 - 0.05 * step(hz - z, -0.02, 0.06))
hair *= (dom == "head") * (1 - is_eye)
col = col * (1 - hair[:, None]) + np.array([0.07, 0.05, 0.045]) * hair[:, None]
# Eyes: white, brown iris, dark pupil, by how far forward the vertex sits on each eyeball.
for sgn in (1, -1):
    m = is_eye & (np.sign(x) == sgn)
    if not m.any():
        continue
    c = P[m].mean(axis=0)
    r = np.abs(P[m] - c).max()
    f = (P[m][:, 2] - c[2]) / r
    e = np.tile([0.93, 0.92, 0.9], (m.sum(), 1))
    e[f > 0.75] = [0.32, 0.2, 0.12]
    e[f > 0.92] = [0.04, 0.03, 0.03]
    col[m] = e
COLOR = (np.clip(col, 0, 1) ** 2.2 * 255).round().astype(np.uint8)
COLOR = np.concatenate([COLOR, np.full((N, 1), 255, np.uint8)], axis=1)

# ---------- shoes ----------
# A trainer is the convex hull of each foot, slightly inflated: no toes, a clean rounded
# shape, rigidly attached to the foot bone. The bare foot stays hidden inside it.
from scipy.spatial import ConvexHull  # noqa: E402

_ank = H["foot.L"][1]
new_p, new_t = [P], [T.astype(np.int64)]
n0 = N
_foot_ids = {sg: np.nonzero((P[:, 1] < _ank + 0.022) & (np.sign(P[:, 0]) == sg) & ~is_eye)[0] for sg in (1, -1)}
for sd, sg in (("L", 1), ("R", -1)):
    ids = _foot_ids[sg]
    pts = P[ids].astype(np.float64)
    hull = ConvexHull(pts)
    used = np.unique(hull.simplices)
    remap_h = -np.ones(len(pts), np.int64)
    remap_h[used] = np.arange(len(used))
    hp = pts[used]
    tri = remap_h[hull.simplices]
    ctr = hp.mean(axis=0)
    for k, (i0, i1, i2) in enumerate(tri):  # outward winding
        if np.dot(np.cross(hp[i1] - hp[i0], hp[i2] - hp[i0]), hp[i0] - ctr) < 0:
            tri[k] = (i0, i2, i1)
    vn = np.zeros_like(hp)
    fnh = np.cross(hp[tri[:, 1]] - hp[tri[:, 0]], hp[tri[:, 2]] - hp[tri[:, 0]])
    for k in range(3):
        np.add.at(vn, tri[:, k], fnh)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    hp = hp + vn * 0.005
    new_p.append(hp.astype(np.float32))
    new_t.append(tri + n0)
    n0 += len(hp)
    fidx = bidx[f"foot.{sd}"]
    JOINTS = np.concatenate([JOINTS, np.tile(np.array([fidx, 0, 0, 0], np.uint8), (len(hp), 1))])
    WEIGHTS = np.concatenate([WEIGHTS, np.tile(np.array([255, 0, 0, 0], np.uint8), (len(hp), 1))])
    MUSCLE = np.concatenate([MUSCLE, np.zeros((len(hp), 16), np.uint8)])
    hc = np.tile(np.array([40, 42, 48, 255], np.uint8), (len(hp), 1))
    COLOR = np.concatenate([COLOR, hc])
    is_eye = np.concatenate([is_eye, np.zeros(len(hp), bool)])
P = np.concatenate(new_p)
T = np.concatenate(new_t).astype(np.uint16)
N = len(P)

# ---------- fit to the demo rig ----------
# The exercise poses were authored for a rig whose hips sit at 0.92 m with 0.43 m thighs,
# 0.41 m shins, 0.29 m upper arms and 0.26 m forearms. Stretch the body to those joint
# positions so hands land on bars and seats line up: each vertex moves with the displacement
# of its bones, blended along each bone between its head and tail.
RIG = {"hip_y": 0.92, "thigh": 0.43, "shin": 0.41, "upper": 0.29, "fore": 0.26}
NH = {b: H[b].copy() for b in KEEP_BONES}
sh_y = H["upperarm01.L"][1]
hip_y0 = H["upperleg01.L"][1]
dhip = RIG["hip_y"] - hip_y0


def torso_d(yv):
    return dhip * np.clip((sh_y - yv) / (sh_y - hip_y0), 0, 1)


for b in ("root", "spine05", "spine04", "spine03", "spine02", "spine01", "pelvis.L", "pelvis.R"):
    NH[b] = H[b] + [0, torso_d(H[b][1]), 0]
for sd in ("L", "R"):
    hp, kn0, an0 = H[f"upperleg01.{sd}"], H[f"lowerleg01.{sd}"], H[f"foot.{sd}"]
    nhp = hp + [0, dhip, 0]
    nkn = nhp + (kn0 - hp) / np.linalg.norm(kn0 - hp) * RIG["thigh"]
    nan = nkn + (an0 - kn0) / np.linalg.norm(an0 - kn0) * RIG["shin"]
    NH[f"upperleg01.{sd}"], NH[f"lowerleg01.{sd}"], NH[f"foot.{sd}"] = nhp, nkn, nan
    NH[f"upperleg02.{sd}"] = nhp + (H[f"upperleg02.{sd}"] - hp) / np.linalg.norm(kn0 - hp) * RIG["thigh"]
    NH[f"lowerleg02.{sd}"] = nkn + (H[f"lowerleg02.{sd}"] - kn0) / np.linalg.norm(an0 - kn0) * RIG["shin"]
    s0, e0, w0 = H[f"upperarm01.{sd}"], H[f"lowerarm01.{sd}"], H[f"wrist.{sd}"]
    ne = s0 + (e0 - s0) / np.linalg.norm(e0 - s0) * RIG["upper"]
    nw = ne + (w0 - e0) / np.linalg.norm(w0 - e0) * RIG["fore"]
    NH[f"lowerarm01.{sd}"], NH[f"wrist.{sd}"] = ne, nw
    NH[f"upperarm02.{sd}"] = s0 + (H[f"upperarm02.{sd}"] - s0) / np.linalg.norm(e0 - s0) * RIG["upper"]
    NH[f"lowerarm02.{sd}"] = ne + (H[f"lowerarm02.{sd}"] - e0) / np.linalg.norm(w0 - e0) * RIG["fore"]
    for b in KEEP_BONES:  # hand bones ride with the wrist, foot bones with the ankle
        if b.endswith("." + sd) and any(k in b for k in ("metacarpal", "finger")):
            NH[b] = H[b] + (nw - w0)
child = {}
for b in KEEP_BONES:
    if bones[b]["parent"] is not None:
        child.setdefault(kept_ancestor(bones[b]["parent"]), []).append(b)


def tail_of(b, new):
    """Tail joint: the head of the child the bone points at (its own tail if none)."""
    t0 = joints[bones[b]["tail"]]
    cs = child.get(b, [])
    if cs:
        c = min(cs, key=lambda c: np.linalg.norm(H[c] - t0))
        if np.linalg.norm(H[c] - t0) < 0.02:
            return (NH if new else H)[c]
    return t0 + (NH[b] - H[b] if new else 0)


disp = np.zeros_like(P, dtype=np.float64)
Wsum = np.zeros(N)
for k in range(4):
    for bi in np.unique(JOINTS[:, k]):
        b = KEEP_BONES[bi]
        sel = np.nonzero((JOINTS[:, k] == bi) & (WEIGHTS[:, k] > 0))[0]
        h0, t0 = H[b], tail_of(b, False)
        dh, dt = NH[b] - h0, tail_of(b, True) - t0
        d = t0 - h0
        tt = np.clip(((P[sel] - h0) @ d) / max(d @ d, 1e-9), 0, 1)[:, None]
        w = WEIGHTS[sel, k][:, None] / 255.0
        disp[sel] += w * (dh * (1 - tt) + dt * tt)
P = (P + disp).astype(np.float32)
for b in KEEP_BONES:
    joints[bones[b]["tail"]] = tail_of(b, True)
H = NH
_kn, _hp, _an = H["lowerleg01.L"][1], H["upperleg01.L"][1], H["foot.L"][1]
_nav = H["spine03"][1]
ZONES = {  # rest-pose heights for crisp clothing edges in the shader
    "hem": _kn + 0.52 * (_hp - _kn), "bandLo": _nav - 0.06, "bandHi": _nav - 0.035,
    "sockLo": _an + 0.02, "sockHi": _an + 0.09, "shoe": _an + 0.028, "sole": 0.018, "maxX": 0.26,
}
nrm = np.zeros_like(P)
a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
fn = np.cross(b - a, c - a)
for k in range(3):
    np.add.at(nrm, T[:, k], fn)
nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12

# ---------- glTF ----------
blob = bytearray()
views, accessors = [], []


def add(arr, comp, typ, target=None, normalized=False, minmax=False):
    global blob
    while len(blob) % 4:
        blob += b"\0"
    data = np.ascontiguousarray(arr).tobytes()
    view = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)}
    if target:
        view["target"] = target
    views.append(view)
    blob += data
    acc = {"bufferView": len(views) - 1, "componentType": comp, "count": len(arr), "type": typ}
    if normalized:
        acc["normalized"] = True
    if minmax:
        acc["min"] = arr.min(axis=0).tolist()
        acc["max"] = arr.max(axis=0).tolist()
    accessors.append(acc)
    return len(accessors) - 1


F32, U8, U16, I16, I8 = 5126, 5121, 5123, 5122, 5120
# Quantised (KHR_mesh_quantization style): positions int16 over ±POS_SCALE m, normals int8.
POS_SCALE = 2.0
Pq = np.round(np.clip(P / POS_SCALE, -1, 1) * 32767).astype(np.int16)
Nq = np.round(np.clip(nrm, -1, 1) * 127).astype(np.int8)
# Muscles: the two strongest regions per vertex as (index, weight, index, weight).
mi = np.argsort(-MUSCLE.astype(np.int32), axis=1)[:, :2]
mw = np.take_along_axis(MUSCLE, mi, axis=1)
MU2 = np.stack([mi[:, 0], mw[:, 0], mi[:, 1], mw[:, 1]], axis=1).astype(np.uint8)
attrs = {
    "POSITION": add(Pq, I16, "VEC3", 34962, normalized=True, minmax=True),
    "NORMAL": add(Nq, I8, "VEC3", 34962, normalized=True),
    "COLOR_0": add(np.ascontiguousarray(COLOR[:, :3]), U8, "VEC3", 34962, normalized=True),
    "JOINTS_0": add(JOINTS, U8, "VEC4", 34962),
    "WEIGHTS_0": add(WEIGHTS, U8, "VEC4", 34962, normalized=True),
    "_MUSCLE": add(MU2, U8, "VEC4", 34962),
}
ind = add(T.ravel(), U16, "SCALAR", 34963)

nodes = [{"name": "Body", "mesh": 0, "skin": 0}]
bone_node = {}
for b in KEEP_BONES:
    bone_node[b] = len(nodes)
    nodes.append({"name": b})
for b in KEEP_BONES:
    p = bones[b]["parent"]
    hpos = H[b]
    if p is None:
        nodes[bone_node[b]]["translation"] = hpos.tolist()
    else:
        nodes[bone_node[b]]["translation"] = (hpos - H[kept_ancestor(p)]).tolist()
        nodes[bone_node[kept_ancestor(p)]].setdefault("children", []).append(bone_node[b])
    nodes[bone_node[b]]["extras"] = {"tail": joints[bones[b]["tail"]].tolist()}
ibm = np.zeros((len(KEEP_BONES), 16), np.float32)
for i, b in enumerate(KEEP_BONES):
    m = np.eye(4, dtype=np.float32)
    m[:3, 3] = -H[b]
    ibm[i] = m.T.ravel()  # column-major
ibm_acc = add(ibm, F32, "MAT4")

gltf = {
    "asset": {"version": "2.0", "generator": "RepSutra build_human.py (MakeHuman CC0 assets)",
              "copyright": "Base mesh, targets, skeleton and weights: MakeHuman, CC0 1.0"},
    "extensionsUsed": ["KHR_mesh_quantization"],
    "extensionsRequired": ["KHR_mesh_quantization"],
    "scene": 0,
    "scenes": [{"nodes": [0, bone_node["root"]]}],
    "nodes": nodes,
    "meshes": [{"name": "Body", "primitives": [{"attributes": attrs, "indices": ind, "material": 0}]}],
    "materials": [{"name": "Skin", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1],
                   "metallicFactor": 0, "roughnessFactor": 0.55}}],
    "skins": [{"joints": [bone_node[b] for b in KEEP_BONES], "inverseBindMatrices": ibm_acc,
               "skeleton": bone_node["root"]}],
    "accessors": accessors,
    "bufferViews": views,
    "buffers": [{"byteLength": len(blob)}],
    "extras": {"posScale": POS_SCALE, "zones": {k: round(float(v), 4) for k, v in ZONES.items()}, "muscles": ["chest", "frontDelts", "sideDelts", "rearDelts", "biceps", "triceps",
                           "forearms", "lats", "traps", "lowerBack", "abs", "obliques", "glutes",
                           "quads", "hamstrings", "calves"]},
}
js = json.dumps(gltf, separators=(",", ":")).encode()
while len(js) % 4:
    js += b" "
while len(blob) % 4:
    blob += b"\0"
with open(OUT, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
    f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
    f.write(struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
print(f"rig fit: hip {dhip:+.3f} m");print(f"{OUT}: {N} verts, {len(T)} tris, {len(KEEP_BONES)} bones, {(12 + 16 + len(js) + len(blob)) / 1024:.0f} KB")
for name in ("upperarm01.L", "lowerarm01.L", "wrist.L", "upperleg01.L", "lowerleg01.L", "foot.L", "neck01", "head", "root"):
    print(name, np.round(H[name], 3).tolist())
