// Draw once per resize. Keep the skyline and lit windows stable across resizes.
export function drawCity(canvas: HTMLCanvasElement, night: boolean) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const cell = width < 640 ? 3 : 4;
  const w = canvas.width = Math.round(width / cell);
  const h = canvas.height = Math.round(height / cell);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  function box(x: number, y: number, dx: number, dy: number, color: string) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(dx), Math.round(dy));
  }
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = ctx.createLinearGradient(0, 0, 0, h * .82);
  sky.addColorStop(0, night ? '#2c2824' : '#f9f4e9');
  sky.addColorStop(.42, night ? '#474159' : '#d4b6a0');
  sky.addColorStop(.8, night ? '#9f6670' : '#dc8d6e');
  sky.addColorStop(1, '#f7bb83');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  if (night) {
    for (let i = 0; i < w / 4; i++) {
      const x = random() * w, y = (.12 + random() * .47) * h;
      box(x, y, 1, 1, i % 5 ? '#918096' : '#e3cca6');
      if (i % 13 === 0) {
        box(x - 1, y, 3, 1, '#c8ad9c');
        box(x, y - 1, 1, 3, '#f3d5ae');
      }
    }
  }
  const radius = Math.round(h * .075);
  // Soft stepped halo gives the moon depth against the dithered stars.
  ctx.save();
  ctx.fillStyle = night ? '#ffdfa4' : '#fff2db';
  ctx.globalAlpha = night ? .06 : .12;
  ctx.beginPath(); ctx.arc(.82 * w, .23 * h, radius * 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = night ? .1 : .18;
  ctx.beginPath(); ctx.arc(.82 * w, .23 * h, radius * 1.45, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (let y = -radius; y <= radius; y++) {
    const r = Math.round(Math.sqrt(radius ** 2 - y ** 2));
    box(.82 * w - r, .23 * h + y, r * 2 + 1, 1, '#ffdfa4');
  }
  ctx.fillStyle = night ? '#efd6ac' : '#fff2db';
  ctx.font = `600 ${Math.min(h * .46, w * .19)}px Poppins, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('LizLiz', w * .5, h * .56);

  // Stepped roofs leave the centre open around the lettering.
  const layers = night ? ['#765668', '#4a4055', '#302c3c'] : ['#bb7969', '#855559', '#523b46'];
  for (const [layer, color] of layers.entries()) {
    let x = -3;
    while (x < w) {
      const span = Math.floor(6 + random() * 11 + layer * 3);
      const edge = Math.abs((x + span / 2) / w - .5) * 2;
      const top = Math.round(h * (.56 + layer * .115 + random() * .16 - edge ** 3 * .33));
      box(x, top, span + 1, h - top, color);
      box(x + 2, top - 2, span / 2, 2, color);
      if (random() > .62) {
        box(x + 3, top - 7, 1, 6, color);
        box(x + 3, top - 8, 1, 1, '#e59075');
      }
      for (let y = top + 2; y < h; y += 4) {
        for (let col = x + 2; col < x + span - 2; col += 4) {
          if (random() < .27) box(col, y, 2, 2, random() < .5 ? '#d88e68' : '#ebbe87');
        }
      }
      x += span + 1;
    }
  }
  const rail = Math.round(.9 * h);
  const iron = '#252431';
  box(0, rail, w, 3, iron);
  for (let x = 4; x < w; x += 25) box(x, rail, 3, h - rail, iron);
  for (let i = 0; i < 3; i++) {
    const x = Math.round(w * .39) + i * 24;
    box(x, rail - 6, 23, 6, '#cb654e');
    box(x + 1, rail - 7, 21, 1, '#dac2a8');
    for (let j = 0; j < 5; j++) box(x + 2 + j * 4, rail - 5, 3, 3, '#f6d297');
    box(x, rail - 1, 23, 1, iron);
  }
}
