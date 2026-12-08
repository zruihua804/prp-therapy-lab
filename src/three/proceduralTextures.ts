import * as THREE from 'three';

export function createGlowSpriteTexture(innerColor = '#fff7d6', midColor = '#fbbf24'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.18)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFibrousTexture(
  baseHex = '#e6ddd3',
  fiberHex = '#ffffff',
  stripeCount = 42,
  roughnessNoise = 0.08
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < stripeCount; i++) {
    const y = (i / stripeCount) * h;
    ctx.strokeStyle = fiberHex;
    ctx.globalAlpha = 0.12 + (i % 3) * 0.09;
    ctx.lineWidth = 1.2 + (i % 2) * 0.9;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) {
      const wave = Math.sin((x / w) * Math.PI * 2 + i * 0.7) * 2.1;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  ctx.globalAlpha = roughnessNoise;
  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * w;
    const y = (Math.sin(i * 78.233) * 0.5 + 0.5) * h;
    ctx.fillStyle = i % 2 === 0 ? '#000000' : '#ffffff';
    ctx.fillRect(x, y, 2, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e5dccb';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 19.31) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 43.77) * 0.5 + 0.5) * size;
    const r = 0.8 + (i % 4) * 0.7;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(170,152,126,0.18)' : 'rgba(255,250,240,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createUltrasoundBeamTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
  grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.25)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.lineWidth = 1;
  for (let y = 12; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 24; x < w; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNaturalMuscleTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, '#f4efe8');
  grad.addColorStop(0.11, '#ebe2d7');
  grad.addColorStop(0.22, '#ebb9aa');
  grad.addColorStop(0.35, '#e28875');
  grad.addColorStop(0.5, '#d97864');
  grad.addColorStop(0.65, '#e28875');
  grad.addColorStop(0.78, '#ebb9aa');
  grad.addColorStop(0.89, '#ebe2d7');
  grad.addColorStop(1.0, '#f4efe8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255, 245, 238, 0.28)' : 'rgba(155, 62, 46, 0.14)';
    ctx.fillRect(34, y, 188, 1);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let y = 0; y < h; y += 5) {
    ctx.fillRect(0, y, 42, 1);
    ctx.fillRect(214, y, 42, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScarTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e5e3de';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 110; i++) {
    const x1 = ((Math.sin(i * 12.7) * 0.5 + 0.5) * size) | 0;
    const y1 = ((Math.cos(i * 31.3) * 0.5 + 0.5) * size) | 0;
    const x2 = x1 + Math.sin(i * 5.1) * 32;
    const y2 = y1 + Math.cos(i * 7.3) * 24;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 243, 239, 0.65)' : 'rgba(200, 196, 187, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSupraspinatusTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0.0, '#e39a89');
  baseGrad.addColorStop(0.54, '#db806c');
  baseGrad.addColorStop(0.66, '#e8bfb2');
  baseGrad.addColorStop(0.75, '#f2ede5');
  baseGrad.addColorStop(1.0, '#f7f4ee');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Bipennate chevron muscle striations converging onto central intramuscular raphe
  for (let i = 0; i < 64; i++) {
    const yNorm = i / 63;
    const y = yNorm * h;
    const distFromMid = yNorm - 0.5;
    const mtjX = w * (0.66 + 0.08 * Math.cos(distFromMid * Math.PI * 2.2));
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 244, 238, 0.24)' : 'rgba(155, 62, 46, 0.16)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(mtjX, h * 0.5 + distFromMid * h * 0.35);
    ctx.stroke();
  }

  // Central pale intramuscular tendon raphe transitioning to broad tendon sheet
  const rapheGrad = ctx.createLinearGradient(w * 0.18, 0, w * 0.78, 0);
  rapheGrad.addColorStop(0.0, 'rgba(245, 240, 232, 0.0)');
  rapheGrad.addColorStop(0.5, 'rgba(245, 240, 232, 0.45)');
  rapheGrad.addColorStop(1.0, 'rgba(245, 240, 232, 0.92)');
  ctx.fillStyle = rapheGrad;
  ctx.fillRect(w * 0.18, h * 0.44, w * 0.6, h * 0.12);

  // Dense parallel longitudinal collagen fibers across lateral broad tendon sheet
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(195, 184, 168, 0.28)';
    ctx.fillRect(w * 0.65, y, w * 0.35, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTornBedTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9f232b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const y = ((Math.sin(i * 19.7) * 0.5 + 0.5) * size) | 0;
    const xStart = ((Math.cos(i * 7.3) * 0.5 + 0.5) * size * 0.4) | 0;
    const len = 36 + (i % 5) * 22;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(248, 228, 224, 0.52)' : 'rgba(120, 16, 24, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.quadraticCurveTo(xStart + len * 0.5, y + Math.sin(i) * 5, xStart + len, y + Math.cos(i) * 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
