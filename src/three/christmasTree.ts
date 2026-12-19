import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import type { OpeningState } from './openingSequence';

export interface PerchAnchor {
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface ChristmasTreeHandle {
  group: THREE.Group;
  perchAnchors: PerchAnchor[];
  treeBaseY: number;
  treeHeight: number;
  baseRadius: number;
  starY: number;
  update: (
    elapsed: number,
    pointerWorld: THREE.Vector3,
    pointerStrength: number,
    bulbPower?: number,
    fairyGlow?: number,
    fairyColorHex?: string,
    opening?: OpeningState
  ) => void;
  dispose: () => void;
}

interface BuildTreeOptions {
  softGlowTexture: THREE.Texture;
  starFlareTexture: THREE.Texture;
  pineBoughTexture: THREE.Texture;
  redRibbonTexture: THREE.Texture;
  isLowPower?: boolean;
}

const INTRO_VERTEX_FN = /* glsl */ `
  uniform float uRevealY;
  uniform float uIntroActive;
  uniform float uTwistStrength;
  varying float vIntroY;

  vec3 applyIntroTwist(vec3 localPos) {
    vIntroY = localPos.y;
    if (uIntroActive <= 0.001) return localPos;
    float distBelow = uRevealY - localPos.y;
    float twistEnv = smoothstep(2.5, 0.0, max(distBelow, 0.0)) * uIntroActive;
    float ang = twistEnv * uTwistStrength;
    float tc = cos(ang);
    float ts = sin(ang);
    float rx = localPos.x * tc - localPos.z * ts;
    float rz = localPos.x * ts + localPos.z * tc;
    float unfurl = mix(0.32, 1.0, smoothstep(-0.1, 0.55, distBelow));
    float scaleXZ = mix(1.0, unfurl, uIntroActive);
    return vec3(rx * scaleXZ, localPos.y, rz * scaleXZ);
  }
`;

const FOLIAGE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uPointerWorld;
  uniform float uPointerStrength;
  ${INTRO_VERTEX_FN}

  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aTwinkle;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    float heightNorm = clamp(pos.y / 5.2, 0.0, 1.0);
    float sway = sin(uTime * 0.9 + pos.y * 1.4 + aPhase) * 0.025 * heightNorm;
    pos.x += sway;
    pos.z += cos(uTime * 0.75 + pos.y * 1.2 + aPhase) * 0.022 * heightNorm;

    float distToCursor = distance(pos, uPointerWorld);
    float cursorInfluence = smoothstep(1.45, 0.0, distToCursor) * uPointerStrength;
    vec3 pushDir = normalize(pos - vec3(0.0, pos.y, 0.0) + vec3(0.0001));
    pos += pushDir * cursorInfluence * 0.07;

    pos = applyIntroTwist(pos);
    float edgeFlare = uIntroActive * smoothstep(0.45, 0.0, abs(uRevealY - vIntroY));

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkleWave = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);
    float sparkleBoost = mix(0.88, twinkleWave, aTwinkle) + cursorInfluence * 0.36 + edgeFlare * 1.3;

    gl_PointSize = clamp(
      aSize * uPixelRatio * (115.0 / max(-mvPosition.z, 1.5)) * (0.88 + 0.22 * twinkleWave + cursorInfluence * 0.16 + edgeFlare * 0.42),
      1.3 * uPixelRatio,
      8.0 * uPixelRatio
    );

    vec3 warmGold = vec3(1.0, 0.87, 0.56);
    vColor = mix(aColor, warmGold, clamp(cursorInfluence * 0.45 + edgeFlare * 0.8, 0.0, 1.0)) * sparkleBoost;
    float revealMask = uIntroActive > 0.001 ? smoothstep(0.06, -0.18, vIntroY - uRevealY) : 1.0;
    vAlpha = clamp(0.56 + 0.24 * twinkleWave + cursorInfluence * 0.16 + edgeFlare * 0.3, 0.0, 0.94) * revealMask;
  }
`;

const FOLIAGE_FRAGMENT = /* glsl */ `
  uniform sampler2D uSprite;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.015) discard;
    vec4 tex = texture2D(uSprite, gl_PointCoord);
    float alpha = tex.a * vAlpha;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(vColor * tex.rgb, alpha);
  }
`;

const RIBBON_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uPointerWorld;
  uniform float uPointerStrength;
  uniform float uBulbPower;
  uniform float uFairyGlow;
  uniform vec3 uFairyColor;
  ${INTRO_VERTEX_FN}

  attribute float aSize;
  attribute float aPhase;
  attribute float aProgress;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    float flowWave = sin(aProgress * 22.0 - uTime * 2.6 + aPhase);
    float shimmer = 0.72 + 0.28 * flowWave;

    float distToCursor = distance(pos, uPointerWorld);
    float cursorBoost = smoothstep(1.5, 0.0, distToCursor) * uPointerStrength;

    pos.y += sin(uTime * 1.4 + aPhase) * 0.012;
    pos = applyIntroTwist(pos);
    float edgeFlare = uIntroActive * smoothstep(0.45, 0.0, abs(uRevealY - vIntroY));

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float bulbLift = 0.65 + 0.55 * uBulbPower;
    float glowScale = 0.8 + 0.32 * uFairyGlow + edgeFlare * 0.42;
    gl_PointSize = clamp(
      aSize * uPixelRatio * (145.0 / max(-mvPosition.z, 1.5)) * (0.85 + 0.28 * shimmer + cursorBoost * 0.22) * glowScale,
      1.4 * uPixelRatio,
      8.0 * uPixelRatio
    );
    vec3 tinted = mix(aColor, uFairyColor, clamp(0.45 * uFairyGlow, 0.0, 0.78));
    vColor = tinted * (0.82 + 0.34 * shimmer + cursorBoost * 0.3 + edgeFlare * 1.1) * bulbLift * (0.65 + 0.55 * uFairyGlow);
    float revealMask = uIntroActive > 0.001 ? smoothstep(0.06, -0.18, vIntroY - uRevealY) : 1.0;
    vAlpha = clamp((0.52 + 0.22 * shimmer) * (0.68 + 0.24 * uBulbPower + 0.14 * uFairyGlow) + edgeFlare * 0.28, 0.0, 0.96) * revealMask;
  }
`;

const FAIRY_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uPointerWorld;
  uniform float uPointerStrength;
  uniform float uFairyGlow;
  uniform vec3 uFairyColor;
  ${INTRO_VERTEX_FN}

  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aTwinkle;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    float heightNorm = clamp(pos.y / 5.2, 0.0, 1.0);
    float sway = sin(uTime * 0.9 + pos.y * 1.4 + aPhase) * 0.025 * heightNorm;
    pos.x += sway;
    pos.z += cos(uTime * 0.75 + pos.y * 1.2 + aPhase) * 0.022 * heightNorm;

    float distToCursor = distance(pos, uPointerWorld);
    float cursorInfluence = smoothstep(1.45, 0.0, distToCursor) * uPointerStrength;

    pos = applyIntroTwist(pos);
    float edgeFlare = uIntroActive * smoothstep(0.45, 0.0, abs(uRevealY - vIntroY));

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkleSpeed = aSpeed * (0.85 + 0.35 * uFairyGlow);
    float twinkleWave = 0.52 + 0.48 * sin(uTime * twinkleSpeed + aPhase);
    float sparkleBoost = mix(0.88, twinkleWave, aTwinkle) + cursorInfluence * 0.42 + edgeFlare * 0.8;

    float sizeFactor = 0.75 + 0.62 * uFairyGlow + edgeFlare * 0.35;
    gl_PointSize = clamp(
      aSize * uPixelRatio * (150.0 / max(-mvPosition.z, 1.5)) * (0.86 + 0.3 * twinkleWave + cursorInfluence * 0.22) * sizeFactor,
      1.5 * uPixelRatio,
      14.5 * uPixelRatio
    );

    vec3 blended = mix(aColor, uFairyColor, 0.78);
    vColor = blended * sparkleBoost * (0.65 + 1.15 * uFairyGlow);
    float revealMask = uIntroActive > 0.001 ? smoothstep(0.06, -0.18, vIntroY - uRevealY) : 1.0;
    vAlpha = clamp((0.52 + 0.38 * twinkleWave + cursorInfluence * 0.16) * clamp(uFairyGlow * 1.15, 0.0, 1.0), 0.0, 0.96) * revealMask;
  }
