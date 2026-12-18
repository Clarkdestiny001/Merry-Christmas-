import * as THREE from 'three';
import type { PerchAnchor } from './christmasTree';

export interface ButterflySystemHandle {
  group: THREE.Group;
  hitProxies: THREE.Object3D[];
  triggerBurst: (proxy: THREE.Object3D) => void;
  update: (
    delta: number,
    elapsed: number,
    pointerWorld: THREE.Vector3,
    pointerStrength: number
  ) => void;
  dispose: () => void;
}

type ButterflyBehavior = 'free_flying' | 'perched' | 'scenic_loop' | 'room_roam';

interface ButterflyAgent {
  root: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  auraSprite: THREE.Sprite;
  hitProxy: THREE.Mesh;
  isPercher: boolean;
  isHybrid: boolean;
  behavior: ButterflyBehavior;
  stateTimer: number;
  perchIndex: number;
  flightBlend: number; // 0 = perched on leaf, 1 = full flight
  roomBlend: number; // 0 = tree orbit, 1 = room-wide roaming
  baseRadius: number;
  baseHeight: number;
  heightAmp: number;
  orbitSpeed: number;
  roomAmpX: number;
  roomAmpZ: number;
  roomFreqX: number;
  roomFreqZ: number;
  phase: number;
  flapSpeed: number;
  scale: number;
  excitement: number;
  prevPos: THREE.Vector3;
  currPos: THREE.Vector3;
}

const _forward = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _perchPos = new THREE.Vector3();
const _perchLook = new THREE.Vector3();
const _toPointer = new THREE.Vector3();
const _swayOffset = new THREE.Vector3();
const _upOffset = new THREE.Vector3(0, 0.28, 0);

