"""Camp buildings, animals and scenery for the realism update."""
import math
from lowpoly import *

R = []
def asset(name, folder):
    def deco(fn):
        R.append(lambda lod, fn=fn: Asset(name, 'RealismPack04/'+folder, hard(folder, lod, lambda: fn(rng(name))), 'box', snap=False)); return fn
    return deco
def posts(w, d, h, c='wood_d', t=.1):
    return sum((box(t, h, t, c, x=sx*w/2, z=sz*d/2) for sx in (-1,1) for sz in (-1,1)), Mesh())
def gable(w, d, y, rise, c='roof', ridge='roof_d'):
    m = Mesh()
    for s in (-1,1):
        m += hull([[x, y+dy, z] for x in (-w/2, w/2) for z, dy in ((s*d/2, 0), (s*d/2, .07), (0, rise), (0, rise+.07))], c)
    return m + box(w+.06, .07, .12, ridge, y=y+rise)
def fence(w, d, h=.6, c='wood'):
    m = Mesh()
    for k in range(5):
        a = -1 + k*.5
        for x, z in ((a*w/2, -d/2), (-w/2, a*d/2), (w/2, a*d/2)): m += box(.08, h, .08, 'wood_d', x=x, z=z)
        if k not in (2,): m += box(.08, h, .08, 'wood_d', x=a*w/2, z=d/2)
    for y in (h*.45, h*.8):
        m += box(w, .06, .05, c, y=y, z=-d/2) + box(.05, .06, d, c, x=-w/2, y=y) + box(.05, .06, d, c, x=w/2, y=y)
        for s in (-1,1): m += box(w*.3, .06, .05, c, x=s*w*.35, y=y, z=d/2)
    return m
def barrel(x, z, h=.7, r=.3, c='wood'):
    return cyl(r, h, c, x=x, z=z, cap='wood_d') + cyl(r+.02, .06, 'metal_d', x=x, y=h*.18, z=z) + cyl(r+.02, .06, 'metal_d', x=x, y=h*.75, z=z)

# ---------- buildings ----------
@asset('SM_RainBarrel_A','Water')
def _(r):
    return barrel(0, 0, .95, .42) + cyl(.36, .03, 'water', y=.93) + beam([.7,1.5,0],[.1,1.05,0],.06,'metal') + box(.08,1.5,.08,'wood_d',x=.72)
@asset('SM_Composter_A','Farming')
def _(r):
    m = posts(1.2, .9, .8)
    for y in (.1,.34,.58): m += box(1.2,.14,.05,'wood',y=y,z=-.45) + box(1.2,.14,.05,'wood',y=y,z=.45) + box(.05,.14,.9,'wood',x=-.6,y=y) + box(.05,.14,.9,'wood',x=.6,y=y)
    m += box(1.1,.5,.8,'mud') + blob(.4,'mud_l',r,x=-.2,y=.5,sq=.6)
    for i in range(7): m += box(.14,.03,.07,['leaf','leaf_d','orange'][i%3],x=-.4+i*.13,y=.72,z=-.2+(i%3)*.17)
    return m
@asset('SM_Smokehouse_A','Food')
def _(r):
    m = box(1.3,1.5,1.1,'wood') + gable(1.5,1.35,1.5,.5) + box(.5,1.0,.06,'wood_d',z=.57) + box(.06,.14,.04,'metal',x=.15,y=.5,z=.61)
    for i in range(5): m += box(.02,1.5,.02,'wood_d',x=-.52+i*.26,z=.56)
    return m + box(.22,.55,.22,'metal_d',x=.35,y=1.8,z=-.2) + box(.3,.06,.3,'black',x=.35,y=2.35,z=-.2)
@asset('SM_RootCellar_A','Food')
def _(r):
    m = blob(.95,'grass',r,y=-.15,z=-.2,sq=.75,jit=.05) + box(.9,.7,.5,'stone_d',z=.55) + box(.6,.55,.06,'wood_d',z=.82)
    for x in (-.5,.5): m += box(.14,.8,.56,'stone',x=x,z=.55)
    return m + box(1.14,.14,.6,'stone_l',y=.75,z=.55) + box(.05,.55,.02,'metal_d',z=.86) + cyl(.07,.35,'metal',x=.3,y=.75,z=-.45)
