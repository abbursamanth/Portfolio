"""Pose the CC0 MakeHuman base body into a grounded half lotus (chin mudra) and export it as one GLB.

  blender -b -P scripts/pose_body.py -- <dir with base.obj, default.mhskel, default_weights.mhw, t/*.target> <out.glb> [preview prefix]

Space: decimetres, y up, +z front, -x the body's right side (same as glTF).
uv.x = position along the limb or torso in the rest pose, 0..1 (contour lines); uv.y = how much the vertex breathes.
"""
import bpy, sys, os, json
import numpy as np
from mathutils import Matrix, Vector

src, out, *rest = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
P = lambda *a: os.path.join(src, *a)
V, F, grp = [], [], None
for l in open(P("base.obj")):
    t = l.split()
    if not t: continue
    if t[0] == "v": V.append([float(x) for x in t[1:4]])
    elif t[0] == "g": grp = t[1]
    elif t[0] == "f" and grp == "body": F.append([int(x.split("/")[0]) - 1 for x in t[1:]])
V = np.array(V)
for f, w in (("caucasian-male-young", .34), ("asian-male-young", .33), ("african-male-young", .33),
             ("universal-male-young-averagemuscle-averageweight", .40), ("universal-male-young-averagemuscle-minweight", .20), ("universal-male-young-maxmuscle-averageweight", .40), ("eye-left", 1), ("eye-right", 1)):
    for l in open(P("t", f + ".target")):
        if l[0] != "#" and l.strip():
            i, *d = l.split(); V[int(i)] += w * np.array(d, float)

sk = json.load(open(P("default.mhskel")))
J = {k: V[v].mean(0) for k, v in sk["joints"].items()}
bones = {k: (b["parent"], J[b["head"]], J[b["tail"]]) for k, b in sk["bones"].items()}
head = lambda b: bones[b][1]

unit = lambda a: np.asarray(a, float) / np.linalg.norm(a)
perp = lambda a, u: unit(np.asarray(a, float) - np.dot(a, u) * u)
def frame(u, f):
    u = unit(u); f = perp(f, u); return np.column_stack([u, f, np.cross(u, f)])
def rot(ax, deg):
    return np.array(Matrix.Rotation(np.radians(deg), 3, Vector(ax)))
def swing(a, b):
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
def mix(A, B, t):
    return np.array(Matrix(A.tolist()).to_quaternion().slerp(Matrix(B.tolist()).to_quaternion(), t).to_matrix())

