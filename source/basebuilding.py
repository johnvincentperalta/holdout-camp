"""BaseBuildingPack02 generators. Grid = 2 m. Wall origin = middle of the 2 m run, on the ground. Front = +Z."""
import math
import numpy as np
from lowpoly import *
from environment import tuft

B = []
def asset(name, folder, fn, cs='box', **kw):
    def make(lod):
        r = rng(name); out = hard(folder, lod, lambda: fn(r,lod))
        m, parts = out if isinstance(out,tuple) else (out,[])
        c = cs() if callable(cs) else cs
        return Asset(name,'BaseBuildingPack02/'+folder,m,c,parts=parts,**kw)
    B.append(make)

G = 2.0
WALL_H = 2.4
DECK = 2.0   # top height of platforms and stair rise

def wallcol(h=WALL_H, t=.24): return lambda: [box(G,h,t,'wood')]

# ---------- wooden walls ----------
def palisade(r, lod, L=G):
    """Round logs standing shoulder to shoulder, sharpened, tied with two bands."""
    m = Mesh(); n = 7 if L == G else max(2,int(round(L/.29)))
    sides = 8 if not lod else 5
    for i in range(n):
        x = -L/2+L*(i+.5)/n; h = WALL_H-.38+r.uniform(-.09,.07); w = L/n*.53
        c = ['wood','wood_d','wood','wood_l'][(i*3+1)%4]
        m += cyl(w,h,c,w*.96,n=sides,x=x) + cyl(w*.96,.42,'cut',0,n=sides,x=x,y=h)
    for y in (.45,1.45):
        m += box(L,.09,.06,'bark_d',y=y,z=.155) + box(L,.09,.06,'bark_d',y=y,z=-.155)
    return m
def planks(r, lod, style, L=G, H=WALL_H):
    m = Mesh(); n = 3 if lod else 7
    for i in range(n):
        x = -L/2+L*(i+.5)/n
        m += box(L/n*.95,H-.1+r.uniform(-.03,.03),.1,['wood','wood_l','wood'][i%3],x=x)
    for s in (1,-1):
        for y in (.18,H-.4): m += box(L,.15,.05,'wood_d',y=y,z=s*.075)
        x,y0,y1 = L/2-.12,.3,H-.35
        if style in ('braced','cross'):
            m += beam([-x,y0,s*.075],[x,y1,s*.075],.07,'wood_d')
        if style == 'cross': m += beam([-x,y1,s*.082],[x,y0,s*.082],.07,'wood_d')
        if style == 'braced': m += beam([0,(y0+y1)/2,s*.082],[x,y0,s*.082],.07,'wood_d')
    for x in (-L/2+.07,L/2-.07): m += box(.14,H,.2,'wood_d',x=x)
    return m
asset('SM_Wall_Wood_Palisade_A','Wooden/Walls',palisade,wallcol(),snap=True,note='tier 1')
for st,nm in [('plain','Plank'),('braced','Braced'),('cross','CrossBraced')]:
    asset(f'SM_Wall_Wood_{nm}_A','Wooden/Walls',lambda r,l,st=st: planks(r,l,st),wallcol(),snap=True,note='tier 2')

def corner(fn):
    def m(r,l):   # two 1 m arms meeting at the origin: toward -X and toward +Z
        return fn(r,l,1.0).move(-.5) + fn(r,l,1.0).rot(y=90).move(0,0,.5)
    return m
def corner_col(t=.24, h=WALL_H): return lambda: [box(1.0+t/2,h,t,'wood',x=-.5+t/4), box(t,h,1.0-t/2,'wood',z=.5+t/4)]
asset('SM_Corner_Wood_Palisade_A','Wooden/Corners',corner(palisade),corner_col(),snap=True)
asset('SM_Corner_Wood_Plank_A','Wooden/Corners',corner(lambda r,l,L: planks(r,l,'plain',L)),corner_col(),snap=True)

# ---------- doors / gates: leaves are child nodes with their origin on the hinge ----------
def frame(c, W, H, t=.18):
    return box(t,H,.26,c,x=-W/2+t/2) + box(t,H,.26,c,x=W/2-t/2) + box(W,.2,.28,c,y=H)
def frame_col(W,H,t=.18): return lambda: [box(t,H,.26,'wood',x=-W/2+t/2), box(t,H,.26,'wood',x=W/2-t/2), box(W,.2,.28,'wood',y=H)]
def wooden_leaf(r, lod, w, h, window=False):
    """Local space: hinge at x=0, leaf extends to +X."""
    m = Mesh(); n = 3 if lod else 5
    for i in range(n):
        x = w*(i+.5)/n
        if window and 0 < i < n-1:
            m += box(w/n*.96,1.35,.08,'wood',x=x) + box(w/n*.96,h-1.85,.08,'wood',x=x,y=1.85)
        else: m += box(w/n*.96,h,.08,'wood' if i%2 else 'wood_l',x=x)
    for y in (.2,h-.34): m += box(w*.94,.13,.04,'metal_d',x=w*.47,y=y,z=.055)
    if window:
        for x in (w*.2,w*.5,w*.8): m += box(.05,.55,.11,'metal_d',x=x,y=1.33)
    cx,cy = w*.82,1.05
    m += cyl(.05,.05,'metal_d',n=8).rot(x=90).move(cx,cy+.11,.05)
    for k in range(8):      # iron ring handle
        a0,a1 = k*math.pi/4,(k+1)*math.pi/4
        m += beam([cx+.11*math.sin(a0),cy+.11*math.cos(a0),.09],[cx+.11*math.sin(a1),cy+.11*math.cos(a1),.09],.022,'black')
    return m
