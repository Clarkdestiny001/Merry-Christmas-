import * as THREE from 'three';

export interface OpeningState {
  /** Current reveal cutoff height in tree-local Y units (99 when settled). */
  revealY: number;
  /** 1.0 during twist-up opening, 0.0 once settled. */
  introActive: number;
  /** Radians of spiral twist at the leading formation edge. */
  twistStrength: number;
  /** Scale multiplier for the star topper (0 -> 1.38 overshoot -> 1.0). */
  starPopScale: number;
  /** 0..1 explosion flash intensity driving star light spike & aura. */
  starExplodeFlash: number;
  /** True once the title should fade/scale in (right as the star explodes). */
  titleVisible: boolean;
  /** True while the opening sequence is actively animating. */
  isPlaying: boolean;
}

export interface OpeningSequenceHandle {
  group: THREE.Group;
  replay: () => void;
  jumpToSettled: () => void;
  update: (delta: number) => OpeningState;
  dispose: () => void;
}

interface BuildOpeningOptions {
  softGlowTexture: THREE.Texture;
  starFlareTexture: THREE.Texture;
  pixelRatio: number;
  isLowPower: boolean;
  treeBaseY: number;
  treeHeight: number;
  baseRadius: number;
  starY: number;
  onStarExplode?: () => void;
}

const TWIST_DURATION = 2.85;
const STAR_POP_START = 2.65;
const EXPLODE_DURATION = 1.65;
const TOTAL_DURATION = STAR_POP_START + EXPLODE_DURATION + 0.15;

