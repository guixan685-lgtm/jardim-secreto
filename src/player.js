const THREE = window.THREE;
const { Vector3, Color } = THREE;

export async function createPlayer(scene, modelUrl = `${import.meta.env.BASE_URL}models/personagem-de-princesa-de-fantasia.glb`) {
  const root = new THREE.Group(); root.position.set(0, 0, 15.5); scene.add(root);
  let figure;
  try { figure = await loadCharacterModel(modelUrl); }
  catch (error) { console.warn('O modelo de Mariana não carregou; usando personagem de reserva.', error); figure = makeFallback(); }
  root.add(figure);
  figure.position.y = .12;
  figure.traverse?.(object => { if (object.isMesh) { object.castShadow = false; object.receiveShadow = true; } });

  let walk = 0, idle = 0, facing = root.rotation.y;
  let seated = null;
  const restingPose = makeSittingPose();
  restingPose.visible = false;
  root.add(restingPose);
  return {
    root,
    resetToEntry() { root.position.set(0, 0, 15.5); root.rotation.y=0; this.stand(); },
    update(direction, speed, delta, colliders, isRunning) {
      const moving = direction.lengthSq() > .01;
      if (moving && seated) this.stand();
      if (moving) {
        const move = direction.clone().normalize().multiplyScalar(speed * delta);
        let x = root.position.x + move.x, z = root.position.z + move.z;
        x = THREE.MathUtils.clamp(x, -21.25, 21.25); z = THREE.MathUtils.clamp(z, -16.25, 16.25);
        for (const c of colliders) {
          if(c.open) continue;
          const dx = x - c.x, dz = z - c.z;
          if (c.box) {
            const minX=c.x-c.box.halfX,maxX=c.x+c.box.halfX,minZ=c.z-c.box.halfZ,maxZ=c.z+c.box.halfZ;
            const qx=THREE.MathUtils.clamp(x,minX,maxX),qz=THREE.MathUtils.clamp(z,minZ,maxZ),ox=x-qx,oz=z-qz,d=Math.hypot(ox,oz),radius=.4;
            if(d<radius){
              if(d>.0001){x=qx+ox/d*radius;z=qz+oz/d*radius;}
              else {const sides=[[Math.abs(x-minX),minX-radius,z,0],[Math.abs(maxX-x),maxX+radius,z,0],[Math.abs(z-minZ),x,minZ-radius,1],[Math.abs(maxZ-z),x,maxZ+radius,1]].sort((a,b)=>a[0]-b[0]);if(sides[0][3]){x=sides[0][1];z=sides[0][2]}else{x=sides[0][1];z=sides[0][2]}}
            }
          } else if (c.rx && c.rz) {
            const inBridge = c.bridge && Math.abs(dx) < c.bridge.halfWidth && z > c.bridge.zMin && z < c.bridge.zMax;
            const normalized = (dx / (c.rx + .38)) ** 2 + (dz / (c.rz + .38)) ** 2;
            if (!inBridge && normalized < 1) {
              const angle = Math.atan2(dz / (c.rz + .38), dx / (c.rx + .38));
              x = c.x + Math.cos(angle) * (c.rx + .4); z = c.z + Math.sin(angle) * (c.rz + .4);
            }
          } else {
            const min = (c.r || 1) + .38, distance = Math.hypot(dx, dz);
            if (distance < min) { const safe = distance || .001; x = c.x + dx / safe * min; z = c.z + dz / safe * min; }
          }
        }
        root.position.x = THREE.MathUtils.clamp(x, -21.25, 21.25);
        root.position.z = THREE.MathUtils.clamp(z, -16.25, 16.25);
        facing = Math.atan2(direction.x, direction.z);
        walk += delta * (isRunning ? 11 : 7);
      }
      const turn = Math.atan2(Math.sin(facing - root.rotation.y), Math.cos(facing - root.rotation.y));
      root.rotation.y += turn * Math.min(1, delta * 9);
      idle += delta;
      const bob = moving ? Math.abs(Math.sin(walk)) * (isRunning ? .065 : .04) : Math.sin(idle * 1.4) * .009;
      figure.position.y = .12 + bob;
      figure.rotation.z = moving ? Math.sin(walk * .5) * .018 : Math.sin(idle * .65) * .008;
      if (figure.userData.fallback) {
        figure.userData.legs[0].rotation.x = moving ? Math.sin(walk) * .35 : 0;
        figure.userData.legs[1].rotation.x = moving ? -Math.sin(walk) * .35 : 0;
      }
    },
    toggleSit(place) {
      if (seated) { this.stand(); return false; }
      seated = place;
      root.position.set(place.x, 0, place.z);
      root.rotation.y = (place.rotation || 0) + Math.PI;
      figure.visible = false; restingPose.visible = true;
      return true;
    },
    stand() { seated = null; restingPose.visible = false; figure.visible = true; }
  };
}

