"""Items shown on the reference sheets that the first three packs did not include."""
import math
import numpy as np
from lowpoly import *

X = []
def asset(name, folder, pack='SurvivalPack03'):
    def deco(fn):
        def make(lod): return Asset(name, pack+'/'+folder, hard(folder, lod, lambda: fn(rng(name),lod)), 'box', snap=False)
        X.append(make); return fn
    return deco

def legs(w,d,h,c='wood_d',t=.1):
    m = Mesh()
    for x in (-1,1):
        for z in (-1,1): m += box(t,h,t,c,x=x*(w/2-t/2),z=z*(d/2-t/2))
    return m
def table(w,d,h,top='wood_l'): return box(w,.1,d,top,y=h-.1) + legs(w,d,h-.1) + box(w-.16,.06,d-.16,'wood_d',y=.24)
def ring_(x,y,z,r,color,n=10,t=.025,axis='x'):
    m = Mesh()
    for k in range(n):
        a0,a1 = 2*math.pi*k/n, 2*math.pi*(k+1)/n
        p = lambda a: [x,y+r*math.cos(a),z+r*math.sin(a)] if axis == 'x' else [x+r*math.cos(a),y,z+r*math.sin(a)]
        m += beam(p(a0),p(a1),t,color)
    return m
def lamp_head(x,y,z): return box(.34,.26,.18,'black',x=x,y=y,z=z) + box(.27,.19,.03,'flame_c',x=x,y=y+.035,z=z+.1)
def stripes(w,y,z,h=.14,n=6):
    return sum((box(w/n,h,.03,'hazard' if i%2 else 'black',x=-w/2+w*(i+.5)/n,y=y,z=z) for i in range(n)), Mesh())

# ---- crafting stations ----
@asset('SM_DraftingTable_A','Crafting')
def _(r,l):
    top = box(1.3,.06,.8,'wood_l') + box(1.0,.012,.6,'water_l',y=.06)
    for i in range(3): top += box(.3,.008,.02,'white',x=-.25+i*.22,y=.072,z=-.1+i*.08)
    return top.rot(x=18).move(0,.92,0) + legs(1.2,.66,.84) + box(.9,.3,.5,'wood',y=.3) + box(.2,.14,.14,'blue',x=.72,y=.95,z=-.2)
@asset('SM_ComputerDesk_A','Crafting')
def _(r,l):
    m = table(1.8,.85,.85)
    for x,w in ((-.5,.55),(.14,.55)): m += box(w,.4,.07,'metal_d',x=x,y=1.08,z=-.26) + box(w-.08,.32,.02,'glass',x=x,y=1.12,z=-.215) + box(.07,.24,.07,'black',x=x,y=.85,z=-.26)
    return m + box(.32,.5,.42,'metal_d',x=.66,y=.85,z=-.12) + box(.04,.04,.02,'flame_c',x=.6,y=1.22,z=.1) + box(.5,.03,.18,'black',x=-.2,y=.85,z=.18) + box(.5,.5,.6,'metal_d',x=.55,y=.3)
@asset('SM_SmithBench_A','Crafting')
def _(r,l):
    m = table(1.5,.75,.85,'wood') + box(.34,.24,.3,'metal_d',x=-.45,y=.85) + box(.5,.1,.16,'metal',x=-.45,y=1.09)
    m += box(.55,.34,.4,'metal_d',x=.38,y=.85) + box(.42,.04,.28,'flame',x=.38,y=1.19) + box(.6,.05,.45,'black',x=.38,y=1.2) .scale(1,1,1)
    return m
# ---- cooking ----
@asset('SM_SpitRoast_A','Cooking')
def _(r,l):
    m = Mesh()
    for x in (-.75,.75): m += box(.1,1.0,.1,'wood_d',x=x) + box(.14,.08,.7,'wood_d',x=x)
    m += beam([-.85,.92,0],[.85,.92,0],.03,'metal_d') + beam([-.42,.92,0],[.42,.92,0],.16,'rust',n=8) + beam([-.3,.92,0],[.3,.92,0],.19,'red',n=8)
    for i in range(5): m += beam([-.55,.12,-.24+i*.12],[.55,.12,-.24+i*.12],.04,'bark_d')
    return m + box(.9,.08,.3,'flame',y=.04)
