"""SurvivalPack03: crafting, power, water, medical, defence, wildlife and ruin assets."""
import math
import numpy as np
from lowpoly import *
import animals

S = []
def asset(name, folder, note=''):
    def deco(fn):
        def make(lod):
            return Asset(name,'SurvivalPack03/'+folder, hard(folder, lod, lambda: fn(rng(name),lod)), 'none' if folder == 'Wildlife' else 'box', note=note, snap=False)
        S.append(make); return fn
    return deco

def table(w,d,h,top='wood_l'):
    m = box(w,.1,d,top,y=h-.1)
    for x in (-1,1):
        for z in (-1,1): m += box(.1,h-.1,.1,'wood_d',x=x*(w/2-.08),z=z*(d/2-.08))
    return m + box(w-.16,.06,d-.16,'wood_d',y=.25)

@asset('SM_Workbench_A','Crafting')
def _(r,l):
    m = table(1.7,.8,.9) + box(1.7,.8,.07,'wood',y=.9,z=-.37)
    for i,c in enumerate(['metal_d','metal','red','metal_d']): m += box(.08,.35,.05,c,x=-.6+i*.4,y=1.15,z=-.31)
    return m + box(.3,.18,.22,'metal',x=.5,y=.9) + box(.45,.05,.12,'metal_d',x=-.4,y=.9,z=.1) + box(.16,.22,.16,'flame_c',x=-.72,y=.9,z=-.15) + box(.4,.3,.3,'wood',x=.3,y=.31)
@asset('SM_ResearchDesk_A','Crafting')
def _(r,l):
    m = table(1.7,.85,.85)
    m += box(.6,.42,.06,'metal_d',x=-.35,y=1.0,z=-.22) + box(.52,.34,.02,'blue',x=-.35,y=1.04,z=-.18) + box(.08,.15,.08,'black',x=-.35,y=.85,z=-.22)
    m += box(.5,.02,.36,'white',x=.35,y=.85).rot(y=8) + box(.3,.3,.3,'metal',x=.55,y=.85,z=-.2) + box(.45,.03,.18,'black',x=-.35,y=.85,z=.18)
    return m + box(.4,.45,.4,'wood',x=-.35,z=.75) + box(.4,.45,.06,'wood_d',x=-.35,y=.45,z=.95)
@asset('SM_Forge_A','Crafting')
def _(r,l):
    m = box(1.3,.8,1.0,'stone') + box(.6,.35,.05,'black',y=.3,z=.5) + box(.4,.22,.06,'flame',y=.34,z=.5) + box(1.4,.12,1.1,'stone_d',y=.8)
    return m + hull([[x,y,z] for y,w,d in [(.92,.6,.45),(1.5,.25,.22)] for x in (-w,w) for z in (-d,d)],'stone') + box(.4,.8,.36,'stone_d',y=1.5)
@asset('SM_Anvil_A','Crafting')
def _(r,l):
    return cyl(.28,.55,'wood_d',n=8,cap='cut') + box(.22,.14,.18,'metal_d',y=.55) + box(.55,.14,.22,'metal',y=.69) + hull([[.27,.7,-.09],[.27,.7,.09],[.27,.82,-.09],[.27,.82,.09],[.52,.8,0]],'metal')

@asset('SM_CookPot_A','Cooking')
def _(r,l):
    m = Mesh()
    for i in range(3):
        a = i*2.094+.5; m += beam([.75*math.cos(a),0,.75*math.sin(a)],[0,1.65,0],.045,'wood_d')
    m += cyl(.2,.3,'black',.3,9 if not l else 6,y=.55) + cyl(.3,.1,'black',.27,9 if not l else 6,y=.85,cap='brown_cap') + beam([0,.95,0],[0,1.6,0],.012,'metal_d')
    for i in range(8):
        a = i*.785; m += blob(.13,'stone',r,.52*math.cos(a),.07,.52*math.sin(a),0,.2,.7)
    return m + cyl(.2,.38,'flame',0,5,y=.02) + cyl(.1,.45,'flame_c',0,5,y=.05)