export function createOpeningSequence(options: BuildOpeningOptions): OpeningSequenceHandle {
  const {
    softGlowTexture,
    starFlareTexture,
    pixelRatio,
    isLowPower,
    treeBaseY,
    treeHeight,
    baseRadius,
    starY,
    onStarExplode,
  } = options;

  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // ------------------------------------------------------------------
  // 1. Rising Swirling Golden Ring & Trail Sparkles (Phase 1: Twist-Up)
  // ------------------------------------------------------------------
  const vortexCount = isLowPower ? 85 : 155;
  const vPos = new Float32Array(vortexCount * 3);
  const vSize = new Float32Array(vortexCount);
  const vAlpha = new Float32Array(vortexCount);
  const vColor = new Float32Array(vortexCount * 3);
  const vAngles = new Float32Array(vortexCount);
  const vOffsets = new Float32Array(vortexCount);
  const vLag = new Float32Array(vortexCount);

  const brightGold = new THREE.Color('#fff7dc');
  const warmAmber = new THREE.Color('#ffc961');
  const softPeach = new THREE.Color('#ffaa5e');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < vortexCount; i++) {
    const frac = i / vortexCount;
    vAngles[i] = frac * Math.PI * 2 * 3.5 + (Math.random() - 0.5) * 0.45;
    vOffsets[i] = (Math.random() - 0.5) * 0.34;
    vLag[i] = Math.pow(Math.random(), 1.65) * 1.1; // dense bright leading rim, graceful trailing tail
    vSize[i] = (1.0 - vLag[i] * 0.55) * (0.28 + Math.random() * 0.36);

    if (frac < 0.45) tmpCol.copy(brightGold);
    else if (frac < 0.8) tmpCol.copy(warmAmber);
    else tmpCol.copy(softPeach);

    vColor[i * 3] = tmpCol.r;
    vColor[i * 3 + 1] = tmpCol.g;
    vColor[i * 3 + 2] = tmpCol.b;
  }

  const vortexGeo = new THREE.BufferGeometry();
  vortexGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
  vortexGeo.setAttribute('aSize', new THREE.BufferAttribute(vSize, 1));
  vortexGeo.setAttribute('aAlpha', new THREE.BufferAttribute(vAlpha, 1));
  vortexGeo.setAttribute('aColor', new THREE.BufferAttribute(vColor, 3));

  const vortexUniforms = {
    uPixelRatio: { value: pixelRatio },
    uSprite: { value: softGlowTexture },
  };

  const vortexMat = new THREE.ShaderMaterial({
    uniforms: vortexUniforms,
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(
          aSize * uPixelRatio * (210.0 / max(-mvPosition.z, 1.5)),
          0.0,
          19.0 * uPixelRatio
        );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.015) discard;
        gl_FragColor = vec4(vColor * tex.rgb * 1.4, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const vortexPoints = new THREE.Points(vortexGeo, vortexMat);
  vortexPoints.frustumCulled = false;
  vortexPoints.visible = false;
  group.add(vortexPoints);
  disposables.push(vortexGeo, vortexMat);

  // Sleek glowing horizontal sweep ring tracking the reveal height
  const sweepRingGeo = new THREE.TorusGeometry(1.0, 0.036, 10, 64);
  sweepRingGeo.rotateX(Math.PI / 2);
  const sweepRingMat = new THREE.MeshBasicMaterial({
    color: 0xffebb8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sweepRing = new THREE.Mesh(sweepRingGeo, sweepRingMat);
  sweepRing.visible = false;
  group.add(sweepRing);
  disposables.push(sweepRingGeo, sweepRingMat);

  // ------------------------------------------------------------------
  // 2. Exploding Star Topper Supernova (Phase 2: Flash + Rays + Sparks + Rings)
  // ------------------------------------------------------------------
  const explodeGroup = new THREE.Group();
  explodeGroup.position.set(0, starY, 0);
  explodeGroup.visible = false;
  group.add(explodeGroup);

  // Central blinding warm-white starlight flash
  const flashMat = new THREE.SpriteMaterial({
    map: starFlareTexture,
    color: 0xfff6dc,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashSprite = new THREE.Sprite(flashMat);
  explodeGroup.add(flashSprite);

  const flashGlowMat = new THREE.SpriteMaterial({
    map: softGlowTexture,
    color: 0xffcf70,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashGlowSprite = new THREE.Sprite(flashGlowMat);
  explodeGroup.add(flashGlowSprite);
  disposables.push(flashMat, flashGlowMat);

  // Soft gradient ray texture so sunburst beams taper smoothly to crisp glowing points
  const rayCanvas = document.createElement('canvas');
  rayCanvas.width = 256;
  rayCanvas.height = 32;
  const rctx = rayCanvas.getContext('2d');
  if (rctx) {
    const grad = rctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, 'rgba(255, 255, 240, 0.96)');
    grad.addColorStop(0.28, 'rgba(255, 224, 138, 0.72)');
    grad.addColorStop(0.75, 'rgba(255, 192, 86, 0.18)');
    grad.addColorStop(1.0, 'rgba(255, 175, 65, 0.0)');
    rctx.fillStyle = grad;
    rctx.beginPath();
    rctx.moveTo(0, 12);
    rctx.lineTo(256, 15.6);
    rctx.lineTo(256, 16.4);
    rctx.lineTo(0, 20);
    rctx.closePath();
    rctx.fill();
  }
  const rayTexture = new THREE.CanvasTexture(rayCanvas);
  rayTexture.colorSpace = THREE.SRGBColorSpace;
  disposables.push(rayTexture);

  // Radiating golden sunburst ray beams fanning outward in 3D space (matching the video!)
  const rayCount = isLowPower ? 12 : 20;
  const rayGeo = new THREE.PlaneGeometry(1, 0.22);
  rayGeo.translate(0.5, 0, 0); // pivot at inner star center
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTexture,
    color: 0xffeeb0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(rayGeo, rayMat);

  interface RaySpec {
    mesh: THREE.Mesh;
    maxLen: number;
    width: number;
    delay: number;
    spinZ: number;
  }
  const rays: RaySpec[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < rayCount; i++) {
    const mesh = new THREE.Mesh(rayGeo, rayMat);
    // Distribute mostly across the front-facing burst dome + 3D depth so it looks huge from any angle
    const y = 1 - (i / (rayCount - 1)) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const dir = new THREE.Vector3(Math.cos(theta) * radAtY, y, Math.sin(theta) * radAtY).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    // Slight random roll so crossing beams never vanish edge-on
    mesh.rotateX((i % 3) * 0.85);
    explodeGroup.add(mesh);

    rays.push({
      mesh,
      maxLen: (i % 3 === 0 ? 4.4 : 2.9) + Math.random() * 1.4,
      width: i % 3 === 0 ? 1.25 : 0.72,
      delay: Math.random() * 0.08,
      spinZ: (Math.random() - 0.5) * 0.25,
    });
  }

  // Two expanding golden shockwave halo rings around the exploding star
  const shockGeoA = new THREE.TorusGeometry(1.0, 0.03, 10, 64);
  const shockMatA = new THREE.MeshBasicMaterial({
    color: 0xfff0c2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shockRingA = new THREE.Mesh(shockGeoA, shockMatA);
  shockRingA.rotation.set(0.32, 0.15, 0);
  explodeGroup.add(shockRingA);

  const shockGeoB = new THREE.TorusGeometry(1.0, 0.022, 10, 64);
  const shockMatB = new THREE.MeshBasicMaterial({
    color: 0xffc660,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shockRingB = new THREE.Mesh(shockGeoB, shockMatB);
  shockRingB.rotation.set(1.18, -0.4, 0.25);
  explodeGroup.add(shockRingB);
  disposables.push(shockGeoA, shockMatA, shockGeoB, shockMatB);

  // Exploding 3D golden spark & star-flare shower
  const sparkCount = isLowPower ? 70 : 128;
  const sPos = new Float32Array(sparkCount * 3);
  const sVel = new Float32Array(sparkCount * 3);
  const sCol = new Float32Array(sparkCount * 3);
  const sSize = new Float32Array(sparkCount);
  const sLife = new Float32Array(sparkCount);
  const sMaxLife = new Float32Array(sparkCount);
  const sPhase = new Float32Array(sparkCount);

  const sparkPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#fff2c2'),
    new THREE.Color('#ffd068'),
    new THREE.Color('#ffaa48'),
    new THREE.Color('#ff6e66'), // tiny festive ruby sparkle hint
  ];

  for (let i = 0; i < sparkCount; i++) {
    sPhase[i] = Math.random() * Math.PI * 2;
    const c = i % 14 === 0 ? sparkPalette[4] : sparkPalette[i % 4];
    sCol[i * 3] = c.r;
    sCol[i * 3 + 1] = c.g;
    sCol[i * 3 + 2] = c.b;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  sparkGeo.setAttribute('aLife', new THREE.BufferAttribute(sLife, 1));
  sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));

  const sparkUniforms = {
    uPixelRatio: { value: pixelRatio },
    uSprite: { value: starFlareTexture },
    uTime: { value: 0 },
  };

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: sparkUniforms,
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      uniform float uTime;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aLife;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vLife;
      void main() {
        vColor = aColor;
        vLife = aLife;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float twinkle = 0.72 + 0.35 * sin(uTime * 14.0 + aPhase);
        gl_PointSize = clamp(
          aSize * uPixelRatio * (220.0 / max(-mvPosition.z, 1.5)) * clamp(aLife, 0.0, 1.0) * twinkle,
          0.0,
          20.0 * uPixelRatio
        );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying vec3 vColor;
      varying float vLife;
      void main() {
        if (vLife <= 0.01) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float a = tex.a * clamp(vLife * 1.15, 0.0, 1.0);
        if (a < 0.015) discard;
        gl_FragColor = vec4(vColor * tex.rgb * 1.55, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  explodeGroup.add(sparkPoints);
  disposables.push(sparkGeo, sparkMat);

  function seedExplosion() {
    for (let i = 0; i < sparkCount; i++) {
      sPos[i * 3] = 0;
      sPos[i * 3 + 1] = 0;
      sPos[i * 3 + 2] = 0;

      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.max(0, 1 - u * u));
      const speed = 1.6 + Math.pow(Math.random(), 0.72) * 5.6;

      sVel[i * 3] = Math.cos(theta) * rad * speed;
      sVel[i * 3 + 1] = u * speed * 0.92 + 0.55;
      sVel[i * 3 + 2] = Math.sin(theta) * rad * speed;

      sSize[i] = 0.28 + Math.random() * 0.56;
      sMaxLife[i] = 0.85 + Math.random() * 0.8;
      sLife[i] = 1.0;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.aSize.needsUpdate = true;
    sparkGeo.attributes.aLife.needsUpdate = true;
  }

  let time = 0;
  let playing = true;
  let exploded = false;

  const easeInOutCubic = (x: number) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
  const easeOutBack = (x: number) => {
    const c1 = 1.9;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  const resetToStart = () => {
    time = 0;
    playing = true;
    exploded = false;
    vortexPoints.visible = true;
    sweepRing.visible = true;
    explodeGroup.visible = false;
    seedExplosion();
  };

  const jumpToSettled = () => {
    time = TOTAL_DURATION;
    playing = false;
    exploded = true;
    vortexPoints.visible = false;
    sweepRing.visible = false;
    explodeGroup.visible = false;
  };

  // Start primed for immediate playback on mount
  resetToStart();

  return {
    group,
    replay: resetToStart,
    jumpToSettled,
    update: (delta: number): OpeningState => {
      const dt = Math.min(Math.max(delta, 0.001), 0.08);
      if (!playing) {
        return {
          revealY: 99,
          introActive: 0,
          twistStrength: 0,
          starPopScale: 1,
          starExplodeFlash: 0,
          titleVisible: true,
          isPlaying: false,
        };
      }

      time += dt;
      sparkUniforms.uTime.value = time;

      // Phase 1: Spiral Twist-Up reveal wave sweeping bottom -> apex
      const rawTwist = THREE.MathUtils.clamp(time / TWIST_DURATION, 0, 1);
      const twistEase = easeInOutCubic(rawTwist);
      const revealY = treeBaseY - 0.1 + twistEase * (treeHeight + 0.65);
      const introActive = rawTwist < 1 ? 1.0 : Math.max(0, 1 - (time - TWIST_DURATION) * 3.0);
      const twistStrength = THREE.MathUtils.lerp(2.45, 0.55, twistEase) * introActive;

      // Update swirling golden vortex ring & trailing particles
      const vortexFade =
        rawTwist < 0.08
          ? rawTwist / 0.08
          : rawTwist > 0.88
            ? Math.max(0, (1 - rawTwist) / 0.12)
            : 1.0;

      if (vortexFade > 0.01) {
        vortexPoints.visible = true;
        sweepRing.visible = true;

        const normH = THREE.MathUtils.clamp((revealY - treeBaseY) / treeHeight, 0, 1);
        const frontRadius = Math.max(0.28, baseRadius * Math.pow(1 - normH, 0.88) + 0.34);
        sweepRing.position.y = Math.max(0.08, revealY);
        sweepRing.scale.set(frontRadius, 1, frontRadius);
        sweepRingMat.opacity = 0.72 * vortexFade;

        for (let i = 0; i < vortexCount; i++) {
          const y = Math.max(0.04, revealY - vLag[i] * 1.15);
          const hNorm = THREE.MathUtils.clamp((y - treeBaseY) / treeHeight, 0, 1);
          const ringR =
            Math.max(0.22, baseRadius * Math.pow(1 - hNorm, 0.88) + 0.32) + vOffsets[i];
          const ang = vAngles[i] + time * 5.2 - vLag[i] * 3.4;

          vPos[i * 3] = Math.cos(ang) * ringR;
          vPos[i * 3 + 1] = y;
          vPos[i * 3 + 2] = Math.sin(ang) * ringR;
          vAlpha[i] = vortexFade * (1 - vLag[i] * 0.78) * 0.92;
        }
        vortexGeo.attributes.position.needsUpdate = true;
        vortexGeo.attributes.aAlpha.needsUpdate = true;
      } else {
        vortexPoints.visible = false;
        sweepRing.visible = false;
      }

      // Phase 2: Star Topper pop-in & dramatic supernova explosion!
      let starPopScale = 0.001;
      let starExplodeFlash = 0;

      if (time >= STAR_POP_START) {
        const expTime = time - STAR_POP_START;
        const popT = THREE.MathUtils.clamp(expTime / 0.42, 0, 1);
        starPopScale = Math.max(0.001, easeOutBack(popT));

        if (!exploded) {
          exploded = true;
          seedExplosion();
          explodeGroup.visible = true;
          onStarExplode?.();
        }

        const expNorm = THREE.MathUtils.clamp(expTime / EXPLODE_DURATION, 0, 1);
        // Fast punchy flash peak decaying smoothly
        starExplodeFlash =
          expTime < 0.09 ? expTime / 0.09 : Math.pow(Math.max(0, 1 - (expTime - 0.09) / 1.05), 2.1);

        flashSprite.scale.setScalar(1.2 + easeOutCubic(Math.min(1, expTime / 0.55)) * 5.2);
        flashMat.opacity = Math.min(1, starExplodeFlash * 1.15);

        flashGlowSprite.scale.setScalar(1.5 + easeOutCubic(Math.min(1, expTime / 0.7)) * 5.8);
        flashGlowMat.opacity = starExplodeFlash * 0.78;

        // Radiating golden sunburst rays (signature moment from the video!)
        const rayOpacity =
          expTime < 0.1
            ? expTime / 0.1
            : Math.pow(Math.max(0, 1 - (expTime - 0.1) / 1.15), 1.65);
        rayMat.opacity = rayOpacity * 0.94;
        for (let i = 0; i < rays.length; i++) {
          const r = rays[i];
          const rt = THREE.MathUtils.clamp((expTime - r.delay) / 0.55, 0, 1);
          const len = 0.25 + easeOutCubic(rt) * r.maxLen;
          r.mesh.scale.set(len, r.width * (0.7 + 0.5 * rayOpacity), 1);
        }

        // Expanding twin golden shockwave halo rings
        const ringT = easeOutCubic(Math.min(1, expTime / 1.0));
        shockRingA.scale.setScalar(0.25 + ringT * 3.85);
        shockMatA.opacity = Math.max(0, 1 - ringT) * 0.72;

        const ringTB = easeOutCubic(Math.min(1, Math.max(0, (expTime - 0.07) / 1.05)));
        shockRingB.scale.setScalar(0.18 + ringTB * 3.15);
        shockMatB.opacity = Math.max(0, 1 - ringTB) * 0.55;

        // Ballistic 3D exploding spark shower with gentle air drag & gravity
        const drag = Math.exp(-dt * 2.15);
        for (let i = 0; i < sparkCount; i++) {
          const lifeLeft = Math.max(0, 1 - expTime / sMaxLife[i]);
          sLife[i] = lifeLeft;
          if (lifeLeft > 0) {
            sVel[i * 3] *= drag;
            sVel[i * 3 + 1] = sVel[i * 3 + 1] * drag - dt * 1.15;
            sVel[i * 3 + 2] *= drag;

            sPos[i * 3] += sVel[i * 3] * dt;
            sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
            sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;
        sparkGeo.attributes.aLife.needsUpdate = true;

        if (expNorm >= 1) {
          explodeGroup.visible = false;
        }
      }

      if (time >= TOTAL_DURATION) {
        playing = false;
        vortexPoints.visible = false;
        sweepRing.visible = false;
        explodeGroup.visible = false;
      }

      return {
        revealY: time >= TWIST_DURATION + 0.35 ? 99 : revealY,
        introActive,
        twistStrength,
        starPopScale: time >= STAR_POP_START ? starPopScale : 0.001,
        starExplodeFlash,
        titleVisible: time >= STAR_POP_START + 0.25,
        isPlaying: playing,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
