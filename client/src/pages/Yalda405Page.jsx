import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import POEMS from '@/data/yalda405.json';
import './yalda405.css';

// Yalda 1405 Hafez fal: /yalda405 (intro) → /yalda405/:n (one of POEMS, slam reveal).
const THEMES = ['red', 'cream', 'green2'];
// [background, ink, accent, frame] per theme, for the story image
const COLORS = {
  red: ['#d84030', '#efe0ce', '#efe0ce', 'cream'],
  cream: ['#efe0ce', '#d84030', '#d84030', 'red'],
  green2: ['#117446', '#efe0ce', '#d84030', 'cream'],
};
const IMG = '/images/yalda405/';

function store(key, make) {
  try {
    let v = sessionStorage.getItem(key);
    if (v == null) sessionStorage.setItem(key, (v = make()));
    return v;
  } catch {
    return make();
  }
}
// One colour set per visit.
const useTheme = () => useState(() => store('y405-theme', () => THEMES[Math.floor(Math.random() * THEMES.length)]))[0];

// Random poem number, never the one shown last.
function pickPoem() {
  let last = 0;
  try { last = Number(sessionStorage.getItem('y405-last')); } catch { /* no storage */ }
  let n;
  do n = 1 + Math.floor(Math.random() * POEMS.length); while (n === last);
  return n;
}

// Title, plus the theme colour on <html>/<body> and theme-color, so Safari's
// toolbars and the overscroll area match the page instead of showing white.
function usePage(theme) {
  useEffect(() => {
    const bg = COLORS[theme][0], root = document.documentElement.style, body = document.body.style;
    const prev = [document.title, root.background, body.background];
    document.title = 'فال حافظ | شب یلدا ۱۴۰۵';
    root.background = body.background = bg;
    const meta = Object.assign(document.createElement('meta'), { name: 'theme-color', content: bg });
    document.head.append(meta);
    return () => {
      [document.title, root.background, body.background] = prev;
      meta.remove();
    };
  }, [theme]);
}

export default function YaldaIntro() {
  const theme = useTheme();
  const navigate = useNavigate();
  usePage(theme);
  return (
    <div className={`y405 t-${theme}`}>
      <div className="fr" style={{ padding: '48px 24px 24px', gap: 34 }}>
        <div className="logo" role="img" aria-label="بین آ بین" style={{ width: 76, height: 43, transform: 'rotate(-20deg)' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 24 }}>
          <h1 style={{ margin: 0, fontFamily: 'Azar, serif', fontWeight: 400, fontSize: 52, lineHeight: 1.15 }}>فال حافظ</h1>
          <p style={{ margin: 0, fontFamily: 'Azar, serif', fontSize: 30, lineHeight: 1.2 }}>شب یلدا ۱۴۰۵</p>
        </div>
        <div className="pom" aria-hidden="true" />
        <p style={{ margin: '0 -22px', alignSelf: 'stretch', fontWeight: 700, fontSize: 18, lineHeight: 1.6, textWrap: 'pretty' }}>
          فال در بینابین رسم و آیین خودش را دارد. پس لطفا اول کاملا جدی نیت کنید و بعد روی دکمه زیر بزنید. در صورت درست از آب درنیامدن مشکل از نیت‌تان بوده‌ است. دوباره امتحان کنید.
        </p>
        <p style={{ margin: 0, fontWeight: 700, fontSize: 15, lineHeight: 1.6, textWrap: 'pretty' }}>
          <b style={{ fontWeight: 800 }}>هشدار:</b> فال‌ها کمی بدفاز و رک هستند. خود را آماده کنید.
        </p>
        <button type="button" className="btn" style={{ marginTop: 'auto' }} onClick={() => navigate(`/yalda405/${pickPoem()}`)}>
          نیت کردم، فال بگیر
        </button>
      </div>
    </div>
  );
}