function createCurvedWingGeometry(isLeft: boolean): THREE.BufferGeometry {
  const segX = 5;
  const segY = 5;
  const width = 0.34;
  const height = 0.36;

  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = isLeft ? -u * width : u * width;
      const y = (v - 0.5) * height;
      const z = Math.sin(u * Math.PI) * 0.032 - Math.abs(v - 0.5) * u * 0.025;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      if (isLeft) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createButterflySystem(
  wingTexture: THREE.Texture,
  softGlowTexture: THREE.Texture,
  pixelRatio: number,
  perchAnchors: PerchAnchor[],
  isLowPower = false
): ButterflySystemHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const agents: ButterflyAgent[] = [];
  const hitProxies: THREE.Object3D[] = [];

  const leftWingGeo = createCurvedWingGeometry(true);
  const rightWingGeo = createCurvedWingGeometry(false);
  const bodyGeo = new THREE.CapsuleGeometry(0.016, 0.11, 4, 8);
  const hitGeo = new THREE.SphereGeometry(0.4, 10, 10);

  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTexture,
    emissiveMap: wingTexture,
    emissive: new THREE.Color(0xf2b44b),
    emissiveIntensity: 0.68,
    roughness: 0.32,
    metalness: 0.18,
    transparent: true,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
  });

  const wingGlowMat = new THREE.MeshBasicMaterial({
    map: wingTexture,
    color: 0xffd78c,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf7d58c,
    emissive: 0xd99330,
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.65,
  });

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const auraMat = new THREE.SpriteMaterial({
    map: softGlowTexture,
    color: 0xffc864,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  disposables.push(leftWingGeo, rightWingGeo, bodyGeo, hitGeo, wingMat, wingGlowMat, bodyMat, hitMat, auraMat);

  // 4 dedicated room-roamers + 4 tree/room travelers + 6 leaf-perchers (14 total)
  interface ButterflyConfig {
    isPercher: boolean;
    isHybrid: boolean;
    initialBehavior: ButterflyBehavior;
    perchIdx: number;
    initDelay: number;
    baseRadius: number;
    baseHeight: number;
    heightAmp: number;
    orbitSpeed: number;
    roomAmpX: number;
    roomAmpZ: number;
    roomFreqX: number;
    roomFreqZ: number;
    phase: number;
    flapSpeed: number;
    scale: number;
  }

  const configs: ButterflyConfig[] = [
    // 4 Wide Room-Roaming Butterflies (fluttering across left/right parlor, over rug, and front/back air)
    { isPercher: false, isHybrid: false, initialBehavior: 'room_roam', perchIdx: -1, initDelay: 0, baseRadius: 4.2, baseHeight: 2.9, heightAmp: 1.05, orbitSpeed: 0.42, roomAmpX: 5.4, roomAmpZ: 4.8, roomFreqX: 0.34, roomFreqZ: 0.27, phase: 0.45, flapSpeed: 9.8, scale: 1.18 },
    { isPercher: false, isHybrid: false, initialBehavior: 'room_roam', perchIdx: -1, initDelay: 0, baseRadius: 4.8, baseHeight: 3.6, heightAmp: 0.95, orbitSpeed: -0.38, roomAmpX: 5.8, roomAmpZ: 5.2, roomFreqX: 0.29, roomFreqZ: 0.37, phase: 2.15, flapSpeed: 10.4, scale: 1.1 },
    { isPercher: false, isHybrid: false, initialBehavior: 'room_roam', perchIdx: -1, initDelay: 0, baseRadius: 3.9, baseHeight: 1.85, heightAmp: 0.85, orbitSpeed: 0.46, roomAmpX: 4.9, roomAmpZ: 4.6, roomFreqX: 0.39, roomFreqZ: 0.31, phase: 3.7, flapSpeed: 10.1, scale: 1.05 },
    { isPercher: false, isHybrid: false, initialBehavior: 'room_roam', perchIdx: -1, initDelay: 0, baseRadius: 5.1, baseHeight: 4.25, heightAmp: 0.9, orbitSpeed: -0.35, roomAmpX: 5.6, roomAmpZ: 4.4, roomFreqX: 0.31, roomFreqZ: 0.41, phase: 5.05, flapSpeed: 9.6, scale: 1.08 },
    // 4 Tree & Room Hybrid Butterflies (weave around the tree, then drift out through the room and back)
    { isPercher: false, isHybrid: true, initialBehavior: 'free_flying', perchIdx: -1, initDelay: 6.5, baseRadius: 1.85, baseHeight: 3.45, heightAmp: 0.65, orbitSpeed: 0.78, roomAmpX: 4.6, roomAmpZ: 4.2, roomFreqX: 0.36, roomFreqZ: 0.29, phase: 0.9, flapSpeed: 10.6, scale: 1.15 },
    { isPercher: false, isHybrid: true, initialBehavior: 'room_roam', perchIdx: -1, initDelay: 7.5, baseRadius: 2.15, baseHeight: 2.55, heightAmp: 0.72, orbitSpeed: -0.72, roomAmpX: 4.9, roomAmpZ: 4.5, roomFreqX: 0.33, roomFreqZ: 0.38, phase: 1.95, flapSpeed: 9.9, scale: 1.1 },
    { isPercher: false, isHybrid: true, initialBehavior: 'free_flying', perchIdx: -1, initDelay: 9.0, baseRadius: 2.48, baseHeight: 1.75, heightAmp: 0.62, orbitSpeed: 0.68, roomAmpX: 4.4, roomAmpZ: 4.1, roomFreqX: 0.4, roomFreqZ: 0.32, phase: 3.1, flapSpeed: 10.7, scale: 1.02 },
    { isPercher: false, isHybrid: true, initialBehavior: 'room_roam', perchIdx: -1, initDelay: 8.2, baseRadius: 1.65, baseHeight: 4.15, heightAmp: 0.58, orbitSpeed: -0.84, roomAmpX: 4.5, roomAmpZ: 3.9, roomFreqX: 0.35, roomFreqZ: 0.42, phase: 4.4, flapSpeed: 11.0, scale: 0.96 },
    // 6 Perched on front outer pine leaves (flapping gently & swooping out into the room on take-off)
    { isPercher: true, isHybrid: false, initialBehavior: 'perched', perchIdx: 0, initDelay: 5.5, baseRadius: 2.6, baseHeight: 3.45, heightAmp: 0.62, orbitSpeed: 0.68, roomAmpX: 4.0, roomAmpZ: 3.6, roomFreqX: 0.42, roomFreqZ: 0.35, phase: 1.1, flapSpeed: 10.2, scale: 1.06 },
    { isPercher: true, isHybrid: false, initialBehavior: 'perched', perchIdx: 1, initDelay: 8.8, baseRadius: 2.8, baseHeight: 2.52, heightAmp: 0.65, orbitSpeed: -0.64, roomAmpX: 4.2, roomAmpZ: 3.8, roomFreqX: 0.38, roomFreqZ: 0.41, phase: 1.7, flapSpeed: 9.9, scale: 1.08 },
    { isPercher: true, isHybrid: false, initialBehavior: 'perched', perchIdx: 2, initDelay: 12.2, baseRadius: 2.9, baseHeight: 1.72, heightAmp: 0.58, orbitSpeed: 0.62, roomAmpX: 3.9, roomAmpZ: 3.7, roomFreqX: 0.44, roomFreqZ: 0.33, phase: 2.2, flapSpeed: 10.4, scale: 0.98 },
    { isPercher: true, isHybrid: false, initialBehavior: 'perched', perchIdx: 3, initDelay: 7.2, baseRadius: 2.5, baseHeight: 3.85, heightAmp: 0.58, orbitSpeed: -0.7, roomAmpX: 4.1, roomAmpZ: 3.5, roomFreqX: 0.37, roomFreqZ: 0.43, phase: 2.0, flapSpeed: 10.1, scale: 0.96 },
    { isPercher: true, isHybrid: false, initialBehavior: 'perched', perchIdx: 4, initDelay: 10.6, baseRadius: 2.75, baseHeight: 2.82, heightAmp: 0.6, orbitSpeed: 0.66, roomAmpX: 4.3, roomAmpZ: 3.9, roomFreqX: 0.41, roomFreqZ: 0.36, phase: 0.62, flapSpeed: 9.7, scale: 1.04 },
    { isPercher: true, isHybrid: false, initialBehavior: 'perched', perchIdx: 5, initDelay: 14.0, baseRadius: 2.95, baseHeight: 1.48, heightAmp: 0.55, orbitSpeed: -0.62, roomAmpX: 4.0, roomAmpZ: 3.6, roomFreqX: 0.39, roomFreqZ: 0.4, phase: 1.18, flapSpeed: 10.5, scale: 1.02 },
  ];

  configs.forEach((cfg, idx) => {
    const root = new THREE.Group();
    root.scale.setScalar(cfg.scale);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.rotation.x = Math.PI / 2;
    root.add(bodyMesh);

    const leftWingPivot = new THREE.Group();
    const leftWing = new THREE.Mesh(leftWingGeo, wingMat);
    const leftWingGlow = new THREE.Mesh(leftWingGeo, wingGlowMat);
    leftWingGlow.position.y = 0.002;
    leftWingPivot.add(leftWing, leftWingGlow);
    root.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    const rightWing = new THREE.Mesh(rightWingGeo, wingMat);
    const rightWingGlow = new THREE.Mesh(rightWingGeo, wingGlowMat);
    rightWingGlow.position.y = 0.002;
    rightWingPivot.add(rightWing, rightWingGlow);
    root.add(rightWingPivot);

    const auraSprite = new THREE.Sprite(auraMat.clone());
    disposables.push(auraSprite.material);
    auraSprite.scale.set(0.68, 0.68, 1);
    root.add(auraSprite);

    // Subtle warm golden point lights on select butterflies (desktop/GPU only to keep mobile fragment shading fast)
    if (!isLowPower && (idx < 2 || idx === 5)) {
      const bLight = new THREE.PointLight(0xffca6b, 0.55, 2.2, 1.8);
      root.add(bLight);
    }

    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.layers.set(1);
    hitProxy.userData.butterflyIndex = idx;
    root.add(hitProxy);
    hitProxies.push(hitProxy);

    let initPos: THREE.Vector3;
    if (cfg.isPercher && perchAnchors.length > 0) {
      const anchor = perchAnchors[cfg.perchIdx % perchAnchors.length];
      initPos = anchor.position.clone().addScaledVector(anchor.normal, 0.055);
    } else if (cfg.initialBehavior === 'room_roam') {
      const rx = Math.sin(cfg.phase) * cfg.roomAmpX * 0.72;
      const rz = Math.cos(cfg.phase * 1.3) * cfg.roomAmpZ * 0.72;
      initPos = new THREE.Vector3(rx, cfg.baseHeight, rz);
      const xzDist = Math.hypot(initPos.x, initPos.z);
      if (xzDist < 2.6) {
        const pushScale = 2.8 / Math.max(xzDist, 0.01);
        initPos.x *= pushScale;
        initPos.z *= pushScale;
      }
    } else {
      initPos = new THREE.Vector3(
        Math.cos(cfg.phase) * cfg.baseRadius,
        cfg.baseHeight,
        Math.sin(cfg.phase) * cfg.baseRadius
      );
    }

    root.position.copy(initPos);
    group.add(root);

    agents.push({
      root,
      leftWingPivot,
      rightWingPivot,
      auraSprite,
      hitProxy,
      isPercher: cfg.isPercher,
      isHybrid: cfg.isHybrid,
      behavior: cfg.initialBehavior,
      stateTimer: cfg.initDelay,
      perchIndex: cfg.perchIdx,
      flightBlend: cfg.isPercher ? 0 : 1,
      roomBlend: cfg.initialBehavior === 'room_roam' ? 1 : 0,
      baseRadius: cfg.baseRadius,
      baseHeight: cfg.baseHeight,
      heightAmp: cfg.heightAmp,
      orbitSpeed: cfg.orbitSpeed,
      roomAmpX: cfg.roomAmpX,
      roomAmpZ: cfg.roomAmpZ,
      roomFreqX: cfg.roomFreqX,
      roomFreqZ: cfg.roomFreqZ,
      phase: cfg.phase,
      flapSpeed: cfg.flapSpeed,
      scale: cfg.scale,
      excitement: 0,
      prevPos: initPos.clone(),
      currPos: initPos.clone(),
    });
  });

  // Golden Pixie-Dust Trail Pool
  const trailCount = isLowPower ? 180 : 460;
  const trailPos = new Float32Array(trailCount * 3);
  const trailLife = new Float32Array(trailCount);
  const trailVel = new Float32Array(trailCount * 3);
  const trailSize = new Float32Array(trailCount);
  let trailCursor = 0;

  for (let i = 0; i < trailCount; i++) {
    trailPos[i * 3 + 1] = -999;
    trailLife[i] = 0;
    trailSize[i] = 0.14;
  }

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('aLife', new THREE.BufferAttribute(trailLife, 1));
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSize, 1));

  const trailUniforms = {
    uPixelRatio: { value: pixelRatio },
    uSprite: { value: softGlowTexture },
  };

  const trailMat = new THREE.ShaderMaterial({
    uniforms: trailUniforms,
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      attribute float aLife;
      attribute float aSize;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(
          aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 1.5)) * clamp(aLife, 0.0, 1.0),
          0.0,
          10.0 * uPixelRatio
        );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying float vLife;
      void main() {
        if (vLife <= 0.01) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float alpha = tex.a * vLife * 0.92;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.48) * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;
  group.add(trailPoints);
  disposables.push(trailGeo, trailMat);

  function spawnSparkle(origin: THREE.Vector3, spread: number, life: number, radialSpeed = 0.25) {
    const idx = trailCursor;
    trailCursor = (trailCursor + 1) % trailCount;
    trailPos[idx * 3] = origin.x + (Math.random() - 0.5) * spread;
    trailPos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * spread;
    trailPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * spread;

    const ang = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.7) * radialSpeed;
    trailVel[idx * 3] = Math.cos(ang) * spd;
    trailVel[idx * 3 + 1] = (Math.random() - 0.35) * radialSpeed * 0.9;
    trailVel[idx * 3 + 2] = Math.sin(ang) * spd;

    trailLife[idx] = life;
    trailSize[idx] = 0.15 + Math.random() * 0.22;
  }

  let emitTimer = 0;
  let lastElapsed = 0;

  function pickAvailablePerch(currentIdx: number): number {
    if (perchAnchors.length === 0) return 0;
    const occupied = new Set(
      agents
        .filter((a) => a.isPercher && a.behavior === 'perched')
        .map((a) => a.perchIndex)
    );
    const candidates: number[] = [];
    for (let i = 0; i < perchAnchors.length; i++) {
      if (!occupied.has(i) && i !== currentIdx) candidates.push(i);
    }
    if (candidates.length === 0) return (currentIdx + 1) % perchAnchors.length;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  return {
    group,
    hitProxies,
    triggerBurst: (proxy: THREE.Object3D) => {
      const idx = proxy.userData.butterflyIndex as number | undefined;
      if (idx === undefined || !agents[idx]) return;
      const agent = agents[idx];
      agent.excitement = 1.0;

      // If perched on a leaf, clicking wakes it up into a joyful flight loop!
      if (agent.isPercher && agent.behavior === 'perched') {
        agent.behavior = 'scenic_loop';
        agent.stateTimer = 4.8 + Math.random() * 1.8;
        agent.phase = Math.atan2(agent.currPos.z, agent.currPos.x) - lastElapsed * agent.orbitSpeed;
      }

      for (let s = 0; s < 40; s++) {
        spawnSparkle(agent.currPos, 0.24, 1.05 + Math.random() * 0.45, 0.85);
      }
    },
    update: (delta, elapsed, pointerWorld, pointerStrength) => {
      lastElapsed = elapsed;
      const dt = Math.min(Math.max(delta, 0.001), 0.12);
      emitTimer += dt;
      const emitInterval = isLowPower ? 0.068 : 0.032;
      const shouldEmit = emitTimer >= emitInterval;
      if (shouldEmit) emitTimer = 0;

      for (const agent of agents) {
        agent.excitement = Math.max(0, agent.excitement - dt * 0.52);

        // Perching & occasional take-off state machine for the 6 perching butterflies
        if (agent.isPercher && perchAnchors.length > 0) {
          agent.stateTimer -= dt;
          if (agent.behavior === 'perched' && agent.stateTimer <= 0) {
            agent.behavior = 'scenic_loop';
            agent.stateTimer = 6.2 + Math.random() * 2.8;
            agent.excitement = 0.65;
            agent.phase = Math.atan2(agent.currPos.z, agent.currPos.x) - elapsed * agent.orbitSpeed;
            for (let s = 0; s < 14; s++) {
              spawnSparkle(agent.currPos, 0.16, 0.85, 0.5);
            }
          } else if (agent.behavior === 'scenic_loop' && agent.stateTimer <= 0) {
            agent.behavior = 'perched';
            agent.perchIndex = pickAvailablePerch(agent.perchIndex);
            agent.stateTimer = 7.5 + Math.random() * 5.0;
          }
        } else if (agent.isHybrid) {
          // Hybrid butterflies alternate between orbiting the tree and roaming the wider room
          agent.stateTimer -= dt;
          if (agent.stateTimer <= 0) {
            agent.behavior = agent.behavior === 'room_roam' ? 'free_flying' : 'room_roam';
            agent.stateTimer = 8.0 + Math.random() * 5.5;
          }
        }

        const targetFlight = agent.behavior === 'perched' ? 0.0 : 1.0;
        agent.flightBlend = THREE.MathUtils.damp(agent.flightBlend, targetFlight, 2.2, dt);

        const targetRoom =
          agent.behavior === 'room_roam'
            ? 1.0
            : agent.behavior === 'scenic_loop'
              ? 0.72
              : 0.0;
        agent.roomBlend = THREE.MathUtils.damp(agent.roomBlend, targetRoom, 1.35, dt);

        // 1. Tree-hugging orbital waypoint
        const t = elapsed * agent.orbitSpeed + agent.phase;
        const figure8 = Math.sin(t * 1.7) * 0.24;
        const orbitR = agent.baseRadius + figure8 + agent.excitement * 0.32;
        const orbitY =
          agent.baseHeight +
          Math.sin(elapsed * 1.2 + agent.phase * 1.3) * agent.heightAmp +
          agent.excitement * 0.26;
        const orbitX = Math.cos(t) * orbitR;
        const orbitZ = Math.sin(t) * orbitR;

        // 2. Room-wide sweeping 3D Lissajous waypoint inside the candlelit parlor
        const rx =
          Math.sin(elapsed * agent.roomFreqX + agent.phase) * agent.roomAmpX +
          Math.cos(elapsed * 0.21 + agent.phase * 1.7) * (agent.roomAmpX * 0.34);
        const rz =
          Math.cos(elapsed * agent.roomFreqZ + agent.phase * 1.3) * agent.roomAmpZ +
          Math.sin(elapsed * 0.19 - agent.phase) * (agent.roomAmpZ * 0.34);
        let ry =
          agent.baseHeight +
          Math.sin(elapsed * 0.55 + agent.phase * 0.9) * agent.heightAmp +
          Math.cos(elapsed * 0.33 + agent.phase) * 0.35 +
          agent.excitement * 0.28;
        ry = THREE.MathUtils.clamp(ry, 0.9, 5.55);

        let roomX = rx;
        let roomZ = rz;
        // Softly steer around the tree cone & gifts so room-roamers never clip through branches
        const treeSafeR =
          ry < 5.75
            ? Math.max(0.95, (1.0 - Math.max(0, ry - 0.25) / 5.45) * 2.38 + 0.58)
            : 0.95;
        const distFromCenter = Math.hypot(roomX, roomZ);
        if (distFromCenter < treeSafeR) {
          const push = treeSafeR / Math.max(distFromCenter, 0.02);
          roomX *= push;
          roomZ *= push;
        }
        // Keep comfortably inside the r = 14 velvet curtains and clear of the camera lens
        const maxRoomR = 8.6;
        const postDist = Math.hypot(roomX, roomZ);
        if (postDist > maxRoomR) {
          const pullBack = maxRoomR / postDist;
          roomX *= pullBack;
          roomZ *= pullBack;
        }

        // Blend seamlessly between tree orbit and wide room flight
        _targetPos.set(
          THREE.MathUtils.lerp(orbitX, roomX, agent.roomBlend),
          THREE.MathUtils.lerp(orbitY, ry, agent.roomBlend),
          THREE.MathUtils.lerp(orbitZ, roomZ, agent.roomBlend)
        );

        // Gentle cursor attraction for flying butterflies
        if (pointerStrength > 0.05 && agent.flightBlend > 0.35) {
          _toPointer.subVectors(pointerWorld, _targetPos);
          const dist = _toPointer.length();
          if (dist < 3.4 && dist > 0.12) {
            const pull = (1 - dist / 3.4) * 0.58 * pointerStrength * agent.flightBlend;
            _targetPos.addScaledVector(_toPointer, pull);
            agent.excitement = Math.max(agent.excitement, pull * 1.1);
          }
        }

        // Compute perched pine-leaf anchor waypoint (gentle branch-sway micro motion)
        if (agent.isPercher && perchAnchors.length > 0) {
          const anchor = perchAnchors[agent.perchIndex % perchAnchors.length];
          const boughSway = Math.sin(elapsed * 1.15 + anchor.position.y * 1.9) * 0.018;
          _swayOffset.set(boughSway, 0, boughSway * 0.7);
          _perchPos
            .copy(anchor.position)
            .addScaledVector(anchor.normal, 0.06)
            .add(_swayOffset);

          // Blend smoothly between leaf perch and scenic flight loop
          _targetPos.lerpVectors(_perchPos, _targetPos, agent.flightBlend);
        }

        agent.prevPos.copy(agent.currPos);
        const lerpAlpha = 1 - Math.exp(-3.6 * dt);
        agent.currPos.lerp(_targetPos, lerpAlpha);
        agent.root.position.copy(agent.currPos);

        // Orientation: align along flight vector when airborne, or perch gently facing outward on leaf
        if (agent.flightBlend > 0.25) {
          _forward.subVectors(agent.currPos, agent.prevPos);
          if (_forward.lengthSq() > 0.000001) {
            _lookTarget.copy(agent.currPos).add(_forward);
            agent.root.lookAt(_lookTarget);
            agent.root.rotateX(-0.22);
          }
        } else if (agent.isPercher && perchAnchors.length > 0) {
          const anchor = perchAnchors[agent.perchIndex % perchAnchors.length];
          _perchLook
            .copy(agent.currPos)
            .add(anchor.normal)
            .add(_upOffset);
          agent.root.lookAt(_perchLook);
          agent.root.rotateX(-0.35);
        }

        // Wing flapping: always active—calm rhythmic basking flaps when perched on leaves, rapid beats in flight!
        const perchFlapFreq = 4.2 + (agent.phase % 1.0) * 0.8;
        const flightFlapFreq = agent.flapSpeed * (1 + agent.excitement * 0.72);
        const activeFlapFreq = THREE.MathUtils.lerp(perchFlapFreq, flightFlapFreq, agent.flightBlend);
        const activeFlapAmp = THREE.MathUtils.lerp(0.62, 0.74, agent.flightBlend);
        const activeFlapBase = THREE.MathUtils.lerp(0.28, 0.18, agent.flightBlend);

        const flapAngle = Math.sin(elapsed * activeFlapFreq + agent.phase * 2.0) * activeFlapAmp + activeFlapBase;
        agent.leftWingPivot.rotation.z = -flapAngle;
        agent.rightWingPivot.rotation.z = flapAngle;

        const auraScale =
          THREE.MathUtils.lerp(0.56, 0.72, agent.flightBlend) +
          0.12 * Math.sin(elapsed * 3.0 + agent.phase) +
          agent.excitement * 0.3;
        agent.auraSprite.scale.set(auraScale, auraScale, 1);

        if (shouldEmit && (agent.flightBlend > 0.35 || Math.random() > 0.78)) {
          spawnSparkle(
            agent.currPos,
            0.14,
            agent.flightBlend > 0.35 ? 0.9 : 0.65,
            agent.excitement > 0.2 ? 0.45 : 0.2
          );
        }
      }

      let anyTrailAlive = false;
      for (let i = 0; i < trailCount; i++) {
        if (trailLife[i] > 0) {
          anyTrailAlive = true;
          trailLife[i] = Math.max(0, trailLife[i] - dt * 0.85);
          trailPos[i * 3] += trailVel[i * 3] * dt;
          trailPos[i * 3 + 1] += trailVel[i * 3 + 1] * dt;
          trailPos[i * 3 + 2] += trailVel[i * 3 + 2] * dt;
        }
      }
      if (anyTrailAlive || shouldEmit) {
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.attributes.aLife.needsUpdate = true;
        trailGeo.attributes.aSize.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
