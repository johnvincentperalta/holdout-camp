"""Assembles a test camp from the modules to check scale and grid snapping."""
from lowpoly import *
from environment import A
from basebuilding import B
from build import render, OUT
M = {a.name:a for a in (f(0) for f in A+B)}
for a in M.values(): a.ground()
def put(n,x,z,yaw=0,y=0): return M[n].total().rot(y=yaw).move(x,y,z)
m = box(20,.05,18,'grass',y=-.05)
for x in (-6,-4,-2,4,6):
    m += put('SM_Wall_Wood_Palisade_A',x,6)
for x in range(-6,7,2): m += put('SM_Wall_Wood_Palisade_A',x,-6,180)
for z in range(-5,6,2): m += put('SM_Wall_Wood_Palisade_A',-7,z,-90) + put('SM_Wall_Wood_Palisade_A',7,z,90)
m += put('SM_Gate_Wood_Double_A',1,6)
m += put('SM_Cabin_L3',-3,-3) + put('SM_Shelter_Tent_A',3.8,-3.5) + put('SM_Watchtower_Wood_L2',5.5,4.3,180)
for i,x in enumerate((1,3,5)): m += put(f'SM_FarmPlot_Stage{i+1}_'+['Sprout','Growing','Ripe'][i],x,.5)
m += put('SM_Campfire_Lit_A',-2.5,1.5) + put('SM_Crate_A',-5.5,1) + put('SM_Barrel_Wood_A',-5.6,2.1) + put('SM_Cart_A',-4.5,4)
m += put('SM_Platform_Wood_Railed_A',-5,-.9,90) + put('SM_Stairs_Wood_A',-5,1.1)
for x,z,n in [(-9,-6,'A'),(-9,-2,'B'),(9,-5,'A'),(9,1,'C'),(-8.8,4,'C'),(-4,-8,'B'),(3,-8,'A')]: m += put(f'SM_Tree_Pine_{n}',x,z)
for x in (-4,4): m += put('SM_Spikes_Barricade_A',x,8)
render(m,1400).save(OUT+'/previews/Assembled_test_camp.png')
