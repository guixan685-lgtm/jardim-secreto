const THREE = window.THREE;

export function createGlowSprite(scene, color, size, x, y, z) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#fff0ca');
  gradient.addColorStop(.16, color);
  gradient.addColorStop(1, 'rgba(255,238,208,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: 0xffffff, transparent: true, opacity: .42, depthWrite: false, blending: THREE.AdditiveBlending }));
  sprite.position.set(x, y, z); sprite.scale.setScalar(size); scene.add(sprite); return sprite;
}