def chicken_mesh(body='white'):
    m = hull([[sx*.09,y,z] for sx in (-1,1) for y,z in ((.13,-.12),(.13,.1),(.3,-.17),(.29,.09),(.2,.16))], body)
    m += box(.1,.13,.1,body,y=.26,z=.13) + box(.04,.04,.06,'orange',y=.31,z=.21) + box(.02,.06,.07,'red',y=.39,z=.13) + box(.02,.035,.025,'black',x=-.055,y=.33,z=.16) + box(.02,.035,.025,'black',x=.055,y=.33,z=.16)
    return m + sum((box(.025,.14,.025,'orange',x=x) for x in (-.05,.05)), Mesh())
@asset('SM_ChickenCoop_A','Animals')
def _(r):
    m = posts(.9,.7,.45).move(-.35,0,-.3) + box(1.0,.7,.8,'wood_l',x=-.35,y=.4,z=-.3) + gable(1.15,1.0,1.1,.35).move(-.35,0,-.3)
    m += box(.22,.3,.04,'black',x=-.35,y=.45,z=.11) + beam([-.35,.45,.12],[-.35,.02,.55],.1,'wood_d',n=4)
    return m + fence(1.9,1.8,.45) + box(.6,.05,.4,'sand',x=.45,z=.35) + chicken_mesh().move(.45,0,.4) + chicken_mesh('brown_cap').rot(y=140).move(.55,0,-.35)
def goat_mesh():
    m = box(.3,.3,.6,'cream',y=.36) + box(.2,.24,.24,'cream',y=.56,z=.34) + box(.12,.1,.14,'sandbag',y=.56,z=.5)
    for x in (-.1,.1):
        for z in (-.22,.22): m += box(.07,.38,.07,'sandbag_d',x=x,z=z)
        m += beam([x*.6,.78,.32],[x*1.3,.95,.2],.025,'bark_d') + box(.02,.03,.03,'black',x=x*1.02,y=.68,z=.45)
    return m + box(.05,.1,.05,'cream',y=.62,z=-.32)
@asset('SM_GoatPen_A','Animals')
def _(r):
    return fence(3.6,3.6,.75) + gable(1.6,1.2,1.0,.3,'canvas','canvas_d').move(-.9,0,-1.0) + posts(1.4,1.0,1.0).move(-.9,0,-1.0) + box(.9,.25,.4,'wood_d',x=.9,z=1.0) + box(.8,.12,.3,'sand',x=.9,y=.25,z=1.0) + goat_mesh().rot(y=35).move(-.3,0,.3) + goat_mesh().rot(y=-110).move(.8,0,-.5)
@asset('SM_Beehive_A','Animals')
def _(r):
    m = posts(.5,.4,.35)
    for i,c in enumerate(('wood_l','cream','wood_l')): m += box(.68,.24,.55,c,y=.35+i*.25) + box(.3,.03,.02,'black',y=.4+i*.25,z=.29)
    m += box(.8,.1,.66,'metal',y=1.1)
    for i in range(6): m += box(.05,.05,.07,'yellow',x=r.uniform(-.6,.6),y=r.uniform(.6,1.4),z=r.uniform(.2,.6))
    return m
@asset('SM_HerbGarden_A','Farming')
def _(r):
    m = box(1.7,.16,1.7,'wood_d') + box(1.55,.05,1.55,'mud',y=.14)
    for i in range(3):
        for j in range(3):
            x,z = -.5+i*.5, -.5+j*.5
            for k in range(4): m += leaf([x,.18,z], k*90+i*30, .26, .1, ['leaf_l','leaf_d','moss'][(i+j)%3], 55)
            if (i+j)%2: m += box(.07,.07,.07,['white','yellow'][i%2],x=x,y=.36,z=z)
    return m
