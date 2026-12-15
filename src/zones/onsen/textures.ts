import * as THREE from 'three';

function finalizeColorTexture(tex: THREE.CanvasTexture, maxAnisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSteamTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  grad.addColorStop(0.45, 'rgba(255, 253, 248, 0.55)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return finalizeColorTexture(new THREE.CanvasTexture(c), maxAnisotropy);
}

export function createHeartTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#FF6B9A';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 52);
  ctx.bezierCurveTo(10, 38, 6, 22, 18, 14);
  ctx.bezierCurveTo(25, 9, 32, 16, 32, 21);
  ctx.bezierCurveTo(32, 16, 39, 9, 46, 14);
  ctx.bezierCurveTo(58, 22, 54, 38, 32, 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  return finalizeColorTexture(new THREE.CanvasTexture(c), maxAnisotropy);
}

export function createStarTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1)');
  grad.addColorStop(0.4, 'rgba(255, 245, 200, 0.6)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return finalizeColorTexture(new THREE.CanvasTexture(c), maxAnisotropy);
}

export function createTatamiTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#DFD098';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(180, 162, 102, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#5B744B';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 244, 256, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return finalizeColorTexture(tex, maxAnisotropy);
}

export function createWoodGridTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#EAD5B2';
  ctx.fillRect(0, 0, 512, 512);
  const step = 512 / 12;
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      const shade = (i + j) % 2 === 0 ? '#EEDBB9' : '#E5CEA8';
      ctx.fillStyle = shade;
      ctx.fillRect(i * step + 1, j * step + 1, step - 2, step - 2);
      ctx.strokeStyle = 'rgba(165, 128, 86, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(i * step, j * step, step, step);
    }
  }
  return finalizeColorTexture(new THREE.CanvasTexture(c), maxAnisotropy);
}

export function createPopupTexture(
  text: string,
  bgColor: string,
  textColor: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 88;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 88);
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = '#5A3E2B';
  ctx.lineWidth = 6;
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(28 + r, 14);
  ctx.lineTo(228 - r, 14);
  ctx.quadraticCurveTo(228, 14, 228, 14 + r);
  ctx.lineTo(228, 74 - r);
  ctx.quadraticCurveTo(228, 74, 228 - r, 74);
  ctx.lineTo(28 + r, 74);
  ctx.quadraticCurveTo(28, 74, 28, 74 - r);
  ctx.lineTo(28, 14 + r);
  ctx.quadraticCurveTo(28, 14, 28 + r, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = "900 30px 'M PLUS Rounded 1c', 'Nunito', 'PingFang TC', 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 45);

  return finalizeColorTexture(new THREE.CanvasTexture(c), maxAnisotropy);
}

export function createNorenTexture(char: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 288;
  const ctx = c.getContext('2d')!;

  // Warm terracotta-coral noren fabric base
  ctx.fillStyle = '#E67E66';
  ctx.fillRect(0, 0, 256, 288);

  // Subtle woven linen grain
  ctx.strokeStyle = 'rgba(255, 245, 232, 0.08)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 288; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Top hanging hem seam
  ctx.fillStyle = '#D26B54';
  ctx.fillRect(0, 0, 256, 32);
  ctx.strokeStyle = 'rgba(90, 62, 43, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.lineTo(256, 32);
  ctx.stroke();

  // Traditional cream crest circle behind character
  ctx.fillStyle = 'rgba(255, 250, 240, 0.92)';
  ctx.beginPath();
  ctx.arc(128, 162, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#D26B54';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 162, 66, 0, Math.PI * 2);
  ctx.stroke();

  // Bold storybook kanji/character
  ctx.fillStyle = '#5A3E2B';
  ctx.font = "900 102px 'M PLUS Rounded 1c', 'PingFang TC', 'Microsoft JhengHei', serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 128, 166);

  return finalizeColorTexture(new THREE.CanvasTexture(c), maxAnisotropy);
}

