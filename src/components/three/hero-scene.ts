import type * as THREE_NS from "three";

type ThreeModule = typeof THREE_NS;
type RoomEnvironmentCtor =
  typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment;

/* ---------- palette (mirrors the --pp-* CSS tokens) ---------- */
const INK = 0x0a0a0a;
const GRAY_DARK = 0x404040;
const GRAY_FAR = 0xc4c4c4;
const WHITE = 0xffffff;
// The red accent appears on the "weakness found" nodes and nowhere else.
const ALERT_RED = 0xdc2626;

/* ---------- scan story timing (seconds) ---------- */
const LOOP = 8; // one full cycle
const SWEEP = 3.4; // the light plane travels top -> bottom
const RED_HOLD = 1.7; // how long a node stays red before it is fixed
const CHECK_SHOW = 1.4; // how long the check mark stays visible

const MAX_TILT = (5 * Math.PI) / 180; // mouse parallax, up to ~5 degrees

/** Deterministic pseudo-random number in [0, 1). */
const hash = (x: number, y: number, z: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

const smoothstep = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * The homepage hero scene: a dark polyhedron inside a wireframe network.
 * Every 8 seconds a light plane scans it top to bottom; 3–4 network nodes
 * light up red (weaknesses found), then turn back and show a check (fixed).
 *
 * Returns a cleanup function.
 */
export function buildHeroScene(
  THREE: ThreeModule,
  RoomEnvironment: RoomEnvironmentCtor,
  mount: HTMLDivElement,
  onReady: () => void
): () => void {
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- disposal bookkeeping ---------- */
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;";
  mount.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = track(new THREE.PMREMGenerator(renderer));
  const room = new RoomEnvironment();
  scene.environment = track(pmrem.fromScene(room, 0.04).texture);
  room.dispose();
  scene.environmentIntensity = 0.32;
  // fog lightens far debris; it starts just behind the core so the core stays crisp
  const fog = new THREE.Fog(WHITE, 10.5, 20);
  scene.fog = fog;

  const FOV = 34;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const lookTarget = new THREE.Vector3(0, 0, 0);
  // how much of the scene must stay in frame (world units around the centre)
  const FRAME_RADIUS = 3.05;

  /* ---------- textures ---------- */
  const canvasTexture = (size: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    if (g) draw(g);
    const tex = track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const dotTex = canvasTexture(64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.45, "rgba(255,255,255,0.85)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
  // check mark badge: black circle, white tick
  const checkTex = canvasTexture(128, (g) => {
    g.fillStyle = "#0a0a0a";
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 13;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(38, 66);
    g.lineTo(56, 84);
    g.lineTo(91, 46);
    g.stroke();
  });
  // soft-edged horizontal light plane
  const planeTex = canvasTexture(256, (g) => {
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(10,10,10,0.10)");
    grd.addColorStop(0.75, "rgba(10,10,10,0.07)");
    grd.addColorStop(0.96, "rgba(10,10,10,0.16)");
    grd.addColorStop(1, "rgba(10,10,10,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
  });

  /* ---------- lights ---------- */
  scene.add(new THREE.AmbientLight(WHITE, 0.5));
  const key = new THREE.SpotLight(WHITE, 160, 30, Math.PI / 5, 0.6, 1.6);
  key.position.set(0, 7, 3);
  key.target.position.set(0, 0, 0);
  scene.add(key, key.target);
  const rim = new THREE.PointLight(WHITE, 20, 16, 2);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(WHITE, 0.55);
  fill.position.set(5, 2, 6);
  scene.add(fill);

  /* ---------- world (tilts toward the cursor) ---------- */
  const world = new THREE.Group();
  scene.add(world);

  /* ====================================================================== */
  /*  Core polyhedron                                                        */
  /* ====================================================================== */
  const coreR = 0.95;
  const core = new THREE.Group();
  world.add(core);

  const crystalGeo = track(new THREE.IcosahedronGeometry(coreR, 0));
  const crystal = new THREE.Mesh(
    crystalGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1a1a1a,
        metalness: 0.9,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        flatShading: true,
      })
    )
  );
  core.add(crystal);
  crystal.add(
    new THREE.LineSegments(
      track(new THREE.EdgesGeometry(crystalGeo)),
      track(new THREE.LineBasicMaterial({ color: GRAY_DARK, transparent: true, opacity: 0.6 }))
    )
  );
  const coreLight = new THREE.PointLight(WHITE, 8, 7, 2);
  core.add(coreLight);

  /* ====================================================================== */
  /*  Wireframe network                                                      */
  /* ====================================================================== */
  const network = new THREE.Group();
  core.add(network);
  const nodeCount = 44;
  const shellR = coreR * 1.95;
  const nodes: THREE_NS.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < nodeCount; i++) {
    const y = 1 - (i / (nodeCount - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const jitter = 0.92 + hash(i, 1, 2) * 0.16;
    nodes.push(
      new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(shellR * jitter)
    );
  }
  network.add(
    new THREE.Points(
      track(new THREE.BufferGeometry().setFromPoints(nodes)),
      track(
        new THREE.PointsMaterial({
          color: GRAY_DARK,
          size: 0.1,
          map: dotTex,
          transparent: true,
          depthWrite: false,
        })
      )
    )
  );
  const edges: [number, number][] = [];
  const linkDist = shellR * 0.62;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (nodes[i].distanceTo(nodes[j]) < linkDist) edges.push([i, j]);
    }
  }
  const linePts: THREE_NS.Vector3[] = [];
  for (const [a, b] of edges) linePts.push(nodes[a], nodes[b]);
  network.add(
    new THREE.LineSegments(
      track(new THREE.BufferGeometry().setFromPoints(linePts)),
      track(
        new THREE.LineBasicMaterial({
          color: GRAY_DARK,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
        })
      )
    )
  );

  /* ---------- markers: the nodes that light up during a scan ---------- */
  type MarkerState = "idle" | "found" | "fixed";
  const markerGeo = track(new THREE.SphereGeometry(0.075, 16, 12));
  const redMat = track(new THREE.MeshBasicMaterial({ color: ALERT_RED, toneMapped: false }));
  const inkMat = track(new THREE.MeshBasicMaterial({ color: INK, toneMapped: false }));
  const markers = Array.from({ length: 4 }, () => {
    const dot = new THREE.Mesh(markerGeo, redMat);
    dot.visible = false;
    network.add(dot);
    const checkMat = track(
      new THREE.SpriteMaterial({
        map: checkTex,
        transparent: true,
        depthTest: false,
        opacity: 0,
        toneMapped: false,
      })
    );
    const check = new THREE.Sprite(checkMat);
    check.visible = false;
    check.renderOrder = 10;
    network.add(check);
    return {
      dot,
      check,
      checkMat,
      node: -1,
      state: "idle" as MarkerState,
      foundAt: 0,
      active: false,
    };
  });
  const markerWorld = new THREE.Vector3();

  /* ---------- the scan plane ---------- */
  const planeR = shellR * 1.28;
  const scanPlane = new THREE.Group();
  const planeMat = track(
    new THREE.MeshBasicMaterial({
      map: planeTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0,
    })
  );
  const planeDisc = new THREE.Mesh(track(new THREE.CircleGeometry(planeR, 96)), planeMat);
  planeDisc.rotation.x = -Math.PI / 2;
  scanPlane.add(planeDisc);
  const planeEdgeMat = track(
    new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0, toneMapped: false })
  );
  const planeEdge = new THREE.Mesh(
    track(new THREE.TorusGeometry(planeR, 0.008, 6, 200)),
    planeEdgeMat
  );
  planeEdge.rotation.x = Math.PI / 2;
  scanPlane.add(planeEdge);
  world.add(scanPlane);
  const scanTop = shellR * 1.2;
  const scanBottom = -shellR * 1.2;

  /* ====================================================================== */
  /*  One orbit ring                                                         */
  /* ====================================================================== */
  const ringR = shellR * 1.42;
  const ring = new THREE.Group();
  ring.rotation.set(Math.PI / 2 - 0.32, 0.1, -0.12);
  ring.add(
    new THREE.Mesh(
      track(new THREE.TorusGeometry(ringR, 0.016, 10, 260)),
      track(new THREE.MeshBasicMaterial({ color: INK, toneMapped: false }))
    )
  );
  const packetGeo = track(new THREE.BoxGeometry(0.18, 0.045, 0.065));
  const packetMat = track(new THREE.MeshBasicMaterial({ color: INK, toneMapped: false }));
  const packets = Array.from({ length: 3 }, (_, i) => {
    const mesh = new THREE.Mesh(packetGeo, packetMat);
    ring.add(mesh);
    return { mesh, angle: (i / 3) * Math.PI * 2 + 0.4, speed: 0.14 + i * 0.03 };
  });
  world.add(ring);

  /* ====================================================================== */
  /*  Floating debris — 14 pieces, slow drift, depth-graded                  */
  /* ====================================================================== */
  const debrisGeos = [
    track(new THREE.DodecahedronGeometry(1, 0)),
    track(new THREE.IcosahedronGeometry(1, 0)),
    track(new THREE.OctahedronGeometry(1, 0)),
  ];
  const nearColor = new THREE.Color(GRAY_DARK);
  const farColor = new THREE.Color(GRAY_FAR);
  const Z_NEAR = 1.6;
  const Z_FAR = -5.5;
  const debris = Array.from({ length: 14 }, (_, i) => {
    const depth = hash(i, 4, 4); // 0 = near, 1 = far
    const z = Z_NEAR + (Z_FAR - Z_NEAR) * depth;
    const size = (0.15 - depth * 0.09) * (0.75 + hash(i, 1, 1) * 0.5);
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: nearColor.clone().lerp(farColor, depth),
        roughness: 0.85,
        metalness: 0.08,
        flatShading: true,
      })
    );
    const mesh = new THREE.Mesh(debrisGeos[i % 3], mat);
    mesh.scale.set(size, size * (0.75 + hash(i, 2, 2) * 0.5), size);
    mesh.rotation.set(hash(i, 6, 6) * 6, hash(i, 7, 7) * 6, 0);
    world.add(mesh);
    // position on screen in normalised frame coordinates (-1..1), kept off the core
    const angle = (i / 14) * Math.PI * 2 + hash(i, 3, 3) * 0.5;
    const radius = 0.55 + hash(i, 5, 5) * 0.32;
    return {
      mesh,
      size,
      z,
      nx: Math.cos(angle) * radius,
      ny: Math.sin(angle) * radius,
      phase: hash(i, 9, 9) * Math.PI * 2,
      spin: new THREE.Vector3(
        (hash(i, 8, 8) - 0.5) * 0.3,
        (hash(i, 10, 10) - 0.5) * 0.3,
        (hash(i, 11, 11) - 0.5) * 0.2
      ),
    };
  });

  /* ====================================================================== */
  /*  Interaction, sizing, loop                                              */
  /* ====================================================================== */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (finePointer) window.addEventListener("pointermove", onPointerMove, { passive: true });

  let camDist = 10;
  const tanHalf = Math.tan(((FOV / 2) * Math.PI) / 180);
  const resize = () => {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // distance at which FRAME_RADIUS fits both vertically and horizontally
    camDist = Math.max(FRAME_RADIUS / tanHalf, FRAME_RADIUS / (tanHalf * camera.aspect));
    camera.position.set(0, 0.35, camDist);
    fog.near = camDist + 0.6;
    fog.far = camDist + 9;
    camera.lookAt(lookTarget);
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(mount);

  /* ---------- scan story ---------- */
  let loopStart = 0;
  const pickMarkers = () => {
    // choose 3–4 nodes that currently face the camera, spread top to bottom
    const count = 3 + Math.floor(Math.random() * 2);
    const facing: number[] = [];
    network.updateWorldMatrix(true, false);
    for (let i = 0; i < nodes.length; i++) {
      markerWorld.copy(nodes[i]).applyMatrix4(network.matrixWorld);
      if (markerWorld.z > shellR * 0.35 && Math.abs(markerWorld.y) < shellR * 0.85) {
        facing.push(i);
      }
    }
    facing.sort(() => Math.random() - 0.5);
    const chosen: number[] = [];
    for (const n of facing) {
      if (chosen.every((c) => nodes[c].distanceTo(nodes[n]) > shellR * 0.55)) chosen.push(n);
      if (chosen.length === count) break;
    }
    markers.forEach((m, i) => {
      m.state = "idle";
      m.dot.visible = false;
      m.check.visible = false;
      m.active = i < chosen.length;
      m.node = m.active ? chosen[i] : -1;
      if (m.active) {
        m.dot.position.copy(nodes[m.node]);
        m.check.position.copy(nodes[m.node]);
        m.check.position.y += 0.24;
      }
    });
  };

  let elapsed = 0;
  let prevPlaneY = scanTop;

  const update = (dt: number) => {
    elapsed += dt;
    const t = elapsed;

    // parallax: tilt the whole scene up to ~5° toward the cursor, with easing
    const ease = Math.min(1, dt * 2.2);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    world.rotation.y = pointer.x * MAX_TILT;
    world.rotation.x = pointer.y * MAX_TILT;

    // core and network: slow turn, gentle float
    crystal.rotation.y += dt * 0.22;
    crystal.rotation.x = Math.sin(t * 0.35) * 0.22;
    core.position.y = Math.sin(t * 0.8) * 0.06;
    network.rotation.y -= dt * 0.1;
    coreLight.intensity = 7 + Math.sin(t * 1.4) * 1.5;

    // ring packets
    for (const pk of packets) {
      pk.angle += dt * pk.speed;
      pk.mesh.position.set(Math.cos(pk.angle) * ringR, Math.sin(pk.angle) * ringR, 0);
      pk.mesh.rotation.z = pk.angle + Math.PI / 2;
    }

    // debris: slow drift around a home position that always stays in frame
    for (const d of debris) {
      const halfH = tanHalf * (camDist - d.z) * 0.86;
      const halfW = halfH * camera.aspect;
      const wobble = 0.05;
      const nx = d.nx + Math.sin(t * 0.12 + d.phase) * wobble;
      const ny = d.ny + Math.cos(t * 0.1 + d.phase * 1.3) * wobble;
      d.mesh.position.set(
        Math.max(-1, Math.min(1, nx)) * (halfW - d.size * 1.6),
        Math.max(-1, Math.min(1, ny)) * (halfH - d.size * 1.6),
        d.z
      );
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.rotation.z += d.spin.z * dt;
    }

    // scan loop
    let cycle = t - loopStart;
    if (cycle >= LOOP) {
      loopStart = t;
      cycle = 0;
      pickMarkers();
      prevPlaneY = scanTop;
    }
    const sweep = cycle / SWEEP;
    const planeY = scanTop + (scanBottom - scanTop) * smoothstep(sweep);
    scanPlane.position.y = planeY;
    const planeAlpha = sweep >= 1 ? 0 : Math.min(1, sweep * 6, (1 - sweep) * 6);
    planeMat.opacity = planeAlpha;
    planeEdgeMat.opacity = planeAlpha * 0.5;
    scanPlane.visible = planeAlpha > 0.001;

    for (const m of markers) {
      if (!m.active) continue;
      if (m.state === "idle") {
        // the plane has just passed this node: weakness found
        m.dot.getWorldPosition(markerWorld);
        world.worldToLocal(markerWorld);
        if (sweep < 1 && markerWorld.y <= prevPlaneY && markerWorld.y >= planeY) {
          m.state = "found";
          m.foundAt = cycle;
          m.dot.material = redMat;
          m.dot.visible = true;
        }
      } else if (m.state === "found") {
        const k = cycle - m.foundAt;
        m.dot.scale.setScalar(1 + 0.35 * Math.max(0, 1 - k * 3) + 0.12 * Math.sin(k * 7));
        if (k > RED_HOLD) {
          m.state = "fixed";
          m.foundAt = cycle;
          m.dot.material = inkMat;
          m.dot.scale.setScalar(1);
          m.check.visible = true;
        }
      } else if (m.state === "fixed") {
        const k = cycle - m.foundAt;
        const pop = Math.min(1, k * 5);
        const fade = k > CHECK_SHOW - 0.35 ? Math.max(0, (CHECK_SHOW - k) / 0.35) : 1;
        m.checkMat.opacity = pop * fade;
        m.check.scale.setScalar(0.3 * (0.7 + 0.3 * pop));
        if (k > CHECK_SHOW) {
          m.check.visible = false;
          m.dot.visible = false;
          m.active = false;
        }
      }
    }
    prevPlaneY = planeY;
  };

  const renderOnce = () => renderer.render(scene, camera);

  let raf = 0;
  let running = false;
  let inView = true;
  let last = performance.now();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderOnce();
  };
  const start = () => {
    if (running || !inView || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  // pause when the hero is scrolled out of view or the tab is hidden
  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    },
    { threshold: 0.01 }
  );
  io.observe(mount);
  const onVisibility = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVisibility);

  pickMarkers();
  update(0.016);
  renderOnce();
  onReady();
  start();

  return () => {
    stop();
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pointermove", onPointerMove);
    for (const d of disposables) d.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}