@asset('SM_Oven_Stone_A','Cooking')
def _(r,l):
    return box(1.3,.7,1.1,'stone') + blob(.62,'cream',r,0,.95,0,1,.04,.8) + box(.42,.34,.1,'black',y=.78,z=.56) + box(.25,.18,.11,'flame',y=.8,z=.56) + cyl(.14,.5,'rust',n=8,y=1.3,z=-.2)

def genset(m=Mesh()):
    m = box(1.3,.12,.8,'black') + box(1.2,.55,.7,'hazard',y=.12) + box(.5,.35,.04,'metal_d',x=-.25,y=.22,z=.36)
    m += box(1.24,.1,.74,'black',y=.67) + cyl(.12,.14,'metal',n=8,x=.3,y=.77) + box(.2,.12,.03,'red',x=.3,y=.45,z=.36)
    for x in (-.62,.62): m += box(.06,.8,.06,'metal_d',x=x,z=.38) + box(.06,.8,.06,'metal_d',x=x,z=-.38)
    for i in range(5): m += box(.04,.34,.03,'black',x=.3+i*.07,y=.24,z=-.36)
    for i in range(4): m += box(.44,.025,.03,'metal_l',x=-.25,y=.27+i*.075,z=.385)
    m += beam([-.45,.72,-.15],[-.45,1.12,-.15],.06,'rust',n=8) + beam([-.45,1.1,-.15],[-.62,1.18,-.15],.075,'black',n=8)
    for x in (-.5,.5): m += box(.14,.1,.9,'metal_d',x=x)
    return m + box(1.3,.05,.05,'metal_d',y=.8,z=.38) + box(1.3,.05,.05,'metal_d',y=.8,z=-.38)
asset('SM_Generator_A','Power')(lambda r,l: genset())
@asset('SM_SolarPanel_A','Power')
def _(r,l):
    m = sum(box(.12,h,.12,'wood_d',x=x,z=z) for x in (-1.1,1.1) for z,h in [(.6,.45),(-.6,1.25)])
    panel = box(2.6,.08,1.7,'metal_l')
    for i in range(4):
        for j in range(3): panel += box(.6,.03,.5,'blue',x=-.96+i*.64,y=.08,z=-.55+j*.55)
    return m + panel.rot(x=33).move(0,.86,0)
@asset('SM_Floodlight_A','Power')
def _(r,l):
    m = beam([0,.3,0],[0,2.8,0],.05,'hazard',n=6)
    for i in range(3):
        a = i*2.094; m += beam([.5*math.cos(a),0,.5*math.sin(a)],[0,.5,0],.035,'metal_d')
    m += box(.8,.07,.07,'metal_d',y=2.75)
    for x in (-.3,.3): m += box(.4,.3,.18,'black',x=x,y=2.8) + box(.32,.22,.02,'flame_c',x=x,y=2.84,z=.1)
    return m

@asset('SM_Well_A','Water')
def _(r,l):
    n = 8 if l else 12
    m = cyl(.75,.7,'stone',n=n,cap='stone_l') + cyl(.55,.02,'water',n=n,y=.7)
    for x in (-.72,.72): m += box(.13,1.9,.13,'wood_d',x=x)
    m += beam([-.72,1.45,0],[.72,1.45,0],.05,'wood') + beam([0,1.45,0],[0,1.0,0],.012,'cream') + cyl(.14,.22,'wood',.17,8,y=.8)
    return m + hull([[x,y,z] for x in (-.95,.95) for y,z in [(1.85,.65),(1.85,-.65),(2.3,0)]],'roof')
@asset('SM_WaterTank_A','Water')
def _(r,l):
    n = 9 if l else 14
    m = sum(box(.14,1.3,.14,'wood_d',x=x,z=z) for x in (-.55,.55) for z in (-.55,.55)) + box(1.4,.12,1.4,'wood',y=1.3)
    m += cyl(.68,1.35,'blue',n=n,y=1.42) + cyl(.68,.15,'blue',.3,n,y=2.77)
    for y in (1.7,2.4): m += cyl(.7,.07,'metal_d',n=n,y=y)
    return m

