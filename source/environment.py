"""EnvironmentPack generators. Every function takes lod (0 = full, 1 = reduced)."""
import math
import numpy as np
from lowpoly import *

A = []   # (factory) list of callables lod -> Asset
def asset(name, folder, col_shapes='box', **kw):
    def deco(fn):
        def make(lod):
            r = rng(name); m = fn(r, lod)
            cs = col_shapes() if callable(col_shapes) else col_shapes
            return Asset(name, 'EnvironmentPack/'+folder, m, cs, **kw)
        A.append(make); return fn
    return deco

def trunk(r0, h): return lambda: [cyl(r0,h,'bark',n=6)]

# ---------- trees ----------
def conifer(r, lod, H, R, tiers, c1, c2, droop):
    """Stacked, clearly separated cones with a scalloped skirt, as on the reference sheet."""
    n = 9 if not lod else 6
    m = cyl(R*.2, H*.3, 'bark', R*.13, n=7 if not lod else 4)
    base, span = H*.22, H*.78
    for i in range(tiers):
        y = base + span*i/(tiers+.6)
        rad = R*(1-.62*i/max(1,tiers-1))
        top = H if i == tiers-1 else y + span/(tiers+.6)*1.75
        turn = i*.41
        rim = []
        for k in range(n*2):
            a = math.pi*k/n + turn
            rr = rad*(1 if k%2 == 0 else .83)*r.uniform(.97,1.03)
            rim.append([rr*math.cos(a), y-(droop*rad if k%2 == 0 else -droop*rad*.25), rr*math.sin(a)])
        apex, under = [0,top,0], [0,y+(top-y)*.2,0]
        for k in range(len(rim)):
            p,q = rim[k], rim[(k+1)%len(rim)]
            m += Mesh([[apex,q,p]], [col(c1 if (k//2)%2 == 0 else c2)]) + Mesh([[under,p,q]], [col(c2)])
    return m

for nm,H,R,t in [('A',5.2,1.75,4),('B',4.2,1.45,4),('C',3.3,1.15,3),('D',2.4,.85,3)]:
    asset(f'SM_Tree_Pine_{nm}','Trees/Pine',trunk(R*.22,H*.5))(lambda r,l,H=H,R=R,t=t: conifer(r,l,H,R,t,'pine','leaf_d',.16))
for nm,H,R,t in [('A',6.0,1.45,6),('B',4.6,1.15,5),('C',3.0,.85,4)]:
    asset(f'SM_Tree_Spruce_{nm}','Trees/Spruce',trunk(R*.22,H*.5))(lambda r,l,H=H,R=R,t=t: conifer(r,l,H,R,t,'spruce','spruce_d',.3))

def oak(r, lod, s, bark='bark'):
    n = 7 if not lod else 5
    m = beam([0,0,0],[0,1.7,0],.34,bark,.2,n)
    for a in range(5):
        an = a*1.26
        m += beam([0,.35,0],[.55*math.cos(an),0,.55*math.sin(an)],.14,bark,.04,4)
    for p in [(-.9,2.6,0),(.95,2.5,.1),(.1,2.4,-.8)]:
        m += beam([0,1.4,0],p,.14,bark,.07,5)
    for x,y,z,rr,c in [(0,3.5,0,1.15,'leaf'),(-1.15,2.9,.1,.85,'leaf_d'),(1.2,2.85,0,.85,'leaf'),(.15,2.85,.95,.8,'leaf_l'),(-.1,2.95,-.95,.8,'leaf_d'),(.7,3.75,.3,.7,'leaf_l'),(-.75,3.7,-.2,.72,'leaf')]:
        m += blob(rr,c,r,x,y,z,sub=0 if lod else 1,jit=.08)
    return m.scale(s)
asset('SM_Tree_Oak_A','Trees/Oak',trunk(.35,2.2))(lambda r,l: oak(r,l,1.15,'bark_l'))
asset('SM_Tree_Oak_B','Trees/Oak',trunk(.27,1.7))(lambda r,l: oak(r,l,.82))
@asset('SM_Tree_Sapling_A','Trees/Oak','none')
def _(r,l):
    m = beam([0,0,0],[0,.95,0],.035,'bark',.015)
    for y,a,c in [(.45,0,'leaf'),(.55,180,'leaf_d'),(.7,90,'leaf'),(.78,270,'leaf_l'),(.95,30,'leaf_l'),(.95,200,'leaf')]:
        m += leaf([0,y,0],a,.36,.19,c,30,20)
    return m

# ---------- more of the forest ----------
def birch(r, lod, H, autumn=False):
    """A slim white trunk with dark bands under a loose, light crown."""
    n = 6 if not lod else 4
    m = beam([0,0,0],[.06,H*.55,0],.16,'white',.11,n) + beam([.06,H*.55,0],[-.02,H*.86,.03],.11,'white',.05,n)
    if not lod:
        for k in range(5): m += cyl(.155-.012*k,.05,'black',n=n,x=.012*k,y=H*(.08+.1*k))
    a, b = ('hazard','yellow') if autumn else ('leaf_l','leaf')
    for x,y,z,rr,c in [(0,.86,0,.22,a),(-.14,.68,.05,.17,b),(.15,.7,-.06,.18,a),(.02,.62,.15,.14,b),(-.04,.76,-.14,.15,b)]:
        m += blob(rr*H*.72,c,r,x*H,y*H,z*H,sub=0,jit=.16,sq=1.25)
    return m
asset('SM_Tree_Birch_A','Trees/Birch',trunk(.16,2.6))(lambda r,l: birch(r,l,5.2))
asset('SM_Tree_Birch_B','Trees/Birch',trunk(.15,2.0))(lambda r,l: birch(r,l,4.0,True))

def scots(r, lod, H):
    """A tall bare pine: the crown sits in flat shelves at the top."""
    n = 6 if not lod else 4
    m = beam([0,0,0],[.05,H*.72,0],.22,'bark',.13,n) + beam([.05,H*.72,0],[0,H*.94,0],.13,'bark_l',.04,n)
    for y,rad,x,z,c in [(.62,1.25,.35,0,'pine_d'),(.73,1.15,-.3,.15,'spruce'),(.84,.95,.1,-.2,'pine_d'),(.93,.65,0,0,'spruce')]:
        m += blob(rad*H/6,c,r,x,H*y,z,sub=0,jit=.14,sq=.48)
    if not lod:
        for y,a in [(.38,20),(.5,200)]:
            an = math.radians(a); m += beam([0,H*y,0],[.55*math.cos(an),H*y+.12,.55*math.sin(an)],.05,'bark_d',0,3)
    return m
asset('SM_Tree_Scots_A','Trees/Pine',trunk(.22,3.4))(lambda r,l: scots(r,l,6.6))
asset('SM_Tree_Scots_B','Trees/Pine',trunk(.19,2.8))(lambda r,l: scots(r,l,5.4))

@asset('SM_Tree_Poplar_A','Trees/Poplar',trunk(.18,2.4))
def _(r,l):
    m = cyl(.18,1.4,'bark',.14,n=6 if not l else 4)
    for y,rr,c in [(1.8,.72,'leaf_d'),(2.75,.82,'leaf'),(3.75,.7,'leaf_d'),(4.65,.52,'leaf'),(5.35,.3,'leaf_l')]:
        m += blob(rr,c,r,0,y,0,sub=0,jit=.1,sq=1.3)
    return m

@asset('SM_Tree_Willow_A','Trees/Willow',trunk(.3,2.2))
def _(r,l):
    n = 7 if not l else 5
    m = beam([0,0,0],[.1,1.8,0],.32,'bark_d',.2,n)
    for p in [(-.8,2.9,0),(.9,2.8,.2),(0,2.9,-.8),(.1,2.8,.8)]: m += beam([.1,1.5,0],p,.13,'bark_d',.05,4)
    m += blob(1.4,'moss',r,0,3.0,0,sub=0 if l else 1,jit=.1,sq=.62)
    for i in range(9 if not l else 6):
        a = i*6.283/(9 if not l else 6); d = 1.25
        m += blob(.34,['leaf_l','moss','leaf'][i%3],r,d*math.cos(a),2.2+.25*(i%2),d*math.sin(a),sub=0,jit=.1,sq=2.2)
    return m

def maple(r, lod, s, a, b, c):
    n = 6 if not lod else 4
    m = beam([0,0,0],[0,1.5,0],.24,'bark',.15,n) + beam([0,1.1,0],[.7,2.4,.1],.1,'bark',.05,4) + beam([0,1.1,0],[-.65,2.35,-.2],.1,'bark',.05,4)
    for x,y,z,rr,k in [(0,3.15,0,1.05,a),(-.85,2.6,-.1,.75,b),(.9,2.65,.15,.75,c),(.05,2.6,.8,.68,b),(0,2.7,-.8,.68,c),(.15,3.9,-.1,.6,a)]:
        m += blob(rr,k,r,x,y,z,sub=0,jit=.14)
    return m.scale(s)
asset('SM_Tree_Maple_A','Trees/Maple',trunk(.24,1.8))(lambda r,l: maple(r,l,1.05,'orange','red','hazard'))
asset('SM_Tree_Maple_B','Trees/Maple',trunk(.2,1.5))(lambda r,l: maple(r,l,.88,'leaf','leaf_d','leaf_l'))

def dead(r, lod, H):
    n = 6 if not lod else 4
    m = beam([0,0,0],[.08,H*.45,0],.28,'bark',.2,n) + beam([.08,H*.45,0],[-.05,H*.75,.05],.2,'bark',.12,n) + beam([-.05,H*.75,.05],[.15,H,0],.12,'bark',0,n)
    for y,a,L in [(.42,10,1.5),(.52,185,1.7),(.66,40,1.1),(.72,220,1.0),(.8,110,.9),(.58,290,1.0)]:
        an = math.radians(a); d = np.array([math.cos(an),0,math.sin(an)])
        p0 = np.array([0,H*y,0]); p1 = p0+d*L*.55+[0,.35,0]; p2 = p1+d*L*.35+[0,.6,0]
        m += beam(p0,p1,.11,'bark',.065,4) + beam(p1,p2,.065,'bark_d',0,4)
        if not lod: m += beam(p1,p1+d*.45+[0,.08,0],.04,'bark_d',0,3)
    for a in range(5):
        an = a*1.26+.3
        m += beam([0,.4,0],[.7*math.cos(an),0,.7*math.sin(an)],.14,'bark_d',.02,4)
    return m
asset('SM_Tree_Dead_A','Trees/DeadTree',trunk(.3,2.5))(lambda r,l: dead(r,l,4.6))
asset('SM_Tree_Dead_B','Trees/DeadTree',trunk(.25,2.0))(lambda r,l: dead(r,l,3.4).rot(y=130).scale(.9,.95,.9))

def stump(r, lod, rad, h, mossy):
    n = 9 if not lod else 6
    m = cyl(rad*1.15,h,'bark',rad*.85,n,cap='cut') + cyl(rad*.55,.012,'bark_l',n=n,y=h)
    m += cyl(rad*.28,.012,'cut',n=n,y=h+.008)
    for a in range(5):
        an = a*1.26
        m += beam([0,h*.4,0],[rad*2.1*math.cos(an),.02,rad*2.1*math.sin(an)],rad*.42,'moss' if mossy and a%2 else 'bark_d',.02,4)
    if mossy:
        for a in range(4):
            an = a*1.7
            m += blob(rad*.34,'moss',r,rad*.7*math.cos(an),h*.96,rad*.7*math.sin(an),0,.2,.4)
        m += mushroom(r,lod,.35,'brown_cap').move(rad*1.3,0,rad*.5)
    return m

def mushroom(r, lod, h, cap):
    n = 8 if not lod else 5
    m = cyl(h*.14,h*.65,'cream',h*.1,n)
    m += cyl(h*.34,h*.18,cap,h*.24,n,y=h*.62) + cyl(h*.24,h*.18,cap,h*.04,n,y=h*.8)
    if cap == 'red' and not lod:
        for a in range(5):
            an = a*1.26
            m += blob(h*.04,'white',r,h*.25*math.cos(an),h*.82,h*.25*math.sin(an),0,0,.6)
    return m
asset('SM_Stump_A','Trees/Stumps')(lambda r,l: stump(r,l,.32,.75,False))
asset('SM_Stump_Mossy_A','Trees/Stumps')(lambda r,l: stump(r,l,.45,.95,True))

# ---------- rocks ----------
def rock(r, lod, rad, sq=.72, x=0, z=0, c='stone'):
    m = blob(rad,c,r,0,rad*sq*.62,0,sub=0 if (lod or rad < .3) else 1,jit=.22,sq=sq)
    m.v[...,1] = np.maximum(m.v[...,1],0)
    n = m.normals(); m.c[n[:,1] > .6] = col('stone_l'); m.c[n[:,1] < -.1] = col('stone_d')
    return m.move(x,0,z)
for folder,pre,sizes in [('Rocks/Small','Small',[.14,.2,.27]),('Rocks/Medium','Medium',[.5,.65,.8]),('Rocks/Large','Large',[1.2,1.6])]:
    for i,s in enumerate(sizes):
        asset(f'SM_Rock_{pre}_{"ABC"[i]}',folder,'none' if pre == 'Small' else 'hull')(lambda r,l,s=s: rock(r,l,s))
@asset('SM_Rock_Cluster_A','Rocks/Clusters','hull')
def _(r,l): return sum(rock(r,l,s,.75,x,z) for s,x,z in [(.75,0,-.2),(.5,-.85,.15),(.45,.85,.2),(.35,.2,.6),(.22,-.45,.7),(.2,1.3,.55)])
@asset('SM_Rock_GravelPile_A','Rocks/Clusters','none')
def _(r,l):
    m = Mesh()
    for i in range(28 if not l else 14):
        a,d = r.uniform(0,6.28), r.uniform(0,1)**.7*.8
        m += rock(r,1,r.uniform(.1,.18),.7,d*math.cos(a),d*math.sin(a)).move(0,(.8-d)*.25,0)
    return m

# ---------- vegetation ----------
def tuft(r, lod, n, h, spread, x=0, z=0, c=('grass','leaf','grass_l')):
    m = Mesh()
    for i in range(n if not lod else max(4,n//2)):
        a,d = r.uniform(0,6.28), r.uniform(0,spread)
        b = np.array([x+d*math.cos(a),0,z+d*math.sin(a)]); out = np.array([math.cos(a),0,math.sin(a)])
        side = np.array([-out[2],0,out[0]])*h*.055
        hh = h*r.uniform(.65,1.05)
        m += quad2(b-side,b+side,b+out*hh*r.uniform(.1,.35)+[0,hh,0],None,c[i%len(c)])
    return m
for nm,n,h,s in [('A',26,.7,.18),('B',20,.5,.2),('C',16,.3,.22)]:
    asset(f'SM_Grass_{nm}','Vegetation/Grass','none')(lambda r,l,n=n,h=h,s=s: tuft(r,l,n,h,s))
@asset('SM_Grass_Cattail_A','Vegetation/Grass','none')
def _(r,l):
    m = tuft(r,l,26,.75,.25)
    for i in range(6):
        a = i*1.05; x,z = .17*math.cos(a), .17*math.sin(a); h = .85+.05*(i%3)*2
        m += beam([x*.5,0,z*.5],[x,h,z],.012,'leaf_d',n=3) + beam([x,h,z],[x*1.08,h+.22,z*1.08],.04,'cattail',n=5)
    return m

def bush(r, lod, rad, berry=None):
    m = Mesh()
    for i,(x,y,z,s) in enumerate([(0,.55,0,.62),(-.5,.35,.1,.45),(.5,.35,0,.47),(0,.32,.48,.44),(.05,.35,-.48,.42)]):
        m += blob(s*rad*.82,['leaf','leaf_d'][i%2],r,x*rad,y*rad,z*rad,0 if lod else 1,.14)
    for i in range(20 if lod else 70):
        u,a = r.uniform(.15,.95), r.uniform(0,6.28)
        d = math.sqrt(1-u*u)
        p = [rad*.9*d*math.cos(a), rad*(.25+.85*u), rad*.9*d*math.sin(a)]
        m += leaf(p,math.degrees(a),rad*.27,rad*.16,['leaf_l','leaf','grass'][i%3],20,35)
    if berry:
        for i in range(8 if lod else 18):
            u,a = r.uniform(.15,.85), r.uniform(0,6.28); d = math.sqrt(1-u*u)
            m += blob(rad*.09,berry,r,rad*.98*d*math.cos(a),rad*(.27+.85*u),rad*.98*d*math.sin(a),0,0)
    return m
asset('SM_Bush_A','Vegetation/Bushes','none')(lambda r,l: bush(r,l,.75))
asset('SM_Bush_B','Vegetation/Bushes','none')(lambda r,l: bush(r,l,.55))
asset('SM_Bush_BerryRed_A','Vegetation/Bushes','none')(lambda r,l: bush(r,l,.65,'red'))
asset('SM_Bush_BerryBlue_A','Vegetation/Bushes','none')(lambda r,l: bush(r,l,.65,'blue'))

def broadleaf(r, lod, n, L):
    m = Mesh()
    for i in range(n if not lod else n//2+2):
        a = i*137.5
        m += leaf([0,.05,0],a,L*r.uniform(.8,1.1),L*.38,['leaf','leaf_d','leaf_l'][i%3],25+45*(i%3)/2,45)
    return m
asset('SM_Plant_Broadleaf_A','Vegetation/Bushes','none')(lambda r,l: broadleaf(r,l,16,.75))
def fern(r, lod, L):
    m = Mesh()
    for i in range(9 if not lod else 6):
        a = i*360/(9 if not lod else 6); an = math.radians(a); f = np.array([math.cos(an),0,math.sin(an)])
        side = np.array([-f[2],0,f[0]])
        pt = lambda t: f*L*t + np.array([0,L*(1.5*t-1.15*t*t),0])
        for k in range(1,7 if not lod else 4):
            t = k/(7.5 if not lod else 4.2); w = L*.22*(1-t*.7)
            for s in (-1,1):
                m += quad2(pt(t-.05),pt(t+.07),pt(t+.1)+side*s*w,None,'leaf' if i%2 else 'leaf_l')
        for k in range(5):
            m += quad2(pt(k/5)-side*.012,pt(k/5)+side*.012,pt((k+1)/5),None,'leaf_d')
    return m
asset('SM_Fern_A','Vegetation/Ferns','none')(lambda r,l: fern(r,l,.85))
asset('SM_Fern_B','Vegetation/Ferns','none')(lambda r,l: fern(r,l,.55))

def flowers(r, lod, petal):
    m = broadleaf(r,lod,10,.3) + tuft(r,lod,10,.3,.15)
    for i in range(7 if not lod else 4):
        a,d = i*2.4, .06+.03*i
        x,z = d*math.cos(a), d*math.sin(a); h = r.uniform(.35,.65)
        m += beam([x*.4,0,z*.4],[x,h,z],.01,'leaf_d',n=3)
        for k in range(6 if not lod else 4):
            m += leaf([x,h,z],k*(60 if not lod else 90),.085,.06,petal,12)
        m += blob(.026,'orange' if petal == 'yellow' else 'yellow',r,x,h+.015,z,0,0,.6)
    return m
for nm,c in [('White','white'),('Yellow','yellow'),('Red','red')]:
    asset(f'SM_Flowers_{nm}_A','Vegetation/Flowers','none')(lambda r,l,c=c: flowers(r,l,c))
asset('SM_Mushroom_Red_A','Vegetation/Mushrooms','none')(lambda r,l: mushroom(r,l,.55,'red'))
asset('SM_Mushroom_Brown_A','Vegetation/Mushrooms','none')(lambda r,l: mushroom(r,l,.25,'brown_cap'))
asset('SM_Mushroom_Group_A','Vegetation/Mushrooms','none')(lambda r,l: mushroom(r,l,.6,'red').move(-.18)+mushroom(r,l,.5,'red').move(.22,0,.05)+mushroom(r,l,.22,'brown_cap').move(.3,0,.3))

# ---------- terrain: 2 x 2 m tiles, top surface at y = 0.4 ----------
T = 2.0
def tile(top, side='dirt_d'): return box(T,.34,T,side) + box(T,.06,T,'dirt',y=.34,top=top)
def patch(r, c, x, z, rad, y, n=9):
    return fan([(x+rad*r.uniform(.7,1.15)*math.cos(6.283*i/n), z+rad*r.uniform(.7,1.15)*math.sin(6.283*i/n)) for i in range(n)],c,y)
def sprigs(r, lod, n, xr=(-.9,.9), y=.4):
    return sum(tuft(r,lod,6,.16,.04,r.uniform(*xr),r.uniform(-.9,.9)).move(0,y,0) for _ in range(n//2 if lod else n))
def tfull(name, folder, fn):
    asset(name,'Terrain/'+folder,lambda: [box(T,.4,T,'dirt')],snap=True,note='2x2 m tile; walk surface y=0.4')(fn)
def grass_tile(r,l,n):
    m = tile('grass')
    for i in range(6): m += patch(r,'grass_l',r.uniform(-.65,.65),r.uniform(-.65,.65),.28,.402+i*.0006)
    return m + sprigs(r,l,n)
tfull('SM_Tile_Grass_A','Grass',lambda r,l: grass_tile(r,l,30))
tfull('SM_Tile_Grass_B','Grass',lambda r,l: grass_tile(r,l,16) + rock(r,1,.12).move(.3,.4,.2))
def dirt_tile(r,l):
    m = tile('dirt')
    for i in range(7): m += patch(r,'sand' if i%2 else 'dirt_d',r.uniform(-.65,.65),r.uniform(-.65,.65),.22,.402+i*.0006)
    return m + sprigs(r,l,5,(-.95,-.75))
tfull('SM_Tile_Dirt_A','Dirt',dirt_tile)
def path_tile(r,l):
    m = tile('grass') + fan([(-.5,-1),(-.42,-.3),(-.55,.4),(-.45,1),(.45,1),(.55,.3),(.4,-.4),(.5,-1)],'sand',.403)
    return m + sprigs(r,l,8,(-.95,-.7)) + sprigs(r,l,8,(.7,.95))
tfull('SM_Tile_PathStraight_A','Dirt',path_tile)
def mud_tile(r,l):
    m = tile('mud')
    for i,rad in enumerate([.75,.55,.38,.2]): m += patch(r,['mud_l','mud'][i%2],0,0,rad,.402+i*.001,12)
    return m + sprigs(r,l,4,(.75,.95))
tfull('SM_Tile_Mud_A','Mud',mud_tile)
def stone_tile(r,l):
    m = tile('dirt_d','stone_d')
    for i in range(4):
        for j in range(4):
            cx,cz = -.75+i*.5, -.75+j*.5
            pts = [[cx+sx*.23+r.uniform(-.02,.02),y,cz+sz*.23+r.uniform(-.02,.02)] for sx in (-1,1) for sz in (-1,1) for y in (.39,.42)]
            m += hull(pts,['stone','stone_l','concrete_d'][int(r.integers(3))])
    return m
tfull('SM_Tile_Stone_A','Stone',stone_tile)

def cliff(r, lod, w, d, h):
    m = Mesh()
    nx = max(2,int(w/.9))
    for i in range(nx):
        for j in (-1,1):
            x = -w/2+w*(i+.5)/nx; z = j*d/4
            pts = [[x+sx*w/nx*.55+r.uniform(-.12,.12), yy*h+(r.uniform(-.1,.02) if yy else 0), z+sz*d*.27+r.uniform(-.12,.12)] for sx in (-1,1) for sz in (-1,1) for yy in (0,.45,1)]
            m += hull(pts,['stone','stone_d'][(i+(j > 0))%2])
    m += hull([[x*w/2*r.uniform(.96,1.06),y,z*d/2*r.uniform(.96,1.06)] for x,z in [(-1,-.7),(-1,.7),(-.7,1),(.7,1),(1,.7),(1,-.7),(.7,-1),(-.7,-1)] for y in (h-.08,h+.22)],'leaf_d','grass')
    for i in range(3 if lod else 8):
        a = i*.8
        m += tuft(r,lod,12,.45,.15,w*.56*math.cos(a),d*.6*math.sin(a))
    return m
asset('SM_Cliff_A','Terrain/Cliffs',lambda: [box(3.6,1.72,2.4,'stone')])(lambda r,l: cliff(r,l,3.6,2.4,1.5))
asset('SM_Cliff_B','Terrain/Cliffs',lambda: [box(2.4,1.52,2.0,'stone')])(lambda r,l: cliff(r,l,2.4,2.0,1.3))

# ---------- water ----------
def pond(r, lod, rx, rz, lilies):
    n = 20 if not lod else 12
    pts = [(rx*math.cos(6.283*i/n)*r.uniform(.93,1.05), rz*math.sin(6.283*i/n)*r.uniform(.93,1.05)) for i in range(n)]
    m = fan([(x*1.12,z*1.12) for x,z in pts],'dirt_d',.01) + fan(pts,'water',.06)
    for i,(x,z) in enumerate(pts):
        m += rock(r,1,r.uniform(.16,.3),.65,x*1.07,z*1.07)
        if i%4 == 1: m += tuft(r,lod,14,.55,.14,x*1.2,z*1.2)
    for i in range(lilies):
        a = i*2.4; d = .2+.45*(i%3)/2
        cx,cz = rx*d*math.cos(a), rz*d*math.sin(a)
        m += fan([(cx+.17*math.cos(k*.75),cz+.17*math.sin(k*.75)) for k in range(8)]+[(cx,cz)],'leaf_l',.072)
    return m
asset('SM_Pond_Small_A','Water/Ponds',lambda: [box(2.5,.3,2.1,'water')])(lambda r,l: pond(r,l,1.2,1.0,2))
asset('SM_Pond_Large_A','Water/Ponds',lambda: [box(5.3,.3,3.5,'water')])(lambda r,l: pond(r,l,2.6,1.7,7))
@asset('SM_Puddle_A','Water/Ponds','none')
def _(r,l):
    m = patch(r,'mud_l',0,0,1.0,.01,14) + patch(r,'water_l',.15,-.25,.5,.02,11) + patch(r,'water_l',-.3,.45,.28,.022)
    return m + sum(rock(r,1,r.uniform(.08,.17),.6,math.cos(a),math.sin(a)) for a in (.3,1.5,2.6,3.6,4.4,5.5))

def stream(r, lod, centre):
    n = 16 if not lod else 8
    P = [np.array(centre(i/n)) for i in range(n+1)]
    L,R = [],[]
    for i in range(n+1):
        t = P[min(i+1,n)]-P[max(i-1,0)]; t /= np.linalg.norm(t)
        s = np.array([-t[1],t[0]]); L.append(P[i]+s*.65); R.append(P[i]-s*.65)
    m = Mesh()
    up = lambda p,y: [p[0],y,p[1]]
    def strip(a,b,y,c):
        out = Mesh()
        for i in range(n):
            for tri in ([up(a[i],y),up(a[i+1],y),up(b[i+1],y)], [up(a[i],y),up(b[i+1],y),up(b[i],y)]):
                t = Mesh([tri],[col(c)])
                if t.normals()[0,1] < 0: t = Mesh([tri[::-1]],[col(c)])
                out += t
        return out
    m += strip(L,R,.05,'water')
    m += strip([p*.7+q*.3 for p,q in zip(L,R)],[p*.62+q*.38 for p,q in zip(L,R)],.058,'water_l')
    for side in (L,R):
        for i in range(1,n,2 if not lod else 1):
            p = P[i]+(side[i]-P[i])*1.2
            m += rock(r,1,r.uniform(.16,.28),.65,p[0],p[1])
            if i%3 == 0:
                q = P[i]+(side[i]-P[i])*1.55; m += tuft(r,lod,10,.4,.12,q[0],q[1])
    return m
asset('SM_Stream_Straight_A','Water/Streams','none',snap=True,note='4 m segment along Z; ends at z=+-2')(lambda r,l: stream(r,l,lambda t: (0,-2+4*t)))
asset('SM_Stream_Bend_A','Water/Streams','none',snap=True,note='90 degree bend, radius 2 m, ends at (0,-2) and (2,0)')(lambda r,l: stream(r,l,lambda t: (2-2*math.cos(t*math.pi/2),-2+2*math.sin(t*math.pi/2))))

# ---------- forest props ----------
def log(r, lod, L, rad, mossy):
    n = 9 if not lod else 6
    m = beam([-L/2,rad,0],[L/2,rad*.92,0],rad,'bark',rad*.85,n,cap='cut')
    m += beam([-L/2-.012,rad,0],[-L/2,rad,0],rad*.55,'bark_l',n=n)
    m += beam([L*.1,rad,0],[L*.25,rad*2.4,-.2],rad*.3,'bark_d',rad*.12,4)
    if mossy:
        for i in range(5):
            m += blob(rad*.7,'moss',r,-L*.35+i*L*.17,rad*1.75,r.uniform(-.1,.1),0,.25,.35)
    return m
asset('SM_Log_A','ForestProps/Logs')(lambda r,l: log(r,l,2.4,.26,False))
asset('SM_Log_Mossy_A','ForestProps/Logs')(lambda r,l: log(r,l,2.8,.33,True))
def branch(r, lod, L):
    m = beam([-L/2,.05,0],[0,.09,.05],.05,'bark',.04) + beam([0,.09,.05],[L/2,.05,-.05],.04,'bark',.015)
    for x,z in [(-.2,.3),(.05,-.3),(.22,.25)]:
        m += beam([x*L,.07,0],[(x+.2)*L,.06,z*L*.7],.03,'bark_d',0,4)
    return m
asset('SM_Branch_A','ForestProps/Branches','none')(lambda r,l: branch(r,l,1.5))
asset('SM_Branch_B','ForestProps/Branches','none')(lambda r,l: branch(r,l,.9).rot(y=20))
asset('SM_Branch_Crossed_A','ForestProps/Branches','none')(lambda r,l: beam([-.55,.06,-.3],[.55,.06,.3],.06,'bark') + beam([-.5,.14,.32],[.5,.1,-.3],.055,'bark_d'))
def campfire(r, lod, lit):
    m = patch(r,'black',0,0,.5,.012)
    for i in range(10):
        a = i*.628
        m += rock(r,1,.14,.7,.6*math.cos(a),.6*math.sin(a))
    for i in range(6):
        a = i*1.047
        m += beam([.48*math.cos(a),.06,.48*math.sin(a)],[.03*math.cos(a),.42,.03*math.sin(a)],.065,'wood_d',n=5,cap='cut')
    if lit:
        for x,z,h,w in [(0,0,.85,.2),(.13,.08,.5,.13),(-.12,-.06,.55,.14)]:
            m += hull([[x-w,.12,z],[x,.12,z-w],[x+w,.12,z],[x,.12,z+w],[x*.6,h,z*.6],[x,.02,z]],'flame')
        m += cyl(.1,.5,'flame_c',0,5,y=.2)
    return m
asset('SM_Campfire_Unlit_A','ForestProps/Campfire')(lambda r,l: campfire(r,l,False))
asset('SM_Campfire_Lit_A','ForestProps/Campfire',note='flame uses M_Glow')(lambda r,l: campfire(r,l,True))
@asset('SM_Sign_Direction_A','ForestProps/Signs')
def _(r,l):
    m = beam([0,0,0],[0,1.6,0],.07,'wood_d',n=4,cap='cut')
    for y,s in [(1.35,1),(1.0,-1)]:
        m += hull([[s*x,y+dy,z] for x,dy in [(-.4,-.14),(-.4,.14),(.35,-.14),(.35,.14),(.55,0)] for z in (.05,.12)],'wood_l')
    return m + rock(r,1,.16).move(.15,0,.1) + rock(r,1,.11).move(-.17,0,-.05)
@asset('SM_Debris_Wood_A','ForestProps/Debris','none')
def _(r,l):
    m = Mesh()
    for i in range(10 if l else 20):
        m += box(r.uniform(.2,.5),.035,r.uniform(.08,.16),['wood','wood_l','cut','wood_d'][i%4]).rot(y=r.uniform(0,180)).move(r.uniform(-.7,.7),.004*i,r.uniform(-.5,.5))
    for i in range(12):
        m += leaf([r.uniform(-.8,.8),.09,r.uniform(-.6,.6)],r.uniform(0,360),.22,.13,['leaf','moss','sand'][i%3],3)
    return m