def single_door(window):
    def f(r,l):
        leaf_ = wooden_leaf(r,l,.99,2.05,window)
        return frame('wood_d',1.4,2.1), [('Leaf',leaf_,(-.515,.02,0),[box(.99,2.05,.1,'wood',x=.495)])]
    return f
asset('SM_Door_Wood_A','Wooden/Doors',single_door(False),frame_col(1.4,2.1),snap=True,note='rotate child Leaf about Y to open')
asset('SM_Door_Wood_Window_A','Wooden/Doors',single_door(True),frame_col(1.4,2.1),snap=True,note='rotate child Leaf about Y to open')
@ (lambda f: f)
def double(leafmaker, w, h):
    def f(r,l, frame_c):
        a = leafmaker(r,l,w,h)
        col_ = [box(w,h,.1,'wood',x=w/2)]
        b = Mesh(a.v[:,::-1]*np.array([-1,1,1]), a.c)   # mirrored leaf
        col_b = [box(w,h,.1,'wood',x=-w/2)]
        return frame(frame_c,2*w+.4,h+.08,.19), [('Leaf_L',a,(-w-.008,.04,0),col_),('Leaf_R',b,(w+.008,.04,0),col_b)]
    return f
def wood_gate_leaf(r,l,w,h):
    return wooden_leaf(r,l,w,h) + beam([.1,.33,.075],[w-.1,h-.45,.075],.06,'wood_d')
asset('SM_Gate_Wood_Double_A','Wooden/Gates',lambda r,l: double(wood_gate_leaf,1.8,2.3)(r,l,'wood_d'),frame_col(4.0,2.38,.19),snap=True,note='4 m (2 grid cells); Leaf_L / Leaf_R hinge at outer edges')
asset('SM_Doorframe_Wood_A','Wooden/Doors',lambda r,l: frame('wood',G,2.3,.2),frame_col(G,2.3,.2),snap=True)

# ---------- floors and roofs ----------
def floor(r,l,c1='wood',c2='wood_l'):
    n = 4 if l else 8
    return box(G,.12,G,'wood_d') + sum(box(G/n*.95,.08,G,c1 if i%2 else c2,x=-G/2+G*(i+.5)/n,y=.12) for i in range(n))
asset('SM_Floor_Wood_A','Wooden/Floors',floor,snap=True,note='2x2 m, top y=0.2')
def shingles(r,l,w,run,rise,c=('roof','roof_d','wood')):
    """Sloped panel: eave at z=+run/2,y=0 ; ridge at z=-run/2,y=rise."""
    m = hull([[x,y+dy,z] for x in (-w/2,w/2) for y,z in [(0,run/2),(rise,-run/2)] for dy in (0,.08)],'roof_d')
    rows = 3 if l else 6
    ang = math.degrees(math.atan2(rise,run)); L = math.hypot(run,rise)
    for i in range(rows):
        cols = 1 if l else 5
        for j in range(cols):
            s = box(w/cols*.96,.05,L/rows*1.08,c[(i+j)%len(c)]).rot(x=ang)
            t = (i+.5)/rows
            m += s.move(-w/2+w*(j+.5)/cols, rise*t+.085, run/2-run*t)
    return m
def slope_col(w,run,rise): return lambda: [hull([[x,y+dy,z] for x in (-w/2,w/2) for y,z in [(0,run/2),(rise,-run/2)] for dy in (0,.12)],'roof')]
asset('SM_Roof_Wood_Flat_A','Wooden/Roofs',lambda r,l: floor(r,l,'roof','wood'),snap=True)
asset('SM_Roof_Wood_Slope_A','Wooden/Roofs',lambda r,l: shingles(r,l,G,G,1.0),slope_col(G,G,1.0),snap=True)
def gable(r,l,w,d,rise):
    a = shingles(r,l,w,d/2,rise).move(0,0,d/4); b = shingles(r,l,w,d/2,rise).move(0,0,d/4).rot(y=180)
    m = a+b + box(w,.1,.16,'wood_d',y=rise+.06)
    for x in (-w/2+.12,w/2-.12):
        m += hull([[x+dx,y,z] for dx in (-.05,.05) for y,z in [(0,d/2-.08),(0,-d/2+.08),(rise,0)]],'wood')
    return m
asset('SM_Roof_Wood_Gable_A','Wooden/Roofs',lambda r,l: gable(r,l,G,G,.9),lambda: [hull([[x,y,z] for x in (-1,1) for y,z in [(0,1),(0,-1),(1.02,0)]],'roof')],snap=True)

# ---------- metal ----------
def corrugated(r,l,L=G):
    n = 5 if l else 10
    m = sum(box(L/n*.8,WALL_H,.1,'metal' if i%2 else 'metal_d',x=-L/2+L*(i+.5)/n,z=.04 if i%2 else -.02) for i in range(n))
    for y in (.25,WALL_H-.35): m += box(L,.1,.06,'metal_d',y=y,z=-.1)
    m += box(L,.09,.2,'metal_l',y=WALL_H-.01)
    for x in (-L/2+.06,L/2-.06): m += box(.12,WALL_H+.08,.22,'metal_d',x=x)
    if not l:
        for i in range(n):
            for y in (.3,WALL_H-.3): m += bolt(-L/2+L*(i+.5)/n,y,.09 if i%2 else .03,.024,'metal_l',d=.022)
    return m
