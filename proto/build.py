"""Packs the models the game uses and inlines everything into one page: holdout.html"""
import base64, json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'source'))
from lowpoly import *
from environment import A
from basebuilding import B
from survival import S
from extras import X
from realism import R
from camplife import L
import animals

COLORS, MODELS = [list(rgb(i)) for i in range(len(NAMES))], {}
def color(hexa):
    c = [int(hexa[i:i+2],16) for i in (0,2,4)]
    if c not in COLORS: COLORS.append(c)
    return COLORS.index(c)
def occlusion(v, strength=.62, floor=.5, reach=1.1):
    """Baked ambient occlusion per triangle corner: how much nearby faces and the ground shut out the sky.
    v is (tris,3,3); returns (tris,3) brightness in floor..1."""
    a = np.cross(v[:,1]-v[:,0], v[:,2]-v[:,0]); twice = np.linalg.norm(a, axis=1)
    n = a/np.maximum(twice,1e-9)[:,None]; area = twice/2; centre = v.mean(1)
    p = (v*.82 + centre[:,None,:]*.18 + n[:,None,:]*.012).reshape(-1,3); pn = np.repeat(n,3,0)
    occ = np.zeros(len(p))
    for s in range(0, len(p), 1500):
        d = centre[None,:,:]-p[s:s+1500,None,:]; r2 = (d*d).sum(-1); u = d/np.sqrt(r2+1e-9)[...,None]
        facing = np.clip((u*pn[s:s+1500,None,:]).sum(-1), 0, 1); back = np.abs((u*n[None,:,:]).sum(-1))
        w = area[None,:]*facing*back/(np.pi*r2+area[None,:]) * np.clip(1-r2/(reach*reach), 0, 1)
        occ[s:s+1500] = w.sum(1)
    ground = np.clip(1-pn[:,1], 0, 1.5)*.5*np.exp(-np.maximum(p[:,1],0)/.28)
    return np.clip(1 - strength*occ - .34*ground, floor, 1).reshape(-1,3)

def pack(name, mesh, joints=None, ao=True):
    q = np.round(mesh.v*500); assert np.abs(q).max() < 32767, name
    rec = np.zeros(mesh.tris, dtype=[('v','<i2',9),('c','u1'),('j','u1'),('a','u1',3)])
    rec['v'] = q.reshape(-1,9); rec['c'] = mesh.c
    rec['a'] = np.round(occlusion(mesh.v)*255) if ao else 255
    if joints is not None: rec['j'] = joints
    MODELS[name] = base64.b64encode(rec.tobytes()).decode()

assets = {}
for f in A+B+S+X+R+L:
    a = f(1 if f(0).name.startswith(('SM_Bush','SM_Fern')) else 0); a.ground(); assets[a.name] = a
src = open(os.path.join(HERE,'app.js')).read() + open(os.path.join(HERE,'forest.js')).read()
wanted = {n for n in assets if n in src} | {n for n in assets if n.startswith('SM_FarmPlot')}
BEASTS = {}
for n in sorted(wanted):
    if n in animals.ANIMALS:
        m, joints, rig = animals.build(n); pack(n, m, joints); BEASTS[n] = rig
    else: pack(n, assets[n].total())

for n in sorted(wanted):   # lighter trees for the depth of the forest
    if n.startswith('SM_Tree_') and 'Sapling' not in n:
        f = next(f for f in A if f(0).name == n); a = f(1); a.ground(); pack('far_'+n, a.total())

def tiny(name, full):
    """A tree in a few dozen triangles, for the far view and for casting shadows."""
    v = full.v.reshape(-1,3); H = v[:,1].max(); R = (v[:,0].max()-v[:,0].min())/2
    wood = {IDX[n] for n in ('bark','bark_d','bark_l','white','black','wood','cut')}
    green = [c for c in full.c if c not in wood]
    m = beam([0,0,0],[0,H*.5,0],R*.14,'bark',R*.07,3)
    if 'Dead' in name: return m + beam([0,H*.5,0],[0,H,0],R*.08,'bark',0,3)
    leaf = NAMES[max(set(green), key=green.count)]
    if 'Pine' in name or 'Spruce' in name:
        return m + cyl(R*.95,H*.5,leaf,R*.2,n=6,y=H*.2) + cyl(R*.7,H*.45,leaf,0,n=6,y=H*.55)
    y, rr, sq = (.8, R*.85, .55) if 'Scots' in name else (.62, R*.9, min(2.2, H*.36/(R*.9)))
    return m + blob(rr,leaf,rng(name),0,H*y,0,sub=0,jit=.12,sq=sq)
for n in sorted(wanted):
    if n.startswith('SM_Tree_') and 'Sapling' not in n: pack('tiny_'+n, tiny(n, assets[n].total()))

