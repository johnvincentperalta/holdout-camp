"""Rigged animals. Each is a set of parts, and every part belongs to one bone, so the game can walk, graze and flap them.
build(name) -> (mesh, joints, rig). rig = {'kind', 'bones': [[parent, x, y, z], ...]}; bone 0 is the body.
Faces +Z, feet on y=0. The merged mesh is also what the GLB exporter writes."""
import math
import numpy as np
from lowpoly import Mesh, hull, beam

def ring(x, y, z, rx, ry, n=8):
    return [[x+rx*math.sin(2*math.pi*(k+.5)/n), y+ry*math.cos(2*math.pi*(k+.5)/n), z] for k in range(n)]

def tube(rings, color, n=8):
    """Rounded body along z through (y, z, half width, half height)."""
    m = Mesh()
    for a, b in zip(rings, rings[1:]):
        m += hull(ring(0, a[0], a[1], a[2], a[3], n)+ring(0, b[0], b[1], b[2], b[3], n), color)
    return m

def limb(top, knee, foot, r0, r1, r2, color, hoof=None, n=6):
    """Upper and lower leg, and a hoof or paw, as two meshes."""
    up = beam(top, knee, r0, color, r1, n=n)
    low = beam(knee, foot, r1, color, r2, n=n)
    x, y, z = foot
    low += hull([[x+sx*r2*1.25, y+dy, z+dz] for sx in (-1, 1) for dy, dz in ((-y, -r2), (-y, r2*2.0), (r2, -r2*.8), (r2*.6, r2*1.3))], hoof or color)
    return up, low

def ball(x, y, z, w, h, d, color):
    """A small faceted knob: eyes, noses, tufts."""
    return hull([[x+sx*w/2, y, z] for sx in (-1, 1)]+[[x, y+sy*h/2, z] for sy in (-1, 1)]+[[x, y, z+sz*d/2] for sz in (-1, 1)]+
                [[x+sx*w*.33, y+sy*h*.33, z+sz*d*.33] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)], color)

def cone(base, tip, r, color, n=5): return beam(base, tip, r, color, 0, n=n)

class Rig:
    def __init__(s, kind): s.kind, s.bones, s.parts = kind, [], []
    def bone(s, parent, pivot): s.bones.append([parent, *map(float, pivot)]); return len(s.bones)-1
    def add(s, bone, mesh): s.parts.append((bone, mesh))
    def done(s, k=1.0):
        m = Mesh(); joints = []
        for bone, mesh in s.parts:
            m += mesh.scale(k) if k != 1.0 else mesh
            joints += [bone]*mesh.tris
        bones = [[b[0], b[1]*k, b[2]*k, b[3]*k] for b in s.bones]
        return m, np.array(joints, int), {'kind': s.kind, 'bones': bones}

# bones of a four-legged animal, in the order the game expects
def quad(body, neck, tail, front, hind):
    r = Rig('quad')
    r.bone(-1, body); r.bone(0, neck); r.bone(0, tail)
    for (x, hy, hz), (_, ky, kz) in ((front, front_knee(front)), (hind, hind_knee(hind))):
        for side in (1, -1):
            up = r.bone(0, (x*side, hy, hz)); r.bone(up, (x*side, ky, kz))
    return r
def front_knee(f): return (f[0], f[1]*.5, f[2]+.01)
def hind_knee(h): return (h[0], h[1]*.52, h[2]-.07)
FL, FR, BL, BR = 3, 5, 7, 9

def legs(r, front, hind, radii, color, hoof):
    r0, r1, r2 = radii
    for first, (x, y, z), knee in ((FL, front, front_knee(front)), (BL, hind, hind_knee(hind))):
        for side, b in ((1, first), (-1, first+2)):
            thick = 1.0 if first == FL else 1.35
            up, low = limb((x*side, y+.03, z), (knee[0]*side, knee[1], knee[2]), (x*side, r2*1.1, z+(.015 if first == FL else .005)), r0*thick, r1, r2, color, hoof)
            r.add(b, up); r.add(b+1, low)

def canine(coat, back, belly, k, wolf):
    front, hind = (.085, .3, .17), (.09, .31, -.19)
    r = quad((0, .34, 0), (0, .4, .22), (0, .4, -.27), front, hind)
    r.add(0, tube([(.35, -.3, .075, .08), (.37, -.2, .11, .12), (.35, -.02, .1, .1), (.36, .14, .13, .14), (.38, .24, .09, .11)], coat))
    r.add(0, tube([(.43, -.24, .06, .045), (.45, .0, .065, .045), (.47, .2, .075, .055)], back))
    r.add(0, ball(0, .3, .19, .17, .15, .18, belly))
    head = tube([(.41, .2, .085, .1), (.52, .3, .065, .07)], coat)
    head += tube([(.53, .27, .09, .085), (.56, .34, .1, .09), (.53, .43, .06, .06)], coat)
    head += tube([(.515, .42, .055, .045), (.5, .53, .034, .03)], back if wolf else belly)
    head += ball(0, .515, .545, .05, .04, .04, 'black')
    for s in (-1, 1):
        head += cone((s*.06, .61, .31), (s*.085, .74 if wolf else .70, .29), .042, back)
        head += ball(s*.052, .578, .405, .028, .026, .028, 'yellow' if wolf else 'black')
        head += ball(s*.07, .515, .37, .05, .07, .07, belly)
    r.add(1, head)
    tail = beam((0, .41, -.27), (0, .36 if wolf else .52, -.42), .035, coat, .06, n=6)
    tail += cone((0, .36 if wolf else .52, -.42), (0, .25 if wolf else .66, -.53), .06, back if wolf else belly, n=6)
    r.add(2, tail)
    legs(r, front, hind, (.042, .03, .023), coat, back)
    return r.done(k)

