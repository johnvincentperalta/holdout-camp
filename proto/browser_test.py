"""Plays the built page in headless Chromium at phone-landscape size with touch."""
import os, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(tempfile.gettempdir(), 'holdout_test.html')
open(PAGE,'w').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}[hidden]{display:none!important}</style>'+open(HERE+'/holdout.html').read())

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':844,'height':390}, device_scale_factor=2, has_touch=True, is_mobile=True)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_TUNNEL' not in m.text and errors.append(m.text))
    pg.goto('file://'+PAGE); pg.wait_for_timeout(800)
    pg.screenshot(path=HERE+'/shot_intro.png')
    pg.tap('#bStart'); pg.wait_for_timeout(500)
    assert not pg.is_visible('#nogl'), 'the 3D view failed to start'
    # the world must actually be drawn: a plain clear colour would be only one or two shades
    from PIL import Image
    pg.screenshot(path=HERE+'/shot_start.png')
    shades = len(set(Image.open(HERE+'/shot_start.png').convert('RGB').crop((300,250,1400,620)).getdata()))
    assert shades > 200, ('nothing is drawn', shades)
    ev = pg.evaluate
    count = lambda: ev('game.buildings.length')
    shot = lambda n: (pg.wait_for_timeout(500), pg.screenshot(path=HERE+f'/shot_{n}.png'))

    # drag from the outline to draw a wall line, then place it in one tap
    pg.tap('#bBuild'); pg.tap('[data-cat=Defence]'); pg.tap('[data-build=wall]')
    # a clear strip to draw on, whatever this map grew there
    ev('(()=>{const t=app.tool; game.nodes.filter(n=>Math.abs(n.i-t.i)<9&&Math.abs(n.j-t.j)<9).forEach(n=>game.remove(n))})()')
    a = ev('app.view.project(...[app.tool.i*2-80+1, 0, app.tool.j*2-80+1])')
    n0 = count(); pg.mouse.move(a['x'], a['y']); pg.mouse.down(); pg.mouse.move(a['x']+150, a['y']+10, steps=12); pg.mouse.up()
    run = ev('app.tool.run && app.tool.run.length'); assert run and run > 2, ('no line drawn', run)
    shot('line'); pg.tap('#bPlace'); assert count() - n0 >= run - 2 and count() > n0 + 1, ('line not placed', count() - n0)
    pg.tap('#bDone')

    before = count()
    pg.tap('#bBuild'); pg.tap('[data-cat=Defence]'); shot('build'); pg.tap('[data-build=tower]'); pg.tap('#bRotate'); pg.tap('#bPlace')
    assert count() == before+1, 'tower not placed by touch'
    pg.tap('#bBuild'); pg.tap('[data-cat=Power]')
    assert pg.is_disabled('[data-build=generator]'), 'generator should be locked'
    pg.tap('#bBuild')
    pg.tap('#bPeople'); pg.wait_for_timeout(300)
    soldiers = lambda: ev("game.units.filter(u=>u.job==='soldier').length")
    pg.tap('[data-job=soldier][data-shift="1"]'); assert soldiers() == 1, 'job +'
    # a slow press while the numbers keep changing must still count
    n0 = soldiers(); pg.wait_for_timeout(300); bb = pg.locator('[data-job=soldier][data-shift="-1"]').bounding_box()
    pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); ev('game.units.forEach(u=>u.hunger-=3)'); pg.wait_for_timeout(700); pg.mouse.up()
    assert soldiers() == n0-1, 'slow tap lost'; pg.tap('[data-job=soldier][data-shift="1"]')
    # panels update in place: a button must be the same element after its numbers change
    ev("window.__b=document.querySelector('#people button'); window.__text=__b.textContent; game.units[0].name='Renamed'"); pg.wait_for_timeout(900)
    assert ev("__b.isConnected && __b.textContent !== __text"), 'the people list was rebuilt instead of updated'
    pg.focus('#people select >> nth=2'); pg.select_option('#people select >> nth=2', 'engineer'); assert ev('game.units[2].job') == 'engineer'
    shot('people'); pg.tap('#bPeople')
    ev('game.res.wood=100'); pg.tap('#bResearch'); pg.wait_for_timeout(400); pg.tap('[data-tech=territory2]'); assert ev('game.research.id') == 'territory2'; shot('research'); pg.tap('#bResearch')
    pg.tap('#bTrips'); pg.tap('[data-squad="-1"]'); shot('trips'); pg.tap('[data-trip=town]'); assert ev('!!game.expedition'), 'expedition'
    pg.tap('#bTrips')

    # a built-up camp to look at
    ev('''(()=>{const g=game; for(const t in Sim.TECH) g.tech[t]=true; g.research=null;
      Object.assign(g.res,{wood:150,stone:150,metal:150,parts:40,fuel:40,water:60,food:100});
      const put=(t,i,j)=>{for(let r=0;r<8;r++)for(let y=j-r;y<=j+r;y++)for(let x=i-r;x<=i+r;x++){const b=g.add&&g.canPlace(t,x,y,0)&&g.add(t,x,y,0,true);if(b)return b}};
      put('well',43,39);put('kitchen',43,41);put('workshop',36,40);put('lab',36,42);put('medbay',43,44);put('generator',36,39).tank=12;
      put('watertower',45,41);put('sawmill',33,36);put('forge',36,44);put('radio',45,33);put('post',37,46);put('post',42,46);
      for(let i=34;i<39;i++){g.add('barricade',i,50,0,true);g.add('wire',i+8,50,0,true)}
      const site=(t,i,j,p)=>{const b=put(t,i,j); if(b){b.done=false;b.progress=p}}; site('cabin',44,45,8); site('tower',31,45,4);
      put('turret',42,34);put('lamp',37,34);put('solar',33,39);put('greenhouse',33,42);put('cabin3',44,36);put('warehouse',32,32);put('tower2',38,45);
        for(let i=31;i<49;i++){if(i!==39&&i!==40&&g.canPlace('wall',i,48,0))g.add('wall',i,48,0,true); if(g.canPlace('stonewall',i,31,0))g.add('stonewall',i,31,0,true)} put('gate',39,48);
      })()''')
    ev('app.step(20)'); ev('app.view.cam.zoom=19'); shot('camp')
    pg.tap('#bStats'); shot('stats'); pg.tap('#bStats')
    # camp buildings, animals, orders and visitors
    ev('''(()=>{const g=game; const put=(t,i,j)=>{for(let r=0;r<10;r++)for(let y=j-r;y<=j+r;y++)for(let x=i-r;x<=i+r;x++){if(g.canPlace(t,x,y,0))return g.add(t,x,y,0,true)}};
      ['rainbarrel','composter','smokehouse','cellar','coop','goatpen','beehive','herbs','outhouse','washstand','bench','school','flag','stall','woodshed','memorial','bell','scarecrow','kennel','dummy','lantern','windmill'].forEach((t,n)=>put(t,33+(n%8)*2,34+Math.floor(n/8)*3));
      g.add('trench',32,51,0,true); g.addZombie('wolf',-6,16); g.addZombie('screamer',-3,16); g.stranger={job:'medic',skill:90,sick:false}; g.crows.push({at:g.has('farm').id,x:g.has('farm').x,z:g.has('farm').z,t:14});})()''')
    ev('app.step(1)'); ev('app.view.cam.zoom=15'); shot('farmyard')
    pg.tap('#bBuild'); pg.tap('[data-cat="Food & water"]'); shot('food_menu'); pg.tap('#bBuild')
    pg.tap('#bOrders'); pg.tap('[data-act=cover]'); assert ev('game.cover'), 'take cover'; shot('orders'); pg.tap('[data-act=cover]'); pg.tap('#bOrders')
    n = ev('game.units.length'); pg.tap('#bVisit'); pg.tap('[data-act=welcome]'); assert ev('game.units.length') == n + 1, 'visitor'
    # move a building by touch
    ev("window.__t=game.buildings.find(b=>b.type==='tent')")
    pg.tap('[data-speed="0"]'); ev('window.__u=game.units.map(u=>[u,u.x]); __u.forEach(([u])=>u.x+=200)')
    q = ev('app.view.project(__t.x,0,__t.z)'); pg.touchscreen.tap(q['x'], q['y']); pg.wait_for_timeout(300)
    ev('__u.forEach(([u,x])=>u.x=x)'); pg.tap('[data-speed="1"]')
    assert 'Tent' in pg.inner_text('#info'), pg.inner_text('#info')
    pg.tap('#info [data-act=move]'); spot = ev('__t.i + "," + __t.j')
    ev('(()=>{for(let j=32;j<48;j++)for(let i=32;i<48;i++)if((i!==__t.i||j!==__t.j)&&game.canPlace("tent",i,j,0,__t)){app.tool.i=i;app.tool.j=j;return}})()'); pg.tap('#bPlace')
    assert ev('__t.i + "," + __t.j') != spot, 'not moved'

    # order an attack on a nest by tapping it
    ev("(()=>{const n=game.nodes.find(n=>n.type==='nest'); app.view.cam.x=n.x; app.view.cam.z=n.z; app.view.cam.zoom=10; window.__n=n})()")
    pg.wait_for_timeout(300); q = ev('app.view.project(__n.x,0,__n.z)'); pg.touchscreen.tap(q['x'], q['y']); pg.wait_for_timeout(300)
    pg.tap('#info [data-act=attack]'); assert ev('game.order === __n'); shot('nest')

    # shadows must really darken the picture, and the switch must turn them off
    ev("game.time=(game.day-1)*180+30; game.night=false; game.weather='clear'; app.view.cam.zoom=12")
    pg.tap('[data-speed="0"]'); pg.wait_for_timeout(900)
    from PIL import Image, ImageChops
    def view_now():
        pg.screenshot(path=HERE+'/shot_shadow.png'); return Image.open(HERE+'/shot_shadow.png').convert('L').crop((100,200,1200,620))
    with_shadows = view_now()
    pg.tap('#bMenu'); pg.tap('#bShadows'); assert pg.get_attribute('#bShadows','aria-pressed') == 'false', 'shadows off'; pg.tap('#bMenu'); pg.wait_for_timeout(900)
    without = view_now()
    darker = ImageChops.subtract(without, with_shadows).point(lambda v: 255 if v > 20 else 0).histogram()[255]
    assert darker > 3000, ('no shadows on screen', darker)
    pg.tap('#bMenu'); pg.tap('#bShadows'); pg.tap('#bMenu'); pg.tap('[data-speed="1"]'); ev('game.units.forEach(u=>u.hp=100)')
    # light, weather and effects
    ev("app.view.cam.x=0; app.view.cam.z=1; app.view.cam.zoom=13")
    for name, setup in (('night', "game.time=(game.day-1)*180+140; game.night=true; game.weather='clear'"), ('dusk', "game.time=(game.day-1)*180+110; game.night=false; game.weather='clear'"),
                        ('storm', "game.time=(game.day-1)*180+40; game.weather='storm'"), ('snow', "game.weather='snow'")):
        ev(setup); pg.wait_for_timeout(1200); pg.screenshot(path=HERE+f'/shot_{name}.png')
    # a destroyed building sinks in dust
    ev("(()=>{const b=game.buildings.find(b=>b.type==='bench'||b.type==='tent'); app.view.cam.x=b.x; app.view.cam.z=b.z; b.hp=0; game.remove(b)})()"); pg.wait_for_timeout(500)
    assert ev('window.FX.world.bodies.length') > 5, 'no debris from a destroyed building'
    pg.screenshot(path=HERE+'/shot_debris.png')
    pg.tap('#bMenu'); pg.tap('#bMenu')
    u = ev("(()=>{const u=game.units.find(u=>!u.inside); app.view.cam.x=u.x; app.view.cam.z=u.z; return app.view.project(u.x,1,u.z)})()")
    pg.mouse.click(u['x'], u['y']); pg.wait_for_timeout(300)
    if pg.is_visible('[data-act=follow]'): pg.tap('[data-act=follow]'); shot('follow')

    for name in ('house','factory','bunker'):
        ev(f"(()=>{{const n=game.nodes.find(n=>n.ruin==='{name}'); app.view.cam.x=n.x; app.view.cam.z=n.z; app.view.cam.zoom=9}})()"); shot('ruin_'+name)

    # a living world: weather, fire, sleepers, graves, caravan
    ev("(()=>{const g=game; g.weather='rain'; g.res.wood=100; g.graves.push({x:-9,z:19},{x:-7,z:19}); g.leaveBody({type:'walker',x:3,z:8,yaw:1,id:4}); g.trader={give:{wood:30},get:{meds:6}}; g.ignite(g.buildings.find(b=>b.type==='warehouse'),'in a test'); g.units[0].sick=100; app.view.cam.x=-6; app.view.cam.z=-6; app.view.cam.zoom=14})()")
    pg.wait_for_timeout(600); shot('rain')
    pg.tap('[data-speed="0"]'); meds = ev('game.res.meds'); pg.tap('#bTrade'); shot('trade'); pg.tap('[data-act=trade]'); assert ev('game.res.meds') == meds + 6, ('trade by touch', meds, ev('[game.res.meds, game.cap(), game.trader]')); pg.tap('[data-speed="1"]')
    pg.tap('#bMenu'); pg.tap('#bAuto'); assert ev('game.autoClear') is False; pg.tap('#bAuto'); pg.tap('#bMenu')
    ev("game.day=13; game.time=180*12+30; game.night=false; game.weather='snow'; game.zombies=[]; game.units.forEach(u=>u.hp=100); app.view.cam.x=0; app.view.cam.z=0"); shot('snow'); assert 'Winter' in pg.inner_text('#sky')
    ev("game.day=1; game.weather='clear'; game.zombies=[]; game.bodies=[]; game.time=180*.72; game.night=true; app.step(20); game.zombies=[]; app.view.cam.zoom=12"); shot('night_homes')
    ev("game.weather='clear'; game.night=false; game.time=180*.2")

    # siege night
    ev('game.zombies=[]; game.day=5; game.time=180*4.63; app.view.cam.x=0; app.view.cam.z=1; app.view.cam.zoom=17; app.step(16)'); shot('siege')

    # the ten shortcuts
    pg.evaluate("app.view.cam.x=20; app.view.cam.z=20"); pg.tap('#bTools'); pg.tap('#bHome'); assert abs(ev('app.view.cam.x - game.stores.x')) < 1, 'home'
    pg.tap('[data-speed="0"]'); ev("game.units[0].task=null; game.units[0].inside=false"); pg.tap('#bTools'); pg.tap('#bIdle'); assert pg.is_visible('#info'), 'find idle'
    ev("game.units[1].hp=20; game.units[1].inside=false; app.view.cam.x=30"); pg.tap('#bTools'); pg.tap('#bDanger'); assert abs(ev('app.view.cam.x') - 30) > 1, 'find trouble'; ev('game.units[1].hp=100')
    pg.tap('#bTools'); pg.tap('#bNames'); assert ev('app.prefs.names'); pg.tap('#bRanges'); assert ev('app.prefs.ranges'); pg.tap('#bNightPause'); assert ev('app.prefs.nightPause'); shot('tools'); pg.tap('#bTools')
    pg.tap('[data-speed="5"]'); assert ev('app.speed') == 5, '5x'
    ev('game.zombies=[]; game.toSpawn=0; game.night=false; game.time=(game.day-1)*180+30'); pg.wait_for_timeout(1500); pg.tap('[data-speed="5"]'); ev('game.time=(game.day-1)*180+180*.639'); pg.wait_for_function('game.night && app.speed === 0', timeout=15000)
    pg.tap('#bTools'); pg.tap('#bNightPause'); pg.tap('#bNames'); pg.tap('#bRanges'); pg.tap('#bTools'); ev('game.zombies=[]; game.toSpawn=0; game.night=false; game.time=(game.day-1)*180+30')
    ev('''(()=>{app.view.cam.zoom=15; const c=document.getElementById('gl'), r=c.getBoundingClientRect();
      for(let k=0;k<2;k++) for(const t of ['pointerdown','pointerup']) c.dispatchEvent(new PointerEvent(t,{pointerId:77+k,clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true}))})()''')
    assert ev('app.view.cam.zoom') != 15, 'double tap zoom'
    ev('app.view.cam.zoom=15'); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelectorAll('.drawer').forEach(d=>d.hidden=true)")
    pg.tap('#bTools'); pg.tap('#bPhoto'); assert not pg.is_visible('#bBuild') and pg.is_visible('#bUnhide'), 'hide buttons'; pg.tap('#bUnhide'); assert pg.is_visible('#bBuild')
    pg.tap('#bBuild'); pg.tap('[data-cat=Shelter]'); pg.tap('[data-build=tent]'); n0 = count(); pg.tap('#bPlace'); assert count() == n0 + 1; pg.tap('#bUndo'); assert count() == n0, 'undo'; pg.tap('#bDone')
    pg.tap('[data-speed="1"]')

    # the ten small effects, each given its moment
    got = ev('''(()=>{const g=game, G=window.GFX, v=app.view, u=g.units[0], keep=[g.weather,g.night,g.season];
      g.units.forEach(o=>o.inside=false); v.cam.x=u.x; v.cam.z=u.z; v.cam.zoom=20;
      const put=t=>{for(let j=34;j<48;j+=.5)for(let i=34;i<48;i+=.5)if(g.canPlace(t,i,j,0))return g.add(t,i,j,0,true)};
      const f=g.buildings.find(b=>b.type==='forge'&&b.done)||put('forge'); g.buildings.find(b=>b.type==='kitchen'&&b.done)||put('kitchen'); g.buildings.find(b=>b.type==='campfire'&&b.done)||put('campfire');
      const tick=()=>G.update(g,v,2,1); v.cam.x=f.x; v.cam.z=f.z; v.cam.zoom=40;
      g.season=()=>'Summer'; g.night=false; g.weather='clear'; u.x=f.x+1; u.z=f.z; u.anim='work'; tick(); u.x+=.3; u.hp=90; tick(); u.hp=60; u.hunger=u.thirst=90; u.sick=0; u.bleed=0; tick();
      g.weather='rain'; tick(); g.season=()=>'Winter'; g.weather='snow'; tick();
      g.shots.push({a:{x:u.x,y:1.4,z:u.z},b:{x:u.x+4,y:1,z:u.z},t:.1}); tick();
      g.addZombie('walker',u.x+6,u.z); G.draw(v,g,1);
      g.weather=keep[0]; g.night=keep[1]; delete g.season; g.zombies=[]; u.hp=100; return G.counts})()''')
    missing = [k for k, n in got.items() if not n]; assert len(got) == 10 and not missing, ('effects never seen', missing)
    # every new building draws
    ev("['orchard','mushlogs','hutch','dryrack','cistern','sandfilter','granary','toolshed','stonecutter','cartshed','sewing','bathhouse','library','shrine','stage','playyard','beacon','armory','beartrap','tarpit'].forEach((t,k)=>{for(let j=32;j<48;j+=.5)for(let i=32;i<48;i+=.5)if(game.canPlace(t,i,j,0)){game.add(t,i,j,0,true);return}})"); ev('app.view.cam.x=0; app.view.cam.z=0; app.view.cam.zoom=18'); shot('new_buildings')

    # save, reload, continue
    assert ev('app.save()'), 'save failed'
    day, n = ev('game.day'), count()
    pg.reload(); pg.wait_for_timeout(900)
    assert pg.is_visible('#bContinue'); shot('continue'); pg.tap('#bContinue'); pg.wait_for_timeout(300)
    assert ev('game.day') == day and abs(count()-n) <= 3, 'restore'

    ev('game.units.forEach(u=>u.hp=0); game.expedition=null'); pg.wait_for_timeout(700)
    assert pg.is_visible('#over'); pg.tap('#bAgain'); pg.wait_for_timeout(300); assert ev('game.units.length') == 6
    t = ev("new Promise(r=>{let n=0,s=performance.now();(function f(){if(++n<20)requestAnimationFrame(f);else r((performance.now()-s)/n)})()})")
    print('frame ms (software GPU):', round(t,1))
    pg.set_viewport_size({'width':667,'height':375}); shot('small')
    pg.tap('#bMenu'); pg.tap('#bNew'); pg.tap('#bNew')
    print('errors:', errors); assert not errors
    b.close()
print('BROWSER PASS')