@asset('SM_FishingDock_A','Water')
def _(r):
    m = Mesh()
    for i in range(7): m += box(.95,.07,.24,'wood' if i%2 else 'wood_l',y=.2,z=-.84+i*.28)
    for x in (-.45,.45):
        for z in (-.8,.8): m += box(.13,.45,.13,'wood_d',x=x,z=z)
    return m + beam([.3,.27,.55],[.75,1.25,1.25],.018,'bark_d') + beam([.75,1.25,1.25],[.75,.05,1.35],.005,'white') + barrel(-.25,-.5,.35,.18).move(0,.27,0)
@asset('SM_Outhouse_A','Hygiene')
def _(r):
    m = box(.95,1.75,.95,'wood') + box(1.15,.1,1.15,'roof',y=1.78).rot(x=-6) + box(.58,1.45,.05,'wood_d',y=.04,z=.49)
    for x in (-.24,-.08,.08,.24): m += box(.015,1.45,.02,'bark_d',x=x,y=.04,z=.52)
    return m + box(.16,.1,.02,'black',y=1.2,z=.53) + box(.05,.12,.04,'metal',x=.2,y=.75,z=.53)
@asset('SM_WashStand_A','Hygiene')
def _(r):
    m = posts(1.1,.55,.8) + box(1.3,.08,.7,'wood_l',y=.8) + cyl(.27,.2,'metal_l',x=-.28,y=.88) + cyl(.22,.02,'water_l',x=-.28,y=1.07)
    m += cyl(.13,.34,'metal',x=.32,y=.88,cap='water') + box(.1,1.5,.1,'wood_d',x=-.68,z=-.3) + box(.1,1.5,.1,'wood_d',x=.68,z=-.3) + box(1.36,.04,.04,'wood_d',y=1.45,z=-.3)
    return m + box(.34,.45,.03,'white',x=-.2,y=1.0,z=-.3) + box(.3,.38,.03,'blue',x=.28,y=1.07,z=-.3)
@asset('SM_Bench_A','Social')
def _(r):
    m = box(1.6,.09,.42,'wood_l',y=.42) + box(1.6,.3,.07,'wood',y=.68,z=-.21)
    for x in (-.68,.68): m += box(.1,.42,.4,'wood_d',x=x) + box(.1,.6,.07,'wood_d',x=x,y=.42,z=-.21)
    return m
@asset('SM_AlarmBell_A','Defense')
def _(r):
    m = box(.12,2.3,.12,'wood_d',x=-.55) + box(.12,2.3,.12,'wood_d',x=.55) + box(1.4,.12,.16,'wood',y=2.25) + gable(1.5,.6,2.37,.25)
    return m + cyl(.34,.4,'hazard',r1=.14,y=1.65) + cyl(.36,.07,'rust',y=1.62) + box(.05,.2,.05,'metal_d',y=2.05) + beam([0,1.62,0],[.25,.8,.1],.012,'sandbag')
@asset('SM_Scarecrow_B','Farming')
def _(r):
    m = box(.09,1.7,.09,'wood_d') + box(1.2,.07,.07,'wood_d',y=1.18) + box(.45,.55,.22,'red',y=.78) + box(.95,.14,.16,'red',y=1.14)
    m += blob(.19,'sand',r,y=1.55) + cyl(.34,.04,'sandbag',y=1.68) + cyl(.18,.18,'sandbag',r1=.1,y=1.72) + box(.4,.3,.2,'blue',y=.5)
    for x in (-.6,.6): m += sum((beam([x,1.21,0],[x*1.2,1.05+i*.07,.02*i],.012,'yellow') for i in range(3)), Mesh())
    return m + sum((box(.04,.04,.02,'black',x=x,y=1.57,z=.18) for x in (-.07,.07)), Mesh())
