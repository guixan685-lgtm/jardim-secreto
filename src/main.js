import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createCamera } from './camera.js';
import { createInteractions } from './interactions.js';
import { createAudio } from './audio.js';

const THREE = window.THREE;
const $ = selector => document.querySelector(selector);
const canvas = $('#game');
const ui = {
  welcome: $('#welcome'), loading: $('#loading'), hud: $('#hud'), start: $('#start'), continue: $('#continue-game'),
  prompt: $('#interact'), promptKey: $('#interaction-name'), message: $('#message'), messageText: $('#message-text'),
  mobileButton: $('#mobile-interact'), location: $('#location-name'), storyStep: $('#story-step'), finale: $('#story-finale'),
  finaleButton: $('#continue-story'), letter: $('#story-letter'), letterLabel: $('#letter-label'), letterTitle: $('#letter-title'),
  letterText: $('#letter-text'), letterButton: $('#letter-continue'), reunion: $('#reunion-cue')
};

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
catch (error) { ui.loading.innerHTML = '<span>Este navegador não conseguiu iniciar o WebGL 3D.</span>'; throw error; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .94;
renderer.outputEncoding = THREE.sRGBEncoding; renderer.setClearColor(0xe9b5a1, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, 1, .1, 140);
const world = createWorld(scene);
const orbit = createCamera(camera, canvas);
const playerReady = createPlayer(scene);
const audio = createAudio();
let interactions, player, started = false, paused = false, panelOpen = false;
const keys = new Set(), joystick = { x: 0, y: 0 };

function resize() {
  const width = innerWidth, height = innerHeight;
  renderer.setSize(width, height, false); camera.aspect = width / height;
  camera.fov = width < 650 ? 50 : 44; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize, { passive: true }); resize();

function drawJournal(data = interactions?.getJournal()) {
  if (!data) return;
  $('#journal-next').textContent = `Próximo objetivo: ${data.next}.`;
  const list = $('#journal-missions'); list.replaceChildren();
  data.missions.filter((mission,index)=>index<=data.stage).forEach(mission => {
    const row=document.createElement('div');row.className=`mission-row${mission.done?' done':''}${mission.current?' current':''}`;
    const mark=document.createElement('span');mark.className='mission-mark';mark.textContent=mission.done?'✓':mission.current?'•':'·';
    const copy=document.createElement('div'),name=document.createElement('b'),description=document.createElement('small');
    name.textContent=mission.name;description.textContent=mission.description;copy.append(name,description);row.append(mark,copy);list.append(row);
  });
  const names={'rose':'Rosa dourada','lake-letter':'Carta do lago','star-a':'Estrela dourada','keepsake':'Caixinha antiga'};
  const items=$('#journal-items');items.replaceChildren();
  const discoveries=data.collected.map(id=>names[id]||id);
  data.visited.forEach(id=>{const label={entry:'Placa de boas-vindas',fountain:'Pista da fonte',maze:'Labirinto explorado'}[id];if(label&&!discoveries.includes(label))discoveries.push(label)});
  if(!discoveries.length){const empty=document.createElement('li');empty.className='empty';empty.textContent='As descobertas aparecerão aqui.';items.append(empty);}
  else discoveries.forEach(label=>{const li=document.createElement('li');li.textContent=label;items.append(li);});
}

function openPanel(id) { panelOpen=true;paused=true;document.getElementById(id)?.classList.add('visible');if(id==='journal-panel')drawJournal(); }
function closePanel(id) { document.getElementById(id)?.classList.remove('visible');panelOpen=false;paused=false; }
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>closePanel(button.dataset.close)));
$('#pause-open').addEventListener('click',()=>openPanel('pause-panel'));
$('#journal-mobile').addEventListener('click',()=>openPanel('journal-panel'));
$('#journal-open').addEventListener('click',()=>{closePanel('pause-panel');openPanel('journal-panel')});
$('#resume-game').addEventListener('click',()=>closePanel('pause-panel'));
ui.finaleButton.addEventListener('click',()=>{orbit.clearCinematic();audio.setFinale(false);});

function beginAdventure(continueSaved, alreadyConfirmed = false) {
  if (!continueSaved) {
    let saved=false;try{saved=!!localStorage.getItem('para-mariana-adventure-v2');}catch{}
    if(saved&&!alreadyConfirmed&&!window.confirm('Começar uma nova aventura e substituir o progresso salvo?'))return;
    interactions?.reset(); world.resetAdventure(); player?.resetToEntry(); orbit.clearCinematic(); audio.setFinale(false);
  }
  started=true;paused=false;panelOpen=false;ui.welcome.classList.add('hide');ui.hud.classList.add('visible');document.body.classList.add('playing');
  audio.start(); interactions?.startStory(); world.setMissionStage(interactions?.getJournal().stage ?? 0);
}
ui.start.addEventListener('click',()=>beginAdventure(false));
ui.continue.addEventListener('click',()=>beginAdventure(true));
$('#restart-game').addEventListener('click',()=>{
  if (!window.confirm('Reiniciar a aventura e apagar o progresso salvo neste navegador?')) return;
  closePanel('pause-panel');
  document.querySelectorAll('.story-finale.visible').forEach(element=>element.classList.remove('visible'));
  ui.welcome.classList.remove('hide');ui.hud.classList.remove('visible');document.body.classList.remove('playing');
  orbit.clearCinematic();beginAdventure(false,true);
});

