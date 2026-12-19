import * as THREE from 'three';

export interface HeartLocketHandle {
  group: THREE.Group;
  hitProxy: THREE.Object3D;
  setHovered: (hovered: boolean) => void;
  setOpen: (open: boolean) => void;
  triggerOpenBurst: () => void;
  update: (delta: number, elapsed: number, revealY?: number) => void;
  dispose: () => void;
}

function createCircleShape(radius: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return s;
}

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const sx = Math.cos(a) * r;
    const sy = -Math.sin(a) * r;
    if (i === 0) s.moveTo(sx, sy);
    else s.lineTo(sx, sy);
  }
  s.closePath();
  return s;
}

export function createHeartLocket(
  softGlowTexture: THREE.Texture,
  pixelRatio: number,
  isLowPower: boolean
): HeartLocketHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Float gracefully in front of the center-right outer pine boughs at eye level
  const anchorPos = new THREE.Vector3(0.46, 2.54, 1.76);
  const root = new THREE.Group();
  root.position.copy(anchorPos);
  group.add(root);

  const locketPivot = new THREE.Group();
  root.add(locketPivot);

  const roseGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd788,
    emissive: 0xd18a2d,
    emissiveIntensity: 0.36,
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: isLowPower ? 0.0 : 1.0,
    clearcoatRoughness: 0.08,
  });

  const innerFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe9be,
    emissive: 0xffbc58,
    emissiveIntensity: 0.65,
    metalness: 0.72,
    roughness: 0.22,
  });

  const emeraldInlayMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e6f46,
    emissive: 0x0f4c2c,
    emissiveIntensity: 0.45,
    metalness: 0.25,
    roughness: 0.16,
    clearcoat: isLowPower ? 0.0 : 1.0,
  });

  const memoryTintMat = new THREE.MeshBasicMaterial({
    color: 0xffdfa8,
  });

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  disposables.push(roseGoldMat, innerFrameMat, emeraldInlayMat, memoryTintMat, hitMat);

  // Back body of the round holiday medallion locket
  const outerShape = createCircleShape(0.16);
  const backGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 32,
  });
  backGeo.translate(0, 0, -0.028);

  const backMesh = new THREE.Mesh(backGeo, roseGoldMat);
  backMesh.castShadow = !isLowPower;
  locketPivot.add(backMesh);

  // Glowing golden inner portrait recess revealed when hinged lid swings open
  const innerShape = createCircleShape(0.128);
  const innerGeo = new THREE.ShapeGeometry(innerShape, 28);
  const innerPortrait = new THREE.Mesh(innerGeo, memoryTintMat);
  innerPortrait.position.z = 0.018;
  locketPivot.add(innerPortrait);

  const innerRimGeo = new THREE.ExtrudeGeometry(innerShape, {
    depth: 0.006,
    bevelEnabled: false,
    curveSegments: 28,
  });
  const innerRim = new THREE.Mesh(innerRimGeo, innerFrameMat);
  innerRim.position.z = 0.012;
  locketPivot.add(innerRim);

  // Hinged front medallion lid (pivoted on left rim so it opens like a vintage pocket keepsake)
  const hingeX = -0.17;
  const lidPivot = new THREE.Group();
  lidPivot.position.set(hingeX, 0, 0.016);

  const frontGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 32,
  });
  const frontMesh = new THREE.Mesh(frontGeo, roseGoldMat);
  frontMesh.position.set(-hingeX, 0, 0);
  frontMesh.castShadow = !isLowPower;
  lidPivot.add(frontMesh);

  // Deep emerald enamel circular face inlay on front cover
  const inlayShape = createCircleShape(0.118);
  const inlayGeo = new THREE.ExtrudeGeometry(inlayShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 28,
  });
  const inlayMesh = new THREE.Mesh(inlayGeo, emeraldInlayMat);
  inlayMesh.position.set(-hingeX, 0, 0.028);
  lidPivot.add(inlayMesh);

  // Raised glowing golden 5-point Christmas star emblem centered on the front lid
  const gemShape = createStarShape(0.088, 0.036, 5);
  const gemGeo = new THREE.ExtrudeGeometry(gemShape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 12,
  });
  const gemMesh = new THREE.Mesh(gemGeo, innerFrameMat);
  gemMesh.position.set(-hingeX, 0, 0.036);
  lidPivot.add(gemMesh);

  locketPivot.add(lidPivot);
  disposables.push(inlayGeo);

  // Top bail ring & delicate golden suspension thread
  const bailGeo = new THREE.TorusGeometry(0.028, 0.007, 10, 20);
  const bailMesh = new THREE.Mesh(bailGeo, roseGoldMat);
  bailMesh.position.set(0, 0.195, 0);
  locketPivot.add(bailMesh);

  const threadGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.24, 6);
  const threadMesh = new THREE.Mesh(threadGeo, innerFrameMat);
  threadMesh.position.set(0, 0.32, 0);
  locketPivot.add(threadMesh);

  // Soft warm golden-rose halo behind the floating locket
  const auraMat = new THREE.SpriteMaterial({
    map: softGlowTexture,
    color: 0xffc67d,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.scale.set(0.86, 0.86, 1);
  locketPivot.add(auraSprite);

  let locketLight: THREE.PointLight | null = null;
  if (!isLowPower) {
    locketLight = new THREE.PointLight(0xffbf75, 0.52, 2.1, 1.8);
    locketLight.position.set(0, 0, 0.14);
    locketPivot.add(locketLight);
  }

  // Invisible click/hover hit proxy on Layer 4
  const hitGeo = new THREE.SphereGeometry(0.32, 12, 12);
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.layers.set(4);
  locketPivot.add(hitProxy);

  disposables.push(
    backGeo,
    innerGeo,
    innerRimGeo,
    frontGeo,
    gemGeo,
    bailGeo,
    threadGeo,
    auraMat,
    hitGeo
  );

  // Subtle rose-gold sparkle burst pool on click/open
  const sparkleCount = 64;
  const sPos = new Float32Array(sparkleCount * 3);
  const sVel = new Float32Array(sparkleCount * 3);
  const sLife = new Float32Array(sparkleCount);
  const sSize = new Float32Array(sparkleCount);
  let sCursor = 0;

  for (let i = 0; i < sparkleCount; i++) {
    sPos[i * 3 + 1] = -999;
    sLife[i] = 0;
    sSize[i] = 0.16;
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
        gl_PointSize = clamp(aSize * uPixelRatio * (145.0 / max(-mvPosition.z, 1.5)) * clamp(aLife, 0.0, 1.0), 0.0, 8.5 * uPixelRatio);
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
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.56) * tex.rgb, alpha);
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

  function spawnSparkle(spread: number, speed: number, life: number) {
    const i = sCursor;
    sCursor = (sCursor + 1) % sparkleCount;
    sPos[i * 3] = root.position.x + (Math.random() - 0.5) * spread;
    sPos[i * 3 + 1] = root.position.y + (Math.random() - 0.5) * spread;
    sPos[i * 3 + 2] = root.position.z + (Math.random() - 0.5) * spread;

    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.4) * Math.PI;
    const spd = speed * (0.5 + Math.random() * 0.7);
    sVel[i * 3] = Math.cos(theta) * Math.cos(phi) * spd;
    sVel[i * 3 + 1] = Math.sin(phi) * spd + 0.14;
    sVel[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * spd;

    sLife[i] = life;
    sSize[i] = 0.14 + Math.random() * 0.18;
  }

  let isHovered = false;
  let isOpen = false;
  let hoverAmount = 0;
  let openAmount = 0;
  let spinImpulse = 0;
  let emitTimer = 0;

  return {
    group,
    hitProxy,
    setHovered: (hovered: boolean) => {
      isHovered = hovered;
    },
    setOpen: (open: boolean) => {
      isOpen = open;
    },
    triggerOpenBurst: () => {
      spinImpulse = Math.PI * 0.18;
      for (let i = 0; i < 28; i++) {
        spawnSparkle(0.18, 0.58, 1.0 + Math.random() * 0.4);
      }
    },
    update: (delta: number, elapsed: number, revealY = 99) => {
      const dt = Math.min(Math.max(delta, 0.001), 0.1);

      hoverAmount = THREE.MathUtils.damp(hoverAmount, isHovered ? 1 : 0, 8.0, dt);
      openAmount = THREE.MathUtils.damp(openAmount, isOpen ? 1 : 0, 6.5, dt);
      spinImpulse = THREE.MathUtils.damp(spinImpulse, 0, 4.5, dt);

      const revealScale = THREE.MathUtils.clamp((revealY - (anchorPos.y - 0.1)) / 0.55, 0, 1);
      root.visible = revealScale > 0.02;

      // Gentle floating levitation & subtle pendulum sway
      const floatY = Math.sin(elapsed * 1.55) * 0.045;
      const swayZ = Math.sin(elapsed * 1.15) * 0.045;
      const swayY = Math.sin(elapsed * 0.85) * 0.24;

      root.position.y = anchorPos.y + floatY + hoverAmount * 0.025;
      locketPivot.rotation.z = swayZ;
      locketPivot.rotation.y = swayY + spinImpulse + (isOpen ? -0.18 : 0);

      const smoothReveal = revealScale * revealScale * (3 - 2 * revealScale);
      const scaleVal = (1.0 + hoverAmount * 0.12 + openAmount * 0.06) * Math.max(0.001, smoothReveal);
      locketPivot.scale.setScalar(scaleVal);

      // Hinged heart locket lid swings open gracefully when viewing photo memory
      lidPivot.rotation.y = -openAmount * 1.48;

      const glowPulse = 0.88 + 0.12 * Math.sin(elapsed * 2.6);
      roseGoldMat.emissiveIntensity = (0.36 + hoverAmount * 0.28 + openAmount * 0.2) * glowPulse;
      emeraldInlayMat.emissiveIntensity = (0.45 + hoverAmount * 0.35) * glowPulse;
      innerFrameMat.emissiveIntensity = (0.65 + hoverAmount * 0.42) * glowPulse;
      auraMat.opacity = (0.18 + hoverAmount * 0.2 + openAmount * 0.16) * glowPulse;
      auraSprite.scale.setScalar(0.84 + hoverAmount * 0.22 + openAmount * 0.15);
      if (locketLight) {
        locketLight.intensity = (0.48 + hoverAmount * 0.55 + openAmount * 0.45) * glowPulse;
      }

      emitTimer += dt;
      if (emitTimer >= 0.22 && (hoverAmount > 0.2 || openAmount > 0.2 || Math.random() > 0.65)) {
        emitTimer = 0;
        spawnSparkle(0.24, 0.2, 0.85);
      }

      let anySparkleAlive = false;
      for (let i = 0; i < sparkleCount; i++) {
        if (sLife[i] > 0) {
          anySparkleAlive = true;
          sLife[i] = Math.max(0, sLife[i] - dt * 0.9);
          sPos[i * 3] += sVel[i * 3] * dt;
          sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
          sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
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
