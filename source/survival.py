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

@asset('SM_CarWreck_A','Ruins')
def _(r,l):
    """An abandoned saloon: sunken on one side, bonnet up, glass gone dull, rust through the paint."""
    def slab(profile, half, color, top=1.0):
        return hull([[x, y, z*(half if y < .5 else half*top)] for x, y in profile for z in (-1, 1)], color)
    body = slab([(-1.02,.24),(1.0,.24),(1.06,.4),(.98,.56),(.42,.62),(-.72,.64),(-1.04,.54)], .5, 'rust')
    body += slab([(-.66,.62),(.36,.6),(.14,.98),(-.42,1.0)], .47, 'metal', .86)
    body += slab([(-.44,.99),(.16,.97),(.1,1.05),(-.38,1.07)], .41, 'rust', .96)
    for side in (-1, 1):                                        # side windows, pillar, door seam and handle
        for x0, x1, x2, x3 in ((-.56,-.2,-.2,-.4), (-.14,.25,.1,-.14)):
            body += hull([[x, y, side*z] for x, y, z in ((x0,.69,.47),(x1,.68,.47),(x2,.93,.432),(x3,.94,.432))]+[[x, y, side*(z-.02)] for x, y, z in ((x0,.69,.47),(x1,.68,.47),(x2,.93,.432),(x3,.94,.432))], 'metal_d')
        body += box(.02,.3,.012,'black',x=-.17,y=.3,z=side*.503) + box(.1,.028,.02,'metal_l',x=-.29,y=.53,z=side*.505)
        body += box(.34,.17,.014,'wood_d',x=.55,y=.3,z=side*.501) + box(.2,.1,.016,'rust',x=-.72,y=.42,z=side*.502)
    body += hull([[x, y, z] for x, y in ((.4,.61),(.2,.93),(.38,.6),(.18,.92)) for z in (-.4,.4)], 'metal_d')   # windscreen
    body += box(.62,.04,.9,'metal_d',x=.62,y=.56) + hull([[x, y, z] for x, y in ((.42,.62),(.44,.66),(.86,.98),(.9,.95)) for z in (-.44,.44)], 'rust')   # open bonnet over the engine bay
    body += box(.3,.14,.36,'black',x=.66,y=.5) + box(.14,.1,.18,'metal',x=.62,y=.6,z=.1) + cyl(.08,.1,'metal_l',x=.76,y=.56,z=-.14)
    for x, c in ((1.04,'metal_l'),(-1.05,'metal_d')): body += box(.1,.12,1.04,c,x=x,y=.24)
    for z in (-.3,.3): body += box(.04,.1,.18,'cream',x=1.05,y=.42,z=z) + box(.04,.09,.14,'red',x=-1.06,y=.42,z=z)
    m = body.rot(z=-3)
    for x in (-.66,.66):
        for z in (-.49,.49):
            if x > 0 and z > 0: m += cyl(.09,.14,'metal_d',x=x,y=.02,z=z-.07).rot(x=0); continue     # one wheel gone
            m += beam([x,.23,z-.09],[x,.23,z+.09],.235,'black',n=12) + beam([x,.23,z-.1],[x,.23,z+.1],.12,'metal',n=8) + beam([x,.23,z-.11],[x,.23,z+.11],.045,'rust',n=6)
    m += beam([1.05,.07,.82],[1.05,.07,1.0],.22,'black',n=12) + box(.45,.04,.3,'rust',x=.2,y=.01,z=.86).rot(y=18)
    return m.rot(y=12)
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