def hazard(x0,x1,y0,h,z):
    n = max(2,int((x1-x0)/.25)); w = (x1-x0)/n; m = Mesh()
    for i in range(n):
        a = x0+i*w
        sk = min(h*.6,w)
        m += hull([[x+dx,y,zz] for x in (a,a+w) for y,dx in [(y0,0),(y0+h,sk)] for zz in (z,z+.012)],'hazard' if i%2 == 0 else 'black')
    return m
def panel(r,l,stripe=False,L=G,H=2.2):
    m = box(L-.2,H,.18,'concrete')
    for x in (-L/2+.1,L/2-.1): m += box(.2,H+.12,.3,'metal_d',x=x)
    for s in (1,-1):
        m += box(L-.2,.06,.02,'concrete_d',y=H*.45,z=s*.095)
    m += box(L-.18,.24,.3,'concrete_d') + box(L-.16,.12,.26,'concrete_d',y=H-.04)
    for x in (-L/2+.1,L/2-.1):
        m += box(.26,.08,.36,'metal',x=x,y=H+.12)
        if not l: m += sum((bolt(x,y,.15,axis=2) for y in (.4,H*.5,H-.3)), Mesh())
    if not l:
        for x in (-L*.36,0,L*.36): m += bolt(x,H*.72,.09,.028,'concrete_d',d=.012) + bolt(x,H*.24,.09,.028,'concrete_d',d=.012)
    if stripe: m += hazard(-L/2+.2,L/2-.4,H-.55,.35,.09)
    elif not l:
        for x in (-L/4,L/4): m += box(.04,H*.45,.02,'concrete_d',x=x,z=.095)
    return m
asset('SM_Wall_Metal_Corrugated_A','Metal/Walls',corrugated,wallcol(),snap=True,note='tier 3')
asset('SM_Wall_Concrete_A','Metal/Walls',panel,wallcol(2.32,.3),snap=True,note='tier 4')
asset('SM_Wall_Concrete_Hazard_A','Metal/Walls',lambda r,l: panel(r,l,True),wallcol(2.32,.3),snap=True,note='tier 4')

def mesh_panel(l, w, h, x0, y0, c='metal_l'):
    """Chain-link as real geometry: two sets of diagonals clipped to the panel."""
    m = Mesh(); step = .4 if l else .2; t = .008
    k = -h
    while k < w:
        for flip in (False,True):
            a = max(0,k); b = min(w,k+h)
            if b-a < .04: continue
            pa = [a, a-k]; pb = [b, b-k]
            if flip: pa[1] = h-pa[1]; pb[1] = h-pb[1]
            z = .006 if flip else -.006
            m += beam([x0+pa[0],y0+pa[1],z],[x0+pb[0],y0+pb[1],z],t,c,n=3)
        k += step
    return m
def coil(l, x0, x1, y, rad, z=0, c='metal_l'):
    turns = max(2,int((x1-x0)/.22)); seg = 6 if l else 10; m = Mesh()
    pts = [np.array([x0+(x1-x0)*i/(turns*seg), y+rad*math.cos(6.283*i/seg), z+rad*math.sin(6.283*i/seg)]) for i in range(turns*seg+1)]
    for i in range(len(pts)-1):
        m += beam(pts[i],pts[i+1],.012,c,n=3)
        if not l and i%5 == 2: m += beam(pts[i]+[-.04,-.04,0],pts[i]+[.04,.04,0],.008,'metal_d',n=3)
    return m
def fence(r,l,wire=False,brace=False,L=G,H=2.2):
    m = sum(box(.12,H+.1,.12,'metal_d',x=x) + box(.17,.08,.17,'rust',x=x,y=H+.1) for x in (-L/2+.06,L/2-.06))
    for y in (.15,H-.05): m += box(L-.2,.08,.08,'metal',y=y)
    m += mesh_panel(l,L-.24,H-.28,-L/2+.12,.23)
    if wire: m += coil(l,-L/2+.15,L/2-.15,H+.32,.17)
    if brace:
        for s in (-1,1): m += beam([s*(L/2-.1),.2,.08],[0,H-.1,.08],.05,'rust') + beam([s*(L/2-.06),1.5,0],[s*(L/2-.06),0,-.7],.05,'metal_d')
    return m
asset('SM_Fence_ChainLink_A','Metal/Fences',fence,wallcol(2.3,.14),snap=True)
asset('SM_Fence_ChainLink_Wire_A','Metal/Fences',lambda r,l: fence(r,l,True),wallcol(2.7,.36),snap=True)
asset('SM_Fence_Reinforced_A','Metal/Reinforcement',lambda r,l: fence(r,l,True,True),lambda: [box(G,2.7,.36,'metal'),box(.12,1.5,.7,'metal',x=-.94,z=-.35),box(.12,1.5,.7,'metal',x=.94,z=-.35)],snap=True,note='braces on -Z (inside) face')
asset('SM_Reinforcement_Brace_A','Metal/Reinforcement',lambda r,l: beam([0,1.8,0],[0,0,-1.0],.07,'rust') + beam([0,.1,0],[0,.1,-1.0],.06,'metal_d') + box(.3,1.9,.06,'metal_d') + box(.34,.07,.34,'metal',z=-1.0),note='add-on for the inside face of any wall')
def steel_leaf(r,l,w,h):
    m = box(w,h,.09,'metal',x=w/2)
    for y in (0,h-.1): m += box(w,.1,.12,'metal_d',x=w/2,y=y)
    for x in (.05,w-.05): m += box(.1,h,.12,'metal_d',x=x)
    m += beam([.1,.1,.055],[w-.1,h*.38,.055],.035,'metal_d') + beam([.1,h-.1,.055],[w-.1,h*.62,.055],.035,'metal_d')
    return m + hazard(.1,w-.25,h*.43,.3,.05)