@asset('SM_Grill_A','Cooking')
def _(r,l):
    m = Mesh()
    for x,z in ((-.32,-.22),(.32,-.22),(-.32,.22),(.32,.22)): m += beam([x*1.15,0,z*1.15],[x,.72,z],.03,'black')
    m += box(.82,.22,.6,'black',y=.72) + box(.72,.03,.5,'flame',y=.93)
    for i in range(7): m += box(.02,.02,.52,'metal',x=-.3+i*.1,y=.97)
    return m + box(.82,.42,.05,'metal_d',y=.96,z=-.32) + ring_(.45,.3,0,.14,'black')
# ---- power ----
@asset('SM_Generator_B','Power')
def _(r,l):
    m = box(1.5,.12,.9,'black') + box(1.36,.82,.78,'metal_d',y=.12) + box(1.46,.2,.86,'hazard',y=.94) + box(.3,.1,.3,'black',x=.4,y=1.14)
    for i in range(4): m += box(.34,.05,.03,'black',x=-.32,y=.3+i*.12,z=.4)
    return m + box(.42,.5,.03,'metal',x=.34,y=.3,z=.4) + box(.06,.06,.03,'red',x=.34,y=.68,z=.43)
def cabinet(beacon):
    m = box(1.0 if not beacon else .7,.14,.5,'wood_d')
    w = .9 if not beacon else .6
    m += box(w,1.45,.42,'metal',y=.14) + box(w+.06,.07,.48,'metal_d',y=1.59) + box(.02,1.3,.02,'metal_d',y=.22,z=.22)
    m += box(.18,.18,.02,'hazard',x=-w*.24,y=1.15,z=.22) + box(.04,.12,.04,'black',x=w*.2,y=.75,z=.22)
    for i in range(3): m += box(.05,.05,.02,['red','flame_c','leaf_l'][i],x=w*.12+i*.09,y=1.3,z=.22)
    if beacon: m += cyl(.09,.13,'red',.06,n=8,y=1.66)
    return m
asset('SM_ElectricCabinet_A','Power')(lambda r,l: cabinet(False))
asset('SM_ElectricCabinet_B','Power')(lambda r,l: cabinet(True))
# ---- water ----
@asset('SM_WaterTower_A','Water')
def _(r,l):
    m = Mesh(); a = .85
    for x in (-a,a):
        for z in (-a,a): m += beam([x*1.18,0,z*1.18],[x*.82,3.0,z*.82],.09,'wood_d')
    for k in range(4):
        m += (beam([-a*1.08,.4,a*1.08],[a*.95,1.6,a*.95],.05,'wood') + beam([a*1.08,.4,a*1.08],[-a*.95,1.6,a*.95],.05,'wood')
              + beam([-a*.95,1.7,a*.95],[a*.85,2.8,a*.85],.05,'wood') + beam([a*.95,1.7,a*.95],[-a*.85,2.8,a*.85],.05,'wood')).rot(y=90*k)
    m += box(2.1,.16,2.1,'wood_d',y=3.0,top='wood') + cyl(.95,1.5,'white',n=12,y=3.16)
    for y in (3.35,4.3): m += cyl(.98,.08,'metal',n=12,y=y)
    m += cyl(1.12,.62,'red',0,n=12,y=4.66)
    for i in range(9): m += box(.4,.04,.05,'wood',y=.3+i*.32,z=a*1.2-.022*i*2)
    return m
@asset('SM_WaterPump_A','Water')
def _(r,l):
    m = box(1.4,.14,1.0,'wood_d',top='wood')
    for x in (-.45,.45): m += box(.14,1.35,.16,'canvas_d',x=x,y=.14)
    m += box(1.15,.14,.2,'canvas_d',y=1.45) + cyl(.16,.5,'canvas_d',n=8,y=.14) + beam([0,.9,0],[.75,1.6,0],.05,'metal_d') + beam([0,.55,.1],[0,.55,.45],.06,'metal')
    return m + cyl(.17,.3,'wood',.2,n=8,z=.45,y=.14) + beam([.62,1.5,0],[.62,.9,0],.015,'cut')
