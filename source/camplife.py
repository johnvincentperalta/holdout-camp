"""Models for the camp-life buildings."""
import math
from lowpoly import *
from realism import posts, gable, fence, barrel

L = []
def asset(name, folder):
    def deco(fn):
        L.append(lambda lod, fn=fn: Asset(name, 'CampLifePack05/'+folder, hard(folder, lod, lambda: fn(rng(name))), 'box', snap=False)); return fn
    return deco
def table(w, d, h=.6, c='wood'):
    return posts(w-.15, d-.15, h, t=.09) + box(w, .08, d, c, y=h)

@asset('SM_Orchard_A','Farming')
def _(r):
    m = box(3.4,.06,3.4,'mud')
    for x in (-.85,.85):
        for z in (-.85,.85):
            m += box(.18,.8,.18,'bark',x=x,z=z) + blob(.55,'leaf',r,x=x,y=.65,z=z,sq=.85,jit=.12)
            for i in range(5): m += box(.1,.1,.1,['red','orange'][i%2],x=x+r.uniform(-.45,.45),y=r.uniform(.95,1.45),z=z+.45)
    return m
@asset('SM_MushroomLogs_A','Farming')
def _(r):
    m = Mesh()
    for k,z in enumerate((-.45,0,.45)):
        m += beam([-.75,.18,z],[.75,.18,z],.3,'bark_d')
        for i in range(4): x=-.55+i*.36+k*.05; m += box(.05,.1,.05,'cream',x=x,y=.32,z=z) + box(.17,.08,.17,['brown_cap','sand'][(i+k)%2],x=x,y=.41,z=z)
    return m
@asset('SM_RabbitHutch_A','Animals')
def _(r):
    m = posts(1.3,.7,.4) + box(1.45,.08,.85,'wood_d',y=.4) + box(.5,.55,.8,'wood_l',x=-.45,y=.48)
    for i in range(7): m += box(.03,.5,.03,'metal',x=-.15+i*.13,y=.48,z=.38)
    return m + box(1.55,.08,.95,'roof',y=1.03) + box(.22,.18,.3,'cream',x=.3,y=.48) + box(.05,.18,.05,'cream',x=.25,y=.66,z=.1) + box(.05,.18,.05,'cream',x=.35,y=.66,z=.1)
@asset('SM_DryingRack_A','Food')
def _(r):
    m = Mesh()
    for x in (-.75,.75): m += beam([x,0,.3],[x,1.3,0],.08,'wood_d') + beam([x,0,-.3],[x,1.3,0],.08,'wood_d')
    m += beam([-.85,1.3,0],[.85,1.3,0],.08,'wood') + beam([-.85,.85,.1],[.85,.85,.1],.05,'wood')
    for i in range(8): m += box(.1,.34,.05,['red','brown_cap','orange'][i%3],x=-.62+i*.18,y=.9)
    return m
@asset('SM_Cistern_A','Water')
def _(r):
    m = cyl(.8,.9,'stone',cap='stone_d') + cyl(.68,.04,'water',y=.88)
    for i in range(10): a=i*math.tau/10; m += box(.3,.16,.2,'stone_l',x=math.cos(a)*.76,y=.88,z=math.sin(a)*.76)
    return m + box(.1,1.5,.1,'wood_d',x=.85) + beam([.85,1.45,0],[.2,1.45,0],.06,'wood_d') + box(.2,.2,.2,'metal',x=.25,y=1.15)
@asset('SM_SandFilter_A','Water')
def _(r):
    m = posts(.7,.7,.5)
    for i,c in enumerate(('stone_d','sand','black')): m += barrel(0,0,.3,.36,'metal' if i%2 else 'metal_d').move(0,.5+i*.32,0)
    return m + cyl(.3,.05,'water',y=1.45) + beam([.3,.55,0],[.75,.45,0],.07,'metal') + barrel(.75,0,.35,.22)
@asset('SM_Granary_A','Storage')
def _(r):
    m = posts(2.4,2.4,.5,t=.22) + box(2.9,.14,2.9,'wood_d',y=.5) + box(2.6,1.5,2.6,'wood_l',y=.62)
    for i in range(9): m += box(.04,1.5,.04,'wood_d',x=-1.2+i*.3,y=.62,z=1.31)
    return m + gable(3.0,3.0,2.12,.9,'sand','wood_d') + box(.6,.8,.06,'wood_d',y=.7,z=1.33) + beam([0,.62,1.4],[0,0,2.0],.5,'wood',n=4)