@asset('SM_MedicalBed_A','Medical')
def _(r,l):
    m = box(.85,.12,1.9,'white',y=.6) + box(.7,.12,.4,'water_l',y=.72,z=-.68) + box(.87,.05,1.1,'water',y=.71,z=.3)
    for x in (-.38,.38):
        for z in (-.85,.85): m += box(.06,.6,.06,'metal_l',x=x,z=z)
    return m
@asset('SM_MedicalCabinet_A','Medical')
def _(r,l):
    return box(.8,1.6,.45,'white') + box(.3,.09,.02,'red',y=1.1,z=.235) + box(.09,.3,.02,'red',y=.995,z=.235) + box(.04,.2,.04,'metal_d',x=.25,y=.7,z=.24)

@asset('SM_Turret_A','Defense')
def _(r,l):
    m = sum(beam([.6*math.cos(a),0,.6*math.sin(a)],[0,.8,0],.06,'metal_d') for a in (0,2.09,4.19)) + cyl(.12,.45,'metal',n=8,y=.7)
    for a in (0,2.09,4.19):
        x,z = .6*math.cos(a), .6*math.sin(a); m += box(.24,.07,.24,'metal',x=x,z=z) + bolt(x,.07,z,.04,'metal_l',axis=1)
    for s in (-1,1): m += box(.22,.46,.09,'metal',x=s*.23,y=1.08,z=.34)
    m += box(.26,.28,.34,'canvas_d',x=-.34,y=1.02) + sum((box(.05,.04,.09,'hazard',x=-.24+i*.035,y=1.31+i*.012,z=.05) for i in range(4)), Mesh())
    m += cyl(.19,.1,'metal_d',n=10,y=1.02) + beam([0,1.3,1.02],[0,1.3,1.2],.095,'metal_d',n=8)
    return m + box(.4,.32,.55,'metal_d',y=1.12) + beam([0,1.3,.25],[0,1.3,1.1],.06,'black',n=6) + box(.24,.24,.3,'hazard',x=.3,y=1.12) + box(.08,.1,.14,'red',y=1.44,z=.1)

@asset('SM_Scarecrow_A','Farming')
def _(r,l):
    m = beam([0,0,0],[0,1.5,0],.05,'wood_d') + beam([-.65,1.25,0],[.65,1.25,0],.04,'wood_d')
    return m + box(.45,.55,.22,'blue',y=.8) + box(.95,.16,.16,'blue',y=1.18) + box(.28,.28,.26,'sand',y=1.4) + cyl(.3,.04,'brown_cap',n=8,y=1.68) + cyl(.17,.18,'brown_cap',.12,8,y=1.71)
@asset('SM_Locker_A','Storage')
def _(r,l):
    return box(.7,1.7,.55,'canvas') + sum(box(.42,.04,.02,'black',y=1.3+i*.09,z=.28) for i in range(3)) + box(.05,.18,.05,'metal_l',x=.22,y=.85,z=.29)
@asset('SM_Shelf_Stocked_A','Storage')
def _(r,l):
    m = sum(box(.08,1.7,.5,'metal_d',x=x) for x in (-.65,.65))
    for y in (.15,.75,1.35):
        m += box(1.3,.06,.5,'metal',y=y)
        for i in range(3): m += box(r.uniform(.25,.34),r.uniform(.2,.36),.34,['wood','wood_l','canvas'][int(r.integers(3))],x=-.4+i*.4,y=y+.06)
    return m
@asset('SM_Chest_A','Storage')
def _(r,l):
    m = box(1.0,.45,.6,'wood') + hull([[x,y,z] for x in (-.5,.5) for y,z in [(.45,.3),(.45,-.3),(.65,.18),(.65,-.18)]],'wood_l')
    for x in (-.36,.36): m += box(.08,.67,.63,'metal_d',x=x)
    return m + box(.12,.14,.04,'hazard',y=.34,z=.32)

@asset('SM_Deer_A','Wildlife','faces +Z')
def _(r,l): return animals.build('SM_Deer_A')[0]

