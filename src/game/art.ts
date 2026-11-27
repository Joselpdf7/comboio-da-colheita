import type Phaser from 'phaser';

export const WORLD_W = 640;
export const WORLD_H = 840;
export const TILE = 40;
export const FIELD_X = 80;
export const FIELD_Y = 92;

type Context = CanvasRenderingContext2D;

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function rounded(c: Context, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function ellipse(c: Context, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, rotation = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function texture(scene: Phaser.Scene, key: string, width: number, height: number, draw: (c: Context) => void): void {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Não foi possível preparar a arte do jogo.');
  c.scale(2, 2);
  draw(c);
  scene.textures.addCanvas(key, canvas);
}

function tree(c: Context, x: number, y: number, radius: number, random: () => number): void {
  ellipse(c, x + radius * 0.5, y + radius * 0.6, radius * 1.05, radius * 0.7, '#233b2730', 0.6);
  c.save();
  c.shadowColor = '#1c321d66';
  c.shadowBlur = 5;
  c.shadowOffsetY = 3;
  ellipse(c, x, y, radius, radius * 0.9, '#375136');
  c.restore();
  for (let i = 0; i < 22; i++) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * radius * 0.78;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const palette = dx + dy < 0 ? ['#6e8150', '#82935a', '#657d44'] : ['#45643c', '#516e40', '#5d7645'];
    ellipse(c, x + dx, y + dy, radius * (0.18 + random() * 0.2), radius * 0.24, palette[i % 3]);
  }
  ellipse(c, x - radius * 0.25, y - radius * 0.3, radius * 0.18, radius * 0.12, '#adb77a66');
}

function fence(c: Context, x: number, y: number, horizontal: boolean, length: number): void {
  c.strokeStyle = '#4e523d66';
  c.lineWidth = 1;
  for (const offset of [0, 3]) {
    c.beginPath();
    c.moveTo(x + (horizontal ? 0 : offset), y + (horizontal ? offset : 0));
    c.lineTo(x + (horizontal ? length : offset), y + (horizontal ? offset : length));
    c.stroke();
  }
  for (let n = 0; n <= length; n += 30) {
    const px = x + (horizontal ? n : 0);
    const py = y + (horizontal ? 0 : n);
    rounded(c, px + 2, py + 2, 4, 7, 1, '#38442c33');
    rounded(c, px, py - 2, 3, 6, 1, '#b8a67c');
    rounded(c, px, py - 2, 3, 2, 1, '#e7d7a8');
  }
}

function silo(c: Context, x: number, y: number, radius: number): void {
  ellipse(c, x + 12, y + 15, radius * 1.15, radius * 0.95, '#26362b32', 0.5);
  ellipse(c, x, y + 6, radius, radius, '#858e85');
  const roof = c.createRadialGradient(x - radius * 0.4, y - radius * 0.4, 1, x, y, radius);
  roof.addColorStop(0, '#f4ead2');
  roof.addColorStop(0.45, '#c7c9b8');
  roof.addColorStop(1, '#879789');
  ellipse(c, x, y, radius, radius, roof);
  c.strokeStyle = '#6c817659';
  c.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * (radius - 1), y + Math.sin(a) * (radius - 1));
    c.stroke();
  }
  ellipse(c, x - 1, y - 1, 4, 4, '#e1ddc6');
  c.strokeStyle = '#f5eace8c';
  c.beginPath();
  c.arc(x, y, radius - 2, Math.PI * 0.75, Math.PI * 1.75);
  c.stroke();
}