$('#volume').addEventListener('input',event=>audio.setVolume(event.target.value));
$('#mute-audio').addEventListener('change',event=>audio.setMuted(event.target.checked));
window.addEventListener('keydown',event=>{
  const key=event.key.toLowerCase();
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(key))event.preventDefault();
  if(key==='escape'){
    const visible=document.querySelector('.panel-overlay.visible');
    if(visible){closePanel(visible.id);return;}
    if(!started)return;
    paused?closePanel('pause-panel'):openPanel('pause-panel');return;
  }
  if(key==='j'&&started){
    if($('#journal-panel').classList.contains('visible'))closePanel('journal-panel');
    else {if($('#pause-panel').classList.contains('visible'))closePanel('pause-panel');openPanel('journal-panel');}return;
  }
  if(key==='enter'&&interactions?.storyOpen){if(ui.letter.classList.contains('visible'))ui.letterButton.click();else ui.finaleButton.click();return;}
  if(['e','f'].includes(key)&&started&&!paused){audio.interaction();interactions?.perform();return;}
  if(!panelOpen)keys.add(key);
});
window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());

const stick=$('#joystick'),knob=$('#joystick-knob');let stickPointer=null;
stick.addEventListener('pointerdown',event=>{stickPointer=event.pointerId;stick.setPointerCapture(event.pointerId);updateStick(event);});
stick.addEventListener('pointermove',event=>{if(event.pointerId===stickPointer)updateStick(event);});
const releaseStick=event=>{if(event.pointerId!==stickPointer)return;stickPointer=null;joystick.x=joystick.y=0;knob.style.transform='translate(0,0)';};
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);
$('#mobile-interact').addEventListener('click',()=>audio.interaction());$('#interact').addEventListener('click',()=>audio.interaction());
function updateStick(event){const rect=stick.getBoundingClientRect(),max=rect.width*.28,dx=event.clientX-(rect.left+rect.width/2),dy=event.clientY-(rect.top+rect.height/2),length=Math.hypot(dx,dy),scale=length>max?max/length:1;joystick.x=dx*scale/max;joystick.y=dy*scale/max;knob.style.transform=`translate(${dx*scale}px,${dy*scale}px)`;}

let lastTime=performance.now(),lastSave=lastTime;
function frame(now){
  requestAnimationFrame(frame);const delta=Math.min((now-lastTime)/1000,.045);lastTime=now;
  if(started&&!paused&&now-lastSave>5000){interactions?.savePosition();lastSave=now;}
  world.update(now/1000,delta);
  if(player){
    const forward=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)-joystick.y;
    const side=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joystick.x;
    const yaw=orbit.yaw,direction=new THREE.Vector3(-Math.sin(yaw)*forward+Math.cos(yaw)*side,0,-Math.cos(yaw)*forward-Math.sin(yaw)*side);
    const running=keys.has('shift')||Math.hypot(joystick.x,joystick.y)>.82,canMove=started&&!paused&&!interactions?.storyOpen;
    player.update(canMove?direction:new THREE.Vector3(),running?5.4:3.15,delta,world.colliders,running);
    orbit.update(player.root.position,delta,world.colliders);
    const near=interactions?.update(world.interactables,player.root.position,started&&!paused&&!interactions.storyOpen);
    if(near)ui.location.textContent=near.name;
    else if(Math.hypot(player.root.position.x,player.root.position.z)<5)ui.location.textContent='Fonte central';
    else ui.location.textContent='Jardim secreto';
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);
Promise.all([playerReady,world.ready]).then(([loaded])=>{
  player=loaded;
  interactions=createInteractions(player,{...ui,onFinale:()=>{world.revealFinale();if(player){const center=new THREE.Vector3((player.root.position.x-1.85)*.5,0,(player.root.position.z-13.1)*.5);orbit.cinematic(center,11);}audio.setFinale(true);},onUnlockGift:world.unlockGift,onUnlockGazebo:world.unlockGazebo,onProgress:data=>{drawJournal(data);world.setMissionStage(data.stage);}});
  let hasSave=false;try{hasSave=!!localStorage.getItem('para-mariana-adventure-v2');}catch{}ui.continue.hidden=!hasSave;
  if(started)interactions.startStory();
  orbit.update(player.root.position,1);ui.loading.classList.add('hide');setTimeout(()=>ui.loading.remove(),800);
}).catch(error=>{console.error('Falha ao preparar a personagem.',error);ui.loading.classList.add('hide');});