def wheels(xs, zhalf, rad, missing=None):
    m = Mesh()
    for x in xs:
        for side in (-1, 1):
            z = side*zhalf
            if (x, side) == missing: m += cyl(rad*.4, .3, 'metal_d', x=x, y=.04, z=z-side*.12, n=8); continue
            m += beam([x,rad,z-.14],[x,rad,z+.14],rad,'black',n=12) + beam([x,rad,z-.15],[x,rad,z+.15],rad*.56,'metal',n=8) + beam([x,rad,z-.17],[x,rad,z+.17],rad*.2,'rust',n=6)
    return m
def slab(profile, half, color, top=1.0, mid=.8):
    return hull([[x, y, z*(half if y < mid else half*top)] for x, y in profile for z in (-1, 1)], color)
def glass(points, half, color='metal_d'):
    """a flush pane on both flanks"""
    return sum((hull([[x,y,side*z] for x,y,z in points]+[[x,y,side*(z-.05)] for x,y,z in points], color) for side in (-1,1)), Mesh())
def ends(front, back, half, y=.62):
    m = box(.16,.2,half*2+.06,'metal_l',x=front,y=.38) + box(.16,.2,half*2+.06,'metal_d',x=back,y=.38)
    for z in (-half*.62, half*.62): m += box(.06,.15,.3,'cream',x=front,y=y,z=z) + box(.06,.15,.22,'red',x=back,y=y,z=z)
    return m
def doors(xs, half, handle):
    m = Mesh()
    for side in (-1,1):
        for x in xs: m += box(.028,.5,.02,'black',x=x,y=.45,z=side*(half+.004)) + box(.17,.045,.03,'metal_l',x=x+handle,y=.82,z=side*(half+.008))
        m += box(.55,.26,.018,'wood_d',x=1.3,y=.48,z=side*(half+.002))
    return m

@asset('SM_CarWreck_A','Ruins')
def _(r,l):
    """An abandoned saloon at full size (4.4 m): one wheel gone, bonnet up, rust through the paint."""
    m = slab([(-2.15,.4),(2.12,.4),(2.22,.66),(2.05,.9),(.9,1.0),(-1.5,1.04),(-2.17,.88)], .9, 'rust')
    m += slab([(-1.38,1.02),(.76,.98),(.3,1.46),(-.86,1.5)], .84, 'metal', .84, 1.2)
    m += slab([(-.9,1.48),(.33,1.44),(.18,1.57),(-.78,1.6)], .72, 'rust', .96, 1.55)
    m += glass([(-1.17,1.08,.83),(-.38,1.07,.83),(-.38,1.4,.76),(-.86,1.41,.76)], .84)
    m += glass([(-.26,1.07,.83),(.54,1.05,.83),(.24,1.39,.76),(-.26,1.4,.76)], .84)
    m += hull([[x,y,z] for x,y in ((.8,1.0),(.34,1.43),(.76,.98),(.3,1.42)) for z in (-.72,.72)], 'metal_d')
    m += box(1.15,.05,1.6,'metal_d',x=1.45,y=.94) + hull([[x,y,z] for x,y in ((.95,1.0),(1.0,1.08),(1.9,1.72),(1.98,1.66)) for z in (-.8,.8)], 'rust')
    m += box(.6,.26,.66,'black',x=1.5,y=.82) + box(.28,.18,.32,'metal',x=1.42,y=1.02,z=.18) + cyl(.14,.16,'metal_l',x=1.72,y=.95,z=-.26)
    m += ends(2.2,-2.17,.9,.68) + doors((-.32,.62), .9, -.26)
    m = m.rot(z=-1.6) + wheels((-1.4,1.42), .84, .38, (1.42,1))
    return m + beam([2.1,.12,1.35],[2.1,.12,1.62],.37,'black',n=12)