@asset('SM_WaterFilter_A','Water')
def _(r,l):
    m = box(1.6,.1,.9,'concrete_d') + cyl(.28,.9,'metal',n=10,x=-.1,y=.45) + cyl(.3,.1,'metal_d',n=10,x=-.1,y=1.35)
    for x in (-.65,.55): m += beam([x,.1,-.25],[x,1.7,-.25],.05,'metal_d')
    m += beam([-.65,1.7,-.25],[.55,1.7,-.25],.05,'metal_d') + beam([-.1,1.45,-.1],[-.1,1.7,-.25],.05,'metal') + beam([-.38,.6,0],[-.65,.6,-.25],.05,'metal')
    return m + box(.35,.55,.3,'blue',x=.45,y=.1,z=.1) + box(.3,.3,.4,'metal_d',x=.55,y=.65,z=.05) + beam([.18,.8,0],[.45,.55,.1],.04,'metal')
# ---- sawmill and processing ----
@asset('SM_Sawmill_A','Processing')
def _(r,l):
    m = table(1.6,.8,.85,'wood')
    disc = beam([0,.88,-.02],[0,.88,.02],.34,'metal_l',n=14)
    m += disc
    for k in range(14):
        a = 2*math.pi*k/14
        m += beam([.32*math.cos(a),.88+.32*math.sin(a),0],[.42*math.cos(a+.2),.88+.42*math.sin(a+.2),0],.035,'metal',0)
    return m + box(.6,.14,.16,'metal_d',x=-.12,y=1.02,z=-.24) + beam([-.7,.95,.22],[-.15,.95,.22],.09,'bark',n=7,cap='cut') + box(.5,.07,.18,'cut',x=.52,y=.85,z=.2)
@asset('SM_LogProcessor_A','Processing')
def _(r,l):
    m = box(2.2,.16,.9,'metal_d')
    for x in (-.85,.85): m += box(.4,.75,.75,'canvas_d',x=x,y=.16) + beam([x-.25,.62,0],[x+.25,.62,0],.14,'metal',n=8)
    m += beam([-.68,.62,0],[.68,.62,0],.27,'bark',n=9,cap='cut') + ring_(-1.12,.62,0,.3,'metal')
    return m + beam([-1.12,.62,0],[-1.12,.92,0],.03,'metal_d') + box(.3,.2,.2,'hazard',x=.85,y=.91)
@asset('SM_Crusher_A','Processing')
def _(r,l):
    m = legs(.9,.8,.5,'metal_d',.12) + box(.95,.6,.85,'metal_d',y=.5) + cyl(.16,.06,'metal',n=10,y=.8).rot(x=90).move(0,.8,.43)
    m += hull([[x,y,z] for y,w in ((1.1,.3),(1.62,.55)) for x in (-w,w) for z in (-w*.8,w*.8)],'metal') + box(.9,.03,.7,'rust',y=1.62)
    m += beam([.45,.62,0],[1.45,.1,0],.04,'metal_d') 
    for i in range(5): m += box(.18,.05,.42,'black',x=.6+i*.19,y=.56-i*.098).scale(1)
    return m + box(.08,.5,.5,'metal_d',x=1.42)
# ---- lighting and security ----
@asset('SM_StreetLight_A','Lighting')
def _(r,l):
    return box(.5,.1,.5,'concrete_d') + beam([0,0,0],[0,2.9,0],.07,'hazard') + beam([0,2.9,0],[0,3.05,.55],.06,'hazard') + box(.34,.12,.55,'black',y=3.0,z=.72) + box(.26,.03,.44,'flame_c',y=2.975,z=.72)
@asset('SM_LightTower_A','Lighting')
def _(r,l):
    m = Mesh()
    for x in (-.45,.45):
        for z in (-.45,.45): m += beam([x,0,z],[x*.55,3.1,z*.55],.07,'wood_d')
    for k in range(4): m += (beam([-.42,.3,.42],[.33,1.6,.33],.04,'wood') + beam([.33,1.6,.33],[-.26,2.9,.26],.04,'wood')).rot(y=90*k)
    return m + box(.9,.12,.9,'wood_d',y=3.1,top='wood') + lamp_head(-.22,3.22,.2) + lamp_head(.22,3.22,.2) + box(.9,.1,.9,'metal_d',y=3.52)
