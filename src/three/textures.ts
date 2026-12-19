import * as THREE from 'three';

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 248, 226, 0.85)');
    grad.addColorStop(0.45, 'rgba(255, 224, 150, 0.32)');
    grad.addColorStop(0.75, 'rgba(255, 195, 100, 0.08)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStarFlareTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Core warm halo
    const coreGrad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    coreGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    coreGrad.addColorStop(0.12, 'rgba(255, 244, 210, 0.92)');
    coreGrad.addColorStop(0.32, 'rgba(255, 214, 130, 0.38)');
    coreGrad.addColorStop(0.68, 'rgba(255, 180, 75, 0.06)');
    coreGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(0, 0, size, size);

    // 4-point diffraction rays
    const drawRay = (angle: number, length: number, width: number, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cx);
      ctx.rotate(angle);
      const rayGrad = ctx.createLinearGradient(-length, 0, length, 0);
      rayGrad.addColorStop(0, 'rgba(255, 240, 200, 0)');
      rayGrad.addColorStop(0.45, `rgba(255, 244, 215, ${alpha * 0.7})`);
      rayGrad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
      rayGrad.addColorStop(0.55, `rgba(255, 244, 215, ${alpha * 0.7})`);
      rayGrad.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, length, width, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawRay(0, cx * 0.98, 4.2, 0.98);
    drawRay(Math.PI / 2, cx * 0.98, 4.2, 0.98);
    drawRay(Math.PI / 4, cx * 0.62, 2.4, 0.62);
    drawRay(-Math.PI / 4, cx * 0.62, 2.4, 0.62);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPineBoughTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Central woody-pine twig running from bottom-center (128, 246) upward to (128, 24)
    ctx.strokeStyle = '#3d2817';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 246);
    ctx.quadraticCurveTo(126, 140, 128, 26);
    ctx.stroke();

    // Deterministic pseudo-random helper so foliage texture is consistent & crisp
    const seeded = (n: number) => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };

    // Draw dense layered pine needles radiating along central stem + two side branchlets
    const branchlets = [
      { ox: 128, oy: 236, tx: 128, ty: 24, spread: 74, count: 120 },
      { ox: 126, oy: 190, tx: 52, ty: 88, spread: 48, count: 68 },
      { ox: 130, oy: 184, tx: 204, ty: 82, spread: 48, count: 68 },
      { ox: 127, oy: 130, tx: 66, ty: 52, spread: 36, count: 48 },
      { ox: 129, oy: 126, tx: 190, ty: 48, spread: 36, count: 48 },
    ];

    let seedIdx = 1;
    for (const br of branchlets) {
      const dx = br.tx - br.ox;
      const dy = br.ty - br.oy;
      const baseAngle = Math.atan2(dy, dx);

      for (let i = 0; i < br.count; i++) {
        const t = i / br.count;
        const px = br.ox + dx * t;
        const py = br.oy + dy * t;

        const side = i % 2 === 0 ? 1 : -1;
        const r1 = seeded(seedIdx++);
        const r2 = seeded(seedIdx++);
        const r3 = seeded(seedIdx++);

        // Taper needles toward branch tip
        const taper = 1.0 - t * 0.42;
        const needleLen = (26 + r1 * 34) * (br.spread / 68) * taper;
        const angle = baseAngle + side * (0.42 + r2 * 0.58) + (r3 - 0.5) * 0.16;

        const ex = px + Math.cos(angle) * needleLen;
        const ey = py + Math.sin(angle) * needleLen;

        // Rich pine gradient along each needle (deep forest base -> vibrant spruce -> subtle warm tip)
        const grad = ctx.createLinearGradient(px, py, ex, ey);
        if (r1 > 0.72) {
          grad.addColorStop(0, '#0d331a');
          grad.addColorStop(0.65, '#277a42');
          grad.addColorStop(1, '#58a664');
        } else if (r1 > 0.32) {
          grad.addColorStop(0, '#092813');
          grad.addColorStop(0.6, '#1b5f31');
          grad.addColorStop(1, '#368a4d');
        } else {
          grad.addColorStop(0, '#071f0f');
          grad.addColorStop(0.7, '#144b26');
          grad.addColorStop(1, '#266e3a');
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.0 + r2 * 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(
          (px + ex) * 0.5 + (r3 - 0.5) * 5,
          (py + ey) * 0.5 - 3,
          ex,
          ey
        );
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createButterflyWingTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    // Wing silhouette (right wing anchored along left edge x = 8)
    // Upper forewing + lower hindwing combined elegant monarch/swallowtail silhouette
    const drawWingPath = () => {
      ctx.beginPath();
      ctx.moveTo(8, 124);
      // Forewing upper sweep
      ctx.bezierCurveTo(38, 34, 152, 8, 232, 30);
      ctx.bezierCurveTo(250, 56, 244, 108, 198, 134);
      // Waist notch
      ctx.bezierCurveTo(175, 144, 184, 152, 206, 166);
      // Hindwing rounded lobe
      ctx.bezierCurveTo(222, 194, 192, 240, 134, 242);
      ctx.bezierCurveTo(72, 244, 24, 204, 8, 152);
      ctx.closePath();
    };

    ctx.save();
    drawWingPath();
    ctx.clip();

    // Base luminous golden gradient
    const baseGrad = ctx.createRadialGradient(26, 130, 8, 126, 128, 220);
    baseGrad.addColorStop(0.0, 'rgba(255, 252, 232, 0.98)');
    baseGrad.addColorStop(0.28, 'rgba(255, 224, 138, 0.92)');
    baseGrad.addColorStop(0.65, 'rgba(248, 178, 66, 0.82)');
    baseGrad.addColorStop(0.9, 'rgba(218, 134, 34, 0.88)');
    baseGrad.addColorStop(1.0, 'rgba(255, 234, 176, 0.95)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Shimmering wing veins
    ctx.strokeStyle = 'rgba(255, 248, 222, 0.88)';
    ctx.lineWidth = 2.2;
    const veins = [
      [10, 124, 92, 64, 218, 42],
      [10, 126, 106, 86, 226, 78],
      [10, 128, 114, 112, 204, 122],
      [10, 136, 98, 164, 198, 188],
      [10, 142, 82, 192, 150, 232],
      [10, 146, 54, 198, 92, 232],
    ];
    for (const [x0, y0, cx1, cy1, x1, y1] of veins) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, x1, y1);
      ctx.stroke();
    }

    // Subtle dark amber cell contrast near wing tips
    ctx.strokeStyle = 'rgba(136, 76, 14, 0.35)';
    ctx.lineWidth = 4.5;
    drawWingPath();
    ctx.stroke();

    // Glowing stardust speckles on wing outer margin
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 1.45 - 0.72;
      const rad = 148 + ((i * 37) % 58);
      const sx = 24 + Math.cos(ang) * rad;
      const sy = 132 + Math.sin(ang) * rad * 0.85;
      const sr = 1.4 + (i % 3) * 0.9;
      ctx.fillStyle = 'rgba(255, 252, 235, 0.92)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Outer luminous golden rim
    drawWingPath();
    ctx.strokeStyle = 'rgba(255, 245, 205, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFloorGlowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(72, 46, 24, 0.72)');
    grad.addColorStop(0.28, 'rgba(92, 54, 24, 0.45)');
    grad.addColorStop(0.6, 'rgba(42, 22, 12, 0.22)');
    grad.addColorStop(1.0, 'rgba(24, 12, 7, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHolidayRugTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Plush circular burgundy-cranberry rug base
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cx, cx - 10, 0, Math.PI * 2);
    ctx.clip();

    const baseGrad = ctx.createRadialGradient(cx, cx, 16, cx, cx, cx - 10);
    baseGrad.addColorStop(0.0, '#3a1414');
    baseGrad.addColorStop(0.62, '#4a1816');
    baseGrad.addColorStop(0.84, '#341110');
    baseGrad.addColorStop(1.0, '#220b0a');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle woven concentric rings & warm antique-gold trim
    const rings = [
      { r: cx - 22, w: 3.5, color: 'rgba(218, 174, 96, 0.48)' },
      { r: cx - 34, w: 1.5, color: 'rgba(255, 224, 158, 0.28)' },
      { r: cx - 64, w: 2.0, color: 'rgba(186, 138, 72, 0.24)' },
      { r: cx - 120, w: 1.5, color: 'rgba(186, 138, 72, 0.16)' },
    ];
    for (const ring of rings) {
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.w;
      ctx.beginPath();
      ctx.arc(cx, cx, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft woven fabric micro-grain
    for (let i = 0; i < 1800; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const rad = Math.sqrt(i / 1800) * (cx - 14);
      const rx = cx + Math.cos(a) * rad;
      const ry = cx + Math.sin(a) * rad;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 215, 165, 0.035)' : 'rgba(12, 4, 4, 0.08)';
      ctx.fillRect(rx, ry, 2, 2);
    }

    ctx.restore();

    // Soft feathered outer edge shadow
    const edgeGrad = ctx.createRadialGradient(cx, cx, cx - 22, cx, cx, cx - 4);
    edgeGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    edgeGrad.addColorStop(1.0, 'rgba(14, 7, 4, 0.75)');
    ctx.fillStyle = edgeGrad;
    ctx.beginPath();
    ctx.arc(cx, cx, cx - 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCurtainBackdropTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm candlelit mahogany-burgundy parlor backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0.0, '#180c09');
    bgGrad.addColorStop(0.45, '#2b130f');
    bgGrad.addColorStop(0.74, '#24120c');
    bgGrad.addColorStop(1.0, '#160b07');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Rich pleated velvet drapes in warm burgundy & amber-lit umber
    const pleats = 32;
    const pleatW = w / pleats;
    for (let i = 0; i < pleats; i++) {
      const x = i * pleatW;
      const g = ctx.createLinearGradient(x, 0, x + pleatW, 0);
      g.addColorStop(0.0, 'rgba(20, 8, 6, 0.88)');
      g.addColorStop(0.32, 'rgba(68, 25, 19, 0.72)');
      g.addColorStop(0.55, 'rgba(92, 37, 25, 0.78)');
      g.addColorStop(0.85, 'rgba(30, 12, 9, 0.88)');
      g.addColorStop(1.0, 'rgba(18, 7, 5, 0.92)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, pleatW + 1, h * 0.78);
    }

    // Warm dark walnut wainscoting paneling along lower wall
    const wainscotY = h * 0.76;
    const woodGrad = ctx.createLinearGradient(0, wainscotY, 0, h);
    woodGrad.addColorStop(0.0, '#3a1f12');
    woodGrad.addColorStop(0.08, '#29150c');
    woodGrad.addColorStop(1.0, '#160b07');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, wainscotY, w, h - wainscotY);

    // Trim molding line
    ctx.fillStyle = 'rgba(138, 88, 48, 0.35)';
    ctx.fillRect(0, wainscotY, w, 3);

    // Soft out-of-focus warm amber fairy/sconce bokeh halos across upper drapes
    const bokehCount = 22;
    for (let i = 0; i < bokehCount; i++) {
      const bx = ((i + 0.5) / bokehCount) * w + Math.sin(i * 3.1) * 14;
      const by = h * (0.22 + (i % 4) * 0.08 + Math.cos(i * 2.1) * 0.03);
      const br = 24 + (i % 3) * 14;
      const bGrad = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      bGrad.addColorStop(0.0, 'rgba(255, 206, 132, 0.22)');
      bGrad.addColorStop(0.45, 'rgba(245, 148, 68, 0.09)');
      bGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft cozy top-and-bottom vignette fade
    const vig = ctx.createLinearGradient(0, 0, 0, h);
    vig.addColorStop(0.0, 'rgba(18, 9, 6, 0.72)');
    vig.addColorStop(0.24, 'rgba(18, 9, 6, 0.0)');
    vig.addColorStop(0.82, 'rgba(18, 9, 6, 0.0)');
    vig.addColorStop(1.0, 'rgba(14, 7, 5, 0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

export function createGiftWrapTexture(
  baseHex: string,
  accentHex: string,
  goldFoilHex = '#f5d284'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle matte-velvet paper sheen gradient
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.08)');
    sheen.addColorStop(0.5, 'rgba(0, 0, 0, 0.04)');
    sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0.06)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    // Diagonal festive stripes & delicate gold foil pinstripes
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-Math.PI / 4);
    for (let x = -size; x <= size; x += 32) {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x, -size, 10, size * 2);

      ctx.fillStyle = goldFoilHex;
      ctx.globalAlpha = 0.48;
      ctx.fillRect(x + 12, -size, 2.2, size * 2);
    }
    ctx.restore();

    // Tiny foil starlight flecks scattered on wrapping paper
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = goldFoilHex;
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 73) % size);
      const sy = ((i * 137) % size);
      const r = (i % 3 === 0) ? 1.8 : 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createRedRibbonTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich crimson-ruby satin base with luminous center silk sheen
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#6e0713');
    grad.addColorStop(0.14, '#aa1125');
    grad.addColorStop(0.36, '#db1e35');
    grad.addColorStop(0.5, '#f03247');
    grad.addColorStop(0.64, '#d61b32');
    grad.addColorStop(0.86, '#a51023');
    grad.addColorStop(1.0, '#690611');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle diagonal satin weave micro-lines for crisp light catch
    ctx.strokeStyle = 'rgba(255, 196, 196, 0.08)';
    ctx.lineWidth = 1.5;
    for (let x = -h; x < w + h; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.55, h);
      ctx.stroke();
    }

    // Gleaming antique-gold piped borders along both top & bottom ribbon edges
    const drawGoldPiping = (yStart: number, height: number) => {
      const g = ctx.createLinearGradient(0, yStart, 0, yStart + height);
      g.addColorStop(0, '#9c6e26');
      g.addColorStop(0.5, '#ffe5a3');
      g.addColorStop(1, '#a97728');
      ctx.fillStyle = g;
      ctx.fillRect(0, yStart, w, height);
    };
    drawGoldPiping(2, 6);
    drawGoldPiping(h - 8, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

