"""python3 build.py [outdir]  -> exports every asset (LOD0, LOD1, collision), checks them, renders preview sheets."""
import csv, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from lowpoly import *
from environment import A
from basebuilding import B
from survival import S
from extras import X
from realism import R
from camplife import L

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','out')

def col_meshes(a):
    """-> [(node, mesh, translation)] convex collision pieces, or []."""
    if a.col_shapes == 'none': return []
    if a.col_shapes == 'box':
        lo,hi = a.mesh.bounds(); c = (lo+hi)/2; s = np.maximum(hi-lo,.02)
        shapes = [box(s[0],s[1],s[2],'stone',c[0],lo[1],c[2])]
    elif a.col_shapes == 'hull':
        p = a.mesh.v.reshape(-1,3); shapes = [hull(p[ConvexHull(p).vertices],'stone')]
    else: shapes = a.col_shapes
    out = [(f'COL_{a.name}_{i:02d}',m,(0,0,0)) for i,m in enumerate(shapes)]
    for pn,_,pivot,cl in a.parts:
        out += [(f'COL_{a.name}_{pn}_{i:02d}',m,pivot) for i,m in enumerate(cl)]
    return out

def render(mesh, size=300, ss=2):
    """Orthographic 3/4 view software rasteriser."""
    S = size*ss; yaw, pitch = math.radians(-35), math.radians(32)
    Ry = np.array([[math.cos(yaw),0,math.sin(yaw)],[0,1,0],[-math.sin(yaw),0,math.cos(yaw)]])
    Rx = np.array([[1,0,0],[0,math.cos(pitch),-math.sin(pitch)],[0,math.sin(pitch),math.cos(pitch)]])
    M = Rx@Ry
    V = mesh.v@M.T
    p = V.reshape(-1,3); lo,hi = p.min(0),p.max(0); k = S*.88/max(hi[0]-lo[0],hi[1]-lo[1])
    X = (V[...,0]-(lo[0]+hi[0])/2)*k+S/2; Y = S/2-(V[...,1]-(lo[1]+hi[1])/2)*k; Z = V[...,2]
    n = mesh.normals(); nv = n@M.T
    L = np.array([.45,.8,.4]); L /= np.linalg.norm(L)
    shade = .55+.6*np.clip(n@L,0,1)+.08*np.clip(n[:,1],0,1)
    img = np.empty((S,S,3)); img[:] = (178,178,188); zb = np.full((S,S),-1e9)
    for i in range(mesh.tris):
        if nv[i,2] <= 0: continue
        x,y,z = X[i],Y[i],Z[i]
        x0,x1 = max(int(x.min()),0), min(int(x.max())+2,S); y0,y1 = max(int(y.min()),0), min(int(y.max())+2,S)
        den = (y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if abs(den) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        gx,gy = np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
        a = ((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/den
        b = ((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/den
        c = 1-a-b
        zz = a*z[0]+b*z[1]+c*z[2]
        win = (a >= -1e-6)&(b >= -1e-6)&(c >= -1e-6)&(zz > zb[y0:y1,x0:x1])
        zb[y0:y1,x0:x1][win] = zz[win]
        img[y0:y1,x0:x1][win] = np.clip(np.array(rgb(mesh.c[i]))*shade[i],0,255)
    return Image.fromarray(img.astype(np.uint8)).resize((size,size),Image.LANCZOS)

def sheet(title, items, path, cols=7, cell=250):
    rows = math.ceil(len(items)/cols)
    im = Image.new('RGB',(cols*cell,rows*(cell+22)+44),(178,178,188)); d = ImageDraw.Draw(im)
    f = ImageFont.load_default(13); d.text((12,10),title,(30,30,40),ImageFont.load_default(22))
    for i,(name,mesh) in enumerate(items):
        x,y = i%cols*cell, i//cols*(cell+22)+44
        im.paste(render(mesh,cell),(x,y))
        d.text((x+cell/2,y+cell+9),name.replace('SM_',''),(25,25,35),f,anchor='mm')
    im.save(path)

def main():
    png = atlas_png(); os.makedirs(OUT+'/previews',exist_ok=True); atlas().save(OUT+'/T_Palette.png')
    rows, sheets, seen, problems = [], {}, set(), []
    for make in A+B+S+X+R+L:
        a, low = make(0), make(1)
        for x in (a,low): x.ground()
        assert a.name not in seen, a.name
        seen.add(a.name)
        d = os.path.join(OUT,a.folder); os.makedirs(d,exist_ok=True)
        info = {}
        for suffix,x in (('',a),('_LOD1',low)):
            path = f'{d}/{a.name}{suffix}.glb'
            write_glb(path,[(a.name+suffix,x.mesh,(0,0,0))]+[(n,m,p) for n,m,p,_ in x.parts],png)
            back,_ = read_glb(path)
            assert back.tris == x.total().tris, path
            info[suffix] = back
        cm = col_meshes(a)
        if cm:
            write_glb(f'{d}/{a.name}_COL.glb',[(f'COL_{a.name}',Mesh(),(0,0,0))]+cm,png,textured=False)
            read_glb(f'{d}/{a.name}_COL.glb')
        lo,hi = info[''].bounds(); size = hi-lo
        if abs(lo[1]) > 1e-4: problems.append(f'{a.name}: base at y={lo[1]:.3f}')
        if info['_LOD1'].tris > info[''].tris: problems.append(f'{a.name}: LOD1 heavier than LOD0')
        rows.append([a.name,a.folder,info[''].tris,info['_LOD1'].tris,*np.round(size,2),len(cm),a.note])
        parts = a.folder.split('/')
        sheets.setdefault((parts[0],parts[1]),[]).append((a.name,info['']))
    with open(OUT+'/manifest.csv','w',newline='') as f:
        w = csv.writer(f); w.writerow(['name','folder','tris_lod0','tris_lod1','width_x_m','height_y_m','depth_z_m','collision_pieces','note']); w.writerows(rows)
    sheet('RealismPack04',sum((v for (p,g),v in sheets.items() if p == 'RealismPack04'),[]),OUT+'/previews/RealismPack04.png')
    for pack in ('EnvironmentPack','BaseBuildingPack02','SurvivalPack03'):
        groups = {}
        for (p,g),items in sheets.items():
            if p == pack: groups[g] = items
        if pack == 'EnvironmentPack': pages = [('Trees_Rocks',['Trees','Rocks']),('Vegetation',['Vegetation']),('Terrain_Water_Props',['Terrain','Water','ForestProps'])]
        elif pack == 'SurvivalPack03': pages = [('Equipment',['Crafting','Cooking','Power','Water','Medical','Processing']),('World',['Defense','Farming','Storage','Wildlife','Ruins','Lighting'])]
        else: pages = [('Wood_Metal',['Wooden','Metal']),('Structures_Defenses',['Foundations','Platforms','Watchtowers','Stairs','Defenses']),('Buildings_Props',['Shelters','Farms','ConstructionProps'])]
        assert sorted(sum((p[1] for p in pages),[])) == sorted(groups)
        for nm,gs in pages:
            sheet(f'{pack} - {nm.replace("_"," / ")}',sum((groups[g] for g in gs),[]),f'{OUT}/previews/{pack}_{nm}.png')
    t = np.array([r[2] for r in rows])
    print('assets',len(rows),'env',len(A),'base',len(B),'survival',len(S)+len(X),'realism',len(R),'camplife',len(L))
    print('tris LOD0 min/median/max',t.min(),int(np.median(t)),t.max(),'LOD1 total',sum(r[3] for r in rows),'LOD0 total',t.sum())
    print('heaviest',sorted([(r[2],r[0]) for r in rows])[-8:])
    print('problems',problems)

if __name__ == '__main__': main()
