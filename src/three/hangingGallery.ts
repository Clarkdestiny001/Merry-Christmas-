import * as THREE from 'three';
import type { KeepsakeMemoryConfig } from '../data/keepsakeMemories';

export interface HangingGalleryHandle {
  group: THREE.Group;
  hitProxies: THREE.Object3D[];
  setHoveredId: (memoryId: string | null) => void;
  setOpenId: (memoryId: string | null) => void;
  triggerBurst: (memoryId: string) => void;
  updatePhotos: (photoUrls: Record<string, string>) => void;
  update: (delta: number, elapsed: number, revealY?: number) => void;
  dispose: () => void;
}

interface GalleryItemState {
  id: string;
  kind: 'locket' | 'photo';
  root: THREE.Group;
  pivot: THREE.Group;
  lidPivot?: THREE.Group;
  auraSprite: THREE.Sprite;
  auraMat: THREE.SpriteMaterial;
  photoCanvas?: HTMLCanvasElement;
  photoTexture?: THREE.CanvasTexture;
  loadedUrl?: string;
  anchorPos: THREE.Vector3;
  baseYaw: number;
  baseTiltZ: number;
  phase: number;
  hoverAmount: number;
  openAmount: number;
  spinImpulse: number;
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

function paintThumbnailCanvas(canvas: HTMLCanvasElement, imgUrl: string, onDone: () => void) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm placeholder shimmer while thumbnail decodes
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, '#3a2214');
  grad.addColorStop(1, '#1e110a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const img = new Image();
  img.decoding = 'async';
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const iw = img.naturalWidth || 1;
    const ih = img.naturalHeight || 1;
    const targetRatio = canvas.width / canvas.height;
    const imgRatio = iw / ih;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (imgRatio > targetRatio) {
      sw = ih * targetRatio;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / targetRatio;
      sy = (ih - sh) * 0.5;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    onDone();
  };
  img.onerror = () => {
    onDone();
  };
  img.src = imgUrl;
}

