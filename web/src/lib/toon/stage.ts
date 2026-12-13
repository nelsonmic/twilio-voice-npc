import * as THREE from 'three';
import type { CharacterLook } from '@mystery-inc/shared';
import { characterDataUrl, type Expression } from './draw';

export interface ToonStage {
  show(look: CharacterLook, expression: Expression, cue: string): void;
  dispose(): void;
}

const ASPECT = 200 / 222;

/** One character on an orthographic stage. Textures are drawn by `draw.ts`, so the look matches the stills. */
export function createToonStage(container: HTMLElement): ToonStage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-ASPECT / 2, ASPECT / 2, 0.5, -0.5, 0.1, 10);
  camera.position.z = 2;
  const material = new THREE.MeshBasicMaterial({ transparent: true });
  // Pivot at the bottom so the nod rocks from the shoulders.
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(ASPECT, 1), material);
  plane.position.y = 0.5;
  const pivot = new THREE.Group();
  pivot.position.y = -0.5;
  pivot.add(plane);
  scene.add(pivot);

  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.Texture>();
  const texture = (look: CharacterLook, expression: Expression, blink: boolean) => {
    const key = `${JSON.stringify(look)}|${expression}|${blink}`;
    let t = cache.get(key);
    if (!t) {
      t = loader.load(characterDataUrl(look, { expression, blink, id: blink ? 'b' : 'o' }), () => request());
      t.colorSpace = THREE.SRGBColorSpace;
      cache.set(key, t);
    }
    return t;
  };

  let current: { look: CharacterLook; expression: Expression; cue: string } | null = null;
  let frame = 0;
  let nodUntil = 0;
  let blinkUntil = 0;
  let nextBlink = performance.now() + 2500;
  let timer = 0;

  const size = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const view = w / h;
    // Fit the drawing inside the box.
    if (view > ASPECT) {
      camera.left = -view / 2;
      camera.right = view / 2;
      camera.top = 0.5;
      camera.bottom = -0.5;
    } else {
      const k = ASPECT / view;
      camera.left = -ASPECT / 2;
      camera.right = ASPECT / 2;
      camera.top = 0.5 * k;
      camera.bottom = -0.5 * k;
    }
    camera.updateProjectionMatrix();
  };

  function render() {
    frame = 0;
    if (!current) return;
    const now = performance.now();
    const blinking = now < blinkUntil;
    material.map = texture(current.look, current.expression, blinking);
    material.needsUpdate = true;
    // Nod: a small rock and settle over 500ms.
    const t = Math.max(0, nodUntil - now) / 500;
    pivot.rotation.z = Math.sin(t * Math.PI * 2) * 0.03 * t;
    pivot.position.y = -0.5 - Math.sin(t * Math.PI) * 0.012;
    renderer.render(scene, camera);
    if (now < nodUntil || blinking) request();
  }
  const request = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  // Blink every few seconds while the tab is visible.
  const tick = () => {
    if (document.visibilityState === 'visible' && performance.now() >= nextBlink) {
      blinkUntil = performance.now() + 130;
      nextBlink = performance.now() + 2800 + Math.random() * 3200;
      request();
    }
  };
  timer = window.setInterval(tick, 400);

  const resize = new ResizeObserver(() => {
    size();
    request();
  });
  resize.observe(container);
  size();

  return {
    show(look, expression, cue) {
      const changed = !current || current.cue !== cue;
      current = { look, expression, cue };
      // Warm the blink texture so the first blink doesn't flash.
      texture(look, expression, true);
      if (changed) nodUntil = performance.now() + 500;
      request();
    },
    dispose() {
      window.clearInterval(timer);
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      cache.forEach((t) => t.dispose());
      material.dispose();
      plane.geometry.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