`;

const HALO_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  ${INTRO_VERTEX_FN}

  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = applyIntroTwist(position);
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.78 + 0.24 * sin(uTime * 2.4 + aPhase);
    gl_PointSize = clamp(
      aSize * uPixelRatio * (310.0 / max(-mvPosition.z, 1.5)) * (0.9 + 0.16 * twinkle),
      6.0 * uPixelRatio,
      34.0 * uPixelRatio
    );
    vColor = aColor * twinkle;
    float revealMask = uIntroActive > 0.001 ? smoothstep(0.05, -0.2, vIntroY - uRevealY) : 1.0;
    vAlpha = clamp(0.68 + 0.26 * twinkle, 0.0, 0.94) * revealMask;
  }
`;

const FLARE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  ${INTRO_VERTEX_FN}

  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = applyIntroTwist(position);
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.65 + 0.45 * (0.5 + 0.5 * sin(uTime * 3.1 + aPhase));
    gl_PointSize = clamp(
      (aSize * 0.56) * uPixelRatio * (250.0 / max(-mvPosition.z, 1.5)) * twinkle,
      3.5 * uPixelRatio,
      20.0 * uPixelRatio
    );
    vColor = (aColor * 0.72 + vec3(0.46, 0.42, 0.34)) * twinkle;
    float revealMask = uIntroActive > 0.001 ? smoothstep(0.05, -0.2, vIntroY - uRevealY) : 1.0;
    vAlpha = clamp(0.55 + 0.38 * twinkle, 0.0, 0.95) * revealMask;
  }