function drawWorld(c: Context): void {
  const random = seeded(403);
  const ground = c.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  ground.addColorStop(0, '#b6bb81');
  ground.addColorStop(0.6, '#929d65');
  ground.addColorStop(1, '#b4b881');
  c.fillStyle = ground;
  c.fillRect(0, 0, WORLD_W, WORLD_H);

  for (let i = 0; i < 4200; i++) {
    const x = random() * WORLD_W;
    const y = random() * WORLD_H;
    c.fillStyle = i % 2 ? '#f5e2a019' : '#4f683318';
    c.fillRect(x, y, 1 + random() * 3, 1 + random() * 3);
  }

  c.save();
  c.shadowColor = '#38452b38';
  c.shadowBlur = 16;
  c.shadowOffsetY = 8;
  rounded(c, 69, 80, 502, 665, 12, '#c9a375');
  c.restore();
  rounded(c, 75, 86, 490, 651, 6, '#a87c50');
  rounded(c, FIELD_X, FIELD_Y, 480, 640, 2, '#aa7849');
  for (let x = FIELD_X + 3; x < FIELD_X + 480; x += 10) {
    c.fillStyle = '#5e482921';
    c.fillRect(x, FIELD_Y, 2, 560);
    c.fillStyle = '#e7c28436';
    c.fillRect(x + 3, FIELD_Y, 1, 560);
  }
  for (let i = 0; i < 2400; i++) {
    const x = FIELD_X + random() * 480;
    const y = FIELD_Y + random() * 560;
    c.fillStyle = i % 3 ? '#e1bc7c55' : '#68513125';
    c.fillRect(x, y, 1 + random() * 3, 1);
  }

  // A continuous headland connects both sides of the delivery bay.
  rounded(c, FIELD_X, FIELD_Y + 560, 480, 80, 1, '#c29d71');
  c.fillStyle = '#e3c49677';
  c.fillRect(80, 678, 480, 3);
  c.fillRect(80, 710, 480, 3);
  rounded(c, 280, 692, 80, 40, 4, '#d0b681');
  c.strokeStyle = '#f7e2a0';
  c.lineWidth = 2;
  c.setLineDash([5, 5]);
  c.strokeRect(284, 696, 72, 32);
  c.setLineDash([]);
  for (let y = 703; y < 724; y += 9) {
    c.strokeStyle = '#6d714b';
    c.beginPath();
    c.moveTo(307, y); c.lineTo(320, y + 5); c.lineTo(333, y); c.stroke();
  }

  // Gravel yard and miniature farm buildings.
  rounded(c, 154, 748, 395, 70, 23, '#bca37c');
  for (let i = 0; i < 180; i++) {
    ellipse(c, 176 + random() * 345, 756 + random() * 54, 1, 0.7, '#e8d3aa77');
  }
  rounded(c, 295, 730, 50, 60, 4, '#bca37c');
  silo(c, 259, 786, 27);
  silo(c, 322, 790, 32);
  rounded(c, 380, 764, 100, 46, 3, '#41563833');
  rounded(c, 372, 756, 100, 46, 3, '#e6d4b1');
  rounded(c, 370, 754, 104, 24, 2, '#a35839');
  rounded(c, 370, 778, 104, 24, 2, '#7e4734');
  for (let x = 375; x < 471; x += 6) {
    c.fillStyle = '#e5a57833';
    c.fillRect(x, 756, 1, 43);
  }
  c.fillStyle = '#c77a52'; c.fillRect(370, 776, 104, 3);

  fence(c, 63, 90, false, 630);
  fence(c, 578, 90, false, 630);
  fence(c, 80, 67, true, 480);
  for (let i = 0; i < 12; i++) {
    tree(c, 12 + random() * 36, 25 + i * 66 + random() * 20, 15 + random() * 13, random);
    tree(c, 604 + random() * 24, 15 + i * 69, 17 + random() * 14, random);
  }
  for (let i = 0; i < 8; i++) tree(c, 60 + i * 78, 7 + random() * 18, 15 + random() * 15, random);
  tree(c, 104, 790, 29, random);
  tree(c, 140, 820, 24, random);
  tree(c, 546, 788, 25, random);

  c.save();
  c.translate(122, 48);
  c.rotate(-0.035);
  rounded(c, -3, -11, 117, 25, 3, '#4c523c25');
  rounded(c, -6, -14, 117, 25, 3, '#efe3bf');
  c.font = 'bold 9px sans-serif';
  c.fillStyle = '#5e634b';
  c.textAlign = 'center';
  c.fillText('FAZENDA BOA VISTA', 52, 2);
  c.restore();

  // Warm directional light keeps all objects in the same small world.
  const light = c.createLinearGradient(0, 0, 640, 840);
  light.addColorStop(0, '#ffe6a21c');
  light.addColorStop(0.55, '#ffe6a200');
  light.addColorStop(1, '#263d2612');
  c.fillStyle = light; c.fillRect(0, 0, 640, 840);
}

function drawCrop(c: Context, variant: number): void {
  const random = seeded(variant + 15);
  c.fillStyle = '#a98847';
  c.fillRect(0, 0, 40, 40);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 4 + col * 10 + random() * 2;
      const y = 4 + row * 10 + random() * 3;
      ellipse(c, x + 2, y + 3, 4, 4, '#66552c55');
      const color = ['#d6b85e', '#cba751', '#dfc475', '#bea04e'][(row + col + variant) % 4];
      ellipse(c, x, y, 4.8, 4.5, color);
      ellipse(c, x - 1.5, y - 1.5, 2.3, 1.8, '#f5d88b88');
      c.fillStyle = '#f8dda288';
      c.fillRect(x - 1, y - 2, 1, 3);
    }
  }
}

