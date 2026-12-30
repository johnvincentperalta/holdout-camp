"""Tiny low-poly mesh kit + GLB writer. Units: metres. Y is up. Needs numpy, scipy, Pillow."""
import io, json, math, struct, zlib
import numpy as np
from PIL import Image
from scipy.spatial import ConvexHull

# ---------- shared palette atlas (one texture for every asset) ----------
PALETTE = {
 'leaf':'5fae2b','leaf_l':'7cc536','leaf_d':'468a24','pine':'4f9e2c','pine_d':'3b7f27','spruce':'2f7040','spruce_d':'255a36',
 'bark':'7a4a27','bark_d':'5d371d','bark_l':'c79a68','wood':'a5652f','wood_l':'bd7d3f','wood_d':'7d4a24','cut':'dcae6e',
 'stone':'8f8a87','stone_l':'a8a29c','stone_d':'716d6e','grass':'75bb2e','grass_l':'90cf3a','moss':'6f9425',
 'dirt':'a5743f','dirt_d':'7c5330','mud':'6b4a2a','mud_l':'83603a','sand':'cfa35f',
 'water':'2f86c9','water_l':'7cc4ee','white':'f1eee4','yellow':'f4c224','red':'d8452f','orange':'f08427','blue':'3564b8',
 'cream':'e9d7b6','brown_cap':'b0763f','cattail':'6e3f22','metal':'74767d','metal_l':'9a9ca3','metal_d':'4b4d55',
 'concrete':'b4b0aa','concrete_d':'918e8a','black':'2b2b30','hazard':'eeb018','canvas':'76803f','canvas_d':'59622f',
 'sandbag':'c9a063','sandbag_d':'ab844d','roof':'9a5c2e','roof_d':'7a4622','glass':'a9d8ea','flame':'ffb224','flame_c':'ffe36a','rust':'9c5530'}
NAMES = list(PALETTE)
IDX = {n:i for i,n in enumerate(NAMES)}
CELL, COLS = 16, 8
WATER = {IDX['water'], IDX['water_l'], IDX['glass']}
GLOW = {IDX['flame'], IDX['flame_c']}

def rgb(i): h = PALETTE[NAMES[i]]; return tuple(int(h[k:k+2],16) for k in (0,2,4))
def atlas():
    im = Image.new('RGB',(CELL*COLS,CELL*COLS),(255,0,255))
    for i in range(len(NAMES)):
        x,y = i%COLS*CELL, i//COLS*CELL
        im.paste(rgb(i),(x,y,x+CELL,y+CELL))
    return im
def atlas_png():
    b = io.BytesIO(); atlas().save(b,'PNG'); return b.getvalue()