export function createHangingGallery(
  memories: KeepsakeMemoryConfig[],
  softGlowTexture: THREE.Texture,
  pixelRatio: number,
  isLowPower: boolean
): HangingGalleryHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const items: GalleryItemState[] = [];
  const hitProxies: THREE.Object3D[] = [];

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd788,
    emissive: 0xd18a2d,
    emissiveIntensity: 0.36,
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: isLowPower ? 0.0 : 1.0,
    clearcoatRoughness: 0.08,
  });

  const brightGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe9be,
    emissive: 0xffbc58,
    emissiveIntensity: 0.65,
    metalness: 0.72,
    roughness: 0.22,
  });

  const crimsonInlayMat = new THREE.MeshPhysicalMaterial({
    color: 0x9e1b30,
    emissive: 0x69101f,
    emissiveIntensity: 0.52,
    metalness: 0.24,
    roughness: 0.16,
    clearcoat: isLowPower ? 0.0 : 1.0,
  });

  const polaroidFrameMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead7,
    emissive: 0x3b2a19,
    emissiveIntensity: 0.14,
    roughness: 0.62,
    metalness: 0.04,
  });

  const innerMemoryTintMat = new THREE.MeshBasicMaterial({ color: 0xffdfa8 });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  disposables.push(
    goldMat,
    brightGoldMat,
    crimsonInlayMat,
    polaroidFrameMat,
    innerMemoryTintMat,
    hitMat
  );

  // Shared geometries
  const outerCircleShape = createCircleShape(0.155);
  const backCircleGeo = new THREE.ExtrudeGeometry(outerCircleShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.013,
    bevelSegments: 3,
    curveSegments: 28,
  });
  backCircleGeo.translate(0, 0, -0.026);

  const frontCircleGeo = new THREE.ExtrudeGeometry(outerCircleShape, {
    depth: 0.017,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.013,
    bevelSegments: 3,
    curveSegments: 28,
  });

  const innerCircleShape = createCircleShape(0.122);
  const innerCircleGeo = new THREE.ShapeGeometry(innerCircleShape, 24);
  const inlayCircleGeo = new THREE.ExtrudeGeometry(createCircleShape(0.112), {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 24,
  });
  const starEmblemGeo = new THREE.ExtrudeGeometry(createStarShape(0.084, 0.034, 5), {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });

  const bailGeo = new THREE.TorusGeometry(0.026, 0.0065, 8, 18);
  const threadGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.24, 6);
  const locketHitGeo = new THREE.SphereGeometry(0.32, 10, 10);

  const polaroidCardGeo = new THREE.BoxGeometry(0.36, 0.41, 0.018);
  const polaroidBackTrimGeo = new THREE.BoxGeometry(0.376, 0.426, 0.008);
  const polaroidPhotoGeo = new THREE.PlaneGeometry(0.304, 0.256);
  const photoHitGeo = new THREE.BoxGeometry(0.46, 0.5, 0.2);

  disposables.push(
    backCircleGeo,
    frontCircleGeo,
    innerCircleGeo,
    inlayCircleGeo,
    starEmblemGeo,
    bailGeo,
    threadGeo,
    locketHitGeo,
    polaroidCardGeo,
    polaroidBackTrimGeo,
    polaroidPhotoGeo,
    photoHitGeo
  );

  // Placement around the outer pine boughs (locket-1 is rendered by heartLocket.ts)
  const placements: Record<
    string,
    { pos: [number, number, number]; yaw: number; tiltZ: number; phase: number }
  > = {
    'locket-2': { pos: [-0.88, 3.24, 1.3], yaw: -0.55, tiltZ: 0.04, phase: 1.4 },
    'photo-1': { pos: [-1.05, 1.78, 1.88], yaw: -0.48, tiltZ: -0.07, phase: 0.5 },
    'photo-2': { pos: [1.58, 1.92, 1.32], yaw: 0.78, tiltZ: 0.06, phase: 2.3 },
    'photo-3': { pos: [-1.32, 2.52, -1.3], yaw: -2.35, tiltZ: 0.05, phase: 3.7 },
  };

  for (const mem of memories) {
    const place = placements[mem.id];
    if (!place) continue;

    const anchorPos = new THREE.Vector3(...place.pos);
    const root = new THREE.Group();
    root.position.copy(anchorPos);
    root.rotation.y = place.yaw;
    group.add(root);

    const pivot = new THREE.Group();
    root.add(pivot);

    const auraMat = new THREE.SpriteMaterial({
      map: softGlowTexture,
      color: mem.kind === 'locket' ? 0xffc67d : 0xffe0a3,
      transparent: true,
      opacity: mem.kind === 'locket' ? 0.2 : 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const auraSprite = new THREE.Sprite(auraMat);
    auraSprite.scale.set(0.8, 0.8, 1);
    pivot.add(auraSprite);
    disposables.push(auraMat);

    if (mem.kind === 'locket') {
      const backMesh = new THREE.Mesh(backCircleGeo, goldMat);
      pivot.add(backMesh);

      const innerPortrait = new THREE.Mesh(innerCircleGeo, innerMemoryTintMat);
      innerPortrait.position.z = 0.016;
      pivot.add(innerPortrait);

      const hingeX = -0.165;
      const lidPivot = new THREE.Group();
      lidPivot.position.set(hingeX, 0, 0.015);

      const frontMesh = new THREE.Mesh(frontCircleGeo, goldMat);
      frontMesh.position.set(-hingeX, 0, 0);
      lidPivot.add(frontMesh);

      const inlayMesh = new THREE.Mesh(inlayCircleGeo, crimsonInlayMat);
      inlayMesh.position.set(-hingeX, 0, 0.026);
      lidPivot.add(inlayMesh);

      const starMesh = new THREE.Mesh(starEmblemGeo, brightGoldMat);
      starMesh.position.set(-hingeX, 0, 0.034);
      lidPivot.add(starMesh);

      pivot.add(lidPivot);

      const bailMesh = new THREE.Mesh(bailGeo, goldMat);
      bailMesh.position.set(0, 0.188, 0);
      pivot.add(bailMesh);

      const threadMesh = new THREE.Mesh(threadGeo, brightGoldMat);
      threadMesh.position.set(0, 0.31, 0);
      pivot.add(threadMesh);

      const hitProxy = new THREE.Mesh(locketHitGeo, hitMat);
      hitProxy.layers.set(4);
      hitProxy.userData.memoryId = mem.id;
      pivot.add(hitProxy);
      hitProxies.push(hitProxy);

      items.push({
        id: mem.id,
        kind: 'locket',
        root,
        pivot,
        lidPivot,
        auraSprite,
        auraMat,
        anchorPos,
        baseYaw: place.yaw,
        baseTiltZ: place.tiltZ,
        phase: place.phase,
        hoverAmount: 0,
        openAmount: 0,
        spinImpulse: 0,
      });
    } else {
      // Polaroid keepsake frame hanging from a brass eyelet and golden thread
      const backTrim = new THREE.Mesh(polaroidBackTrimGeo, goldMat);
      backTrim.position.z = -0.008;
      pivot.add(backTrim);

      const cardMesh = new THREE.Mesh(polaroidCardGeo, polaroidFrameMat);
      pivot.add(cardMesh);

      // Tiny 256×216 canvas thumbnail painted from default or custom photo
      const photoCanvas = document.createElement('canvas');
      photoCanvas.width = 256;
      photoCanvas.height = 216;
      const photoTexture = new THREE.CanvasTexture(photoCanvas);
      photoTexture.colorSpace = THREE.SRGBColorSpace;
      const photoMat = new THREE.MeshBasicMaterial({ map: photoTexture });
      const photoMesh = new THREE.Mesh(polaroidPhotoGeo, photoMat);
      photoMesh.position.set(0, 0.044, 0.011);
      pivot.add(photoMesh);
      disposables.push(photoTexture, photoMat);

      paintThumbnailCanvas(photoCanvas, mem.defaultPhoto, () => {
        photoTexture.needsUpdate = true;
      });

      // Tiny brass clip/bail and hanging thread
      const bailMesh = new THREE.Mesh(bailGeo, goldMat);
      bailMesh.position.set(0, 0.222, 0);
      pivot.add(bailMesh);

      const threadMesh = new THREE.Mesh(threadGeo, brightGoldMat);
      threadMesh.position.set(0, 0.34, 0);
      pivot.add(threadMesh);

      const hitProxy = new THREE.Mesh(photoHitGeo, hitMat);
      hitProxy.layers.set(4);
      hitProxy.userData.memoryId = mem.id;
      pivot.add(hitProxy);
      hitProxies.push(hitProxy);

      items.push({
        id: mem.id,
        kind: 'photo',
        root,
        pivot,
        auraSprite,
        auraMat,
        photoCanvas,
        photoTexture,
        loadedUrl: mem.defaultPhoto,
        anchorPos,
        baseYaw: place.yaw,
        baseTiltZ: place.tiltZ,
        phase: place.phase,
        hoverAmount: 0,
        openAmount: 0,
        spinImpulse: 0,
      });
    }
  }

  // Shared golden sparkle burst pool for clicking any hanging photo or second locket
  const sparkleCount = isLowPower ? 54 : 96;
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

  const sparkleMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uSprite: { value: softGlowTexture },
    },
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
        float alpha = tex.a * vLife * 0.92;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.54) * tex.rgb, alpha);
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

  function spawnSparkle(origin: THREE.Vector3, spread: number, speed: number, life: number) {
    const i = sCursor;
    sCursor = (sCursor + 1) % sparkleCount;
    sPos[i * 3] = origin.x + (Math.random() - 0.5) * spread;
    sPos[i * 3 + 1] = origin.y + (Math.random() - 0.5) * spread;
    sPos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * spread;

    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.4) * Math.PI;
    const spd = speed * (0.5 + Math.random() * 0.7);
    sVel[i * 3] = Math.cos(theta) * Math.cos(phi) * spd;
    sVel[i * 3 + 1] = Math.sin(phi) * spd + 0.14;
    sVel[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * spd;

    sLife[i] = life;
    sSize[i] = 0.14 + Math.random() * 0.18;
  }

  let hoveredId: string | null = null;
  let openId: string | null = null;

  return {
    group,
    hitProxies,
    setHoveredId: (memoryId) => {
      hoveredId = memoryId;
    },
    setOpenId: (memoryId) => {
      openId = memoryId;
    },
    triggerBurst: (memoryId) => {
      const item = items.find((it) => it.id === memoryId);
      if (!item) return;
      item.spinImpulse = Math.PI * 0.16;
      for (let i = 0; i < 22; i++) {
        spawnSparkle(item.anchorPos, 0.22, 0.56, 0.95 + Math.random() * 0.35);
      }
    },
    updatePhotos: (photoUrls) => {
      for (const item of items) {
        if (!item.photoCanvas || !item.photoTexture) continue;
        const url = photoUrls[item.id];
        if (!url || url === item.loadedUrl) continue;
        item.loadedUrl = url;
        paintThumbnailCanvas(item.photoCanvas, url, () => {
          if (item.photoTexture) item.photoTexture.needsUpdate = true;
        });
      }
    },
    update: (delta, elapsed, revealY = 99) => {
      const dt = Math.min(Math.max(delta, 0.001), 0.1);
      const glowPulse = 0.88 + 0.12 * Math.sin(elapsed * 2.4);

      for (const item of items) {
        const isHovered = hoveredId === item.id;
        const isOpen = openId === item.id;
        item.hoverAmount = THREE.MathUtils.damp(item.hoverAmount, isHovered ? 1 : 0, 8.0, dt);
        item.openAmount = THREE.MathUtils.damp(item.openAmount, isOpen ? 1 : 0, 6.5, dt);
        item.spinImpulse = THREE.MathUtils.damp(item.spinImpulse, 0, 4.5, dt);

        const revealScale = THREE.MathUtils.clamp((revealY - (item.anchorPos.y - 0.1)) / 0.55, 0, 1);
        item.root.visible = revealScale > 0.02;
        const smoothReveal = revealScale * revealScale * (3 - 2 * revealScale);

        const floatY = Math.sin(elapsed * 1.45 + item.phase) * 0.036;
        const swayZ = item.baseTiltZ + Math.sin(elapsed * 1.1 + item.phase) * 0.04;
        const swayY = Math.sin(elapsed * 0.78 + item.phase) * 0.12;

        item.root.position.y = item.anchorPos.y + floatY + item.hoverAmount * 0.024;
        item.pivot.rotation.z = swayZ;
        item.pivot.rotation.y = swayY + item.spinImpulse;
        const s = (1.0 + item.hoverAmount * 0.12 + item.openAmount * 0.06) * Math.max(0.001, smoothReveal);
        item.pivot.scale.setScalar(s);

        if (item.lidPivot) {
          item.lidPivot.rotation.y = -item.openAmount * 1.45;
        }

        const baseAura = item.kind === 'locket' ? 0.19 : 0.14;
        item.auraMat.opacity = (baseAura + item.hoverAmount * 0.22 + item.openAmount * 0.16) * glowPulse;
        item.auraSprite.scale.setScalar(0.76 + item.hoverAmount * 0.22 + item.openAmount * 0.14);
      }

      let anyAlive = false;
      for (let i = 0; i < sparkleCount; i++) {
        if (sLife[i] > 0) {
          anyAlive = true;
          sLife[i] = Math.max(0, sLife[i] - dt * 0.92);
          sPos[i * 3] += sVel[i * 3] * dt;
          sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
          sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
        }
      }
      if (anyAlive) {
        sparkleGeo.attributes.position.needsUpdate = true;
        sparkleGeo.attributes.aLife.needsUpdate = true;
        sparkleGeo.attributes.aSize.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