def bar_leaf(r,l,w,h):
    m = sum(box(.06,h,.06,'metal_d',x=.03+(w-.06)*i/6) for i in range(7))
    for y in (0,h*.5,h-.09): m += box(w,.09,.08,'metal',x=w/2,y=y)
    return m + box(.14,.2,.1,'rust',x=w-.12,y=h*.42)
def link_leaf(r,l,w,h):
    m = mesh_panel(l,w-.1,h-.1,.05,.05)
    for y in (0,h-.07): m += box(w,.07,.07,'metal',x=w/2,y=y)
    for x in (.035,w-.035): m += box(.07,h,.07,'metal',x=x)
    return m
for nm,fnl,note in [('Steel',steel_leaf,'tier 3'),('Barred',bar_leaf,'see-through'),('ChainLink',link_leaf,'tier 2')]:
    asset(f'SM_Gate_Metal_{nm}_A','Metal/Gates',lambda r,l,fnl=fnl: double(fnl,1.8,2.2)(r,l,'metal_d'),frame_col(4.0,2.28,.19),snap=True,note=note+'; Leaf_L / Leaf_R hinge at outer edges')
def metal_door(r,l):
    a = box(.99,2.05,.08,'metal_l',x=.495) + box(.4,.4,.1,'glass',x=.5,y=1.35) + box(.05,.4,.11,'metal_d',x=.5,y=1.35) + box(.12,.05,.14,'metal_d',x=.85,y=1.0)
    return frame('metal_d',1.4,2.1), [('Leaf',a,(-.515,.02,0),[box(.99,2.05,.1,'metal',x=.495)])]
asset('SM_Door_Metal_A','Metal/Gates',metal_door,frame_col(1.4,2.1),snap=True)

# ---------- foundations ----------
def f_stone(r,l):
    m = box(1.9,.5,1.9,'stone_d')
    for s in (-1,1):
        for row in range(2):
            for i in range(3 if row == 0 else 4):
                n = 3 if row == 0 else 4; x = -1+2*(i+.5)/n; c = ['stone','stone_l','concrete_d'][int(r.integers(3))]
                m += box(2/n*.94,.23,.07,c,x=x,y=row*.25,z=s*.965) + box(.07,.23,2/n*.94,c,x=s*.965,y=row*.25,z=x)
    return m + box(G,.1,G,'concrete_d',y=.5,top='concrete')
asset('SM_Foundation_Stone_A','Foundations',f_stone,snap=True,note='2x2 m, top y=0.6')
asset('SM_Foundation_Concrete_A','Foundations',lambda r,l: box(G,.5,G,'concrete_d') + box(G,.1,G,'concrete',y=.5),snap=True,note='2x2 m, top y=0.6')
asset('SM_Foundation_Wood_A','Foundations',lambda r,l: sum(box(.24,.45,.24,'wood_d',x=x,z=z) for x in (-.85,.85) for z in (-.85,.85)) + floor(r,l).move(0,.4,0),snap=True,note='2x2 m, top y=0.6')

# ---------- platforms, towers, stairs ----------
def posts(w,h,c,t=.18):
    return [box(t,h,t,c,x=sx*(w/2-.15),z=sz*(w/2-.15)) for sx in (-1,1) for sz in (-1,1)]
def bracing(w,y0,y1,c,r_=.05):
    a = w/2-.15; m = Mesh()
    for k in range(4):
        m += (beam([-a,y0,a],[a,y1,a],r_,c) + beam([a,y0,a],[-a,y1,a],r_,c)).rot(y=90*k)
    return m
def rails(w,y,c,open_front=True):
    m = sum(posts(w,0.0001,c)) if False else Mesh()
    a = w/2-.08
    for sx in (-1,1):
        for sz in (-1,1): m += box(.11,.95,.11,c,x=sx*a,y=y,z=sz*a)
    for k,ang in enumerate((90,180,270) if open_front else (0,90,180,270)):
        for h in (.5,.9): m += box(w-.16,.09,.07,c,y=y+h,z=a).rot(y=ang)
    return m
def rail_col(w,y,open_front=True):
    a = w/2-.08
    return [box(w,1.0,.1,'wood',y=y,z=a).rot(y=g) for g in ((90,180,270) if open_front else (0,90,180,270))]
def platform(metal, railed):
    c1,c2 = ('metal_d','metal') if metal else ('wood_d','wood')
    def f(r,l):
        m = sum(posts(G,DECK-.15,c1,.14 if metal else .2)) + (Mesh() if l else bracing(G,.2,DECK-.35,c1))
        if metal: m += box(G,.15,G,'metal_d',y=DECK-.15,top='metal')
        else: m += floor(r,l).move(0,DECK-.2,0)
        if railed: m += rails(G,DECK,c2)
        return m
    def c():
        return posts(G,DECK-.15,'wood') + [box(G,.2,G,'wood',y=DECK-.2)] + (rail_col(G,DECK) if railed else [])
    return f,c
