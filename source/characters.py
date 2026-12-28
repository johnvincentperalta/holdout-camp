"""CharacterPack: one humanoid skeleton, rigid-skinned low-poly survivors and zombies, animation clips.
python3 characters.py [outdir]"""
import io, json, math, os, struct, sys, csv
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from lowpoly import Mesh, hull
from build import render
import lowpoly

# ---------- colours (own 128px atlas, T_Characters) ----------
C = ['e0ac7d','b97f55','f0c49c','3b2417','7a4a22','1f1a17','b8b0a4','2b2b30','f1eee4','b8442f','3f6da8','7d8a3c','d29a2e','6d5a86',
     '3c4a63','4a4f3a','5d4a2c','352a20','74767d','4b4d55','f4c224','f08427','d8452f','8fae6a','6f9150','a9c46a','ffdc3a','7a1f1a',
     '67705f','8e3a30','cbbfae','9c6b3f','c9a063','2f7040','6fe03a','a5652f','9a9ca3','5b6152','e8e2d0','264a78']
def K(h):
    if h not in C: C.append(h)
    return C.index(h)
def atlas_png():
    im = Image.new('RGB',(128,128),(255,0,255))
    for i,h in enumerate(C): im.paste(tuple(int(h[k:k+2],16) for k in (0,2,4)),(i%8*16,i//8*16,i%8*16+16,i//8*16+16))
    b = io.BytesIO(); im.save(b,'PNG'); return b.getvalue()

# ---------- skeleton (bind = T-pose, facing +Z, left is +X) ----------
BONES = [('root',None,(0,0,0)),('hips','root',(0,.92,0)),('spine','hips',(0,1.05,0)),('chest','spine',(0,1.24,0)),('head','chest',(0,1.50,0))]
for s,k in (('L',1),('R',-1)):
    BONES += [('upperArm_'+s,'chest',(.23*k,1.42,0)),('lowerArm_'+s,'upperArm_'+s,(.52*k,1.42,0)),('hand_'+s,'lowerArm_'+s,(.79*k,1.42,0)),
              ('upperLeg_'+s,'hips',(.12*k,.90,0)),('lowerLeg_'+s,'upperLeg_'+s,(.12*k,.50,0)),('foot_'+s,'lowerLeg_'+s,(.12*k,.10,0))]
BI = {b[0]:i for i,b in enumerate(BONES)}
BIND = np.array([b[2] for b in BONES],float)
PARENT = [BI[b[1]] if b[1] else -1 for b in BONES]

class Body:
    def __init__(s): s.v, s.c, s.j = [], [], []
    def add(s, bone, mesh, color):
        s.v.append(mesh.v); s.c += [K(color)]*mesh.tris; s.j += [BI[bone]]*mesh.tris
    def box(s, bone, color, cx,cy,cz, w,h,d, top=1.0):
        """Box centred at (cx,cy,cz); top scales the upper face."""
        pts = [[cx+sx*w/2*(top if sy>0 else 1), cy+sy*h/2, cz+sz*d/2*(top if sy>0 else 1)] for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)]
        s.add(bone, hull(pts,'stone'), color)
    def done(s): return np.concatenate(s.v), np.array(s.c), np.array(s.j)

def humanoid(p, lod):
    b = Body()
    w = p.get('girth',1.0); skin = p['skin']; shirt = p['shirt']; pants = p.get('pants','3c4a63'); fem = p.get('fem',False)
    sleeve = p.get('sleeve',shirt); hair = p.get('hair','3b2417'); shoes = p.get('shoes','352a20')
    b.box('hips',pants, 0,.93,0, .34*w,.18,.23*w)
    b.box('spine',shirt, 0,1.13,0, (.30 if fem else .34)*w,.24,.21*w*(1.25 if w>1.3 else 1))
    b.box('chest',shirt, 0,1.36,0, (.36 if fem else .42)*w,.26,.24*w, top=1.05)
    if not lod: b.box('hips','352a20', 0,1.02,0, .35*w,.05,.24*w)
    if w > 1.3: b.box('spine',p.get('belly',shirt), 0,1.12,.08, .46,.34,.36, top=.85)
    # head
    b.box('head',skin, 0,1.50,0, .11,.08,.11)
    b.box('head',skin, 0,1.66,0, .28,.28,.27, top=.92)
    if p.get('mask'):
        b.box('head',p['mask'], 0,1.60,.13, .24,.14,.06)
    if not lod:
        for x in (-.065,.065): b.box('head',p.get('eyes','2b2b30'), x,1.68,.135, .045,.04,.015)
        if not p.get('mask'):
            b.box('head',skin, 0,1.63,.145, .045,.06,.03)
            if p.get('beard'): b.box('head',hair, 0,1.56,.12, .22,.09,.06)
            if p.get('mouth'): b.box('head',p['mouth'], 0,1.575,.138, .1,.035,.012)
    if not p.get('bald'):
        b.box('head',hair, 0,1.81,-.01, .30,.07,.30, top=.8)
        b.box('head',hair, 0,1.70,-.135, .29,.22,.05)
        if fem: b.box('head',hair, 0,1.55,-.17, .14,.3,.09, top=1.2)
    hat = p.get('hat')
    if hat == 'hardhat': b.box('head',p['hatc'],0,1.855,0,.33,.11,.33,top=.65); b.box('head',p['hatc'],0,1.81,.04,.36,.025,.4)
    if hat == 'straw': b.box('head',p['hatc'],0,1.815,0,.52,.03,.52); b.box('head',p['hatc'],0,1.87,0,.3,.1,.3,top=.8)
    if hat == 'cap': b.box('head',p['hatc'],0,1.84,0,.31,.09,.31,top=.8); b.box('head',p['hatc'],0,1.81,.18,.22,.025,.12)
    if hat == 'helmet': b.box('head',p['hatc'],0,1.82,-.01,.34,.14,.34,top=.7); b.box('head',p['hatc'],0,1.70,-.15,.33,.14,.05)
    if hat == 'hood': b.box('head',p['hatc'],0,1.79,-.03,.34,.14,.33,top=.75); b.box('head',p['hatc'],0,1.64,-.17,.32,.26,.06)
    # arms (T-pose) and legs
    aw = .12*(1+(w-1)*.7); lw = .155*(1+(w-1)*.6)
    for side,k in (('L',1),('R',-1)):
        b.box('upperArm_'+side, sleeve, k*.375,1.42,0, .31,aw*1.08,aw*1.08)
        b.box('lowerArm_'+side, p.get('forearm',skin), k*.655,1.42,0, .27,aw*.86,aw*.86)
        b.box('hand_'+side, p.get('glove',skin), k*.84,1.42,0, .10,.075,.11)
        b.box('upperLeg_'+side, pants, k*.115,.70,0, lw*1.08,.42,lw*1.15)
        b.box('lowerLeg_'+side, p.get('shin',pants), k*.115,.31,0, lw*.9,.40,lw*.95)
        b.box('foot_'+side, shoes, k*.115,.07,.05, .15,.12,.27, top=.85)
    # extras
    if p.get('pack'):
        b.box('chest',p['pack'],0,1.33,-.21*w,.30,.36,.17,top=.85)
        if not lod: b.box('chest',p['pack'],0,1.22,-.31*w,.2,.14,.06)
    if p.get('vest'):
        b.box('chest',p['vest'],0,1.34,0,.44*w,.24,.28*w); b.box('spine',p['vest'],0,1.17,0,.37*w,.14,.245*w)
        if p.get('stripe') and not lod: b.box('chest',p['stripe'],0,1.31,0,.445*w,.045,.285*w)
    if p.get('coat'): b.box('hips',p['coat'],0,.82,-.02,.38*w,.36,.25*w,top=.92)
    if p.get('skirt'): b.box('hips',p['skirt'],0,.72,0,.46,.46,.34,top=.7)
    if p.get('apron'): b.box('spine',p['apron'],0,1.08,.115*w,.26,.3,.02); b.box('hips',p['apron'],0,.83,.135,.3,.32,.025)
    if p.get('cross') and not lod:
        b.box('chest',p['cross'],.1,1.39,.125*w,.09,.03,.012); b.box('chest',p['cross'],.1,1.39,.125*w,.03,.09,.012)
    if p.get('plates'):
        for side,k in (('L',1),('R',-1)):
            b.box('upperArm_'+side,p['plates'],k*.31,1.47,0,.17,.1,.19); b.box('lowerLeg_'+side,p['plates'],k*.115,.33,.06,.17,.3,.08)
    if p.get('wounds') and not lod:
        b.box('chest','7a1f1a',.09,1.31,.122*w,.11,.14,.012); b.box('spine','7a1f1a',-.08,1.1,.107*w,.08,.07,.012)
    if p.get('spikes'):
        for x,y,z in [(-.14,1.48,-.1),(.02,1.52,-.12),(.16,1.46,-.1),(-.05,1.3,-.15),(.09,1.22,-.14)]:
            b.add('chest', hull([[x-.05,y-.05,z],[x+.05,y-.05,z],[x,y+.05,z],[x*1.5,y+.14,z-.22]],'stone'), p['spikes'])
        for x in (-.09,0,.09): b.add('head', hull([[x-.04,1.78,-.04],[x+.04,1.78,-.04],[x,1.78,.05],[x*1.7,2.0,-.07]],'stone'), p['spikes'])
    if p.get('sac'): b.box('chest',p['sac'],0,1.27,.14,.22,.2,.1,top=.6)
    return b.done()

SKIN, TAN, PALE = 'e0ac7d','b97f55','f0c49c'
SURVIVORS = {
 'Builder':  dict(skin=SKIN,shirt='d29a2e',pants='5d4a2c',hat='hardhat',hatc='f4c224',vest='f08427',stripe='e8e2d0',beard=True),
 'Gatherer': dict(skin=TAN,shirt='b8442f',pants='3c4a63',hat='cap',hatc='264a78',pack='7d8a3c',hair='1f1a17'),
 'Farmer':   dict(skin=SKIN,shirt='e8e2d0',pants='3f6da8',hat='straw',hatc='c9a063',vest='3f6da8',hair='b8b0a4',beard=True),
 'Hunter':   dict(skin=TAN,shirt='4a4f3a',pants='5d4a2c',hat='hood',hatc='2f7040',pack='9c6b3f',hair='3b2417'),
 'Guard':    dict(skin=SKIN,shirt='3f6da8',pants='2b2b30',vest='4b4d55',hat='cap',hatc='2b2b30',hair='7a4a22'),
 'Soldier':  dict(skin=TAN,shirt='7d8a3c',pants='4a4f3a',vest='5b6152',hat='helmet',hatc='4a4f3a',pack='4a4f3a',hair='1f1a17',glove='2b2b30'),
 'Engineer': dict(skin=SKIN,shirt='f08427',pants='f08427',shoes='2b2b30',hair='3b2417',glove='4b4d55'),
 'Medic':    dict(skin=PALE,shirt='f1eee4',pants='3c4a63',coat='f1eee4',forearm='f1eee4',cross='d8452f',hair='7a4a22',fem=True),
 'Worker':   dict(skin=TAN,shirt='6d5a86',pants='5b6152',pack='5d4a2c',hair='1f1a17',beard=True),
 'Survivor_F_A': dict(skin=PALE,shirt='d8452f',pants='3c4a63',fem=True,hair='7a4a22',pack='5d4a2c'),
 'Survivor_F_B': dict(skin=TAN,shirt='7d8a3c',pants='4a4f3a',fem=True,hair='1f1a17',hat='cap',hatc='b8442f'),
 'Survivor_F_C': dict(skin=SKIN,shirt='e8e2d0',pants='5d4a2c',fem=True,hair='3b2417',skirt='8e3a30',apron='c9a063'),
}
for _j in ('Builder','Gatherer','Farmer','Guard'):
    SURVIVORS[_j+'_F'] = dict(SURVIVORS[_j],fem=True,beard=False,hair='3b2417')
Z = dict(eyes='ffdc3a',mouth='7a1f1a',wounds=True)
ZOMBIES = {
 'Walker':  dict(Z,skin='8fae6a',shirt='67705f',pants='4a4f3a',hair='5b6152'),
 'Runner':  dict(Z,skin='a9c46a',shirt='8e3a30',pants='3c4a63',hair='1f1a17',girth=.86),
 'Heavy':   dict(Z,skin='8fae6a',shirt='cbbfae',belly='cbbfae',pants='4b4d55',bald=True,girth=1.55),
 'Armored': dict(Z,skin='6f9150',shirt='4b4d55',pants='2b2b30',vest='2b2b30',plates='74767d',hat='helmet',hatc='4b4d55',girth=1.12,shoes='2b2b30'),
 'Infected':dict(Z,skin='6f9150',shirt='5b6152',pants='2b2b30',spikes='7a1f1a',bald=True,girth=1.2),
 'Spitter': dict(Z,skin='6fe03a',shirt='2f7040',pants='4a4f3a',sac='a9c46a',bald=True,girth=.9,eyes='f4c224'),
}

# ---------- maths ----------
def qaxis(ax,deg):
    a = math.radians(deg)/2; v = {'x':(1,0,0),'y':(0,1,0),'z':(0,0,1)}[ax]
    return np.array([v[0]*math.sin(a),v[1]*math.sin(a),v[2]*math.sin(a),math.cos(a)])
def qmul(a,b):
    ax,ay,az,aw = a; bx,by,bz,bw = b
    return np.array([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz])
def q(*steps):
    """Rotations applied in the order given, each about the parent's fixed axis."""
    r = np.array([0,0,0,1.])
    for ax,d in steps: r = qmul(qaxis(ax,d), r)
    return r
def qmat(v):
    x,y,z,w = v
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def skin_matrices(rot, hips):
    """rot: (nbones,4), hips: translation offset -> (nbones,4,4) bind->posed."""
    W = []
    for i,(name,_,_) in enumerate(BONES):
        p = PARENT[i]; M = np.eye(4)
        M[:3,:3] = qmat(rot[i]); M[:3,3] = BIND[i]-(BIND[p] if p >= 0 else 0)
        if name == 'hips': M[:3,3] += hips
        W.append(M if p < 0 else W[p]@M)
    out = []
    for i,M in enumerate(W):
        T = np.eye(4); T[:3,3] = -BIND[i]; out.append(M@T)
    return np.array(out)
def apply(V, J, mats):
    M = mats[J]
    return np.einsum('nij,nkj->nki', M[:,:3,:3], V) + M[:,None,:3,3]

# ---------- poses ----------
def pose(lean=0, head=0, twist=0, hip=0, hipz=0, la=(0,10), ra=(0,10), ll=(0,0), rl=(0,0), spread=(10,10), dy=0, dz=0):
    """la/ra = (shoulder pitch, elbow bend); negative pitch swings forward. ll/rl = (hip pitch, knee bend)."""
    P = {n:q() for n,_,_ in BONES}
    P['hips'] = q(('x',hip),('z',hipz)); P['spine'] = q(('x',lean*.5),('y',twist*.5)); P['chest'] = q(('x',lean*.5),('y',twist*.5)); P['head'] = q(('x',head))
    for s,k,arm,leg,sp in (('L',1,la,ll,spread[0]),('R',-1,ra,rl,spread[1])):
        P['upperArm_'+s] = q(('z',-k*(90-sp)),('x',arm[0])); P['lowerArm_'+s] = q(('y',-k*arm[1]))
        P['upperLeg_'+s] = q(('x',leg[0])); P['lowerLeg_'+s] = q(('x',leg[1]))
        P['foot_'+s] = q(('x',-(leg[0]+leg[1]+hip)*.8 if abs(hip) < 30 else 0))
    return np.array([P[n] for n,_,_ in BONES]), np.array([0,dy,dz],float)

S, Cs = lambda t: math.sin(2*math.pi*t), lambda t: math.cos(2*math.pi*t)
def lerp(t, keys):
    """keys = [(time, value)] piecewise linear with easing."""
    for (a,va),(b,vb) in zip(keys,keys[1:]):
        if t <= b:
            u = max(0,(t-a)/(b-a)); u = u*u*(3-2*u); return va+(vb-va)*u
    return keys[-1][1]
def gait(t, stride, knee, arm, lean, elbow, **kw):
    return pose(lean=lean, la=(arm*S(t),elbow), ra=(-arm*S(t),elbow),
                ll=(-stride*S(t), knee*max(0,Cs(t))+5), rl=(stride*S(t), knee*max(0,-Cs(t))+5), **kw)
def swing(t, up, down, lean0, lean1, two=True, stance=12):
    a = lerp(t,[(0,down),(.55,up),(.72,down),(1,down)]); e = lerp(t,[(0,15),(.55,70),(.72,10),(1,15)])
    return pose(lean=lerp(t,[(0,lean1),(.55,lean0),(.72,lean1),(1,lean1)]), head=8, la=(a,e) if two else (-15,35), ra=(a,e), ll=(-stance,stance), rl=(stance,8), spread=(2,2) if two else (10,12))
def die(t, back=True):
    k = 1 if not back else -1
    f = lerp(t,[(0,0),(.3,.12),(.85,1),(1,1)])
    return pose(hip=k*90*f, lean=-k*10*f, head=-k*20*f, la=(-40*f,20), ra=(-70*f,30), ll=(-20*f*(1-f)*4,60*f*(1-f)*4), rl=(8*f,4), spread=(10+45*f,10+55*f))
def hit(t):
    f = lerp(t,[(0,0),(.25,1),(1,0)])
    return pose(lean=-22*f, head=-18*f, twist=16*f, la=(20*f,30*f+10), ra=(35*f,40*f+10), ll=(12*f,10*f), rl=(-8*f,14*f), spread=(10+20*f,10+25*f))

# name: (seconds, frames, loop, fn)
SURVIVOR_CLIPS = {
 'Idle':   (2.4,12,True, lambda t: pose(lean=1.5*S(t), head=2*S(t), la=(2*S(t),12), ra=(-2*S(t),12), ll=(0,2), rl=(0,2))),
 'Walk':   (1.0,16,True, lambda t: gait(t,28,42,24,4,18)),
 'Run':    (0.64,16,True,lambda t: gait(t,48,85,50,16,80)),
 'Carry':  (1.1,16,True, lambda t: gait(t,24,36,0,-3,0) and pose(lean=-4, la=(-25,80), ra=(-25,80), ll=(-24*S(t),36*max(0,Cs(t))+5), rl=(24*S(t),36*max(0,-Cs(t))+5), spread=(0,0))),
 'Gather': (1.1,16,True, lambda t: swing(t,-140,-35,-8,28)),
 'Build':  (0.8,14,True, lambda t: swing(t,-115,-45,8,18,two=False)),
 'Farm':   (1.6,16,True, lambda t: swing(t,-95,-20,18,52)),
 'Harvest':(1.8,16,True, lambda t: pose(lean=42+6*S(t), head=10, la=(-55-22*S(t),25), ra=(-55+22*S(t),25), ll=(-62,100), rl=(-20,100), spread=(4,4))),
 'Work':   (1.0,14,True, lambda t: pose(lean=14, head=16, la=(-45+8*S(t),55+15*S(2*t)), ra=(-45-8*S(t),55-15*S(2*t)), spread=(2,2))),
 'Eat':    (1.6,16,True, lambda t: pose(head=6-6*max(0,S(t)), la=(-10,20), ra=(lerp(t,[(0,-20),(.45,-55),(.6,-55),(1,-20)]), lerp(t,[(0,60),(.45,135),(.6,135),(1,60)])), spread=(8,-6))),
 'Rest':   (3.0,10,True, lambda t: pose(hip=-90, lean=1.5*S(t), la=(0,8), ra=(0,8), spread=(16,16), ll=(0,3), rl=(-6,12))),
 'Aim':    (2.0,10,True, lambda t: pose(twist=-12, head=4, la=(-78+S(t),38), ra=(-86+S(t),6), ll=(-16,14), rl=(14,6), spread=(-16,8))),
 'Fight':  (0.7,14,True, lambda t: swing(t,-150,-45,-12,22,two=False,stance=20)),
 'Hit':    (0.45,10,False, hit),
 'Die':    (1.2,16,False, die),
}
def zreach(t, lean, sway, elbow=18): return dict(lean=lean, head=-lean*.5, la=(-72+sway*S(t),elbow), ra=(-64-sway*S(t),elbow+8), spread=(2,6))
ZOMBIE_CLIPS = {
 'Idle':   (3.0,14,True, lambda t: pose(lean=14+3*S(t), head=10*S(t), twist=5*S(t), la=(-8,14), ra=(-14,22), ll=(-4,8), rl=(4,6))),
 'Wander': (2.0,18,True, lambda t: pose(lean=16, head=12*S(t/1), twist=7*S(t), hipz=4*S(t), la=(-12+8*S(t),16), ra=(-6-8*S(t),10), ll=(-16*S(t),22*max(0,Cs(t))+4), rl=(16*S(t),14*max(0,-Cs(t))+4))),
 'Walk':   (1.4,18,True, lambda t: pose(hipz=5*S(t), twist=8*S(t), **zreach(t,18,7), ll=(-24*S(t),34*max(0,Cs(t))+6), rl=(18*S(t),18*max(0,-Cs(t))+10))),
 'Run':    (0.7,16,True, lambda t: gait(t,46,78,55,26,45,head=-14)),
 'Chase':  (0.8,16,True, lambda t: pose(hipz=4*S(t), **zreach(t,30,16,30), ll=(-42*S(t),70*max(0,Cs(t))+8), rl=(42*S(t),70*max(0,-Cs(t))+8))),
 'Attack': (0.9,16,True, lambda t: pose(lean=lerp(t,[(0,10),(.45,-6),(.65,34),(1,10)]), head=lerp(t,[(0,0),(.45,-10),(.65,12),(1,0)]), la=(lerp(t,[(0,-70),(.45,-135),(.65,-40),(1,-70)]),25), ra=(lerp(t,[(0,-70),(.5,-140),(.7,-40),(1,-70)]),25), ll=(-18,18), rl=(16,8), spread=(12,12))),
 'Hit':    (0.45,10,False, hit),
 'Fall':   (1.0,14,False, lambda t: die(t,False)),
 'Crawl':  (1.6,18,True, lambda t: pose(hip=82, lean=-8, head=-55, la=(-150+28*S(t),20+40*max(0,Cs(t))), ra=(-150-28*S(t),20+40*max(0,-Cs(t))), ll=(5*S(t),14), rl=(-5*S(t),22), spread=(20,20))),
 'Die':    (1.2,16,False, die),
}

def bake(V, J, clips):
    """Sample each clip and set the hips height so the lowest vertex touches the ground."""
    out = {}
    for name,(dur,n,loop,fn) in clips.items():
        frames = []
        for k in range(n+1):
            rot, off = fn(k/n if not (loop and k == n) else 0.0)
            off = off.copy(); off[1] -= apply(V,J,skin_matrices(rot,off))[...,1].min()
            frames.append((dur*k/n, rot, off))
        out[name] = frames
    return out

# ---------- skinned GLB ----------
def write_skinned(path, name, V, col, J, anims, png):
    blob, views, accs = bytearray(), [], []
    def view(data, target=None):
        while len(blob)%4: blob.append(0)
        v = {'buffer':0,'byteOffset':len(blob),'byteLength':len(data)}
        if target: v['target'] = target
        blob.extend(data); views.append(v); return len(views)-1
    def acc(a, typ, ctype=5126, target=None, minmax=False):
        a = np.asarray(a); a = a.astype('<f4') if ctype == 5126 else a.astype('u1')
        d = {'bufferView':view(a.tobytes(),target),'componentType':ctype,'count':len(a),'type':typ}
        if minmax: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
        accs.append(d); return len(accs)-1
    nrm = Mesh(V,col).normals(); n = len(V)*3
    joints = np.zeros((n,4),int); joints[:,0] = np.repeat(J,3); weights = np.zeros((n,4)); weights[:,0] = 1
    uvs = np.repeat(np.array([((i%8+.5)/8,(i//8+.5)/8) for i in col]),3,0)
    attrs = {'POSITION':acc(V.reshape(-1,3),'VEC3',target=34962,minmax=True),'NORMAL':acc(np.repeat(nrm,3,0),'VEC3',target=34962),
             'TEXCOORD_0':acc(uvs,'VEC2',target=34962),'JOINTS_0':acc(joints,'VEC4',5121,34962),'WEIGHTS_0':acc(weights,'VEC4',target=34962)}
    nb = len(BONES)
    ibm = []
    for p in BIND:
        M = np.eye(4); M[:3,3] = -p; ibm.append(M.T.ravel())     # column-major
    ibm_acc = acc(ibm,'MAT4')
    nodes = []
    for i,(bn,_,_) in enumerate(BONES):
        p = PARENT[i]; node = {'name':bn,'translation':[round(float(x),5) for x in BIND[i]-(BIND[p] if p >= 0 else 0)]}
        kids = [k for k in range(nb) if PARENT[k] == i]
        if kids: node['children'] = kids
        nodes.append(node)
    nodes += [{'name':name,'mesh':0,'skin':0},{'name':'Armature','children':[0,nb]}]
    out_anims = []
    for an,frames in anims.items():
        times = acc([f[0] for f in frames],'SCALAR',minmax=True)
        samplers, channels = [], []
        def chan(node, path_, data, typ):
            samplers.append({'input':times,'output':acc(data,typ),'interpolation':'LINEAR'}); channels.append({'sampler':len(samplers)-1,'target':{'node':node,'path':path_}})
        for i in range(1,nb):
            qs = np.array([f[1][i] for f in frames])
            for k in range(1,len(qs)):
                if np.dot(qs[k],qs[k-1]) < 0: qs[k] = -qs[k]
            chan(i,'rotation',qs,'VEC4')
        chan(BI['hips'],'translation',[BIND[BI['hips']]+f[2] for f in frames],'VEC3')
        out_anims.append({'name':an,'samplers':samplers,'channels':channels})
    while len(blob)%4: blob.append(0)
    g = {'asset':{'version':'2.0','generator':'characters.py'},'scene':0,'scenes':[{'nodes':[nb+1]}],'nodes':nodes,
         'meshes':[{'name':name,'primitives':[{'attributes':attrs,'material':0}]}],'skins':[{'joints':list(range(nb)),'skeleton':0,'inverseBindMatrices':ibm_acc}],
         'animations':out_anims,'materials':[{'name':'M_Characters','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.9}}],
         'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9728,'minFilter':9728,'wrapS':33071,'wrapT':33071}],
         'images':[{'bufferView':view(png),'mimeType':'image/png','name':'T_Characters'}],'accessors':accs,'bufferViews':views}
    if not out_anims: del g['animations']
    while len(blob)%4: blob.append(0)
    g['buffers'] = [{'byteLength':len(blob)}]
    js = json.dumps(g,separators=(',',':')).encode(); js += b' '*(-len(js)%4)
    with open(path,'wb') as f:
        f.write(struct.pack('<III',0x46546C67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(blob),0x004E4942)+bytes(blob))

def read_skinned(path):
    """Independent read-back: returns a function (clip, frame_fraction) -> posed Mesh, using only the file."""
    b = open(path,'rb').read(); assert struct.unpack_from('<III',b)[2] == len(b)
    jl = struct.unpack_from('<I',b,12)[0]; g = json.loads(b[20:20+jl]); data = b[28+jl:]
    def arr(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        t = {5126:'<f4',5121:'u1'}[a['componentType']]
        assert v['byteLength'] == a['count']*n*np.dtype(t).itemsize
        return np.frombuffer(data,t,a['count']*n,v['byteOffset']).reshape(a['count'],n)
    at = g['meshes'][0]['primitives'][0]['attributes']
    pos = arr(at['POSITION']); joints = arr(at['JOINTS_0'])[:,0]; uvs = arr(at['TEXCOORD_0'])
    colors = ((uvs[::3,1]*8).astype(int)*8+(uvs[::3,0]*8).astype(int))
    skin = g['skins'][0]; ibm = arr(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    def posed(clip=None, frac=0):
        local = {i:(np.array(n.get('translation',[0,0,0]),float), np.array([0,0,0,1.])) for i,n in enumerate(g['nodes'])}
        if clip:
            an = next(a for a in g['animations'] if a['name'] == clip)
            for c in an['channels']:
                s = an['samplers'][c['sampler']]; times = arr(s['input'])[:,0]; out = arr(s['output']); assert len(times) == len(out)
                v = out[min(int(round(frac*(len(times)-1))),len(times)-1)]
                t,r = local[c['target']['node']]
                local[c['target']['node']] = (v,r) if c['target']['path'] == 'translation' else (t,v)
        world = {}
        def walk(i, P):
            t,r = local[i]; M = np.eye(4); M[:3,:3] = qmat(r); M[:3,3] = t; world[i] = P@M
            for k in g['nodes'][i].get('children',[]): walk(k, world[i])
        walk(g['scenes'][0]['nodes'][0], np.eye(4))
        mats = np.array([world[j]@ibm[k] for k,j in enumerate(skin['joints'])])
        V = apply(pos.reshape(-1,3,3), joints[::3], mats)
        return Mesh(V, colors)
    return posed, g

# ---------- tools: authored around the right-hand joint, saved with that origin ----------
def tool(parts):
    b = Body()
    for color,x,y,z,w,h,d in parts: b.box('hand_R',color,x-.84,1.42+y,z,w,h,d)
    V,col,_ = b.done(); return V - BIND[BI['hand_R']], col
TOOLS = {   # colours are names from the shared world palette
 'Axe':    [('wood',0,0,.24,.04,.04,.62),('metal_l',0,-.08,.50,.035,.18,.12)],
 'Hammer': [('wood',0,0,.13,.035,.035,.34),('metal_d',0,-.01,.31,.07,.17,.08)],
 'Hoe':    [('wood',0,0,.36,.035,.035,.9),('metal',0,-.09,.80,.14,.18,.03)],
 'Rifle':  [('wood_d',.06,0,0,.2,.07,.06),('black',-.19,.03,0,.34,.08,.07),('black',-.5,.045,0,.3,.035,.035),('metal_d',-.16,-.06,0,.07,.11,.05)],
}
def tool(parts):
    m = Mesh()
    for color,x,y,z,w,h,d in parts:
        box = hull([[x+sx*w/2, y+sy*h/2, z+sz*d/2] for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)], color)
        m += box
    return m

def preview_mesh(m):
    """Map character colour indices into the preview renderer's palette."""
    for h in C:
        if h not in lowpoly.PALETTE.values(): lowpoly.PALETTE['c_'+h] = h; lowpoly.NAMES.append('c_'+h); lowpoly.IDX['c_'+h] = len(lowpoly.NAMES)-1
    hexes = [lowpoly.PALETTE[n] for n in lowpoly.NAMES]
    return Mesh(m.v, [hexes.index(C[i]) for i in m.c])

def sheet(path, title, rows, cell=190):
    """rows = [(label, [(caption, mesh)])]"""
    cols = max(len(r[1]) for r in rows)
    im = Image.new('RGB',(cols*cell+110, len(rows)*(cell+18)+40),(178,178,188)); d = ImageDraw.Draw(im)
    f = ImageFont.load_default(13); d.text((12,8),title,(30,30,40),ImageFont.load_default(20))
    for j,(label,items) in enumerate(rows):
        y = 40+j*(cell+18); d.text((8,y+cell//2),label,(25,25,35),f)
        for i,(cap,mesh) in enumerate(items):
            im.paste(render(mesh,cell),(110+i*cell,y)); d.text((110+i*cell+cell/2,y+cell+7),cap,(25,25,35),f,anchor='mm')
    im.save(path)

def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','characters_out')
    for d in ('Survivors','Zombies','Tools','previews'): os.makedirs(f'{out}/CharacterPack/{d}' if d != 'previews' else f'{out}/previews', exist_ok=True)
    png = atlas_png(); rows = []; posed = {}
    for folder,table,clips,prefix in (('Survivors',SURVIVORS,SURVIVOR_CLIPS,'SK_Survivor_'),('Zombies',ZOMBIES,ZOMBIE_CLIPS,'SK_Zombie_')):
        for key,params in table.items():
            name = prefix + key.replace('Survivor_','')
            tris = []
            for lod,suffix in ((0,''),(1,'_LOD1')):
                V,col,J = humanoid(params,lod); anims = bake(V,J,clips)
                path = f'{out}/CharacterPack/{folder}/{name}{suffix}.glb'
                write_skinned(path,name+suffix,V,col,J,anims,atlas_png())
                read,g = read_skinned(path); tris.append(len(V))
                assert len(g['animations']) == len(clips)
                assert np.allclose(read().v, V, atol=1e-4), 'bind pose mismatch '+name
                for clip,frames in anims.items():
                    for frac in (0,.5,1):
                        assert abs(read(clip,frac).bounds()[0][1]) < 2e-3, ('not grounded',name,clip,frac)
                if not lod: posed[(folder,key)] = read
            rows.append([name,folder,tris[0],tris[1],len(BONES),' '.join(clips)])
    for tn,parts in TOOLS.items():
        lowpoly.write_glb(f'{out}/CharacterPack/Tools/SM_Tool_{tn}.glb', [(f'SM_Tool_{tn}',tool(parts),(0,0,0))], lowpoly.atlas_png())
    with open(f'{out}/characters_manifest.csv','w',newline='') as f:
        w = csv.writer(f); w.writerow(['name','folder','tris_lod0','tris_lod1','bones','clips']); w.writerows(rows)
    P = lambda k,clip=None,fr=0: preview_mesh(posed[k](clip,fr))
    for folder,table in (('Survivors',SURVIVORS),('Zombies',ZOMBIES)):
        names = list(table); n = 6
        sheet(f'{out}/previews/{folder}.png', folder, [('',[(k,P((folder,k),'Idle')) for k in names[i:i+n]]) for i in range(0,len(names),n)])
    for folder,key,clips in (('Survivors','Gatherer',SURVIVOR_CLIPS),('Zombies','Walker',ZOMBIE_CLIPS)):
        sheet(f'{out}/previews/{folder}_animations.png', f'{key}: four moments of each clip', [(c,[('',P((folder,key),c,fr)) for fr in (0,.3,.65,1)]) for c in clips], 130)
    print('characters',len(rows),'tris',min(r[2] for r in rows),'-',max(r[2] for r in rows),'LOD1',min(r[3] for r in rows),'-',max(r[3] for r in rows),
          'clips',len(SURVIVOR_CLIPS),len(ZOMBIE_CLIPS))

if __name__ == '__main__': main()