def deer():
    front, hind = (.11, .62, .27), (.12, .65, -.29)
    r = quad((0, .72, 0), (0, .82, .34), (0, .83, -.45), front, hind)
    r.add(0, tube([(.76, -.47, .1, .11), (.76, -.33, .18, .19), (.73, -.02, .16, .17), (.74, .22, .18, .19), (.78, .4, .11, .14)], 'brown_cap'))
    r.add(0, ball(0, .62, -.02, .24, .09, .55, 'cream'))
    r.add(0, ball(0, .8, -.47, .19, .19, .08, 'cream'))
    head = tube([(.82, .3, .095, .125), (1.06, .47, .06, .08), (1.26, .55, .052, .062)], 'brown_cap', 7)
    head += tube([(1.27, .5, .075, .08), (1.31, .6, .09, .09), (1.27, .72, .052, .056), (1.245, .82, .033, .033)], 'brown_cap', 7)
    head += ball(0, 1.245, .835, .06, .05, .045, 'black')
    for s in (-1, 1):
        head += ball(s*.075, 1.33, .645, .026, .03, .032, 'black')
        head += hull([[s*.06, 1.34, .54], [s*.19, 1.45, .5], [s*.1, 1.38, .49], [s*.09, 1.4, .555]], 'brown_cap')
        for a, b, w in (((s*.04, 1.37, .57), (s*.13, 1.6, .52), .024), ((s*.13, 1.6, .52), (s*.17, 1.83, .58), .018), ((s*.10, 1.52, .54), (s*.2, 1.62, .67), .017), ((s*.15, 1.71, .55), (s*.27, 1.79, .5), .015)):
            head += beam(a, b, w, 'cream', w*.55, n=5)
    r.add(1, head)
    r.add(2, cone((0, .84, -.45), (0, .8, -.6), .05, 'cream', n=6))
    legs(r, front, hind, (.055, .033, .024), 'brown_cap', 'bark_d')
    return r.done()

def goat():
    front, hind = (.1, .34, .18), (.11, .36, -.19)
    r = quad((0, .42, 0), (0, .5, .24), (0, .55, -.3), front, hind)
    r.add(0, tube([(.47, -.31, .09, .1), (.46, -.2, .16, .16), (.43, .0, .17, .17), (.46, .17, .14, .16), (.5, .28, .08, .11)], 'cream'))
    r.add(0, ball(.11, .5, -.08, .12, .14, .2, 'sandbag'))
    head = tube([(.5, .2, .075, .1), (.66, .33, .055, .062)], 'cream', 7)
    head += tube([(.69, .29, .065, .07), (.7, .37, .08, .085), (.65, .47, .052, .058), (.62, .54, .036, .04)], 'cream', 7)
    head += ball(0, .63, .55, .06, .045, .03, 'sandbag_d') + cone((0, .59, .45), (0, .47, .46), .03, 'sandbag')
    for s in (-1, 1):
        head += ball(s*.07, .715, .405, .026, .024, .03, 'black')
        head += hull([[s*.06, .72, .32], [s*.19, .7, .31], [s*.11, .66, .33], [s*.1, .7, .37]], 'sandbag')
        head += beam((s*.045, .76, .34), (s*.08, .87, .28), .028, 'bark_d', .02, n=5) + cone((s*.08, .87, .28), (s*.11, .89, .18), .02, 'bark_d')
    r.add(1, head)
    r.add(2, cone((0, .54, -.29), (0, .67, -.37), .045, 'cream', n=6))
    legs(r, front, hind, (.045, .03, .025), 'sandbag_d', 'bark_d')
    return r.done()