def dog_mesh(c='brown_cap', d='bark_d', k=1.0):
    m = box(.24,.24,.52,c,y=.28) + box(.22,.22,.22,c,y=.44,z=.32) + box(.11,.09,.16,c,y=.45,z=.49) + box(.05,.05,.04,'black',y=.5,z=.57)
    for x in (-.08,.08):
        for z in (-.2,.2): m += box(.07,.3,.07,d,x=x,z=z)
        m += box(.06,.12,.04,d,x=x,y=.65,z=.3) + box(.025,.025,.02,'black',x=x*.6,y=.57,z=.44)
    return (m + beam([0,.48,-.26],[0,.66,-.44],.035,d)).scale(k)
@asset('SM_DogKennel_A','Animals')
def _(r):
    return box(.95,.6,1.0,'wood') + gable(1.1,1.0,.6,.32).rot(y=90) + box(.42,.42,.04,'black',z=.51) + cyl(.15,.09,'metal',x=.7,z=.55) + box(.2,.03,.05,'white',x=-.7,z=.6)
@asset('SM_TrainingDummy_A','Defense')
def _(r):
    m = box(1.0,.12,.12,'wood_d') + box(.12,.12,1.0,'wood_d') + box(.12,1.3,.12,'wood') + box(.5,.65,.34,'sandbag',y=.78) + blob(.2,'sandbag_d',r,y=1.66) + box(1.1,.09,.09,'wood',y=1.2)
    for i,(s,c) in enumerate(((.34,'white'),(.22,'red'),(.1,'white'))): m += box(s,s,.02,c,y=1.1-s/2,z=.18+i*.012)
    return m
@asset('SM_School_A','Social')
def _(r):
    m = box(3.6,.14,3.6,'wood_d') + posts(3.2,3.2,2.1,t=.14) + gable(3.8,3.8,2.2,.7,'canvas','canvas_d') + box(1.7,1.0,.08,'black',y=.9,z=-1.5) + box(1.8,.08,.14,'wood_l',y=.85,z=-1.46)
    for i in range(3): m += box(.45,.03,.02,'white',x=-.4+i*.35,y=1.6-i*.2,z=-1.45)
    for x in (-.8,.8):
        for z in (-.2,.8): m += box(.7,.07,.4,'wood_l',x=x,y=.55,z=z) + posts(.6,.3,.55).move(x,0,z) + box(.3,.25,.25,'wood',x=x,y=.14,z=z+.4)
    return m
@asset('SM_Windmill_A','Power')
def _(r):
    m = Mesh()
    for x in (-1,1):
        for z in (-1,1): m += beam([x*1.0,0,z*1.0],[x*.3,3.6,z*.3],.07,'wood_d')
    for y in (1.0,2.3):
        k = 1.0-y/3.6*.7
        m += box(2*k,.07,.07,'wood',y=y,z=k) + box(2*k,.07,.07,'wood',y=y,z=-k) + box(.07,.07,2*k,'wood',x=k,y=y) + box(.07,.07,2*k,'wood',x=-k,y=y)
    m += box(.6,.45,.8,'metal_d',y=3.6) + box(.05,.5,.8,'red',y=3.7,z=-.8)
    return m
@asset('SM_WindmillBlades_A','Power')
def _(r):
    m = cyl(.14,.2,'metal',x=0,y=-.1,z=0).rot(x=90)
    for k in range(4): m += (box(.34,1.35,.04,'cream',y=.25) + box(.06,1.55,.07,'wood_d',y=.05)).rot(z=k*90)
    return m
@asset('SM_FlagPole_A','Social')
def _(r):
    m = cyl(.3,.2,'stone') + cyl(.05,3.6,'metal_l') + box(.1,.1,.1,'hazard',y=3.6)
    return m + box(1.1,.7,.03,'red',x=.6,y=2.85) + box(.5,.16,.04,'white',x=.55,y=3.12)
@asset('SM_LanternPost_A','Lighting')
def _(r):
    m = box(.12,1.9,.12,'wood_d') + box(.6,.08,.08,'wood',x=.22,y=1.82) + box(.02,.22,.02,'black',x=.45,y=1.6)
    return m + box(.24,.28,.24,'flame_c',x=.45,y=1.32) + box(.3,.06,.3,'black',x=.45,y=1.6) + box(.3,.06,.3,'black',x=.45,y=1.28)
