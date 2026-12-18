import * as THREE from 'three';
import { createGiftWrapTexture } from './textures';

export interface GiftToggleResult {
  index: number;
  isOpen: boolean;
}

export interface GiftBoxSystemHandle {
  group: THREE.Group;
  hitProxies: THREE.Object3D[];
  setHovered: (proxy: THREE.Object3D | null) => void;
  toggleGift: (proxy: THREE.Object3D) => GiftToggleResult | null;
  update: (delta: number, elapsed: number) => void;
  dispose: () => void;
}

interface GiftSpec {
  x: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  d: number;
  wrapBase: string;
  wrapAccent: string;
  ribbonColor: number;
  ribbonEmissive: number;
  glowColor: number;
}

interface GiftAgent {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  lidPivot: THREE.Group;
  keepsake: THREE.Mesh;
  keepsakeHalo: THREE.Sprite;
  innerGlowMesh: THREE.Mesh;
  innerLight: THREE.PointLight | null;
  ribbonMat: THREE.MeshPhysicalMaterial;
  floorHaloMat: THREE.MeshBasicMaterial;
  hitProxy: THREE.Mesh;
  baseH: number;
  isOpen: boolean;
  isHovered: boolean;
  openProgress: number;
  openVelocity: number;
  hoverAmount: number;
  hopTimer: number;
  phase: number;
}

const _tmpWorldPos = new THREE.Vector3();

function createSculptedBow(ribbonMat: THREE.Material, scaleFactor: number): THREE.Group {
  const bowGroup = new THREE.Group();

  const loopGeo = new THREE.TorusGeometry(0.068 * scaleFactor, 0.017 * scaleFactor, 10, 20);
  const loopAngles = [Math.PI * 0.22, -Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.78];

  for (const ang of loopAngles) {
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.scale.set(1.25, 0.72, 0.85);
    loop.rotation.y = ang;
    loop.rotation.z = 0.26;
    loop.position.set(Math.cos(ang) * 0.048 * scaleFactor, 0.025 * scaleFactor, -Math.sin(ang) * 0.048 * scaleFactor);
    bowGroup.add(loop);
  }

  const knotGeo = new THREE.SphereGeometry(0.028 * scaleFactor, 12, 10);
  const knot = new THREE.Mesh(knotGeo, ribbonMat);
  knot.scale.set(1.1, 0.8, 1.1);
  knot.position.y = 0.022 * scaleFactor;
  bowGroup.add(knot);

  return bowGroup;
}