@asset('SM_CameraPole_A','Lighting')
def _(r,l):
    return box(.4,.1,.4,'concrete_d') + beam([0,0,0],[0,2.4,0],.08,'metal') + box(.26,.24,.55,'white',y=2.4,z=.12) + box(.3,.05,.62,'metal_l',y=2.64,z=.14) + cyl(.08,.08,'black',n=8).rot(x=90).move(0,2.52,.4) + box(.04,.04,.02,'red',x=.08,y=2.56,z=.4)
@asset('SM_RadioMast_A','Power')
def _(r,l):
    m = Mesh(); H = 5.2
    for k in range(3):
        a = 2*math.pi*k/3
        m += beam([.7*math.cos(a),0,.7*math.sin(a)],[.12*math.cos(a),H,.12*math.sin(a)],.05,'metal_d')
    for i in range(6):
        y = .35+i*.8; q = .7-(.58*y/H); q2 = .7-(.58*(y+.8)/H)
        for k in range(3):
            a,b = 2*math.pi*k/3, 2*math.pi*(k+1)/3
            m += beam([q*math.cos(a),y,q*math.sin(a)],[q*math.cos(b),y,q*math.sin(b)],.025,'metal')
            if y+.8 < H: m += beam([q*math.cos(a),y,q*math.sin(a)],[q2*math.cos(b),y+.8,q2*math.sin(b)],.02,'metal')
    for y,s in ((H,1),(H-.7,-1)): m += box(.5,.06,.06,'metal_d',y=y) + box(.08,.5,.12,'red',x=.28*s,y=y-.22)
    return m + beam([0,H,0],[0,H+.8,0],.02,'metal_l') + cyl(.06,.1,'red',n=6,y=H+.8) + box(.55,.6,.4,'metal',x=.75,z=.3)
# ---- defence support ----
@asset('SM_Hedgehog_A','Defense')
def _(r,l):
    one = beam([-.55,0,-.35],[.5,1.0,.3],.07,'wood') + beam([.55,0,-.35],[-.5,1.0,.3],.07,'wood') + beam([0,0,.6],[0,.95,-.55],.07,'wood_d')
    return one.move(-.55) + one.rot(y=25).move(.55) + beam([-1.0,.48,0],[1.0,.48,0],.06,'rust')
@asset('SM_RocketLauncher_A','Defense')
def _(r,l):
    m = Mesh()
    for k in range(3):
        a = 2*math.pi*k/3 + .5
        m += beam([.62*math.cos(a),0,.62*math.sin(a)],[0,.62,0],.07,'metal_d')
    tube = Mesh()
    for x in (-.17,.17): tube += beam([x,0,-.55],[x,0,.65],.14,'canvas',n=9) + beam([x,0,.62],[x,0,.72],.16,'metal_d',n=9) + beam([x,0,.72],[x,0,.9],.09,'red',0,n=8)
    tube += box(.12,.3,.3,'metal_d',y=-.2) + box(.66,.08,.1,'hazard',y=.12)
    return m + cyl(.18,.25,'metal',n=9,y=.55) + tube.rot(x=-22).move(0,1.02,0)
@asset('SM_PlanterBox_A','Farming')
def _(r,l):
    m = box(.9,.4,.5,'wood',top='wood_d') + box(.78,.05,.38,'mud',y=.4)
    for i in range(3):
        for k in range(5):
            m += leaf([-.26+i*.26,.44,0],k*72+i*20,.24,.11,['leaf','leaf_l','leaf_d'][(i+k)%3],48,35)
    return m
@asset('SM_Sandbags_Ring_A','Defense')
def _(r,l):
    m = Mesh()
    for row in range(3):
        for k in range(9):
            a = 2*math.pi*(k+.5*(row%2))/9
            if math.cos(a) < -.85: continue   # way in at the back
            bag = hull([[x*.36*(.8 if abs(z) > .1 else 1),y,z*.18] for x in (-1,1) for y in (0,.2) for z in (-1,1)],'sandbag' if (k+row)%3 else 'sandbag_d')
            m += bag.rot(y=-math.degrees(a)+90).move(.82*math.sin(a),row*.19,.82*math.cos(a))
    return m
