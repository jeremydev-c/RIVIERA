// The "I'm going" card maker. Everything is drawn in the browser: names and photos never leave the device.
(() => {
  const canvas = document.getElementById('inviteCanvas');
  const ctx = canvas.getContext('2d');
  const form = document.getElementById('inviteForm');
  const message = form.querySelector('.form-msg');
  const saveButton = document.getElementById('inviteSave');
  const videoButton = document.getElementById('inviteVideo');
  const captionButton = document.getElementById('inviteCaption');
  const photoTools = document.getElementById('invitePhotoTools');
  const photoInput = document.getElementById('invitePhoto');
  const photoLabel = document.getElementById('invitePhotoLabel');
  const zoomInput = document.getElementById('inviteZoom');
  const designButtons = [...document.querySelectorAll('#inviteDesigns button')];

  const W = 1080;
  const HEIGHTS = { story: 1920, post: 1350 };
  const DOORS = Date.parse('2026-12-04T18:00:00+03:00');
  const CLOSE = Date.parse('2026-12-05T00:00:00+03:00');
  const VIBES = ['IS GOING TO', 'IS PULLING UP TO', 'WILL BE AT', 'IS READY FOR'];
  const FIRST_PERSON = ["I'm going to", "I'm pulling up to", "I'll be at", "I'm ready for"];
  const SERIF = 'Bodoni, Georgia, serif';
  const SANS = 'Jost, system-ui, sans-serif';
  const INK = '#0b0906';
  const GOLD = '#e9c874';
  const PALE = '#fbeebc';
  const DEEP = '#8a6420';
  const BROWN = '#6b4d16';
  const PLACEHOLDER = 'Your name';
  const INTRO_MS = 2400;
  const VIDEO_MS = 6000;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = { design: 'sunset', format: 'story', name: '', vibe: 0, photo: null, zoom: 1, panX: 0, panY: 0 };

  // ---- Drawing helpers -------------------------------------------------------

  const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
  const ease = (v) => 1 - (1 - clamp01(v)) ** 3;
  const span = (t, from, to) => ease((t - from) / (to - from));
  const font = (style, size, family) => `${style} ${Math.round(size)}px ${family}`;

  const fit = (c, text, style, family, size, maxWidth, min = 40) => {
    let s = size;
    c.font = font(style, s, family);
    while (c.measureText(text).width > maxWidth && s > min) {
      s -= 2;
      c.font = font(style, s, family);
    }
    return s;
  };

  // Hand-spaced capitals, because canvas letter spacing is not available everywhere.
  const spaced = (c, text, x, y, spacing, align = 'center', draw = (ch, cx) => c.fillText(ch, cx, y)) => {
    const chars = [...text];
    const widths = chars.map((ch) => c.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const before = c.textAlign;
    c.textAlign = 'left';
    chars.forEach((ch, i) => {
      draw(ch, cx);
      cx += widths[i] + spacing;
    });
    c.textAlign = before;
    return total;
  };

  // Bodoni's hairlines vanish at this scale, so a fine outline keeps them visible.
  const heavy = (c, text, x, y, weight) => {
    c.lineWidth = weight;
    c.strokeStyle = c.fillStyle;
    c.lineJoin = 'round';
    c.strokeText(text, x, y);
    c.fillText(text, x, y);
  };

  const roundRect = (c, x, y, w, h, r) => {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };

  const paleFoil = (c, x0 = 90, x1 = 990) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    [[0, '#e9c874'], [0.3, '#fff6d6'], [0.52, '#f0d48a'], [0.74, '#fff6d6'], [1, '#e3bd66']].forEach(([at, col]) => g.addColorStop(at, col));
    return g;
  };

  const shownName = () => state.name || PLACEHOLDER;
  const nameAlpha = () => (state.name ? 1 : 0.45);

  const dayIndex = (ms) => Math.floor((ms + 3 * 3600e3) / 86400e3); // Nairobi calendar days
  const countdown = () => {
    const now = Date.now();
    if (now >= CLOSE) return { label: 'SEE YOU AT THE NEXT ONE' };
    if (now >= DOORS) return { label: 'TONIGHT' };
    const days = dayIndex(DOORS) - dayIndex(now);
    if (days <= 0) return { label: 'TONIGHT', days: 0 };
    if (days === 1) return { label: 'TOMORROW NIGHT', days: 1 };
    return { label: `${days} DAYS TO GO`, days };
  };

  const pill = (c, text, cx, y, h, alpha = 1) => {
    c.save();
    c.globalAlpha *= alpha;
    c.font = font('600', h * 0.4, SANS);
    const spacing = h * 0.12;
    const textWidth = [...text].reduce((sum, ch) => sum + c.measureText(ch).width, 0) + spacing * (text.length - 1);
    const w = textWidth + h * 1.3;
    roundRect(c, cx - w / 2, y - h / 2, w, h, h / 2);
    c.fillStyle = 'rgba(233, 200, 116, .12)';
    c.fill();
    c.strokeStyle = GOLD;
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = PALE;
    c.textBaseline = 'middle';
    spaced(c, text, cx, y + 1, spacing);
    c.restore();
  };

  // The site's logo: a half sun with deco rays over bars of reflected light.
  const sunmark = (c, cx, cy, size, colour) => {
    c.save();
    c.translate(cx, cy);
    c.scale(size / 100, size / 100);
    c.translate(-50, -54);
    c.fillStyle = colour;
    c.beginPath();
    c.arc(50, 54, 16, Math.PI, 0);
    c.closePath();
    c.fill();
    [-78, -58.5, -39, -19.5, 0, 19.5, 39, 58.5, 78].forEach((deg, i) => {
      c.save();
      c.translate(50, 54);
      c.rotate((deg * Math.PI) / 180);
      const tip = i % 2 ? 31 : 39;
      c.beginPath();
      c.moveTo(0, -tip);
      c.lineTo(2, -21);
      c.lineTo(-2, -21);
      c.closePath();
      c.fill();
      c.restore();
    });
    [[12, 58.5, 76, 3.4], [24, 66, 52, 3], [34, 72.8, 32, 2.6], [43, 79, 14, 2.2]].forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
    c.restore();
  };

  const frame = (c, H, inset = 44) => {
    c.strokeStyle = 'rgba(233, 200, 116, .55)';
    c.lineWidth = 2;
    c.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  };

  const handle = (c, y, alpha = 1) => {
    c.save();
    c.globalAlpha *= alpha;
    c.font = font('600', 30, SANS);
    c.fillStyle = GOLD;
    spaced(c, '@THE.GRAND.RIVIERA', W / 2, y, 8);
    c.restore();
  };

  const hash = (text) => {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return () => {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  };

  // ---- Design 1: Sunset, the site's own sun setting behind your name ----------

  const sunset = (c, H, t) => {
    const story = H === 1920;
    const L = story
      ? { name: 318, nSize: 138, vibe: 396, grand: 620, gSize: 212, riv: 890, rSize: 268, hz: 1180, sun: 390, pill: 1418, date: 1510, l1: 1568, l2: 1612, handle: 1686 }
      : { name: 196, nSize: 116, vibe: 258, grand: 442, gSize: 176, riv: 656, rSize: 224, hz: 880, sun: 300, pill: 1036, date: 1116, l1: 1166, l2: null, handle: 1240 };
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);

    const rise = span(t, 0, 0.55);
    const sunY = L.hz + L.sun * 1.05 * (1 - rise);
    c.save();
    c.beginPath();
    c.rect(0, 0, W, L.hz);
    c.clip();
    const glow = c.createRadialGradient(W / 2, sunY, L.sun * 0.8, W / 2, sunY, L.sun * 2.3);
    glow.addColorStop(0, `rgba(201, 150, 60, ${0.62 * rise})`);
    glow.addColorStop(0.45, `rgba(110, 72, 22, ${0.3 * rise})`);
    glow.addColorStop(1, 'rgba(11, 9, 6, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, W, L.hz);
    c.fillStyle = `rgba(233, 200, 116, ${0.3 * span(t, 0.25, 0.7)})`;
    for (let i = 0; i <= 48; i += 1) {
      const a = Math.PI + (i / 48) * Math.PI;
      const length = i % 2 ? L.sun * 1.3 : L.sun * 1.72;
      c.beginPath();
      c.moveTo(W / 2 + (L.sun + 16) * Math.cos(a - 0.012), sunY + (L.sun + 16) * Math.sin(a - 0.012));
      c.lineTo(W / 2 + (L.sun + 16) * Math.cos(a + 0.012), sunY + (L.sun + 16) * Math.sin(a + 0.012));
      c.lineTo(W / 2 + length * Math.cos(a), sunY + length * Math.sin(a));
      c.closePath();
      c.fill();
    }
    const disc = c.createLinearGradient(0, sunY - L.sun, 0, sunY);
    disc.addColorStop(0, '#c99a42');
    disc.addColorStop(0.6, '#e6c477');
    disc.addColorStop(1, '#f6dfa0');
    c.fillStyle = disc;
    c.beginPath();
    c.arc(W / 2, sunY, L.sun, 0, Math.PI * 2);
    c.fill();
    c.restore();

    const spread = span(t, 0.2, 0.6);
    [[880, 13], [650, 11], [460, 9], [300, 8], [170, 6], [80, 5]].slice(0, story ? 6 : 5).forEach(([w, h], i) => {
      c.fillStyle = `rgba(233, 200, 116, ${0.95 - i * 0.1})`;
      c.fillRect((W - w * spread) / 2, L.hz + 16 + i * (story ? 30 : 24), w * spread, h);
    });
    frame(c, H, story ? 44 : 40);

    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const intro = span(t, 0.45, 0.8);
    c.save();
    c.globalAlpha = intro * nameAlpha();
    fit(c, shownName(), 'italic 600', SERIF, L.nSize, 860);
    c.fillStyle = paleFoil(c);
    heavy(c, shownName(), W / 2, L.name + (1 - intro) * 30, 2.6);
    c.restore();

    c.save();
    c.globalAlpha = intro;
    c.font = font('500', story ? 34 : 30, SANS);
    c.fillStyle = PALE;
    spaced(c, VIBES[state.vibe], W / 2, L.vibe, 12);
    c.restore();

    c.save();
    c.globalAlpha = span(t, 0.1, 0.5);
    c.font = font('600', L.gSize, SERIF);
    c.fillStyle = paleFoil(c);
    spaced(c, 'GRAND', W / 2, L.grand, 12, 'center', (ch, x) => heavy(c, ch, x, L.grand, 2.5));
    c.font = font('italic 500', L.rSize, SERIF);
    heavy(c, 'Riviera', W / 2, L.riv, 2.5);
    c.beginPath();
    c.arc(W / 2, sunY, L.sun, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#160f06';
    heavy(c, 'Riviera', W / 2, L.riv, 2.5);
    c.restore();

    const details = span(t, 0.6, 1);
    pill(c, countdown().label, W / 2, L.pill, story ? 64 : 58, details);
    c.save();
    c.globalAlpha = details;
    c.font = font('500', story ? 66 : 56, SERIF);
    c.fillStyle = PALE;
    heavy(c, 'Friday 4 December', W / 2, L.date, 1);
    c.fillStyle = '#e9e0cc';
    c.font = font('500', story ? 30 : 24, SANS);
    if (L.l2) {
      spaced(c, '6 PM TO MIDNIGHT', W / 2, L.l1, 7);
      spaced(c, 'THE EVENT SPACE, WESTLANDS', W / 2, L.l2, 7);
    } else {
      spaced(c, '6 PM TO MIDNIGHT · THE EVENT SPACE, WESTLANDS', W / 2, L.l1, 4);
    }
    c.restore();
    handle(c, L.handle, details);
  };

  // ---- Design 2: Boarding pass to the Riviera --------------------------------

  const boarding = (c, H, t) => {
    const story = H === 1920;
    const L = story
      ? { header: 196, x: 90, y: 280, w: 900, h: 1230, band: 210, route: 660, routeLabel: 712, passenger: 832, name: 920, row1: 1010, row2: 1126, perf: 1262, stub: 1300, tagline: 1640, handle: 1716 }
      : { header: 108, x: 100, y: 156, w: 880, h: 1060, band: 168, route: 452, routeLabel: 498, passenger: 590, name: 664, row1: 730, row2: 830, perf: 948, stub: 980, tagline: null, handle: 1272 };
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);
    const glow = c.createRadialGradient(W / 2, L.y + L.h * 0.35, 40, W / 2, L.y + L.h * 0.35, H * 0.7);
    glow.addColorStop(0, 'rgba(201, 150, 60, .32)');
    glow.addColorStop(1, 'rgba(11, 9, 6, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, W, H);
    frame(c, H, story ? 44 : 40);

    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.save();
    c.globalAlpha = span(t, 0, 0.35);
    c.font = font('600', story ? 30 : 26, SANS);
    c.fillStyle = GOLD;
    spaced(c, 'NOW BOARDING', W / 2, L.header, 14);
    c.restore();

    const slide = 1 - span(t, 0, 0.5);
    const { x, y, w, h } = L;
    c.save();
    c.translate(W / 2, y + h / 2 + slide * H * 0.65);
    c.rotate(slide * -0.12);
    c.translate(-W / 2, -(y + h / 2));

    // The pass, with notches cut where it tears off.
    const card = new Path2D();
    const r = 34;
    const notch = 26;
    card.moveTo(x + r, y);
    card.lineTo(x + w - r, y);
    card.arcTo(x + w, y, x + w, y + r, r);
    card.lineTo(x + w, L.perf - notch);
    card.arc(x + w, L.perf, notch, -Math.PI / 2, Math.PI / 2, true);
    card.lineTo(x + w, y + h - r);
    card.arcTo(x + w, y + h, x + w - r, y + h, r);
    card.lineTo(x + r, y + h);
    card.arcTo(x, y + h, x, y + h - r, r);
    card.lineTo(x, L.perf + notch);
    card.arc(x, L.perf, notch, Math.PI / 2, -Math.PI / 2, true);
    card.lineTo(x, y + r);
    card.arcTo(x, y, x + r, y, r);
    card.closePath();
    c.save();
    c.shadowColor = 'rgba(0, 0, 0, .55)';
    c.shadowBlur = 70;
    c.shadowOffsetY = 34;
    const paper = c.createLinearGradient(0, y, 0, y + h);
    paper.addColorStop(0, '#f7efdd');
    paper.addColorStop(1, '#eee1c4');
    c.fillStyle = paper;
    c.fill(card);
    c.restore();
    c.save();
    c.clip(card);
    c.fillStyle = '#130e07';
    c.fillRect(x, y, w, L.band);
    c.fillStyle = 'rgba(233, 200, 116, .7)';
    c.fillRect(x, y + L.band - 4, w, 4);
    c.restore();

    // Header band.
    sunmark(c, x + 82, y + L.band / 2 + 4, story ? 104 : 88, GOLD);
    c.textAlign = 'left';
    c.font = font('600', story ? 52 : 44, SERIF);
    c.fillStyle = PALE;
    heavy(c, 'The Grand Riviera', x + 150, y + L.band * 0.5, 1);
    c.font = font('600', story ? 22 : 19, SANS);
    c.fillStyle = GOLD;
    spaced(c, "PROM '26 · FIRST CLASS", x + 152, y + L.band * 0.5 + (story ? 46 : 40), 6, 'left');

    const reveal = span(t, 0.35, 0.75);
    c.globalAlpha = reveal;

    // Route.
    c.fillStyle = '#15100a';
    c.font = font('700', story ? 120 : 104, SANS);
    c.textAlign = 'left';
    c.fillText('HOME', x + 66, L.route);
    const homeWidth = c.measureText('HOME').width;
    const rvaWidth = c.measureText('RVA').width;
    c.textAlign = 'right';
    c.fillText('RVA', x + w - 66, L.route);
    const lineY = L.route - (story ? 44 : 38);
    const left = x + 66 + homeWidth + 26;
    const right = x + w - 66 - rvaWidth - 26;
    c.strokeStyle = DEEP;
    c.lineWidth = 3;
    c.setLineDash([10, 10]);
    c.beginPath();
    c.moveTo(left, lineY);
    c.lineTo(right, lineY);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = DEEP;
    c.beginPath();
    c.arc((left + right) / 2, lineY + 6, 20, Math.PI, 0);
    c.closePath();
    c.fill();
    c.font = font('600', story ? 21 : 18, SANS);
    c.fillStyle = BROWN;
    spaced(c, 'YOUR PLACE', x + 68, L.routeLabel, 5, 'left');
    spaced(c, 'THE RIVIERA', x + w - 68, L.routeLabel, 5, 'right');

    c.strokeStyle = 'rgba(138, 100, 32, .35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 60, L.passenger - (story ? 58 : 46));
    c.lineTo(x + w - 60, L.passenger - (story ? 58 : 46));
    c.stroke();

    // Passenger.
    c.font = font('600', story ? 21 : 18, SANS);
    spaced(c, 'PASSENGER', x + 68, L.passenger, 5, 'left');
    c.save();
    c.globalAlpha *= nameAlpha();
    c.textAlign = 'left';
    fit(c, shownName(), 'italic 600', SERIF, story ? 104 : 90, w - 136);
    c.fillStyle = '#15100a';
    heavy(c, shownName(), x + 66, L.name, 1.8);
    c.restore();

    const field = (label, value, fx, fy) => {
      c.textAlign = 'left';
      c.font = font('600', story ? 20 : 17, SANS);
      c.fillStyle = BROWN;
      spaced(c, label, fx, fy, 5, 'left');
      c.font = font('600', story ? 38 : 33, SANS);
      c.fillStyle = '#15100a';
      c.fillText(value, fx, fy + (story ? 52 : 44));
    };
    const col2 = x + w / 2 + 30;
    field('DATE', 'FRI 04 DEC', x + 68, L.row1);
    field('BOARDING', '6:00 PM', col2, L.row1);
    field('GATE', 'THE EVENT SPACE', x + 68, L.row2);
    field('SEAT', 'DANCE FLOOR', col2, L.row2);

    // Tear line and stub.
    c.strokeStyle = 'rgba(21, 16, 10, .35)';
    c.lineWidth = 3;
    c.setLineDash([12, 12]);
    c.beginPath();
    c.moveTo(x + notch + 14, L.perf);
    c.lineTo(x + w - notch - 14, L.perf);
    c.stroke();
    c.setLineDash([]);

    const due = countdown();
    c.textAlign = 'left';
    if (due.days > 1) {
      c.font = font('700', story ? 150 : 128, SANS);
      c.fillStyle = '#15100a';
      c.fillText(String(due.days), x + 62, L.stub + (story ? 140 : 120));
      const numberWidth = c.measureText(String(due.days)).width;
      c.font = font('600', story ? 22 : 19, SANS);
      c.fillStyle = BROWN;
      spaced(c, 'DAYS TO', x + 82 + numberWidth, L.stub + (story ? 86 : 74), 5, 'left');
      spaced(c, 'BOARDING', x + 82 + numberWidth, L.stub + (story ? 120 : 104), 5, 'left');
    } else {
      c.font = font('700', story ? 54 : 46, SANS);
      c.fillStyle = '#15100a';
      c.fillText(due.label, x + 62, L.stub + (story ? 110 : 96));
    }
    const random = hash(state.name || 'riviera');
    const barsLeft = x + w * 0.56;
    const barsRight = (x + w - 66 - barsLeft) * span(t, 0.55, 1);
    c.fillStyle = '#15100a';
    for (let bx = 0; bx < barsRight;) {
      const bw = 2 + Math.floor(random() * 5);
      if (random() > 0.32) c.fillRect(barsLeft + bx, L.stub + (story ? 30 : 26), bw, story ? 120 : 104);
      bx += bw + 2 + Math.floor(random() * 3);
    }
    c.restore();

    c.textAlign = 'center';
    if (L.tagline) {
      c.save();
      c.globalAlpha = span(t, 0.6, 1);
      c.font = font('italic 500', 58, SERIF);
      c.fillStyle = PALE;
      heavy(c, 'Destination: the Riviera.', W / 2, L.tagline, 1);
      c.restore();
    }
    handle(c, L.handle, span(t, 0.6, 1));
  };

  // ---- Design 3: Marquee sign with your name in lights -----------------------

  const bulbSprite = (() => {
    const s = document.createElement('canvas');
    s.width = 64;
    s.height = 64;
    const b = s.getContext('2d');
    const g = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fffbea');
    g.addColorStop(0.22, '#ffe7a6');
    g.addColorStop(0.36, 'rgba(255, 200, 100, .75)');
    g.addColorStop(1, 'rgba(255, 170, 60, 0)');
    b.fillStyle = g;
    b.fillRect(0, 0, 64, 64);
    return s;
  })();

  const marquee = (c, H, t, time) => {
    const story = H === 1920;
    const L = story
      ? { top: 196, x: 70, y: 268, w: 940, h: 1170, pill: 1540, handle: 1640 }
      : { top: 104, x: 80, y: 146, w: 920, h: 990, pill: 1206, handle: 1278 };
    const { x, y, w, h } = L;
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);
    const warm = c.createRadialGradient(W / 2, y + h / 2, 80, W / 2, y + h / 2, H * 0.75);
    warm.addColorStop(0, `rgba(255, 186, 90, ${0.22 * span(t, 0.05, 0.5)})`);
    warm.addColorStop(1, 'rgba(11, 9, 6, 0)');
    c.fillStyle = warm;
    c.fillRect(0, 0, W, H);
    frame(c, H, story ? 44 : 40);

    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    sunmark(c, W / 2 - (story ? 150 : 135), L.top - 14, story ? 64 : 56, GOLD);
    c.font = font('600', story ? 30 : 27, SANS);
    c.fillStyle = PALE;
    spaced(c, "PROM '26", W / 2 + 30, L.top, 12);

    // Sign body and its ring of bulbs.
    roundRect(c, x, y, w, h, 26);
    const metal = c.createLinearGradient(0, y, 0, y + h);
    metal.addColorStop(0, '#2a1e0e');
    metal.addColorStop(1, '#120c06');
    c.fillStyle = metal;
    c.fill();
    c.strokeStyle = '#c79a3e';
    c.lineWidth = 5;
    c.stroke();

    const inset = 30;
    const gap = 52;
    const bulbs = [];
    const bx0 = x + inset;
    const by0 = y + inset;
    const bw = w - inset * 2;
    const bh = h - inset * 2;
    const across = Math.round(bw / gap);
    const down = Math.round(bh / gap);
    for (let i = 0; i < across; i += 1) bulbs.push([bx0 + (bw / across) * i, by0]);
    for (let i = 0; i < down; i += 1) bulbs.push([bx0 + bw, by0 + (bh / down) * i]);
    for (let i = 0; i < across; i += 1) bulbs.push([bx0 + bw - (bw / across) * i, by0 + bh]);
    for (let i = 0; i < down; i += 1) bulbs.push([bx0, by0 + bh - (bh / down) * i]);
    const lit = Math.floor(bulbs.length * span(t, 0, 0.45));
    const chase = time === undefined ? -1 : Math.floor(time * 7);
    bulbs.forEach(([bx, by], i) => {
      c.fillStyle = '#3a2c15';
      c.beginPath();
      c.arc(bx, by, 10, 0, Math.PI * 2);
      c.fill();
      if (i >= lit) return;
      const bright = chase < 0 || (i + chase) % 3 !== 0 ? 1 : 0.45;
      c.globalAlpha = bright;
      c.drawImage(bulbSprite, bx - 32, by - 32);
      c.globalAlpha = 1;
    });

    // Letterboard panel.
    const pad = 64;
    const px = x + pad;
    const py = y + pad;
    const pw = w - pad * 2;
    const ph = h - pad * 2;
    roundRect(c, px, py, pw, ph, 10);
    c.fillStyle = '#f4ecd8';
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = 'rgba(80, 60, 20, .06)';
    for (let gy = py + 30; gy < py + ph; gy += 54) c.fillRect(px, gy, pw, 3);
    c.restore();

    const text = span(t, 0.25, 0.55);
    c.save();
    c.globalAlpha = text;
    c.font = font('600', story ? 26 : 23, SANS);
    c.fillStyle = BROWN;
    spaced(c, 'THE GRAND RIVIERA PRESENTS', W / 2, py + ph * 0.12, 6);
    c.font = font('italic 500', story ? 92 : 80, SERIF);
    c.fillStyle = DEEP;
    heavy(c, 'Starring', W / 2, py + ph * 0.25, 1.5);
    c.restore();

    // Name in loose letter tiles that drop in one by one.
    const upper = shownName().toUpperCase();
    let lines = [upper];
    let size = fit(c, upper, '700', SANS, story ? 176 : 156, pw - 110, 96);
    if (c.measureText(upper).width > pw - 110 && upper.includes(' ')) {
      const words = upper.split(' ');
      const half = Math.ceil(words.length / 2);
      lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
      size = Math.min(...lines.map((line) => fit(c, line, '700', SANS, story ? 140 : 120, pw - 110, 60)));
    } else if (c.measureText(upper).width > pw - 110) {
      size = fit(c, upper, '700', SANS, size, pw - 110, 50);
    }
    c.font = font('700', size, SANS);
    const jitter = hash(upper);
    const centre = py + ph * (lines.length > 1 ? 0.43 : 0.5);
    let letterIndex = 0;
    lines.forEach((line, li) => {
      const lineY = centre + (li - (lines.length - 1) / 2) * size * 1.08 + size * 0.36;
      spaced(c, line, W / 2, lineY, size * 0.06, 'center', (ch, lx) => {
        const drop = span(t, 0.3 + letterIndex * 0.025, 0.5 + letterIndex * 0.025);
        const turn = (jitter() - 0.5) * 0.07;
        const lift = (jitter() - 0.5) * 10;
        letterIndex += 1;
        if (ch === ' ') return;
        const lw = c.measureText(ch).width;
        c.save();
        c.globalAlpha = drop * nameAlpha();
        c.translate(lx + lw / 2, lineY + lift - (1 - drop) * 90);
        c.rotate(turn);
        c.fillStyle = '#15100a';
        c.fillText(ch, -lw / 2, 0);
        c.restore();
      });
    });

    const details = span(t, 0.55, 0.9);
    c.save();
    c.globalAlpha = details;
    c.fillStyle = 'rgba(138, 100, 32, .5)';
    c.fillRect(W / 2 - 140, py + ph * 0.73, 280, 3);
    c.font = font('700', story ? 52 : 44, SANS);
    c.fillStyle = '#15100a';
    spaced(c, 'FRI 04 DEC · 6 PM', W / 2, py + ph * 0.83, 4);
    c.font = font('600', story ? 26 : 23, SANS);
    c.fillStyle = BROWN;
    spaced(c, 'THE EVENT SPACE, WESTLANDS', W / 2, py + ph * 0.91, 6);
    c.restore();

    pill(c, countdown().label, W / 2, L.pill, story ? 64 : 56, details);
    handle(c, L.handle, details);
  };

  // ---- Design 4: Your own photo in a spotlit arch ----------------------------

  const archPath = (c, x, y, w, h) => {
    c.beginPath();
    c.moveTo(x, y + h);
    c.lineTo(x, y + w / 2);
    c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    c.lineTo(x + w, y + h);
    c.closePath();
  };

  const spotlight = (c, H, t, time) => {
    const story = H === 1920;
    const L = story
      ? { x: 205, y: 196, w: 670, h: 960, name: 1300, nSize: 128, vibe: 1372, title: 1462, tSize: 76, pill: 1538, details: 1622, handle: 1690 }
      : { x: 318, y: 92, w: 444, h: 640, name: 850, nSize: 104, vibe: 912, title: 990, tSize: 62, pill: 1054, details: 1130, handle: 1200 };
    const { x, y, w, h } = L;
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);

    // Two soft beams that cross on the arch.
    const beams = span(t, 0, 0.4);
    const sway = time === undefined ? 0 : Math.sin(time * 1.1) * 0.05;
    [[-0.32, 0], [0.32, W]].forEach(([tilt, from], i) => {
      c.save();
      c.translate(from, -40);
      c.rotate(tilt + (i ? -sway : sway));
      const beam = c.createLinearGradient(0, 0, 0, H);
      beam.addColorStop(0, `rgba(240, 200, 110, ${0.24 * beams})`);
      beam.addColorStop(0.65, `rgba(233, 180, 80, ${0.06 * beams})`);
      beam.addColorStop(1, 'rgba(233, 180, 80, 0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(-30, 0);
      c.lineTo(30, 0);
      c.lineTo(190, H * 1.1);
      c.lineTo(-190, H * 1.1);
      c.closePath();
      c.fill();
      c.restore();
    });
    const floor = c.createRadialGradient(W / 2, y + h, 20, W / 2, y + h, w);
    floor.addColorStop(0, `rgba(233, 200, 116, ${0.3 * beams})`);
    floor.addColorStop(1, 'rgba(233, 200, 116, 0)');
    c.fillStyle = floor;
    c.fillRect(0, y + h - w, W, w * 2);
    frame(c, H, story ? 44 : 40);

    // The photo, cropped to the arch.
    c.save();
    archPath(c, x, y, w, h);
    c.clip();
    if (state.photo) {
      const img = state.photo;
      const scale = Math.max(w / img.width, h / img.height) * state.zoom;
      const dw = img.width * scale;
      const dh = img.height * scale;
      const maxX = (dw - w) / 2;
      const maxY = (dh - h) / 2;
      state.panX = Math.min(Math.max(state.panX, -maxX), maxX);
      state.panY = Math.min(Math.max(state.panY, -maxY), maxY);
      c.drawImage(img, x + (w - dw) / 2 + state.panX, y + (h - dh) / 2 + state.panY, dw, dh);
      const shade = c.createLinearGradient(0, y + h * 0.65, 0, y + h);
      shade.addColorStop(0, 'rgba(11, 9, 6, 0)');
      shade.addColorStop(1, 'rgba(11, 9, 6, .45)');
      c.fillStyle = shade;
      c.fillRect(x, y, w, h);
    } else {
      const empty = c.createLinearGradient(0, y, 0, y + h);
      empty.addColorStop(0, '#2c2010');
      empty.addColorStop(1, '#120c06');
      c.fillStyle = empty;
      c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(233, 200, 116, .22)';
      c.beginPath();
      c.arc(W / 2, y + h * 0.42, w * 0.17, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(W / 2, y + h * 0.82, w * 0.34, h * 0.2, 0, Math.PI, 0);
      c.fill();
      c.textAlign = 'center';
      c.font = font('600', story ? 28 : 22, SANS);
      c.fillStyle = PALE;
      spaced(c, 'ADD YOUR PHOTO', W / 2, y + h * 0.6, 6);
    }
    c.fillStyle = `rgba(11, 9, 6, ${1 - span(t, 0.1, 0.55)})`;
    c.fillRect(x, y, w, h);
    c.restore();
    archPath(c, x, y, w, h);
    c.strokeStyle = GOLD;
    c.lineWidth = 6;
    c.stroke();
    archPath(c, x - 16, y - 16, w + 32, h + 16);
    c.strokeStyle = 'rgba(233, 200, 116, .35)';
    c.lineWidth = 2;
    c.stroke();

    const words = span(t, 0.4, 0.85);
    const rise = (1 - words) * 30;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.save();
    c.globalAlpha = words * nameAlpha();
    fit(c, shownName(), 'italic 600', SERIF, L.nSize, 880);
    c.fillStyle = paleFoil(c);
    heavy(c, shownName(), W / 2, L.name + rise, 2.6);
    c.restore();
    c.save();
    c.globalAlpha = words;
    c.font = font('500', story ? 30 : 26, SANS);
    c.fillStyle = PALE;
    spaced(c, VIBES[state.vibe], W / 2, L.vibe + rise, 10);
    c.font = font('600', L.tSize, SERIF);
    c.fillStyle = paleFoil(c);
    spaced(c, 'THE GRAND RIVIERA', W / 2, L.title + rise, 5, 'center', (ch, cx) => heavy(c, ch, cx, L.title + rise, 1.5));
    c.restore();
    const details = span(t, 0.6, 1);
    pill(c, countdown().label, W / 2, L.pill, story ? 60 : 52, details);
    c.save();
    c.globalAlpha = details;
    c.font = font('500', story ? 26 : 22, SANS);
    c.fillStyle = '#e9e0cc';
    spaced(c, 'FRI 4 DEC · 6 PM · THE EVENT SPACE', W / 2, L.details, 5);
    c.restore();
    handle(c, L.handle, details);
  };

  const DESIGNS = { sunset, boarding, marquee, spotlight };

  // ---- Rendering --------------------------------------------------------------

  let frameRequest = 0;
  let recording = false;

  const render = (target, t = 1, time = undefined, design = state.design, format = state.format) => {
    const H = HEIGHTS[format];
    const scale = target.canvas.width / W;
    target.setTransform(scale, 0, 0, scale, 0, 0);
    DESIGNS[design](target, H, t, time);
    target.setTransform(1, 0, 0, 1, 0, 0);
  };

  const sizeCanvas = () => {
    const H = HEIGHTS[state.format];
    if (canvas.height !== H) canvas.height = H;
    canvas.classList.toggle('is-post', state.format === 'post');
  };

  const drawNow = () => {
    if (recording) return;
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
    sizeCanvas();
    render(ctx);
  };

  const playIntro = () => {
    if (recording) return;
    if (still) {
      drawNow();
      return;
    }
    cancelAnimationFrame(frameRequest);
    sizeCanvas();
    const start = performance.now();
    const step = (now) => {
      const elapsed = now - start;
      render(ctx, elapsed / INTRO_MS, elapsed / 1000);
      frameRequest = elapsed < INTRO_MS ? requestAnimationFrame(step) : 0;
      if (!frameRequest) render(ctx);
    };
    frameRequest = requestAnimationFrame(step);
  };

  let thumbTimer;
  const drawThumbnails = () => {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(() => {
      designButtons.forEach((button) => {
        const thumb = button.querySelector('canvas');
        thumb.height = Math.round(thumb.width * (HEIGHTS[state.format] / W));
        render(thumb.getContext('2d'), 1, undefined, button.dataset.design);
      });
    }, 120);
  };

  const refresh = () => {
    drawNow();
    drawThumbnails();
  };

  // ---- Controls ---------------------------------------------------------------

  const say = (text, isError = false) => {
    message.textContent = text;
    message.classList.toggle('error', isError);
  };

  designButtons.forEach((button) => button.addEventListener('click', () => {
    state.design = button.dataset.design;
    designButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    photoTools.hidden = state.design !== 'spotlight';
    canvas.classList.toggle('can-drag', state.design === 'spotlight' && Boolean(state.photo));
    say('');
    playIntro();
  }));

  form.name.addEventListener('input', () => {
    state.name = form.name.value.trim().slice(0, 30);
    say('');
    refresh();
  });
  form.addEventListener('change', (event) => {
    if (event.target.name === 'vibe') {
      state.vibe = Number(event.target.value);
      refresh();
    }
    if (event.target.name === 'format') {
      state.format = event.target.value;
      refresh();
    }
  });

  photoInput.addEventListener('change', async () => {
    const [file] = photoInput.files;
    if (!file) return;
    try {
      state.photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      zoomInput.value = 1;
      photoLabel.textContent = 'Change your photo';
      canvas.classList.add('can-drag');
      say('Drag the card to move your photo, and use Zoom to frame it.');
      playIntro();
      drawThumbnails();
    } catch {
      say('That photo could not be opened. Try a JPG or PNG.', true);
    }
  });
  zoomInput.addEventListener('input', () => {
    state.zoom = Number(zoomInput.value);
    drawNow();
  });

  let dragging = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (state.design !== 'spotlight' || !state.photo || recording) return;
    dragging = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const ratio = W / canvas.getBoundingClientRect().width;
    state.panX += (event.clientX - dragging.x) * ratio;
    state.panY += (event.clientY - dragging.y) * ratio;
    dragging = { x: event.clientX, y: event.clientY };
    drawNow();
  });
  const stopDrag = () => { dragging = null; };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  // ---- Saving -----------------------------------------------------------------

  const slug = () => state.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'guest';

  const download = (file) => {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const phone = matchMedia('(pointer: coarse)').matches;
  const canShare = (file) => phone && Boolean(navigator.canShare?.({ files: [file] }));

  const deliver = async (file) => {
    if (canShare(file)) {
      try {
        await navigator.share({ files: [file] });
        say('Now tag @the.grand.riviera.');
      } catch (error) {
        if (error.name === 'AbortError') return;
        download(file);
        say('Saved. Post it and tag @the.grand.riviera.');
      }
      return;
    }
    download(file);
    say('Saved. Post it and tag @the.grand.riviera.');
  };

  const needsName = () => {
    if (state.name) return false;
    say('Type your name first.', true);
    form.name.focus();
    return true;
  };

  const probe = new File([new Blob(['x'], { type: 'image/jpeg' })], 'probe.jpg', { type: 'image/jpeg' });
  if (canShare(probe)) saveButton.querySelector('span').textContent = 'Share your card';

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (recording || needsName()) return;
    drawNow();
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.93); });
    await deliver(new File([blob], `grand-riviera-${slug()}.jpg`, { type: 'image/jpeg' }));
  });

  // Animated cards are saved as MP4, which Instagram and WhatsApp accept. The phone's own
  // video encoder builds every frame at an exact 30 fps, so slow devices still get smooth video.
  const FPS = 30;
  const videoLabel = videoButton.querySelector('span');
  const RECORDER_TYPE = (() => {
    if (!window.MediaRecorder || !canvas.captureStream) return null;
    return ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4']
      .find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
  })();
  if (!window.VideoEncoder && !RECORDER_TYPE) videoButton.hidden = true;

  let muxerLoading;
  const loadMuxer = () => {
    muxerLoading ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/js/vendor/mp4-muxer.js';
      script.onload = () => resolve(window.Mp4Muxer);
      script.onerror = () => {
        muxerLoading = undefined;
        reject(new Error('The video tools did not load.'));
      };
      document.head.append(script);
    });
    return muxerLoading;
  };

  const pickCodec = async (height) => {
    if (!window.VideoEncoder) return null;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
      const config = { codec, width: W, height, bitrate: 8_000_000, framerate: FPS };
      try {
        if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
      } catch { /* try the next profile */ }
    }
    return null;
  };

  const encodeVideo = async (config) => {
    const Mp4Muxer = await loadMuxer();
    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width: W, height: config.height, frameRate: FPS },
      fastStart: 'in-memory',
    });
    let failure = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (error) => { failure = error; },
    });
    encoder.configure(config);
    const total = Math.round((VIDEO_MS / 1000) * FPS);
    for (let i = 0; i < total && !failure; i += 1) {
      const seconds = i / FPS;
      render(ctx, (seconds * 1000) / INTRO_MS, seconds);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % FPS === 0 });
      frame.close();
      if (i % 6 === 0) {
        videoLabel.textContent = `Making video ${Math.round((i / total) * 100)}%`;
        await new Promise((resolve) => { setTimeout(resolve, 0); });
      }
      while (encoder.encodeQueueSize > 6) await new Promise((resolve) => { setTimeout(resolve, 4); });
    }
    await encoder.flush();
    encoder.close();
    if (failure) throw failure;
    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  };

  // Older browsers without an encoder record the canvas in real time instead.
  const recordVideo = async () => {
    const stream = canvas.captureStream(FPS);
    const recorder = new MediaRecorder(stream, { mimeType: RECORDER_TYPE, videoBitsPerSecond: 8_000_000 });
    const chunks = [];
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.start(250);
    const start = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const elapsed = now - start;
        render(ctx, elapsed / INTRO_MS, elapsed / 1000);
        videoLabel.textContent = `Recording ${Math.max(1, Math.ceil((VIDEO_MS - elapsed) / 1000))}s`;
        if (elapsed < VIDEO_MS) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());
    return new Blob(chunks, { type: 'video/mp4' });
  };

  videoButton.addEventListener('click', async () => {
    if (recording || needsName()) return;
    cancelAnimationFrame(frameRequest);
    sizeCanvas();
    recording = true;
    videoButton.disabled = true;
    saveButton.disabled = true;
    say('');
    let blob = null;
    try {
      const config = await pickCodec(canvas.height);
      if (config) blob = await encodeVideo(config);
      else if (RECORDER_TYPE) blob = await recordVideo();
    } catch {
      blob = RECORDER_TYPE ? await recordVideo().catch(() => null) : null;
    }
    recording = false;
    videoButton.disabled = false;
    saveButton.disabled = false;
    videoLabel.textContent = 'Save as video';
    render(ctx);
    if (!blob?.size) {
      say('That video did not work on this phone. Save the card as a picture instead.', true);
      return;
    }
    await deliver(new File([blob], `grand-riviera-${slug()}.mp4`, { type: 'video/mp4' }));
  });

  captionButton.addEventListener('click', async () => {
    const caption = `${FIRST_PERSON[state.vibe]} The Grand Riviera. Friday 4 December, The Event Space, Westlands. Make your card: ${location.origin}/invite #GrandRivieraProm`;
    try {
      await navigator.clipboard.writeText(caption);
      say('Caption copied. Paste it with your post.');
    } catch {
      say(caption);
    }
  });

  // Draw straight away, then again with the real fonts.
  refresh();
  Promise.all(['500 66px Bodoni', '600 212px Bodoni', 'italic 500 120px Bodoni', 'italic 600 100px Bodoni', '500 30px Jost', '600 30px Jost', '700 120px Jost']
    .map((f) => document.fonts.load(f))).then(() => {
    drawThumbnails();
    playIntro();
  });
})();
