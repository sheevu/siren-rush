let fs = require("fs"),
  source = fs.readFileSync("game.js", "utf8");
let tests = `
function check(ok,name){if(!ok)throw Error(name);console.log(name)}
check(designs.length===102,"102 procedural designs")
for(let i=0;i<designs.length;i++){
  showDesign(i)
  let bounds=new T.Box3().setFromObject(model)
  if(bounds.isEmpty()||!Number.isFinite(bounds.getSize(new T.Vector3()).length())) throw Error(designs[i])
}
closeStudio()
for(let i=0;i<20;i++){
let m=person(i)
for(let animation of motions){pose(m,animation.toLowerCase(),1,1);m.updateMatrixWorld(true);m.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error('bad pose '+i)})}
}
check(true,'20 rigs and 9 poses')
for(let id=20;id<27;id++){
cfg.vehicle=id;cfg.driver=2;cfg.member=8;player()
check(live.p.name===catalog[id].name&&live.driver.name==='Raju Rapid'&&live.mate.name==='Inspector'&&live.wheels.length===(id===26?2:4),'loadout '+id)
live.animate(1,2,1,4);check(live.wheels[0].rotation.x!==0&&(id===26?live.mate.position.x>.3:live.panels[1].position.z>0),'crew and wheels '+id)
}
cfg.vehicle=26;start();keys.ArrowRight=true;tick(.016);check(cap()===75&&steering>0&&steering<1&&x>0,'rescue bike lean')
cfg.vehicle=20;cfg.driver=0;cfg.member=15;start()
let sceneCount=S.children.length;pause();hud();start();check(S.children.length===sceneCount&&parts.length===3&&hero.children.length===1&&!attack&&!cool&&!pulse&&!jet,'restart scene clean')
function resetLane(driver,crew,vehicle=20){
cfg.driver=driver;cfg.member=crew;cfg.vehicle=vehicle
traffic.forEach(o=>dispose(o.p));traffic=[];keys={};d=x=v=hits=score=slow=attack=steering=cool=boost=jet=jump=vy=skip=loadTime=0;comboTime=0;remain=60;next=500;power=100;health=cap()
}
resetLane(0,5);spawn(1,34,"car",12);action("KeyH");tick(.016);check(traffic[0].target===7.3&&power===100&&cooldown>8,"corridor yields without fuel");start();check(!cooldown&&!corridor,"siren reset")
d=750;streamRoad();moveMetro();check(parts.length===3&&parts.every(p=>p.userData.zone===2)&&train.some(c=>c.visible),"Gomti metro");d=1200;streamRoad();check(parts[0].userData.zone===1,"old city");d=1800;streamRoad();check(parts[0].userData.zone===3,"riverfront");start()
resetLane(0,5);action("Space");tick(.016);check(jump>0,"hydraulic jump")
resetLane(0,5);keys.ArrowDown=true;v=42;tick(.1);check(v<35,"braking")
resetLane(0,5);health=50;spawn(0,1,"kit",0);tick(.01);check(remain>62&&health>=68,"medkit")
resetLane(0,5);power=10;spawn(0,1,"can",0);tick(.01);check(power>=52,"canister")
resetLane(0,5);spawn(2,1,"rider",1);action("KeyA");tick(.01);check(!traffic[0].done&&side===-1,"left kick misses right rider")
cool=0;action("KeyD");tick(.01);check(traffic[0].blast>0,"right kick knockback")
resetLane(0,5);d=49;ringIndex=0;tick(.01);check(jet>0&&score===250,"ring");award(200,"DRIFT",10);check(score===650,"multiplier")
resetLane(1,5);surge();check(boost>3,'Chacha nitro')
resetLane(2,5);arcade=true;strike(2);tick(.02);check(cool<.34&&v>4,'Raju acceleration')
resetLane(3,6);keys.ArrowRight=true;tick(.02);check(x>.07,'agility')
resetLane(4,5);spawn(2.1,1,'car',0);tick(.01);check(!hits,'narrow gap')
resetLane(0,7);spawn(6,21,'car',8);surge();tick(.025);check(traffic[0].x>6.2,'traffic police')
resetLane(0,8);spawn(5.8,79,'car',8);surge();check(traffic[0].blast>0,'inspector')
resetLane(0,9);spawn(3.8,1,'rider',22);strike(1);tick(.01);check(score===300,'reach')
resetLane(0,10);strike(1);check(cool===.35,'guard')
resetLane(0,11);spawn(0,1,'barrier',0);tick(.01);check(health===91&&!hits,'hospital guard')
resetLane(0,12);strike(1);check(cool<.3,'combo')
resetLane(0,13);spawn(0,14,'barrier',0);tick(.01);check(traffic[0].blast>0,'gate')
resetLane(0,14);spawn(1,1,'rider',22);strike(1);tick(.01);check(score===600,'bouncer')
for(let c of [15,16,18]){resetLane(0,c);health-=10;tick(.1);check(health>cap()-10,'heal '+c)}
resetLane(0,17);injury(18);check(health>85,'doctor')
resetLane(0,19);start();check(loadTime<.1,'ward boy')
resetLane(0,5,23);spawn(0,1,'puddle',0);tick(.01);check(slow<=0,'monsoon')
resetLane(0,5,24);spawn(0,1,'hole',0);tick(.01);check(health===100,'4x4')
resetLane(0,5,21);health=90;tick(.01);check(health>90&&v<1.4,'ICU')
resetLane(0,5,22);surge();check(boost>3,'turbo')
resetLane(0,5,25);spawn(2.1,1,'car',0);tick(.01);check(!hits,'electric')
arcade=false
for(let action of [1,2]){
 resetLane(0,11);spawn(0,5,"barrier",0);strike(action);tick(.01)
 check(traffic[0].done&&score>=300&&hits===0,"rescue crew clears barrier "+action)
}
resetLane(0,15);arcade=false;start()

start();spawn(0,19,'barrier',0);spawn(1,14,'car',12);spawn(0,41,'bus',0);spawn(0,81,'car',11);spawn(0,32,'ramp',0);surge();check(traffic.slice(0,3).every(o=>o.blast>0&&o.done)&&!traffic[3].done&&!traffic[4].done&&v>60&&power===94,'shockwave');tick(.1);check(hits===0&&health===100&&v>70,'burst');start();spawn(0,2,'car',0);tick(.01);check(hits===1&&health===82&&remain<58,'collision')
pause();start();check(!d&&!v&&!x&&!hits&&!miss&&!boost&&!score&&health===100&&power===100&&remain===60&&!traffic.length,'reset')
spawn(2.6,2,'car',8);for(let i=0;i<55;i++)tick(.016);check(miss===1,'near miss')
start();spawn(0,1,'ramp',0);tick(.016);check(skip===32&&jump===0,'ramp');tick(.016);check(jump>0,'jump')
for(city=0;city<4;city++){
start();d=2499.99;v=44;tick(.016);check(state==='victory','celebrate');finish(true);check(state==='result'&&cfg.open===Math.min(3,city+1),'unlock '+city)}
city=0;bike=true;start();spawn(1.6,1,'rider',0);strike(2);tick(.016);check(ko===1,'kick');surge();check(power===2,'nitro');remain=.001;tick(.016);check(state==='result','timeout')
bike=false;arcade=true;start();keys.ShiftLeft=true;tick(.016);check(boost>0&&power<100,'hold boost');keys.ShiftLeft=false;tick(.016);check(boost<=0,'release boost');spawn(2,1,'rider',0);strike(1);tick(.016);check(ko===1,'punch');arcade=false;cfg.vehicle=22;cfg.driver=1;cfg.member=13;start();for(let i=0;i<4000&&state==='play';i++){
keys.ShiftLeft=boost>0||power>=100
let close=traffic.filter(o=>!o.done&&o.pos-d>-6&&o.pos-d<24&&o.k!=='ramp')
let best=[-6,-2,2,6].sort((a,b)=>Math.abs(a-x)-Math.abs(b-x)).find(l=>close.every(o=>Math.abs(l-o.x)>o.w+1.23))
drag={goal:best??x};tick(.016)}
console.log('full run',d,hits,remain,miss);check(state==='victory','route completed');home();console.log('done')
`;
let js = require("esbuild").buildSync({
  stdin: { contents: source + tests, resolveDir: process.cwd() },
  bundle: true,
  write: false,
}).outputFiles[0].text;
fs.writeFileSync(
  "qa.html",
  fs.readFileSync("index.html", "utf8").split("<script>")[0] +
    "<script>" +
    js +
    "</script>",
);
(async () => {
  let b = await require("playwright-core").chromium.launch({
      ...process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "msedge" },
      args: [
        "--enable-unsafe-swiftshader",
        "--autoplay-policy=no-user-gesture-required",
      ],
    }),
    p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
  let done = false;
  p.on("pageerror", (e) => {
    process.exitCode = 1;
    console.log("error", e.message);
  });
  p.on("console", (m) => {
    if (m.text() === "done") done = true;
  });
  p.on("console", (m) => console.log(m.text().slice(0, 80)));
  await p.goto(
    process.env.QA_URL || require("url").pathToFileURL(require("path").resolve("qa.html")).href,
    { timeout: 120000 },
  );
  await p.waitForTimeout(500);
  await p.screenshot({ path: "mobile.jpg" });
  await b.close();
  if (!done) process.exitCode = 1;
})();