for nm,metal in [('Wood',False),('Metal',True)]:
    for suf,railed in [('',False),('_Railed',True)]:
        f,c = platform(metal,railed)
        asset(f'SM_Platform_{nm}{suf}_A','Platforms',f,c,snap=True,note='deck top y=2.0; rail opening on +Z')
def tower(tier):
    c1,c2,roof = [('wood_d','wood',('roof','roof_d','wood')),('wood_d','wood',('roof','roof_d','wood')),('metal_d','metal',('metal','metal_d','metal'))][tier-1]
    deck = [3.0,4.0,4.6][tier-1]; W = [2.0,2.4,2.6][tier-1]
    def f(r,l):
        m = sum(posts(W,deck,c1,.2)) + bracing(W,.2,deck*.5,c2,.06) + (bracing(W,deck*.5,deck-.2,c2,.06) if not l or tier > 1 else Mesh())
        m += box(W+.3,.18,W+.3,c1,y=deck-.18,top=c2) + rails(W+.3,deck,c2)
        if tier >= 2:
            for k,a in enumerate((90,180,270)): m += box(W+.2,.5,.08,c2,y=deck,z=W/2+.08).rot(y=a)
        for sx in (-1,1):
            for sz in (-1,1): m += box(.14,1.9,.14,c1,x=sx*(W/2),y=deck,z=sz*(W/2))
        R = W/2+.45
        apex = [0,deck+2.75,0]; cs = [[-R,deck+1.9,-R],[-R,deck+1.9,R],[R,deck+1.9,R],[R,deck+1.9,-R]]
        m += hull(cs+[apex],roof[0]) + box(2*R,.08,2*R,roof[1],y=deck+1.84)
        for c_ in cs: m += beam(c_,apex,.05,roof[1])
        if not l:           # shingle courses
            for f_ in (.33,.66):
                q = [[p[0]*(1-f_),p[1]+(apex[1]-p[1])*f_,p[2]*(1-f_)] for p in cs]
                for k in range(4): m += beam(q[k],q[(k+1)%4],.03,roof[1])
        for x in (-.28,.28): m += beam([x,0,W/2+.45],[x,deck,W/2+.1],.045,c2)
        for i in range(1,int(deck/.32)):
            t = i*.32/deck; z = W/2+.45-.35*t
            m += box(.6,.05,.06,c2,y=i*.32,z=z)
        for sx in (-1,1):
            for sz in (-1,1):
                m += box(.34,.09,.34,'metal_d' if tier == 3 else 'stone_d',x=sx*(W/2-.15),z=sz*(W/2-.15))
                if tier == 3 and not l: m += box(.3,.34,.04,'metal_l',x=sx*(W/2-.15),y=deck-.52,z=sz*(W/2-.03)) + bolt(sx*(W/2-.15),deck-.35,sz*(W/2-.03)+.02*sz,axis=2,d=.03*sz)
        if tier == 3: m += box(.34,.24,.24,'black',x=W/2,y=deck+1.0,z=W/2+.12) + box(.28,.18,.02,'flame_c',x=W/2,y=deck+1.03,z=W/2+.25)
        return m
    def c():
        return posts(W,deck,'wood',.2) + [box(W+.3,.18,W+.3,'wood',y=deck-.18)] + rail_col(W+.3,deck)
    return f,c
for t,nm in [(1,'Wood_L1'),(2,'Wood_L2'),(3,'Metal_L3')]:
    f,c = tower(t)
    asset(f'SM_Watchtower_{nm}','Watchtowers',f,c,snap=True,note=f'upgrade tier {t}; ladder on +Z')
def stairs(metal):
    c1,c2 = ('metal_d','metal') if metal else ('wood_d','wood_l')
    def f(r,l):
        n = 8
        m = sum(box(1.3,.08,.3,c2,y=DECK*(i+1)/n-.08,z=1-2.0*(i+.5)/n) for i in range(n))
        for x in (-.68,.68): m += beam([x,.06,1.0],[x,DECK-.08,-.88],.08,c1) + box(.14,DECK,.14,c1,x=x,z=-.91)
        return m
    return f, lambda: [hull([[x,y,z] for x in (-.75,.75) for y,z in [(0,1),(0,-1),(DECK,-1),(DECK,-.75)]],'wood')]
for nm,metal in [('Wood',False),('Metal',True)]:
    f,c = stairs(metal)
    asset(f'SM_Stairs_{nm}_A','Stairs',f,c,snap=True,note='rises 2.0 m toward -Z; walkable wedge collision')
asset('SM_Ramp_Wood_A','Stairs',lambda r,l: hull([[x,y+dy,z] for x in (-.9,.9) for y,z in [(0,1.5),(1.9,-1.5)] for dy in (0,.1)],'wood') + sum(box(.16,1.9,.16,'wood_d',x=x,z=-1.42) for x in (-.8,.8)) + sum(box(1.8,.04,.08,'wood_d',y=1.9*t+.09,z=1.5-3*t) for t in (.15,.35,.55,.75)),lambda: [hull([[x,y+dy,z] for x in (-.9,.9) for y,z in [(0,1.5),(1.9,-1.5)] for dy in (0,.1)],'wood')],snap=True)

