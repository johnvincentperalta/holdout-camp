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
    assert len(C) <= 256
    for i,h in enumerate(C): im.paste(tuple(int(h[k:k+2],16) for k in (0,2,4)),(i%16*8,i//16*8,i%16*8+8,i//16*8+8))
    b = io.BytesIO(); im.save(b,'PNG'); return b.getvalue()

# ---------- skeleton (bind = T-pose, facing +Z, left is +X) ----------
BONES = [('root',None,(0,0,0)),('hips','root',(0,.92,0)),('spine','hips',(0,1.05,0)),('chest','spine',(0,1.24,0)),('head','chest',(0,1.50,0))]
for s,k in (('L',1),('R',-1)):
    BONES += [('upperArm_'+s,'chest',(.23*k,1.42,0)),('lowerArm_'+s,'upperArm_'+s,(.52*k,1.42,0)),('hand_'+s,'lowerArm_'+s,(.79*k,1.42,0)),
              ('upperLeg_'+s,'hips',(.12*k,.90,0)),('lowerLeg_'+s,'upperLeg_'+s,(.12*k,.50,0)),('foot_'+s,'lowerLeg_'+s,(.12*k,.10,0))]
BI = {b[0]:i for i,b in enumerate(BONES)}
BIND = np.array([b[2] for b in BONES],float)
PARENT = [BI[b[1]] if b[1] else -1 for b in BONES]

def proportion(V, J):
    """Figures are seen from far above on a small screen: a bigger head and fuller limbs read much better."""
    V = V.copy()
    for i, (name, _, _) in enumerate(BONES):
        m = J == i
        if not m.any(): continue
        pts = V[m]; c = BIND[i]
        if name == 'head': pts = c + (pts-c)*[1.17, 1.14, 1.17]
        elif name.startswith(('upperArm', 'lowerArm')): pts[..., 1:] = c[1:] + (pts[..., 1:]-c[1:])*1.14
        elif name.startswith('hand'): pts = c + (pts-c)*1.14
        elif name.startswith(('upperLeg', 'lowerLeg')): pts[..., [0, 2]] = c[[0, 2]] + (pts[..., [0, 2]]-c[[0, 2]])*1.12
        V[m] = pts
    return V

class Body:
    def __init__(s): s.v, s.c, s.j = [], [], []
    def add(s, bone, mesh, color):
        s.v.append(mesh.v); s.c += [K(color)]*mesh.tris; s.j += [BI[bone]]*mesh.tris
    def box(s, bone, color, cx,cy,cz, w,h,d, top=1.0):
        """Box centred at (cx,cy,cz); top scales the upper face."""
        pts = [[cx+sx*w/2*(top if sy>0 else 1), cy+sy*h/2, cz+sz*d/2*(top if sy>0 else 1)] for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)]
        s.add(bone, hull(pts,'stone'), color)
    def hull(s, bone, color, pts): s.add(bone, hull(pts,'stone'), color)
    def loft(s, bone, color, rings, n=8, axis='y', caps=(True,True)):
        """Faceted tube through rings (t, a, b, ra, rb): t runs along the axis, (a,b) is the centre of the cross-section."""
        R = []
        for t,a,b,ra,rb in rings:
            ring = []
            for k in range(n):
                q = 2*math.pi*(k+.5)/n; u, v = a+ra*math.sin(q), b+rb*math.cos(q)
                ring.append(np.array([u,t,v] if axis == 'y' else [t,u,v]))
            R.append(ring)
        ctr = [np.mean(r,0) for r in R]; V = []
        def tri(p,q,r,inside):
            nr = np.cross(q-p,r-p)
            if np.linalg.norm(nr) < 1e-10: return
            V.append([p,q,r] if np.dot(nr,(p+q+r)/3-inside) > 0 else [p,r,q])
        for i in range(len(R)-1):
            mid = (ctr[i]+ctr[i+1])/2
            for k in range(n):
                p,q,r,t = R[i][k],R[i][(k+1)%n],R[i+1][(k+1)%n],R[i+1][k]
                tri(p,q,r,mid); tri(p,r,t,mid)
        for end,(ring,other) in enumerate(((0,1),(len(R)-1,len(R)-2))):
            if caps[end]:
                for k in range(1,n-1): tri(R[ring][0],R[ring][k],R[ring][k+1],ctr[other])
        s.add(bone, Mesh(V, np.zeros(len(V),int)), color)
    def done(s): return np.concatenate(s.v), np.array(s.c), np.array(s.j)

def humanoid(p, lod):
    b = Body(); hi = not lod; n = 10 if hi else 6
    w = p.get('girth',1.0); fem = p.get('fem',False); skin = p['skin']; shirt = p['shirt']; pants = p.get('pants','3c4a63')
    sleeve = p.get('sleeve',shirt); hair = p.get('hair','3b2417'); shoes = p.get('shoes','352a20'); zombie = p.get('zombie',False)
    jacket = p.get('jacket'); torso = jacket or shirt
    if jacket: sleeve = jacket

    # ----- torso: hips, waist and chest rings -----
    hw = (.172 if fem else .165)*w; ww = (.128 if fem else .15)*w; cw = (.172 if fem else .208)*w
    dz = .118*w
    b.loft('hips',pants, [(.83,0,0,hw*.8,dz*.85),(.90,0,0,hw,dz),(1.02,0,0,ww*1.04,dz*.9)], n)
    b.loft('spine',torso, [(1.00,0,0,ww,dz*.88),(1.12,0,0,ww,dz*.9),(1.26,0,.004,(ww+cw)/2,dz)], n)
    b.loft('chest',torso, [(1.23,0,.004,(ww+cw)/2*1.01,dz*1.01),(1.36,0,.008,cw,dz*1.12),(1.45,0,0,cw*1.02,dz),(1.51,0,-.006,cw*.55,dz*.68)], n)
    front = lambda y: (dz*.9 if y < 1.14 else dz*1.0 if y < 1.28 else dz*1.11 if y < 1.42 else dz*.99)*math.cos(math.pi/n)+.004
    bone_at = lambda y: 'chest' if y >= 1.24 else 'spine' if y >= 1.01 else 'hips'
    def patch(color, x, y, wd, ht, depth=.012, z=None, bone=None):
        b.box(bone or bone_at(y), color, x, y, (front(y) if z is None else z), wd, ht, depth)
    def band(color, y, ht, grow=1.035, bone=None):
        rx = (hw if y < 1.0 else ww if y < 1.18 else (ww+cw)/2 if y < 1.3 else cw)*grow
        rz = dz*(.95 if y < 1.18 else 1.02 if y < 1.3 else 1.12)*grow
        b.loft(bone or bone_at(y), color, [(y-ht/2,0,.004,rx,rz),(y+ht/2,0,.004,rx,rz)], n, caps=(False,False))
    if p.get('bust', fem) and hi:
        for x in (-.07,.07): b.box('chest', torso, x, 1.335, dz*.9, .11, .09, .09, top=.7)
    if w > 1.3:      # heavy gut
        b.loft('spine', p.get('belly',skin), [(.93,0,.06,.19,.14),(1.05,0,.12,.30,.26),(1.19,0,.11,.29,.24),(1.32,0,.04,.19,.13)], n)

    # ----- belt, collar, clothing details -----
    band(p.get('belt','352a20'), 1.01, .05, 1.06 if w <= 1.3 else 1.02, 'hips')
    if hi:
        patch('d29a2e', 0, 1.01, .055, .042, z=dz*.99, bone='hips')
        if jacket:            # open front: inner shirt, lapels and zip edge
            b.hull('chest', shirt, [[-.055,1.47,front(1.45)],[.055,1.47,front(1.45)],[-.038,1.24,front(1.28)+.004],[.038,1.24,front(1.28)+.004],[0,1.36,front(1.36)-.02]])
            patch(shirt, 0, 1.13, .07, .2)
            for x in (-.064,.064): patch(p.get('trim','2b2b30'), x, 1.37, .024, .2, z=front(1.36)+.004)
        elif not p.get('coat'):
            for x,k in ((-.055,-1),(.055,1)):
                b.hull('chest', p.get('collar',torso), [[x-.04*k,1.505,front(1.46)-.03],[x+.035*k,1.495,front(1.46)-.02],[x,1.44,front(1.42)+.012],[x,1.49,front(1.46)-.06]])
        if p.get('pockets'):
            for x in (-.095,.095): patch(p['pockets'], x, 1.335, .085, .075); patch('2b2b30', x, 1.375, .09, .012, .014)
        if p.get('plaid'):
            for y in (1.09,1.19,1.29,1.39): band(p['plaid'], y, .022, 1.012)
            for x in (-.12,0,.12): patch(p['plaid'], x, 1.36, .022, .18); patch(p['plaid'], x*.7, 1.13, .022, .2)
        if p.get('camo'):
            r = lowpoly.rng('camo'+p['camo'])
            for _ in range(14):
                y = 1.06+r.random()*.38; patch(p['camo'], (r.random()-.5)*ww*1.7, y, .05+r.random()*.05, .03+r.random()*.03, .008)
        if p.get('buttons'):
            for y in (1.08,1.17,1.27,1.37): patch('2b2b30', 0, y, .018, .018, .016)

    # ----- neck and head -----
    b.loft('head',skin, [(1.45,0,-.006,.064*p.get('neck',max(1,w*.85)),.062*p.get('neck',1)),(1.57,0,0,.055*p.get('neck',max(1,w*.85)),.056*p.get('neck',1))], 8 if hi else 6, caps=(False,False))
    hn = 11 if hi else 6
    b.loft('head',skin, [(1.545,0,.028,.052,.064),(1.578,0,.012,.092,.108),(1.645,0,0,.118,.128),(1.72,0,0,.125,.13),(1.79,0,-.008,.112,.12),(1.825,0,-.012,.07,.08)], hn)
    fz = .128*math.cos(math.pi/hn)+.001
    if hi:
        for x in (-.12,.12): b.box('head',skin, x,1.665,-.005, .03,.065,.045)
        eyec = p.get('eyes','2b2b30')
        for x in (-.047,.047):
            if zombie: b.box('head','2b2b30',x,1.682,fz, .048,.038,.01); b.box('head',eyec, x,1.682,fz+.007, .03,.024,.008)
            else: b.box('head','f1eee4',x,1.678,fz, .038,.022,.008); b.box('head',eyec, x*.93,1.678,fz+.005, .016,.02,.008)
            b.box('head',hair if not zombie else '5b6152', x,1.708,fz+.006, .055,.014,.016)
        b.hull('head',p.get('nose',skin), [[-.022,1.632,fz-.004],[.022,1.632,fz-.004],[0,1.692,fz-.008],[0,1.64,fz+.03]])
        if zombie:
            b.box('head','4a1210',0,1.595,.108, .07,.038,.02)
            for x in (-.02,.005,.026): b.box('head','e8e2d0',x,1.61,.12, .012,.014,.008)
        else: b.box('head',p.get('lips','8e3a30' if fem else '9a6248'),0,1.6,.113, .048,.012,.012)
        if p.get('wounds'): b.box('head','7a1f1a',.07,1.73,fz-.012, .035,.045,.014)
        if p.get('glasses'):
            for x in (-.047,.047):
                for yy in (1.66,1.7): b.box('head','2b2b30',x,yy,fz+.014, .058,.008,.008)
                for xx in (-.028,.028): b.box('head','2b2b30',x+xx,1.68,fz+.014, .008,.044,.008)
            b.box('head','2b2b30',0,1.688,fz+.014, .035,.008,.008)
    if p.get('beard'):
        b.hull('head',hair, [[-.11,1.64,.04],[.11,1.64,.04],[-.09,1.57,.09],[.09,1.57,.09],[-.055,1.525,.075],[.055,1.525,.075],[0,1.52,.11],[0,1.605,.135],[-.07,1.6,.118],[.07,1.6,.118]])
        if hi: b.box('head',hair,0,1.616,.128, .085,.022,.02); b.box('head','8e3a30',0,1.596,.14, .034,.01,.008)
    if p.get('mask'):
        b.loft('head',p['mask'], [(1.54,0,.035,.062,.072),(1.59,0,.022,.102,.118),(1.655,0,.008,.123,.137)], hn, caps=(False,True))

    # ----- hair -----
    hat = p.get('hat'); style = p.get('hairstyle', 'tail' if fem else 'short')
    if not p.get('bald') and hat not in ('hood','hazmat'):
        b.loft('head',hair, [(1.745,0,-.018,.136,.134),(1.80,0,-.02,.128,.132),(1.85,0,-.02,.085,.095)], hn)
        b.hull('head',hair, [[-.134,1.76,.02],[.134,1.76,.02],[-.136,1.66,-.05],[.136,1.66,-.05],[-.1,1.585,-.11],[.1,1.585,-.11],[0,1.60,-.148],[-.11,1.77,-.12],[.11,1.77,-.12],[0,1.75,-.155]])
        if hi and not hat:
            b.hull('head',hair, [[-.11,1.79,.075],[.11,1.79,.075],[-.09,1.845,.04],[.07,1.87,.06],[-.02,1.765,.125],[.09,1.775,.112]])
        if style == 'tail':
            b.hull('head',hair, [[-.06,1.78,-.12],[.06,1.78,-.12],[-.075,1.64,-.2],[.075,1.64,-.2],[0,1.74,-.23],[-.03,1.47,-.16],[.03,1.47,-.16],[0,1.52,-.215]])
            if hi:
                for x in (-.125,.125): b.box('head',hair,x,1.66,.035, .022,.17,.05,top=1.4)
        if style == 'bun': b.loft('head',hair, [(1.70,0,-.16,.035,.03),(1.75,0,-.17,.075,.065),(1.81,0,-.16,.045,.04)], hn)
    elif hi and p.get('tufts') and not p.get('bald'):
        for x,z in ((-.08,-.04),(.05,-.07),(.02,.03)): b.hull('head',hair,[[x-.03,1.8,z],[x+.03,1.8,z],[x,1.8,z+.04],[x*1.3,1.87,z-.02]])

    # ----- headwear -----
    hc = p.get('hatc','4a4f3a')
    if hat == 'hardhat':
        b.loft('head',hc, [(1.765,0,-.01,.15,.155),(1.83,0,-.01,.142,.146),(1.885,0,-.012,.085,.09)], n)
        b.loft('head',hc, [(1.76,0,.012,.175,.195),(1.78,0,.012,.168,.188)], n)
        if hi: b.box('head',hc,0,1.885,-.01, .04,.03,.19,top=.6)
    if hat == 'straw':
        b.loft('head',hc, [(1.765,0,0,.265,.265),(1.785,0,0,.255,.255)], 10)
        b.loft('head',hc, [(1.778,0,-.005,.15,.152),(1.86,0,-.005,.132,.135),(1.895,0,-.005,.08,.085)], n)
        if hi: b.loft('head','8e3a30', [(1.785,0,-.005,.156,.158),(1.815,0,-.005,.149,.151)], n, caps=(False,False))
    if hat == 'cap':
        b.loft('head',hc, [(1.755,0,-.012,.142,.142),(1.83,0,-.018,.132,.134),(1.87,0,-.02,.075,.082)], n)
        b.hull('head',hc, [[-.09,1.765,.11],[.09,1.765,.11],[-.06,1.752,.215],[.06,1.752,.215],[-.09,1.785,.11],[.09,1.785,.11],[-.06,1.767,.215],[.06,1.767,.215]])
    if hat == 'police':
        b.loft('head',hc, [(1.76,0,-.01,.138,.14),(1.80,0,-.01,.14,.142),(1.855,0,-.01,.162,.165),(1.875,0,-.01,.12,.125)], n)
        b.box('head','2b2b30',0,1.762,.15, .17,.016,.085)
        if hi: b.box('head','f4c224',0,1.815,.14, .045,.045,.016)
    if hat == 'beanie': b.loft('head',hc, [(1.74,0,-.012,.14,.142),(1.79,0,-.015,.141,.143),(1.87,0,-.02,.105,.11),(1.905,0,-.03,.045,.05)], n)
    if hat == 'helmet':
        b.loft('head',hc, [(1.72,0,-.015,.162,.162),(1.80,0,-.018,.165,.168),(1.865,0,-.018,.13,.134),(1.90,0,-.018,.065,.07)], n, caps=(False,True))
        b.loft('head',hc, [(1.71,0,-.008,.178,.182),(1.732,0,-.008,.174,.178)], n, caps=(False,False))
        if hi:
            for x in (-.12,.12): b.box('head','2b2b30',x,1.645,.045, .016,.14,.02)
            if p.get('visor'): b.box('head','a9d8ea',0,1.685,.15, .22,.065,.015)
    if hat == 'hood':
        b.loft('head',hc, [(1.56,0,-.075,.125,.095),(1.68,0,-.05,.162,.13),(1.79,0,-.03,.16,.152),(1.865,0,-.035,.09,.095)], n)
        for x in (-.135,.135): b.box('head',hc,x,1.685,.075, .045,.22,.07,top=.75)
        b.box('head',hc,0,1.815,.105, .24,.05,.07,top=.8)
    if hat == 'nurse':
        b.box('head','f1eee4',0,1.85,.02, .19,.09,.13,top=1.15)
        if hi: b.box('head','d8452f',0,1.855,.093, .06,.018,.012); b.box('head','d8452f',0,1.855,.093, .018,.06,.012)
    if hat == 'bandana':
        b.loft('head',hc, [(1.735,0,-.008,.142,.143),(1.79,0,-.012,.135,.137)], n)
        if hi: b.box('head',hc,-.07,1.72,-.17, .05,.11,.03)
    if hat == 'cone':
        b.box('head','f08427',0,1.845,0, .34,.035,.34)
        b.loft('head','f08427', [(1.86,0,0,.12,.12),(2.20,0,0,.028,.028)], n)
        b.loft('head','f1eee4', [(1.97,0,0,.095,.095),(2.05,0,0,.074,.074)], n, caps=(False,False))
    if hat == 'hazmat':
        b.loft('head',hc, [(1.50,0,-.01,.12,.12),(1.62,0,-.025,.16,.155),(1.76,0,-.025,.17,.165),(1.85,0,-.025,.13,.13),(1.895,0,-.025,.06,.065)], n)
        b.box('head','2b2b30',0,1.665,.128, .2,.15,.05,top=.9)
        if hi:
            for x in (-.05,.05): b.box('head','a9d8ea',x,1.69,.155, .066,.052,.012)
            b.box('head','74767d',0,1.605,.17, .07,.06,.07,top=.8)
            for x in (-.075,.075): b.box('head','4b4d55',x,1.6,.15, .055,.055,.055)

    # ----- arms (bind pose is a T) -----
    aw = (.9 if fem else 1.0)*(1+(w-1)*.7)*p.get('arms',1.0)
    fore = p.get('forearm', sleeve if p.get('long') or jacket or p.get('coat') else skin)
    glove = p.get('glove', skin)
    for side,k in (('L',1),('R',-1)):
        ua, la, hn_ = 'upperArm_'+side, 'lowerArm_'+side, 'hand_'+side
        sh = .165 if fem else .195
        b.loft(ua, sleeve, [(k*(sh*w**.5),1.425,0,.062*aw,.064*aw),(k*(sh*w**.5+.07),1.425,0,.078*aw,.08*aw),(k*.40,1.42,0,.063*aw,.064*aw)], n, axis='x')
        short = fore == skin and not p.get('long')
        b.loft(ua, skin if short else sleeve, [(k*.39,1.42,0,.056*aw,.057*aw),(k*.545,1.42,0,.05*aw,.051*aw)], n, axis='x')
        if short and hi: b.loft(ua, sleeve, [(k*.38,1.42,0,.068*aw,.069*aw),(k*.42,1.42,0,.068*aw,.069*aw)], n, axis='x', caps=(False,False))
        b.loft(la, fore, [(k*.50,1.42,0,.05*aw,.051*aw),(k*.62,1.42,0,.053*aw,.054*aw),(k*.79,1.42,0,.036*aw,.036*aw)], n, axis='x')
        if not short and hi: b.loft(la, p.get('cuff',sleeve), [(k*.745,1.42,0,.048*aw,.048*aw),(k*.785,1.42,0,.046*aw,.046*aw)], n, axis='x')
        b.box(hn_, glove, k*.832,1.42,0, .085,.055,.095)
        if hi:
            b.box(hn_, glove, k*.892,1.41,.004, .045,.042,.085,top=.85)
            b.box(hn_, glove, k*.835,1.405,.062, .05,.035,.038)
            if p.get('claws'):
                for z in (-.03,.004,.038): b.hull(hn_, p['claws'], [[k*.90,1.43,z-.012],[k*.90,1.39,z-.012],[k*.90,1.41,z+.012],[k*.985,1.385,z]])
        if p.get('pads') and hi: b.loft(la, p['pads'], [(k*.53,1.42,0,.066*aw,.066*aw),(k*.62,1.42,0,.064*aw,.064*aw)], n, axis='x')

    # ----- legs and boots -----
    lw = (.92 if fem else 1.0)*(1+(w-1)*.6)
    shorts = p.get('shorts'); shin = skin if shorts else p.get('shin',pants)
    for side,k in (('L',1),('R',-1)):
        ul, ll_, ft = 'upperLeg_'+side, 'lowerLeg_'+side, 'foot_'+side
        x = k*.108*max(1,w*.9)
        b.loft(ul, pants, [(.47,x,0,.068*lw,.072*lw),(.70,x,0,.083*lw,.089*lw),(.93,x*.92,0,.094*lw,.102*lw)], n)
        if shorts:
            b.loft(ul, skin, [(.47,x,0,.06*lw,.064*lw),(.66,x,0,.07*lw,.074*lw)], n)
        b.loft(ll_, shin, [(.14,x,0,.05*lw,.054*lw),(.38,x,-.006,.07*lw,.078*lw),(.53,x,0,.064*lw,.068*lw)], n)
        b.loft(ft, shoes, [(.04,x,.01,.073,.085),(.19,x,0,.066,.072),(.215,x,0,.07,.076)], n)
        b.hull(ft, shoes, [[x-.07,.03,.05],[x+.07,.03,.05],[x-.062,.125,.05],[x+.062,.125,.05],[x-.062,.03,.19],[x+.062,.03,.19],[x-.045,.09,.185],[x+.045,.09,.185]])
        b.box(ft, '1f1a17', x,.018,.047, .152,.036,.30)
        if hi:
            if p.get('cargo'):
                b.box(ul, p['cargo'], x+k*.082*lw,.66,0, .036,.14,.11); b.box(ul,'2b2b30', x+k*.101*lw,.718,0, .012,.018,.115)
            if p.get('kneepads'): b.box(ll_, p['kneepads'], x,.485,.068*lw, .11,.12,.05,top=.75)
            if p.get('camo'):
                for y,dx in ((.82,-.02),(.62,.03)): b.box(ul,p['camo'],x+dx,y,.09*lw,.06,.05,.012)
            if p.get('patches') and k > 0: b.box(ul,p['patches'],x,.62,.085*lw,.07,.09,.014)
    if p.get('holster') and hi:
        b.box('upperLeg_R','352a20',-.205*max(1,w*.9),.72,.01, .05,.17,.085); b.box('upperLeg_R','1f1a17',-.207*max(1,w*.9),.825,-.012, .04,.08,.05)

    # ----- outer layers -----
    if p.get('vest'):
        v = p['vest']
        b.loft('chest',v, [(1.22,0,.004,(ww+cw)/2*1.07,dz*1.1),(1.36,0,.008,cw*1.05,dz*1.22),(1.45,0,0,cw*.92,dz*1.08)], n, caps=(False,True))
        b.loft('spine',v, [(1.09,0,0,ww*1.1,dz*1.02),(1.26,0,.004,(ww+cw)/2*1.06,dz*1.1)], n, caps=(True,False))
        if hi:
            if p.get('pouches'):
                for x in (-.09,0,.09): patch(p['pouches'], x, 1.16, .07, .09, .05, z=front(1.16)+.018)
                for x in (-.08,.08): patch(p['pouches'], x, 1.36, .08, .07, .03, z=front(1.36)+.03)
            if p.get('stripe'):
                band(p['stripe'], 1.19, .035, 1.13, 'spine')
                for x in (-.085,.085): patch(p['stripe'], x, 1.36, .032, .17, z=front(1.36)+.028)
    if p.get('bib'):      # overalls
        patch(p['bib'], 0, 1.27, .17, .17, z=front(1.27)+.006, bone='chest'); band(p['bib'], 1.07, .11, 1.05, 'spine')
        for x in (-.075,.075): patch(p['bib'], x, 1.41, .032, .13, z=front(1.42)+.006, bone='chest')
        if hi:
            for x in (-.07,.07): patch('d29a2e', x, 1.345, .024, .024, z=front(1.36)+.012, bone='chest')
    if p.get('coat'):
        c = p['coat']
        b.loft('hips',c, [(.62,0,-.012,hw*1.14,dz*1.14),(1.02,0,0,ww*1.14,dz*1.05)], n, caps=(False,False))
        if hi:
            b.hull('chest','3f6da8', [[-.05,1.475,front(1.45)],[.05,1.475,front(1.45)],[0,1.28,front(1.3)+.006],[0,1.4,front(1.4)-.02]])
            patch(p.get('tie','264a78'), 0, 1.38, .028, .13, z=front(1.38)+.008)
            for x,kk in ((-.062,-1),(.062,1)): b.hull('chest',c,[[x,1.49,front(1.46)],[x+.045*kk,1.43,front(1.42)+.012],[x-.04*kk,1.28,front(1.3)+.01],[x,1.4,front(1.4)-.03]])
            patch('2b2b30', 0, .85, .012, .36, .012, z=dz*1.1, bone='hips')
    if p.get('stetho') and hi:
        for x in (-.085,.085): patch('2b2b30', x, 1.40, .016, .18, z=front(1.42)+.02, bone='chest')
        patch('2b2b30', .0, 1.31, .185, .016, z=front(1.3)+.022, bone='chest'); patch('9a9ca3', .085, 1.29, .045, .045, .03, z=front(1.3)+.03, bone='chest')
    if p.get('cross') and hi:
        patch(p['cross'], .095, 1.37, .075, .025, .016, z=front(1.37)+.016); patch(p['cross'], .095, 1.37, .025, .075, .018, z=front(1.37)+.016)
    if p.get('skirt'):
        b.loft('hips',p['skirt'], [(.55,0,0,hw*1.55,dz*1.6),(.78,0,0,hw*1.25,dz*1.3),(1.02,0,0,ww*1.08,dz)], n)
    if p.get('apron'):
        a = p['apron']
        patch(a, 0, 1.22, .15, .2, .016, z=front(1.22)+.012, bone='chest' if False else 'spine')
        b.hull('hips',a, [[-.09,1.0,dz*1.02],[.09,1.0,dz*1.02],[-.15,.62,dz*1.62],[.15,.62,dz*1.62],[0,.8,dz*1.2]])
    if p.get('hoodie') and hat != 'hood':
        b.loft('chest',torso, [(1.40,0,-.105,.11,.05),(1.48,0,-.11,.13,.07),(1.54,0,-.085,.09,.045)], n)
        if hi:
            for x in (-.035,.035): patch('e8e2d0', x, 1.37, .012, .15, .014, z=front(1.36)+.012)
            patch(p.get('trim',torso), 0, 1.10, .17, .09, .02)

    # ----- backpack with flap, side pockets and straps -----
    if p.get('pack'):
        pk = p['pack']; z = -dz*1.08-.085
        b.loft('chest',pk, [(1.08,0,z,.13,.08),(1.14,0,z-.008,.158,.1),(1.40,0,z-.008,.152,.098),(1.49,0,z,.11,.072)], n)
        if hi:
            b.box('chest',p.get('packtrim',pk), 0,1.415,z-.082, .24,.1,.05,top=.85)
            b.box('chest',pk, 0,1.21,z-.11, .2,.15,.055,top=.9)
            for x in (-.168,.168): b.box('chest',pk, x,1.20,z, .05,.17,.1,top=.85)
            for x in (-.06,.06): b.box('chest','352a20', x,1.385,z-.11, .025,.075,.012)
            for x in (-cw*.66,cw*.66):
                b.box('chest','352a20', x,1.35,front(1.36)+.01, .038,.22,.02); b.box('chest','352a20', x,1.475,-.02, .042,.03,dz*2.3)
        if p.get('bedroll') and hi: b.loft('chest',p['bedroll'], [(-.19,1.055,z-.01,.062,.062),(.19,1.055,z-.01,.062,.062)], 8, axis='x')

    # ----- zombie features -----
    if p.get('plates'):
        for side,k in (('L',1),('R',-1)):
            b.loft('upperArm_'+side,p['plates'], [(k*.20,1.475,0,.055,.1),(k*.27,1.49,0,.075,.115),(k*.36,1.46,0,.05,.09)], n, axis='x')
            b.box('lowerLeg_'+side,p['plates'], k*.108,.31,.068, .12,.26,.05,top=.85)
    if p.get('wounds') and hi:
        for color,x,y,wd,ht in (('7a1f1a',.09,1.31,.11,.13),('7a1f1a',-.075,1.09,.085,.07),(skin,-.09,1.35,.07,.09),('7a1f1a',-.09,1.35,.03,.05)):
            patch(color, x, y, wd, ht, .012 if color != skin else .009)
        b.box('upperLeg_R',skin,-.108,.6,.082,.06,.11,.012); b.box('lowerArm_L','7a1f1a',.66,1.445,.035,.1,.02,.03)
        for x in (-.11,-.02,.08): b.hull('spine',torso,[[x-.035,1.03,dz*.93],[x+.035,1.03,dz*.93],[x,.93,dz*1.05],[x,1.02,dz*.8]])
    if p.get('spikes'):
        sp = p['spikes']
        for x,y,z,L in [(-.19,1.49,-.05,.24),(-.09,1.45,-.13,.3),(.03,1.5,-.11,.22),(.13,1.44,-.13,.32),(.21,1.49,-.04,.2),(-.03,1.3,-.15,.22),(.08,1.18,-.13,.18)]:
            b.hull('chest', sp, [[x-.05,y-.05,z],[x+.05,y-.05,z],[x,y+.055,z],[x,y,z+.05],[x*1.4,y+L*.55,z-L*.75]])
        for x in (-.075,0,.075): b.hull('head', sp, [[x-.035,1.8,-.05],[x+.035,1.8,-.05],[x,1.82,.03],[x,1.79,-.09],[x*2.1,2.02-abs(x),-.1]])
        for side,k in (('L',1),('R',-1)):
            b.hull('upperArm_'+side, sp, [[k*.24,1.48,-.04],[k*.33,1.48,-.04],[k*.28,1.48,.05],[k*.30,1.62,-.06]])
    if p.get('sac'):
        b.loft('chest',p['sac'], [(1.26,0,dz*.85,.05,.03),(1.34,0,dz*1.05,.11,.07),(1.45,0,dz*.9,.07,.045)], n)
        if hi:
            b.box('head',p['sac'],0,1.55,.12, .03,.075,.03,top=1.6); b.box('head',p['sac'],.03,1.50,.12, .018,.04,.018)
            for x,y in ((-.13,1.3),(.14,1.2),(.1,1.42)): patch(p['sac'], x*.9, y, .045, .045, .03)
    V, col, J = b.done()
    return proportion(V, J), col, J

SKIN, TAN, PALE = 'e0ac7d','b97f55','f0c49c'
SURVIVORS = {
 'Builder':  dict(skin=SKIN,shirt='d29a2e',pants='5d4a2c',hat='hardhat',hatc='f4c224',vest='f08427',stripe='e8e2d0',beard=True,cargo='4a3b24',glove='9c6b3f',hair='3b2417'),
 'Gatherer': dict(skin=TAN,shirt='3f6da8',plaid='264a78',pants='3c4a63',hat='cap',hatc='264a78',pack='7d8a3c',packtrim='5b6152',bedroll='8e3a30',hair='1f1a17',beard=True,cargo='30394f',holster=True),
 'Farmer':   dict(skin=SKIN,shirt='f1eee4',pants='3f6da8',bib='3f6da8',hat='straw',hatc='c9a063',hair='b8b0a4',beard=True,shoes='5d4a2c'),
 'Hunter':   dict(skin=TAN,shirt='4a4f3a',jacket='2f7040',pants='5d4a2c',hat='hood',hatc='2f7040',pack='9c6b3f',bedroll='4a4f3a',hair='3b2417',cargo='4a3b24',kneepads='352a20',long=True),
 'Guard':    dict(skin=SKIN,shirt='3c4a63',pants='2b2b30',vest='4b4d55',pouches='2b2b30',hat='cap',hatc='2b2b30',hair='7a4a22',holster=True,cargo='1f1a17',glove='2b2b30'),
 'Soldier':  dict(skin=TAN,shirt='7d8a3c',camo='4a4f3a',pants='5b6152',vest='4a4f3a',pouches='5b6152',hat='helmet',hatc='4a4f3a',pack='4a4f3a',hair='1f1a17',glove='2b2b30',kneepads='2b2b30',pads='4a4f3a',beard=True,long=True),
 'Engineer': dict(skin=SKIN,shirt='f08427',jacket='f08427',trim='b8441f',pants='f08427',shoes='2b2b30',hair='3b2417',glove='4b4d55',pockets='d9701c',cargo='d9701c',holster=True),
 'Medic':    dict(skin=PALE,shirt='f1eee4',pants='3c4a63',coat='f1eee4',stetho=True,cross='d8452f',hair='3b2417',glasses=True,shoes='2b2b30'),
 'Worker':   dict(skin=TAN,shirt='67705f',jacket='5d4a2c',pants='3c4a63',hat='beanie',hatc='2b2b30',hair='1f1a17',beard=True,patches='4a4f3a'),
 # outfit variations from the reference sheet
 'Hoodie':   dict(skin=SKIN,shirt='2b2b30',jacket='74767d',trim='4b4d55',hoodie=True,pants='30394f',hair='1f1a17'),
 'Denim':    dict(skin=PALE,shirt='f1eee4',jacket='3f6da8',trim='264a78',pants='264a78',hair='7a4a22',pockets='355d91'),
 'Military': dict(skin=TAN,shirt='4a4f3a',pants='4a4f3a',vest='2f3428',pouches='5b6152',hat='helmet',hatc='5b6152',hair='1f1a17',beard=True,kneepads='2b2b30',glove='2b2b30',long=True,cargo='3b402f'),
 'Jumpsuit': dict(skin=SKIN,shirt='f08427',jacket='f08427',trim='2b2b30',pants='f08427',hair='1f1a17',shoes='f1eee4'),
 'Masked':   dict(skin=TAN,shirt='2b2b30',jacket='30343c',trim='1f1a17',pants='2b2b30',hat='hood',hatc='30343c',mask='1f1a17',glove='1f1a17',long=True),
 'Camo':     dict(skin=SKIN,shirt='7d8a3c',camo='5d4a2c',pants='6b6f45',hat='bandana',hatc='b8442f',hair='3b2417',glove='2b2b30',cargo='4a4f3a',beard=True,long=True),
 'Cook':     dict(skin=PALE,shirt='e8e2d0',pants='5d4a2c',fem=True,hair='3b2417',hairstyle='bun',skirt='8e3a30',apron='d8c49a',long=True),
}
# every job and casual outfit also has a female version, so names and models always agree
for _j in ('Builder','Gatherer','Farmer','Hunter','Guard','Soldier','Engineer','Medic','Worker','Hoodie','Denim'):
    _p = dict(SURVIVORS[_j],fem=True,beard=False)
    _p['hair'] = {'Gatherer':'3b2417','Hunter':'7a4a22','Guard':'3b2417','Medic':'7a4a22','Denim':'3b2417'}.get(_j,'5a2f18')
    if _j == 'Gatherer': _p.update(shorts=True, plaid=None, shirt='67705f', hatc='b8442f')
    if _j == 'Hunter': _p.update(hat=None, jacket='b8442f', trim='7a1f1a', plaid='2b2b30')
    SURVIVORS[_j+'_F'] = _p

Z = dict(eyes='ffdc3a',wounds=True,zombie=True,claws='3b402f',tufts=True)
ZOMBIES = {
 'Walker':  dict(Z,skin='8fae6a',shirt='67705f',pants='4a4f3a',hair='5b6152'),
 'Runner':  dict(Z,skin='a9c46a',shirt='8e3a30',pants='3c4a63',hair='1f1a17',girth=.86),
 'Heavy':   dict(Z,skin='8fae6a',shirt='d9d0bd',belly='d9d0bd',neck=1.6,pants='4b4d55',bald=True,girth=1.55,bust=False),
 'Armored': dict(Z,skin='6f9150',shirt='4b4d55',pants='2b2b30',vest='2b2b30',pouches='4b4d55',plates='74767d',pads='4b4d55',kneepads='74767d',hat='helmet',hatc='4b4d55',visor=True,girth=1.12,shoes='2b2b30',long=True,glove='2b2b30',wounds=False),
 'Infected':dict(Z,skin='6f9150',shirt='5b6152',pants='2b2b30',spikes='8e3a30',bald=True,girth=1.25,arms=1.3,claws='7a1f1a'),
 'Spitter': dict(Z,skin='6fe03a',shirt='2f7040',pants='4a4f3a',sac='c4f25a',bald=True,girth=.9,eyes='f4c224',claws='c4f25a'),
 # variations from the reference sheet
 'Civilian':dict(Z,skin='9ab57c',shirt='b8b0a4',pants='3c4a63',hair='7a4a22'),
 'Nurse':   dict(Z,skin='a9c46a',shirt='f1eee4',skirt='e8e2d0',pants='f1eee4',shorts=True,fem=True,hat='nurse',hair='b8b0a4',hairstyle='bun',shoes='d9d0bd',cross='d8452f',tufts=False),
 'Police':  dict(Z,skin='8fae6a',shirt='3f6da8',pants='264a78',hat='police',hatc='264a78',pockets='355d91',holster=True,shoes='2b2b30',hair='3b2417'),
 'Hazmat':  dict(Z,skin='8fae6a',shirt='f4c224',pants='f4c224',hat='hazmat',hatc='f4c224',long=True,glove='2b2b30',shoes='2b2b30',belt='2b2b30',claws=None,tufts=False),
 'Cone':    dict(Z,skin='9ab57c',shirt='67705f',pants='4b4d55',hat='cone',hair='5b6152'),
 'Mutant':  dict(Z,skin='7d8a3c',shirt='3b402f',pants='2b2b30',spikes='5d4a2c',bald=True,arms=1.15,claws='c4f25a',sac='6fe03a',eyes='c4f25a',hairstyle='short'),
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
def pose(lean=0, head=0, twist=0, hip=0, hipz=0, la=(0,10), ra=(0,10), ll=(0,0), rl=(0,0), spread=(10,10), dy=0, dz=0,
         hipy=0, turn=0, tilt=0, side=0, inward=(0,0), splay=(0,0)):
    """la/ra = (shoulder pitch, elbow bend); negative pitch swings forward. ll/rl = (hip pitch, knee bend).
    twist turns the chest, hipy the pelvis, turn/tilt the head; side bends the spine sideways;
    inward brings a raised arm across the body; splay opens a leg outwards."""
    P = {n:q() for n,_,_ in BONES}
    P['hips'] = q(('x',hip),('z',hipz),('y',hipy)); P['spine'] = q(('x',lean*.5),('z',side*.5),('y',twist*.45))
    P['chest'] = q(('x',lean*.5),('z',side*.5),('y',twist*.55)); P['head'] = q(('x',head),('z',tilt),('y',turn))
    for s,k,arm,leg,sp,inw,out in (('L',1,la,ll,spread[0],inward[0],splay[0]),('R',-1,ra,rl,spread[1],inward[1],splay[1])):
        P['upperArm_'+s] = q(('z',-k*(90-sp)),('x',arm[0]),('y',-k*inw)); P['lowerArm_'+s] = q(('y',-k*arm[1]))
        P['upperLeg_'+s] = q(('x',leg[0]),('z',k*out-hipz)); P['lowerLeg_'+s] = q(('x',leg[1]))
        P['foot_'+s] = q(('x',-(leg[0]+leg[1]+hip)*.85 if abs(hip) < 30 else 0))
    return np.array([P[n] for n,_,_ in BONES]), np.array([0,dy,dz],float)

S, Cs = lambda t: math.sin(2*math.pi*t), lambda t: math.cos(2*math.pi*t)
def lerp(t, keys):
    """keys = [(time, value)] piecewise linear with easing."""
    for (a,va),(b,vb) in zip(keys,keys[1:]):
        if t <= b:
            u = max(0,(t-a)/(b-a)); u = u*u*(3-2*u); return va+(vb-va)*u
    return keys[-1][1]
def step(t, stride, knee, give):
    """One leg through a stride: it swings through with a high knee, lands nearly straight and gives a little under the weight."""
    return (-stride*S(t) - 4, knee*max(0,Cs(t))**1.4 + give*max(0,Cs(t-.36))**2 + 3)
def gait(t, stride, knee, arm, lean, elbow, hips=6, give=12, **kw):
    """Arms swing against the legs, the pelvis turns with the leading leg and the shoulders turn back against it."""
    a = dict(lean=lean, head=-lean*.35, twist=hips*1.5*S(t), hipy=-hips*S(t), hipz=hips*.45*Cs(t), turn=-hips*.5*S(t),
             la=(arm*S(t)+3, elbow + elbow*.8*max(0,-S(t))), ra=(-arm*S(t)+3, elbow + elbow*.8*max(0,S(t))),
             ll=step(t, stride, knee, give), rl=step((t+.5)%1, stride, knee, give), spread=(9,9))
    a.update(kw); return pose(**a)
def strike(t, keys): return [lerp(t,[(time,v[i]) for time,v in keys]) for i in range(len(keys[0][1]))]

def chop(t):     # both hands: wind up over the right shoulder, swing through low across the body, recover
    a, e, tw, ln, sd, kn = strike(t, [(0,(-40,30,0,10,0,10)), (.44,(-125,72,-48,-6,-8,8)), (.6,(-52,8,30,26,8,26)), (.72,(-48,12,32,27,8,26)), (1,(-40,30,0,10,0,10))])
    return pose(lean=ln, side=sd, twist=tw, hipy=tw*.25, turn=-tw*.6, head=8, la=(a,e+18), ra=(a,e), inward=(34,6), ll=(-18-kn*.3,kn+8), rl=(12,kn*.7+6), splay=(7,7), spread=(6,6))
def mine(t):     # pick overhead and down onto something at knee height
    a, e, ln, kn = strike(t, [(0,(-55,25,30,30)), (.46,(-168,55,-12,8)), (.6,(-34,6,46,44)), (.72,(-32,10,45,42)), (1,(-55,25,30,30))])
    return pose(lean=ln, head=14, la=(a,e), ra=(a,e), inward=(22,16), ll=(-24-kn*.3,kn+10), rl=(8,kn*.6+8), splay=(8,8), spread=(5,5))
def hammer(t):   # crouched at the work, left hand holding the piece, right hand driving nails
    a, e = strike(t, [(0,(-62,50)), (.36,(-96,104)), (.52,(-44,24)), (.64,(-52,36)), (1,(-62,50))])
    return pose(lean=26+3*S(t), head=16, twist=6*S(t), la=(-48,48), ra=(a,e), inward=(20,8), ll=(-52,70), rl=(10,62), splay=(6,6), spread=(8,12))
def hoe(t):      # reach out, bite the soil and drag it back
    a, e, ln = strike(t, [(0,(-46,35,22)), (.3,(-96,30,12)), (.5,(-52,6,40)), (.82,(-16,62,28)), (1,(-46,35,22))])
    return pose(lean=ln, head=14, twist=-12, hipy=-4, turn=10, la=(a-4,e+12), ra=(a,e), inward=(30,4), ll=(-24,24), rl=(14,12), splay=(5,5), spread=(6,6))
def harvest(t):  # squatting, picking with one hand then the other
    return pose(lean=30+5*S(t*2), head=14, twist=10*S(t), turn=8*S(t), la=(-48-30*max(0,S(t)),18+34*max(0,-S(t))), ra=(-48-30*max(0,-S(t)),18+34*max(0,S(t))),
                inward=(12,12), ll=(-92,124), rl=(-34,112), splay=(16,16), spread=(6,6))
def work(t):     # assembling on a bench
    return pose(lean=13+2*S(t), head=18+3*S(t*2), turn=9*S(t), twist=4*S(t), la=(-44+9*S(t*2),58+18*S(t)), ra=(-44-9*S(t*2),58-18*S(t)), inward=(20,20), ll=(-4,6), rl=(4,4), spread=(4,4))
def cook(t):     # one hand on the pot, the other stirring in circles
    return pose(lean=15+2*S(t), head=20, twist=7*S(t), la=(-34,62), ra=(-52+13*S(t),46+20*Cs(t)), inward=(8,14+22*Cs(t)), ll=(-3,5), rl=(3,4), spread=(6,8))
def read(t):     # holding a book, nodding over it, turning a page now and then
    flick = max(0,S(t*1.0-.1))**8
    return pose(lean=6+1.5*S(t), head=22+4*S(t*2), turn=10*S(t), la=(-34,96), ra=(-34-10*flick,96-34*flick), inward=(26,26+18*flick), ll=(0,3), rl=(-3,6), spread=(2,2))
def tend(t):     # down on one knee beside a patient
    return pose(lean=24+3*S(t), head=16, turn=5*S(t), la=(-52+7*S(t),34+10*S(t*2)), ra=(-52-7*S(t),34-10*S(t*2)), inward=(16,16), ll=(-84,92), rl=(10,100), spread=(6,6))
def pump(t):     # hauling a bucket up, hand over hand
    u = lerp(t,[(0,0),(.5,1),(1,0)])
    return pose(lean=30-28*u, head=12, la=(-78+38*u,14+74*u), ra=(-40-38*u,88-74*u), inward=(14,14), ll=(-22+14*u,30-20*u), rl=(10,18-10*u), splay=(8,8), spread=(5,5))
def throw(t):    # swinging a bucket of water at the flames
    a, e, tw, ln = strike(t, [(0,(-30,40,0,14)), (.4,(12,62,-44,18)), (.6,(-104,12,34,8)), (.74,(-96,16,30,10)), (1,(-30,40,0,14))])
    return pose(lean=ln, twist=tw, turn=-tw*.5, la=(a,e+10), ra=(a,e), inward=(24,10), ll=(-30,34), rl=(20,16), splay=(6,6), spread=(8,8))
def fish(t):     # rod held out, with a twitch and a lift now and then
    bite = max(0,S(t))**10
    return pose(lean=6-12*bite, head=12, turn=4*S(t*2), la=(-40-34*bite,56), ra=(-48-42*bite+2*S(t*3),40+20*bite), inward=(24,10), ll=(-12,12), rl=(10,8), splay=(6,6), spread=(4,6))
def talk(t):     # weight on one leg, a hand doing the explaining
    u = max(0,S(t))
    return pose(lean=2+3*S(t*2), head=4*S(t*3), turn=12*S(t), tilt=5*S(t*2), hipz=4, twist=7*S(t), la=(-6,14), ra=(-18-26*u,38+44*u+14*S(t*4)*u),
                inward=(0,10*u), ll=(-7,10), rl=(2,2), spread=(12,12+14*u))
def stand(t):    # breathing, shifting weight from foot to foot, looking about
    w = S(t)
    return pose(lean=1.2*S(t*3), head=1.5*S(t*3+.2), turn=lerp(t,[(0,0),(.12,0),(.2,28),(.34,28),(.46,0),(.62,0),(.7,-26),(.82,-26),(.92,0),(1,0)]),
                hipz=3.5*w, side=-2.2*w, hipy=3*w, la=(2*S(t*3),13+3*S(t*3)), ra=(-2*S(t*3),13-3*S(t*3)), ll=(-2,3+7*max(0,w)), rl=(2,3+7*max(0,-w)), splay=(4,4), spread=(11,11))
def swipe(t):    # short, hard blows from alternating sides
    a, e, tw, ln = strike(t, [(0,(-70,60,0,8)), (.3,(-128,74,-40,-6)), (.5,(-70,12,38,22)), (.66,(-64,20,34,20)), (1,(-70,60,0,8))])
    return pose(lean=ln, twist=tw, hipy=tw*.3, turn=-tw*.7, head=4, la=(-52,92), ra=(a,e), inward=(16,8), ll=(-26,28), rl=(20,20), splay=(8,8), spread=(8,14))
def aim(t):
    kick = max(0,S(t*2))**14
    return pose(lean=7-7*kick, twist=-24, turn=20, head=9, tilt=-5, la=(-80+S(t),34), ra=(-84+S(t)-7*kick,8+10*kick), inward=(30,0), hipy=-10, ll=(-24,22), rl=(18,10), splay=(7,7), spread=(-6,8))
def die(t, back=True):
    k = 1 if not back else -1
    f = lerp(t,[(0,0),(.3,.12),(.85,1),(1,1)])
    return pose(hip=k*90*f, lean=-k*10*f, head=-k*20*f, turn=25*f, la=(-40*f,20), ra=(-70*f,30), ll=(-20*f*(1-f)*4,60*f*(1-f)*4), rl=(8*f,4), spread=(10+45*f,10+55*f))
def hit(t):
    f = lerp(t,[(0,0),(.25,1),(1,0)])
    return pose(lean=-22*f, head=-18*f, twist=16*f, side=8*f, la=(20*f,30*f+10), ra=(35*f,40*f+10), ll=(12*f,10*f+3), rl=(-8*f,14*f+3), spread=(10+20*f,10+25*f))
def carry(t):    # a load held out in front, short heavy steps
    return gait(t, 25, 40, 0, -5, 0, hips=4, give=18, head=6, la=(-38,78), ra=(-38,78), inward=(14,14), spread=(7,7))

# name: (seconds, frames, loop, fn)
SURVIVOR_CLIPS = {
 'Idle':   (7.0,56,True, stand),
 'Walk':   (1.0,24,True, lambda t: gait(t,29,52,26,5,15)),
 'Run':    (0.64,20,True,lambda t: gait(t,46,104,48,18,72,hips=9,give=26)),
 'Carry':  (1.1,22,True, carry),
 'Gather': (1.3,26,True, chop),
 'Mine':   (1.4,26,True, mine),
 'Build':  (0.9,20,True, hammer),
 'Farm':   (1.6,26,True, hoe),
 'Harvest':(2.0,26,True, harvest),
 'Work':   (1.6,24,True, work),
 'Cook':   (1.8,24,True, cook),
 'Read':   (4.0,32,True, read),
 'Tend':   (1.8,22,True, tend),
 'Draw':   (1.5,22,True, pump),
 'Douse':  (1.2,20,True, throw),
 'Fish':   (5.0,36,True, fish),
 'Talk':   (4.0,40,True, talk),
 'Eat':    (1.6,20,True, lambda t: pose(head=8-8*max(0,S(t)), tilt=3*S(t*2), la=(-26,74), inward=(16,lerp(t,[(0,8),(.45,30),(.6,30),(1,8)])), ra=(lerp(t,[(0,-24),(.45,-56),(.6,-56),(1,-24)]), lerp(t,[(0,64),(.45,136),(.6,136),(1,64)])), ll=(0,2), rl=(-3,6), spread=(6,0))),
 'Rest':   (3.6,14,True, lambda t: pose(hip=-90, lean=2*S(t), turn=14, la=(0,8+4*S(t)), ra=(-14,48), inward=(0,24), spread=(20,12), ll=(0,3), rl=(-24,44))),
 'Aim':    (2.0,24,True, aim),
 'Fight':  (0.75,18,True, swipe),
 'Hit':    (0.45,10,False, hit),
 'Die':    (1.2,16,False, die),
}
def zarms(t, lean, sway, elbow=18): return dict(lean=lean, head=-lean*.5, la=(-72+sway*S(t),elbow), ra=(-60-sway*S(t),elbow+12), spread=(2,6))
ZOMBIE_CLIPS = {
 'Idle':   (4.0,32,True, lambda t: pose(lean=15+4*S(t), head=12*S(t), tilt=18*S(t)+10*max(0,S(t*3))**6, turn=22*S(t*2)*max(0,S(t)), twist=7*S(t), hipz=4*S(t), la=(-6,14+6*S(t*2)), ra=(-16,26), ll=(-6,10), rl=(5,8), spread=(12,8))),
 'Wander': (2.2,30,True, lambda t: pose(lean=17+3*S(t*2), head=10*S(t), tilt=14*S(t), twist=9*S(t), hipz=6*S(t), side=4*S(t), la=(-10+10*S(t),18), ra=(-4-10*S(t),9), ll=step(t,16,26,8), rl=step((t+.5)%1,13,14,14))),
 'Walk':   (1.4,28,True, lambda t: pose(hipz=6*S(t), twist=10*S(t), hipy=-6*S(t), side=5*S(t), tilt=12*S(t+.2), **zarms(t,18,8), ll=step(t,25,40,14), rl=step((t+.5)%1,19,20,18))),
 'Limp':   (1.6,28,True, lambda t: pose(lean=20+7*max(0,S(t)), head=-12, tilt=-16+6*S(t), side=-9-7*S(t), hipz=-4-6*S(t), twist=8*S(t), la=(-70+10*S(t),22), ra=(6-8*S(t),12), ll=step(t,26,46,10), rl=(5+11*S(t),5+4*max(0,Cs(t))), spread=(4,12), splay=(2,8))),
 'Lurch':  (1.5,30,True, lambda t: pose(lean=30+10*S(t*2), head=-24-8*S(t*2), tilt=8*S(t), side=10*S(t), hipz=8*S(t), twist=14*S(t), la=(-20+34*S(t),10), ra=(-20-34*S(t),10), ll=step(t,27,36,22), rl=step((t+.5)%1,27,36,22), splay=(7,7), spread=(20,20))),
 'Stomp':  (1.8,30,True, lambda t: pose(lean=9+3*S(t*2), head=8, hipz=9*S(t), side=-7*S(t), twist=11*S(t), la=(16*S(t)-6,26), ra=(-16*S(t)-6,26), ll=step(t,24,52,24), rl=step((t+.5)%1,24,52,24), splay=(11,11), spread=(34,34))),
 'Prowl':  (1.2,26,True, lambda t: gait(t,34,58,14,38,44,hips=11,give=22,head=-34,la=(-30+24*S(t),46), ra=(-30-24*S(t),46), tilt=8*S(t), spread=(20,20), splay=(8,8))),
 'Run':    (0.7,20,True, lambda t: gait(t,46,96,58,28,46,hips=11,give=26,head=-18, side=6*S(t))),
 'Chase':  (0.8,22,True, lambda t: pose(hipz=6*S(t), twist=12*S(t), tilt=10*S(t*2), **zarms(t,32,20,26), ll=step(t,42,88,24), rl=step((t+.5)%1,42,88,24))),
 'Attack': (0.95,22,True, lambda t: pose(lean=lerp(t,[(0,10),(.42,-10),(.62,40),(1,10)]), head=lerp(t,[(0,0),(.42,-22),(.62,16),(1,0)]), tilt=10*S(t), twist=lerp(t,[(0,0),(.42,-14),(.62,16),(1,0)]),
                  la=(lerp(t,[(0,-70),(.42,-140),(.62,-38),(1,-70)]),lerp(t,[(0,30),(.42,56),(.62,12),(1,30)])), ra=(lerp(t,[(0,-66),(.48,-146),(.68,-36),(1,-66)]),lerp(t,[(0,34),(.48,58),(.68,10),(1,34)])),
                  ll=(-24,26), rl=(20,14), splay=(8,8), spread=(16,16), inward=(10,10))),
 'Scream': (2.4,30,True, lambda t: pose(lean=lerp(t,[(0,18),(.3,-20),(.75,-18),(1,18)]), head=lerp(t,[(0,0),(.3,-36),(.75,-34),(1,0)])+5*S(t*11)*(.25<t<.8), tilt=4*S(t*7), la=(lerp(t,[(0,-10),(.3,28),(.75,28),(1,-10)]),14), ra=(lerp(t,[(0,-10),(.3,28),(.75,28),(1,-10)]),14), spread=(40,40), ll=(-14,18), rl=(12,10), splay=(10,10))),
 'Hit':    (0.45,10,False, hit),
 'Fall':   (1.0,14,False, lambda t: die(t,False)),
 'Crawl':  (1.8,28,True, lambda t: pose(hip=82, lean=-8+4*S(t*2), head=-55, twist=12*S(t), side=8*S(t), la=(-150+30*S(t),20+46*max(0,Cs(t))), ra=(-150-30*S(t),20+46*max(0,-Cs(t))), ll=(6*S(t),14), rl=(-6*S(t),26), spread=(22,22))),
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
    uvs = np.repeat(np.array([((i%16+.5)/16,(i//16+.5)/16) for i in col]),3,0)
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
    colors = ((uvs[::3,1]*16).astype(int)*16+(uvs[::3,0]*16).astype(int))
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
 'Rifle':  [('wood_d',.075,-.012,0,.16,.085,.05),('wood',.005,.0,0,.08,.06,.045),('black',-.14,.028,0,.24,.085,.06),('wood',-.34,.022,0,.17,.055,.055),
            ('black',-.53,.038,0,.24,.028,.028),('metal_d',-.65,.062,0,.02,.04,.012),('metal_d',-.13,.085,0,.12,.022,.02),('metal_d',-.175,-.065,0,.055,.12,.038),('black',-.06,-.045,0,.04,.075,.035)],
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