blades = next(a for a in (f(0) for f in R) if a.name == 'SM_WindmillBlades_A')
pack('SM_WindmillBlades_A', blades.total())   # not grounded: it turns about its hub
gate = assets['SM_Gate_Wood_Double_A']
pack('gate_frame', gate.mesh)
for (pn, m, p, _), key in zip(gate.parts, ('gate_L','gate_R')): pack(key, m)

def part(boxes):
    m = Mesh()
    for w,h,d,x,y,z,c in boxes:
        b = box(w,h,d,'stone',x,y,z); m += Mesh(b.v, np.full(b.tris, color(c)))
    return m
pack('load_wood', part([(.6,.14,.14,0,1.12,.34,'a5652f'),(.6,.14,.14,0,1.27,.34,'7d4a24')]))
pack('load_stone', part([(.34,.28,.26,0,1.1,.34,'8f8a87')]))
pack('load_food', part([(.32,.26,.24,0,1.1,.34,'c9a063'),(.2,.08,.18,0,1.36,.34,'d8452f')]))
pack('post', part([(.18,1.5,.18,0,0,0,'a5652f'),(.24,.08,.24,0,1.5,0,'eeb018')]))
pack('flame', part([(.42,.3,.42,0,0,0,'e8531f'),(.28,.34,.28,0,.28,0,'f08418'),(.14,.3,.14,0,.6,0,'ffd23a')]))
pack('smoke', part([(.34,.3,.34,0,0,0,'6b6b6b')]))
for name, hexa in (('deb_wood','a5652f'),('deb_stone','9a9794'),('deb_metal','8c96a0'),('deb_cloth','76804a'),('deb_leaf','4f9e2c'),('deb_rag','4a4f3d')):
    pack(name, part([(1,1,1,0,-.5,0,hexa)]))   # unit cubes about their centre: the physics sizes them
pack('deb_log', part([(1,1,.6,0,-.5,0,'7a4a27'),(.6,1,1,0,-.5,0,'8a5630')]))
pack('grave', part([(.6,.12,1.1,0,0,.35,'6e5134'),(.5,.62,.14,0,0,-.3,'9a9794'),(.3,.12,.14,0,.62,-.3,'9a9794')]))
pack('bolt', part([(.16,.16,.16,0,-.08,0,'f4c224')]))
pack('spit', part([(.2,.2,.2,0,-.1,0,'6fe03a')]))

# characters: bind-pose meshes + shared clips + per-character hip height (keeps feet on the ground)
import characters as ch
def b64(a): return base64.b64encode(a.tobytes()).decode()
CHARS = {'clips':{}, 'bones':[[p, *map(float,ch.BIND[i])] for i,p in enumerate(ch.PARENT)], 'hips':{}}
for group,table,clips in (('S',ch.SURVIVORS,ch.SURVIVOR_CLIPS),('Z',ch.ZOMBIES,ch.ZOMBIE_CLIPS)):
    for key,params in table.items():
        V,col,J = ch.humanoid(params,0); baked = ch.bake(V,J,clips); name = group+'_'+key
        pack(name, Mesh(V, np.array([color(ch.C[i]) for i in col])), J)
        CHARS['hips'][name] = {c:[round(float(fr[2][1]),3) for fr in frames] for c,frames in baked.items()}
        CHARS['clips'].setdefault(group, {c:{'dur':clips[c][0],'loop':clips[c][2],
            'q':b64(np.round(np.array([fr[1] for fr in frames])*32767).astype('<i2'))} for c,frames in baked.items()})
hand = ch.BI['hand_R']
for tn,parts in ch.TOOLS.items():
    m = ch.tool(parts)
    pack('tool_'+tn, Mesh(m.v+ch.BIND[hand], np.array([color('%02x%02x%02x' % rgb(i)) for i in m.c])), np.full(m.tris,hand))

missing = [n for n in ['SM_Cabin_L1','SM_Stump_A','SM_Corner_Wood_Palisade_A','SM_Wall_Concrete_A','SM_Well_A','SM_Ruin_Bunker_A','SM_ZombieNest_A','SM_Deer_A','SM_Tyre_A'] if n not in MODELS]
assert not missing, missing
page = open(os.path.join(HERE,'page.html')).read()
js = 'window.MODELS=' + json.dumps({'colors':COLORS,'models':MODELS}, separators=(',',':')) + ';\n'
js += 'window.CHARS=' + json.dumps(CHARS, separators=(',',':')) + ';\n'
js += 'window.BEASTS=' + json.dumps(BEASTS, separators=(',',':')) + ';\n'
for f in ('sim.js','life.js','camp.js','mapgen.js','flock.js','extra.js','physics.js','motion.js','view.js','fx.js','gfx.js','anim.js','forest.js','app.js'):
    js_part = open(os.path.join(HERE,f)).read(); assert '</script' not in js_part
    js += js_part + '\n'
open(os.path.join(HERE,'holdout.html'),'w').write(page + '<script>\n' + js + '</script>\n')
print(len(MODELS),'models', os.path.getsize(os.path.join(HERE,'holdout.html'))//1024,'KB')
