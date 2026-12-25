import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  terrainDetail: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(): ProceduralTextureSet {
  // 1. Subtle organic grass/soil detail + bump map (multiplies vertexColors)
  const [tCanvas, tCtx] = makeCanvas(256);
  tCtx.fillStyle = '#e8ece6';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 205 + Math.floor(Math.random() * 48);
    tCtx.fillStyle = `rgb(${v}, ${Math.min(255, v + 6)}, ${v - 4})`;
    tCtx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const terrainDetail = finalizeTexture(tCanvas, 18, 18);

  const [tbCanvas, tbCtx] = makeCanvas(256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const v = 90 + Math.floor(Math.random() * 90);
    tbCtx.fillStyle = `rgb(${v},${v},${v})`;
    tbCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const terrainBump = finalizeTexture(tbCanvas, 20, 20);
  terrainBump.colorSpace = THREE.NoColorSpace;

  // 2. Stucco/brick building wall texture
  const [wCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#ece9e1';
  wCtx.fillRect(0, 0, 256, 256);
  wCtx.strokeStyle = 'rgba(120,113,108,0.16)';
  wCtx.lineWidth = 2;
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.lineTo(256, y);
    wCtx.stroke();
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = 0; col < 8; col++) {
      const x = col * 32 + offset;
      wCtx.beginPath();
      wCtx.moveTo(x, y);
      wCtx.lineTo(x, y + 16);
      wCtx.stroke();
    }
  }
  for (let i = 0; i < 900; i++) {
    wCtx.fillStyle = `rgba(90,82,70,${Math.random() * 0.08})`;
    wCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const wall = finalizeTexture(wCanvas, 2, 1.5);

  // 3. Shingle roof texture
  const [rCanvas, rCtx] = makeCanvas(256);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    rCtx.fillStyle = row % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    rCtx.fillRect(0, y, 256, 16);
    rCtx.strokeStyle = 'rgba(0,0,0,0.18)';
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(256, y);
    rCtx.stroke();
  }
  const roof = finalizeTexture(rCanvas, 3, 2);

  // 4. Wood plank crate texture
  const [woodC, woodCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#b47b3a';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const y = i * 42;
    woodCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    woodCtx.fillRect(0, y, 256, 40);
    woodCtx.fillStyle = 'rgba(50,30,10,0.35)';
    woodCtx.fillRect(0, y + 40, 256, 2);
  }
  woodCtx.strokeStyle = '#6b4218';
  woodCtx.lineWidth = 14;
  woodCtx.strokeRect(7, 7, 242, 242);
  woodCtx.beginPath();
  woodCtx.moveTo(14, 14);
  woodCtx.lineTo(242, 242);
  woodCtx.stroke();
  const wood = finalizeTexture(woodC, 1, 1);

  // 5. Granite rock texture
  const [rkC, rkCtx] = makeCanvas(256);
  rkCtx.fillStyle = '#7b8794';
  rkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const shade = 85 + Math.floor(Math.random() * 90);
    rkCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
    rkCtx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 5, 3 + Math.random() * 4);
  }
  const rock = finalizeTexture(rkC, 2, 2);

  // 6. Tree bark texture
  const [bkC, bkCtx] = makeCanvas(128);
  bkCtx.fillStyle = '#5b3a22';
  bkCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 120; i++) {
    bkCtx.fillStyle = i % 2 === 0 ? 'rgba(30,18,10,0.35)' : 'rgba(130,90,55,0.2)';
    bkCtx.fillRect(Math.random() * 128, 0, 2 + Math.random() * 3, 128);
  }
  const bark = finalizeTexture(bkC, 2, 2);

  return {
    terrainDetail,
    terrainBump,
    wall,
    roof,
    wood,
    rock,
    bark,
    dispose: () => {
      terrainDetail.dispose();
      terrainBump.dispose();
      wall.dispose();
      roof.dispose();
      wood.dispose();
      rock.dispose();
      bark.dispose();
    },
  };
}