// [left %, top %, size, dx, dy, opacity, delay s]
const DUST = [[2,97,72,-65,-43,0.66,4.33],[13,96,68,-59,-29,0.53,4.31],[21,100,68,-67,-69,0.61,4.38],[26,86,52,-40,-23,0.67,4.38],[38,93,54,-16,-30,0.61,4.37],[46,95,45,-15,-70,0.63,4.34],[53,92,65,-13,-58,0.48,4.34],[60,86,43,25,-31,0.57,4.44],[71,87,57,41,-59,0.53,4.34],[77,94,46,63,-27,0.45,4.37],[89,100,48,54,-45,0.55,4.36],[97,106,59,60,-63,0.7,4.3],[3,26,37,-96,-43,0.65,4.33],[2,45,38,-80,-32,0.42,4.33],[-1,58,40,-82,-45,0.64,4.37],[-1,90,43,-71,-26,0.6,4.33],[98,23,48,116,-28,0.62,4.38],[99,37,43,62,-59,0.58,4.36],[99,69,59,89,-41,0.64,4.31],[100,88,42,97,-23,0.63,4.33],[10,-3,31,-42,-53,0.31,4.37],[50,4,34,0,-43,0.48,4.43],[87,1,34,42,-58,0.42,4.43]];
// [left %, top %, w, h, dx, up, dy, delay s] — pomegranate seeds
const CHIPS = [[80,92,8,10,146,-52,100,4.34],[9,74,8,10,-48,-86,70,4.3],[99,95,7,9,141,-78,105,4.37],[3,100,9,12,-43,-90,32,4.36],[76,89,6,8,49,-101,139,4.37],[9,100,9,12,-116,-87,81,4.34],[82,80,6,8,50,-52,135,4.31],[7,78,9,12,-41,-74,105,4.31],[67,91,8,10,89,-121,66,4.36],[32,96,9,12,-123,-66,54,4.31],[99,74,7,9,95,-117,123,4.36],[0,96,8,10,-52,-88,132,4.37],[76,92,9,12,119,-117,99,4.33],[5,98,8,10,-45,-107,93,4.33],[93,91,6,8,85,-65,115,4.33],[7,101,6,8,-53,-59,89,4.36]];