`;

function createPineBoughClusterGeometry(): THREE.BufferGeometry {
  // Build 3 intersecting slightly arched bough cards anchored at stem base (0, 0, 0) extending upward along +Y
  const makeBentCard = (rotY: number, tiltX: number, width: number, height: number) => {
    const plane = new THREE.PlaneGeometry(width, height, 2, 3);
    // Shift so stem base sits at (0, 0, 0)
    plane.translate(0, height * 0.48, 0);

    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const yNorm = Math.max(0, pos.getY(i) / height);
      // Slight graceful arch away from stem so pine boughs look fluffy
      const zArch = -Math.pow(yNorm, 1.5) * 0.09;
      pos.setZ(i, pos.getZ(i) + zArch);
    }
    plane.rotateX(tiltX);
    plane.rotateY(rotY);
    plane.computeVertexNormals();
    return plane;
  };

  const c1 = makeBentCard(0, 0.18, 0.56, 0.64);
  const c2 = makeBentCard(Math.PI / 3, -0.15, 0.52, 0.62);
  const c3 = makeBentCard(-Math.PI / 3, 0.12, 0.52, 0.6);

  const merged = mergeGeometries([c1, c2, c3], false);
  c1.dispose();
  c2.dispose();
  c3.dispose();
  return merged;
}

interface IntroUniforms {
  uRevealY: { value: number };
  uIntroActive: { value: number };
  uTwistStrength: { value: number };
}

function injectIntroIntoPBR(
  shader: THREE.WebGLProgramParametersWithUniforms,
  introUniforms: IntroUniforms,
  yOffset = 0,
  isInstanced = false
) {
  shader.uniforms.uRevealY = introUniforms.uRevealY;
  shader.uniforms.uIntroActive = introUniforms.uIntroActive;
  shader.uniforms.uTwistStrength = introUniforms.uTwistStrength;

  shader.vertexShader =
    `
    uniform float uRevealY;
    uniform float uIntroActive;
    uniform float uTwistStrength;
    varying float vIntroEdge;
    ` + shader.vertexShader;

  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    isInstanced
      ? `
    vec4 mvPosition = vec4( transformed, 1.0 );
    float _instOriginY = 0.0;
    #ifdef USE_INSTANCING
      _instOriginY = instanceMatrix[3][1] + (${yOffset.toFixed(4)});
      mvPosition = instanceMatrix * mvPosition;
    #endif
    vIntroEdge = 0.0;
    if (uIntroActive > 0.001) {
      float distBelow = uRevealY - _instOriginY;
      if (distBelow < 0.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        mvPosition = vec4(0.0, 0.0, 0.0, 1.0);
      } else {
        float popScale = smoothstep(0.0, 0.48, distBelow);
        vec3 origin = vec3(0.0);
        #ifdef USE_INSTANCING
          origin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        mvPosition.xyz = mix(origin, mvPosition.xyz, popScale);
        float twistEnv = smoothstep(2.5, 0.0, max(distBelow, 0.0)) * uIntroActive;
        float ang = twistEnv * uTwistStrength;
        float tc = cos(ang);
        float ts = sin(ang);
        float rx = mvPosition.x * tc - mvPosition.z * ts;
        float rz = mvPosition.x * ts + mvPosition.z * tc;
        float unfurl = mix(0.38, 1.0, popScale);
        float scaleXZ = mix(1.0, unfurl, uIntroActive);
        mvPosition.x = rx * scaleXZ;
        mvPosition.z = rz * scaleXZ;
        vIntroEdge = uIntroActive * smoothstep(0.45, 0.0, distBelow);
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
      }
    } else {
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
    }
    `
      : `
    vec4 mvPosition = vec4( transformed, 1.0 );
    vIntroEdge = 0.0;
    if (uIntroActive > 0.001) {
      float treeLocalY = mvPosition.y + (${yOffset.toFixed(4)});
      float distBelow = uRevealY - treeLocalY;
      if (treeLocalY > uRevealY) {
        mvPosition.y = uRevealY - (${yOffset.toFixed(4)});
        mvPosition.x *= 0.001;
        mvPosition.z *= 0.001;
      } else {
        float twistEnv = smoothstep(2.5, 0.0, max(distBelow, 0.0)) * uIntroActive;
        float ang = twistEnv * uTwistStrength;
        float tc = cos(ang);
        float ts = sin(ang);
        float rx = mvPosition.x * tc - mvPosition.z * ts;
        float rz = mvPosition.x * ts + mvPosition.z * tc;
        float unfurl = mix(0.32, 1.0, smoothstep(0.0, 0.55, distBelow));
        float scaleXZ = mix(1.0, unfurl, uIntroActive);
        mvPosition.x = rx * scaleXZ;
        mvPosition.z = rz * scaleXZ;
      }
      vIntroEdge = uIntroActive * smoothstep(0.42, 0.0, max(distBelow, 0.0));
    }
    mvPosition = modelViewMatrix * mvPosition;
    gl_Position = projectionMatrix * mvPosition;
    `
  );

  shader.fragmentShader =
    `
    varying float vIntroEdge;
    ` + shader.fragmentShader;

  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `
    #include <emissivemap_fragment>
    totalEmissiveRadiance += vec3(1.1, 0.78, 0.3) * vIntroEdge;
    `
  );
}

function buildRibbonStripGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  widthAt: (u: number) => number,
  getSideAxis: (point: THREE.Vector3, tangent: THREE.Vector3, u: number) => THREE.Vector3,
  uRepeat = 1
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tan).normalize();
    side.copy(getSideAxis(pt, tan, u)).normalize();

    const halfW = widthAt(u) * 0.5;
    const base = i * 6;
    positions[base] = pt.x - side.x * halfW;
    positions[base + 1] = pt.y - side.y * halfW;
    positions[base + 2] = pt.z - side.z * halfW;
    positions[base + 3] = pt.x + side.x * halfW;
    positions[base + 4] = pt.y + side.y * halfW;
    positions[base + 5] = pt.z + side.z * halfW;

    const uvBase = i * 4;
    uvs[uvBase] = u * uRepeat;
    uvs[uvBase + 1] = 0;
    uvs[uvBase + 2] = u * uRepeat;
    uvs[uvBase + 3] = 1;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createChristmasTree(
  options: BuildTreeOptions,
  pixelRatio: number
): ChristmasTreeHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const isLowPower = Boolean(options.isLowPower);

  const treeHeight = 5.15;
  const baseRadius = 1.92;
  const treeBaseY = 0.28;
  const starY = treeBaseY + treeHeight + 0.18;

  // Shared uniforms driving the opening spiral twist-up reveal wave
  const introUniforms: IntroUniforms = {
    uRevealY: { value: 99 },
    uIntroActive: { value: 0 },
    uTwistStrength: { value: 0 },
  };

  // 1. Grounded Multi-Part Pedestal & Trunk (bottom-center pivot at y = 0)
  const standGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x2b190d,
    roughness: 0.62,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c4d,
    roughness: 0.28,
    metalness: 0.88,
  });
  disposables.push(woodMat, brassMat);

  const plinthGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.14, 24);
  const plinthMesh = new THREE.Mesh(plinthGeo, woodMat);
  plinthMesh.position.y = 0.07;
  plinthMesh.receiveShadow = true;
  standGroup.add(plinthMesh);

  const collarGeo = new THREE.CylinderGeometry(0.32, 0.4, 0.06, 24);
  const collarMesh = new THREE.Mesh(collarGeo, brassMat);
  collarMesh.position.y = 0.16;
  standGroup.add(collarMesh);

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 0.72, 16);
  const trunkMesh = new THREE.Mesh(trunkGeo, woodMat);
  trunkMesh.position.y = 0.52;
  trunkMesh.castShadow = true;
  standGroup.add(trunkMesh);

  disposables.push(plinthGeo, collarGeo, trunkGeo);
  group.add(standGroup);

  // 2. Inner Deep Emerald Core Cone (dense evergreen volume behind the outer needles)
  const coreGeo = new THREE.ConeGeometry(baseRadius * 0.76, treeHeight * 0.94, 28, 12);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x062010,
    roughness: 0.94,
    metalness: 0.03,
    emissive: 0x021107,
    emissiveIntensity: 0.45,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMat.customProgramCacheKey = () => 'christmas-core-intro-v1';
  coreMat.onBeforeCompile = (shader) => {
    injectIntroIntoPBR(shader, introUniforms, treeBaseY + treeHeight * 0.48);
  };
  coreMesh.position.y = treeBaseY + treeHeight * 0.48;
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  group.add(coreMesh);
  disposables.push(coreGeo, coreMat);

  // 3. Lush 3D Instanced Pine-Needle Bough Clusters (Real Visible Leaves!)
  const boughGeo = createPineBoughClusterGeometry();
  const boughUniforms = {
    uTime: { value: 0 },
    uPointerWorld: { value: new THREE.Vector3(0, -100, 0) },
    uPointerStrength: { value: 0 },
  };

  const boughMat = new THREE.MeshStandardMaterial({
    map: options.pineBoughTexture,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.04,
  });

  boughMat.customProgramCacheKey = () => 'christmas-pine-bough-v2-intro';
  boughMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = boughUniforms.uTime;
    shader.uniforms.uPointerWorld = boughUniforms.uPointerWorld;
    shader.uniforms.uPointerStrength = boughUniforms.uPointerStrength;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform vec3 uPointerWorld;
      uniform float uPointerStrength;
      varying float vCursorGlow;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 instWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        instWorld = instanceMatrix * instWorld;
      #endif
      float tipFactor = clamp(position.y * 1.4, 0.0, 1.0);
      float swayAngle = sin(uTime * 1.15 + instWorld.y * 1.9 + instWorld.x * 2.3) * 0.032 * tipFactor;
      transformed.x += swayAngle;
      transformed.z += cos(uTime * 0.95 + instWorld.z * 2.1) * 0.024 * tipFactor;

      vec3 worldPos = (modelMatrix * instWorld).xyz;
      float dCursor = distance(worldPos, uPointerWorld);
      vCursorGlow = smoothstep(1.45, 0.0, dCursor) * uPointerStrength * tipFactor;
      `
    );

    shader.fragmentShader =
      `
      varying float vCursorGlow;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.32, 0.24, 0.08) * vCursorGlow;
      `
    );

    injectIntroIntoPBR(shader, introUniforms, 0, true);
  };

  const boughCount = isLowPower ? 1050 : 1650;
  const boughInstanced = new THREE.InstancedMesh(boughGeo, boughMat, boughCount);
  boughInstanced.castShadow = !isLowPower;
  boughInstanced.receiveShadow = !isLowPower;
  boughInstanced.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const boughColor = new THREE.Color();
  const tierCount = 12;

  for (let i = 0; i < boughCount; i++) {
    // Bias slightly toward wider lower tiers for uniform density across surface area
    const u = Math.random();
    const t = 1.0 - Math.pow(1.0 - u, 0.65); // 0 bottom -> 1 top
    const y = treeBaseY + 0.06 + t * (treeHeight - 0.16);

    const tierPhase = t * tierCount;
    const tierFrac = tierPhase - Math.floor(tierPhase);
    const tierFlare = 0.86 + 0.22 * Math.pow(1.0 - tierFrac, 0.72);

    const coneRadius = baseRadius * Math.pow(1.0 - t, 0.91) * tierFlare;
    const angle = Math.random() * Math.PI * 2;
    const radialShell = 0.56 + 0.44 * Math.pow(Math.random(), 0.55);
    const r = coneRadius * radialShell;

    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);

    // Orient bough outward from trunk and pitch downward gracefully like real spruce branches
    dummy.rotation.set(0, 0, 0);
    dummy.rotateY(-angle + Math.PI / 2);
    // Outward tilt (near bottom branches droop more horizontally; top branches angle upward)
    const outwardTilt = THREE.MathUtils.lerp(1.22, 0.68, t) + (Math.random() - 0.5) * 0.26;
    dummy.rotateX(outwardTilt);
    dummy.rotateZ((Math.random() - 0.5) * 0.45);

    const scaleBoost = isLowPower ? 1.18 : 1.08;
    const baseScale = THREE.MathUtils.lerp(1.18, 0.42, t) * (0.85 + Math.random() * 0.32) * scaleBoost;
    dummy.scale.set(baseScale, baseScale * (0.9 + Math.random() * 0.25), baseScale);
    dummy.updateMatrix();
    boughInstanced.setMatrixAt(i, dummy.matrix);

    // Per-instance tint variation: deeper pine inside, brighter warm-lit emerald on outer tips
    const shade = 0.72 + radialShell * 0.36 + (Math.random() - 0.5) * 0.14;
    boughColor.setRGB(
      0.78 * shade,
      1.0 * shade,
      0.84 * shade
    );
    boughInstanced.setColorAt(i, boughColor);
  }

  boughInstanced.instanceMatrix.needsUpdate = true;
  if (boughInstanced.instanceColor) boughInstanced.instanceColor.needsUpdate = true;
  boughInstanced.computeBoundingSphere();

  group.add(boughInstanced);
  disposables.push(boughGeo, boughMat);

  // 4. Shimmering Needle-Tip Stardust Particles (frosted & golden glints nestled in the leaves)
  const foliageCount = isLowPower ? 1200 : 2500;
  const fPos = new Float32Array(foliageCount * 3);
  const fCol = new Float32Array(foliageCount * 3);
  const fSize = new Float32Array(foliageCount);
  const fPhase = new Float32Array(foliageCount);
  const fSpeed = new Float32Array(foliageCount);
  const fTwinkle = new Float32Array(foliageCount);

  const brightNeedle = new THREE.Color('#2d8c4a');
  const frostedTip = new THREE.Color('#cbe2c4');
  const warmDust = new THREE.Color('#ffe5ae');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < foliageCount; i++) {
    const u = Math.random();
    const t = 1.0 - Math.pow(1.0 - u, 0.72);
    const y = treeBaseY + t * treeHeight;

    const tierPhase = t * tierCount;
    const tierFrac = tierPhase - Math.floor(tierPhase);
    const tierFlare = 0.88 + 0.22 * Math.pow(1.0 - tierFrac, 0.75);

    const coneRadius = baseRadius * Math.pow(1.0 - t, 0.91) * tierFlare;
    const angle = Math.random() * Math.PI * 2;
    const radialFill = 0.82 + 0.24 * Math.random();
    const r = coneRadius * radialFill;
    const droop = -0.1 * (1 - t * 0.6);

    fPos[i * 3] = Math.cos(angle) * r;
    fPos[i * 3 + 1] = y + droop;
    fPos[i * 3 + 2] = Math.sin(angle) * r;

    if (Math.random() > 0.42) {
      tmpColor.copy(warmDust);
      fTwinkle[i] = 1.0;
      fSize[i] = 0.16 + Math.random() * 0.22;
    } else if (Math.random() > 0.5) {
      tmpColor.copy(frostedTip);
      fTwinkle[i] = 0.8;
      fSize[i] = 0.15 + Math.random() * 0.2;
    } else {
      tmpColor.copy(brightNeedle);
      fTwinkle[i] = 0.5;
      fSize[i] = 0.18 + Math.random() * 0.22;
    }

    fCol[i * 3] = tmpColor.r;
    fCol[i * 3 + 1] = tmpColor.g;
    fCol[i * 3 + 2] = tmpColor.b;

    fPhase[i] = Math.random() * Math.PI * 2;
    fSpeed[i] = 1.4 + Math.random() * 3.0;
  }

  const foliageGeo = new THREE.BufferGeometry();
  foliageGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  foliageGeo.setAttribute('aColor', new THREE.BufferAttribute(fCol, 3));
  foliageGeo.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));
  foliageGeo.setAttribute('aPhase', new THREE.BufferAttribute(fPhase, 1));
  foliageGeo.setAttribute('aSpeed', new THREE.BufferAttribute(fSpeed, 1));
  foliageGeo.setAttribute('aTwinkle', new THREE.BufferAttribute(fTwinkle, 1));

  const foliageUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uSprite: { value: options.softGlowTexture },
    uPointerWorld: { value: new THREE.Vector3(0, -100, 0) },
    uPointerStrength: { value: 0 },
    uRevealY: introUniforms.uRevealY,
    uIntroActive: introUniforms.uIntroActive,
    uTwistStrength: introUniforms.uTwistStrength,
  };

  const foliageMat = new THREE.ShaderMaterial({
    uniforms: foliageUniforms,
    vertexShader: FOLIAGE_VERTEX,
    fragmentShader: FOLIAGE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const foliagePoints = new THREE.Points(foliageGeo, foliageMat);
  group.add(foliagePoints);
  disposables.push(foliageGeo, foliageMat);

  // 5. Spiraling Luminous Golden Ribbons / Garlands wrapping outside the pine boughs
  const ribbonCount = isLowPower ? 1300 : 2500;
  const rPos = new Float32Array(ribbonCount * 3);
  const rCol = new Float32Array(ribbonCount * 3);
  const rSize = new Float32Array(ribbonCount);
  const rPhase = new Float32Array(ribbonCount);
  const rProgress = new Float32Array(ribbonCount);

  const ribbonCoreGold = new THREE.Color('#fff6e0');
  const ribbonWarmGold = new THREE.Color('#ffd57f');
  const ribbonAmber = new THREE.Color('#f6ac45');

  const turns = 5.4;
  for (let i = 0; i < ribbonCount; i++) {
    const strand = i < ribbonCount * 0.74 ? 0 : 1;
    const t = Math.random();
    const y = treeBaseY + 0.14 + t * (treeHeight - 0.22);

    const coneR = baseRadius * Math.pow(1.0 - t, 0.91) + 0.18;
    const theta =
      t * Math.PI * 2 * turns +
      (strand === 1 ? Math.PI * 0.95 : 0) +
      (Math.random() - 0.5) * (strand === 0 ? 0.15 : 0.34);

    const bandThickness = strand === 0 ? 0.045 : 0.12;
    const rOffset = coneR + (Math.random() - 0.5) * bandThickness;
    const yJitter = (Math.random() - 0.5) * (strand === 0 ? 0.06 : 0.14);

    rPos[i * 3] = Math.cos(theta) * rOffset;
    rPos[i * 3 + 1] = y + yJitter;
    rPos[i * 3 + 2] = Math.sin(theta) * rOffset;

    const mixVal = Math.random();
    if (mixVal > 0.62) {
      tmpColor.copy(ribbonCoreGold);
    } else if (mixVal > 0.24) {
      tmpColor.copy(ribbonWarmGold);
    } else {
      tmpColor.copy(ribbonAmber);
    }

    rCol[i * 3] = tmpColor.r;
    rCol[i * 3 + 1] = tmpColor.g;
    rCol[i * 3 + 2] = tmpColor.b;

    rSize[i] = strand === 0 ? 0.19 + Math.random() * 0.25 : 0.12 + Math.random() * 0.18;
    rPhase[i] = Math.random() * Math.PI * 2;
    rProgress[i] = t;
  }

  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  ribbonGeo.setAttribute('aColor', new THREE.BufferAttribute(rCol, 3));
  ribbonGeo.setAttribute('aSize', new THREE.BufferAttribute(rSize, 1));
  ribbonGeo.setAttribute('aPhase', new THREE.BufferAttribute(rPhase, 1));
  ribbonGeo.setAttribute('aProgress', new THREE.BufferAttribute(rProgress, 1));

  const fairyUniforms = {
    uFairyGlow: { value: 1.0 },
    uFairyColor: { value: new THREE.Color('#ffd37a') },
  };
  const _bulbWarmColor = new THREE.Color('#ffd28a');
  const _mixedTreeLightColor = new THREE.Color();

  const bulbUniforms = {
    uTime: { value: 0 },
    uBulbPower: { value: 1 },
  };

  const ribbonUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uSprite: { value: options.softGlowTexture },
    uPointerWorld: { value: new THREE.Vector3(0, -100, 0) },
    uPointerStrength: { value: 0 },
    uBulbPower: bulbUniforms.uBulbPower,
    uFairyGlow: fairyUniforms.uFairyGlow,
    uFairyColor: fairyUniforms.uFairyColor,
    uRevealY: introUniforms.uRevealY,
    uIntroActive: introUniforms.uIntroActive,
    uTwistStrength: introUniforms.uTwistStrength,
  };

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: ribbonUniforms,
    vertexShader: RIBBON_VERTEX,
    fragmentShader: FOLIAGE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const ribbonPoints = new THREE.Points(ribbonGeo, ribbonMat);
  group.add(ribbonPoints);
  disposables.push(ribbonGeo, ribbonMat);

  // 6. Twinkling Warm Fairy Lights nestled in the pine boughs
  const lightCount = isLowPower ? 200 : 380;
  const lPos = new Float32Array(lightCount * 3);
  const lCol = new Float32Array(lightCount * 3);
  const lSize = new Float32Array(lightCount);
  const lPhase = new Float32Array(lightCount);
  const lSpeed = new Float32Array(lightCount);
  const lTwinkle = new Float32Array(lightCount);

  const fairyColors = [
    new THREE.Color('#fff7df'),
    new THREE.Color('#ffda8c'),
    new THREE.Color('#ffc478'),
    new THREE.Color('#ffd3c2'),
  ];

  for (let i = 0; i < lightCount; i++) {
    const t = Math.pow(Math.random(), 0.78);
    const y = treeBaseY + 0.18 + t * (treeHeight - 0.3);
    const coneR = baseRadius * Math.pow(1.0 - t, 0.91) * (0.98 + Math.random() * 0.16);
    const angle = Math.random() * Math.PI * 2;

    lPos[i * 3] = Math.cos(angle) * coneR;
    lPos[i * 3 + 1] = y;
    lPos[i * 3 + 2] = Math.sin(angle) * coneR;

    const c = fairyColors[i % fairyColors.length];
    lCol[i * 3] = c.r;
    lCol[i * 3 + 1] = c.g;
    lCol[i * 3 + 2] = c.b;

    lSize[i] = 0.36 + Math.random() * 0.42;
    lPhase[i] = Math.random() * Math.PI * 2;
    lSpeed[i] = 1.6 + Math.random() * 3.4;
    lTwinkle[i] = 0.95;
  }

  const lightsGeo = new THREE.BufferGeometry();
  lightsGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  lightsGeo.setAttribute('aColor', new THREE.BufferAttribute(lCol, 3));
  lightsGeo.setAttribute('aSize', new THREE.BufferAttribute(lSize, 1));
  lightsGeo.setAttribute('aPhase', new THREE.BufferAttribute(lPhase, 1));
  lightsGeo.setAttribute('aSpeed', new THREE.BufferAttribute(lSpeed, 1));
  lightsGeo.setAttribute('aTwinkle', new THREE.BufferAttribute(lTwinkle, 1));

  const haloUniforms = {
    uTime: foliageUniforms.uTime,
    uPixelRatio: foliageUniforms.uPixelRatio,
    uSprite: foliageUniforms.uSprite,
    uPointerWorld: foliageUniforms.uPointerWorld,
    uPointerStrength: foliageUniforms.uPointerStrength,
    uFairyGlow: fairyUniforms.uFairyGlow,
    uFairyColor: fairyUniforms.uFairyColor,
    uRevealY: introUniforms.uRevealY,
    uIntroActive: introUniforms.uIntroActive,
    uTwistStrength: introUniforms.uTwistStrength,
  };

  const lightsMat = new THREE.ShaderMaterial({
    uniforms: haloUniforms,
    vertexShader: FAIRY_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uFairyGlow;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (uFairyGlow <= 0.005) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(vColor * tex.rgb * 1.35, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const lightsPoints = new THREE.Points(lightsGeo, lightsMat);
  group.add(lightsPoints);
  disposables.push(lightsGeo, lightsMat);

  // 7. Classic Festive 3D Christmas Light Bulbs (Wire Cord + Brass/Dark Sockets + Radiant C9 Jewel Bulbs)
  const bulbCount = 140;
  const bulbTurns = 7.5;

  // Dark evergreen light-string cord spiraling along outer boughs
  const cordCurvePoints: THREE.Vector3[] = [];
  const cordSteps = 220;
  for (let i = 0; i <= cordSteps; i++) {
    const frac = i / cordSteps;
    const t = 0.04 + frac * 0.89;
    const y = treeBaseY + 0.12 + t * (treeHeight - 0.24);
    const tierPhase = t * tierCount;
    const tierFrac = tierPhase - Math.floor(tierPhase);
    const tierFlare = 0.88 + 0.22 * Math.pow(1.0 - tierFrac, 0.72);
    const boughTipExtend = THREE.MathUtils.lerp(0.46, 0.14, t);
    const coneR = baseRadius * Math.pow(1.0 - t, 0.91) * tierFlare + boughTipExtend;
    const theta = t * Math.PI * 2 * bulbTurns;
    // Slight natural cable sag between branches
    const sag = Math.sin(frac * Math.PI * 44) * 0.03;
    cordCurvePoints.push(new THREE.Vector3(Math.cos(theta) * coneR, y - sag, Math.sin(theta) * coneR));
  }
  const cordCurve = new THREE.CatmullRomCurve3(cordCurvePoints);
  const cordGeo = new THREE.TubeGeometry(cordCurve, 260, 0.011, 6, false);
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0x0b1f10,
    roughness: 0.75,
    metalness: 0.15,
  });
  cordMat.customProgramCacheKey = () => 'christmas-cord-intro-v1';
  cordMat.onBeforeCompile = (shader) => {
    injectIntroIntoPBR(shader, introUniforms, 0);
  };
  const cordMesh = new THREE.Mesh(cordGeo, cordMat);
  group.add(cordMesh);
  disposables.push(cordGeo, cordMat);

  // Sculpted C9 teardrop glass bulb (base socket at y = 0, glowing glass tip pointing toward +Y)
  const bulbLathePoints = [
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.052, 0.032),
    new THREE.Vector2(0.062, 0.068),
    new THREE.Vector2(0.052, 0.108),
    new THREE.Vector2(0.028, 0.145),
    new THREE.Vector2(0.008, 0.165),
    new THREE.Vector2(0.0, 0.17),
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbLathePoints, 16);
  const capGeo = new THREE.CylinderGeometry(0.034, 0.03, 0.044, 14);
  capGeo.translate(0, -0.02, 0);

  const bulbTwinklePhases = new Float32Array(bulbCount);
  const bulbColors = new Float32Array(bulbCount * 3);
  for (let i = 0; i < bulbCount; i++) {
    bulbTwinklePhases[i] = (i * 1.37) % (Math.PI * 2);
  }
  bulbGeo.setAttribute('aTwinklePhase', new THREE.InstancedBufferAttribute(bulbTwinklePhases, 1));
  const bulbColorAttr = new THREE.InstancedBufferAttribute(bulbColors, 3);
  bulbGeo.setAttribute('aBulbColor', bulbColorAttr);

  const bulbMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0x000000,
    emissiveIntensity: 1.0,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: isLowPower ? 0.0 : 0.45,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.2,
  });

  bulbMat.customProgramCacheKey = () => `christmas-bulb-twinkle-v9-intro-${isLowPower ? 'lp' : 'hq'}`;
  bulbMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = bulbUniforms.uTime;
    shader.uniforms.uBulbPower = bulbUniforms.uBulbPower;
    shader.vertexShader =
      `
      uniform float uTime;
      attribute float aTwinklePhase;
      attribute vec3 aBulbColor;
      varying float vBulbTwinkle;
      varying vec3 vBulbColor;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vBulbTwinkle = 0.8 + 0.24 * (0.5 + 0.5 * sin(uTime * 2.4 + aTwinklePhase));
      vBulbColor = aBulbColor;
      `
    );

    shader.fragmentShader =
      `
      uniform float uBulbPower;
      varying float vBulbTwinkle;
      varying vec3 vBulbColor;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      diffuseColor.rgb = vBulbColor * mix(0.18, 0.74, uBulbPower);
      totalEmissiveRadiance = (vBulbColor * ${isLowPower ? '3.4' : '2.7'} + vec3(0.45, 0.35, 0.22)) * (vBulbTwinkle * uBulbPower);
      `
    );

    injectIntroIntoPBR(shader, introUniforms, 0, true);
  };

  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1e3824,
    roughness: 0.38,
    metalness: 0.55,
  });
  capMat.customProgramCacheKey = () => 'christmas-cap-intro-v2';
  capMat.onBeforeCompile = (shader) => {
    injectIntroIntoPBR(shader, introUniforms, 0, true);
  };

  const bulbInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  const capInstanced = new THREE.InstancedMesh(capGeo, capMat, bulbCount);
  bulbInstanced.frustumCulled = false;
  capInstanced.frustumCulled = false;

  const festivePalette = [
    new THREE.Color('#ff223d'), // Ruby Red
    new THREE.Color('#ffd046'), // Warm Gold
    new THREE.Color('#1ce36e'), // Emerald Green
    new THREE.Color('#2d95ff'), // Sapphire Blue
  ];

  const haloPos = new Float32Array(bulbCount * 3);
  const haloCol = new Float32Array(bulbCount * 3);
  const haloSize = new Float32Array(bulbCount);

  const bulbDummy = new THREE.Object3D();
  const bulbPointTmp = new THREE.Vector3();

  for (let i = 0; i < bulbCount; i++) {
    const frac = i / (bulbCount - 1);
    // Distribute evenly along the spiraling cord (biased slightly toward fuller lower tiers)
    const cordU = 1.0 - Math.pow(1.0 - frac, 0.8);
    cordCurve.getPointAt(cordU, bulbPointTmp);

    const radialOut = new THREE.Vector3(bulbPointTmp.x, 0, bulbPointTmp.z).normalize();
    const angle = Math.atan2(bulbPointTmp.z, bulbPointTmp.x);

    bulbDummy.position.copy(bulbPointTmp).addScaledVector(radialOut, 0.03);
    bulbDummy.rotation.set(0, 0, 0);
    bulbDummy.rotateY(-angle + Math.PI / 2);
    // Point bulb tip outward & slightly downward like real clipped tree lights
    bulbDummy.rotateX(Math.PI * 0.66 + (Math.random() - 0.5) * 0.32);
    bulbDummy.rotateZ((Math.random() - 0.5) * 0.28);

    const bScale = THREE.MathUtils.lerp(1.12, 0.82, cordU);
    bulbDummy.scale.setScalar(bScale);
    bulbDummy.updateMatrix();

    bulbInstanced.setMatrixAt(i, bulbDummy.matrix);
    capInstanced.setMatrixAt(i, bulbDummy.matrix);

    const c = festivePalette[i % festivePalette.length];
    bulbInstanced.setColorAt(i, c);
    bulbColors[i * 3] = c.r;
    bulbColors[i * 3 + 1] = c.g;
    bulbColors[i * 3 + 2] = c.b;

    // Position additive glow halo right at the center of the bulb glass
    const haloOffset = new THREE.Vector3(0, 0.08 * bScale, 0).applyQuaternion(bulbDummy.quaternion);
    haloPos[i * 3] = bulbDummy.position.x + haloOffset.x;
    haloPos[i * 3 + 1] = bulbDummy.position.y + haloOffset.y;
    haloPos[i * 3 + 2] = bulbDummy.position.z + haloOffset.z;
    const haloBoost = isLowPower ? 1.15 : 0.85;
    haloCol[i * 3] = Math.min(1, c.r * haloBoost + 0.12);
    haloCol[i * 3 + 1] = Math.min(1, c.g * haloBoost + 0.12);
    haloCol[i * 3 + 2] = Math.min(1, c.b * haloBoost + 0.12);
    haloSize[i] = (isLowPower ? 1.38 : 1.08) * bScale;
  }

  bulbColorAttr.needsUpdate = true;
  bulbInstanced.instanceMatrix.needsUpdate = true;
  capInstanced.instanceMatrix.needsUpdate = true;
  if (bulbInstanced.instanceColor) bulbInstanced.instanceColor.needsUpdate = true;
  bulbInstanced.computeBoundingSphere();
  capInstanced.computeBoundingSphere();

  group.add(capInstanced, bulbInstanced);
  disposables.push(bulbGeo, capGeo, bulbMat, capMat);

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('aColor', new THREE.BufferAttribute(haloCol, 3));
  haloGeo.setAttribute('aSize', new THREE.BufferAttribute(haloSize, 1));
  haloGeo.setAttribute('aPhase', new THREE.BufferAttribute(bulbTwinklePhases, 1));

  const bulbHaloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: bulbUniforms.uTime,
      uPixelRatio: foliageUniforms.uPixelRatio,
      uSprite: foliageUniforms.uSprite,
      uBulbPower: bulbUniforms.uBulbPower,
      uRevealY: introUniforms.uRevealY,
      uIntroActive: introUniforms.uIntroActive,
      uTwistStrength: introUniforms.uTwistStrength,
    },
    vertexShader: HALO_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uBulbPower;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (uBulbPower <= 0.005 || vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float alpha = tex.a * vAlpha * uBulbPower;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const haloPoints = new THREE.Points(haloGeo, bulbHaloMat);
  group.add(haloPoints);

  const bulbFlareMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: bulbUniforms.uTime,
      uPixelRatio: foliageUniforms.uPixelRatio,
      uSprite: { value: options.starFlareTexture },
      uBulbPower: bulbUniforms.uBulbPower,
      uRevealY: introUniforms.uRevealY,
      uIntroActive: introUniforms.uIntroActive,
      uTwistStrength: introUniforms.uTwistStrength,
    },
    vertexShader: FLARE_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uBulbPower;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (uBulbPower <= 0.005) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float alpha = tex.a * vAlpha * uBulbPower;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const bulbFlarePoints = new THREE.Points(haloGeo, bulbFlareMat);
  group.add(bulbFlarePoints);
  disposables.push(haloGeo, bulbHaloMat, bulbFlareMat);

  const treeBulbLight = new THREE.PointLight(0xffd28a, 5.2, 14.5, 1.2);
  treeBulbLight.position.set(0, 2.35, 1.75);
  group.add(treeBulbLight);

  // 8. Export Outer Pine-Leaf Perch Anchors (all 6 primary perches clearly visible from front view)
  const perchSpecs = [
    { t: 0.66, angle: 1.12 },
    { t: 0.46, angle: 1.64 },
    { t: 0.28, angle: 2.22 },
    { t: 0.74, angle: 2.02 },
    { t: 0.52, angle: 0.62 },
    { t: 0.22, angle: 1.18 },
    { t: 0.38, angle: 2.75 },
    { t: 0.58, angle: -0.65 },
  ];

  const perchAnchors: PerchAnchor[] = perchSpecs.map((spec) => {
    const y = treeBaseY + 0.08 + spec.t * (treeHeight - 0.18);
    const tierPhase = spec.t * tierCount;
    const tierFrac = tierPhase - Math.floor(tierPhase);
    const tierFlare = 0.88 + 0.22 * Math.pow(1.0 - tierFrac, 0.72);
    const boughTipExtend = THREE.MathUtils.lerp(0.5, 0.16, spec.t);
    const coneR = baseRadius * Math.pow(1.0 - spec.t, 0.91) * tierFlare + boughTipExtend;

    const px = Math.cos(spec.angle) * coneR;
    const pz = Math.sin(spec.angle) * coneR;
    const normal = new THREE.Vector3(Math.cos(spec.angle), 0.38, Math.sin(spec.angle)).normalize();
    return {
      position: new THREE.Vector3(px, y, pz),
      normal,
    };
  });

  // 8b. Lush Red Satin Ribbon Garland & Sculpted Crown Bow (signature accent from video!)
  const redRibbonMat = new THREE.MeshStandardMaterial({
    map: options.redRibbonTexture,
    color: 0xffffff,
    emissive: 0x3b050b,
    emissiveIntensity: 0.42,
    roughness: 0.34,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  redRibbonMat.customProgramCacheKey = () => 'christmas-red-ribbon-intro-v2';
  redRibbonMat.onBeforeCompile = (shader) => {
    injectIntroIntoPBR(shader, introUniforms, 0);
  };
  disposables.push(redRibbonMat);

  // Spiraling red satin garland wrapping smoothly around the tree cone
  const redGarlandPts: THREE.Vector3[] = [];
  const redGarlandSteps = 160;
  const redTurns = 3.85;
  for (let i = 0; i <= redGarlandSteps; i++) {
    const frac = i / redGarlandSteps;
    const t = 0.06 + frac * 0.85;
    const y = treeBaseY + 0.16 + t * (treeHeight - 0.24);
    const tierPhase = t * tierCount;
    const tierFrac = tierPhase - Math.floor(tierPhase);
    const tierFlare = 0.88 + 0.22 * Math.pow(1.0 - tierFrac, 0.72);
    const rOut = baseRadius * Math.pow(1.0 - t, 0.91) * tierFlare + THREE.MathUtils.lerp(0.49, 0.17, t);
    const theta = t * Math.PI * 2 * redTurns + Math.PI * 0.45;
    // Soft festoon droop between pine boughs for natural drapery
    const drape = Math.sin(frac * Math.PI * 16) * 0.055;
    redGarlandPts.push(new THREE.Vector3(Math.cos(theta) * rOut, y - Math.abs(drape), Math.sin(theta) * rOut));
  }
  const redGarlandCurve = new THREE.CatmullRomCurve3(redGarlandPts);
  const redGarlandGeo = buildRibbonStripGeometry(
    redGarlandCurve,
    isLowPower ? 120 : 180,
    (u) => THREE.MathUtils.lerp(0.16, 0.10, u),
    (_pt, _tan) => new THREE.Vector3(0, 1, 0),
    10
  );
  const redGarlandMesh = new THREE.Mesh(redGarlandGeo, redRibbonMat);
  group.add(redGarlandMesh);
  disposables.push(redGarlandGeo);

  // Sculpted 3D Crimson Satin Crown Bow sitting proudly right beneath the golden star topper
  const bowAnchorY = starY - 0.42;
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, bowAnchorY, 0);
  group.add(bowGroup);

  const bowRibbonMat = new THREE.MeshStandardMaterial({
    map: options.redRibbonTexture,
    color: 0xffffff,
    emissive: 0x46060e,
    emissiveIntensity: 0.46,
    roughness: 0.3,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  bowRibbonMat.customProgramCacheKey = () => 'christmas-bow-ribbon-intro-v2';
  bowRibbonMat.onBeforeCompile = (shader) => {
    injectIntroIntoPBR(shader, introUniforms, bowAnchorY);
  };
  disposables.push(bowRibbonMat);

  const bowKnotMat = new THREE.MeshStandardMaterial({
    color: 0xb81226,
    emissive: 0x3b050b,
    emissiveIntensity: 0.44,
    roughness: 0.32,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  bowKnotMat.customProgramCacheKey = () => 'christmas-bow-knot-intro-v2';
  bowKnotMat.onBeforeCompile = (shader) => {
    injectIntroIntoPBR(shader, introUniforms, bowAnchorY);
  };
  disposables.push(bowKnotMat);

  const buildBowSide = (facingZ: number, scaleMult = 1.0) => {
    const sideHolder = new THREE.Group();
    sideHolder.position.set(0, 0, facingZ * 0.22);
    sideHolder.rotation.y = facingZ < 0 ? Math.PI : 0;
    sideHolder.scale.setScalar(scaleMult);

    // Center plush satin knot
    const knotGeo = new THREE.BoxGeometry(0.16, 0.14, 0.12, 2, 2, 2);
    const knotMesh = new THREE.Mesh(knotGeo, bowKnotMat);
    sideHolder.add(knotMesh);
    disposables.push(knotGeo);

    // Two wide outer loops + two lifted inner accent loops
    const loopConfigs = [
      { dir: 1, lift: 0.14, reach: 0.48, zBow: 0.13, width: 0.2 },
      { dir: -1, lift: 0.14, reach: 0.48, zBow: 0.13, width: 0.2 },
      { dir: 1, lift: 0.27, reach: 0.32, zBow: 0.09, width: 0.15 },
      { dir: -1, lift: 0.27, reach: 0.32, zBow: 0.09, width: 0.15 },
    ];

    for (const lc of loopConfigs) {
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.01, 0),
        new THREE.Vector3(lc.dir * lc.reach * 0.6, lc.lift + 0.12, lc.zBow),
        new THREE.Vector3(lc.dir * lc.reach, lc.lift * 0.45, lc.zBow * 0.4),
        new THREE.Vector3(lc.dir * lc.reach * 0.58, -0.1, lc.zBow * 0.65),
        new THREE.Vector3(0, -0.02, 0),
      ]);
      const loopGeo = buildRibbonStripGeometry(
        loopCurve,
        24,
        (u) => lc.width * (0.68 + 0.55 * Math.sin(u * Math.PI)),
        (_pt, tan) => {
          // Orient ribbon width flat across the vertical/outward face of each bow loop
          const n = new THREE.Vector3(0, 0, 1).cross(tan);
          if (n.lengthSq() < 0.001) return new THREE.Vector3(0, 1, 0);
          return n.normalize();
        },
        1.5
      );
      const loopMesh = new THREE.Mesh(loopGeo, bowRibbonMat);
      sideHolder.add(loopMesh);
      disposables.push(loopGeo);
    }

    // Twin graceful flowing ribbon tails cascading cleanly outside the upper pine boughs
    for (const dir of [-1, 1]) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.04, -0.04, 0.03),
        new THREE.Vector3(dir * 0.26, -0.34, 0.24),
        new THREE.Vector3(dir * 0.48, -0.82, 0.44),
        new THREE.Vector3(dir * 0.56, -1.32, 0.58),
      ]);
      const tailGeo = buildRibbonStripGeometry(
        tailCurve,
        20,
        (u) => THREE.MathUtils.lerp(0.115, 0.175, u),
        () => new THREE.Vector3(1, 0, 0),
        1.2
      );
      const tailMesh = new THREE.Mesh(tailGeo, bowRibbonMat);
      sideHolder.add(tailMesh);
      disposables.push(tailGeo);
    }

    bowGroup.add(sideHolder);
  };

  // Front hero bow + full reverse bow so the crown looks lush from every orbit angle
  buildBowSide(1, 1.0);
  buildBowSide(-1, 0.92);

  // 9. Radiant 3D Star Topper (Beveled 5-Point Star + Core + Diffraction Flare)
  const starGroup = new THREE.Group();
  starGroup.position.set(0, starY, 0);

  const starShape = new THREE.Shape();
  const outerR = 0.29;
  const innerR = 0.115;
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const sx = Math.cos(a) * r;
    const sy = -Math.sin(a) * r;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();

  const starExtrudeGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  starExtrudeGeo.center();

  const starMat = new THREE.MeshPhysicalMaterial({
    color: isLowPower ? 0xffd57a : 0xffe8b0,
    emissive: isLowPower ? 0xffa630 : 0xffc864,
    emissiveIntensity: isLowPower ? 0.68 : 0.78,
    metalness: 0.85,
    roughness: 0.18,
    clearcoat: isLowPower ? 0.0 : 1.0,
  });
  const starMesh = new THREE.Mesh(starExtrudeGeo, starMat);
  starGroup.add(starMesh);

  const starCoreGeo = new THREE.SphereGeometry(0.056, 16, 16);
  const starCoreMat = new THREE.MeshBasicMaterial({ color: 0xffefc8 });
  const starCoreMesh = new THREE.Mesh(starCoreGeo, starCoreMat);
  starGroup.add(starCoreMesh);

  const flareBaseScale = isLowPower ? 1.64 : 1.22;
  const outerBaseScale = isLowPower ? 2.25 : 1.55;
  const flareOpacityBase = isLowPower ? 0.68 : 0.48;

  const flareMat = new THREE.SpriteMaterial({
    map: options.starFlareTexture,
    color: 0xffe0a6,
    transparent: true,
    opacity: flareOpacityBase,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flareSprite = new THREE.Sprite(flareMat);
  flareSprite.scale.set(flareBaseScale, flareBaseScale, 1);
  starGroup.add(flareSprite);

  const outerAuraMat = new THREE.SpriteMaterial({
    map: options.softGlowTexture,
    color: isLowPower ? 0xffb84d : 0xffc460,
    transparent: true,
    opacity: isLowPower ? 0.42 : 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerAuraSprite = new THREE.Sprite(outerAuraMat);
  outerAuraSprite.scale.set(outerBaseScale, outerBaseScale, 1);
  starGroup.add(outerAuraSprite);

  const starPointLight = new THREE.PointLight(0xffd98c, 1.5, 6.5, 1.6);
  starPointLight.position.set(0, -0.05, 0.25);
  starGroup.add(starPointLight);

  group.add(starGroup);
  disposables.push(starExtrudeGeo, starMat, starCoreGeo, starCoreMat, flareMat, outerAuraMat);

  let lastFairyColorHex = '#ffd37a';

  return {
    group,
    perchAnchors,
    treeBaseY,
    treeHeight,
    baseRadius,
    starY,
    update: (
      elapsed: number,
      pointerWorld: THREE.Vector3,
      pointerStrength: number,
      bulbPower = 1,
      fairyGlow = 1,
      fairyColorHex = '#ffd37a',
      opening?: OpeningState
    ) => {
      boughUniforms.uTime.value = elapsed;
      boughUniforms.uPointerWorld.value.copy(pointerWorld);
      boughUniforms.uPointerStrength.value = pointerStrength;

      if (opening) {
        introUniforms.uRevealY.value = opening.revealY;
        introUniforms.uIntroActive.value = opening.introActive;
        introUniforms.uTwistStrength.value = opening.twistStrength;
      } else {
        introUniforms.uRevealY.value = 99;
        introUniforms.uIntroActive.value = 0;
        introUniforms.uTwistStrength.value = 0;
      }

      fairyUniforms.uFairyGlow.value = fairyGlow;
      if (fairyColorHex !== lastFairyColorHex) {
        lastFairyColorHex = fairyColorHex;
        fairyUniforms.uFairyColor.value.set(fairyColorHex);
      }

      bulbUniforms.uTime.value = elapsed;
      bulbUniforms.uBulbPower.value = bulbPower;
      bulbMat.envMapIntensity = 0.14 + 0.16 * bulbPower;

      _mixedTreeLightColor.copy(_bulbWarmColor).lerp(fairyUniforms.uFairyColor.value, Math.min(0.75, fairyGlow * 0.55));
      treeBulbLight.color.copy(_mixedTreeLightColor);
      const treeLightReveal = opening ? THREE.MathUtils.clamp((opening.revealY - treeBaseY) / treeHeight, 0, 1) : 1;
      treeBulbLight.intensity = (5.2 * bulbPower + 1.8 * fairyGlow) * treeLightReveal;

      const showHalos = bulbPower > 0.005;
      haloPoints.visible = showHalos;
      bulbFlarePoints.visible = showHalos;
      lightsPoints.visible = fairyGlow > 0.005;

      foliageUniforms.uTime.value = elapsed;
      foliageUniforms.uPointerWorld.value.copy(pointerWorld);
      foliageUniforms.uPointerStrength.value = pointerStrength;

      ribbonUniforms.uTime.value = elapsed;
      ribbonUniforms.uPointerWorld.value.copy(pointerWorld);
      ribbonUniforms.uPointerStrength.value = pointerStrength;

      const starScale = opening ? opening.starPopScale : 1;
      const explodeFlash = opening ? opening.starExplodeFlash : 0;
      starGroup.visible = starScale > 0.02;
      starGroup.scale.setScalar(starScale);

      const pulse = 1.0 + 0.1 * Math.sin(elapsed * 2.4) + explodeFlash * 0.65;
      starMesh.rotation.y = Math.sin(elapsed * 0.65) * 0.22 + explodeFlash * Math.PI * 0.35;
      starMat.emissiveIntensity = (isLowPower ? 0.68 : 0.78) + explodeFlash * 1.9;
      flareSprite.scale.set(flareBaseScale * pulse, flareBaseScale * pulse, 1);
      outerAuraSprite.scale.set(outerBaseScale * pulse * (1 + explodeFlash * 0.7), outerBaseScale * pulse * (1 + explodeFlash * 0.7), 1);
      flareMat.opacity = Math.min(1, flareOpacityBase + 0.1 * Math.sin(elapsed * 3.1) + explodeFlash * 0.55);
      outerAuraMat.opacity = Math.min(1, (isLowPower ? 0.42 : 0.26) + explodeFlash * 0.62);
      starPointLight.intensity = (1.45 + 0.25 * Math.sin(elapsed * 2.4)) * (starScale > 0.02 ? 1 : 0) + explodeFlash * 9.5;
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
