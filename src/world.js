const THREE = window.THREE;
const { Vector3, Color } = THREE;
import { createGlowSprite } from './effects.js';
import { loadCharacterModel, makeSuitFallback } from './player.js';

const rand = (a, b) => a + Math.random() * (b - a);
const choose = (items) => items[Math.floor(Math.random() * items.length)];
const mat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export function createWorld(scene) {
  const colliders = [];
  const interactables = [];
  const sway = [];
  const particleSystems = [];
  const waterUniforms = [];

  scene.background = new Color(0xe7a48f);
  scene.fog = new THREE.FogExp2(0xe9b5a1, 0.012);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { top: { value: new Color(0x8d96bd) }, horizon: { value: new Color(0xf3c4a0) } },
      vertexShader: 'varying vec3 vP; void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 top;uniform vec3 horizon;varying vec3 vP;void main(){float h=smoothstep(-.12,.62,vP.y);vec3 c=mix(horizon,top,h);float glow=pow(max(0.,1.-abs(vP.y+.02)*5.),3.);c=mix(c,vec3(1.,.72,.53),glow*.32);gl_FragColor=vec4(c,1.);}'
    })
  );
  scene.add(sky);
  makeFairyTaleHorizon(scene);

  const hemi = new THREE.HemisphereLight(0xffdfc2, 0x56644f, .78);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc493, 1.28);
  sun.position.set(-12, 23, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -27; sun.shadow.camera.right = 27;
  sun.shadow.camera.top = 27; sun.shadow.camera.bottom = -27;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 65;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);

  const groundTexture = makeGroundTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshStandardMaterial({ map: groundTexture, color: 0x82946b, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grassGeo = new THREE.ConeGeometry(0.045, 0.11, 3);
  grassGeo.translate(0, 0.12, 0);
  const grass = new THREE.InstancedMesh(grassGeo, mat(0x647c51, 1), 1200);
  const dummy = new THREE.Object3D();
  const grassColors = [0x637a50, 0x71865a, 0x839365, 0x5d774e, 0x8b966a];
  let blade = 0;
  while (blade < grass.count) {
    const x = rand(-22, 22), z = rand(-17, 17);
    if (Math.abs(x) < 1.45 || (Math.abs(x - 12) < 1 && z > 1 && z < 10) || (Math.abs(x) < 3.6 && z < -10)) continue;
    const nearTree = Math.hypot(x, z) < 2.6 || Math.hypot(x, z + 14) < 3.4 || Math.hypot(x - 12, z - 5) < 5;
    if (nearTree) continue;
    dummy.position.set(x, 0, z); dummy.rotation.y = rand(0, Math.PI); dummy.scale.set(rand(.7, 1.4), rand(.65, 1.15), 1); dummy.updateMatrix();
    grass.setMatrixAt(blade, dummy.matrix); grass.setColorAt(blade, new Color(choose(grassColors))); blade++;
  }
  grass.instanceMatrix.needsUpdate = true;
  grass.receiveShadow = true;
  scene.add(grass);

  makePaths(scene);
  makeBorder(scene, colliders);
  makeTrees(scene, colliders, sway);
  makeRoseBeds(scene, colliders);
  makeScatteredFlowers(scene);
  makePetals(scene, particleSystems);
  makeFountain(scene, colliders, interactables, particleSystems, waterUniforms);
  makePond(scene, colliders, interactables, waterUniforms);
  const gazebo = makeGazebo(scene, colliders, interactables, sway);
  const finaleFx = makeFinaleEffects(scene, particleSystems);
  const waypoint = makeMissionWaypoint(scene);
  makeBenches(scene, colliders, interactables);
  const lanterns = makeLanterns(scene, colliders, particleSystems);
  makeAdventureDetails(scene, colliders, interactables);
  makeSpecialRose(scene, colliders, interactables);
  makeButterflies(scene, sway);
  makeFireflies(scene, particleSystems);

  return {
    colliders, interactables, sway, particleSystems,
    ready: gazebo.ready,
    revealFinale() { gazebo.reveal(); finaleFx.activate(); lanterns.setFinale(true); },
    setMissionStage(stage) { waypoint.setStage(stage); },
    unlockGazebo: gazebo.unlock,
    resetAdventure() { gazebo.reset(); finaleFx.reset(); waypoint.setStage(0); lanterns.setFinale(false); const gift=interactables.find(item=>item.id==='gift');if(gift){gift.done=true;gift.object.visible=false;gift.glow.visible=false;gift.collider.open=true;} },
    unlockGift() { const gift = interactables.find(item => item.id === 'gift'); if (gift) { gift.done=false;gift.object.visible=true;gift.glow.visible=true;gift.collider.open=false; } },
    update(time, delta) {
      for (const water of waterUniforms) water.time.value = time;
      for (const update of sway) update(time, delta);
      for (const update of particleSystems) update(time, delta);
      waypoint.update(time);
      sun.target.position.set(0, 0, 0);
    }
  };
}

function makeFairyTaleHorizon(scene) {
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .88, fog: false, ...extra });
  const meadow = new THREE.Mesh(new THREE.CircleGeometry(180, 64), material(0x82946b));
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.y = -.075;
  meadow.receiveShadow = true;
  scene.add(meadow);

  const hillColors = [0xb1a77f, 0xc7a08e, 0x9eaa7b];
  const hills = [
    [-43, -35, 18, 5, 10], [-18, -54, 24, 6, 11], [20, -52, 22, 5, 12], [46, -28, 17, 5, 13],
    [48, 8, 19, 5, 14], [30, 39, 22, 5, 12], [-20, 44, 24, 5, 13], [-48, 12, 18, 5, 12]
  ];
  hills.forEach(([x, z, sx, sy, sz], i) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), material(hillColors[i % hillColors.length]));
    hill.position.set(x, sy - 2, z); hill.scale.set(sx, sy, sz); scene.add(hill);
  });

  makePinkCastle(scene, material);
  [
    [-34, -34, .9], [32, -38, 1.05], [-43, -4, .82], [43, -8, .95],
    [-29, 34, .78], [30, 35, .86], [-4, -66, .7], [58, 20, .72], [-58, -19, .76]
  ].forEach(([x, z, scale], i) => makePinkHouse(scene, material, x, z, scale, i));
}