@asset('SM_MarketStall_A','Social')
def _(r):
    m = posts(1.7,1.0,1.9) + box(1.8,.1,.7,'wood_l',y=.8,z=.2) + box(1.7,.7,.06,'wood',y=.1,z=.45)
    for i in range(6): m += box(.33,.07,1.35,'red' if i%2 else 'white',x=-.83+i*.332,y=1.9).rot(x=0)
    for i,c in enumerate(('red','yellow','leaf_l','orange')): m += sum((blob(.1,c,r,x=-.6+i*.4+dx,y=.95,z=.2,sub=0) for dx in (-.08,.08)), Mesh())
    return m
def logs(x,z,n,l=1.1):
    m = Mesh()
    for row in range(n):
        for k in range(n-row): m += beam([x-l/2,.13+row*.22,z-(n-row-1)*.13+k*.26],[x+l/2,.13+row*.22,z-(n-row-1)*.13+k*.26],.13,'bark',n=6,cap='cut')
    return m
@asset('SM_Woodshed_A','Food')
def _(r):
    return posts(1.6,1.1,1.3) + box(1.9,.1,1.5,'roof',y=1.34).rot(x=-7) + logs(0,0,4,1.4) + box(.3,.3,.3,'bark_d',x=.65,z=.75) + box(.04,.5,.04,'wood_l',x=.65,y=.3,z=.75) + box(.2,.14,.05,'metal',x=.73,y=.7,z=.75)
@asset('SM_Memorial_A','Social')
def _(r):
    m = box(1.4,.18,.9,'stone_d') + box(1.0,.14,.6,'stone',y=.18) + hull([[sx*.32,.32,sz*.12] for sx in (-1,1) for sz in (-1,1)]+[[sx*.22,1.55,sz*.08] for sx in (-1,1) for sz in (-1,1)]+[[0,1.72,0]],'stone_l')
    for i in range(4): m += box(.34,.03,.02,'stone_d',y=.6+i*.18,z=.13)
    for x,c in ((-.42,'red'),(.4,'yellow'),(.3,'white')): m += cyl(.015,.2,'leaf_d',x=x,y=.32,z=.2) + box(.08,.08,.08,c,x=x,y=.5,z=.2)
    return m
@asset('SM_Trench_A','Defense')
def _(r):
    m = box(2.0,.03,1.1,'mud')
    for s in (-1,1): m += hull([[x,y,z] for x in (-1,1) for y,z in ((0,s*.55),(0,s*.95),(.26,s*.68))],'mud_l')
    for i in range(7): m += beam([-.85+i*.28,0,-.15+(i%2)*.3],[-.75+i*.28,.4,-.05+(i%2)*.1],.035,'wood_d',r1=0)
    return m

# ---------- animals ----------
@asset('SM_Chicken_A','Animals')
def _(r): return chicken_mesh()
@asset('SM_Dog_A','Animals')
def _(r): return dog_mesh()
@asset('SM_Wolf_A','Animals')
def _(r): return dog_mesh('stone_d','black',1.45)
@asset('SM_Goat_A','Animals')
def _(r): return goat_mesh()
@asset('SM_Rabbit_A','Animals')
def _(r):
    m = blob(.13,'sandbag_d',r,y=.14,sub=0) + blob(.085,'sandbag_d',r,y=.24,z=.12,sub=0) + box(.07,.07,.07,'white',y=.15,z=-.14)
    for x in (-.04,.04): m += box(.035,.16,.03,'sandbag',x=x,y=.3,z=.09) + box(.02,.02,.02,'black',x=x,y=.27,z=.2)
    return m