G = {}  # global rotation per bone; anything unset follows its parent
G["head"] = rot((1, 0, 0), 3)
for S, s in ((".R", -1), (".L", 1)):
    m = lambda x, y, z: np.array([s * x, y, z], float)
    top = S == ".R"
    # leg: sukhasana. Knees low and level, shins cross on the floor in front, each foot slides under the opposite shin
    H, K0, A0 = head("upperleg01" + S), head("lowerleg01" + S), head("foot" + S)
    l1, l2 = np.linalg.norm(K0 - H), np.linalg.norm(A0 - K0)
    K = H + l1 * unit(m(.70, -.05, .71))
    A = K + l2 * unit(np.array([s * -.35, H[1] - (.22 if top else .42), H[2] + (3.75 if top else 2.45)]) - K)
    R = frame(K - H, A - K) @ frame(K0 - H, [0, 0, -1]).T
    G["upperleg01" + S] = mix(swing(K0 - H, K - H), R, .55); G["upperleg02" + S] = R
    Rs = frame(A - K, H - K) @ frame(A0 - K0, [0, 0, -1]).T
    toe, sole = (m(-.98, -.02, .10), m(.0, .35, -.94)) if top else (m(-.98, -.10, .02), m(.0, .35, -.94))
    Rf = frame(toe, sole) @ frame([0, 0, 1], [0, -1, 0]).T
    G["lowerleg01" + S] = Rs; G["lowerleg02" + S] = mix(Rs, Rf, .4); G["foot" + S] = Rf
    # arm: wrist resting on the thigh, elbow soft and slightly back
    Sh, E0, W0 = head("upperarm01" + S), head("lowerarm01" + S), head("wrist" + S)
    a1, a2 = np.linalg.norm(E0 - Sh), np.linalg.norm(W0 - E0)
    W = K - 1.45 * unit(K - H) + m(-.10, .98, .10); d = W - Sh; L = np.linalg.norm(d)
    if L > .975 * (a1 + a2): L = .975 * (a1 + a2); W = Sh + unit(d) * L
    u = unit(d); x = (a1**2 - a2**2 + L**2) / (2 * L)
    E = Sh + u * x + perp(m(.12, 0, -.99), u) * np.sqrt(a1**2 - x**2)
    Ra = frame(E - Sh, W - E) @ frame(E0 - Sh, W0 - E0).T
    G["upperarm01" + S] = mix(swing(E0 - Sh, E - Sh), Ra, .5); G["upperarm02" + S] = Ra
    hu = unit(head("finger3-1" + S) - W0); lat = head("finger2-1" + S) - head("finger5-1" + S)
    pn = np.cross(hu, lat); pn = perp(pn if pn @ m(-1, -1, 0) > 0 else -pn, hu)
    Rh = frame(m(.30, -.20, .93), m(-.16, 1, .24)) @ frame(hu, pn).T
    Rl = frame(W - E, Sh - E) @ frame(W0 - E0, Sh - E0).T
    G["lowerarm01" + S] = mix(Rl, frame(W - E, m(-.2, .8, .6)) @ frame(W0 - E0, pn).T, .4)
    G["lowerarm02" + S] = frame(W - E, m(-.15, 1, .4)) @ frame(W0 - E0, pn).T
    G["wrist" + S] = Rh
    # chin mudra: index curls in, thumb swings to meet it, the rest stay relaxed
    ax = np.cross(hu, pn)
    for f, c in ((2, (46, 44, 26)), (3, (10, 14, 10)), (4, (12, 16, 10)), (5, (14, 18, 12))):
        t = 0
        for i, a in enumerate(c): t += a; G[f"finger{f}-{i+1}{S}"] = Rh @ rot(ax, t)
    p, R_ = head("finger2-1" + S), np.eye(3); t = 0
    for i, a in enumerate((46, 44, 26)):
        t += a; b = bones[f"finger2-{i+1}{S}"]; p = p + rot(ax, t) @ (b[2] - b[1])
    b0, tip = head("finger1-1" + S), bones["finger1-3" + S][2]
    G["finger1-1" + S] = Rh @ mix(np.eye(3), swing(tip - b0, p - b0), .8)
    print(S, "knee", K.round(2), "ankle", A.round(2), "wrist", W.round(2))

done = {}
def solve(b):
    if b not in done:
        par, h, _ = bones[b]
        if par is None: done[b] = (np.eye(3), h)
        else:
            Rp, hp = solve(par); done[b] = (G.get(b, Rp), hp + Rp @ (h - bones[par][1]))
    return done[b]

n = max(map(max, F)) + 1
acc = np.zeros((n, 3)); tot = np.zeros(n); flat = np.zeros(n); big = np.zeros(n); arm = np.zeros(n); chest = np.zeros(n); ends = np.zeros(n)
for b, ws in json.load(open(P("default_weights.mhw")))["weights"].items():
    R, h = solve(b); ws = [w for w in ws if w[0] < n]
    if not ws: continue
    i = np.array([w[0] for w in ws]); w = np.array([w[1] for w in ws])
    acc[i] += w[:, None] * ((V[i] - bones[b][1]) @ R.T + h); tot[i] += w; big[i] = np.maximum(big[i], w)
    if any(k in b for k in ("upperarm", "lowerarm", "wrist", "finger", "metacarpal")): arm[i] += w
    if b in ("spine01", "spine02") or "breast" in b: chest[i] += w
    if any(k in b for k in ("wrist", "finger", "metacarpal", "foot", "toe")): ends[i] += w
    if "breast" in b: big[i] = 0; flat[i] = 1