function makePinkCastle(scene, material) {
  const group = new THREE.Group();
  group.position.set(0, 0, -48);
  scene.add(group);
  const wall = material(0xf0b7c4), pale = material(0xffdce0), roof = material(0xb95478), trim = material(0xffe6ca);
  const add = (geometry, mat, x, y, z) => { const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(x, y, z); group.add(mesh); return mesh; };

  add(new THREE.BoxGeometry(19, 7, 1.25), wall, 0, 3.5, 7);
  add(new THREE.BoxGeometry(1.25, 7, 14), wall, -8.9, 3.5, 0);
  add(new THREE.BoxGeometry(1.25, 7, 14), wall, 8.9, 3.5, 0);
  add(new THREE.BoxGeometry(8.5, 9, 8), pale, 0, 4.5, -1);
  add(new THREE.BoxGeometry(2, 3.6, .3), roof, 0, 1.8, 7.68);
  add(new THREE.BoxGeometry(20, .55, 1.55), trim, 0, 7.15, 7);

  for (let x = -8.5; x <= 8.5; x += 2.1) add(new THREE.BoxGeometry(.75, .8, 1.5), pale, x, 7.75, 7);
  for (const x of [-8.9, 8.9]) for (const z of [-6.2, 7]) {
    add(new THREE.CylinderGeometry(1.75, 2, 12, 12), wall, x, 6, z);
    add(new THREE.CylinderGeometry(2.05, 1.8, .6, 12), trim, x, 12.1, z);
    add(new THREE.ConeGeometry(2.25, 5.2, 12), roof, x, 15, z);
    add(new THREE.SphereGeometry(.26, 10, 8), trim, x, 17.75, z);
    add(new THREE.BoxGeometry(.72, 1.3, .12), material(0x8c6279, { emissive: 0x4a2439, emissiveIntensity: .35 }), x, 6.4, z + (z > 0 ? 1.82 : -1.82));
  }
  for (const x of [-2.7, 2.7]) {
    const window = add(new THREE.BoxGeometry(1.25, 1.7, .18), material(0x9fc3c4, { emissive: 0x718d91, emissiveIntensity: .38 }), x, 5.6, 3.08);
    window.position.z = 3.08;
    add(new THREE.BoxGeometry(1.7, .18, .25), trim, x, 5.6, 3.17);
    add(new THREE.BoxGeometry(.16, 2, .25), trim, x, 5.6, 3.17);
  }
}

function makePinkHouse(scene, material, x, z, scale, variant) {
  const group = new THREE.Group();
  group.position.set(x, 0, z); group.scale.setScalar(scale); scene.add(group);
  const wallColors = [0xf3b6c5, 0xf6c7b9, 0xe9adc2, 0xf4d0c2];
  const roofColors = [0xb85478, 0xc46c83, 0xa94c70];
  const wall = material(wallColors[variant % wallColors.length]);
  const roof = material(roofColors[variant % roofColors.length]);
  const cream = material(0xffe7ce);
  const glass = material(0xa7c8c6, { emissive: 0x617d7e, emissiveIntensity: .28 });
  const add = (geometry, mat, px, py, pz) => { const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(px, py, pz); group.add(mesh); return mesh; };

  add(new THREE.BoxGeometry(7, 4.2, 6), wall, 0, 2.1, 0);
  const roofMesh = add(new THREE.ConeGeometry(5.1, 3.3, 4), roof, 0, 5.65, 0);
  roofMesh.rotation.y = Math.PI / 4;
  add(new THREE.BoxGeometry(1.25, 2.2, .18), material(0x9b6372), 0, 1.1, 3.08);
  add(new THREE.SphereGeometry(.12, 8, 6), cream, .38, 1.1, 3.2);
  for (const wx of [-2.1, 2.1]) {
    add(new THREE.BoxGeometry(1.15, 1.25, .16), glass, wx, 2.65, 3.08);
    add(new THREE.BoxGeometry(1.5, .16, .22), cream, wx, 2.65, 3.18);
    add(new THREE.BoxGeometry(.14, 1.5, .22), cream, wx, 2.65, 3.18);
  }
  add(new THREE.BoxGeometry(.85, 2.5, .85), wall, 2.15, 5.35, -.9);
  add(new THREE.BoxGeometry(1.05, .28, 1.05), roof, 2.15, 6.65, -.9);
  add(new THREE.BoxGeometry(7.45, .32, 6.4), cream, 0, .16, 0);
}

function makeGroundTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#829466'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = Math.random() * 2.2 + .4;
    ctx.fillStyle = Math.random() > .5 ? 'rgba(224,213,154,.1)' : 'rgba(48,83,52,.15)';
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r, Math.random() * 3, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2.2, 1.6); tex.anisotropy = 4; return tex;
}

function makePaths(scene) {
  const stone = new THREE.DodecahedronGeometry(.52, 0);
  const stones = new THREE.InstancedMesh(stone, mat(0xb8a996, 1), 100);
  const d = new THREE.Object3D(); let n = 0;
  const put = (x, z, angle = 0) => {
    d.position.set(x + rand(-.11, .11), .045, z + rand(-.08, .08)); d.rotation.set(0, angle + rand(-.13, .13), rand(-.015, .015));
    d.scale.set(rand(.82, 1.06), rand(.065, .095), rand(.72, 1.02)); d.updateMatrix(); stones.setMatrixAt(n, d.matrix);
    stones.setColorAt(n, new Color(choose([0xbba994, 0xc6b8a5, 0xa99c8e, 0xd0bba3]))); n++;
  };
  for (let z = 16.6; z >= -13.8; z -= .94) { put(rand(-.43, .43), z); if (Math.random() > .36) put(rand(-.48, .48) + .67, z + .24); }
  for (let x = .8; x <= 11.8; x += .94) { put(x, 1.0, .08); if (Math.random() > .43) put(x, 1.68, .05); }
  for (let x = 0; x <= 3.5; x += .9) put(x, -14.3, 0);
  stones.count = n; stones.castShadow = true; stones.receiveShadow = true; scene.add(stones);
}

function makeBorder(scene, colliders) {
  const hedgeMat = mat(0x547653, 1), hedgeDark = mat(0x49694c, 1);
  for (const [x, z, sx, sz] of [[0, -17.3, 44, .75], [-11.5, 17.3, 20, .75], [11.5, 17.3, 20, .75], [-22.2, 0, .75, 34], [22.2, 0, .75, 34]]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.25, sz), hedgeMat); hedge.position.set(x, .62, z); hedge.castShadow = true; hedge.receiveShadow = true; scene.add(hedge);
    const count = Math.round((Math.abs(sx) > Math.abs(sz) ? sx : sz) / 1.6);
    for (let i = 0; i < count; i++) {
      const t = (i / Math.max(1, count - 1) - .5) * (Math.abs(sx) > Math.abs(sz) ? sx - 1 : sz - 1);
      const x0 = x + (Math.abs(sx) > Math.abs(sz) ? t : 0), z0 = z + (Math.abs(sx) > Math.abs(sz) ? 0 : t);
      for (let j = 0; j < 2; j++) {
        const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(.58, .85), 1), j ? hedgeDark : hedgeMat);
        ball.position.set(x0 + rand(-.2, .2), .75 + rand(-.05, .35), z0 + rand(-.25, .25)); ball.scale.y = .8; ball.castShadow = true; scene.add(ball);
      }
    }
  }
  // Interior white pickets leave the sightline open and keep the paths legible.
  const wood = mat(0xf2e9d8, .74), rail = mat(0xf7f0e4, .72);
  for (const side of [-1, 1]) {
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .8, .11), wood, 18);
    const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 8, 6), rail, 18);
    const m = new THREE.Object3D();
    for (let i = 0; i < 18; i++) {
      const z = -15 + i * 1.65; m.position.set(side * 20.2, .4, z); m.updateMatrix(); posts.setMatrixAt(i, m.matrix);
      m.position.y = .84; m.updateMatrix(); caps.setMatrixAt(i, m.matrix);
    }
    scene.add(posts, caps);
    for (const y of [.32, .68]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.13, .1, 28.5), rail); r.position.set(side * 20.2, y, 0); scene.add(r); }
    colliders.push({ x: side * 20.2, z: 0, box: { halfX: .12, halfZ: 14.25 } });
  }
}