# ---------- defences ----------
def spikes(r,l,n):
    m = beam([-n*.25,.6,0],[n*.25,.6,0],.1,'wood_d',n=6)
    for i in range(n):
        x = -n*.25+.5*(i+.5)
        for s in (-1,1):
            a = np.array([x,0,-s*.55]); b = np.array([x+s*.08,1.15,s*.5]); mid = a+(b-a)*.82
            m += beam(a,mid,.075,'wood',n=5) + beam(mid,b,.075,'cut',0,5)
    return m
asset('SM_Spikes_Barricade_A','Defenses/SpikeTraps',lambda r,l: spikes(r,l,4),snap=True,note='2 m')
asset('SM_Spikes_Barricade_B','Defenses/SpikeTraps',lambda r,l: spikes(r,l,3))
def floortrap(r,l):
    m = box(G,.08,G,'wood_d')
    n = 3 if l else 5
    for i in range(n):
        for j in range(n):
            x,z = -.75+1.5*i/(n-1), -.75+1.5*j/(n-1)
            m += cyl(.08,.45,'metal_l',0,4,x=x,y=.08,z=z)
    return m
asset('SM_Spikes_FloorTrap_A','Defenses/SpikeTraps',floortrap,'box',snap=True,note='use collision as trigger volume')
asset('SM_BarbedWire_A','Defenses/BarbedWire',lambda r,l: sum(box(.11,1.1,.11,'wood_d',x=x) for x in (-.94,.94)) + coil(l,-.9,.9,.58,.36) + box(1.9,.025,.025,'metal_d',y=.95),lambda: [box(G,1.05,.75,'metal')],snap=True)
def bag(r,x,y,z,yaw):
    pts = []
    for sx in (-1,1):
        for sz in (-1,1):
            pts += [[sx*.27,.05,sz*.15],[sx*.22,0,sz*.11],[sx*.22,.19,sz*.11],[sx*.27,.14,sz*.15]]
    return hull(pts,['sandbag','sandbag','sandbag_d'][int(r.integers(3))]).rot(y=yaw+r.uniform(-5,5)).move(x,y,z)
def sandline(r,L,rows,x0=0):
    n = int(round(L/.5)); m = Mesh()
    for row in range(rows):
        k = n-(row%2)
        for i in range(k): m += bag(r,x0-L/2+.25*(row%2)+.5*(i+.5),row*.17,0,0)
    return m
asset('SM_Sandbags_Straight_A','Defenses/Sandbags',lambda r,l: sandline(r,G,5),wallcol(.87,.32),snap=True)
asset('SM_Sandbags_Low_A','Defenses/Sandbags',lambda r,l: sandline(r,G,3),wallcol(.53,.32),snap=True)
asset('SM_Sandbags_Corner_A','Defenses/Sandbags',lambda r,l: sandline(r,1,5,-.5) + sandline(r,1,5,.5).rot(y=-90),corner_col(.32,.87),snap=True)
def jersey(r,l):
    prof = [(-.3,0),(.3,0),(.3,.15),(.14,.35),(.1,.9),(-.1,.9),(-.14,.35),(-.3,.15)]
    low = [(z,y) for z,y in prof if y <= .35]; high = [(z,y) for z,y in prof if y >= .35]
    m = sum(hull([[x,y,z] for x in (-.98,.98) for z,y in p],'concrete') for p in (low,high))
    for s in (1,-1):
        h = sum(hull([[x+dx,y,s*(z+o)] for x in (-.8+i*.32,-.64+i*.32) for y,z,dx in [(.45,.134,0),(.8,.108,.16)] for o in (0,.012)],'hazard' if i%2 == 0 else 'black') for i in range(5))
        m += h
    return m
asset('SM_Barrier_Concrete_A','Defenses/Sandbags',jersey,snap=True)

# ---------- shelters and buildings ----------
def tent(r,l,w,d,h,c,cross=False):
    m = hull([[x,y,z] for z in (-d/2,d/2) for x,y in [(-w/2,0),(w/2,0),(-w*.38,h*.55),(w*.38,h*.55),(0,h)]],c)
    m += hull([[x,y,z] for z in (d/2,d/2+.02) for x,y in [(-w*.18,0),(w*.18,0),(0,h*.68)]],'black')
    for s in (-1,1):
        for z in (-d/2,d/2):
            m += beam([s*(w/2+.35),0,z],[s*w*.38,h*.55,z],.012,'cream',n=3) + box(.07,.15,.07,'wood_d',x=s*(w/2+.35),z=z)
    if cross:
        for s in (-1,1):
            for a,b in [(.5,.16),(.16,.5)]:
                sl = math.degrees(math.atan2(h*.45,w*.38))
                m += box(a,.03,b,'red').rot(z=-s*sl).move(s*w*.19,h*.775+.02,0)
    return m
asset('SM_Shelter_Tent_A','Shelters',lambda r,l: tent(r,l,2.4,2.6,1.8,'canvas'))
asset('SM_Shelter_Tent_Medical_A','Shelters',lambda r,l: tent(r,l,3.0,3.2,2.2,'canvas',True))
def leanto(r,l):
    m = sum(box(.16,h,.16,'wood_d',x=x,z=z) for x in (-1.2,1.2) for z,h in [(-.8,1.75),(.8,2.25)])
    return m + shingles(r,l,2.8,2.1,-.52).move(0,2.27,0) + floor(r,l).scale(1.25,.6,.8)