X = acc / tot[:, None]; arm /= tot; chest /= tot; soft = 1 - big / tot

# linear skinning pinches at deep folds: relax only where several bones share a vertex
e = np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))]); e = np.vstack([e, e[:, ::-1]])
deg = np.bincount(e[:, 0], minlength=n)[:, None].clip(1)
near = np.maximum(np.clip(soft * 2.2, 0, .8) * np.clip(1 - 2 * ends / tot, 0, 1), flat * .8)[:, None] * (V[:n, 1] < 5.6)[:, None]
for _ in range(14):
    a = np.zeros((n, 3)); np.add.at(a, e[:, 0], X[e[:, 1]]); X += near * (a / deg - X)

line = V[:n, 1].copy()
for S in (".R", ".L"):
    a, b, c = head("upperarm01" + S), head("lowerarm01" + S), head("wrist" + S); k = (V[:n, 0] * a[0] > 0) & (arm > 0)
    p = V[:n][k]; u1, u2 = unit(b - a), unit(c - b)
    along = np.maximum((p - a) @ u1, 0); past = (p - b) @ u2
    along = np.where((p - b) @ unit(u1 + u2) > 0, np.linalg.norm(b - a) + past, np.minimum(along, np.linalg.norm(b - a)))
    line[k] = line[k] * (1 - arm[k]) + (a[1] - along) * arm[k]
lo, hi = line.min(), line.max(); line = (line - lo) / (hi - lo); print("line span dm", hi - lo)

floor = X[:, 1].min(); X[:, 1] -= floor
y = X[:, 1]; X[:, 0] *= 1 + (1 - arm) * (.05 * np.exp(-((y - 5.1) / .8) ** 2) - .10 * np.exp(-((y - 2.75) / .75) ** 2))   # a waist, and ribs above it
# everything grow_nerves.py needs to grow in the rest pose and then follow the body
names = list(bones); wt = np.zeros((n, len(names)), np.float32)
for b, ws in json.load(open(P("default_weights.mhw")))["weights"].items():
    for i, w in ws:
        if i < n: wt[i, names.index(b)] = w
np.savez(P("posed.npz"), rest=V[:n], posed=X, weights=wt, names=names, faces=np.array([f if len(f) == 4 else f + f[:1] for f in F]),
         R=np.array([solve(b)[0] for b in names]), T=np.array([solve(b)[1] - [0, floor, 0] for b in names]),
         heads=np.array([bones[b][1] for b in names]), tails=np.array([bones[b][2] for b in names]))
print("height", X[:, 1].max().round(2), {b: (solve(b)[1] - [0, floor, 0]).round(2).tolist() for b in ("root", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "head")})
# ---- what he wears: a dhoti cut from the body itself and let drape, hair wound into a knot, a string of beads
sc = bpy.context.scene
wsum = lambda keys: sum(wt[:, i] for i, b in enumerate(names) if any(k in b for k in keys)) / tot
def add(name, verts, faces, u, v, sub=1):
    me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in verts], [], faces); me.update(); me.shade_smooth()
    uv = me.uv_layers.new(name="uv"); at = np.array([l.vertex_index for l in me.loops])
    uv.data.foreach_set("uv", np.column_stack([np.asarray(u)[at], 1 - np.asarray(v)[at]]).ravel())   # glTF flips v
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if sub: m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = sub; m.uv_smooth = "NONE"
    return o
def normals(P):
    N = np.zeros((n, 3))
    for f in F:
        q = P[f[:4]]; k = np.cross(q[2] - q[0], q[-1] - q[1]); N[f] += k
    return N / np.linalg.norm(N, axis=1)[:, None].clip(1e-9)