@asset('SM_CarWreck_B','Ruins')
def _(r,l):
    """A pickup (5 m) with its load bed full of junk."""
    m = slab([(-2.45,.5),(2.4,.5),(2.5,.8),(2.35,1.08),(1.35,1.2),(-2.45,1.16)], .95, 'canvas_d')
    m += slab([(-.5,1.18),(1.32,1.18),(.9,1.86),(-.42,1.9)], .92, 'canvas', .86, 1.4)
    m += slab([(-.44,1.88),(.93,1.84),(.8,1.96),(-.36,1.98)], .78, 'canvas_d', .96, 1.9)
    m += glass([(-.32,1.28,.91),(.3,1.27,.9),(.3,1.76,.82),(-.3,1.77,.82)], .9) + glass([(.42,1.27,.9),(1.14,1.26,.9),(.84,1.75,.82),(.42,1.76,.82)], .9)
    m += hull([[x,y,z] for x,y in ((1.36,1.2),(.94,1.82),(1.32,1.18),(.9,1.8)) for z in (-.8,.8)], 'metal_d')
    for side in (-1,1): m += box(1.9,.3,.1,'canvas_d',x=-1.5,y=1.14,z=side*.9)
    m += box(.1,.3,1.9,'rust',x=-2.42,y=1.14) + box(.55,.42,.55,'wood',x=-1.9,y=1.16,z=.3) + box(.42,.3,.5,'wood_d',x=-1.2,y=1.16,z=-.35)
    m += cyl(.27,.62,'rust',n=9,x=-1.35,y=1.16,z=.42) + box(.9,.08,.14,'metal_l',x=-1.5,y=1.4,z=-.1).rot(y=2)
    m += ends(2.48,-2.46,.95,.86) + doors((-.02,.95), .95, -.26)
    return m + wheels((-1.55,1.6), .9, .45)

@asset('SM_CarWreck_C','Ruins')
def _(r,l):
    """A delivery van (4.8 m), its side door slid open."""
    m = slab([(-2.4,.45),(2.3,.45),(2.4,.9),(2.25,1.2),(1.55,1.34),(-2.4,1.34)], .96, 'white')
    m += slab([(-2.4,1.32),(1.6,1.32),(1.05,2.18),(-2.34,2.22)], .96, 'white', .9, 1.5)
    m += glass([(.35,1.46,.945),(1.36,1.45,.945),(1.0,2.0,.89),(.35,2.02,.89)], .93)
    m += hull([[x,y,z] for x,y in ((1.62,1.34),(1.1,2.14),(1.58,1.32),(1.06,2.12)) for z in (-.84,.84)], 'metal_d')
    m += box(1.1,1.34,.03,'black',x=-.55,y=.62,z=.962) + box(1.05,1.36,.07,'concrete',x=-1.66,y=.61,z=1.0) + box(.5,.35,.5,'sandbag',x=-.6,y=.62,z=.6)
    m += box(2.6,.22,.02,'orange',x=-.9,y=1.02,z=-.965) + box(.7,.3,.02,'rust',x=-1.9,y=.5,z=-.967) + box(.5,.25,.02,'rust',x=1.1,y=.5,z=.967)
    m += ends(2.38,-2.41,.96,.94) + doors((.24,1.3), .96, -.26)
    return m + wheels((-1.55,1.55), .9, .42, (-1.55,-1))

def gable(w, d, y, rise, c, over=.3):
    """a pitched roof with its ridge running along x"""
    return sum((hull([[x,yy,zz] for x in (-w/2-over, w/2+over) for yy,zz in ((y+rise,0),(y+rise-.14,0),(y-.06,side*(d/2+over)),(y+.08,side*(d/2+over)))], c) for side in (-1,1)), Mesh())
def gable_ends(w, d, y, rise, c):
    return sum((hull([[x+t,yy,zz] for t in (-.1,.1) for yy,zz in ((y,-d/2),(y,d/2),(y+rise-.1,0))], c) for x in (-w/2+.1, w/2-.1)), Mesh())
def shell(w, d, h, c):
    return box(w,h,.2,c,z=d/2-.1) + box(w,h,.2,c,z=-d/2+.1) + box(.2,h,d,c,x=w/2-.1) + box(.2,h,d,c,x=-w/2+.1)
def window(x, y, z, boarded, side=False):
    m = box(1.0,.95,.06,'black') + box(1.14,.09,.12,'wood_l',y=-.09) + box(1.14,.09,.1,'wood_l',y=.95)
    if boarded: m += box(1.2,.16,.08,'wood',y=.2,z=.04) + box(1.2,.16,.08,'wood_d',y=.58,z=.04)
    else: m += box(.06,.95,.08,'wood_l') + box(1.0,.06,.08,'wood_l',y=.46)
    if side: m = m.rot(y=90)
    return m.move(x,y,z)