function makeTrees(scene, colliders, sway) {
  const bark = mat(0x765342, 1), leafMaterials = [0x52744f, 0x66835a, 0x73895e, 0x536f59].map(c => mat(c, .95));
  const spots = [
    [-18,-14],[-14,-15],[-9,-15],[9,-15],[15,-15],[19,-12],[-19,-7],[19,-5],[-20,3],[20,3],[-19,10],[19,12],
    [-15,15],[-10,15],[10,15],[15,15],[-17,1],[18,8],[-16,-5],[17,-10]
  ];
  for (const [x0, z0] of spots) {
    let x = x0 + rand(-.45, .45), z = z0 + rand(-.4, .4);
    if (Math.hypot(x, z) < 4 || (x < 4 && z < -10 && z > -17) || Math.hypot(x - 12, z - 5) < 5) continue;
    const group = new THREE.Group(); group.position.set(x, 0, z); scene.add(group);
    const h = rand(3.7, 5.5), radius = rand(.24, .39);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(radius * .72, radius, h, 8), bark); trunk.position.y = h / 2; trunk.castShadow = true; group.add(trunk);
    for (let i = 0; i < 7; i++) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.05, 1.55), 2), choose(leafMaterials));
      const a = i * 2.4, ring = i < 6 ? rand(.55, 1) : .2;
      blob.position.set(Math.cos(a) * ring, h + (i === 6 ? 1.05 : rand(.12, .78)), Math.sin(a) * ring);
      blob.scale.set(rand(.78, 1.12), rand(.76, 1.12), rand(.78, 1.1)); blob.castShadow = true; blob.receiveShadow = true; group.add(blob);
    }
    colliders.push({ x, z, r: 1.15 });
    const phase = rand(0, 6); sway.push(t => { group.rotation.z = Math.sin(t * .65 + phase) * .012; });
  }
}

function flowerInstances(scene, points, colors, scale = 1) {
  const petalsGeo = new THREE.SphereGeometry(.105, 8, 6); petalsGeo.scale(.72, 1, .46);
  const petals = new THREE.InstancedMesh(petalsGeo, mat(0xffffff, .62), points.length * 5);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.018, .024, .34, 5), mat(0x4e7950, .95), points.length);
  const leaves = new THREE.InstancedMesh(new THREE.SphereGeometry(.095, 7, 5), mat(0x557e50, .9), points.length * 2);
  const d = new THREE.Object3D(); let pi = 0, li = 0;
  points.forEach((p, i) => {
    const [x, z, y = .33] = p;
    d.position.set(x, y * .5, z); d.rotation.set(0, rand(0, 6.28), 0); d.scale.setScalar(scale); d.updateMatrix(); stems.setMatrixAt(i, d.matrix);
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1; d.position.set(x + side * .11, y * .48 + .1, z); d.rotation.set(0, rand(0, 6.28), side * .55); d.scale.set(1.2, .45, .7); d.updateMatrix(); leaves.setMatrixAt(li, d.matrix); li++;
    }
    const color = new Color(choose(colors));
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 2 / 5 + rand(-.12, .12);
      d.position.set(x + Math.cos(a) * .092, y + (k % 2 ? .025 : 0), z + Math.sin(a) * .092);
      d.rotation.set(0, -a, Math.cos(a) * .24); d.scale.setScalar(1); d.updateMatrix(); petals.setMatrixAt(pi, d.matrix); petals.setColorAt(pi, color.clone().offsetHSL(0, 0, rand(-.045, .045))); pi++;
    }
  });
  scene.add(stems, leaves, petals); stems.castShadow = true; leaves.castShadow = true; petals.castShadow = true;
}

function makeRoseBeds(scene, colliders) {
  const border = mat(0x86715e, 1), soil = mat(0x5b5540, 1);
  const beds = [
    [-15,-10, 4.6,2.2],[-15,7.2,4.5,2.3],[15,-7.5,4.2,2.1],[15,10.5,4.2,2.2],[-7,-13.7,3.8,1.8],[8,14,4.2,1.8]
  ];
  const flowers = [];
  beds.forEach(([cx, cz, w, h]) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, .18, h), soil); base.position.set(cx, .1, cz); base.receiveShadow = true; scene.add(base);
    for (const [x,z,sx,sz] of [[cx,cz-h/2,w,.13],[cx,cz+h/2,w,.13],[cx-w/2,cz,.13,h],[cx+w/2,cz,.13,h]]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(sx,.28,sz), border); edge.position.set(x,.2,z); edge.castShadow = true; scene.add(edge);
    }
    const bushMat = mat(0x456849, .95);
    for (let i=0;i<8;i++) { const a=i*2.4; const shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(.47,1),bushMat); shrub.position.set(cx+Math.cos(a)*w*.31,.4+rand(0,.2),cz+Math.sin(a)*h*.25); shrub.scale.set(1,.75,1); shrub.castShadow=true; scene.add(shrub); }
    for(let i=0;i<18;i++) flowers.push([cx+rand(-w*.41,w*.41),cz+rand(-h*.34,h*.34),rand(.5,.85)]);
    colliders.push({ x:cx,z:cz,box:{halfX:w/2+.12,halfZ:h/2+.12} });
  });
  flowerInstances(scene, flowers, [0xa83e4e,0xc4515a,0xd5797a,0xf1d2c0,0xe6a3a1], .9);
}

function makeScatteredFlowers(scene) {
  const points=[];
  for(let cluster=0;cluster<18;cluster++){
    const cx=rand(-19,19),cz=rand(-14,14);
    if(Math.abs(cx)<4||Math.hypot(cx-12,cz-5)<5||Math.hypot(cx,cz+14)<4)continue;
    for(let i=0;i<5;i++)points.push([cx+rand(-.72,.72),cz+rand(-.62,.62),rand(.2,.38)]);
  }
  for(const [cx,cz] of [[-2.25,8.7],[2.45,10.2],[-2.35,-4.5],[2.6,-7.1],[-4.2,3.5],[4.1,7.2]])
    for(let i=0;i<7;i++)points.push([cx+rand(-.58,.58),cz+rand(-.55,.55),rand(.24,.42)]);
  flowerInstances(scene,points,[0xffdfc8,0xf8f0da,0xd98990,0xb87592,0xe8bd9a],.7);
}