asset('SM_Shelter_LeanTo_A','Shelters',leanto,lambda: [box(.16,2.0,.16,'wood',x=x,z=z) for x in (-1.2,1.2) for z in (-.8,.8)])
def window(x,y,z,yaw=0):
    return (box(.7,.7,.06,'wood_d') + box(.56,.56,.08,'glass',y=.07) + box(.05,.56,.1,'wood_d',y=.07) + box(.56,.05,.1,'wood_d',y=.33)).rot(y=yaw).move(x,y,z)
def cabin(tier):
    w,d,h = [(3.0,2.6,2.0),(4.0,3.0,2.4),(4.6,3.4,3.9)][tier-1]
    def f(r,l):
        m = box(w,h,d,'wood' if tier > 1 else 'wood_d')
        rows = int(h/.3)
        if not l:
            for i in range(rows):
                m += box(w+.07,.22,d+.07,'wood_l' if i%2 else 'wood',y=i*h/rows+.03)
        for sx in (-1,1):
            for sz in (-1,1): m += box(.2,h,.2,'wood_d',x=sx*w/2,z=sz*d/2)
        m += box(.9,1.8,.1,'wood_d',x=-w*.15,z=d/2+.04) + box(.74,1.7,.12,'black',x=-w*.15,z=d/2+.04)
        m += window(w*.25,.9,d/2+.06) + window(w/2+.06,.9,0,90)
        if tier == 3:
            m += window(-w*.2,2.7,d/2+.06) + window(w*.22,2.7,d/2+.06)
            m += box(w,.14,.9,'wood_d',y=2.15,z=d/2+.45) + rails_front(w,2.29,d/2+.85)
            m += sum(box(.14,2.2,.14,'wood_d',x=x,z=d/2+.82) for x in (-w/2+.07,w/2-.07))
        rise = [.9,1.2,1.3][tier-1]
        m += gable(r,l,w+.5,d+.6,rise).move(0,h,0)
        for x in (-w/2,w/2): m += hull([[x+dx,y,z] for dx in (-.06,.06) for y,z in [(h,d/2),(h,-d/2),(h+rise*.9,0)]],'wood')
        if tier >= 2: m += box(.42,1.5,.42,'stone',x=w*.3,y=h+.4,z=-d*.2) + box(.52,.14,.52,'stone_d',x=w*.3,y=h+1.9,z=-d*.2)
        if tier == 1: m += box(1.0,.06,.6,'wood_d',x=-w*.15,z=d/2+.35)
        return m
    return f, lambda: [box(w+.2,h,d+.2,'wood'), hull([[x,y,z] for x in (-w/2-.25,w/2+.25) for y,z in [(h,d/2+.3),(h,-d/2-.3),(h+1.2,0)]],'roof')]
def rails_front(w,y,z):
    return box(w,.08,.07,'wood',y=y+.75,z=z) + sum(box(.08,.8,.08,'wood',x=-w/2+.05+(w-.1)*i/8,y=y,z=z) for i in range(9))
for t in (1,2,3):
    f,c = cabin(t)
    asset(f'SM_Cabin_L{t}','Shelters',f,c,note=f'upgrade tier {t}; same origin for all tiers, door on +Z',snap=True)
def warehouse(r,l):
    w,d,h = 6.0,4.0,2.8
    m = box(w,h,d,'concrete')
    if not l:
        for i in range(13): m += box(.08,h,d+.06,'concrete_d',x=-w/2+i*w/12)
    m += box(2.2,2.2,.1,'metal_d',x=-.8,z=d/2+.04) + sum(box(2.0,.16,.12,'metal',x=-.8,y=i*.21+.05,z=d/2+.04) for i in range(10))
    m += window(1.7,1.4,d/2+.07) + box(w+.2,.18,d+.2,'metal_d',y=h)
    roof = gable(r,l,w+.3,d+.5,.9).move(0,h+.1,0)
    m += box(w+.14,.22,d+.14,'concrete_d')
    for x in (-w/2,w/2):
        for z in (-d/2,d/2): m += box(.3,h,.3,'metal_d',x=x,z=z)
    for x in (-1.98,.38): m += box(.14,2.36,.16,'metal_d',x=x,z=d/2+.06) + box(.24,.24,.24,'hazard',x=x,z=d/2+.16)
    m += box(2.6,.2,.24,'metal_d',x=-.8,y=2.26,z=d/2+.08)
    if not l:
        for x in (-1.8,0,1.8): m += cyl(.2,.3,'metal_d',n=8,x=x,y=h+.82) + cyl(.3,.08,'metal_l',.12,8,x=x,y=h+1.12)
    return m + Mesh(roof.v, np.full(roof.tris,IDX['metal']))
