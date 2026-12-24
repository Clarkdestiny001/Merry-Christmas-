import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  createButterflyWingTexture,
  createCurtainBackdropTexture,
  createFloorGlowTexture,
  createHolidayRugTexture,
  createPineBoughTexture,
  createRedRibbonTexture,
  createSoftGlowTexture,
  createStarFlareTexture,
} from '../three/textures';
import { createChristmasTree } from '../three/christmasTree';
import { createOpeningSequence } from '../three/openingSequence';
import { createButterflySystem } from '../three/butterflies';
import { createGiftBoxSystem } from '../three/giftBoxes';
import { createHeartLocket } from '../three/heartLocket';
import { createHangingGallery } from '../three/hangingGallery';
import { createFallingSnow } from '../three/fallingSnow';
import { KEEPSAKE_MEMORIES } from '../data/keepsakeMemories';

interface ChristmasSceneCanvasProps {
  hearthEnabled?: boolean;
  bulbsEnabled?: boolean;
  fairyGlowEnabled?: boolean;
  fairyGlowIntensity?: number;
  fairyGlowColor?: string;
  snowEnabled?: boolean;
  snowDensity?: number;
  activeMemoryId?: string | null;
  memoryPhotos?: Record<string, string>;
  replayKey?: number;
  onButterflyClick?: () => void;
  onGiftToggle?: (giftIndex: number, isOpen: boolean) => void;
  onMemoryClick?: (memoryId: string) => void;
  onStarExplode?: () => void;
  onTitleVisibleChange?: (visible: boolean) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|Opera Mini/i.test(navigator.userAgent || '') ||
    (navigator.maxTouchPoints > 1 && typeof window !== 'undefined' && window.innerWidth <= 1024)
  );
}