function makePetals(scene, particleSystems) {
  const texture = makePetalTexture();
  const count=100, positions=new Float32Array(count*3), speeds=new Float32Array(count), phases=new Float32Array(count);
  for(let i=0;i<count;i++){positions[i*3]=rand(-20,20);positions[i*3+1]=rand(.3,5);positions[i*3+2]=rand(-16,16);speeds[i]=rand(.18,.42);phases[i]=rand(0,6.28)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({map:texture,color:0xffffff,size:.23,transparent:true,alphaTest:.06,opacity:.82,depthWrite:false,sizeAttenuation:true}));scene.add(pts);
  particleSystems.push((t,dt)=>{const p=geo.attributes.position;for(let i=0;i<count;i++){const k=i*3;p.array[k+1]-=speeds[i]*dt;p.array[k]+=Math.sin(t*.7+phases[i])*.002;p.array[k+2]+=Math.cos(t*.5+phases[i])*.001;if(p.array[k+1]<.12){p.array[k]=rand(-19,19);p.array[k+1]=rand(3.5,5.2);p.array[k+2]=rand(-15,15)}}p.needsUpdate=true;});
}

function makePetalTexture() {
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(32,30,2,32,32,28);
  gradient.addColorStop(0,'rgba(255,236,232,1)');gradient.addColorStop(.62,'rgba(244,163,176,.96)');gradient.addColorStop(1,'rgba(212,104,131,0)');
  ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(32,3);ctx.bezierCurveTo(53,16,53,42,32,61);ctx.bezierCurveTo(11,42,11,16,32,3);ctx.fill();
  const texture=new THREE.CanvasTexture(canvas);texture.encoding=THREE.sRGBEncoding;texture.needsUpdate=true;return texture;
}

function makeFountain(scene, colliders, interactables, particleSystems, waterUniforms) {
  const stone=mat(0xc8b9a8,.74),trim=mat(0xe0d1bc,.65),water=waterMaterial(0x96c8c5);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(2.38,2.52,.44,48),stone);base.position.y=.22;base.castShadow=true;base.receiveShadow=true;scene.add(base);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(2.03,.2,10,48),trim);rim.rotation.x=Math.PI/2;rim.position.y=.52;scene.add(rim);
  const basin=new THREE.Mesh(new THREE.CylinderGeometry(1.9,1.9,.12,48),water);basin.position.y=.47;scene.add(basin);
  const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.42,.58,1.28,16),stone);pillar.position.y=1.12;pillar.castShadow=true;scene.add(pillar);
  const middle=new THREE.Mesh(new THREE.CylinderGeometry(1.27,1.4,.24,40),stone);middle.position.y=1.77;middle.castShadow=true;scene.add(middle);
  const upper=new THREE.Mesh(new THREE.CylinderGeometry(.94,1.01,.18,40),trim);upper.position.y=2.18;upper.castShadow=true;scene.add(upper);
  const topWater=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.08,40),water);topWater.position.y=2.2;scene.add(topWater);
  const spout=new THREE.Mesh(new THREE.SphereGeometry(.15,16,12),mat(0xd6c4ae,.5));spout.position.y=2.48;scene.add(spout);
  createGlowSprite(scene, '#ffe1b5', 2.1, 0, .72, 0);
  waterUniforms.push(water.userData.uniforms);
  for(let i=0;i<3;i++){
    const ripple=new THREE.Mesh(new THREE.TorusGeometry(.52+i*.35,.018,5,48),new THREE.MeshBasicMaterial({color:0xd8f3e8,transparent:true,opacity:.48,depthWrite:false}));ripple.rotation.x=Math.PI/2;ripple.position.y=.56+i*.005;scene.add(ripple);
    particleSystems.push((t)=>{ripple.scale.setScalar(.76+((t*.19+i*.31)%1)*.5);ripple.material.opacity=.44-((t*.19+i*.31)%1)*.3});
  }
  const count=70, arr=new Float32Array(count*3), phases=new Float32Array(count);
  for(let i=0;i<count;i++){arr[i*3]=rand(-.6,.6);arr[i*3+1]=rand(.6,2.5);arr[i*3+2]=rand(-.6,.6);phases[i]=rand(0,6.28)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(arr,3));
  const spray=new THREE.Points(geo,new THREE.PointsMaterial({color:0xeaf8e8,size:.055,transparent:true,opacity:.8,depthWrite:false}));spray.position.y=.52;scene.add(spray);
  particleSystems.push((t,dt)=>{const a=geo.attributes.position;for(let i=0;i<count;i++){const k=i*3;a.array[k+1]-=dt*(.7+Math.sin(t*2+phases[i])*.15);if(a.array[k+1]<0){a.array[k+1]=rand(1.5,2.4);const ang=rand(0,6.28),r=rand(0,.55);a.array[k]=Math.cos(ang)*r;a.array[k+2]=Math.sin(ang)*r}}a.needsUpdate=true;});
  interactables.push({id:'fountain',name:'Fonte central',x:0,z:0,r:3.82,message:'O barulhinho da água deixa tudo mais tranquilo. Que bom estar aqui com você.'});
  colliders.push({x:0,z:0,r:2.82});
}

function waterMaterial(color) {
  const uniforms={time:{value:0},base:{value:new Color(color)}};
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:true,uniforms,
    vertexShader:'varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform float time;uniform vec3 base;varying vec2 vUv;varying vec3 vWorld;void main(){float a=sin(vUv.x*39.+time*1.7+sin(vUv.y*27.+time)*.8);float b=sin(vUv.y*55.-time*1.1+cos(vUv.x*22.+time*.7));float glint=pow(max(0.,a*b),5.)*.36;float wave=.035*sin(vUv.x*18.+time)*sin(vUv.y*15.-time*.8);vec3 c=base+vec3(glint*.8,glint,.02+wave);gl_FragColor=vec4(c,.86);}' });
  material.userData.uniforms=uniforms;return material;
}

function makePond(scene, colliders, interactables, waterUniforms) {
  const cx=12,cz=5,rx=4.1,rz=2.75;
  const bank=new THREE.Mesh(new THREE.CircleGeometry(1,56),mat(0x8d9b79,1));bank.rotation.x=-Math.PI/2;bank.position.set(cx,.025,cz);bank.scale.set(rx+ .55,rz+.5,1);scene.add(bank);
  const water=waterMaterial(0x6da9a8),surface=new THREE.Mesh(new THREE.CircleGeometry(1,56),water);surface.rotation.x=-Math.PI/2;surface.position.set(cx,.09,cz);surface.scale.set(rx,rz,1);scene.add(surface);waterUniforms.push(water.userData.uniforms);
  const rockMat=[0x9c9883,0xb0a58d,0x858d7c].map(c=>mat(c,1));
  for(let i=0;i<34;i++){
    const a=i/34*Math.PI*2,r=rand(.96,1.08),size=rand(.23,.47),x=cx+Math.cos(a)*rx*r,z=cz+Math.sin(a)*rz*r;
    const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(size,0),choose(rockMat));rock.position.set(x,.12,z);rock.scale.y=rand(.45,.85);rock.castShadow=true;scene.add(rock);
    colliders.push({x,z,r:size*.9});
  }
  // Reeds and floating water lilies mark the bank while leaving a small crossing clear.
  for(let i=0;i<9;i++){const a=rand(0,6.28),x=cx+Math.cos(a)*rx*.92,z=cz+Math.sin(a)*rz*.92;if(z>6.7&&x>9&&x<14)continue;
    for(let j=0;j<3;j++){const reed=new THREE.Mesh(new THREE.CylinderGeometry(.018,.025,rand(.5,.95),5),mat(0x617e53));reed.position.set(x+rand(-.2,.2),.34,z+rand(-.2,.2));reed.rotation.z=rand(-.18,.18);scene.add(reed)} }
  for(const [x,z] of [[10.2,4.4],[13.6,5.8]]){const lily=new THREE.Mesh(new THREE.CircleGeometry(.32,12),mat(0x69845b,.8,{side:THREE.DoubleSide}));lily.rotation.x=-Math.PI/2;lily.position.set(x,.14,z);scene.add(lily);const bloom=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),mat(0xe8c8b5));bloom.position.set(x,.25,z);bloom.scale.y=.65;scene.add(bloom)}
  makeBridge(scene,colliders);
  colliders.push({x:cx,z:cz,r:2.1,rx,rz,bridge:{halfWidth:.78,zMin:2.0,zMax:8.0}});
  interactables.push({id:'lake',name:'Lago das lembranças',x:8.1,z:5,r:2.1,message:'As águas guardam os segredos mais bonitos. Este fica só entre nós.'});
}