function makeSittingPose() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1c9b2, roughness: .8 });
  const dress = new THREE.MeshStandardMaterial({ color: 0xd98ba8, roughness: .78, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe7c37b, metalness: .25, roughness: .5 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x49322f, roughness: .78 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x694a50, roughness: .62 });
  const add = (geometry, material, x, y, z) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x,y,z); mesh.castShadow = true; group.add(mesh); return mesh; };
  const bodice = new THREE.MeshStandardMaterial({color:0xe79fba,roughness:.72});
  add(new THREE.CylinderGeometry(.24,.48,.62,16),dress,0,.66,0).scale.z=.82;
  const torso=add(new THREE.SphereGeometry(.3,14,12),bodice,0,1.12,0);torso.scale.set(.86,1.08,.66);
  add(new THREE.BoxGeometry(.065,.34,.045),gold,0,1.06,.205);
  add(new THREE.SphereGeometry(.215,16,12),skin,0,1.64,0);
  add(new THREE.SphereGeometry(.235,14,10,0,Math.PI*2,0,Math.PI*.68),hair,0,1.7,-.025);
  add(new THREE.TorusGeometry(.16,.022,8,24),gold,0,1.83,0).scale.set(1,.45,1);
  const eyes=new THREE.MeshStandardMaterial({color:0x34885c,roughness:.35});
  for(const side of [-1,1])add(new THREE.SphereGeometry(.025,8,6),eyes,side*.075,1.66,.19);
  for(const side of [-1,1]){
    const arm=add(new THREE.CylinderGeometry(.045,.055,.43,8),bodice,side*.24,1.03,.1);arm.rotation.z=side*.42;
    add(new THREE.SphereGeometry(.065,8,6),skin,side*.2,.72,.31);
    const thigh=add(new THREE.CylinderGeometry(.075,.085,.55,8),dress,side*.14,.57,.3);thigh.rotation.x=Math.PI/2;
    add(new THREE.CylinderGeometry(.052,.06,.32,8),skin,side*.14,.3,.62);
    add(new THREE.BoxGeometry(.16,.09,.25),shoe,side*.14,.07,.74);
  }
  return group;
}