def rabbit():
    front, hind = (.055, .12, .09), (.085, .14, -.08)
    r = quad((0, .15, 0), (0, .2, .08), (0, .17, -.16), front, hind)
    r.add(0, tube([(.14, -.17, .06, .065), (.17, -.08, .11, .11), (.16, .03, .09, .09), (.18, .11, .06, .07)], 'sandbag_d'))
    head = tube([(.24, .07, .06, .065), (.265, .13, .078, .075), (.24, .2, .044, .044)], 'sandbag_d', 7)
    head += ball(0, .245, .212, .026, .022, .018, 'red')
    for s in (-1, 1):
        head += beam((s*.033, .31, .11), (s*.055, .44, .07), .023, 'sandbag', .032, n=5) + cone((s*.055, .44, .07), (s*.062, .5, .05), .032, 'sandbag')
        head += ball(s*.062, .283, .165, .022, .026, .024, 'black')
    r.add(1, head)
    r.add(2, ball(0, .17, -.19, .085, .085, .075, 'white'))
    for first, (x, y, z), thick, fz in ((FL, front, .028, .02), (BL, hind, .05, .05)):
        for side, b in ((1, first), (-1, first+2)):
            up, low = limb((x*side, y+.02, z), (x*side, y*.5, z+(.01 if first == FL else -.035)), (x*side, .025, z+fz), thick, .022, .018, 'sandbag_d', 'sandbag')
            r.add(b, up); r.add(b+1, low)
    return r.done()

# birds: body, head, (unused), legs on 3 and 5, wings on 11 and 12 keeps the same slots as the four-legged ones
def bird(pivot_body, pivot_head, leg_x, leg_y, wing_x, wing_y):
    r = Rig('bird')
    r.bone(-1, pivot_body); r.bone(0, pivot_head); r.bone(0, (0, pivot_body[1], -.12))
    r.bone(0, (leg_x, leg_y, 0)); r.bone(0, (-leg_x, leg_y, 0))
    r.bone(0, (wing_x, wing_y, 0)); r.bone(0, (-wing_x, wing_y, 0))
    return r

def chicken(body='white', wing='cream', k=1.0):
    r = bird((0, .22, 0), (0, .27, .08), .048, .15, .085, .26)
    r.add(0, tube([(.27, -.15, .045, .05), (.23, -.07, .095, .095), (.22, .04, .1, .1), (.26, .12, .055, .075)], body))
    head = beam((0, .25, .09), (0, .37, .14), .052, body, .042, n=7) + ball(0, .39, .15, .095, .095, .1, body)
    head += cone((0, .385, .19), (0, .36, .26), .025, 'orange') + ball(0, .45, .15, .026, .06, .085, 'red') + ball(0, .34, .19, .022, .045, .022, 'red')
    for s in (-1, 1): head += ball(s*.047, .405, .165, .016, .02, .02, 'black')
    r.add(1, head)
    for dx, y in ((-.035, .38), (0, .42), (.035, .38)): r.add(2, cone((dx*.5, .27, -.12), (dx*1.4, y, -.25), .04, wing))
    for s, leg, w in ((1, 3, 5), (-1, 4, 6)):
        foot = beam((s*.048, .15, 0), (s*.05, .015, .005), .014, 'orange', n=5)
        for dx in (-.035, 0, .035): foot += cone((s*.05, .012, .005), (s*.05+dx, .006, .075), .012, 'orange', n=4)
        r.add(leg, foot)
        r.add(w, hull([[s*.085, .29, .07], [s*.085, .28, -.08], [s*.115, .24, .03], [s*.105, .23, -.11], [s*.08, .18, .03], [s*.08, .2, -.08]], wing))
    return r.done(k)

def crow():
    r = bird((0, .15, 0), (0, .19, .07), .035, .11, .06, .19)
    r.add(0, tube([(.17, -.14, .025, .02), (.155, -.07, .065, .055), (.16, .03, .075, .07), (.19, .09, .045, .055)], 'black'))
    head = ball(0, .235, .11, .1, .095, .11, 'black') + cone((0, .235, .15), (0, .215, .25), .025, 'metal_d')
    for s in (-1, 1): head += ball(s*.043, .25, .135, .018, .018, .018, 'white')
    r.add(1, head)
    r.add(2, hull([[x, y, z] for x, y, z in ((-.03, .17, -.1), (.03, .17, -.1), (-.065, .165, -.27), (.065, .165, -.27), (0, .185, -.12))], 'black'))
    for s, leg, w in ((1, 3, 5), (-1, 4, 6)):
        r.add(leg, beam((s*.035, .11, 0), (s*.04, .008, .01), .01, 'metal_d', n=4) + cone((s*.04, .01, .0), (s*.04, .004, .06), .012, 'metal_d', n=4))
        r.add(w, hull([[s*.055, .21, .07], [s*.055, .2, -.08], [s*.085, .17, .03], [s*.2, .19, -.07], [s*.19, .2, -.12], [s*.055, .15, -.03]], 'black'))
    return r.done()

ANIMALS = {
    'SM_Dog_A': lambda: canine('brown_cap', 'bark_d', 'cream', 1.0, False),
    'SM_Wolf_A': lambda: canine('stone_d', 'metal_d', 'stone_l', 1.45, True),
    'SM_Deer_A': deer, 'SM_Goat_A': goat, 'SM_Rabbit_A': rabbit, 'SM_Chicken_A': chicken, 'SM_Crow_A': crow,
}
_cache = {}
def build(name):
    if name not in _cache: _cache[name] = ANIMALS[name]()
    m, j, rig = _cache[name]
    return Mesh(m.v.copy(), m.c.copy()), j, rig