function makeBridge(scene, colliders) {
  const x=12,z=5;const wood=mat(0x9b6d4e,.85),rail=mat(0xb28461,.83);
  const deck=new THREE.Mesh(new THREE.BoxGeometry(1.18,.12,5.55),wood);deck.position.set(x,.12,z);deck.castShadow=true;deck.receiveShadow=true;scene.add(deck);
  for(let i=0;i<8;i++){const plank=new THREE.Mesh(new THREE.BoxGeometry(1.28,.05,.5),mat(i%2?0xa97955:0x906447,.9));plank.position.set(x,.21,z-2.4+i*.69);plank.castShadow=true;scene.add(plank)}
  for(const side of [-1,1]){for(const dz of [-2.55,2.55]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.72,8),rail);post.position.set(x+side*.67,.56,z+dz);post.castShadow=true;scene.add(post)}const bar=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,5.2,8),rail);bar.rotation.x=Math.PI/2;bar.position.set(x+side*.67,.8,z);scene.add(bar);colliders.push({x:x+side*.67,z,box:{halfX:.08,halfZ:2.62}})}
}

function makeGazebo(scene, colliders, interactables, sway) {
  const x=0,z=-13.1;const white=mat(0xf0e6d6,.78),trim=mat(0xe2d1bc,.62),roofMat=mat(0x9a7770,.88);
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(3.1,3.18,.26,10),trim);floor.position.set(x,.13,z);floor.castShadow=true;floor.receiveShadow=true;scene.add(floor);
  makeGazeboAltar(scene, x, z);
  colliders.push({ x, z, box: { halfX: 1.34, halfZ: .16 } });
  const waitingFigure = new THREE.Group();
  const figureX = x - 1.85;
  waitingFigure.position.set(figureX, .26, z);
  waitingFigure.visible = false;
  scene.add(waitingFigure);
  const figureCollider = { x: figureX, z, r: .4, open: true };
  colliders.push(figureCollider);
  const revealRingMaterial = new THREE.MeshBasicMaterial({ color: 0xf4bfd0, transparent: true, opacity: .55, depthWrite: false });
  const revealRing = new THREE.Mesh(new THREE.TorusGeometry(.68, .035, 8, 48), revealRingMaterial);
  revealRing.rotation.x = -Math.PI / 2; revealRing.position.set(figureX, .29, z); revealRing.visible = false; scene.add(revealRing);
  const revealLight = new THREE.PointLight(0xffb9ca, 0, 7, 2); revealLight.position.set(figureX, 1.4, z); scene.add(revealLight);
  const gate = new THREE.Group(); gate.position.set(x,0,z+2.43); scene.add(gate);
  const gateBar=new THREE.Mesh(new THREE.BoxGeometry(1.75,.13,.12),trim);gateBar.position.y=1.05;gateBar.castShadow=true;gate.add(gateBar);
  for(const gx of [-.78,.78]){const pin=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),trim);pin.position.set(gx,1.05,0);gate.add(pin)}
  const gateCollider={x,z:z+2.43,box:{halfX:.95,halfZ:.2},open:false};colliders.push(gateCollider);
  let revealStarted = false, revealTime = 0;
  const ready = loadCharacterModel(`${import.meta.env.BASE_URL}models/man-in-black-suit.glb`, 2.2).then(model => {
    model.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
    waitingFigure.add(model);
  }).catch(error => {
    console.warn('O modelo de Guilherme não carregou; usando uma silhueta de reserva.', error);
    waitingFigure.add(makeSuitFallback());
  }).then(() => {
    const nameplate = makeFinaleNameplate();
    nameplate.position.set(0, 2.35, 0);
    nameplate.material.opacity = 0;
    waitingFigure.userData.nameplate = nameplate;
    waitingFigure.add(nameplate);
  });
  sway.push((time, delta) => {
    if (!revealStarted) return;
    revealTime += delta;
    const progress = Math.min(revealTime / 1.65, 1);
    const ease = progress * progress * (3 - 2 * progress);
    waitingFigure.scale.setScalar(.78 + .22 * ease);
    waitingFigure.position.y = progress<1 ? .26 + .48 * (1 - ease) : .26 + Math.sin(time*1.35)*.018;
    waitingFigure.rotation.y = Math.sin(time*.48)*.025;
    const label = waitingFigure.userData.nameplate;
    if (label) label.material.opacity = Math.min(1, progress * 1.65);
    revealRing.scale.setScalar(.42 + progress * 1.45);
    revealRing.material.opacity = .55 * (1 - progress);
    revealLight.intensity = .25 + Math.sin(progress * Math.PI) * 1.8;
    if (progress >= 1) revealRing.visible = false;
  });
  const postGeo=new THREE.CylinderGeometry(.12,.16,3.15,10);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    if (i === 2) continue; // Keep the entrance facing the main path clear.
    const px=x+Math.cos(a)*2.45,pz=z+Math.sin(a)*2.45;const post=new THREE.Mesh(postGeo,white);post.position.set(px,1.78,pz);post.castShadow=true;scene.add(post);colliders.push({x:px,z:pz,r:.32});
    const rose=new THREE.Mesh(new THREE.TorusGeometry(.2,.055,6,12),mat([0xad4552,0xb96870][i%2],.8));rose.position.set(px,1.15,pz);rose.rotation.y=a;scene.add(rose);}
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.25,2.95,1.12,8,1),roofMat);top.position.set(x,3.8,z);top.castShadow=true;scene.add(top);
  const cap=new THREE.Mesh(new THREE.ConeGeometry(.5,.8,8),trim);cap.position.set(x,4.73,z);cap.castShadow=true;scene.add(cap);
  const ring=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,.16,8),trim);ring.position.set(x,3.2,z);ring.castShadow=true;scene.add(ring);
  const warm=new THREE.PointLight(0xffc68e,1.1,9,2);warm.position.set(x,2.75,z);scene.add(warm);
  interactables.push({id:'gazebo',name:'Gazebo secreto',x,z,r:3.45,message:'O caminho até aqui está quase pronto. Continue explorando o jardim.'});
  const gift = new THREE.Group(); gift.position.set(x + .95, .28, z + 1.1); gift.visible=false; scene.add(gift);
  const giftCollider = { x: gift.position.x, z: gift.position.z, r: .43, open: true };
  colliders.push(giftCollider);
  const boxMat=mat(0x9f3156,.45,{metalness:.16}), goldMat=mat(0xe1bd79,.32,{metalness:.55});
  const box=new THREE.Mesh(new THREE.BoxGeometry(.62,.48,.55),boxMat);box.castShadow=true;gift.add(box);
  const band=new THREE.Mesh(new THREE.BoxGeometry(.12,.5,.57),goldMat);band.position.y=.02;gift.add(band);
  const lid=new THREE.Mesh(new THREE.BoxGeometry(.72,.12,.65),boxMat);lid.position.y=.3;lid.castShadow=true;gift.add(lid);
  for(const side of [-1,1]){const bow=new THREE.Mesh(new THREE.TorusGeometry(.12,.035,7,14),goldMat);bow.position.set(side*.09,.4,0);bow.rotation.y=side*.3;gift.add(bow)}
  const giftPrompt=makeGiftPrompt();giftPrompt.position.set(0,1.32,0);gift.add(giftPrompt);
  const giftGlow=createGlowSprite(scene,'#ffd98d',1.15,gift.position.x,.92,gift.position.z);giftGlow.visible=false;
  interactables.push({id:'gift',name:'Caixa de presente',x:gift.position.x,z:gift.position.z,r:1.8,done:true,object:gift,glow:giftGlow,collider:giftCollider,message:'Uma pequena surpresa espera por você.'});
  return { ready, unlock: () => { gateCollider.open=true;gate.visible=false; }, reset: () => { gateCollider.open=false;gate.visible=true;waitingFigure.visible=false;figureCollider.open=true;revealStarted=false;revealTime=0;revealLight.intensity=0;revealRing.visible=false; }, reveal: () => {
    waitingFigure.visible = true;
    figureCollider.open = false;
    waitingFigure.scale.setScalar(.78);
    waitingFigure.position.y = .74;
    waitingFigure.userData.nameplate?.material && (waitingFigure.userData.nameplate.material.opacity = 0);
    revealRing.visible = true; revealRing.scale.setScalar(.42); revealRing.material.opacity = .55;
    revealStarted = true; revealTime = 0;
  } };
}