def door(x, z, ajar=False):
    return box(1.05,2.05,.06,'black',x=x,z=z) + box(.95,1.98,.08,'wood_d',x=x-(.35 if ajar else 0),z=z+(.3 if ajar else .04)) + box(.08,.08,.08,'metal_l',x=x+.3,y=1.0,z=z+.09)
def garden(r, w, d):
    m = box(w+.5,.14,d+.5,'concrete_d') + box(1.2,.06,1.2,'concrete',z=d/2+.7)
    for i in range(8):
        m += box(r.uniform(.15,.5),r.uniform(.06,.18),r.uniform(.15,.4),['concrete','wood_d','stone_d'][i%3],x=r.uniform(-w/2-.6,w/2+.6),z=d/2+r.uniform(.2,.9))
    for x,z in [(-w/2-.4,d/2+.2),(w/2+.3,-d/2+.6),(-w/2-.2,-d/2-.3)]:
        m += blob(.42,'leaf_d',r,x,.25,z,sub=0,jit=.2,sq=.8)
    return m

@asset('SM_House_A','Ruins')
def _(r,l):
    """A one-storey house with boarded windows and a hole through the roof."""
    w,d,h = 5.8,4.6,2.6
    m = garden(r,w,d) + shell(w,d,h,'cream') + gable_ends(w,d,h,1.4,'cream') + gable(w,d,h,1.4,'roof')
    m += door(0, d/2+.01) + window(-1.9,.95,d/2,True) + window(1.9,.95,d/2,False) + window(-w/2,.95,.2,True,True) + window(w/2,.95,-.3,False,True) + window(-1.2,.95,-d/2,False)
    m += box(1.1,.08,.9,'black',y=0).rot(x=30).move(1.3,3.35,1.05) + box(.5,1.4,.5,'rust',x=-1.8,y=3.0,z=-.7)
    return m + box(1.9,.1,1.0,'wood_d',y=2.25,z=d/2+.45) + box(.1,2.2,.1,'wood',x=-.85,z=d/2+.9) + box(.1,2.2,.1,'wood',x=.85,z=d/2+.9)

@asset('SM_House_B','Ruins')
def _(r,l):
    """Burnt out: half the walls are down and the roof lies inside."""
    w,d = 5.8,4.8
    m = garden(r,w,d) + walls(r,w,d,(.7,2.7),'concrete')
    m += box(3.0,.14,2.8,'roof_d').rot(z=24).move(-1.3,1.15,-.4) + box(.6,3.9,.6,'rust',x=2.2,z=-1.6) + box(.76,.18,.76,'concrete_d',x=2.2,y=3.9,z=-1.6)
    for z in (-1.4,.1,1.5): m += beam([-2.8,2.5,z],[1.0,.5,z+.3],.09,'bark_d',.07,4)
    return m + window(-1.9,.9,d/2+.02,True) + box(.9,.5,.5,'metal_d',x=1.2,y=.14,z=.4)

@asset('SM_House_C','Ruins')
def _(r,l):
    """Two storeys of weathered boards."""
    w,d,h = 5.0,4.6,4.6
    m = garden(r,w,d) + shell(w,d,h,'sandbag_d') + gable_ends(w,d,h,1.5,'sandbag_d') + gable(w,d,h,1.5,'metal_d')
    m += box(w+.12,.16,d+.12,'wood_d',y=2.35) + door(-1.2, d/2+.01, True)
    for x,y,b in [(1.2,.95,True),(-1.2,3.0,False),(1.2,3.0,True)]: m += window(x,y,d/2,b)
    for z,y,b in [(-.9,.95,False),(.9,3.0,True)]: m += window(-w/2,y,z,b,True) + window(w/2,y,-z,not b,True)
    return m + window(0,3.0,-d/2,True) + box(1.5,.12,.9,'roof_d',x=-1.2,y=2.2,z=d/2+.4)