export async function loadCharacterModel(url, targetHeight = 2.48) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Não foi possível buscar o GLB (${response.status}).`);
  const glb = await response.arrayBuffer();
  const { json, binary } = parseContainer(glb);
  const primitive = json.meshes?.[0]?.primitives?.[0];
  if (!primitive) throw new Error('O GLB não possui uma malha compatível.');
  const geometry = new THREE.BufferGeometry();
  const position = accessor(json, binary, primitive.attributes.POSITION);
  const normal = accessor(json, binary, primitive.attributes.NORMAL);
  const uv = accessor(json, binary, primitive.attributes.TEXCOORD_0);
  const indices = accessor(json, binary, primitive.indices);
  geometry.setAttribute('position', new THREE.BufferAttribute(position.array, position.itemSize));
  if (normal) geometry.setAttribute('normal', new THREE.BufferAttribute(normal.array, normal.itemSize));
  if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv.array, uv.itemSize));
  if (indices) geometry.setIndex(new THREE.BufferAttribute(indices.array, 1));
  if (!normal) geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const pbr = json.materials?.[primitive.material]?.pbrMetallicRoughness || {};
  const imageView = json.images?.[json.textures?.[pbr.baseColorTexture?.index]?.source]?.bufferView;
  const appearance=url.includes('man-in-black')?'guilherme':'mariana';
  const map = imageView == null ? null : await imageFromView(json, binary, imageView, true, appearance, geometry.attributes.position, geometry.attributes.uv, geometry.index);
  const normalView = json.images?.[json.textures?.[json.materials?.[primitive.material]?.normalTexture?.index]?.source]?.bufferView;
  const normalMap = normalView == null ? null : await imageFromView(json, binary, normalView, false);
  const material = new THREE.MeshStandardMaterial({
    color: new Color(0xffffff), map, normalMap, roughness: .7, metalness: .08,
    side: json.materials?.[primitive.material]?.doubleSided ? THREE.DoubleSide : THREE.FrontSide
  });
  const mesh = new THREE.Mesh(geometry, material);
  const bounds = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
  const center = bounds.getCenter(new Vector3()), height = bounds.max.y - bounds.min.y;
  const fit = targetHeight / Math.max(height, .001);
  const model = new THREE.Group();
  const fitted = new THREE.Group(); fitted.add(mesh); fitted.scale.setScalar(fit);
  fitted.position.set(-center.x * fit, -bounds.min.y * fit, -center.z * fit);
  model.add(fitted);
  return model;
}

function parseContainer(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Arquivo GLB inválido.');
  let offset = 12, json = null, binary = null;
  while (offset + 8 <= arrayBuffer.byteLength) {
    const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true); offset += 8;
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, offset, length)).replace(/\0+$/g, '').trim());
    if (type === 0x004e4942) binary = arrayBuffer.slice(offset, offset + length);
    offset += length;
  }
  if (!json || !binary) throw new Error('O GLB está sem os dados de malha.');
  return { json, binary };
}

function accessor(json, binary, index) {
  if (index == null) return null;
  const a = json.accessors[index], view = json.bufferViews[a.bufferView];
  const Type = ({ 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array })[a.componentType];
  if (!Type) throw new Error(`Tipo de accessor GLB não suportado: ${a.componentType}`);
  const size = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 })[a.type];
  const byteOffset = (view.byteOffset || 0) + (a.byteOffset || 0);
  const array = new Type(binary.slice(byteOffset, byteOffset + a.count * size * Type.BYTES_PER_ELEMENT));
  return { array, itemSize: size };
}

async function imageFromView(json, binary, viewIndex, isColor, appearance = null, positions = null, uvs = null, index = null) {
  const view = json.bufferViews[viewIndex], bytes = binary.slice(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  const type = json.images.find(image => image.bufferView === viewIndex)?.mimeType || 'image/jpeg';
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  try {
    const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url; });
    let source=image;
    if(isColor&&appearance&&positions&&uvs)source=styleCharacterTexture(image,appearance,positions,uvs,index);
    const texture = new THREE.Texture(source); texture.flipY = false; texture.encoding = isColor ? THREE.sRGBEncoding : THREE.LinearEncoding; texture.needsUpdate = true; texture.anisotropy = 4; return texture;
  } finally { URL.revokeObjectURL(url); }
}

function styleCharacterTexture(image, appearance, positions, uvs, index) {
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth||image.width;canvas.height=image.naturalHeight||image.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
  const width=canvas.width,height=canvas.height,source=ctx.getImageData(0,0,width,height),maskScale=.5,maskWidth=Math.ceil(width*maskScale),maskHeight=Math.ceil(height*maskScale),hair=document.createElement('canvas'),eyes=document.createElement('canvas');
  for(const mask of [hair,eyes]){mask.width=maskWidth;mask.height=maskHeight;}
  const hairCtx=hair.getContext('2d'),eyeCtx=eyes.getContext('2d');hairCtx.fillStyle=eyeCtx.fillStyle='#fff';
  const hairPath=()=>hairCtx,eyePath=()=>eyeCtx;
  hairCtx.beginPath();eyeCtx.beginPath();
  const count=index?index.count:positions.count, vertex=i=>index?index.getX(i):i;
  for(let i=0;i+2<count;i+=3){
    const ia=vertex(i),ib=vertex(i+1),ic=vertex(i+2),y=(positions.getY(ia)+positions.getY(ib)+positions.getY(ic))/3,z=(positions.getZ(ia)+positions.getZ(ib)+positions.getZ(ic))/3,x=(positions.getX(ia)+positions.getX(ib)+positions.getX(ic))/3;
    const uvA={x:uvs.getX(ia),y:uvs.getY(ia)},uvB={x:uvs.getX(ib),y:uvs.getY(ib)},uvC={x:uvs.getX(ic),y:uvs.getY(ic)};
    const pathTriangle=(target,a,b,c)=>{target.moveTo(a.x*maskWidth,a.y*maskHeight);target.lineTo(b.x*maskWidth,b.y*maskHeight);target.lineTo(c.x*maskWidth,c.y*maskHeight);target.closePath();};
    if(appearance==='guilherme' ? (y>.68&&(z<.025||y>.88)) : ((y>.72&&z<.04)||(y>.47&&y<.74&&z<-.22&&Math.abs(x)>.16)))pathTriangle(hairPath(),uvA,uvB,uvC);
    if(y>.64&&y<.84&&z>.07&&Math.abs(x)<.22)pathTriangle(eyePath(),uvA,uvB,uvC);
  }
  hairCtx.fill();eyeCtx.fill();
  const hairMask=hairCtx.getImageData(0,0,width,height).data,eyeMask=eyeCtx.getImageData(0,0,width,height).data,pixels=source.data;
  for(let p=0;p<pixels.length;p+=4){
    const pixel=p>>2,mx=Math.floor((pixel%width)*maskScale),my=Math.floor(Math.floor(pixel/width)*maskScale),maskPixel=(my*maskWidth+mx)*4+3;
    const r=pixels[p],g=pixels[p+1],b=pixels[p+2],luma=(r+g+b)/3;
    if(hairMask[maskPixel]>100){
      const dark=luma<150, pink=r>g*1.13&&b>g*1.08;
      if(appearance==='guilherme'&&dark){const shade=Math.max(.52,Math.min(1.12,luma/105)),highlight=(Math.sin((p/4%width)*.035+Math.floor(p/4/width)*.008)>.82);pixels[p]=Math.min(255,(highlight?245:211)*shade);pixels[p+1]=Math.min(255,(highlight?219:174)*shade);pixels[p+2]=Math.min(255,(highlight?150:91)*shade);}
      if(appearance==='mariana'&&pink){const shade=Math.max(.55,Math.min(1.15,luma/150)),highlight=(Math.sin((p/4%width)*.028+Math.floor(p/4/width)*.011)>.86);pixels[p]=Math.min(255,(highlight?181:76)*shade);pixels[p+1]=Math.min(255,(highlight?133:47)*shade);pixels[p+2]=Math.min(255,(highlight?78:42)*shade);}
    }
    if(eyeMask[maskPixel]>80){
      const blue=b>r*1.18&&b>g*1.04&&b-g>10;
      const brown=appearance==='guilherme'&&r>g*1.08&&g>b*1.01&&luma<122;
      if(blue||brown){const light=Math.max(.48,Math.min(1.3,luma/110));pixels[p]=Math.round(44*light);pixels[p+1]=Math.round(153*light);pixels[p+2]=Math.round(91*light);}
    }
  }
  ctx.putImageData(source,0,0);return canvas;
}

function makeFallback() {
  const group = new THREE.Group(); group.userData.fallback = true;
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2cdb8, roughness: .8 });
  const dress = new THREE.MeshStandardMaterial({ color: 0xd98ba8, roughness: .8, side: THREE.DoubleSide });
  const hair = new THREE.MeshStandardMaterial({ color: 0x49322f, roughness: .82 });
  const highlight = new THREE.MeshStandardMaterial({ color: 0xb9845a, roughness: .7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe4c27b, metalness: .35, roughness: .38 });
  const eyes = new THREE.MeshStandardMaterial({ color: 0x34885c, roughness: .35 });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(.2, .52, 1.25, 18, 1, true), dress); cone.position.y = .72; group.add(cone);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.24, 16, 12), skin); head.position.y = 1.7; head.castShadow = true; group.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * .57), hair); cap.position.set(0, 1.76, -.035); group.add(cap);
  const tiara = new THREE.Mesh(new THREE.TorusGeometry(.16,.022,8,24),gold);tiara.position.set(0,1.91,.005);tiara.scale.set(1,.45,1);group.add(tiara);
  for(const side of [-1,1]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6),eyes);eye.position.set(side*.075,1.7,.205);group.add(eye);
    const lock=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),highlight);lock.position.set(side*.2,1.35,-.1);lock.scale.set(1,3.8,1);group.add(lock);
    const earring=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6),gold);earring.position.set(side*.205,1.65,.01);group.add(earring);
  }
  const legs = [-.12,.12].map(x => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.055,.06,.58,8),skin);leg.position.set(x,.25,0);group.add(leg);return leg; });
  group.userData.legs = legs; return group;
}

export function makeSuitFallback() {
  const group = new THREE.Group(); group.userData.fallback = true;
  const suit = new THREE.MeshStandardMaterial({ color: 0x17161b, roughness: .68 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xf3e9df, roughness: .78 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd8ae96, roughness: .82 });
  const hair = new THREE.MeshStandardMaterial({ color: 0xd1aa58, roughness: .72 });
  const eyes = new THREE.MeshStandardMaterial({ color: 0x34885c, roughness: .35 });
  const add = (g,m,x,y,z) => { const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;group.add(o);return o; };
  add(new THREE.BoxGeometry(.54,.76,.3),suit,0,1.2,0);
  add(new THREE.BoxGeometry(.18,.68,.13),shirt,0,1.19,.18);
  add(new THREE.BoxGeometry(.07,.44,.08),suit,0,1.1,.255);
  const legs=[-1,1].map(s=>add(new THREE.CylinderGeometry(.12,.105,.76,10),suit,s*.15,.39,0));
  for(const s of [-1,1]) add(new THREE.CylinderGeometry(.09,.12,.68,10),suit,s*.36,1.22,0).rotation.z=s*-.12;
  add(new THREE.SphereGeometry(.22,16,12),skin,0,1.82,0);
  add(new THREE.SphereGeometry(.23,16,10,0,Math.PI*2,0,Math.PI*.56),hair,0,1.9,-.015);
  for(const side of [-1,1])add(new THREE.SphereGeometry(.025,8,6),eyes,side*.075,1.84,.19);
  group.userData.legs=legs;
  return group;
}