function makeFinaleEffects(scene, particleSystems) {
  let active=false;
  const positions=new Float32Array(72*3),speed=new Float32Array(72),phase=new Float32Array(72);
  for(let i=0;i<72;i++){positions[i*3]=rand(-3.8,3.8);positions[i*3+1]=rand(.7,5.5);positions[i*3+2]=rand(-17,-8);speed[i]=rand(.3,.85);phase[i]=rand(0,6.28)}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const petals=new THREE.Points(geometry,new THREE.PointsMaterial({map:makePetalTexture(),color:0xffffff,size:.29,transparent:true,alphaTest:.06,opacity:.9,depthWrite:false,sizeAttenuation:true}));petals.visible=false;scene.add(petals);
  const light=new THREE.PointLight(0xffc98d,0,17,2);light.position.set(0,3,-13);scene.add(light);
  particleSystems.push((time,delta)=>{
    if(!active)return;petals.visible=true;light.intensity=2.2+Math.sin(time*1.8)*.3;
    const a=geometry.attributes.position;
    for(let i=0;i<speed.length;i++){const k=i*3;a.array[k+1]-=speed[i]*delta;a.array[k]+=Math.sin(time+phase[i])*.003;if(a.array[k+1]<.12){a.array[k]=rand(-3.8,3.8);a.array[k+1]=rand(3.8,5.8);a.array[k+2]=rand(-17,-8)}}
    a.needsUpdate=true;
  });
  return {activate(){active=true;},reset(){active=false;petals.visible=false;light.intensity=0;}};
}

function makeAdventureDetails(scene, colliders, interactables) {
  const wood=mat(0x684936,.83), ivory=mat(0xf3e4d0,.72), gold=mat(0xd4ad72,.42,{metalness:.35});
  // Entry arch and a readable welcome plaque anchor the playable garden entrance.
  for(const x of [-2.1,2.1]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.14,.19,3.15,10),wood);post.position.set(x,1.57,16.1);post.castShadow=true;scene.add(post);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),gold);cap.position.set(x,3.2,16.1);scene.add(cap);
    colliders.push({x,z:16.1,r:.25});
  }
  const lintel=new THREE.Mesh(new THREE.BoxGeometry(4.45,.22,.3),wood);lintel.position.set(0,3.12,16.1);lintel.castShadow=true;scene.add(lintel);
  const sign=new THREE.Group(); sign.position.set(0,0,13.7); scene.add(sign);
  colliders.push({x:0,z:13.7,box:{halfX:.9,halfZ:.1}});
  const board=new THREE.Mesh(new THREE.BoxGeometry(1.8,.82,.13),wood);board.position.y=1.45;board.castShadow=true;sign.add(board);
  const plaque=new THREE.Mesh(new THREE.BoxGeometry(1.48,.51,.035),ivory);plaque.position.set(0,1.46,.08);sign.add(plaque);
  const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=180;
  const ctx=labelCanvas.getContext('2d');ctx.fillStyle='#714e43';ctx.textAlign='center';ctx.font='bold 36px Georgia';ctx.fillText('BEM-VINDO AO JARDIM',256,79);ctx.font='italic 28px Georgia';ctx.fillText('um passeio sem pressa',256,127);
  const labelTex=new THREE.CanvasTexture(labelCanvas);labelTex.encoding=THREE.sRGBEncoding;
  const label=new THREE.Mesh(new THREE.PlaneGeometry(1.35,.48),new THREE.MeshBasicMaterial({map:labelTex,transparent:true}));label.position.set(0,1.46,.105);sign.add(label);
  for(const x of [-.42,.42]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.05,.065,.85,8),wood);leg.position.set(x,.43,0);sign.add(leg)}
  interactables.push({id:'entry',name:'Placa de boas-vindas',x:0,z:13.7,r:2.5,message:'Bem-vindo ao jardim. Há algumas pequenas descobertas pelo caminho.'});

  // A compact rose maze with two openings, readable sightlines and safe turnarounds.
  const hedge=mat(0x456b4c,.95), hedgeLight=mat(0x638255,.95);
  const segments=[
    [7.3,-12.2,4.6,.72],[14.4,-12.2,4.6,.72],[7.3,-5.9,4.6,.72],[14.4,-5.9,4.6,.72],
    [4.95,-9.05,.72,5.3],[16.75,-9.05,.72,5.3],[10.85,-9.05,.62,3.65]
  ];
  segments.forEach(([x,z,w,d],i)=>{
    const wall=new THREE.Mesh(new THREE.BoxGeometry(w,1.48,d),i%2?hedge:hedgeLight);wall.position.set(x,.74,z);wall.castShadow=true;wall.receiveShadow=true;scene.add(wall);
    colliders.push({x,z,box:{halfX:w/2+.12,halfZ:d/2+.12}});
    const roseMat=mat(i%2?0xc35c72:0xe4a4a4,.68);
    for(const side of [-1,1]){const bloom=new THREE.Mesh(new THREE.SphereGeometry(.12,8,7),roseMat);bloom.position.set(x+side*Math.min(w,d)*.34,1.16,z);bloom.scale.set(1,.72,1);scene.add(bloom)}
  });
  interactables.push({id:'maze',name:'Labirinto de rosas',x:10.95,z:-9.05,r:2.4,message:'Entre pelas aberturas e procure um brilho dourado entre as roseiras.'});
  for(const [id,name,x,z] of [['star-a','Estrela dourada',5.3,-7.5],['keepsake','Caixinha antiga',13.8,-7.2]]){
    const g=new THREE.Group();g.position.set(x,.85,z);scene.add(g);
    const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.18),gold);gem.castShadow=true;g.add(gem);
    colliders.push({x,z,r:.28});
    createGlowSprite(scene,'#ffe3a1',.8,x,.9,z);
    interactables.push({id,name,x,z,r:1.25,message:'Você encontrou uma lembrança escondida no jardim.'});
  }
  const note=new THREE.Group();note.position.set(16.8,.3,6.3);scene.add(note);
  colliders.push({x:16.8,z:6.3,r:.38});
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.25,.3,.18,10),wood);base.position.y=.1;note.add(base);
  const paper=new THREE.Mesh(new THREE.BoxGeometry(.48,.04,.34),ivory);paper.position.y=.24;paper.rotation.y=.3;note.add(paper);
  const seal=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),mat(0x9f3156,.55));seal.position.set(0,.29,.02);note.add(seal);
  createGlowSprite(scene,'#ffe3a1',.9,16.8,.8,6.3);
  interactables.push({id:'lake-letter',name:'Carta junto ao lago',x:16.8,z:6.3,r:1.9,message:'Uma carta ficou protegida junto à margem.'});
}