@asset('SM_House_D','Ruins')
def _(r,l):
    """A bungalow with a garage, its shutter half raised."""
    m = garden(r,6.4,4.4)
    body = shell(3.9,4.4,2.5,'white') + gable_ends(3.9,4.4,2.5,1.2,'white') + gable(3.9,4.4,2.5,1.2,'roof_d',.2)
    body += door(.9,2.21) + window(-.8,.95,2.2,True) + window(-1.95,.95,0,False,True)
    m += body.move(-1.25,0,0)
    m += shell(2.5,3.8,2.2,'concrete').move(1.95,0,-.3) + box(2.7,.16,4.0,'metal_d',x=1.95,y=2.2,z=-.3) + box(2.0,1.7,.04,'black',x=1.95,z=1.61)
    for i in range(4): m += box(2.0,.16,.06,'metal' if i%2 else 'metal_l',x=1.95,y=1.05+i*.16,z=1.65)
    return m + cyl(.28,.7,'rust',n=9,x=3.0,z=2.0)

def walls(r,w,d,hs,c):
    """Broken walls: segments of random height around a w x d footprint."""
    m = box(w+.3,.12,d+.3,'concrete_d')
    for side in range(4):
        L = w if side%2 == 0 else d; off = (d if side%2 == 0 else w)/2
        for i in range(5):
            if side == 0 and i == 2: continue
            h = r.uniform(*hs); s = box(L/5*1.02,h,.2,c,x=-L/2+L*(i+.5)/5,z=off)
            m += s.rot(y=90*side)
    for i in range(14):
        m += box(r.uniform(.2,.6),r.uniform(.08,.25),r.uniform(.2,.5),['concrete','stone_d','wood_d'][i%3],x=r.uniform(-w/2,w/2),z=r.uniform(-d/2,d/2),y=.1).rot(y=r.uniform(-20,20))
    return m
@asset('SM_Ruin_House_A','Ruins')
def _(r,l):
    m = walls(r,5,4,(.6,2.4),'cream')
    return m + box(2.6,.12,2.4,'roof_d').rot(z=28).move(-1.2,1.9,-.6) + box(.5,3.0,.5,'rust',x=1.9,z=-1.5)
@asset('SM_Ruin_Factory_A','Ruins')
def _(r,l):
    m = walls(r,5.4,4.4,(1.0,2.8),'concrete')
    m += cyl(.5,4.6,'rust',.38,10,x=1.5,z=-1.0) + cyl(.42,.3,'black',n=10,x=1.5,y=4.6,z=-1.0) + cyl(.8,1.6,'metal',n=10,x=-1.4,z=-.8)
    return m + beam([-1.4,1.6,-.8],[1.5,2.4,-1.0],.12,'metal_d')
@asset('SM_Ruin_Bunker_A','Ruins')
def _(r,l):
    m = box(4.6,1.6,3.4,'canvas_d') + box(5.0,.35,3.8,'concrete_d',y=1.6) + box(1.2,1.1,.1,'black',z=1.72) + box(1.5,.16,.3,'hazard',y=1.15,z=1.75)
    m += sum(box(.55,.22,.3,'sandbag',x=x,y=y,z=2.15) for y in (0,.22) for x in (-2.0,-1.4,1.4,2.0))
    return m + beam([1.6,1.9,-.8],[1.6,4.2,-.8],.06,'metal_d') + beam([1.0,3.8,-.8],[2.2,3.8,-.8],.04,'metal_d')
@asset('SM_ZombieNest_A','Ruins')
def _(r,l):
    m = blob(1.3,'moss',r,0,.3,0,1,.25,.55)
    for i in range(9):
        a = i*.7; d = .9+.5*(i%3)/2
        m += blob(.3,['spruce_d','moss','leaf_d'][i%3],r,d*math.cos(a),.15,d*math.sin(a),0,.3,.7) + beam([d*math.cos(a)*.6,.3,d*math.sin(a)*.6],[d*math.cos(a)*1.3,1.1+.3*(i%2),d*math.sin(a)*1.3],.09,'bark_d',0,4)
    for i in range(4): m += blob(.22,'leaf_l',r,.55*math.cos(i*1.7),.95,.55*math.sin(i*1.7),0,.1,1.2)
    return m