function drawHarvester(c: Context): void {
  // Machine points up. Shadows are separate sprites so rotation stays consistent.
  for (const x of [13, 43]) {
    rounded(c, x, 27, 9, 22, 3, '#29322b');
    rounded(c, x + 1, 29, 7, 18, 2, '#3d4033');
    for (let y = 30; y < 46; y += 4) { c.fillStyle = '#656552'; c.fillRect(x, y, 9, 1); }
    rounded(c, x + 1, 57, 7, 13, 2, '#29322b');
  }
  rounded(c, 20, 23, 24, 47, 5, '#365745');
  const green = c.createLinearGradient(20, 20, 45, 66);
  green.addColorStop(0, '#98b36b'); green.addColorStop(0.45, '#6f914f'); green.addColorStop(1, '#42683f');
  c.fillStyle = green; c.fillRect(21, 25, 22, 40);
  rounded(c, 22, 24, 20, 16, 3, '#e4d69c');
  rounded(c, 24, 25, 16, 11, 2, '#314a46');
  c.fillStyle = '#9fc3b399'; c.fillRect(25, 26, 5, 8);
  rounded(c, 24, 44, 16, 15, 2, '#3f5e35');
  rounded(c, 26, 46, 12, 10, 1, '#d7b55c');
  c.fillStyle = '#ebcd7e'; c.fillRect(27, 47, 10, 2);
  rounded(c, 23, 60, 18, 6, 2, '#8da160');
  c.fillStyle = '#f6e7b9'; c.fillRect(24, 61, 12, 1);
  rounded(c, 5, 12, 54, 12, 3, '#414b33');
  rounded(c, 5, 12, 54, 4, 1, '#a9b66d');
  c.fillStyle = '#233e31'; c.fillRect(7, 20, 50, 3);
  for (let x = 8; x < 59; x += 5) {
    rounded(c, x, 9, 2, 18, 0.5, '#d9ce85');
  }
  rounded(c, 41, 42, 14, 4, 1, '#b6bf7b');
  rounded(c, 51, 44, 4, 9, 1, '#789454');
  ellipse(c, 40, 22, 2, 2, '#e9aa45');
}

function drawTrailer(c: Context): void {
  rounded(c, 29, 1, 5, 10, 1, '#a8aa80');
  for (const x of [9, 48]) {
    rounded(c, x, 19, 7, 14, 2, '#30392c');
    rounded(c, x, 40, 7, 14, 2, '#30392c');
  }
  rounded(c, 14, 9, 35, 49, 4, '#425d40');
  rounded(c, 16, 10, 31, 45, 3, '#87a25e');
  rounded(c, 19, 14, 25, 36, 2, '#d0ad5a');
  const random = seeded(99);
  for (let i = 0; i < 80; i++) ellipse(c, 21 + random() * 21, 16 + random() * 32, 1.5, 1, i % 2 ? '#edce83' : '#b29449');
  c.fillStyle = '#bac685'; c.fillRect(17, 11, 2, 41); c.fillRect(17, 11, 29, 2);
  c.fillStyle = '#526e42'; c.fillRect(44, 13, 2, 40);
  for (const y of [21, 34, 46]) { c.fillStyle = '#45633b'; c.fillRect(14, y, 3, 3); c.fillRect(46, y, 3, 3); }
}

export function createArt(scene: Phaser.Scene): void {
  texture(scene, 'world', WORLD_W, WORLD_H, drawWorld);
  for (let i = 0; i < 6; i++) texture(scene, `crop-${i}`, TILE, TILE, (c) => drawCrop(c, i));
  texture(scene, 'harvester', 64, 80, drawHarvester);
  texture(scene, 'trailer', 64, 64, drawTrailer);
  texture(scene, 'dust', 24, 24, (c) => {
    const g = c.createRadialGradient(12, 12, 1, 12, 12, 12);
    g.addColorStop(0, '#f4d9a6aa'); g.addColorStop(1, '#f4d9a600');
    c.fillStyle = g; c.fillRect(0, 0, 24, 24);
  });
  texture(scene, 'grain', 8, 8, (c) => ellipse(c, 4, 4, 2.4, 1.8, '#f8d47c', -0.6));
}