def shell(name, keep, lift, relax, edge=14):
    P = X.copy(); fs = [f for f in F if keep[f].all()]
    used = np.zeros(n, bool); used[np.concatenate(fs)] = True
    for _ in range(relax):
        a = np.zeros((n, 3)); k = used[e].all(1); np.add.at(a, e[k, 0], P[e[k, 1]]); d = np.bincount(e[k, 0], minlength=n)[:, None]
        P = np.where((d > 3), P + .5 * (a / d.clip(1) - P), P)
    # smooth the cut edge, then keep the cloth outside the skin
    es = {}
    for f in fs:
        for i in range(len(f)): k = tuple(sorted((f[i], f[(i + 1) % len(f)]))); es[k] = es.get(k, 0) + 1
    rim = np.array([k for k, c in es.items() if c == 1]); rim = np.vstack([rim, rim[:, ::-1]])
    for _ in range(edge):
        a = np.zeros((n, 3)); np.add.at(a, rim[:, 0], P[rim[:, 1]]); d = np.bincount(rim[:, 0], minlength=n)[:, None]
        P = np.where(d > 0, P + .5 * (a / d.clip(1) - P), P)
    N = normals(X); P += N * np.maximum(0, lift - ((P - X) * N).sum(1))[:, None]; P[:, 1] = P[:, 1].clip(0)
    idx = np.cumsum(used) - 1
    return P, used, [[int(idx[i]) for i in f] for f in fs]
add("body", X, F, line, chest)

hip = head("upperleg01.L")[1]; foot_y = head("foot.L")[1]
legs = (wsum(("leg", "pelvis", "root", "spine05", "spine04")) > .5) & (V[:n, 1] < hip + 1.35) & (V[:n, 1] > foot_y + .30)
P, used, fs = shell("dhoti", legs, .09, 24)
add("dhoti", P[used], fs, line[used], chest[used] * 0)

# the pleated end of the dhoti, gathered at the lap and fanned out on the floor
gu, gv = 61, 26; q = [(u, v) for v in np.linspace(0, 1, gv) for u in np.linspace(-1, 1, gu)]
fall = lambda v, k: np.interp(v, (0, .30, .62, .84, 1), ((1.75, 1.45, 1.18, .30, .02), (.95, 2.1, 3.75, 4.35, 4.95))[k])
soft_ = lambda v, k: np.mean([fall(np.clip(v + d, 0, 1), k) for d in np.linspace(-.09, .09, 7)])
pv = np.array([(u * (.42 + 1.55 * v ** 1.3), soft_(v, 0) * (1 - .10 * u * u), soft_(v, 1) - .5 * u * u * v + (.03 + .08 * v) * np.sin(u * 27)) for u, v in q])
add("pleats", pv, [[i * gu + j, i * gu + j + 1, (i + 1) * gu + j + 1, (i + 1) * gu + j][::-1] for i in range(gv - 1) for j in range(gu - 1)], [u * .28 for u, v in q], np.zeros(len(q)))

hy, hz = V[:n, 1].max(), J[sk["bones"]["head"]["head"]][2]
isHead = wsum(("head",)) > .6; top_ = hy - V[:n, 1]; z = V[:n, 2] - hz
hair = isHead & (top_ < np.where(z > .75, .50, np.where(z > .1, .95, 1.75))) & ~((np.abs(V[:n, 0]) > .72) & (top_ > 1.0))
P, used, fs = shell("hair", hair, .07, 4)
add("hair", P[used], fs, (P[used][:, 1] * .02), chest[used] * 0)
Rhd, hd = solve("head"); up = Rhd @ np.array([0, 1, -.42]); up /= np.linalg.norm(up)
crown = X[isHead][np.argmax(X[isHead] @ up)]
def lathe(name, prof, at_, ax, k=28):
    a = unit(np.cross(ax, [0, 0, 1])); b = np.cross(ax, a); vs = [at_ + ax * h + (a * np.cos(t) + b * np.sin(t)) * r_ for r_, h in prof for t in np.linspace(0, 2 * np.pi, k, endpoint=False)]
    q = len(prof); fs = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(q - 1) for j in range(k)]
    fs = [f[::-1] for f in fs]; return np.array(vs), fs, np.repeat([h for _, h in prof], k)