export function ChristmasSceneCanvas({
  hearthEnabled = false,
  bulbsEnabled = true,
  fairyGlowEnabled = true,
  fairyGlowIntensity = 1.0,
  fairyGlowColor = '#ffc966',
  snowEnabled = true,
  snowDensity = 0.55,
  activeMemoryId = null,
  memoryPhotos = {},
  replayKey = 0,
  onButterflyClick,
  onGiftToggle,
  onMemoryClick,
  onStarExplode,
  onTitleVisibleChange,
}: ChristmasSceneCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hearthEnabledRef = useRef(hearthEnabled);
  hearthEnabledRef.current = hearthEnabled;
  const bulbsEnabledRef = useRef(bulbsEnabled);
  bulbsEnabledRef.current = bulbsEnabled;
  const fairyGlowEnabledRef = useRef(fairyGlowEnabled);
  fairyGlowEnabledRef.current = fairyGlowEnabled;
  const fairyGlowIntensityRef = useRef(fairyGlowIntensity);
  fairyGlowIntensityRef.current = fairyGlowIntensity;
  const fairyGlowColorRef = useRef(fairyGlowColor);
  fairyGlowColorRef.current = fairyGlowColor;
  const snowEnabledRef = useRef(snowEnabled);
  snowEnabledRef.current = snowEnabled;
  const snowDensityRef = useRef(snowDensity);
  snowDensityRef.current = snowDensity;
  const activeMemoryIdRef = useRef(activeMemoryId);
  activeMemoryIdRef.current = activeMemoryId;
  const memoryPhotosRef = useRef(memoryPhotos);
  memoryPhotosRef.current = memoryPhotos;
  const galleryRef = useRef<ReturnType<typeof createHangingGallery> | null>(null);
  const openingRef = useRef<ReturnType<typeof createOpeningSequence> | null>(null);
  const onButterflyClickRef = useRef(onButterflyClick);
  onButterflyClickRef.current = onButterflyClick;
  const onGiftToggleRef = useRef(onGiftToggle);
  onGiftToggleRef.current = onGiftToggle;
  const onMemoryClickRef = useRef(onMemoryClick);
  onMemoryClickRef.current = onMemoryClick;
  const onStarExplodeRef = useRef(onStarExplode);
  onStarExplodeRef.current = onStarExplode;
  const onTitleVisibleChangeRef = useRef(onTitleVisibleChange);
  onTitleVisibleChangeRef.current = onTitleVisibleChange;
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    galleryRef.current?.updatePhotos(memoryPhotos);
  }, [memoryPhotos]);

  useEffect(() => {
    if (replayKey > 0) {
      openingRef.current?.replay();
    }
  }, [replayKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = detectMobileDevice();
    const isLowPower = isSoftwareGl || isMobile;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const pixelRatio = isSoftwareGl
      ? 1
      : isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.35)
        : Math.min(window.devicePixelRatio || 1, 1.75);

    // Scene (warm candlelit mahogany parlor ambiance)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1c0f09);
    scene.fog = new THREE.FogExp2(0x1c0f09, 0.015);

    const getResponsiveFraming = (aspect: number) => {
      const tNarrow = THREE.MathUtils.clamp((1.0 - aspect) / 0.55, 0, 1);
      const fov = THREE.MathUtils.lerp(42, 52, tNarrow);
      const halfTan = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
      const distForWidth = 3.45 / (halfTan * Math.max(aspect, 0.35));
      const dist = Math.max(12.2, Math.min(distForWidth, 16.4));
      return { fov, dist };
    };

    // Camera (framed further back so the full tree, gifts, star topper, and room-flying butterflies breathe on all screens)
    const initialFraming = getResponsiveFraming(width / height);
    const camera = new THREE.PerspectiveCamera(initialFraming.fov, width / height, 0.1, 75);
    camera.position.set(0, 4.15, initialFraming.dist);

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isLowPower;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Mandatory studio environment map for metallic star & brass collar reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Warm Candlelit Parlor Lighting
    const hemiLight = new THREE.HemisphereLight(0xffcca0, 0x160904, 0.44);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe1b0, 1.25);
    keyLight.position.set(4.5, 8.2, 5.2);
    if (!isLowPower) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -1;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf7c27d, 0.5);
    rimLight.position.set(-4.5, 4.8, -5.0);
    scene.add(rimLight);

    // Procedural Textures
    const softGlowTexture = createSoftGlowTexture();
    const starFlareTexture = createStarFlareTexture();
    const pineBoughTexture = createPineBoughTexture();
    const redRibbonTexture = createRedRibbonTexture();
    const wingTexture = createButterflyWingTexture();
    const floorGlowTexture = createFloorGlowTexture();
    const rugTexture = createHolidayRugTexture();
    const curtainTexture = createCurtainBackdropTexture();
    curtainTexture.repeat.set(4, 1);
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    pineBoughTexture.anisotropy = maxAnisotropy;
    redRibbonTexture.anisotropy = maxAnisotropy;
    wingTexture.anisotropy = maxAnisotropy;
    rugTexture.anisotropy = maxAnisotropy;
    curtainTexture.anisotropy = maxAnisotropy;

    // Warm Hardwood Parlor Floor + Woven Tree Rug + Candlelit Glow Pool
    const floorGeo = new THREE.CircleGeometry(28, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x110805,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.04,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = !isLowPower;
    scene.add(floorMesh);

    const rugGeo = new THREE.CircleGeometry(2.65, 64);
    const rugMat = new THREE.MeshStandardMaterial({
      map: rugTexture,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.08,
      transparent: true,
    });
    const rugMesh = new THREE.Mesh(rugGeo, rugMat);
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.y = 0.018;
    rugMesh.receiveShadow = !isLowPower;
    scene.add(rugMesh);

    const glowPoolGeo = new THREE.PlaneGeometry(7.2, 7.2);
    const glowPoolMat = new THREE.MeshBasicMaterial({
      map: floorGlowTexture,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const glowPool = new THREE.Mesh(glowPoolGeo, glowPoolMat);
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.y = 0.007;
    scene.add(glowPool);

    // Warm Flickering Hearth Glow Rig (off-frame lower-left fireplace illumination)
    const hearthLight = new THREE.PointLight(0xff7d2b, 0, 12.5, 1.45);
    hearthLight.position.set(-3.5, 0.95, 2.4);
    scene.add(hearthLight);

    const hearthFloorGeo = new THREE.PlaneGeometry(7.0, 7.0);
    const hearthFloorMat = new THREE.MeshBasicMaterial({
      map: softGlowTexture,
      color: 0xff7824,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const hearthFloorGlow = new THREE.Mesh(hearthFloorGeo, hearthFloorMat);
    hearthFloorGlow.rotation.x = -Math.PI / 2;
    hearthFloorGlow.position.set(-2.35, 0.03, 1.75);
    scene.add(hearthFloorGlow);

    const emberCount = 44;
    const emberPos = new Float32Array(emberCount * 3);
    const emberPhase = new Float32Array(emberCount);
    const emberSpeed = new Float32Array(emberCount);
    const emberSize = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = -4.0 + Math.random() * 2.1;
      emberPos[i * 3 + 1] = 0.1 + Math.random() * 2.6;
      emberPos[i * 3 + 2] = 1.1 + Math.random() * 2.2;
      emberPhase[i] = Math.random() * Math.PI * 2;
      emberSpeed[i] = 0.35 + Math.random() * 0.45;
      emberSize[i] = 0.1 + Math.random() * 0.14;
    }

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    emberGeo.setAttribute('aPhase', new THREE.BufferAttribute(emberPhase, 1));
    emberGeo.setAttribute('aSpeed', new THREE.BufferAttribute(emberSpeed, 1));
    emberGeo.setAttribute('aSize', new THREE.BufferAttribute(emberSize, 1));

    const emberUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uSprite: { value: softGlowTexture },
      uStrength: { value: 0 },
    };

    const emberMat = new THREE.ShaderMaterial({
      uniforms: emberUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uStrength;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aSize;
        varying float vAlpha;
        void main() {
          vec3 pos = position;
          float span = 2.8;
          pos.y = mod(pos.y + uTime * aSpeed, span) + 0.08;
          pos.x += sin(uTime * 1.4 + aPhase) * 0.22;
          pos.z += cos(uTime * 1.1 + aPhase) * 0.18;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPosition.z, 1.5)) * uStrength, 0.0, 22.0 * uPixelRatio);
          float lifeFade = sin((pos.y / span) * 3.14159);
          vAlpha = lifeFade * uStrength * (0.65 + 0.35 * sin(uTime * 5.0 + aPhase));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSprite;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          vec4 tex = texture2D(uSprite, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(vec3(1.0, 0.56, 0.18) * tex.rgb, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const hearthEmbers = new THREE.Points(emberGeo, emberMat);
    scene.add(hearthEmbers);
    let hearthStrength = 0;
    let bulbPower = bulbsEnabledRef.current ? 1.0 : 0.0;
    let fairyGlowValue = fairyGlowEnabledRef.current ? fairyGlowIntensityRef.current : 0.0;
    let snowOpacity = snowEnabledRef.current ? 1.0 : 0.0;
    let snowDensitySmooth = snowDensityRef.current;

    // 360-Degree Cozy Burgundy Velvet Drapes & Walnut Wainscot Holiday Parlor Backdrop
    const curtainGeo = new THREE.CylinderGeometry(24.0, 24.0, 21.0, 64, 1, true);
    const curtainMat = new THREE.MeshStandardMaterial({
      map: curtainTexture,
      emissive: 0x5c2c1b,
      emissiveMap: curtainTexture,
      emissiveIntensity: 0.48,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.08,
      side: THREE.BackSide,
    });
    const curtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
    curtainMesh.position.set(0, 8.4, 0);
    scene.add(curtainMesh);

    // Build Hero 3D Christmas Tree, Opening Spiral/Supernova FX & Glowing Golden Butterflies
    const christmasTree = createChristmasTree(
      { softGlowTexture, starFlareTexture, pineBoughTexture, redRibbonTexture, isLowPower },
      pixelRatio
    );
    scene.add(christmasTree.group);

    const openingSequence = createOpeningSequence({
      softGlowTexture,
      starFlareTexture,
      pixelRatio,
      isLowPower,
      treeBaseY: christmasTree.treeBaseY,
      treeHeight: christmasTree.treeHeight,
      baseRadius: christmasTree.baseRadius,
      starY: christmasTree.starY,
      onStarExplode: () => onStarExplodeRef.current?.(),
    });
    if (prefersReducedMotion) {
      openingSequence.jumpToSettled();
    }
    openingRef.current = openingSequence;
    scene.add(openingSequence.group);
    let lastTitleVisible: boolean | null = null;

    const butterflySystem = createButterflySystem(
      wingTexture,
      softGlowTexture,
      pixelRatio,
      christmasTree.perchAnchors,
      isLowPower
    );
    scene.add(butterflySystem.group);

    const giftSystem = createGiftBoxSystem(softGlowTexture, pixelRatio, isLowPower);
    scene.add(giftSystem.group);

    const heartLocket = createHeartLocket(softGlowTexture, pixelRatio, isLowPower);
    heartLocket.hitProxy.userData.memoryId = 'locket-1';
    scene.add(heartLocket.group);

    const hangingGallery = createHangingGallery(
      KEEPSAKE_MEMORIES,
      softGlowTexture,
      pixelRatio,
      isLowPower
    );
    hangingGallery.updatePhotos(memoryPhotosRef.current);
    galleryRef.current = hangingGallery;
    scene.add(hangingGallery.group);

    const fallingSnow = createFallingSnow({
      pixelRatio,
      isLowPower,
      prefersReducedMotion,
    });
    scene.add(fallingSnow.group);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.75, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 5.0;
    controls.maxDistance = 19.5;
    controls.minPolarAngle = 0.38;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.45;
    controls.update();

    let isUserInteracting = false;
    const onControlStart = () => {
      isUserInteracting = true;
      pointerTargetStrength = 0;
    };
    const onControlEnd = () => {
      isUserInteracting = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Post-processing Bloom on desktop GPU only (skipped on mobile/Android for smooth 60fps)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isLowPower) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.36,
        0.48,
        0.78
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } else {
      renderer.compile(scene, camera);
    }

    // Raycasting for Tree Shimmer & Butterfly Interaction
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    const pointerWorld = new THREE.Vector3(0, -100, 0);
    let pointerTargetStrength = 0;
    let pointerStrength = 0;
    let lastMoveRaycast = 0;

    // Invisible simplified proxy cone for smooth pointer-to-tree 3D coordinate projection
    const treeProxyGeo = new THREE.ConeGeometry(2.1, 5.4, 16);
    const treeProxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const treeProxyMesh = new THREE.Mesh(treeProxyGeo, treeProxyMat);
    treeProxyMesh.position.y = 2.85;
    treeProxyMesh.layers.set(2);
    scene.add(treeProxyMesh);

    const raycastTargets: THREE.Object3D[] = [
      heartLocket.hitProxy,
      ...hangingGallery.hitProxies,
      ...butterflySystem.hitProxies,
      ...giftSystem.hitProxies,
      treeProxyMesh,
    ];

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      updateNdc(e.clientX, e.clientY);
      if (isUserInteracting) {
        pointerTargetStrength = 0;
        giftSystem.setHovered(null);
        heartLocket.setHovered(false);
        hangingGallery.setHoveredId(null);
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }
      const now = performance.now();
      if (now - lastMoveRaycast < 35) return;
      lastMoveRaycast = now;

      raycaster.layers.enable(1);
      raycaster.layers.enable(2);
      raycaster.layers.enable(3);
      raycaster.layers.enable(4);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);

      if (hits.length > 0) {
        const hit = hits[0];
        const isButterfly = hit.object.layers.isEnabled(1);
        const isGift = hit.object.layers.isEnabled(3);
        const isMemory = hit.object.layers.isEnabled(4);
        const hoveredMemoryId = isMemory ? (hit.object.userData.memoryId as string | undefined) : undefined;
        giftSystem.setHovered(isGift ? hit.object : null);
        heartLocket.setHovered(hoveredMemoryId === 'locket-1');
        hangingGallery.setHoveredId(hoveredMemoryId && hoveredMemoryId !== 'locket-1' ? hoveredMemoryId : null);

        if (isGift || isMemory) {
          pointerTargetStrength = 0.0;
        } else {
          pointerWorld.copy(hit.point);
          pointerTargetStrength = 1.0;
        }
        renderer.domElement.style.cursor = isButterfly || isGift || isMemory ? 'pointer' : 'grab';
      } else {
        giftSystem.setHovered(null);
        heartLocket.setHovered(false);
        hangingGallery.setHoveredId(null);
        pointerTargetStrength = 0.0;
        renderer.domElement.style.cursor = isUserInteracting ? 'grabbing' : 'grab';
      }
    };

    const handlePointerLeave = () => {
      pointerTargetStrength = 0;
      giftSystem.setHovered(null);
      heartLocket.setHovered(false);
      hangingGallery.setHoveredId(null);
      renderer.domElement.style.cursor = 'default';
    };

    let pointerDownX = 0;
    let pointerDownY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      updateNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(butterflySystem.hitProxies, false);
      if (hits.length > 0) {
        butterflySystem.triggerBurst(hits[0].object);
        onButterflyClickRef.current?.();
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 7) return;
      updateNdc(e.clientX, e.clientY);

      // Check hanging keepsake lockets & photo frames (Layer 4)
      raycaster.layers.set(4);
      raycaster.setFromCamera(pointerNdc, camera);
      const memoryTargets = [heartLocket.hitProxy, ...hangingGallery.hitProxies];
      const memoryHits = raycaster.intersectObjects(memoryTargets, false);
      if (memoryHits.length > 0) {
        const memoryId = (memoryHits[0].object.userData.memoryId as string | undefined) || 'locket-1';
        if (memoryId === 'locket-1') {
          heartLocket.triggerOpenBurst();
        } else {
          hangingGallery.triggerBurst(memoryId);
        }
        onMemoryClickRef.current?.(memoryId);
        return;
      }

      raycaster.layers.set(3);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(giftSystem.hitProxies, false);
      if (hits.length > 0) {
        const result = giftSystem.toggleGift(hits[0].object);
        if (result) {
          onGiftToggleRef.current?.(result.index, result.isOpen);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Resize handling
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const aspect = w / h;
      const { fov } = getResponsiveFraming(aspect);
      camera.fov = fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) {
        bloomPass.resolution.set(
          Math.max(1, Math.floor(w * 0.5)),
          Math.max(1, Math.floor(h * 0.5))
        );
      }
    };
    window.addEventListener('resize', handleResize);

    // Animation Loop (paced via afterDraw on software WebGL, rAF on GPU)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function renderFrame() {
      if (disposed) return;
      const delta = clock.getDelta();
      const dt = Math.min(Math.max(delta, 0.001), 0.12);
      const elapsed = clock.getElapsedTime();

      pointerStrength = THREE.MathUtils.damp(pointerStrength, pointerTargetStrength, 6.0, dt);
      bulbPower = THREE.MathUtils.damp(bulbPower, bulbsEnabledRef.current ? 1.0 : 0.0, 8.5, dt);
      const fairyTarget = fairyGlowEnabledRef.current ? fairyGlowIntensityRef.current : 0.0;
      fairyGlowValue = THREE.MathUtils.damp(fairyGlowValue, fairyTarget, 7.5, dt);

      const openingState = openingSequence.update(dt);
      if (openingState.titleVisible !== lastTitleVisible) {
        lastTitleVisible = openingState.titleVisible;
        onTitleVisibleChangeRef.current?.(openingState.titleVisible);
      }

      const explodeBoost = openingState.starExplodeFlash;
      hemiLight.intensity =
        THREE.MathUtils.lerp(0.24, 0.62, bulbPower) + fairyGlowValue * 0.08 + explodeBoost * 0.45;
      keyLight.intensity = THREE.MathUtils.lerp(0.82, 1.48, bulbPower) + explodeBoost * 0.38;
      rimLight.intensity = THREE.MathUtils.lerp(0.32, 0.64, bulbPower) + explodeBoost * 0.3;
      curtainMat.emissiveIntensity =
        THREE.MathUtils.lerp(0.30, 0.62, bulbPower) + explodeBoost * 0.25;
      glowPoolMat.opacity = THREE.MathUtils.lerp(0.18, 0.62, bulbPower);

      controls.update();
      christmasTree.update(
        elapsed,
        pointerWorld,
        pointerStrength,
        bulbPower,
        fairyGlowValue,
        fairyGlowColorRef.current,
        openingState
      );
      butterflySystem.update(delta, elapsed, pointerWorld, pointerStrength);
      giftSystem.update(delta, elapsed);
      heartLocket.setOpen(activeMemoryIdRef.current === 'locket-1');
      heartLocket.update(delta, elapsed, openingState.revealY);
      hangingGallery.setOpenId(activeMemoryIdRef.current);
      hangingGallery.update(delta, elapsed, openingState.revealY);

      snowOpacity = THREE.MathUtils.damp(snowOpacity, snowEnabledRef.current ? 1.0 : 0.0, 4.5, dt);
      snowDensitySmooth = THREE.MathUtils.damp(snowDensitySmooth, snowDensityRef.current, 6.0, dt);
      fallingSnow.update(elapsed, snowDensitySmooth, snowOpacity);

      // Smoothly ramp & flicker warm hearth glow
      const hearthTarget = hearthEnabledRef.current ? 1.0 : 0.0;
      hearthStrength = THREE.MathUtils.damp(hearthStrength, hearthTarget, 4.2, dt);
      if (hearthStrength > 0.002) {
        const flicker = prefersReducedMotion
          ? 0.9
          : 0.78 +
            0.12 * Math.sin(elapsed * 6.8) +
            0.07 * Math.sin(elapsed * 15.3 + 1.1) +
            0.04 * Math.cos(elapsed * 27.6);
        hearthLight.intensity = 6.2 * hearthStrength * flicker;
        hearthLight.position.set(
          -3.5 + (prefersReducedMotion ? 0 : Math.sin(elapsed * 5.2) * 0.14),
          0.95 + (prefersReducedMotion ? 0 : Math.cos(elapsed * 7.4) * 0.08),
          2.4
        );
        hearthFloorMat.opacity = 0.42 * hearthStrength * flicker;
      } else {
        hearthLight.intensity = 0;
        hearthFloorMat.opacity = 0;
      }
      emberUniforms.uTime.value = elapsed;
      emberUniforms.uStrength.value = hearthStrength;

      if (isSoftwareGl || !composer) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }

      if (isSoftwareGl) {
        afterDraw(renderFrame);
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    }

    renderFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();

      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      christmasTree.dispose();
      openingSequence.dispose();
      openingRef.current = null;
      butterflySystem.dispose();
      giftSystem.dispose();
      heartLocket.dispose();
      hangingGallery.dispose();
      fallingSnow.dispose();
      galleryRef.current = null;
      floorGeo.dispose();
      floorMat.dispose();
      rugGeo.dispose();
      rugMat.dispose();
      glowPoolGeo.dispose();
      glowPoolMat.dispose();
      hearthFloorGeo.dispose();
      hearthFloorMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      curtainGeo.dispose();
      curtainMat.dispose();
      treeProxyGeo.dispose();
      treeProxyMat.dispose();
      softGlowTexture.dispose();
      starFlareTexture.dispose();
      pineBoughTexture.dispose();
      redRibbonTexture.dispose();
      wingTexture.dispose();
      floorGlowTexture.dispose();
      rugTexture.dispose();
      curtainTexture.dispose();
      envTarget.dispose();
      composer?.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1c0f09]">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1c0f09]/90 text-[#ffe8c2] text-lg font-serif-letter">
          Restoring 3D scene…
        </div>
      )}
    </div>
  );
}