asset('SM_Warehouse_A','Shelters',warehouse,note='door on +Z',snap=True)
def greenhouse(r,l):
    w,d,h,p = 3.0,4.0,1.8,2.7
    m = box(w,.35,d,'wood_d') + box(w-.14,h-.35,d-.14,'glass',y=.35)
    m += hull([[x,y,z] for z in (-d/2+.07,d/2-.07) for x,y in [(-w/2+.07,h),(w/2-.07,h),(0,p)]],'glass')
    for i in range(5):
        z = -d/2+.06+i*(d-.12)/4
        for s in (-1,1): m += box(.08,h,.08,'metal_l',x=s*(w/2-.05),z=z) + beam([s*(w/2-.05),h,z],[0,p+.03,z],.045,'metal_l')
    for s in (-1,1): m += box(.08,.08,d,'metal_l',x=s*(w/2-.05),y=h-.04)
    m += box(.08,.08,d,'metal_l',y=p-.02)
    return m + box(.9,1.6,.05,'metal_d',z=d/2-.03) + box(.76,1.5,.07,'glass',y=.05,z=d/2-.03)
asset('SM_Greenhouse_A','Farms',greenhouse,snap=True)
def plot(stage):
    def f(r,l):
        m = sum(box(G,.28,.1,'wood',z=s*.95) + box(.1,.28,1.8,'wood',x=s*.95) for s in (-1,1))
        m += box(1.8,.2,1.8,'mud')
        for j in range(3):
            z = -.55+.55*j
            m += box(1.7,.05,.26,'mud_l',y=.2,z=z)
            for i in range(4):
                x = -.66+.44*i
                if stage == 0: continue
                n,L = [(2,.14),(5,.3),(7,.45)][stage-1]
                for k in range(n if not l else max(2,n//2)):
                    m += leaf([x,.24,z],k*137.5+i*40,L,L*.5,['leaf','leaf_l','grass'][k%3],30+35*(k%2),30)
                if stage == 3: m += blob(.07,'orange' if j != 1 else 'red',r,x,.32,z+.09,0,0)
        return m
    return f
for i,nm in enumerate(['Stage0_Empty','Stage1_Sprout','Stage2_Growing','Stage3_Ripe']):
    asset(f'SM_FarmPlot_{nm}','Farms',plot(i),lambda: [box(G,.28,G,'wood')],snap=True,note='swap meshes for crop growth')

# ---------- construction props ----------
def crate(r,l,s):
    m = box(s*.9,s*.9,s*.9,'wood',y=s*.05)
    for x in (-1,1):
        for z in (-1,1): m += box(s*.12,s,s*.12,'wood_d',x=x*s*.44,z=z*s*.44)
    for k in range(4):
        e = box(s*.8,s*.11,s*.06,'wood_d',y=0,z=s*.47) + box(s*.8,s*.11,s*.06,'wood_d',y=s*.89,z=s*.47) + beam([-s*.38,s*.12,s*.46],[s*.38,s*.88,s*.46],s*.055,'wood_l')
        m += e.rot(y=90*k)
    return m
asset('SM_Crate_A','ConstructionProps',lambda r,l: crate(r,l,.9))
asset('SM_Crate_B','ConstructionProps',lambda r,l: crate(r,l,.6))
def barrel(r,l):
    n = 7 if l else 12
    m = cyl(.34,.5,'wood',.42,n) + cyl(.42,.5,'wood',.34,n,y=.5,cap='wood_d')
    for y,rr in [(.1,.365),(.42,.428),(.84,.375)]: m += cyl(rr,.07,'metal_d',n=n,y=y)
    return m
asset('SM_Barrel_Wood_A','ConstructionProps',barrel,'hull')
for nm,c in [('Red','red'),('Blue','blue')]:
    asset(f'SM_Drum_{nm}_A','ConstructionProps',lambda r,l,c=c: cyl(.32,.95,c,n=8 if l else 12) + sum(cyl(.34,.05,'metal',n=8 if l else 12,y=y) for y in (.02,.31,.6,.87)),'hull')
asset('SM_PlankPile_A','ConstructionProps',lambda r,l: sum(box(1.6,.08,.22,['wood_l','cut','wood'][(i+j)%3],x=r.uniform(-.08,.08),y=j*.085,z=-.36+.24*i+j*.05) for j in range(3) for i in range(4-j)))
def tyre(r,l):
    n = 8 if l else 14
    pts = lambda rr,y: [[rr*math.cos(6.283*i/n),y,rr*math.sin(6.283*i/n)] for i in range(n)]
    m = Mesh()
    for i in range(n):
        j = (i+1)%n; q = []
        for rr,y in [(.42,0),(.42,.22),(.24,0),(.24,.22)]: p = pts(rr,y); q += [p[i],p[j]]
        m += hull(q,'black')
    return m
asset('SM_Tyre_A','ConstructionProps',tyre,'hull')
def cart(r,l):
    n = 8 if l else 12
    m = box(1.5,.1,.9,'wood',y=.55)
    for s in (-1,1): m += box(1.5,.35,.08,'wood_l',y=.65,z=s*.42) + box(.08,.35,.9,'wood_l',x=s*.72,y=.65) + beam([.7,.6,s*.35],[1.6,.3,s*.3],.05,'wood_d')
    for s in (-1,1):
        z = s*.55; c = np.array([-.2,.45,z])
        pts = [c+[.43*math.cos(6.283*i/n),.43*math.sin(6.283*i/n),0] for i in range(n)]
        for i in range(n): m += beam(pts[i],pts[(i+1)%n],.055,'wood_d')
        for i in range(0,n,2): m += beam(c,pts[i],.025,'wood')
        m += beam(c+[0,0,-.07],c+[0,0,.07],.08,'metal_d',n=6)
    return m + box(.1,.55,.1,'wood_d',x=.55)
asset('SM_Cart_A','ConstructionProps',cart)