knot = [(.05, -.12), (.25, -.08), (.24, .0), (.21, .05), (.30, .10), (.385, .21), (.40, .33), (.34, .46), (.22, .55), (.08, .60), (.01, .605)]
kv, kf, kh = lathe("knot", knot, crown - up * .04, up)
add("knot", kv, kf, kh * .02, kh * 0)

from mathutils.bvhtree import BVHTree
tree = BVHTree.FromPolygons([Vector(p) for p in X], F); neck = solve("neck01")[1] - [0, floor, 0]
def strand(y_back, drop, half, count, size, name):
    vs, fs, off, path = [], [], 0, []
    for t in np.linspace(0, 2 * np.pi, 361)[:-1]:   # hangs down the chest, passes behind the neck
        x, front = np.sin(t) * half, np.cos(t); y = y_back - drop * max(front, 0) ** .8
        o_ = Vector((neck[0] + x, y, 6 if front > 0 else -6)); hit = tree.ray_cast(o_, Vector((0, 0, -1 if front > 0 else 1)))
        if hit[0]: path.append(np.array(hit[0]) + np.array(hit[1]) * size * 1.25)
    path = np.array(path)
    for _ in range(6): path = (np.roll(path, 1, 0) + path * 2 + np.roll(path, -1, 0)) / 4
    seg = np.linalg.norm(np.roll(path, -1, 0) - path, axis=1); cum = np.concatenate([[0], np.cumsum(seg)])
    for c in np.linspace(0, cum[-1], count, endpoint=False):
        i = min(np.searchsorted(cum, c, "right") - 1, len(path) - 1); p = path[i] + (path[(i + 1) % len(path)] - path[i]) * (c - cum[i]) / max(seg[i], 1e-6)
        for a_ in range(5):
            for b_ in range(8):
                th, ph = np.pi * a_ / 4, 2 * np.pi * b_ / 8; vs.append(p + size * np.array([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)]))
        fs += [[off + a_ * 8 + b_, off + a_ * 8 + (b_ + 1) % 8, off + (a_ + 1) * 8 + (b_ + 1) % 8, off + (a_ + 1) * 8 + b_] for a_ in range(4) for b_ in range(8)]; off += 40
    add(name, np.array(vs), fs, np.zeros(len(vs)), np.zeros(len(vs)), 0)
strand(neck[1] + .05, 2.0, .80, 60, .085, "beads")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_materials="NONE", export_apply=True)

if rest:
    cols = {"dhoti": (.75, .22, .12, 1), "pleats": (.8, .3, .18, 1), "hair": (.05, .04, .05, 1), "knot": (.05, .04, .05, 1), "beads": (.45, .2, .1, 1)}
    for o in sc.objects: o.color = cols.get(o.name, (.72, .55, .42, 1))
    sc.display.shading.color_type = "OBJECT"; sc.world = bpy.data.worlds.new("w"); sc.world.color = (.85, .78, .65)
    sc.render.engine = "BLENDER_WORKBENCH"; sc.render.resolution_x = sc.render.resolution_y = 900
    sc.display.shading.show_cavity = True; sc.display.shading.show_object_outline = True
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
    for nm, pos, at_, lens in (("front", (0, -30, 4.9), (0, 0, 4.9), 95), ("q", (-19, -22, 9), (0, 0, 4.6), 95), ("top", (0, -2, 34), (0, -1.4, 1), 95), ("hand", (-3, -20, 9), (0, -2.6, 1.2), 130)):
        cam.location = pos; cam.data.lens = lens; cam.data.type = "ORTHO"; cam.data.ortho_scale = {"hand": 7.5}.get(nm, 11.5)
        cam.rotation_euler = (Vector(at_) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = rest[0] + nm + ".png"; bpy.ops.render.render(write_still=True)
