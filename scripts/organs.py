"""Bake the heart (sculpted from distance fields) and the brain (ICBM 152 surface volume) into one GLB.

  python scripts/organs.py <surface.bin.gz> <work dir>
  blender -b -P scripts/organs.py -- <work dir> <out.glb>

Heart: 2 units tall, +z front, apex to the viewer's right. Brain: 2 units front to back, +z front.
"""
import sys, os, gzip
import numpy as np

def bake(src, out):
    from scipy.ndimage import gaussian_filter
    from skimage.measure import marching_cubes
    def save(name, vol, level, to):
        v, f, _, _ = marching_cubes(vol, level); np.savez(os.path.join(out, name), v=to(v), f=f); print(name, len(v), len(f))
    b = np.frombuffer(gzip.open(src).read(), np.uint8).reshape(159, 188, 153).astype(np.float32) / 255
    save("brain", gaussian_filter(b, .55), .46, lambda v: (v[:, [2, 0, 1]] - [76, 79, 94]) / 88)

    n = 190; lo, hi = -1.55, 1.75; ax = np.linspace(lo, hi, n)
    P = np.stack(np.meshgrid(ax, ax, ax, indexing="ij"), -1).astype(np.float32)
    def cone(p, a, b, ra, rb):
        a, b = np.array(a, np.float32), np.array(b, np.float32); d = b - a; h = np.clip(((p - a) @ d) / (d @ d), 0, 1)
        return np.linalg.norm(p - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h)
    def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
    def curve(pts, m=22):
        p = np.array([pts[0], *pts, pts[-1]], float); o = []
        for i in range(1, len(p) - 2):
            for t in np.linspace(0, 1, m // (len(pts) - 1) + 2)[:-1]:
                a, b, c, d = p[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        return np.array(o + [pts[-1]])
    def tube(pts, r0, r1=None, D=None):
        q = curve(pts); r = np.linspace(r0, r1 or r0, len(q)); d = None
        for i in range(len(q) - 1): c = cone(P, q[i], q[i + 1], r[i], r[i + 1]); d = c if d is None else np.minimum(d, c)
        return d
    muscle = lambda p: smin(cone(p, (.10, .16, -.12), (.62, -.98, .30), .60, .17), cone(p, (-.34, .14, .20), (.40, -.78, .40), .47, .15), .10)
    body = muscle(P)
    body = smin(body, cone(P, (-.62, .16, -.02), (-.58, .48, -.02), .36, .30), .06)      # right atrium
    body = smin(body, cone(P, (.05, .46, -.42), (.36, .44, -.40), .38, .34), .06)        # left atrium
    body = smin(body, cone(P, (.46, .46, -.02), (.60, .34, .22), .17, .09), .05)         # its ear
    body = smin(body, cone(P, (-.44, .52, .22), (-.24, .56, .36), .17, .10), .05)        # the right ear
    vessels = tube([(-.06, .40, .02), (-.16, .86, .06), (-.02, 1.22, -.04), (.26, 1.24, -.28), (.40, .92, -.50), (.42, .1, -.74)], .205, .15)
    for a, b in (((-.12, 1.25, -.02), (-.24, 1.70, .02)), ((.06, 1.34, -.12), (.06, 1.74, -.10)), ((.24, 1.33, -.26), (.34, 1.74, -.26))): vessels = smin(vessels, cone(P, a, b, .085, .07), .05)
    vessels = np.minimum(vessels, tube([(-.02, .36, .42), (.12, .74, .34), (.30, .96, .06), (.52, 1.0, -.22), (.92, .96, -.36)], .19, .11))
    vessels = np.minimum(vessels, tube([(-.60, .50, -.06), (-.56, .95, -.06), (-.52, 1.55, -.06)], .145, .135))
    vessels = np.minimum(vessels, tube([(-.52, 0, -.22), (-.50, -.45, -.26), (-.50, -.75, -.26)], .15, .14))
    for y, s in ((.52, 1), (.30, 1), (.52, -1), (.30, -1)): vessels = np.minimum(vessels, cone(P, (.2 + .2 * s, y, -.5), (.2 + .72 * s, y + .08, -.62), .10, .08))
    d = smin(body, vessels, .045)
    # coronaries: drawn as curves, then pressed onto the muscle
    def press(p):
        p = np.array(p, np.float32)
        for _ in range(8):
            g = np.array([muscle(p + e) - muscle(p - e) for e in np.eye(3, dtype=np.float32) * .01]).T; g /= np.linalg.norm(g, axis=1)[:, None]; p = p - g * (muscle(p) + .0)[:, None]
        return p
    art = [([(.16, .40, .55), (.26, .1, .66), (.42, -.35, .68), (.58, -.85, .55), (.68, -1.1, .3)], .046), ([(.26, .1, .66), (.6, -.1, .5), (.8, -.5, .2)], .032), ([(.36, -.2, .7), (.66, -.45, .45), (.8, -.8, .2)], .028),
           ([(.24, .12, .66), (.0, -.1, .8), (-.1, -.4, .8)], .028), ([(.4, -.35, .68), (.2, -.55, .75), (.12, -.75, .7)], .024), ([(-.1, .42, .5), (-.5, .2, .55), (-.68, -.15, .3), (-.45, -.45, .1)], .046),
           ([(-.55, .08, .5), (-.35, -.2, .7), (-.1, -.5, .7), (.2, -.8, .6)], .030), ([(.16, .40, .5), (.6, .35, .2), (.72, .1, -.3)], .040), ([(.68, .2, 0), (.85, -.2, 0), (.85, -.7, .1)], .030)]
    for pts, r in art:
        q = press(curve(pts, 26))
        for i in range(len(q) - 1): d = smin(d, cone(P, q[i], q[i + 1], r * (1 - .6 * i / len(q)), r * (1 - .6 * (i + 1) / len(q))), .02)
    g = (hi - lo) / (n - 1)
    save("heart", d, 0, lambda v: (v * g + lo - [.06, .2, 0]) / 1.4)

def export(work, out):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, faces, flip in (("heart", 26000, False), ("brain", 60000, True)):
        z = np.load(os.path.join(work, name + ".npz")); v, f = z["v"], z["f"]
        me = bpy.data.meshes.new(name); me.from_pydata([(x, -c, y) for x, y, c in v.tolist()], [], (f[:, ::-1] if flip else f).tolist()); me.update(); me.shade_smooth()
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, faces / len(f))
        vol = sum(p.center.dot(p.normal) * p.area for p in me.polygons) / 3; print(name, "volume", round(vol, 3))   # negative = inside out
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_materials="NONE", export_apply=True)

if "--" in sys.argv: export(*sys.argv[sys.argv.index("--") + 1:])
else: bake(*sys.argv[1:])