@asset('SM_Crow_A','Animals')
def _(r):
    m = hull([[sx*.07,y,z] for sx in (-1,1) for y,z in ((.1,-.1),(.1,.08),(.2,-.1),(.21,.07))],'black') + box(.09,.09,.09,'black',y=.18,z=.11) + box(.03,.03,.08,'hazard',y=.21,z=.19)
    return m + box(.07,.03,.14,'metal_d',y=.16,z=-.17) + sum((box(.015,.1,.015,'metal_d',x=x) for x in (-.04,.04)), Mesh())

# ---------- scenery ----------
@asset('SM_LogPile_A','Scenery')
def _(r): return logs(0,0,3)
@asset('SM_CrateStack_A','Scenery')
def _(r):
    m = Mesh()
    for x,y,z,s in ((-.3,0,0,.6),(.32,0,.05,.55),(0,.6,0,.5)):
        m += box(s,s,s,'wood_l',x=x,y=y,z=z)
        for dy in (.02,s-.09): m += box(s+.03,.07,s+.03,'wood_d',x=x,y=y+dy,z=z)
    return m
@asset('SM_Sacks_A','Scenery')
def _(r): return sum((blob(.27,c,r,x=x,y=y,z=z,sq=1.15) + box(.12,.1,.12,c,x=x,y=y+.26,z=z) for x,y,z,c in ((-.3,.26,0,'sandbag'),(.28,.26,.1,'sand'),(0,.26,-.34,'sandbag_d'))), Mesh())
def wheel(x,y,z,rad): return beam([x-.04,y,z],[x+.04,y,z],rad,'black',n=9) + beam([x-.05,y,z],[x+.05,y,z],rad*.35,'metal',n=6)
@asset('SM_Wheelbarrow_A','Scenery')
def _(r):
    m = hull([[sx*w,y,z] for sx in (-1,1) for w,y,z in ((.2,.32,-.3),(.2,.32,.3),(.34,.62,-.46),(.34,.62,.44))],'metal') + box(.56,.04,.72,'mud',y=.56)
    for x in (-.26,.26): m += beam([x,.38,.2],[x,.55,-.85],.03,'wood') + box(.05,.36,.05,'metal_d',x=x,z=-.35)
    return m + wheel(0,.2,.45,.2)
@asset('SM_HandCart_A','Scenery')
def _(r):
    m = box(1.0,.08,1.3,'wood',y=.5)
    for x in (-.5,.5): m += box(.05,.3,1.3,'wood_l',x=x,y=.58) + wheel(x*1.2,.38,0,.38) + beam([x*.7,.54,.65],[x*.7,.35,1.45],.03,'wood_d')
    return m + box(1.0,.3,.05,'wood_l',y=.58,z=-.65) + blob(.3,'sandbag',r,y=.72,z=-.25)
@asset('SM_HayBale_A','Scenery')
def _(r):
    m = box(1.0,.55,.6,'sandbag')
    for x in (-.25,.25): m += box(.05,.58,.63,'wood_d',x=x)
    for i in range(12): m += beam([r.uniform(-.45,.45),.54,r.uniform(-.25,.25)],[r.uniform(-.55,.55),.68,r.uniform(-.3,.3)],.012,'yellow')
    return m
@asset('SM_Mushrooms_A','Scenery')
def _(r):
    m = Mesh()
    for x,z,s,c in ((0,0,1,'red'),(.2,.12,.7,'brown_cap'),(-.17,.15,.6,'red'),(.05,-.2,.5,'brown_cap')):
        m += cyl(.04*s,.17*s,'cream',x=x,z=z) + cyl(.13*s,.1*s,c,r1=.02,x=x,y=.16*s,z=z)
    return m
@asset('SM_Cattails_A','Scenery')
def _(r):
    m = Mesh()
    for i in range(7):
        x,z,h = r.uniform(-.35,.35), r.uniform(-.35,.35), r.uniform(.6,1.1)
        m += beam([x,0,z],[x+r.uniform(-.1,.1),h,z],.014,'leaf_d') + box(.06,.2,.06,'cattail',x=x,y=h*.82,z=z) + leaf([x,0,z],r.uniform(0,360),.6,.07,'leaf',70,30)
    return m