def uv(i): return ((i%COLS+.5)/COLS, (i//COLS+.5)/COLS)

def rng(name): return np.random.default_rng(zlib.crc32(name.encode()))

# ---------- mesh ----------
class Mesh:
    def __init__(s, v=None, c=None):
        s.v = np.zeros((0,3,3)) if v is None else np.asarray(v,float).reshape(-1,3,3)
        s.c = np.zeros(0,int) if c is None else np.asarray(c,int)
    def __add__(s,o): return Mesh(np.concatenate([s.v,o.v]), np.concatenate([s.c,o.c]))
    def __radd__(s,o): return s if o == 0 else s + o
    def move(s,x=0,y=0,z=0): return Mesh(s.v+np.array([x,y,z]), s.c)
    def scale(s,x,y=None,z=None):
        y = x if y is None else y; z = x if z is None else z
        return Mesh(s.v*np.array([x,y,z]), s.c)
    def rot(s,x=0,y=0,z=0):
        M = np.eye(3)
        for ax,a in ((0,x),(2,z),(1,y)):
            a = math.radians(a); ca,sa = math.cos(a),math.sin(a)
            i,j = [(1,2),(2,0),(0,1)][ax]
            R = np.eye(3); R[i,i]=R[j,j]=ca; R[i,j]=-sa; R[j,i]=sa
            M = R@M
        return Mesh(s.v@M.T, s.c)
    @property
    def tris(s): return len(s.v)
    def bounds(s):
        p = s.v.reshape(-1,3); return p.min(0), p.max(0)
    def normals(s):
        n = np.cross(s.v[:,1]-s.v[:,0], s.v[:,2]-s.v[:,0])
        l = np.linalg.norm(n,axis=1,keepdims=True)
        return n/np.where(l<1e-12,1,l)

def col(c): return IDX[c]

def hull(pts, color, top=None):
    """Convex solid with outward faces. top = colour for up-facing faces."""
    pts = np.asarray(pts,float)
    h = ConvexHull(pts); ctr = pts[h.vertices].mean(0)
    V,C = [],[]
    for s in h.simplices:
        a,b,c = pts[s]
        n = np.cross(b-a,c-a)
        if np.linalg.norm(n) < 1e-12: continue
        if np.dot(n,a-ctr) < 0: b,c = c,b; n = -n
        V.append([a,b,c])
        C.append(col(top) if top and n[1]/np.linalg.norm(n) > .85 else col(color))
    return Mesh(V,C)

BEVEL = 0.0     # chamfer width for box(); hard() switches it on while a structure is built

def box(w,h,d,color,x=0,y=0,z=0,top=None):
    """x,z = centre; y = bottom. Thick enough boxes get chamfered edges while BEVEL is set."""
    if BEVEL and min(w,h,d) >= .09:
        b = min(BEVEL, min(w,h,d)*.22); pts = []
        for sx in (-1,1):
            for sy in (-1,1):
                for sz in (-1,1):
                    c = [x+sx*w/2, y+h/2+sy*h/2, z+sz*d/2]
                    for keep in range(3):   # each corner becomes three points, one on each face that met there
                        pts.append([v if k == keep else v-(sx,sy,sz)[k]*b for k,v in enumerate(c)])
        return hull(pts, color, top)
    return hull([[x+sx*w/2, y+sy*h, z+sz*d/2] for sx in (-1,1) for sy in (0,1) for sz in (-1,1)], color, top)

SOFT = {'Animals','Scenery','Wildlife'}     # asset folders that keep plain edges
def hard(folder, lod, fn, width=.028):
    """Build a structure with hard-surface edges (full detail model only; collision stays simple)."""
    global BEVEL
    BEVEL = 0.0 if lod or folder.split('/')[0] in SOFT else width
    try: return fn()
    finally: BEVEL = 0.0

def bolt(x,y,z,r=.035,color='metal_l',axis=2,d=.03):
    """A six-sided rivet head standing proud of a face."""
    p = [x,y,z]; q = list(p); q[axis] += d
    return beam(p,q,r,color,r*.8,n=6)

def ring(c, axis, r, n, phase=0):
    axis = np.asarray(axis,float); axis /= np.linalg.norm(axis)
    a = np.cross(axis, [0,0,1] if abs(axis[2])<.9 else [1,0,0]); a /= np.linalg.norm(a)
    b = np.cross(axis,a)
    return [np.asarray(c,float)+r*(math.cos(t)*a+math.sin(t)*b) for t in (phase+2*math.pi*i/n for i in range(n))]

def beam(p0,p1,r0,color,r1=None,n=4,cap=None):
    p0,p1 = np.asarray(p0,float), np.asarray(p1,float)
    r1 = r0 if r1 is None else r1
    ax = p1-p0
    end = ring(p1,ax,r1,n,math.pi/n) if r1 > 0 else [p1]
    m = hull(ring(p0,ax,r0,n,math.pi/n)+end, color)
    if cap:
        u = ax/np.linalg.norm(ax)
        d = m.normals()@u
        m.c[np.abs(d)>.95] = col(cap)
    return m

def cyl(r0,h,color,r1=None,n=8,x=0,y=0,z=0,cap=None):
    return beam([x,y,z],[x,y+h,z],r0,color,r1,n,cap)

_t = (1+5**.5)/2
ICO = np.array([[-1,_t,0],[1,_t,0],[-1,-_t,0],[1,-_t,0],[0,-1,_t],[0,1,_t],[0,-1,-_t],[0,1,-_t],[_t,0,-1],[_t,0,1],[-_t,0,-1],[-_t,0,1]],float)
ICO /= np.linalg.norm(ICO[0])

def blob(r, color, seed, x=0,y=0,z=0, sub=1, jit=.12, sq=1.0):
    pts = list(ICO)
    if sub:
        for i in range(12):
            for j in range(i+1,12):
                if np.linalg.norm(ICO[i]-ICO[j]) < 1.1:
                    m = ICO[i]+ICO[j]; pts.append(m/np.linalg.norm(m))
    pts = np.array(pts)*(1+seed.uniform(-jit,jit,(len(pts),1)))
    return hull(pts*[r,r*sq,r]+[x,y,z], color)

def quad2(a,b,c,d,color):
    """Double-sided quad / triangle (d may be None)."""
    V = [[a,b,c],[a,c,b]] + ([] if d is None else [[a,c,d],[a,d,c]])
    return Mesh(V,[col(color)]*len(V))

def leaf(base, yaw, length, width, color, lift=35, droop=0):
    ya = math.radians(yaw); f = np.array([math.cos(ya),0,math.sin(ya)]); side = np.array([-f[2],0,f[0]])
    b = np.asarray(base,float); la = math.radians(lift)
    mid = b + length*.55*(f*math.cos(la)+np.array([0,math.sin(la),0]))
    tip = mid + length*.45*(f*math.cos(la-math.radians(droop))+np.array([0,math.sin(la-math.radians(droop)),0]))
    l, r = mid+side*width/2, mid-side*width/2
    return quad2(b,l,tip,None,color) + quad2(b,tip,r,None,color)

def fan(pts, color, y=0.0):
    """Flat up-facing polygon, star-shaped about its mean. pts = [(x,z),...] counter-clockwise in angle."""
    P = [np.array([x,y,z]) for x,z in pts]; c = sum(P)/len(P)
    V = []
    for i in range(len(P)):
        a,b = P[i], P[(i+1)%len(P)]
        V.append([c,b,a] if np.cross(b-c,a-c)[1] > 0 else [c,a,b])
    return Mesh(V,[col(color)]*len(V))

# ---------- asset ----------
class Asset:
    def __init__(s, name, folder, mesh, col_shapes='box', parts=None, snap=False, note=''):
        s.name, s.folder, s.mesh, s.col_shapes = name, folder, mesh, col_shapes
        s.parts = parts or []        # [(node_name, mesh_in_local_space, pivot_xyz, collision_list)]
        s.snap, s.note = snap, note  # snap=True keeps authored origin (modular pieces)
    def total(s):
        m = s.mesh
        for _,pm,p,_ in s.parts: m = m + pm.move(*p)
        return m
    def ground(s):
        lo,hi = s.total().bounds()
        off = np.array([0 if s.snap else -(lo[0]+hi[0])/2, -lo[1], 0 if s.snap else -(lo[2]+hi[2])/2])
        s.mesh = s.mesh.move(*off)
        s.parts = [(n,m,np.asarray(p,float)+off,c) for n,m,p,c in s.parts]
        if isinstance(s.col_shapes,list): s.col_shapes = [c.move(*off) for c in s.col_shapes]

# ---------- GLB ----------
MATERIALS = {
 'M_Palette':{'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':.9}},
 'M_Water':{'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'baseColorFactor':[1,1,1,.82],'metallicFactor':0,'roughnessFactor':.15},'alphaMode':'BLEND'},
 'M_Glow':{'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1},'emissiveTexture':{'index':0},'emissiveFactor':[1,1,1]}}

def write_glb(path, nodes, png, textured=True):
    """nodes = [(name, Mesh, translation)] ; first node is root, others its children."""
    blob_, views, accs, meshes, mats, matnames, gnodes = bytearray(), [], [], [], [], [], []
    def view(data, target=None):
        while len(blob_)%4: blob_.append(0)
        v = {'buffer':0,'byteOffset':len(blob_),'byteLength':len(data)}
        if target: v['target'] = target
        blob_.extend(data); views.append(v); return len(views)-1
    def acc(a, typ, minmax=False):
        d = {'bufferView':view(a.astype('<f4').tobytes(),34962),'componentType':5126,'count':len(a),'type':typ}
        if minmax: d['min'] = a.astype('f4').min(0).tolist(); d['max'] = a.astype('f4').max(0).tolist()
        accs.append(d); return len(accs)-1
    def mat(n):
        if n not in matnames: matnames.append(n); mats.append(dict(MATERIALS[n], name=n))
        return matnames.index(n)
    for name, m, t in nodes:
        prims = []
        nrm = m.normals()
        water, glow = np.isin(m.c,list(WATER)), np.isin(m.c,list(GLOW))
        groups = [('M_Palette',~(water|glow)),('M_Water',water),('M_Glow',glow)] if textured else [(None,np.ones(m.tris,bool))]
        for mn, sel in groups:
            if not sel.any(): continue
            pos = m.v[sel].reshape(-1,3)
            attr = {'POSITION':acc(pos,'VEC3',True),'NORMAL':acc(np.repeat(nrm[sel],3,0),'VEC3')}
            p = {'attributes':attr}
            if textured:
                attr['TEXCOORD_0'] = acc(np.repeat(np.array([uv(i) for i in m.c[sel]]),3,0),'VEC2')
                p['material'] = mat(mn)
            prims.append(p)
        node = {'name':name}
        if prims: meshes.append({'name':name,'primitives':prims}); node['mesh'] = len(meshes)-1
        if np.any(np.abs(t) > 1e-9): node['translation'] = [float(round(x,5)) for x in t]
        gnodes.append(node)
    if len(gnodes) > 1: gnodes[0]['children'] = list(range(1,len(gnodes)))
    g = {'asset':{'version':'2.0','generator':'lowpoly.py'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':gnodes,'meshes':meshes}
    if textured:
        g.update(materials=mats, textures=[{'source':0,'sampler':0}], samplers=[{'magFilter':9728,'minFilter':9728,'wrapS':33071,'wrapT':33071}],
                 images=[{'bufferView':view(png),'mimeType':'image/png','name':'T_Palette'}])
    while len(blob_)%4: blob_.append(0)
    g.update(accessors=accs, bufferViews=views, buffers=[{'byteLength':len(blob_)}])
    js = json.dumps(g,separators=(',',':')).encode(); js += b' '*(-len(js)%4)
    with open(path,'wb') as f:
        f.write(struct.pack('<III',0x46546C67,2,28+len(js)+len(blob_)))
        f.write(struct.pack('<II',len(js),0x4E4F534A)+js)
        f.write(struct.pack('<II',len(blob_),0x004E4942)+bytes(blob_))

def read_glb(path):
    """Read back one of our GLBs -> (Mesh in asset space, gltf json). Raises on structural errors."""
    b = open(path,'rb').read()
    magic,ver,total = struct.unpack_from('<III',b,0)
    assert magic == 0x46546C67 and ver == 2 and total == len(b)
    jl = struct.unpack_from('<I',b,12)[0]; g = json.loads(b[20:20+jl]); data = b[28+jl:]
    assert g['buffers'][0]['byteLength'] == len(data)
    def arr(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'VEC2':2,'VEC3':3}[a['type']]
        assert v['byteOffset']%4 == 0 and v['byteLength'] == a['count']*n*4
        return np.frombuffer(data,'<f4',a['count']*n,v['byteOffset']).reshape(-1,n)
    out = Mesh()
    for node in g['nodes']:
        if 'mesh' not in node: continue
        t = np.array(node.get('translation',[0,0,0]))
        for p in g['meshes'][node['mesh']]['primitives']:
            pos = arr(p['attributes']['POSITION']); a = g['accessors'][p['attributes']['POSITION']]
            assert np.isfinite(pos).all() and np.allclose(a['min'],pos.min(0)) and np.allclose(a['max'],pos.max(0))
            assert np.allclose(np.linalg.norm(arr(p['attributes']['NORMAL']),axis=1),1,atol=1e-3)
            u = arr(p['attributes']['TEXCOORD_0'])[::3] if 'TEXCOORD_0' in p['attributes'] else np.full((len(pos)//3,2),.01)
            ci = (u[:,1]*COLS).astype(int)*COLS + (u[:,0]*COLS).astype(int)
            out = out + Mesh(pos+t, ci)
    return out, g