export function createGiftBoxSystem(
  softGlowTexture: THREE.Texture,
  pixelRatio: number,
  isLowPower: boolean
): GiftBoxSystemHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const agents: GiftAgent[] = [];
  const hitProxies: THREE.Object3D[] = [];

  const specs: GiftSpec[] = [
    {
      x: -0.88,
      z: 1.28,
      rotY: 0.34,
      w: 0.56,
      h: 0.38,
      d: 0.5,
      wrapBase: '#7d1522',
      wrapAccent: '#a82334',
      ribbonColor: 0xffd57a,
      ribbonEmissive: 0xb87e28,
      glowColor: 0xffcf70,
    },
    {
      x: 0.86,
      z: 1.26,
      rotY: -0.42,
      w: 0.52,
      h: 0.33,
      d: 0.46,
      wrapBase: '#134e31',
      wrapAccent: '#22754b',
      ribbonColor: 0xffe4a8,
      ribbonEmissive: 0xb88635,
      glowColor: 0xffe094,
    },
    {
      x: -0.04,
      z: 1.56,
      rotY: 0.12,
      w: 0.4,
      h: 0.28,
      d: 0.4,
      wrapBase: '#dfd0b8',
      wrapAccent: '#c4a984',
      ribbonColor: 0xc92238,
      ribbonEmissive: 0x6b111c,
      glowColor: 0xffd482,
    },
    {
      x: -1.46,
      z: 0.36,
      rotY: 0.85,
      w: 0.5,
      h: 0.44,
      d: 0.44,
      wrapBase: '#193563',
      wrapAccent: '#2b5291',
      ribbonColor: 0xffcf6e,
      ribbonEmissive: 0xa67022,
      glowColor: 0xffd67d,
    },
    {
      x: 1.44,
      z: 0.42,
      rotY: -0.92,
      w: 0.54,
      h: 0.36,
      d: 0.46,
      wrapBase: '#691529',
      wrapAccent: '#94223d',
      ribbonColor: 0xffd888,
      ribbonEmissive: 0xa87424,
      glowColor: 0xffd175,
    },
    {
      x: 0.62,
      z: -1.32,
      rotY: 2.55,
      w: 0.52,
      h: 0.4,
      d: 0.48,
      wrapBase: '#195436',
      wrapAccent: '#2a754f',
      ribbonColor: 0xffe1a0,
      ribbonEmissive: 0xa3732c,
      glowColor: 0xffd682,
    },
  ];

  const keepsakeGeo = new THREE.OctahedronGeometry(0.085, 0);
  disposables.push(keepsakeGeo);

  specs.forEach((spec, idx) => {
    const root = new THREE.Group();
    root.position.set(spec.x, 0.02, spec.z);
    root.rotation.y = spec.rotY;

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const wrapTex = createGiftWrapTexture(spec.wrapBase, spec.wrapAccent);
    const wrapMat = new THREE.MeshStandardMaterial({
      map: wrapTex,
      roughness: 0.54,
      metalness: 0.14,
      emissive: spec.glowColor,
      emissiveIntensity: 0.06,
    });
    const innerVelvetMat = new THREE.MeshStandardMaterial({
      color: 0x24120c,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: spec.ribbonColor,
      emissive: spec.ribbonEmissive,
      emissiveIntensity: 0.34,
      roughness: 0.24,
      metalness: 0.48,
      clearcoat: isLowPower ? 0.0 : 0.7,
      clearcoatRoughness: 0.18,
    });
    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: spec.glowColor,
      transparent: true,
      opacity: 0.28,
    });
    const keepsakeMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff0c4,
      emissive: spec.glowColor,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.75,
      clearcoat: isLowPower ? 0.0 : 1.0,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    disposables.push(wrapTex, wrapMat, innerVelvetMat, ribbonMat, innerGlowMat, keepsakeMat, hitMat);

    // Hollow lower box (bottom + 4 walls so opening reveals a real glowing interior cavity)
    const { w, h, d } = spec;
    const wallT = 0.026;
    const lidH = 0.072;
    const baseH = h - lidH * 0.35;

    const bottomGeo = new THREE.BoxGeometry(w, wallT, d);
    const frontBackWallGeo = new THREE.BoxGeometry(w, baseH, wallT);
    const sideWallGeo = new THREE.BoxGeometry(wallT, baseH, d - wallT * 2);
    const innerPadGeo = new THREE.PlaneGeometry(w - wallT * 2.2, d - wallT * 2.2);

    const bottomMesh = new THREE.Mesh(bottomGeo, wrapMat);
    bottomMesh.position.y = wallT * 0.5;
    bottomMesh.receiveShadow = !isLowPower;

    const frontWall = new THREE.Mesh(frontBackWallGeo, wrapMat);
    frontWall.position.set(0, baseH * 0.5, d * 0.5 - wallT * 0.5);
    frontWall.castShadow = !isLowPower;
    frontWall.receiveShadow = !isLowPower;

    const backWall = new THREE.Mesh(frontBackWallGeo, wrapMat);
    backWall.position.set(0, baseH * 0.5, -d * 0.5 + wallT * 0.5);
    backWall.castShadow = !isLowPower;
    backWall.receiveShadow = !isLowPower;

    const leftWall = new THREE.Mesh(sideWallGeo, wrapMat);
    leftWall.position.set(-w * 0.5 + wallT * 0.5, baseH * 0.5, 0);
    leftWall.castShadow = !isLowPower;
    leftWall.receiveShadow = !isLowPower;

    const rightWall = new THREE.Mesh(sideWallGeo, wrapMat);
    rightWall.position.set(w * 0.5 - wallT * 0.5, baseH * 0.5, 0);
    rightWall.castShadow = !isLowPower;
    rightWall.receiveShadow = !isLowPower;

    const innerCavityFloor = new THREE.Mesh(innerPadGeo, innerVelvetMat);
    innerCavityFloor.rotation.x = -Math.PI / 2;
    innerCavityFloor.position.y = wallT + 0.004;

    const innerGlowMesh = new THREE.Mesh(innerPadGeo, innerGlowMat);
    innerGlowMesh.rotation.x = -Math.PI / 2;
    innerGlowMesh.position.y = wallT + 0.01;

    bodyGroup.add(
      bottomMesh,
      frontWall,
      backWall,
      leftWall,
      rightWall,
      innerCavityFloor,
      innerGlowMesh
    );
    disposables.push(bottomGeo, frontBackWallGeo, sideWallGeo, innerPadGeo);

    // Satin ribbon bands around the lower box
    const ribW = 0.056;
    const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(ribW, baseH, wallT + 0.008), ribbonMat);
    frontStrap.position.set(0, baseH * 0.5, d * 0.5 - wallT * 0.5);
    const backStrap = new THREE.Mesh(frontStrap.geometry, ribbonMat);
    backStrap.position.set(0, baseH * 0.5, -d * 0.5 + wallT * 0.5);
    const leftStrap = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.008, baseH, ribW), ribbonMat);
    leftStrap.position.set(-w * 0.5 + wallT * 0.5, baseH * 0.5, 0);
    const rightStrap = new THREE.Mesh(leftStrap.geometry, ribbonMat);
    rightStrap.position.set(w * 0.5 - wallT * 0.5, baseH * 0.5, 0);

    bodyGroup.add(frontStrap, backStrap, leftStrap, rightStrap);
    disposables.push(frontStrap.geometry, leftStrap.geometry);

    // Hinged Lid Group (pivots around back-top edge z = -d / 2)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, baseH, -d * 0.5);

    const lidGeo = new THREE.BoxGeometry(w + 0.036, lidH, d + 0.036);
    const lidMesh = new THREE.Mesh(lidGeo, wrapMat);
    lidMesh.position.set(0, lidH * 0.25, d * 0.5);
    lidMesh.castShadow = !isLowPower;
    lidMesh.receiveShadow = !isLowPower;
    lidPivot.add(lidMesh);

    const lidRibZGeo = new THREE.BoxGeometry(ribW, lidH + 0.01, d + 0.044);
    const lidRibXGeo = new THREE.BoxGeometry(w + 0.044, lidH + 0.01, ribW);
    const lidRibZ = new THREE.Mesh(lidRibZGeo, ribbonMat);
    lidRibZ.position.set(0, lidH * 0.25, d * 0.5);
    const lidRibX = new THREE.Mesh(lidRibXGeo, ribbonMat);
    lidRibX.position.set(0, lidH * 0.25, d * 0.5);
    lidPivot.add(lidRibZ, lidRibX);

    const bow = createSculptedBow(ribbonMat, Math.min(w, d) * 1.9);
    bow.position.set(0, lidH * 0.76, d * 0.5);
    lidPivot.add(bow);

    bodyGroup.add(lidPivot);
    disposables.push(lidGeo, lidRibZGeo, lidRibXGeo);
    bow.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        disposables.push(child.geometry);
      }
    });

    // Magical Floating Keepsake Jewel + Inner PointLight inside each box
    const keepsake = new THREE.Mesh(keepsakeGeo, keepsakeMat);
    keepsake.position.set(0, baseH * 0.45, 0);
    keepsake.scale.setScalar(0.01);
    bodyGroup.add(keepsake);

    const keepsakeHaloMat = new THREE.SpriteMaterial({
      map: softGlowTexture,
      color: spec.glowColor,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const keepsakeHalo = new THREE.Sprite(keepsakeHaloMat);
    keepsakeHalo.scale.set(0.55, 0.55, 1);
    keepsake.add(keepsakeHalo);
    disposables.push(keepsakeHaloMat);

    let innerLight: THREE.PointLight | null = null;
    if (!isLowPower) {
      innerLight = new THREE.PointLight(spec.glowColor, 0.14, 2.2, 1.8);
      innerLight.position.set(0, baseH * 0.68, 0);
      bodyGroup.add(innerLight);
    }

    // Soft warm glow pool lying flat underneath each wrapped gift on the crimson rug
    const floorHaloGeo = new THREE.PlaneGeometry(w * 2.2, d * 2.2);
    const floorHaloMat = new THREE.MeshBasicMaterial({
      map: softGlowTexture,
      color: spec.glowColor,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const floorHalo = new THREE.Mesh(floorHaloGeo, floorHaloMat);
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.set(0, 0.008, 0);
    root.add(floorHalo);
    disposables.push(floorHaloGeo, floorHaloMat);

    // Invisible click/hover hit box covering the gift + bow
    const hitGeo = new THREE.BoxGeometry(w + 0.14, h + 0.18, d + 0.14);
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.position.set(0, h * 0.5, 0);
    hitProxy.layers.set(3);
    hitProxy.userData.giftIndex = idx;
    bodyGroup.add(hitProxy);
    hitProxies.push(hitProxy);
    disposables.push(hitGeo);

    group.add(root);

    agents.push({
      root,
      bodyGroup,
      lidPivot,
      keepsake,
      keepsakeHalo,
      innerGlowMesh,
      innerLight,
      ribbonMat,
      floorHaloMat,
      hitProxy,
      baseH,
      isOpen: false,
      isHovered: false,
      openProgress: 0,
      openVelocity: 0,
      hoverAmount: 0,
      hopTimer: 0,
      phase: idx * 1.15,
    });
  });

  // Warm Golden Magic Sparkle Pool emitted when gift boxes open & glow
  const sparkleCount = isLowPower ? 80 : 220;
  const sPos = new Float32Array(sparkleCount * 3);
  const sVel = new Float32Array(sparkleCount * 3);
  const sLife = new Float32Array(sparkleCount);
  const sSize = new Float32Array(sparkleCount);
  let sCursor = 0;

  for (let i = 0; i < sparkleCount; i++) {
    sPos[i * 3 + 1] = -999;
    sLife[i] = 0;
    sSize[i] = 0.14;
  }

  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkleGeo.setAttribute('aLife', new THREE.BufferAttribute(sLife, 1));
  sparkleGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));

  const sparkleUniforms = {
    uPixelRatio: { value: pixelRatio },
    uSprite: { value: softGlowTexture },
  };

  const sparkleMat = new THREE.ShaderMaterial({
    uniforms: sparkleUniforms,
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      attribute float aLife;
      attribute float aSize;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio * (150.0 / max(-mvPosition.z, 1.5)) * clamp(aLife, 0.0, 1.0), 0.0, 9.0 * uPixelRatio);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying float vLife;
      void main() {
        if (vLife <= 0.01) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float alpha = tex.a * vLife * 0.9;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.45) * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.frustumCulled = false;
  group.add(sparklePoints);
  disposables.push(sparkleGeo, sparkleMat);

  function spawnSparkle(origin: THREE.Vector3, spread: number, upSpeed: number, life: number) {
    const i = sCursor;
    sCursor = (sCursor + 1) % sparkleCount;
    sPos[i * 3] = origin.x + (Math.random() - 0.5) * spread;
    sPos[i * 3 + 1] = origin.y + Math.random() * 0.08;
    sPos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * spread;

    const ang = Math.random() * Math.PI * 2;
    const hSpd = 0.06 + Math.random() * 0.16;
    sVel[i * 3] = Math.cos(ang) * hSpd;
    sVel[i * 3 + 1] = upSpeed * (0.65 + Math.random() * 0.65);
    sVel[i * 3 + 2] = Math.sin(ang) * hSpd;

    sLife[i] = life;
    sSize[i] = 0.14 + Math.random() * 0.16;
  }

  let ambientEmitTimer = 0;

  return {
    group,
    hitProxies,
    setHovered: (proxy: THREE.Object3D | null) => {
      const targetIdx = proxy?.userData.giftIndex as number | undefined;
      for (let i = 0; i < agents.length; i++) {
        agents[i].isHovered = targetIdx === i;
      }
    },
    toggleGift: (proxy: THREE.Object3D) => {
      const idx = proxy.userData.giftIndex as number | undefined;
      if (idx === undefined || !agents[idx]) return null;
      const agent = agents[idx];
      agent.isOpen = !agent.isOpen;
      agent.hopTimer = 1.0;

      if (agent.isOpen) {
        _tmpWorldPos.set(agent.root.position.x, agent.root.position.y + agent.baseH * 0.9, agent.root.position.z);
        for (let s = 0; s < 26; s++) {
          spawnSparkle(_tmpWorldPos, 0.26, 0.62, 1.05 + Math.random() * 0.45);
        }
      }
      return { index: idx, isOpen: agent.isOpen };
    },
    update: (delta: number, elapsed: number) => {
      const dt = Math.min(Math.max(delta, 0.001), 0.1);
      ambientEmitTimer += dt;
      const shouldEmitAmbient = ambientEmitTimer >= 0.09;
      if (shouldEmitAmbient) ambientEmitTimer = 0;

      for (const agent of agents) {
        // Gentle spring-damped lid open/close physics
        const target = agent.isOpen ? 1.0 : 0.0;
        const stiffness = agent.isOpen ? 46.0 : 54.0;
        const damping = agent.isOpen ? 9.5 : 12.0;
        const force = (target - agent.openProgress) * stiffness;
        agent.openVelocity += (force - agent.openVelocity * damping) * dt;
        agent.openProgress = THREE.MathUtils.clamp(agent.openProgress + agent.openVelocity * dt, -0.02, 1.15);

        // Gentle hinged lid swing (-1.92 rad backward when opened, plus soft breathing wobble)
        const openBreath = agent.isOpen ? Math.sin(elapsed * 2.1 + agent.phase) * 0.025 * agent.openProgress : 0;
        agent.lidPivot.rotation.x = -Math.max(0, agent.openProgress) * 1.9 + openBreath;

        // Cute gentle hop & squish when clicked
        if (agent.hopTimer > 0) {
          agent.hopTimer = Math.max(0, agent.hopTimer - dt * 2.4);
        }
        const hopPhase = (1 - agent.hopTimer) * Math.PI;
        const hopHeight = agent.hopTimer > 0 ? Math.sin(hopPhase) * 0.075 : 0;

        agent.hoverAmount = THREE.MathUtils.damp(agent.hoverAmount, agent.isHovered ? 1 : 0, 8.0, dt);
        const hoverLift = agent.hoverAmount * 0.022;
        const scalePulse = 1 + agent.hoverAmount * 0.045;
        const squishY = agent.hopTimer > 0 ? 1 + Math.sin(hopPhase * 2) * 0.045 : 1;

        agent.bodyGroup.position.y = hopHeight + hoverLift;
        agent.bodyGroup.scale.set(scalePulse, scalePulse * squishY, scalePulse);

        // Soft glowing keepsake rising out of the open box
        const reveal = THREE.MathUtils.clamp(agent.openProgress, 0, 1);
        agent.keepsake.scale.setScalar(0.01 + reveal * 0.99);
        agent.keepsake.position.y =
          agent.baseH * 0.48 + reveal * 0.34 + Math.sin(elapsed * 2.4 + agent.phase) * 0.028 * reveal;
        agent.keepsake.rotation.y = elapsed * 1.25 + agent.phase;
        agent.keepsake.rotation.z = Math.sin(elapsed * 1.6 + agent.phase) * 0.15;

        const glowPulse = 0.85 + 0.15 * Math.sin(elapsed * 2.8 + agent.phase);
        (agent.keepsakeHalo.material as THREE.SpriteMaterial).opacity = reveal * 0.65 * glowPulse;
        (agent.innerGlowMesh.material as THREE.MeshBasicMaterial).opacity = 0.2 + reveal * 0.68 * glowPulse;

        if (agent.innerLight) {
          agent.innerLight.intensity = (0.14 + reveal * 1.15) * glowPulse;
        }
        agent.ribbonMat.emissiveIntensity = (0.28 + agent.hoverAmount * 0.25 + reveal * 0.16) * glowPulse;
        agent.floorHaloMat.opacity = (0.22 + agent.hoverAmount * 0.12 + reveal * 0.2) * glowPulse;

        if (shouldEmitAmbient && reveal > 0.45 && Math.random() > 0.35) {
          _tmpWorldPos.set(
            agent.root.position.x,
            agent.root.position.y + agent.baseH + 0.12,
            agent.root.position.z
          );
          spawnSparkle(_tmpWorldPos, 0.22, 0.34, 0.85 + Math.random() * 0.35);
        }
      }

      let anySparkleAlive = false;
      for (let i = 0; i < sparkleCount; i++) {
        if (sLife[i] > 0) {
          anySparkleAlive = true;
          sLife[i] = Math.max(0, sLife[i] - dt * 0.92);
          sPos[i * 3] += sVel[i * 3] * dt;
          sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
          sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
          sVel[i * 3 + 1] *= 1 - dt * 0.6;
        }
      }
      if (anySparkleAlive) {
        sparkleGeo.attributes.position.needsUpdate = true;
        sparkleGeo.attributes.aLife.needsUpdate = true;
        sparkleGeo.attributes.aSize.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