@asset('SM_LilyPads_A','Scenery')
def _(r):
    m = Mesh()
    for x,z,s in ((0,0,.26),(.45,.2,.18),(-.3,.4,.2)):
        m += fan([(x+s*math.cos(a),z+s*math.sin(a)) for a in [i*.75 for i in range(8)]],'leaf',.07)
    return m + blob(.07,'white',r,y=.12,sub=0)
@asset('SM_FallenLog_A','Scenery')
def _(r):
    return beam([-1.0,.22,0],[1.0,.2,.1],.22,'bark',n=7,cap='cut') + beam([.2,.3,.05],[.5,.75,.3],.07,'bark_d',n=5,r1=.03) + blob(.14,'moss',r,x=-.4,y=.4,sq=.5) + blob(.1,'moss',r,x=.6,y=.38,sq=.5)
@asset('SM_Bones_A','Scenery')
def _(r):
    m = blob(.14,'cream',r,x=.3,y=.12,z=.1) + box(.04,.04,.02,'black',x=.26,y=.13,z=.24) + box(.04,.04,.02,'black',x=.35,y=.13,z=.24)
    for i in range(5): m += beam([-.35+i*.1,.03,-.2],[-.35+i*.1,.18,0],.018,'white') + beam([-.35+i*.1,.18,0],[-.35+i*.1,.03,.2],.018,'white')
    return m + beam([-.5,.04,.35],[.1,.04,.45],.035,'white')
@asset('SM_RoadSign_A','Scenery')
def _(r):
    return box(.09,1.7,.09,'metal_d') + (box(.95,.55,.05,'hazard',y=1.2) + box(.6,.08,.02,'black',y=1.55,z=.04) + box(.4,.08,.02,'black',y=1.35,z=.04)).rot(z=-6)
@asset('SM_PowerPole_A','Scenery')
def _(r):
    m = cyl(.14,4.2,'bark_d',r1=.1) + box(1.5,.1,.1,'wood_d',y=3.8) + box(1.0,.08,.08,'wood_d',y=3.45)
    for x in (-.68,-.4,.4,.68): m += box(.08,.16,.08,'glass',x=x,y=3.9)
    return (m + beam([.68,3.98,0],[1.3,2.2,.3],.012,'black')).rot(z=4)
@asset('SM_BrokenFence_A','Scenery')
def _(r):
    m = Mesh()
    for i,(h,t) in enumerate(((.8,0),(.55,14),(.75,-6),(.3,30),(.82,3))): m += box(.11,h,.07,'wood_d' if i%2 else 'wood').rot(z=t).move(-.8+i*.4,0,0)
    return m + beam([-.85,.5,0],[.1,.42,0],.035,'wood') + beam([.2,.06,.15],[.95,.1,.35],.035,'wood')
@asset('SM_LaundryLine_A','Scenery')
def _(r):
    m = box(.09,1.7,.09,'wood_d',x=-1.1) + box(.09,1.7,.09,'wood_d',x=1.1) + box(2.2,.02,.02,'sandbag',y=1.62)
    for x,w,h,c in ((-.7,.45,.6,'white'),(-.1,.4,.75,'blue'),(.45,.3,.4,'red'),(.85,.26,.55,'cream')): m += box(w,h,.025,c,x=x,y=1.62-h)
    return m
@asset('SM_Rubble_A','Scenery')
def _(r):
    m = Mesh()
    for i in range(9): m += box(r.uniform(.15,.5),r.uniform(.08,.3),r.uniform(.12,.4),['stone','wood_d','stone_d','wood'][i%4]).rot(y=r.uniform(0,180),z=r.uniform(-20,20)).move(r.uniform(-.7,.7),0,r.uniform(-.7,.7))
    for i in range(3): m += beam([r.uniform(-.8,0),.08,r.uniform(-.6,.6)],[r.uniform(0,.8),r.uniform(.15,.5),r.uniform(-.6,.6)],.05,'wood_d')
    return m
