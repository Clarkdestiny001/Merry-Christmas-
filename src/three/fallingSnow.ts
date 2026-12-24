import * as THREE from 'three';

export interface FallingSnowHandle {
  group: THREE.Group;
  update: (elapsed: number, density: number, opacity: number) => void;
  dispose: () => void;
}

interface BuildSnowOptions {
  pixelRatio: number;
  isLowPower: boolean;
  prefersReducedMotion?: boolean;
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Soft glowing circular snow core
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.24, 'rgba(242, 249, 255, 0.92)');
    grad.addColorStop(0.55, 'rgba(218, 236, 255, 0.34)');
    grad.addColorStop(1.0, 'rgba(200, 224, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Delicate 6-point winter crystal sheen inside core
    ctx.save();
    ctx.translate(cx, cx);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -28);
      ctx.moveTo(-6, -18);
      ctx.lineTo(0, -22);
      ctx.lineTo(6, -18);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFallingSnow(options: BuildSnowOptions): FallingSnowHandle {
  const { pixelRatio, isLowPower, prefersReducedMotion = false } = options;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const maxCount = isLowPower ? 520 : 1100;
  const spanY = 11.2;

  const positions = new Float32Array(maxCount * 3);
  const aSize = new Float32Array(maxCount);
  const aSpeed = new Float32Array(maxCount);
  const aPhase = new Float32Array(maxCount);
  const aDrift = new Float32Array(maxCount);
  const aThreshold = new Float32Array(maxCount);
  const aTint = new Float32Array(maxCount);

  for (let i = 0; i < maxCount; i++) {
    // Distribute flakes in a graceful cylinder around the tree (keep outer rim lush & framed)
    const rNorm = Math.pow(Math.random(), 0.62);
    const radius = 0.85 + rNorm * 9.8;
    const angle = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.random() * spanY;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    // Mix tiny distant snowflakes with larger crisp foreground crystals
    const depthMix = Math.random();
    aSize[i] = depthMix > 0.82 ? 0.34 + Math.random() * 0.22 : 0.14 + Math.random() * 0.18;
    aSpeed[i] = (0.48 + Math.random() * 0.68) * (prefersReducedMotion ? 0.22 : 1.0);
    aPhase[i] = Math.random() * Math.PI * 2;
    aDrift[i] = (0.28 + Math.random() * 0.55) * (prefersReducedMotion ? 0.2 : 1.0);

    // Uniform threshold so density slider smoothly & evenly adds/removes flakes everywhere
    aThreshold[i] = (i + Math.random() * 0.5) / maxCount;

    // Subtle mix between frosty moonlight white (0) and warm tree-lit champagne glint (1)
    aTint[i] = Math.random() > 0.68 ? 1.0 : 0.0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  geometry.setAttribute('aDrift', new THREE.BufferAttribute(aDrift, 1));
  geometry.setAttribute('aThreshold', new THREE.BufferAttribute(aThreshold, 1));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));

  const snowTexture = createSnowflakeTexture();
  disposables.push(snowTexture, geometry);

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uDensity: { value: 0.55 },
    uOpacity: { value: 0.0 },
    uSprite: { value: snowTexture },
    uSpanY: { value: spanY },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uDensity;
      uniform float uSpanY;

      attribute float aSize;
      attribute float aSpeed;
      attribute float aPhase;
      attribute float aDrift;
      attribute float aThreshold;
      attribute float aTint;

      varying float vAlpha;
      varying float vTint;

      void main() {
        // GPU-side density culling: zero CPU rebuilds and zero extra overdraw
        if (aThreshold > uDensity) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          vTint = 0.0;
          return;
        }

        vec3 pos = position;
        float y = mod(pos.y - uTime * aSpeed, uSpanY);
        pos.y = y;

        // Gentle swirling parlor/winter breeze around the tree
        float swirl = uTime * 0.48 + aPhase;
        pos.x += sin(swirl + y * 0.42) * aDrift;
        pos.z += cos(swirl * 0.85 + y * 0.36) * aDrift;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // Soft fade in from above and smooth dissolve near the rug/floor
        float topFade = smoothstep(uSpanY, uSpanY - 1.2, y);
        float bottomFade = smoothstep(0.05, 1.05, y);
        float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + aPhase * 3.0);

        // Smooth edge feathering right at the density slider cutoff
        float densityFade = smoothstep(uDensity, max(0.0, uDensity - 0.06), aThreshold);

        vAlpha = topFade * bottomFade * twinkle * densityFade;
        vTint = aTint;

        float dist = max(-mvPosition.z, 1.8);
        gl_PointSize = clamp(
          aSize * uPixelRatio * (215.0 / dist),
          1.4 * uPixelRatio,
          ${isLowPower ? '12.5' : '15.0'} * uPixelRatio
        );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vTint;

      void main() {
        float finalAlpha = vAlpha * uOpacity;
        if (finalAlpha <= 0.015) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float a = tex.a * finalAlpha * 0.88;
        if (a < 0.015) discard;

        vec3 frosty = vec3(0.92, 0.96, 1.0);
        vec3 warmGlint = vec3(1.0, 0.93, 0.8);
        vec3 col = mix(frosty, warmGlint, vTint * 0.55);
        gl_FragColor = vec4(col * tex.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(material);

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  group.add(points);

  return {
    group,
    update: (elapsed: number, density: number, opacity: number) => {
      const clampedOpacity = THREE.MathUtils.clamp(opacity, 0, 1);
      const visible = clampedOpacity > 0.004 && density > 0.004;
      points.visible = visible;
      if (!visible) return;
      uniforms.uTime.value = elapsed;
      uniforms.uDensity.value = THREE.MathUtils.clamp(density, 0, 1);
      uniforms.uOpacity.value = clampedOpacity;
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