function makeFinaleNameplate() {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(82, 53, 63, .9)'; ctx.strokeStyle = '#f3d398'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(736, 8); ctx.arcTo(760, 8, 760, 32, 24); ctx.lineTo(760, 128); ctx.arcTo(760, 152, 736, 152, 24); ctx.lineTo(32, 152); ctx.arcTo(8, 152, 8, 128, 24); ctx.lineTo(8, 32); ctx.arcTo(8, 8, 32, 8, 24); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff2dc'; ctx.font = '600 39px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, .35)'; ctx.shadowBlur = 5; ctx.fillText('GUILHERME BURILLE', 384, 80, 680);
  const texture = new THREE.CanvasTexture(canvas); texture.encoding = THREE.sRGBEncoding; texture.needsUpdate = true;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
  sprite.scale.set(2.85, .59, 1);
  return sprite;
}

function makeGiftPrompt() {
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='rgba(61,35,47,.88)';ctx.strokeStyle='#e8c680';ctx.lineWidth=4;
  ctx.beginPath();ctx.roundRect(8,8,624,112,28);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff2dc';ctx.font='600 42px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('ABRA O PRESENTE',320,64,580);
  const texture=new THREE.CanvasTexture(canvas);texture.encoding=THREE.sRGBEncoding;texture.needsUpdate=true;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
  sprite.scale.set(1.45,.29,1);
  return sprite;
}

function makeGazeboAltar(scene, x, z) {
  const stone = mat(0xf0dfd1, .68), rose = mat(0xc87989, .58), gold = mat(0xd5ad70, .48, { metalness: .35 });
  const add = (geometry, material, px, py, pz) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(px, py, pz); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };

  add(new THREE.CylinderGeometry(.92, 1.02, .2, 12), gold, x, .34, z);
  add(new THREE.BoxGeometry(.68, .72, .62), rose, x, .78, z);
  add(new THREE.BoxGeometry(1.45, .18, 1.05), stone, x, 1.22, z);
  add(new THREE.BoxGeometry(2.65, 1.08, .16), stone, x, 1.92, z - .02);
  add(new THREE.BoxGeometry(2.42, .88, .025), gold, x, 1.92, z + .075);

  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 280;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c88d67'; ctx.font = '28px Georgia, serif'; ctx.fillText('UM JARDIM FEITO PARA', 384, 35);
  ctx.fillStyle = '#8f3d5b'; ctx.font = '600 94px Georgia, serif'; ctx.fillText('MARIANA', 384, 112);
  ctx.fillStyle = '#9a6870'; ctx.font = 'italic 27px Georgia, serif'; ctx.fillText('Guilherme Burille', 384, 195, 650);
  ctx.strokeStyle = '#c88d67'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(150, 244); ctx.lineTo(618, 244); ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas); texture.encoding = THREE.sRGBEncoding; texture.needsUpdate = true;
  const lettering = new THREE.Mesh(new THREE.PlaneGeometry(2.25, .82), new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
  lettering.position.set(x, 1.92, z + .096); scene.add(lettering);

  for (const side of [-1, 1]) {
    const sx = x + side * 1.35;
    add(new THREE.CylinderGeometry(.1, .13, .38, 10), stone, sx, 1.42, z + .15);
    const flame = add(new THREE.SphereGeometry(.09, 10, 8), mat(0xffd59a, .3, { emissive: 0xffa94f, emissiveIntensity: 1.1 }), sx, 1.68, z + .15);
    flame.scale.set(.7, 1.5, .7);
    const light = new THREE.PointLight(0xffc887, .34, 3, 2); light.position.copy(flame.position); scene.add(light);
    addAltarBloom(scene, x + side * .72, 1.38, z + .22, side < 0 ? 0xd97991 : 0xe4a0a5);
  }
  add(new THREE.TorusGeometry(.22, .03, 8, 32), gold, x, 2.56, z + .09);
}

function addAltarBloom(scene, x, y, z, color) {
  const petalMat = mat(color, .58), centerMat = mat(0xf2d48c, .42, { emissive: 0xd89e55, emissiveIntensity: .16 });
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(.11, 9, 7), petalMat);
    petal.position.set(x + Math.cos(a) * .11, y + Math.sin(a) * .1, z); petal.scale.set(.8, 1, .48); scene.add(petal);
  }
  const center = new THREE.Mesh(new THREE.SphereGeometry(.065, 8, 6), centerMat);
  center.position.set(x, y, z + .015); scene.add(center);
}

