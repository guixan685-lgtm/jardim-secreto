const THREE = window.THREE;

export function createCamera(camera, canvas) {
  let yaw = 0;
  let pitch = 0.27;
  let distance = 6.6;
  let dragging = false;
  let previousX = 0, previousY = 0;
  let pointerId = null;
  let cinematicFocus = null, cinematicDistance = 6.6;

  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.clientX < 150 && event.clientY > innerHeight - 160) return;
    dragging = true; pointerId = event.pointerId; previousX = event.clientX; previousY = event.clientY;
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging || event.pointerId !== pointerId) return;
    const dx = event.clientX - previousX, dy = event.clientY - previousY;
    previousX = event.clientX; previousY = event.clientY;
    yaw -= dx * .006;
    pitch = THREE.MathUtils.clamp(pitch + dy * .003, -.08, .58);
  });
  const release = event => { if (event.pointerId === pointerId) { dragging = false; pointerId = null; } };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', event => { distance = THREE.MathUtils.clamp(distance + event.deltaY * .004, 4.5, 9.2); }, { passive: true });

  return {
    get yaw() { return yaw; },
    update(target, delta, colliders = []) {
      const focus = (cinematicFocus || target).clone().add(new THREE.Vector3(0, 1.32, 0));
      const cameraDistance = cinematicFocus ? cinematicDistance : distance;
      const horizontal = cameraDistance * Math.cos(pitch);
      const desired = new THREE.Vector3(focus.x + Math.sin(yaw) * horizontal, focus.y + Math.sin(pitch) * cameraDistance + .5, focus.z + Math.cos(yaw) * horizontal);
      const ray=desired.clone().sub(focus),lengthSq=ray.lengthSq();
      for(const c of colliders){
        if(c.open)continue;
        const t=THREE.MathUtils.clamp(new THREE.Vector3(c.x,focus.y,c.z).sub(focus).dot(ray)/lengthSq,0,1),px=focus.x+ray.x*t,pz=focus.z+ray.z*t;
        let blocked=false,clearance=0;
        if(c.box){const dx=Math.max(Math.abs(px-c.x)-c.box.halfX,0),dz=Math.max(Math.abs(pz-c.z)-c.box.halfZ,0);blocked=dx*dx+dz*dz<.32*.32;clearance=.38;}
        else {const radius=c.rx&&c.rz?Math.min(c.rx,c.rz):c.r||0;blocked=Math.hypot(px-c.x,pz-c.z)<radius+.32;clearance=radius+.35;}
        if(blocked&&t>0&&t<1){const safe=Math.max(.18,t-clearance/Math.sqrt(lengthSq));desired.copy(focus).addScaledVector(ray,safe);}
      }
      const ease = 1 - Math.exp(-7 * delta);
      camera.position.lerp(desired, ease); camera.lookAt(focus);
    },
    cinematic(position, requestedDistance = 5.4) { cinematicFocus = position.clone(); cinematicDistance = requestedDistance; },
    clearCinematic() { cinematicFocus = null; }
  };
}
