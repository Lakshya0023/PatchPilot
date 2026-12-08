"use client";

import * as React from "react";
import type * as THREE_NS from "three";
import { cn } from "@/lib/utils";
import { HeroOrb } from "@/components/ui/hero-orb";

type ThreeModule = typeof THREE_NS;
type RoomEnvironmentCtor =
  typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment;
type Variant = "hero" | "compact";

interface SecuritySceneProps {
  /**
   * `hero`: full cinematic scene (vault pedestal, two halo rings, beam,
   * starfield, many shards). `compact`: AI core + neural shell + one ring,
   * sized for banners and side panels.
   */
  variant?: Variant;
  className?: string;
}

/**
 * Real-time WebGL scene that tells PatchPilot's story:
 *  - an obsidian **AI core** wrapped in a rotating **neural network**,
 *  - resting above a stone **server vault** etched with glowing circuits,
 *  - floating **data shards**, some of which glow red as **vulnerabilities**,
 *  - a sweeping **scan ring** that turns threats champagne-gold ("patched").
 *
 * three.js is imported lazily on the client, rendering pauses when the
 * canvas is off-screen or the tab is hidden, and reduced-motion users get
 * a single still frame. Falls back to a CSS orb if WebGL is unavailable.
 */
export function SecurityScene({
  variant = "hero",
  className,
}: SecuritySceneProps) {
  const mountRef = React.useRef<HTMLDivElement>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "fallback">(
    "loading"
  );

  React.useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;

    Promise.all([
      import("three"),
      import("three/examples/jsm/environments/RoomEnvironment.js"),
    ])
      .then(([THREE, { RoomEnvironment }]) => {
        if (disposed) return;
        try {
          cleanup = buildScene(THREE, RoomEnvironment, mount, variant, () => {
            if (!disposed) setStatus("ready");
          });
        } catch {
          setStatus("fallback");
        }
      })
      .catch(() => {
        if (!disposed) setStatus("fallback");
      });

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [variant]);

  return (
    <div aria-hidden="true" className={cn("relative", className)}>
      <div
        ref={mountRef}
        className={cn(
          "absolute inset-0 transition-opacity duration-[1600ms] ease-out",
          status === "ready" ? "opacity-100" : "opacity-0"
        )}
      />
      {status === "fallback" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <HeroOrb showChips={false} className="max-w-[320px]" />
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/*  Scene construction                                                         */
/* ========================================================================== */

function buildScene(
  THREE: ThreeModule,
  RoomEnvironment: RoomEnvironmentCtor,
  mount: HTMLDivElement,
  variant: Variant,
  onReady: () => void
): () => void {
  const hero = variant === "hero";
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, hero ? 1.75 : 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;";
  mount.appendChild(canvas);

  const scene = new THREE.Scene();
  // soft studio reflections so facets and stone catch the light
  const pmrem = track(new THREE.PMREMGenerator(renderer));
  const room = new RoomEnvironment();
  const envTex = track(pmrem.fromScene(room, 0.04).texture);
  room.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = hero ? 0.32 : 0.38;
  scene.fog = new THREE.FogExp2(0x0a0908, hero ? 0.04 : 0.05);

  const camera = new THREE.PerspectiveCamera(hero ? 38 : 34, 1, 0.1, 140);
  const camBase = hero
    ? new THREE.Vector3(0, 0.55, 11.5)
    : new THREE.Vector3(0, 0.25, 7.4);
  let camDistanceScale = 1;
  camera.position.copy(camBase);
  const lookTarget = new THREE.Vector3(0, hero ? 0.35 : 0, 0);

  /* ---------- palette ---------- */
  const IVORY = 0xfff3dc;
  const CHAMPAGNE = 0xf6e7c8;
  const GOLD = 0xc9a46a;
  const THREAT = 0xe0342a;

  /* ---------- textures ---------- */
  const glowTexture = (stops: [number, string][]) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [o, col] of stops) grd.addColorStop(o, col);
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    }
    const tex = track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const softGlow = glowTexture([
    [0, "rgba(255,255,255,1)"],
    [0.25, "rgba(255,255,255,0.55)"],
    [0.6, "rgba(255,255,255,0.12)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const dotTex = glowTexture([
    [0, "rgba(255,255,255,1)"],
    [0.35, "rgba(255,255,255,0.8)"],
    [1, "rgba(255,255,255,0)"],
  ]);

  /* ---------- lights ---------- */
  scene.add(new THREE.AmbientLight(0xfff4e0, 0.45));
  const key = new THREE.SpotLight(IVORY, hero ? 220 : 120, 40, Math.PI / 6, 0.65, 1.6);
  key.position.set(0, hero ? 10 : 7, 2.5);
  key.target.position.set(0, -1, 0);
  scene.add(key, key.target);
  const rim = new THREE.PointLight(CHAMPAGNE, hero ? 28 : 16, 18, 2);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xb8b2aa, 0.5);
  fill.position.set(5, 2, 6);
  scene.add(fill);

  /* ---------- world group (rotates with scroll on hero) ---------- */
  const world = new THREE.Group();
  scene.add(world);

  /* ---------- deterministic noise for stone surfaces ---------- */
  const hash = (x: number, y: number, z: number) => {
    const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const roughen = (geo: THREE_NS.BufferGeometry, amount: number) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const kx = Math.round(x * 1000) / 1000;
      const ky = Math.round(y * 1000) / 1000;
      const kz = Math.round(z * 1000) / 1000;
      pos.setXYZ(
        i,
        x + (hash(kx, ky, kz) - 0.5) * amount,
        y + (hash(ky, kz, kx) - 0.5) * amount,
        z + (hash(kz, kx, ky) - 0.5) * amount
      );
    }
    geo.computeVertexNormals();
    return geo;
  };

  /* ====================================================================== */
  /*  AI core                                                                */
  /* ====================================================================== */
  const coreY = hero ? 1.55 : 0;
  const coreR = hero ? 0.85 : 0.95;
  const core = new THREE.Group();
  core.position.set(0, coreY, 0);
  world.add(core);

  const crystalGeo = track(new THREE.IcosahedronGeometry(coreR, 0));
  const crystal = new THREE.Mesh(
    crystalGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1c1a17,
        metalness: 0.9,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        flatShading: true,
        emissive: 0x4a3618,
        emissiveIntensity: 0.3,
      })
    )
  );
  core.add(crystal);

  const crystalEdges = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(crystalGeo)),
    track(
      new THREE.LineBasicMaterial({
        color: CHAMPAGNE,
        transparent: true,
        opacity: 0.6,
      })
    )
  );
  crystal.add(crystalEdges);

  // inner heart: small bright octahedron visible through gaps + halo glow
  const heart = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(coreR * 0.32, 0)),
    track(new THREE.MeshBasicMaterial({ color: IVORY, toneMapped: false }))
  );
  core.add(heart);

  const coreGlowMat = track(
    new THREE.SpriteMaterial({
      map: softGlow,
      color: 0xffe6bd,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const coreGlow = new THREE.Sprite(coreGlowMat);
  coreGlow.scale.setScalar(coreR * 4.2);
  core.add(coreGlow);

  const coreLight = new THREE.PointLight(0xffe2b0, hero ? 9 : 7, 7, 2);
  core.add(coreLight);

  /* ---------- neural network shell (the "AI") ---------- */
  const neural = new THREE.Group();
  core.add(neural);
  const nodeCount = hero ? 48 : 40;
  const shellR = coreR * 1.95;
  const nodes: THREE_NS.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < nodeCount; i++) {
    const y = 1 - (i / (nodeCount - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const jitter = 0.92 + hash(i, 1, 2) * 0.16;
    nodes.push(
      new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(
        shellR * jitter
      )
    );
  }
  const nodeGeo = track(new THREE.BufferGeometry().setFromPoints(nodes));
  neural.add(
    new THREE.Points(
      nodeGeo,
      track(
        new THREE.PointsMaterial({
          color: CHAMPAGNE,
          size: hero ? 0.09 : 0.1,
          map: dotTex,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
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
  neural.add(
    new THREE.LineSegments(
      track(new THREE.BufferGeometry().setFromPoints(linePts)),
      track(
        new THREE.LineBasicMaterial({
          color: CHAMPAGNE,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        })
      )
    )
  );
  // synapse pulses travelling along edges
  const pulses = Array.from({ length: hero ? 10 : 8 }, (_, i) => {
    const sprite = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: softGlow,
          color: IVORY,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    sprite.scale.setScalar(0.22);
    neural.add(sprite);
    return {
      sprite,
      edge: edges[(i * 7) % edges.length],
      t: hash(i, 3, 9),
      speed: 0.5 + hash(i, 5, 1) * 0.7,
    };
  });

  /* ====================================================================== */
  /*  Halo rings with orbiting data packets                                  */
  /* ====================================================================== */
  type Ring = {
    group: THREE_NS.Group;
    packets: { mesh: THREE_NS.Mesh; angle: number; speed: number }[];
    radius: number;
  };
  const packetGeo = track(new THREE.BoxGeometry(0.2, 0.05, 0.07));
  const packetMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe6c48a, toneMapped: false })
  );
  const makeRing = (radius: number, tube: number, packetCount: number): Ring => {
    const group = new THREE.Group();
    group.add(
      new THREE.Mesh(
        track(new THREE.TorusGeometry(radius, tube, 12, 260)),
        track(new THREE.MeshBasicMaterial({ color: IVORY, toneMapped: false }))
      )
    );
    for (const [mult, opacity] of [
      [5, 0.12],
      [14, 0.045],
    ] as const) {
      group.add(
        new THREE.Mesh(
          track(new THREE.TorusGeometry(radius, tube * mult, 12, 200)),
          track(
            new THREE.MeshBasicMaterial({
              color: CHAMPAGNE,
              transparent: true,
              opacity,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          )
        )
      );
    }
    const packets = Array.from({ length: packetCount }, (_, i) => {
      const mesh = new THREE.Mesh(packetGeo, packetMat);
      group.add(mesh);
      return {
        mesh,
        angle: (i / packetCount) * Math.PI * 2 + hash(radius, i, 4),
        speed: 0.12 + hash(i, radius, 2) * 0.08,
      };
    });
    return { group, packets, radius };
  };

  const rings: Ring[] = [];
  if (hero) {
    const top = makeRing(3.55, 0.022, 3);
    top.group.position.set(0, 2.7, -2.6);
    top.group.rotation.set(Math.PI / 2 - 0.3, 0.06, 0.09);
    world.add(top.group);
    rings.push(top);

    const low = makeRing(2.35, 0.02, 2);
    low.group.position.set(0, -1.05, 0);
    low.group.rotation.set(Math.PI / 2 - 0.2, 0, -0.06);
    world.add(low.group);
    rings.push(low);
  } else {
    const halo = makeRing(2.45, 0.02, 3);
    halo.group.rotation.set(Math.PI / 2 - 0.55, 0, 0.32);
    world.add(halo.group);
    rings.push(halo);
  }

  /* ====================================================================== */
  /*  Server vault pedestal (hero)                                           */
  /* ====================================================================== */
  const traceMats: THREE_NS.LineBasicMaterial[] = [];
  if (hero) {
    const stoneMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x57514a,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true,
      })
    );
    const block = (w: number, h: number, d: number, y: number, rough: number) => {
      const geo = track(
        roughen(new THREE.BoxGeometry(w, h, d, 6, 3, 5), rough)
      );
      const mesh = new THREE.Mesh(geo, stoneMat);
      mesh.position.y = y;
      world.add(mesh);
      return mesh;
    };
    block(2.9, 0.42, 2.1, 0.28, 0.035); // capstone
    block(2.35, 1.55, 1.7, -0.7, 0.03); // vault body
    block(3.1, 0.38, 2.3, -1.65, 0.04); // plinth
    block(1.9, 6, 1.4, -4.85, 0.05); // column into the void

    // glowing seam between capstone and body
    const seam = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.42, 0.025, 1.76)),
      track(new THREE.MeshBasicMaterial({ color: 0xe9cf9f, toneMapped: false }))
    );
    seam.position.y = 0.06;
    world.add(seam);

    // circuit traces etched into the vault's front face
    const frontZ = 0.86;
    const traceLines: THREE_NS.Vector3[] = [];
    const traceDots: THREE_NS.Vector3[] = [];
    for (let i = 0; i < 9; i++) {
      let x = -1.0 + hash(i, 7, 7) * 2.0;
      let y = -1.35 + hash(i, 2, 8) * 0.25;
      const pts = [new THREE.Vector3(x, y, frontZ)];
      const steps = 2 + Math.floor(hash(i, 4, 4) * 3);
      for (let s = 0; s < steps; s++) {
        if (s % 2 === 0) y = Math.min(-0.05, y + 0.25 + hash(i, s, 3) * 0.5);
        else x = Math.max(-1.05, Math.min(1.05, x + (hash(s, i, 6) - 0.5) * 0.9));
        pts.push(new THREE.Vector3(x, y, frontZ));
      }
      for (let k = 0; k < pts.length - 1; k++) traceLines.push(pts[k], pts[k + 1]);
      traceDots.push(pts[pts.length - 1]);
    }
    const traceMat = track(
      new THREE.LineBasicMaterial({
        color: 0xe6c48a,
        transparent: true,
        opacity: 0.55,
        toneMapped: false,
      })
    );
    traceMats.push(traceMat);
    world.add(
      new THREE.LineSegments(
        track(new THREE.BufferGeometry().setFromPoints(traceLines)),
        traceMat
      )
    );
    world.add(
      new THREE.Points(
        track(new THREE.BufferGeometry().setFromPoints(traceDots)),
        track(
          new THREE.PointsMaterial({
            color: IVORY,
            size: 0.1,
            map: dotTex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        )
      )
    );

    // volumetric beam falling onto the core
    const beamMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0xfff0d4) },
          uOpacity: { value: 0.16 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vN = normalize(mat3(modelMatrix) * normal);
            vV = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float facing = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
            float fall = smoothstep(0.0, 0.35, vUv.y) * pow(vUv.y, 0.6);
            gl_FragColor = vec4(uColor, uOpacity * facing * fall);
          }
        `,
      })
    );
    const beam = new THREE.Mesh(
      track(new THREE.ConeGeometry(2.6, 9.5, 64, 1, true)),
      beamMat
    );
    beam.position.y = 5.0;
    world.add(beam);
  }

  /* ====================================================================== */
  /*  Data shards — some are vulnerabilities                                 */
  /* ====================================================================== */
  const shardGeos = [
    track(roughen(new THREE.DodecahedronGeometry(1, 0), 0.25)),
    track(roughen(new THREE.IcosahedronGeometry(1, 0), 0.3)),
    track(roughen(new THREE.OctahedronGeometry(1, 0), 0.25)),
  ];
  const shardStone = track(
    new THREE.MeshStandardMaterial({
      color: 0x47423d,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    })
  );
  const shardThreat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a1210,
      roughness: 0.6,
      metalness: 0.1,
      flatShading: true,
      emissive: THREAT,
      emissiveIntensity: 0.85,
    })
  );
  const shardPatched = track(
    new THREE.MeshStandardMaterial({
      color: 0x3a3020,
      roughness: 0.5,
      metalness: 0.3,
      flatShading: true,
      emissive: GOLD,
      emissiveIntensity: 1.2,
    })
  );

  type ShardState = "stone" | "threat" | "patched";
  const bounds = hero
    ? { x: 9, yMin: -4.2, yMax: 5.2, zMin: -8, zMax: 1.8 }
    : { x: 4.6, yMin: -2.6, yMax: 2.6, zMin: -4, zMax: 1.8 };
  const shardCount = hero ? 72 : 30;
  const shards = Array.from({ length: shardCount }, (_, i) => {
    const mesh = new THREE.Mesh(shardGeos[i % 3], shardStone);
    const size = (hero ? 0.045 : 0.04) + Math.pow(hash(i, 1, 1), 2.4) * (hero ? 0.2 : 0.15);
    mesh.scale.set(size, size * (0.7 + hash(i, 2, 2) * 0.6), size);
    let x = (hash(i, 3, 3) * 2 - 1) * bounds.x;
    const z = bounds.zMin + hash(i, 4, 4) * (bounds.zMax - bounds.zMin);
    // keep the area right around the core clear
    if (Math.abs(x) < (hero ? 1.9 : 1.6) && z > -2) x += Math.sign(x || 1) * (hero ? 2.2 : 1.8);
    mesh.position.set(
      x,
      bounds.yMin + hash(i, 5, 5) * (bounds.yMax - bounds.yMin),
      z
    );
    mesh.rotation.set(hash(i, 6, 6) * 6, hash(i, 7, 7) * 6, 0);
    world.add(mesh);

    const glowMat = track(
      new THREE.SpriteMaterial({
        map: softGlow,
        color: THREAT,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(size * 7);
    glow.position.copy(mesh.position);
    world.add(glow);

    return {
      mesh,
      glow,
      glowMat,
      size,
      state: "stone" as ShardState,
      timer: 0,
      spin: new THREE.Vector3(
        (hash(i, 8, 8) - 0.5) * 0.6,
        (hash(i, 9, 9) - 0.5) * 0.6,
        (hash(i, 10, 10) - 0.5) * 0.4
      ),
      drift: new THREE.Vector3(
        (hash(i, 11, 11) - 0.5) * 0.08,
        0.03 + hash(i, 12, 12) * 0.07,
        (hash(i, 13, 13) - 0.5) * 0.05
      ),
    };
  });

  const setShardState = (s: (typeof shards)[number], state: ShardState) => {
    s.state = state;
    s.timer = 0;
    s.mesh.material =
      state === "threat" ? shardThreat : state === "patched" ? shardPatched : shardStone;
    s.glowMat.color.setHex(state === "patched" ? 0xffd99a : THREAT);
  };
  const targetThreats = hero ? 11 : 6;
  // seed initial vulnerabilities among the larger, nearer shards
  shards
    .map((s, i) => ({ s, score: -Math.abs(s.size - 0.1) + hash(i, 21, 3) * 0.08 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, targetThreats)
    .forEach(({ s }) => setShardState(s, "threat"));

  /* ---------- scan ring ---------- */
  const scanR = hero ? 5.2 : 3.4;
  const scan = new THREE.Group();
  scan.add(
    new THREE.Mesh(
      track(new THREE.TorusGeometry(scanR, 0.012, 8, 240)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xffe9c2,
          transparent: true,
          opacity: 0.85,
          toneMapped: false,
        })
      )
    )
  );
  const scanDiscMat = track(
    new THREE.MeshBasicMaterial({
      map: glowTexture([
        [0, "rgba(255,240,210,0)"],
        [0.7, "rgba(255,240,210,0.03)"],
        [0.97, "rgba(255,240,210,0.22)"],
        [1, "rgba(255,240,210,0)"],
      ]),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const scanDisc = new THREE.Mesh(
    track(new THREE.CircleGeometry(scanR, 96)),
    scanDiscMat
  );
  scanDisc.rotation.x = -Math.PI / 2;
  scan.add(scanDisc);
  scan.children[0].rotation.x = Math.PI / 2;
  world.add(scan);
  const scanTop = bounds.yMax - 0.4;
  const scanBottom = bounds.yMin + 0.4;
  const scanPeriod = hero ? 7 : 5.5;

  /* ---------- starfield ---------- */
  const starCount = hero ? 1700 : 450;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = (hero ? 28 : 18) + hash(i, 31, 7) * 40;
    const th = hash(i, 32, 1) * Math.PI * 2;
    const ph = Math.acos(2 * hash(i, 33, 2) - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.cos(ph);
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 10;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    track(
      new THREE.PointsMaterial({
        color: 0xfff6e6,
        size: hero ? 0.16 : 0.12,
        map: dotTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: false,
      })
    )
  );
  scene.add(stars);

  /* ====================================================================== */
  /*  Interaction, sizing, loop                                              */
  /* ====================================================================== */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (finePointer && !reduceMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
  }

  const resize = () => {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // pull back on narrow / portrait viewports so the scene still fits
    camDistanceScale = Math.min(1.9, Math.max(1, (hero ? 1.45 : 1.25) / camera.aspect));
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    if (reduceMotion) renderOnce();
  });
  ro.observe(mount);

  const tmp = new THREE.Vector3();
  let elapsed = 0;
  let spawnTimer = 0;

  const update = (dt: number) => {
    elapsed += dt;
    const t = elapsed;

    // camera parallax / gentle sway
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 2.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 2.5);
    const swayX = finePointer ? pointer.x * 1.1 : Math.sin(t * 0.25) * 0.5;
    const swayY = finePointer ? -pointer.y * 0.5 : Math.cos(t * 0.2) * 0.2;
    camera.position.set(
      camBase.x + swayX,
      camBase.y + swayY,
      camBase.z * camDistanceScale
    );
    camera.lookAt(lookTarget);

    if (hero) {
      const scrollTurn = Math.min(window.scrollY, 1600) * 0.00045;
      world.rotation.y += (scrollTurn - world.rotation.y) * Math.min(1, dt * 3);
    }

    // AI core: slow turn, breathing glow, levitation
    crystal.rotation.y += dt * 0.25;
    crystal.rotation.x = Math.sin(t * 0.35) * 0.25;
    heart.rotation.y -= dt * 1.2;
    const breath = 0.5 + 0.5 * Math.sin(t * 1.6);
    coreGlowMat.opacity = 0.55 + breath * 0.35;
    coreLight.intensity = (hero ? 7 : 5.5) + breath * 4;
    core.position.y = coreY + Math.sin(t * 0.8) * 0.08;
    neural.rotation.y -= dt * 0.12;
    neural.rotation.x = Math.sin(t * 0.15) * 0.25;
    for (const p of pulses) {
      p.t += dt * p.speed;
      if (p.t > 1) {
        p.t = 0;
        p.edge = edges[Math.floor(Math.random() * edges.length)];
      }
      tmp.copy(nodes[p.edge[0]]).lerp(nodes[p.edge[1]], p.t);
      p.sprite.position.copy(tmp);
      p.sprite.material.opacity = Math.sin(p.t * Math.PI);
    }

    // rings: packets orbit the halo
    for (const ring of rings) {
      for (const pk of ring.packets) {
        pk.angle += dt * pk.speed;
        pk.mesh.position.set(
          Math.cos(pk.angle) * ring.radius,
          Math.sin(pk.angle) * ring.radius,
          0
        );
        pk.mesh.rotation.z = pk.angle + Math.PI / 2;
      }
    }
    if (!hero) rings[0].group.rotation.z += dt * 0.08;

    for (const m of traceMats) m.opacity = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.2));

    // scan sweep: top → bottom, then a short rest
    const phase = (t % (scanPeriod + 1.6)) / scanPeriod;
    const sweeping = phase <= 1;
    const eased = sweeping ? phase * phase * (3 - 2 * phase) : 1;
    const scanY = scanTop + (scanBottom - scanTop) * eased;
    scan.position.y = scanY;
    scan.visible = sweeping;

    // shards: drift, tumble, detect & patch
    let threats = 0;
    for (const s of shards) {
      s.mesh.rotation.x += s.spin.x * dt;
      s.mesh.rotation.y += s.spin.y * dt;
      s.mesh.rotation.z += s.spin.z * dt;
      s.mesh.position.addScaledVector(s.drift, dt);
      if (s.mesh.position.y > bounds.yMax) s.mesh.position.y = bounds.yMin;
      if (Math.abs(s.mesh.position.x) > bounds.x) s.mesh.position.x *= -0.98;
      s.glow.position.copy(s.mesh.position);
      s.timer += dt;

      if (s.state === "threat") {
        threats++;
        s.glowMat.opacity = 0.35 + 0.25 * Math.sin(t * 4 + s.size * 40);
        if (sweeping && Math.abs(s.mesh.position.y - scanY) < 0.14 && s.timer > 1.2) {
          setShardState(s, "patched");
        }
      } else if (s.state === "patched") {
        // bright flash that settles, then the shard calms back to stone
        const k = Math.min(1, s.timer / 2.8);
        s.glowMat.opacity = (1 - k) * 0.95;
        s.glow.scale.setScalar(s.size * (7 + (1 - k) * 8));
        if (s.timer > 3.6) {
          setShardState(s, "stone");
          s.glow.scale.setScalar(s.size * 7);
        }
      } else {
        s.glowMat.opacity = 0;
      }
    }
    // new vulnerabilities keep appearing so the loop never ends
    spawnTimer += dt;
    if (threats < targetThreats && spawnTimer > 0.9) {
      spawnTimer = 0;
      const candidates = shards.filter((s) => s.state === "stone" && s.timer > 2);
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (pick) setShardState(pick, "threat");
    }

    stars.rotation.y += dt * 0.006;
  };

  const renderOnce = () => renderer.render(scene, camera);

  let raf = 0;
  let running = false;
  let inView = true;
  let last = performance.now();
  // adaptive quality: if the first ~2s run slowly, drop to 1x resolution
  let sampleFrames = 0;
  let sampleTime = 0;
  let qualityChecked = false;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt);
    last = now;
    update(dt);
    renderOnce();
    if (!qualityChecked) {
      sampleFrames++;
      sampleTime += rawDt;
      if (sampleFrames >= 120) {
        qualityChecked = true;
        if (sampleTime / sampleFrames > 1 / 40 && renderer.getPixelRatio() > 1) {
          renderer.setPixelRatio(1);
          resize();
        }
      }
    }
  };
  const start = () => {
    if (running || reduceMotion || !inView || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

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

  // first frame (advanced a little so the still frame looks alive)
  update(reduceMotion ? 2.2 : 0.016);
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