function makeBenches(scene, colliders, interactables) {
  const wood=mat(0x8a6046,.88),dark=mat(0x654936,.9);
  const specs=[{x:-7,z:2,rot:Math.PI/2},{x:7,z:-4,rot:-Math.PI/2}];
  specs.forEach((b,i)=>{
    const group=new THREE.Group();group.position.set(b.x,0,b.z);group.rotation.y=b.rot;scene.add(group);
    for(let k=0;k<4;k++){const seat=new THREE.Mesh(new THREE.BoxGeometry(1.65,.13,.18),wood);seat.position.set(0,.66,-.25+k*.18);seat.castShadow=true;group.add(seat)}
    for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.13,.66,.72),dark);leg.position.set(side*.62,.34,.05);leg.castShadow=true;group.add(leg);const back=new THREE.Mesh(new THREE.BoxGeometry(1.65,.14,.16),wood);back.position.set(0,1.13,-.42);back.castShadow=true;group.add(back);}
    colliders.push({x:b.x,z:b.z,r:1.1});
    interactables.push({id:`bench-${i}`,name:'Banco de madeira',x:b.x,z:b.z,rotation:b.rot,r:1.6,message:'Pode descansar um pouquinho. O jardim espera por nós.'});
  });
}

function makeLanterns(scene, colliders, particleSystems) {
  const dark=mat(0x5b5148,.78),glass=new THREE.MeshStandardMaterial({color:0xffdfa7,emissive:0xffbd77,emissiveIntensity:1.05,roughness:.3});
  const glows=[];let finale=false;
  const spots=[[-3,8],[3,8],[-3,-6],[3,-6],[-6,1],[6,1],[-4.2,-10.3],[4.2,-10.3]];
  spots.forEach(([x,z],i)=>{
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.065,.09,1.95,8),dark);pole.position.set(x,.98,z);pole.castShadow=true;scene.add(pole);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.42),dark);cap.position.set(x,2.05,z);scene.add(cap);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),glass);bulb.position.set(x,1.85,z);scene.add(bulb);
    createGlowSprite(scene, '#ffd59a', .86, x, 1.88, z);
    const glow=new THREE.PointLight(0xffc887,.3,4,2);glow.position.set(x,1.8,z);scene.add(glow);glows.push(glow);
    if(i%2===0){const halo=new THREE.Mesh(new THREE.SphereGeometry(.28,8,6),new THREE.MeshBasicMaterial({color:0xffd7a0,transparent:true,opacity:.1,depthWrite:false}));halo.position.copy(bulb.position);scene.add(halo)}
    colliders.push({x,z,r:.28});
  });
  particleSystems.push((time,delta)=>{const target=finale?1.0:.3,emissiveTarget=finale?1.6:1.05;for(const light of glows)light.intensity+=(target-light.intensity)*Math.min(1,delta*1.8);glass.emissiveIntensity+=(emissiveTarget-glass.emissiveIntensity)*Math.min(1,delta*1.6);});
  return {setFinale(value){finale=!!value;}};
}

function makeSpecialRose(scene, colliders, interactables) {
  const x=13.2,z=-9.1;
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.65,7),mat(0x52764e));stem.position.set(x,.57,z);stem.castShadow=true;scene.add(stem);
  for(let i=0;i<5;i++){const angle=i*Math.PI*2/5;const petal=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),mat(i%2?0xc99c67:0xe5c483,.52,{emissive:0x8e6333,emissiveIntensity:.08}));petal.position.set(x+Math.cos(angle)*.13,.97,z+Math.sin(angle)*.13);petal.scale.set(.72,1,.45);petal.castShadow=true;scene.add(petal)}
  const center=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),mat(0xffe4a4,.35,{emissive:0xffcf78,emissiveIntensity:.3}));center.position.set(x,1,z);scene.add(center);
  colliders.push({x,z,r:.3});
  createGlowSprite(scene, '#ffe5a6', 1.45, x, 1.04, z);
  interactables.push({id:'rose',name:'Rosa especial',x,z,r:3.15,message:'Uma rosa para você. Vou guardar com muito carinho.'});
}

function makeButterflies(scene, sway) {
  const palette=[0xd68182,0xd7a8bd,0xe2bd80];
  for(let i=0;i<9;i++){
    const group=new THREE.Group();scene.add(group);const color=mat(palette[i%3],.45,{side:THREE.DoubleSide,emissive:palette[i%3],emissiveIntensity:.08});
    const wingGeo=new THREE.SphereGeometry(.13,8,6);wingGeo.scale(1,.55,.16);
    const left=new THREE.Mesh(wingGeo,color),right=new THREE.Mesh(wingGeo,color);left.position.x=-.12;right.position.x=.12;group.add(left,right);
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.18,5),mat(0x54493f));body.rotation.z=Math.PI/2;group.add(body);
    const phase=rand(0,6.28),cx=rand(-14,14),cz=rand(-10,11),radius=rand(.7,2.4);
    sway.push(t=>{const a=t*.34+phase;group.position.set(cx+Math.sin(a)*radius,1.15+Math.sin(t*1.6+phase)*.38,cz+Math.cos(a)*radius);left.rotation.y=Math.sin(t*14+phase)*.75;right.rotation.y=-left.rotation.y;});
  }
}

function makeFireflies(scene, particleSystems) {
  const count=85, positions=new Float32Array(count*3), phases=new Float32Array(count);
  for(let i=0;i<count;i++){positions[i*3]=rand(-19,19);positions[i*3+1]=rand(.35,2.3);positions[i*3+2]=rand(-15,15);phases[i]=rand(0,6.28)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const points=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffe1a0,size:.105,transparent:true,opacity:.78,depthWrite:false}));scene.add(points);
  particleSystems.push((t)=>{points.material.opacity=.55+Math.sin(t*2.5)*.2;const a=geo.attributes.position;for(let i=0;i<count;i++)a.array[i*3+1]+=(Math.sin(t+phases[i])*.0008);a.needsUpdate=true;});
}

function makeMissionWaypoint(scene) {
  const targets=[
    {x:0,y:2.05,z:13.7},
    {x:0,y:2.85,z:0},
    {x:13.2,y:1.75,z:-9.1},
    {x:10.95,y:2.15,z:-9.05},
    {x:16.8,y:1.45,z:6.3},
    {x:0,y:2.1,z:-10.67},
    {x:.95,y:1.48,z:-12}
  ];
  const marker=new THREE.Group();
  const gold=new THREE.MeshStandardMaterial({color:0xffd889,emissive:0x9a5525,emissiveIntensity:.8,roughness:.32,metalness:.22});
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.48,8),gold);stem.position.y=.53;marker.add(stem);
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.2,.32,4),gold);tip.rotation.z=Math.PI;tip.position.y=.13;marker.add(tip);
  const glint=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),new THREE.MeshBasicMaterial({color:0xfff2c8}));glint.position.y=.85;marker.add(glint);
  marker.visible=false;scene.add(marker);
  let target=null;
  return {
    setStage(stage){target=Number.isInteger(stage)&&stage>=0&&stage<targets.length?targets[stage]:null;marker.visible=!!target;if(target)marker.position.set(target.x,target.y,target.z);},
    update(time){if(target&&marker.visible)marker.position.y=target.y+Math.sin(time*1.7)*.075;}
  };
}