export function YaldaPoem() {
  const theme = useTheme();
  const navigate = useNavigate();
  const n = Number(useParams().n);
  const poem = POEMS[n - 1];
  const verse = useRef(null);
  const head = useRef(null);
  const fal = useRef(null);
  const story = useRef(null);
  const [fold, setFold] = useState({ n, s: '' });
  const ghazal = fold.n === n ? fold.s : ''; // a new fal starts closed
  usePage(theme);

  useEffect(() => {
    if (!poem) return;
    try { sessionStorage.setItem('y405-last', String(n)); } catch { /* no storage */ }
    // Drawn ahead of the tap: iOS only allows navigator.share right after one.
    story.current = renderStory(poem, theme);
    story.current.catch(() => {});
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every verse line stays on one line: shrink the font until the widest fits.
  // The fal's beyt and the full ghazal are fitted separately (23px and 18px).
  useLayoutEffect(() => {
    if (!verse.current) return;
    const fit = () => {
      fitLines([verse.current]);
      fitLines([...head.current.querySelectorAll('.gz')]);
    };
    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [n]);

  if (!poem) return <Navigate to="/yalda405" replace />;

  function toggleGhazal() {
    const open = ghazal !== 'on';
    setFold({ n, s: open ? 'on' : 'off' });
    // closing from the end of a long ghazal: bring the fal back into view
    if (!open) fal.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function share() {
    const blob = await story.current;
    const file = new File([blob], `yalda405-fal-${n}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  return (
    <div className={`y405 t-${theme}`}>
      {/* key: a new fal replays the whole reveal */}
      <div key={n} className="fr slam" style={{ padding: '40px 12px 24px', gap: 30 }}>
        <div ref={head} className="head">
          <div className="logo d0" role="img" aria-label="بین آ بین" style={{ width: 62, height: 35, transform: 'rotate(-20deg)', marginTop: 76, marginBottom: 12 }} />
          {/* full ghazal: the beyts before the fal unfold upward, the ones after it downward */}
          <div className={`ex top ${ghazal}`}><div><div className="gz">
            {poem.beyts.slice(0, poem.beyt).map(([a, b], i) => <p key={i} className="b"><span>{a}</span><span>{b}</span></p>)}
          </div></div></div>
          <div ref={fal} className={`fal ${ghazal}`}>
            <div className="lbl"><span>بیت فال شما</span></div>
            <div ref={verse} className="verse vb">
              <span className="d1">{poem.verse[0]}</span>
              <span className="d2">{poem.verse[1]}</span>
            </div>
          </div>
          <div className={`ex bot ${ghazal}`}><div><div className="gz">
            {poem.beyts.slice(poem.beyt + 1).map(([a, b], i) => <p key={i} className="b"><span>{a}</span><span>{b}</span></p>)}
            <p className="src">متن از <a href={poem.source} target="_blank" rel="noopener noreferrer">گنجور</a></p>
            <button type="button" className="again" onClick={toggleGhazal}>بستن غزل</button>
          </div></div></div>
          <button type="button" className={`again more ${ghazal}`} onClick={toggleGhazal}>مشاهده کامل غزل</button>
        </div>
        <div className="pom d3" aria-hidden="true" style={{ margin: '18px 0' }} />
        <div style={{ position: 'relative', width: '100%' }}>
          <p className="d4" style={{ margin: 0, fontWeight: 800, fontSize: 15, lineHeight: 1.45, textAlign: 'justify', textWrap: 'pretty' }}>{poem.meaning}</p>
          <div className="fx" aria-hidden="true">
            <div className="fxin">
              {DUST.map(([l, t, s, dx, dy, o, d], i) => (
                <span key={`d${i}`} className="dust" style={{ left: `${l}%`, top: `${t}%`, width: s, height: s, '--dx': `${dx}px`, '--dy': `${dy}px`, '--o': o, animationDelay: `${d}s` }} />
              ))}
              {CHIPS.map(([l, t, w, h, dx, uy, dy, d], i) => (
                <span key={`c${i}`} className="chip" style={{ left: `${l}%`, top: `${t}%`, width: w, height: h, '--dx': `${dx}px`, '--uy': `${uy}px`, '--dy': `${dy}px`, animationDelay: `${d}s` }} />
              ))}
            </div>
          </div>
        </div>
        <div className="d5" style={{ marginTop: 'auto', width: 'calc(100% - 24px)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button type="button" className="sh" onClick={share}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" /></svg>
            <span>اشتراک‌گذاری فال بدفازتان در اینستاگرام</span>
          </button>
          <button type="button" className="again" onClick={() => navigate(`/yalda405/${pickPoem()}`)}>دوباره فال بگیر</button>
        </div>
      </div>
    </div>
  );
}

// Shrinks each box's font so its widest line fits; boxes in one call share a size.
function fitLines(boxes) {
  if (!boxes.length) return;
  boxes.forEach((b) => { b.style.fontSize = ''; });
  const lines = boxes.flatMap((b) => [...b.querySelectorAll('span')]);
  const widest = Math.max(0, ...lines.map((s) => s.offsetWidth));
  const room = boxes[0].clientWidth;
  if (widest > room) {
    const size = `${(parseFloat(getComputedStyle(boxes[0]).fontSize) * room * 0.98) / widest}px`;
    boxes.forEach((b) => { b.style.fontSize = size; });
  }
}

// ---- Instagram story image (1080×1920): verse, meaning, logos, no URL ----

const loadImg = (src) => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
});

// A one-colour copy of a logo/pomegranate (the files are used as masks on the page).
function tint(img, w, h, color) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, w, h);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color;
  x.fillRect(0, 0, w, h);
  return c;
}

// CSS `border-image: <img> 72 round` drawn by hand: corners as-is, edges tiled a whole number of times.
function frame(ctx, img, x, y, w, h, b) {
  const s = 72, iw = img.naturalWidth, ih = img.naturalHeight, sw = iw - 2 * s, sh = ih - 2 * s, k = b / s;
  for (const [sx, sy, dx, dy] of [[0, 0, x, y], [iw - s, 0, x + w - b, y], [0, ih - s, x, y + h - b], [iw - s, ih - s, x + w - b, y + h - b]]) {
    ctx.drawImage(img, sx, sy, s, s, dx, dy, b, b);
  }
  const nx = Math.max(1, Math.round((w - 2 * b) / (sw * k))), tw = (w - 2 * b) / nx;
  for (let i = 0; i < nx; i++) {
    ctx.drawImage(img, s, 0, sw, s, x + b + i * tw, y, tw, b);
    ctx.drawImage(img, s, ih - s, sw, s, x + b + i * tw, y + h - b, tw, b);
  }
  const ny = Math.max(1, Math.round((h - 2 * b) / (sh * k))), th = (h - 2 * b) / ny;
  for (let i = 0; i < ny; i++) {
    ctx.drawImage(img, 0, s, s, sh, x, y + b + i * th, b, th);
    ctx.drawImage(img, iw - s, s, s, sh, x + w - b, y + b + i * th, b, th);
  }
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = [];
  for (const word of text.split(/\s+/)) {
    if (line.length && ctx.measureText([...line, word].join(' ')).width > width) {
      lines.push(line);
      line = [];
    }
    line.push(word);
  }
  if (line.length) lines.push(line);
  return lines;
}

async function renderStory(poem, theme) {
  const [bg, ink, acc, frameColor] = COLORS[theme];
  const [fr, logo, pom, mark] = await Promise.all(
    [`frame-${frameColor}.png`, 'logo.svg', 'pom.svg', 'mark.svg'].map((f) => loadImg(IMG + f)),
  );
  await Promise.all([document.fonts.load('60px Azar'), document.fonts.load('800 40px Ray')]);

  const W = 1080, H = 1920, L = 172, R = 908, cw = R - L, gap = 68, lh = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  frame(ctx, fr, 40, 40, W - 80, H - 80, 60);

  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  let vs = 60;
  ctx.font = `${vs}px Azar`;
  const widest = Math.max(...poem.verse.map((l) => ctx.measureText(l).width));
  if (widest > cw) vs = (vs * cw) / widest;
  const verseLeft = (W - (widest * vs) / 60) / 2;
  ctx.font = '800 40px Ray';
  const lines = wrap(ctx, poem.meaning, cw);

  // logo, verse, pomegranates, meaning: centred between the top and the bottom mark.
  // The logo is turned 20°, so it takes 141px of height; it sits 8px above the verse.
  const vh = vs * 1.8, total = 141 + 8 + 2 * vh + gap + 60 + gap + lines.length * lh;
  let y = 240 + Math.max(0, (1612 - gap - 240 - total) / 2);

  ctx.save();
  ctx.translate(verseLeft + 82, y + 70);
  ctx.rotate((-20 * Math.PI) / 180);
  ctx.drawImage(tint(logo, 164, 90, ink), -82, -45);
  ctx.restore();
  y += 141 + 8;

  ctx.font = `${vs}px Azar`;
  ctx.textAlign = 'center';
  poem.verse.forEach((l, i) => ctx.fillText(l, W / 2, y + vh * (i + 0.5)));
  y += 2 * vh + gap;

  ctx.drawImage(tint(pom, 192, 60, acc), (W - 192) / 2, y);
  y += 60 + gap;

  // justified, right to left; the last line sits on the right
  ctx.font = '800 40px Ray';
  ctx.textAlign = 'right';
  lines.forEach((words, i) => {
    const ly = y + lh * (i + 0.5);
    if (i === lines.length - 1 || words.length === 1) return ctx.fillText(words.join(' '), R, ly);
    const widths = words.map((w) => ctx.measureText(w).width);
    const space = (cw - widths.reduce((a, b) => a + b, 0)) / (words.length - 1);
    let x = R;
    words.forEach((w, j) => {
      ctx.fillText(w, x, ly);
      x -= widths[j] + space;
    });
  });

  ctx.drawImage(tint(mark, 80, 95, ink), (W - 80) / 2, 1612);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
