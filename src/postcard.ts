// Story-size (1080×1920) postcard drawn on a canvas: blush card, rose script
// title, the date details, and a hand-drawn candlelit table with flowers.

export interface PostcardInfo {
  name: string; // her name, as typed
  yourName: string; // your name for the sign-off ("Sophia & …"); empty → "me"
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  food: string; // the food she picked ("Something else" for Other)
  foodPicked: string; // the raw choice: Italian, Steakhouse, Sushi, Mexican or Other
  restaurant: string;
}

export async function loadPostcardFonts(): Promise<void> {
  if (!document.fonts?.load) return;
  await Promise.all([
    document.fonts.load('130px "Great Vibes"'),
    document.fonts.load('80px "Parisienne"'),
    document.fonts.load('400 42px "Quicksand"'),
  ]).catch(() => undefined);
}

export function drawPostcard(info: PostcardInfo): HTMLCanvasElement {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  const fit = (text: string, max: number) => {
    let t = String(text);
    if (g.measureText(t).width <= max) return t;
    while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  };
  const typed = info.name.trim();
  const name = typed ? typed.charAt(0).toUpperCase() + typed.slice(1) : 'You';
  const [yy, mm, dd] = (info.date || '--').split('-');
  const dObj = info.date ? new Date(+yy, +mm - 1, +dd) : null;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const FOOD_LINES: Record<string, string> = {
    Italian: 'Italian dinner', Steakhouse: 'Steakhouse dinner', Sushi: 'Sushi night', Mexican: 'Mexican dinner',
  };
  const restaurant = info.restaurant.trim();
  const other = info.foodPicked === 'Other';
  const foodLine = restaurant
    ? (other ? 'Dinner' : info.food) + ' at ' + restaurant
    : FOOD_LINES[info.foodPicked] || (other ? '' : info.food) // no restaurant line unless she typed one;

  const BG = '#FFFBF7', INK = '#4A2430';
  const ROSE = '#B0174F', GOLD = '#F2C14E', LEAF = '#8DBF7B';
  const script = '"Great Vibes", "Brush Script MT", cursive';
  const thin = '"Quicksand", system-ui, sans-serif';

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#FFF1EC'); sky.addColorStop(0.55, '#FCE4EA'); sky.addColorStop(1, '#F7D3DE');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(560, 1250, 20, 560, 1250, 520);
  glow.addColorStop(0, 'rgba(255, 210, 130, 0.5)'); glow.addColorStop(1, 'rgba(255, 210, 130, 0)');
  g.fillStyle = glow; g.fillRect(0, 700, W, 1150);
  g.strokeStyle = INK; g.lineWidth = 3.5; g.lineCap = 'round'; g.lineJoin = 'round';

  const shape = (build: () => void, fill?: string | false) => {
    g.beginPath(); build();
    if (fill !== false) { g.fillStyle = fill || BG; g.fill(); }
    g.stroke();
  };
  const oval = (x: number, y: number, rx: number, ry: number, rot = 0, fill?: string | false) =>
    shape(() => g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2), fill);
  const sparkle = (x: number, y: number, r: number, fill: string) => shape(() => {
    g.moveTo(x, y - r);
    g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r);
    g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
  }, fill);

  // Type
  g.textBaseline = 'alphabetic';
  g.fillStyle = ROSE; g.textAlign = 'center'; g.font = '400 172px ' + script;
  g.fillText(fit("It's a Date", 960), 540, 470);
  g.fillStyle = '#6B3A48'; g.textAlign = 'right'; g.font = '400 42px ' + thin;
  g.fillText("Let's make it unforgettable", 930, 590);
  if (foodLine) g.fillText(fit(foodLine, 760), 930, 646);
  const dateLine = [dObj ? dObj.getDate() + ' ' + MONTHS[dObj.getMonth()] : '', info.time].filter(Boolean).join('  |  ');
  g.fillStyle = '#C2185B'; g.font = '400 80px ' + script;
  g.fillText(fit(dateLine + (dateLine ? '  |' : ''), 860), 930, 770);

  ([[190, 930, 44], [118, 1080, 24], [262, 1150, 16], [930, 960, 26], [962, 1150, 18], [96, 1560, 22], [988, 1600, 16]] as const)
    .forEach(([x, y, r], i) => sparkle(x, y, r, i % 3 === 2 ? '#F7A1B9' : GOLD));

  // Table with a draped cloth
  const TY = 1440;
  const hemY = (x: number) => TY + 300 + 36 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 540) / 362, 2)))
    + 10 * Math.abs(Math.sin((x - 178) / 724 * Math.PI * 9));
  shape(() => {
    g.moveTo(200, TY); g.quadraticCurveTo(186, TY + 160, 178, hemY(178));
    for (let x = 182; x <= 902; x += 4) g.lineTo(x, hemY(x));
    g.quadraticCurveTo(894, TY + 160, 880, TY);
  }, '#F6C6D3');
  [300, 420, 660, 780].forEach((fx) => {
    const y0 = TY + 80 * Math.sqrt(1 - Math.pow((fx - 540) / 340, 2));
    const dir = fx < 540 ? -1 : 1, ye = hemY(fx) - 6;
    shape(() => { g.moveTo(fx, y0 + 8); g.quadraticCurveTo(fx + dir * 10, (y0 + ye) / 2, fx + dir * 20, ye); }, false);
  });
  oval(540, TY, 340, 80, 0, '#FDE7EC');
  // Bow on the cloth
  const by = TY + 104;
  shape(() => { g.moveTo(540, by); g.quadraticCurveTo(520, by + 40, 508, by + 82); g.lineTo(522, by + 74); g.lineTo(530, by + 86); g.quadraticCurveTo(536, by + 40, 540, by); }, '#D81B4A');
  shape(() => { g.moveTo(540, by); g.quadraticCurveTo(560, by + 40, 572, by + 82); g.lineTo(558, by + 74); g.lineTo(550, by + 86); g.quadraticCurveTo(544, by + 40, 540, by); }, '#D81B4A');
  oval(508, by - 4, 32, 18, -0.35, '#E53958');
  oval(572, by - 4, 32, 18, 0.35, '#E53958');
  oval(540, by, 11, 11, 0, '#B0173F');

  // Candlesticks
  const candle = (x: number, base: number, stemH: number, candleH: number) => {
    oval(x, base, 20, 6, 0, '#E8B95A');
    shape(() => { g.rect(x - 4, base - stemH, 8, stemH - 5); }, '#E8B95A');
    oval(x, base - stemH * 0.5, 9, 4, 0, '#E8B95A');
    oval(x, base - stemH, 16, 5, 0, '#E8B95A');
    const top = base - stemH - candleH;
    shape(() => g.rect(x - 8, top, 16, candleH), '#FFF4DC');
    const fg = g.createRadialGradient(x, top - 26, 2, x, top - 26, 60);
    fg.addColorStop(0, 'rgba(255, 196, 90, 0.6)'); fg.addColorStop(1, 'rgba(255, 196, 90, 0)');
    g.fillStyle = fg; g.fillRect(x - 60, top - 86, 120, 120);
    shape(() => { g.moveTo(x, top); g.lineTo(x, top - 10); }, false);
    shape(() => { g.moveTo(x, top - 46); g.quadraticCurveTo(x + 13, top - 22, x, top - 10); g.quadraticCurveTo(x - 13, top - 22, x, top - 46); }, '#FFB23F');
  };
  candle(250, TY - 15, 70, 130);
  candle(642, TY - 28, 62, 150);
  candle(684, TY - 18, 50, 112);

  // Wine glasses
  const glass = (x: number, base: number) => {
    oval(x, base, 18, 5);
    shape(() => { g.moveTo(x, base - 4); g.lineTo(x, base - 60); }, false);
    shape(() => {
      g.moveTo(x - 24, base - 132);
      g.bezierCurveTo(x - 27, base - 82, x - 9, base - 62, x, base - 60);
      g.bezierCurveTo(x + 9, base - 62, x + 27, base - 82, x + 24, base - 132);
    }, '#F1F6F8');
    shape(() => {
      g.moveTo(x - 23, base - 98); g.quadraticCurveTo(x, base - 92, x + 23, base - 98);
      g.bezierCurveTo(x + 20, base - 72, x + 8, base - 62, x, base - 61);
      g.bezierCurveTo(x - 8, base - 62, x - 20, base - 72, x - 23, base - 98);
    }, '#A3123A');
    oval(x, base - 132, 24, 6, 0, false);
  };
  // One glass each, beside the two side plates.
  glass(388, TY + 4);
  glass(808, TY - 8);

  // Flowers: leaves first, then blooms, then the vase over them
  const leaf = (x: number, y: number, a: number, len: number) => {
    const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len;
    const nx = -Math.sin(a) * len * 0.32, ny = Math.cos(a) * len * 0.32;
    const mx = (x + tx) / 2, my = (y + ty) / 2;
    shape(() => { g.moveTo(x, y); g.quadraticCurveTo(mx + nx, my + ny, tx, ty); g.quadraticCurveTo(mx - nx, my - ny, x, y); }, LEAF);
    shape(() => { g.moveTo(x, y); g.lineTo(mx + (tx - mx) * 0.6, my + (ty - my) * 0.6); }, false);
  };
  ([[452, 1262, -2.7, 52], [628, 1258, -0.45, 52], [432, 1200, -2.9, 46], [650, 1192, -0.25, 46], [500, 1128, -1.95, 40], [604, 1118, -1.2, 40]] as const)
    .forEach(([x, y, a, l]) => leaf(x, y, a, l));
  const rose = (x: number, y: number, r: number, fill: string) => {
    oval(x, y, r, r * 0.9, 0, fill);
    g.beginPath();
    for (let t = 0; t <= 1.001; t += 0.02) {
      const ang = t * Math.PI * 2 * 2.4, rad = r * 0.72 * t;
      const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad * 0.88;
      if (t === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    g.beginPath(); g.arc(x, y + r * 0.15, r * 0.88, Math.PI * 0.18, Math.PI * 0.82); g.stroke();
  };
  const blossom = (x: number, y: number, r: number) => {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 - Math.PI / 2;
      oval(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, r * 0.55, a, '#FFFFFF');
    }
    oval(x, y, r * 0.38, r * 0.38, 0, GOLD);
  };
  ([[456, 1160, 10], [642, 1150, 10], [556, 1112, 9], [482, 1108, 8]] as const).forEach(([x, y, r]) => blossom(x, y, r));
  const roseColors = ['#F48FB1', '#E0344F', '#E0344F', '#F7B6C8', '#D81B4A', '#E0344F', '#F48FB1'];
  ([[520, 1166, 27], [592, 1162, 26], [462, 1216, 28], [620, 1212, 28], [540, 1214, 30], [500, 1262, 31], [580, 1258, 31]] as const)
    .forEach(([x, y, r], i) => rose(x, y, r, roseColors[i]));
  // Goblet vase
  oval(540, TY - 10, 28, 7, 0, '#BFDDE4');
  shape(() => g.rect(535, TY - 62, 10, 48), '#BFDDE4');
  oval(540, TY - 64, 13, 5, 0, '#BFDDE4');
  shape(() => {
    g.moveTo(526, TY - 68);
    g.bezierCurveTo(500, TY - 80, 486, TY - 118, 492, TY - 150);
    g.lineTo(588, TY - 150);
    g.bezierCurveTo(594, TY - 118, 580, TY - 80, 554, TY - 68);
    g.closePath();
  }, '#CFE6EC');
  oval(540, TY - 150, 48, 10, 0, '#E3F1F4');
  // Vines spilling over the rim
  shape(() => { g.moveTo(500, 1292); g.bezierCurveTo(462, 1310, 446, 1360, 456, 1426); }, false);
  shape(() => { g.moveTo(580, 1292); g.bezierCurveTo(618, 1310, 634, 1356, 626, 1412); }, false);
  ([[466, 1322, -2.5, 24], [452, 1372, -2.9, 24], [456, 1426, 1.9, 20], [614, 1322, -0.6, 24], [632, 1368, -0.2, 24], [626, 1412, 1.3, 20]] as const)
    .forEach(([x, y, a, l]) => leaf(x, y, a, l));

  // Plates and cutlery
  const plate = (x: number, y: number, rx: number, ry: number) => { oval(x, y, rx, ry, 0, '#FFFFFF'); oval(x, y, rx * 0.66, ry * 0.62, 0, '#F9E4EA'); };
  plate(300, TY + 32, 60, 16);
  plate(748, TY + 34, 60, 16);
  plate(540, TY + 52, 72, 18);
  shape(() => { g.moveTo(452, TY + 38); g.lineTo(448, TY + 72); }, false);
  shape(() => { g.moveTo(446, TY + 38); g.lineTo(446, TY + 48); g.moveTo(458, TY + 38); g.lineTo(458, TY + 48); g.moveTo(446, TY + 48); g.lineTo(458, TY + 48); }, false);
  shape(() => { g.moveTo(628, TY + 36); g.quadraticCurveTo(638, TY + 48, 632, TY + 56); g.lineTo(634, TY + 72); }, false);

  // Sign-off
  // Parisienne for the names: clearer capitals and "&" than Great Vibes.
  g.textAlign = 'center'; g.fillStyle = ROSE; g.font = '400 72px "Parisienne", ' + script;
  g.fillText(fit(name + ' & ' + (info.yourName.trim() || 'me'), 900), 540, 1880);
  return c;
}