@asset('SM_ToolShed_A','Production')
def _(r):
    m = box(1.6,1.3,.12,'wood',z=-.55) + posts(1.6,1.1,1.3) + box(1.85,.08,1.35,'roof',y=1.34)
    for i,x in enumerate((-.55,-.15,.25,.6)): m += box(.06,.8,.06,'wood_l',x=x,y=.3,z=-.45) + box(.26,.14,.08,['metal','metal_d'][i%2],x=x,y=1.05,z=-.45)
    return m + table(.9,.45,.5).move(.2,0,.15)
@asset('SM_Stonecutter_A','Production')
def _(r):
    m = box(.9,.6,.7,'stone',x=-.3) + box(.4,.3,.4,'stone_l',x=-.3,y=.6) + beam([-.5,1.0,0],[0,1.05,0],.06,'wood_d') + box(.16,.22,.16,'metal_d',x=0,y=.95)
    for i in range(6): m += box(.3,.22,.3,['stone_l','stone_d'][i%2],x=.55+r.uniform(-.2,.2),y=(i//3)*.22,z=-.4+(i%3)*.38)
    return m
@asset('SM_CartShed_A','Production')
def _(r):
    m = posts(1.8,1.6,1.2) + gable(2.1,1.9,1.2,.4)
    m += box(1.1,.35,.7,'wood_l',y=.35) + beam([.5,.5,.25],[1.2,.2,.25],.06,'wood_d') + beam([.5,.5,-.25],[1.2,.2,-.25],.06,'wood_d')
    for s in (-1,1): m += cyl(.3,.1,'wood_d',cap='metal_d').rot(x=90).move(-.15,.3,s*.42-.05)
    return m
@asset('SM_SewingTable_A','Craft')
def _(r):
    m = table(1.4,.8,.65) + box(.4,.16,.2,'black',x=-.3,y=.73) + box(.1,.25,.1,'black',x=-.45,y=.89) + box(.4,.1,.1,'black',x=-.3,y=1.1)
    for i,c in enumerate(('red','canvas','blue','cream')): m += box(.3,.07,.4,c,x=.35,y=.73+i*.07)
    return m + box(.3,.35,.3,'wood_d',z=.7)
@asset('SM_BathHouse_A','Hygiene')
def _(r):
    m = box(2.8,.1,2.8,'stone_d') + box(2.6,1.6,.12,'wood',z=-1.25) + box(.12,1.6,2.5,'wood',x=-1.25) + box(.12,.9,1.6,'canvas',x=1.25,z=-.4) + posts(2.5,2.5,1.7) + gable(2.9,1.7,1.7,.5).move(0,0,-.65)
    m += cyl(.6,.55,'wood_d',x=.3,z=.3) + cyl(.5,.04,'water',x=.3,y=.52,z=.3) + barrel(-.7,.6,.7,.28)
    return m + box(.3,.5,.3,'metal_d',x=-.8,y=0,z=-.8) + box(.1,.9,.1,'metal_d',x=-.8,y=.5,z=-.8)
@asset('SM_Library_A','Culture')
def _(r):
    m = box(1.5,1.4,.1,'wood_d',z=-.4)
    for y in (.15,.55,.95):
        m += box(1.5,.06,.4,'wood',y=y,z=-.2); x=-.65
        while x < .62: w=r.uniform(.07,.14); m += box(w,r.uniform(.22,.34),.24,['red','blue','leaf_d','sand','cream'][int(r.integers(5))],x=x+w/2,y=y+.06,z=-.2); x+=w+.01
    return m + posts(1.5,.9,1.45) + gable(1.75,1.2,1.45,.35) + box(.5,.3,.3,'wood_l',x=.2,z=.45)
@asset('SM_Shrine_A','Culture')
def _(r):
    m = box(1.3,.18,1.0,'stone_d') + box(1.0,.16,.75,'stone',y=.18) + box(.5,.9,.25,'stone_l',y=.34,z=-.15) + gable(.7,.45,1.24,.22,'roof','roof_d').move(0,0,-.15)
    for x in (-.35,0,.35): m += box(.07,.16,.07,'cream',x=x,y=.34,z=.22) + box(.035,.07,.035,'yellow',x=x,y=.5,z=.22)
    for i in range(6): m += box(.08,.08,.08,['red','white','yellow'][i%3],x=r.uniform(-.55,.55),y=.19,z=r.uniform(.38,.47))
    return m
@asset('SM_MusicStage_A','Culture')
def _(r):
    m = box(3.0,.35,2.4,'wood') 
    for i in range(10): m += box(.02,.02,2.4,'wood_d',x=-1.35+i*.3,y=.35)
    for x in (-1.4,1.4): m += box(.14,1.8,.14,'wood_d',x=x,y=.35,z=-1.05)
    m += box(3.0,.1,.12,'wood_d',y=2.1,z=-1.05) + box(2.7,1.3,.05,'red',y=.75,z=-1.1)
    for x in (-.7,.2): m += barrel(x,-.2,.4,.2,'wood_l').move(0,.35,0)
    for i in range(7): m += box(.1,.12,.03,['yellow','white','orange'][i%3],x=-1.0+i*.33,y=1.95,z=-.98)
    return m
@asset('SM_PlayYard_A','Culture')
def _(r):
    m = fence(3.4,3.4,.45,'wood_l')
    for x in (-1.0,0): m += beam([x,0,-1.0],[x+.1,1.5,-.6],.09,'wood_d') + beam([x,0,-.2],[x+.1,1.5,-.6],.09,'wood_d')
    m += beam([-.95,1.5,-.6],[.15,1.5,-.6],.09,'wood') + box(.02,1.0,.02,'sand',x=-.55,y=.5,z=-.6) + box(.02,1.0,.02,'sand',x=-.3,y=.5,z=-.6) + box(.4,.05,.2,'red',x=-.42,y=.5,z=-.6)
    return m + box(1.0,.14,1.0,'wood_d',x=.8,z=.8) + box(.86,.1,.86,'sand',x=.8,y=.08,z=.8) + blob(.18,'blue',r,x=-.6,y=0,z=.8,jit=0)
@asset('SM_SignalBeacon_A','Culture')
def _(r):
    m = Mesh()
    for sx in (-1,1):
        for sz in (-1,1): m += beam([sx*.6,0,sz*.6],[sx*.2,2.4,sz*.2],.09,'wood_d')
    return m + box(.8,.1,.8,'wood',y=2.4) + cyl(.3,.25,'metal_d',y=2.5) + blob(.22,'orange',r,y=2.65,sq=1.3) + blob(.11,'yellow',r,y=2.95,sq=1.4)
@asset('SM_Armory_A','Defence')
def _(r):
    m = box(1.6,1.2,1.1,'stone',z=-.1) + box(1.8,.14,1.3,'metal_d',y=1.2,z=-.1) + box(.5,.85,.06,'metal',x=-.3,z=.47) + box(.06,.16,.04,'yellow',x=-.14,y=.4,z=.51)
    for i in range(3): m += box(.05,.8,.05,'black',x=.25+i*.17,y=.15,z=.5) + box(.08,.25,.07,'wood_d',x=.25+i*.17,y=.15,z=.5)
    return m + box(.4,.25,.3,'leaf_d',x=.75,z=.65) + box(.3,.2,.25,'leaf_d',x=.75,y=.25,z=.65)
@asset('SM_BearTraps_A','Defence')
def _(r):
    m = Mesh()
    for x,z in ((-.45,-.35),(.45,0),(-.2,.5)):
        m += cyl(.16,.04,'metal_d',x=x,z=z)
        for i in range(10): a=i*math.tau/10; m += box(.05,.17,.05,'metal',x=x+math.cos(a)*.3,z=z+math.sin(a)*.3)
    return m
@asset('SM_TarPit_A','Defence')
def _(r):
    m = cyl(.85,.06,'black') + blob(.25,'black',r,x=.2,y=-.05,z=.1,sq=.5)
    for i in range(11): a=i*math.tau/11; m += blob(.2,'mud',r,x=math.cos(a)*.86,y=-.05,z=math.sin(a)*.86,sq=.7)
    return m + beam([-.7,.3,.2],[.5,.05,-.3],.07,'wood_d')
