import * as THREE from 'three';

// The house board as a dollhouse cross-section: each room an open box facing you, floors stacked,
// the garden beside it. Mint discs are clues found in a room, ink blocks are clues still hidden there,
// and each suspect is a pawn standing where the known facts put them. Everything drawn comes from
// the server's case view; this file knows nothing about any story.
//
// Renders on demand (on change, drag or tween), never in a loop, so an idle board costs nothing.

export interface SceneRoom {
  key: string;
  name: string;
  floor: number;
  col: number;
  outside: boolean;
  found: number;
  hidden: number;
}

export interface ScenePiece {
  slug: string;
  name: string;
  room: string | null;
  color: string;
}

export interface SceneState {
  rooms: SceneRoom[];
  pieces: ScenePiece[];
  selected: string | null;
}

export interface HouseScene {
  update(state: SceneState): void;
  dispose(): void;
}

const W = 4; // room width
const H = 3; // storey height
const D = 3.4; // room depth
const SLAB = 0.28;
const WALL = 0.18;

const css = (el: Element, name: string, fallback: string) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

// Three flat bands of light: cel shading, not realistic lighting.
let toonRamp: THREE.DataTexture | null = null;
function ramp() {
  if (!toonRamp) {
    toonRamp = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    toonRamp.minFilter = THREE.NearestFilter;
    toonRamp.magFilter = THREE.NearestFilter;
    toonRamp.generateMipmaps = false;
    toonRamp.needsUpdate = true;
  }
  return toonRamp;
}

const OUTLINE = 0.07; // world units of ink around every shape

/** A toon shaded shape with a thick ink outline (an inverted hull: a slightly larger copy, back faces only, in ink). */
function outlined(geometry: THREE.BufferGeometry, fill: THREE.Color, ink: THREE.Color) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshToonMaterial({ color: fill, gradientMap: ramp() }));
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  const hull = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide }));
  hull.scale.set(1 + (2 * OUTLINE) / Math.max(size.x, 0.01), 1 + (2 * OUTLINE) / Math.max(size.y, 0.01), 1 + (2 * OUTLINE) / Math.max(size.z, 0.01));
  const center = geometry.boundingBox!.getCenter(new THREE.Vector3());
  // Scale about the shape's own centre, not the geometry origin.
  hull.position.set(center.x * (1 - hull.scale.x), center.y * (1 - hull.scale.y), center.z * (1 - hull.scale.z));
  group.add(hull, mesh);
  return { group, mesh };
}

export function createHouseScene(container: HTMLElement, opts: { onSelect(room: string | null): void; reducedMotion: boolean }): HouseScene {
  // Colours come from the tokens; the fallbacks only matter if a token is missing.
  const tone = (name: string, fallback: string) => new THREE.Color(css(container, name, fallback));
  const ink = tone('--ink', '#1a1423');
  const surface = tone('--cream', '#fff3d6');
  const found = tone('--gold', '#f6b627');
  const accent = tone('--gold', '#f6b627');
  const wallTone = tone('--sky', '#8fb3ff');
  const gardenTone = tone('--lime', '#9fd36b');
  const roofTone = tone('--red-ink', '#b52f1e');
  const floorTones = [tone('--cream', '#fff3d6'), tone('--mint', '#a8e6c4'), tone('--lilac', '#b8a2e0'), tone('--sticky', '#ffe27a'), tone('--sky', '#8fb3ff')];

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const labelLayer = document.createElement('div');
  labelLayer.setAttribute('aria-hidden', 'true');
  labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
  container.appendChild(labelLayer);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-4, 10, 8);
  scene.add(sun);

  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  const board = new THREE.Group();
  scene.add(board);

  let state: SceneState = { rooms: [], pieces: [], selected: null };
  let yaw = -0.32;
  const roomGroups = new Map<string, { group: THREE.Group; hit: THREE.Mesh; floor: THREE.Mesh; center: THREE.Vector3; anchor: THREE.Vector3 }>();
  const pawns = new Map<string, { group: THREE.Group; target: THREE.Vector3; label: HTMLDivElement }>();
  const roomLabels = new Map<string, HTMLDivElement>();
  let frame = 0;
  let tweening = false;

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  function clearRooms() {
    for (const { group } of roomGroups.values()) board.remove(group);
    roomGroups.clear();
    for (const el of roomLabels.values()) el.remove();
    roomLabels.clear();
  }

  function buildRooms() {
    clearRooms();
    const cols = state.rooms.filter((r) => !r.outside).map((r) => r.col);
    const minCol = Math.min(...cols, 0);
    const maxCol = Math.max(...cols, 0);
    const floors = Math.max(...state.rooms.map((r) => r.floor), 0) + 1;

    for (const room of state.rooms) {
      const group = new THREE.Group();
      const x = room.col * W + (room.outside ? -0.6 : 0);
      const y = room.floor * H;
      group.position.set(x, y, 0);

      const slabGeo = track(new THREE.BoxGeometry(W - 0.1, SLAB, D));
      const floorTone = room.outside ? gardenTone : floorTones[(room.floor * 3 + room.col + 3) % floorTones.length];
      const slab = outlined(slabGeo, floorTone, ink);
      slab.mesh.userData.base = floorTone;
      slab.group.position.y = SLAB / 2;
      group.add(slab.group);

      if (!room.outside) {
        const back = outlined(track(new THREE.BoxGeometry(W - 0.1, H - SLAB, WALL)), wallTone, ink);
        back.group.position.set(0, SLAB + (H - SLAB) / 2, -D / 2 + WALL / 2);
        const side = outlined(track(new THREE.BoxGeometry(WALL, H - SLAB, D)), wallTone, ink);
        side.group.position.set(-W / 2 + WALL / 2 + 0.05, SLAB + (H - SLAB) / 2, 0);
        group.add(back.group, side.group);
        if (room.col === maxCol) {
          const right = outlined(track(new THREE.BoxGeometry(WALL, H - SLAB, D)), wallTone, ink);
          right.group.position.set(W / 2 - WALL / 2 - 0.05, SLAB + (H - SLAB) / 2, 0);
          group.add(right.group);
        }
      } else {
        // A low hedge along the back of the garden.
        const hedge = outlined(track(new THREE.BoxGeometry(W - 0.4, 0.7, 0.5)), tone('--leaf', '#2f7d2b'), ink);
        hedge.group.position.set(0, SLAB + 0.35, -D / 2 + 0.35);
        group.add(hedge.group);
      }

      // Clue tokens: mint discs for found, ink blocks for hidden, laid out in a little grid.
      const tokens: ('found' | 'hidden')[] = [...Array(room.found).fill('found'), ...Array(room.hidden).fill('hidden')];
      tokens.slice(0, 12).forEach((kind, i) => {
        const cx = -1.15 + (i % 4) * 0.62;
        const cz = 0.65 - Math.floor(i / 4) * 0.62;
        const geo = kind === 'found' ? track(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24)) : track(new THREE.BoxGeometry(0.34, 0.34, 0.34));
        const token = outlined(geo, kind === 'found' ? found : ink, ink);
        token.group.position.set(cx, SLAB + (kind === 'found' ? 0.07 : 0.17), cz);
        group.add(token.group);
      });

      const hit = new THREE.Mesh(track(new THREE.BoxGeometry(W, H, D)), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = H / 2;
      hit.userData.room = room.key;
      group.add(hit);

      board.add(group);
      roomGroups.set(room.key, {
        group,
        hit,
        floor: slab.mesh,
        center: new THREE.Vector3(x, y + SLAB, 0),
        anchor: new THREE.Vector3(x, y + H - 0.35, D / 2),
      });

      const label = document.createElement('div');
      label.style.cssText =
        'position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;font:400 15px/1.1 var(--font-display);color:var(--ink);background:var(--cream);border:3px solid var(--ink);border-radius:10px;padding:3px 9px;box-shadow:0 3px 0 var(--ink)';
      labelLayer.appendChild(label);
      roomLabels.set(room.key, label);
    }

    // A roof over the house: a prism spanning the indoor columns.
    const houseWidth = (maxCol - minCol + 1) * W;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-houseWidth / 2 - 0.4, 0);
    roofShape.lineTo(houseWidth / 2 + 0.4, 0);
    roofShape.lineTo(0, 2.1);
    roofShape.closePath();
    const roofGeo = track(new THREE.ExtrudeGeometry(roofShape, { depth: D, bevelEnabled: false }));
    const roof = outlined(roofGeo, roofTone, ink);
    roof.group.position.set(((minCol + maxCol) / 2) * W, floors * H, -D / 2);
    const roofKey = '__roof';
    const old = board.getObjectByName(roofKey);
    if (old) board.remove(old);
    roof.group.name = roofKey;
    board.add(roof.group);

    board.position.set(-((minCol + maxCol) / 2) * W + 0.9, -(floors * H) / 2, 0);
  }

  function makePawn(color: string) {
    const c = new THREE.Color(color);
    const group = new THREE.Group();
    const base = outlined(track(new THREE.CylinderGeometry(0.32, 0.4, 0.18, 24)), c, ink);
    base.group.position.y = 0.09;
    const body = outlined(track(new THREE.CylinderGeometry(0.16, 0.3, 0.8, 24)), c, ink);
    body.group.position.y = 0.58;
    const head = outlined(track(new THREE.SphereGeometry(0.26, 24, 16)), c, ink);
    head.group.position.y = 1.18;
    group.add(base.group, body.group, head.group);
    return group;
  }

  function pawnTarget(roomKey: string | null, index: number): THREE.Vector3 | null {
    const room = roomKey ? roomGroups.get(roomKey) : null;
    if (!room) return null;
    const sameRoom = state.pieces.filter((p) => p.room === roomKey);
    const slot = sameRoom.findIndex((p) => p.slug === state.pieces[index].slug);
    return room.center.clone().add(new THREE.Vector3(1.25 - slot * 0.75, 0, -0.55 + (slot % 2) * 0.35));
  }

  function syncPawns() {
    const seen = new Set<string>();
    state.pieces.forEach((piece, index) => {
      seen.add(piece.slug);
      let pawn = pawns.get(piece.slug);
      if (!pawn) {
        const group = makePawn(piece.color);
        board.add(group);
        const label = document.createElement('div');
        label.style.cssText = `position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;font:800 13px/1.2 var(--font-sans);color:var(--ink);background:var(--paper);border:3px solid var(--ink);border-left:12px solid ${piece.color};border-radius:999px;padding:2px 9px`;
        label.textContent = piece.name;
        labelLayer.appendChild(label);
        pawn = { group, target: new THREE.Vector3(), label };
        pawns.set(piece.slug, pawn);
        const start = pawnTarget(piece.room, index);
        if (start) group.position.copy(start);
      }
      const target = pawnTarget(piece.room, index);
      pawn.group.visible = !!target;
      pawn.label.style.display = target ? 'block' : 'none';
      if (target) pawn.target.copy(target);
      if (opts.reducedMotion && target) pawn.group.position.copy(target);
    });
    for (const [slug, pawn] of pawns) {
      if (!seen.has(slug)) {
        board.remove(pawn.group);
        pawn.label.remove();
        pawns.delete(slug);
      }
    }
  }

  function syncSelection() {
    for (const [key, room] of roomGroups) {
      const selected = key === state.selected;
      const r = state.rooms.find((x) => x.key === key);
      (room.floor.material as THREE.MeshToonMaterial).color.copy(selected ? accent : (room.floor.userData.base as THREE.Color));
      const label = roomLabels.get(key);
      if (label && r) {
        label.textContent = r.name;
        label.style.background = selected ? 'var(--gold)' : 'var(--cream)';
      }
    }
  }

  function layout() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    const box = new THREE.Box3().setFromObject(board);
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x / (w / h), size.y) * 0.62 + 1.2;
    camera.left = (-span * w) / h;
    camera.right = (span * w) / h;
    camera.top = span;
    camera.bottom = -span;
    camera.updateProjectionMatrix();
  }

  function placeLabels() {
    const { clientWidth: w, clientHeight: h } = container;
    const project = (v: THREE.Vector3, el: HTMLElement) => {
      const p = v.clone().applyMatrix4(board.matrixWorld).project(camera);
      el.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px) translate(-50%, -100%)`;
    };
    for (const [key, room] of roomGroups) {
      const el = roomLabels.get(key);
      if (el) project(room.anchor, el);
    }
    for (const pawn of pawns.values()) {
      if (pawn.group.visible) project(pawn.group.position.clone().add(new THREE.Vector3(0, 1.75, 0)), pawn.label);
    }
  }

  function render() {
    frame = 0;
    board.rotation.y = yaw;
    camera.position.set(0, 6, 30);
    camera.lookAt(0, 0, 0);
    board.updateMatrixWorld(true);
    // Tween pawns toward their targets.
    let moving = false;
    for (const pawn of pawns.values()) {
      const d = pawn.target.clone().sub(pawn.group.position);
      if (d.lengthSq() > 0.0004) {
        pawn.group.position.add(d.multiplyScalar(0.18));
        moving = true;
      } else pawn.group.position.copy(pawn.target);
    }
    renderer.render(scene, camera);
    placeLabels();
    tweening = moving;
    if (moving) request();
  }

  const request = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  // Drag to turn the house a little; a tap picks a room.
  let down: { x: number; y: number; yaw: number } | null = null;
  const raycaster = new THREE.Raycaster();
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY, yaw };
  };
  const onMove = (e: PointerEvent) => {
    if (!down || e.pointerType === 'touch') return; // touch scrolls the page; turning is for mouse and pen
    yaw = Math.max(-0.75, Math.min(0.75, down.yaw + (e.clientX - down.x) * 0.006));
    request();
  };
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...roomGroups.values()].map((r) => r.hit));
    const room = (hits[0]?.object.userData.room as string | undefined) ?? null;
    opts.onSelect(room === state.selected ? null : room);
  };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const resize = new ResizeObserver(() => {
    layout();
    request();
  });
  resize.observe(container);

  let roomsSignature = '';
  return {
    update(next) {
      state = next;
      const signature = JSON.stringify(next.rooms);
      if (signature !== roomsSignature) {
        roomsSignature = signature;
        buildRooms();
        layout();
      }
      syncPawns();
      syncSelection();
      if (!tweening) request();
    },
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m?.dispose();
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      labelLayer.remove();
    },
  };
}
