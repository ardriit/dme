import { Component, createRef } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';
import { drawPostcard, loadPostcardFonts } from './postcard';

// ---------------------------------------------------------------- constants

// The name she must type on the first screen. Without VITE_HER_NAME it's "you".
const HER_NAME = String(import.meta.env.VITE_HER_NAME ?? 'you');
const TARGET = HER_NAME.replace(/\s+/g, '').toLowerCase() || 'you';
// Your name, for the postcard sign-off. Empty keeps "Sophia & me".
const YOUR_NAME = String(import.meta.env.VITE_YOUR_NAME ?? '').trim();

const HEART = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

// Real rose photos (Wikimedia Commons, CC BY-SA — credits in README.md).
// Two of every three slots are red (bright red + deep crimson).
const RED = '/roses/rose-bright-red.png';
const CRIMSON = '/roses/rose-crimson.png';
const ROSE_PHOTOS = [
  RED, CRIMSON, '/roses/rose-pink.png',
  CRIMSON, RED, '/roses/rose-hotpink.png',
  RED, CRIMSON, '/roses/rose-white.png',
];

const NO_LABELS = ['No', 'Are you sure?', 'Really sure?', 'Think again!', 'Last chance…', 'You’re breaking my heart'];
const TIMES = ['17:00', '18:00', '19:00', '20:00', '21:00', '22:00'];
const FOODS = ['Italian', 'Steakhouse', 'Sushi', 'Mexican', 'Other'];
const FOOD_ICONS: Record<string, string> = {
  Italian: 'M6 3v6a2 2 0 0 0 4 0V3M8 11v10M17 3c-2 1.5-3 4-3 7h3v11',
  Steakhouse: 'M14 4c4 0 7 3 7 7 0 6-6 9-11 9-4 0-7-2-7-5 0-4 4-4 5-7s2-4 6-4zM15 10.5a1.5 1.5 0 1 0 0 .01',
  Sushi: 'M4 9a8 3.5 0 0 0 16 0a8 3.5 0 0 0-16 0v6a8 3.5 0 0 0 16 0V9M9 9a3 1.3 0 0 0 6 0a3 1.3 0 0 0-6 0',
  Mexican: 'M3 17a9 9 0 0 1 18 0zM7 13l1.5 1.5M12 11v2M17 13l-1.5 1.5',
  Other: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z',
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const W = 390;           // design width
const MIN_H = 740;       // shortest stage before we start shrinking

type Step = 'name' | 'ask' | 'when' | 'food' | 'done';

interface Flower {
  kind: 'rose' | 'heart' | 'rain';
  src: string; color: string; size: number;
  x0: number; y0: number; x1: number; y1: number; y2: number;
  rot: number; rot2: number;
  delay: number; dur: number; // the drift after the burst, in seconds
}
const HEART_COLORS = ['#E0344F', '#F48FB1', '#C2185B', '#FF6F91'];
const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

interface State {
  step: Step;
  pageAnim: '' | 'out' | 'in';
  scale: number; stageH: number;
  nameInput: string; nameError: boolean;
  noCount: number; noLeft: number; noTop: number;
  noWarn: boolean; noShake: boolean; noBlown: boolean;
  burst: number; burstX: number; burstY: number; flowers: Flower[];
  date: string; time: string; calY: number; calM: number;
  food: string; otherFood: string; restaurant: string;
  postcardUrl: string;
  sendState: 'idle' | 'sending' | 'sent' | 'failed';
  typing: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');
// "luna" → "Luna": restaurant and craving start with a capital letter.
const capFirst = (t: string) => { const v = t.trim(); return v ? v.charAt(0).toUpperCase() + v.slice(1) : ''; };
const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

function HeartIcon({ size, fill, style }: { size: number; fill: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} aria-hidden="true" style={style}><path d={HEART} /></svg>
  );
}

// ---------------------------------------------------------------- app

export default class App extends Component<object, State> {
  rootRef = createRef<HTMLDivElement>();
  noEl: HTMLButtonElement | null = null;
  timers: number[] = [];
  noArmed = false;
  pageBusy = false;
  lastDodge = 0;
  pcKey = '';
  postcardBlob: Blob | null = null;
  sentKey = '';

  constructor(props: object) {
    super(props);
    const now = new Date();
    this.state = {
      step: 'name', pageAnim: '', scale: 1, stageH: 844,
      nameInput: '', nameError: false,
      noCount: 0, noLeft: 0, noTop: 0, noWarn: false, noShake: false, noBlown: false,
      burst: 0, burstX: 0, burstY: 0, flowers: [],
      date: '', time: '', calY: now.getFullYear(), calM: now.getMonth(),
      food: '', otherFood: '', restaurant: '',
      postcardUrl: '', sendState: 'idle', typing: false,
    };
    // Preload so the roses are ready the instant No bursts.
    Array.from(new Set(ROSE_PHOTOS)).forEach((src) => { const im = new Image(); im.src = src; });
  }

  // ---- lifecycle

  componentDidMount() {
    this.fit();
    window.addEventListener('resize', this.fit);
    window.visualViewport?.addEventListener('resize', this.onViewportResize);
  }
  componentDidUpdate() { this.armNo(); this.maybePostcard(); this.maybeSend(); }
  componentWillUnmount() {
    this.timers.forEach((t) => clearTimeout(t));
    window.clearTimeout(this.centreTimer);
    window.removeEventListener('resize', this.fit);
    window.visualViewport?.removeEventListener('resize', this.onViewportResize);
  }

  // ---- keyboard: keep what she's typing in the middle of the visible area
  //
  // iPhone scrolls the field into view by itself and fires many resize
  // events while the keyboard slides up. Scrolling on each of them fights
  // Safari and makes the page jump, so wait until the keyboard has settled
  // and then scroll once.

  centreTimer = 0;
  lastVisH = 0;

  // The extra room below the page (so it can scroll far enough) is added on
  // touch, before the field is focused, so the layout doesn't change while
  // Safari is scrolling to the field.
  makeRoom = () => { if (!this.state.typing) this.setState({ typing: true }); };
  onFocusIn = (e: React.FocusEvent) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    this.makeRoom();
    this.lastVisH = window.visualViewport?.height ?? window.innerHeight;
    this.centreSoon(450); // in case the keyboard was already open (no resize)
  };
  onFocusOut = () => {
    this.later(() => {
      if (document.activeElement instanceof HTMLInputElement) return; // moved to another field
      window.clearTimeout(this.centreTimer);
      this.setState({ typing: false });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 120);
  };
  onViewportResize = () => {
    const h = window.visualViewport?.height ?? window.innerHeight;
    const shrank = h < this.lastVisH - 1;
    this.lastVisH = h;
    if (shrank) this.centreSoon(160); // keyboard still moving: restart the wait
  };
  centreSoon(ms: number) {
    window.clearTimeout(this.centreTimer);
    this.centreTimer = window.setTimeout(this.keepFocusedVisible, ms);
  }
  // Centres the focused field, or its [data-keep-visible] block (the whole
  // name card: heart + letter boxes), in the part of the screen she can see.
  keepFocusedVisible = () => {
    const el = document.activeElement;
    if (!(el instanceof HTMLInputElement)) return;
    const target = el.closest('[data-keep-visible]') ?? el;
    const vv = window.visualViewport;
    const visH = vv ? vv.height : window.innerHeight;
    const r = target.getBoundingClientRect();
    const want = r.height < visH ? (visH - r.height) / 2 : 8;
    const delta = Math.round(r.top - (vv ? vv.offsetTop : 0) - want);
    if (Math.abs(delta) > 6) window.scrollBy({ top: delta, behavior: 'smooth' });
  };

  later(fn: () => void, ms: number) { this.timers.push(window.setTimeout(fn, ms)); }

  // Scale the 390px-wide design to the phone; let its height stretch.
  // The on-screen keyboard also fires resize (it makes the screen shorter):
  // ignore that, or the whole page would shrink while she types. Only a
  // new width (rotating the phone) or a taller screen re-fits the layout.
  fitW = 0;
  fitH = 0;
  fit = () => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const typing = document.activeElement instanceof HTMLInputElement;
    if (this.fitW && vw === this.fitW && (typing || vh < this.fitH)) return;
    this.fitW = vw; this.fitH = vh;
    const scale = Math.min(vw / W, vh / MIN_H);
    this.setState({ scale, stageH: Math.max(MIN_H, Math.round(vh / scale)) });
  };

  // Heart iris: the page closes into a shrinking heart, then the next page opens out of one.
  go(step: Step) {
    if (this.pageBusy || step === this.state.step) return;
    // Each new page starts at the top, even if the keyboard had scrolled us down.
    const show = (extra: Partial<State>) => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      window.scrollTo(0, 0);
      this.setState({ step, typing: false, ...extra } as State);
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { show({}); return; }
    this.pageBusy = true;
    this.setState({ pageAnim: 'out' });
    this.later(() => {
      show({ pageAnim: 'in' });
      this.later(() => { this.pageBusy = false; this.setState({ pageAnim: '' }); }, 820);
    }, 800);
  }

  // ---- the No button: 1 s banner · 2 s shake · 3 s burst into roses

  armNo() {
    const s = this.state;
    if (s.step === 'ask' && !s.pageAnim && !s.noBlown && !this.noArmed) {
      this.noArmed = true;
      this.later(() => {
        if (this.state.step !== 'ask') { this.noArmed = false; return; }
        this.setState({ noWarn: true });
        this.later(() => this.setState({ noShake: true }), 1000);
        this.later(() => this.blowNo(), 2000);
      }, 1000);
    }
  }

  blowNo() {
    const s = this.state;
    if (s.step !== 'ask' || s.noBlown) return;
    const H = s.stageH;
    let ox = 260, oy = H * 0.64;
    const root = this.rootRef.current;
    if (this.noEl && root) {
      const r = root.getBoundingClientRect(), b = this.noEl.getBoundingClientRect();
      const k = r.width / W || 1;
      ox = (b.left + b.width / 2 - r.left) / k;
      oy = (b.top + b.height / 2 - r.top) / k;
    }
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const out = (count: number, i: number, min: number, max: number, size: number) => {
      const a = (i / count) * Math.PI * 2 + rnd(0, 0.5);
      const dist = rnd(min, max);
      return {
        x1: Math.round(Math.max(4, Math.min(W - size - 4, ox + Math.cos(a) * dist - size / 2))),
        y1: Math.round(Math.max(4, Math.min(H - size - 4, oy + Math.sin(a) * dist - size / 2))),
      };
    };
    // 1) real roses burst out of the button, then drift down
    const roses: Flower[] = Array.from({ length: 24 }, (_, i) => {
      const size = Math.round(rnd(64, 116));
      const { x1, y1 } = out(24, i, 90, 260, size);
      const rot = Math.round(rnd(-150, 150));
      return {
        kind: 'rose', src: ROSE_PHOTOS[i % ROSE_PHOTOS.length], color: '', size,
        x0: ox - size / 2, y0: oy - size / 2, x1, y1, rot,
        y2: Math.min(H - size * 0.6, y1 + Math.round(rnd(120, 260))),
        rot2: rot + Math.round(rnd(-90, 90)),
        delay: rnd(0, 0.4), dur: rnd(4.2, 5.4),
      };
    });
    // 2) beating hearts burst out with them, then float up
    const hearts: Flower[] = Array.from({ length: 16 }, (_, i) => {
      const size = Math.round(rnd(26, 54));
      const { x1, y1 } = out(16, i + 0.5, 60, 210, size);
      const rot = Math.round(rnd(-25, 25));
      return {
        kind: 'heart', src: '', color: HEART_COLORS[i % HEART_COLORS.length], size,
        x0: ox - size / 2, y0: oy - size / 2, x1, y1, rot,
        y2: y1 - Math.round(rnd(140, 320)), rot2: -rot,
        delay: rnd(0, 0.6), dur: rnd(3.6, 5),
      };
    });
    // 3) and a rain of roses falls from the top of the screen
    const rain: Flower[] = Array.from({ length: 16 }, (_, i) => {
      const size = Math.round(rnd(54, 96));
      const x = Math.round((i + rnd(0.1, 0.9)) * (W / 16) - size / 2);
      const y0 = -size - Math.round(rnd(0, 140));
      const rot = Math.round(rnd(-60, 60));
      return {
        kind: 'rain', src: ROSE_PHOTOS[(i * 2) % ROSE_PHOTOS.length], color: '', size,
        x0: x, y0, x1: x + Math.round(rnd(-40, 40)), y1: y0, y2: H + 20, rot,
        rot2: rot + Math.round(rnd(160, 360)) * (Math.random() < 0.5 ? -1 : 1),
        delay: rnd(0, 1.8), dur: rnd(3.6, 5.2),
      };
    });
    const flowers = [...rain, ...roses, ...hearts];
    this.setState({ noBlown: true, burst: 1, burstX: ox, burstY: oy, flowers });
    this.later(() => this.setState({ burst: 2 }), 60);
    this.later(() => this.setState({ burst: 3 }), 1150);
    this.later(() => this.setState({ flowers: [] }), 8500);
  }

  // Touch: pointerdown fires the instant a finger lands, so the button jumps
  // away before the tap completes. The guard stops the follow-up click from
  // moving it twice or landing on Yes by accident.
  dodgeNo = (e: ReactPointerEvent | ReactMouseEvent) => {
    const s = this.state;
    const now = Date.now();
    if (s.noBlown || now - this.lastDodge < 400) return;
    this.lastDodge = now;
    if (e.type === 'pointerdown') e.preventDefault();
    const nextLabel = NO_LABELS[Math.min(s.noCount + 1, NO_LABELS.length - 1)];
    const estW = Math.min(366, nextLabel.length * 10.5 + 60);
    this.setState((st) => ({
      noCount: st.noCount + 1,
      noLeft: Math.round(12 + Math.random() * Math.max(0, W - 24 - estW)),
      noTop: Math.round(st.stageH - 264 + Math.random() * 190),
    }));
  };

  sayYes = () => {
    if (Date.now() - this.lastDodge < 400) return;
    this.go('when');
  };

  // ---- name check

  onName = (value: string) => {
    const v = value.replace(/\s+/g, '').slice(0, TARGET.length);
    const full = v.length === TARGET.length;
    const match = v.toLowerCase() === TARGET;
    this.setState({ nameInput: v, nameError: full && !match });
    if (full && match) this.later(() => this.go('ask'), 700);
  };

  submitName = (e: FormEvent) => {
    e.preventDefault();
    if (this.state.nameInput.toLowerCase() === TARGET) { this.setState({ nameError: false }); this.go('ask'); }
    else this.setState({ nameError: true });
  };

  // ---- derived values

  displayName() {
    const t = this.state.nameInput.trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'you';
  }
  foodName() {
    const s = this.state;
    return s.food === 'Other' ? (capFirst(s.otherFood) || 'Something else') : s.food;
  }
  restaurantName() { return capFirst(this.state.restaurant); }
  dateLabel() {
    if (!this.state.date) return '';
    const [yy, mm, dd] = this.state.date.split('-');
    return dd + '/' + mm + '/' + yy;
  }

  // ---- postcard + email when she reaches the end

  maybePostcard() {
    const s = this.state;
    if (s.step !== 'done') return;
    const key = [s.nameInput, s.date, s.time, s.food, s.otherFood, s.restaurant].join('|');
    if (key === this.pcKey) return;
    this.pcKey = key;
    loadPostcardFonts().then(() => {
      if (this.pcKey !== key) return;
      const canvas = drawPostcard({
        name: s.nameInput, yourName: YOUR_NAME, date: s.date, time: s.time,
        food: this.foodName(), foodPicked: s.food, restaurant: this.restaurantName(),
      });
      canvas.toBlob((blob) => { this.postcardBlob = blob; });
      this.setState({ postcardUrl: canvas.toDataURL('image/png') });
    });
  }

  maybeSend() {
    const s = this.state;
    if (s.step !== 'done') return;
    const key = [s.date, s.time, s.food, s.otherFood, s.restaurant].join('|');
    if (key === this.sentKey) return;
    this.sentKey = key;
    this.send();
  }

  send = async () => {
    const s = this.state;
    this.setState({ sendState: 'sending' });
    try {
      const res = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: this.displayName(), date: this.dateLabel(), time: s.time,
          food: this.foodName(), restaurant: this.restaurantName(),
        }),
      });
      this.setState({ sendState: res.ok ? 'sent' : 'failed' });
    } catch {
      this.setState({ sendState: 'failed' });
    }
  };

  // iPhones ignore download links for images; the share sheet has "Save Image".
  savePostcard = async (e: ReactMouseEvent<HTMLAnchorElement>) => {
    const blob = this.postcardBlob;
    if (!blob || !navigator.canShare) return;
    const file = new File([blob], 'our-date-postcard.png', { type: 'image/png' });
    if (!navigator.canShare({ files: [file] })) return;
    e.preventDefault();
    try { await navigator.share({ files: [file], title: 'Our date' }); } catch { /* she closed the sheet */ }
  };

  // ---------------------------------------------------------------- render

  render() {
    const s = this.state;
    const pageClass = 'page' + (s.pageAnim === 'out' ? ' page-out' : s.pageAnim === 'in' ? ' page-in' : '');
    return (
      // The viewport takes the stage's real (scaled) height so the page can
      // scroll: when the keyboard opens, the phone slides the field into view.
      <div
        className="viewport"
        style={{ height: Math.round(s.stageH * s.scale) + (s.typing ? Math.round(this.fitH * 0.6) : 0) }}
        onFocus={this.onFocusIn}
        onBlur={this.onFocusOut}
      >
        <div
          ref={this.rootRef}
          className="stage"
          style={{ height: s.stageH, transform: `scale(${s.scale})` }}
        >
          <div className={pageClass}>
            {s.step === 'name' && this.renderName()}
            {s.step === 'ask' && this.renderAsk()}
            {s.step === 'when' && this.renderWhen()}
            {s.step === 'food' && this.renderFood()}
            {s.step === 'done' && this.renderDone()}
          </div>
        </div>
      </div>
    );
  }

  renderName() {
    const s = this.state;
    const len = TARGET.length;
    const boxGap = len > 7 ? 6 : 10;
    const boxW = Math.max(28, Math.min(52, Math.floor((300 - boxGap * (len - 1)) / len)));
    const chars = s.nameInput.split('');
    const letters = Array.from({ length: len }, (_, i) => ({
      ch: (chars[i] || '').toUpperCase(),
      ok: i < chars.length && chars[i].toLowerCase() === TARGET[i],
      bad: i < chars.length && chars[i].toLowerCase() !== TARGET[i],
      active: i === chars.length,
    }));
    const okCount = letters.filter((l) => l.ok).length;
    const badCount = letters.filter((l) => l.bad).length;
    const charged = okCount === len;
    const fillH = Math.round((18.35 * okCount / len) * 100) / 100;
    const chargeText = charged ? 'Heart full!'
      : badCount > 0 ? 'Oops, that letter does not fit'
      : okCount === 0 ? 'Every right letter fills the heart'
      : 'Filling up… ' + Math.round(100 * okCount / len) + '%';
    const nameOk = s.nameInput.toLowerCase() === TARGET;
    const box: React.CSSProperties = { width: boxW, height: 60, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'DM Serif Display', serif", fontSize: 28 };

    return (
      <>
        <HeartIcon size={30} fill="#F8BBD0" style={{ position: 'absolute', left: 28, top: 64, transform: 'rotate(-15deg)' }} />
        <HeartIcon size={22} fill="#F48FB1" style={{ position: 'absolute', left: 330, top: 110, transform: 'rotate(14deg)' }} />
        <HeartIcon size={16} fill="#F8BBD0" style={{ position: 'absolute', left: 290, top: 52 }} />
        <HeartIcon size={40} fill="#F8BBD0" style={{ position: 'absolute', left: 318, bottom: 84, transform: 'rotate(-10deg)' }} />
        <HeartIcon size={20} fill="#F48FB1" style={{ position: 'absolute', left: 36, bottom: 54, transform: 'rotate(18deg)' }} />
        <form onSubmit={this.submitName} style={{ position: 'relative', height: '100%', padding: '40px 24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 18, margin: 0, textAlign: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 999, background: '#FFFFFF', color: '#C2185B', fontSize: 13, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C2185B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
            Date night
          </span>
          <h1 className="title" style={{ margin: '4px 0 0', fontSize: 46 }}>Hi there.<br />Who's this?</h1>
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5, color: '#7A2E4D', maxWidth: 300 }}>Only the right person can open this.</p>
          <div data-keep-visible onPointerDown={this.makeRoom} style={{ width: '100%', marginTop: 12, padding: '28px 18px 24px', borderRadius: 28, background: '#FFFFFF', boxShadow: '0 18px 40px rgba(194, 24, 91, 0.14)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div className={charged ? 'heart-full' : ''} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <svg width="112" height="96" viewBox="1 2.5 22 19.5" role="img" aria-label={chargeText}>
                <defs><clipPath id="heart-clip"><path d={HEART} /></clipPath></defs>
                <path d={HEART} fill="#FCE4EC" />
                <rect className="heart-level" x="0" y={21.35 - fillH} width="24" height={fillH} fill="#C2185B" clipPath="url(#heart-clip)" />
                <path d={HEART} fill="none" stroke="#C2185B" strokeWidth="1.1" />
              </svg>
              <p aria-live="polite" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#C2185B' }}>{chargeText}</p>
            </div>
            <label htmlFor="secret-letters" className="label">Your name</label>
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', gap: boxGap }}>
              {letters.map((l, i) => l.ok ? (
                <div key={i} aria-hidden="true" style={{ ...box, border: '2px solid #C2185B', background: '#FCE4EC', color: '#6B1238' }}>{l.ch}</div>
              ) : l.bad ? (
                <div key={i} aria-hidden="true" style={{ ...box, border: '2px solid #A3123F', background: '#FDECEF', color: '#A3123F', textDecoration: 'line-through' }}>{l.ch}</div>
              ) : l.active ? (
                <div key={i} aria-hidden="true" style={{ ...box, border: '2px solid #C2185B', background: '#FFFFFF', boxShadow: '0 0 0 4px #F8D3DF' }}><span style={{ width: 2, height: 26, background: '#C2185B' }} /></div>
              ) : (
                <div key={i} aria-hidden="true" style={{ ...box, border: '2px dashed #F3B6C9', background: '#FFF7FA' }} />
              ))}
              <input
                id="secret-letters" name="secret-letters" type="text" inputMode="text" autoComplete="one-time-code" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go"
                maxLength={len} value={s.nameInput} onChange={(e) => this.onName(e.target.value)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.01, border: 'none', background: 'transparent', color: 'transparent', caretColor: 'transparent', fontSize: 17, cursor: 'text' }}
              />
            </div>
            {s.nameError && <p role="alert" style={{ margin: 0, fontSize: 15, color: '#A3123F' }}>Hmm, that's not the name I was hoping for. Try again?</p>}
            {nameOk && <p role="status" style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#C2185B' }}>That's you! Opening…</p>}
          </div>
          <button type="submit" className="btn-primary" style={{ marginTop: 8 }}>Open my invitation</button>
        </form>
      </>
    );
  }

  renderAsk() {
    const s = this.state;
    const warned = s.noWarn || s.noBlown;
    const noLabel = NO_LABELS[Math.min(s.noCount, NO_LABELS.length - 1)];
    const noClass = s.noShake && !s.noBlown ? 'no-shake' : '';
    const noProps = {
      type: 'button' as const, className: noClass,
      ref: (el: HTMLButtonElement | null) => { if (el) this.noEl = el; },
      onClick: this.dodgeNo, onMouseEnter: this.dodgeNo, onPointerDown: this.dodgeNo,
    };
    const noStyle: React.CSSProperties = { touchAction: 'none', border: '2px solid #C2185B', borderRadius: 999, background: '#FFFFFF', color: '#C2185B', fontFamily: 'inherit', fontWeight: 600, cursor: 'pointer' };
    return (
      <>
        <div className="screen" style={{ padding: '96px 32px 40px', alignItems: 'center', gap: 28, textAlign: 'center' }}>
          <HeartIcon size={72} fill="#C2185B" />
          <p style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#7A2E4D' }}>Hey {this.displayName()},</p>
          <h1 className="title" style={{ fontSize: 46 }}>Will you go out with me?</h1>
          <p role="status" aria-hidden={!warned} style={{ margin: '0 -14px', padding: '15px 16px', borderRadius: 999, background: '#FFFFFF', boxShadow: '0 12px 30px rgba(194, 24, 91, 0.18)', fontSize: 17, lineHeight: 1.2, fontWeight: 700, whiteSpace: 'nowrap', color: '#C2185B', opacity: warned ? 1 : 0, transform: `translateY(${warned ? 0 : 14}px) scale(${warned ? 1 : 0.92})`, transition: 'opacity .45s ease, transform .45s cubic-bezier(.2,.9,.3,1.3)' }}>
            I'll make it easier for you
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
            <button type="button" onClick={this.sayYes} style={{ border: 'none', borderRadius: 999, background: '#C2185B', color: '#FFFFFF', fontFamily: 'inherit', fontWeight: 700, cursor: 'pointer', fontSize: 24 + s.noCount * 5, padding: `${18 + s.noCount * 3}px ${52 + s.noCount * 7}px`, minHeight: 64 }}>Yes</button>
            {s.noCount === 0 && !s.noBlown && (
              <button {...noProps} style={{ ...noStyle, fontSize: 22, padding: '18px 44px', minHeight: 64 }}>No</button>
            )}
          </div>
        </div>
        {s.noCount > 0 && !s.noBlown && (
          <button {...noProps} style={{ ...noStyle, position: 'absolute', left: s.noLeft, top: s.noTop, fontSize: 19, padding: '16px 28px', minHeight: 58, whiteSpace: 'nowrap', transition: 'left .25s ease, top .25s ease' }}>{noLabel}</button>
        )}
        {s.noBlown && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', left: s.burstX - 40, top: s.burstY - 40, width: 80, height: 80, borderRadius: 999, border: '4px solid #F48FB1', pointerEvents: 'none', transform: `scale(${s.burst >= 2 ? 3 : 0.3})`, opacity: s.burst >= 2 ? 0 : 0.9, transition: 'transform .6s ease-out, opacity .6s ease-out' }} />
            {s.flowers.map((f, i) => {
              const p = s.burst;
              const fly = 'left 1s cubic-bezier(.15,.85,.3,1), top 1s cubic-bezier(.15,.85,.3,1), transform 1s ease-out';
              const d = f.delay.toFixed(2), t = f.dur.toFixed(2);
              let left = f.x0, top = f.y0, rot = 0, sc = 0.2, op = 1, tr = 'none';
              if (f.kind === 'rain') {
                sc = 1; rot = f.rot;
                if (p === 3) {
                  left = f.x1; top = f.y2; rot = f.rot2;
                  tr = `top ${t}s cubic-bezier(.4,.1,.7,1) ${d}s, left ${t}s ease-in-out ${d}s, transform ${t}s linear ${d}s`;
                }
              } else if (p >= 2) {
                left = f.x1; sc = 1;
                top = p === 3 ? f.y2 : f.y1;
                rot = p === 3 ? f.rot2 : f.rot;
                op = p === 3 ? 0 : 1;
                tr = p === 2 ? fly
                  : `top ${t}s ease-in-out ${d}s, transform ${t}s ease-in-out ${d}s, opacity 1.4s ease ${(f.dur * 0.7 + f.delay).toFixed(2)}s`;
              }
              return (
                <div key={i} aria-hidden="true" style={{
                  position: 'absolute', width: f.size, height: f.size, pointerEvents: 'none',
                  left, top, opacity: op, transition: tr,
                  transform: `rotate(${rot}deg) scale(${sc})`,
                  filter: f.kind === 'heart' ? 'drop-shadow(0 2px 3px rgba(120, 20, 60, 0.25))' : 'drop-shadow(0 3px 4px rgba(120, 20, 60, 0.28))',
                }}>
                  {f.kind === 'heart' ? (
                    <svg viewBox="0 0 24 24" width="100%" height="100%" className="heart-beat" style={{ display: 'block', animationDelay: `-${d}s` }}>
                      <path d={HEART_PATH} fill={f.color} />
                    </svg>
                  ) : (
                    <img src={f.src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                  )}
                </div>
              );
            })}
          </>
        )}
      </>
    );
  }

  renderWhen() {
    const s = this.state;
    const today = todayIso();
    const now = new Date();
    const { calY, calM } = s;
    const firstDow = (new Date(calY, calM, 1).getDay() + 6) % 7;
    const daysIn = new Date(calY, calM + 1, 0).getDate();
    const canPrev = calY > now.getFullYear() || (calY === now.getFullYear() && calM > now.getMonth());
    const shiftMonth = (delta: number) => {
      const m = calM + delta;
      this.setState({ calY: calY + Math.floor(m / 12), calM: ((m % 12) + 12) % 12 });
    };
    const dateLabel = this.dateLabel();
    const ready = !!(s.date && s.time);
    const navBtn: React.CSSProperties = { width: 44, height: 44, border: 'none', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' };
    const chev = (d: string) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
    const dayBtn: React.CSSProperties = { height: 40, border: 'none', background: 'transparent', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 };
    const dot: React.CSSProperties = { width: 38, height: 38, borderRadius: 999, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center' };

    return (
      <div className="screen" style={{ padding: '20px 28px 28px', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <button type="button" className="btn-back" onClick={() => this.go('ask')}>Back</button>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#7A2E4D' }}>Step 1 of 2</span>
        </div>
        <h1 className="title" style={{ fontSize: 34 }}>Yay! When are you free?</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span id="day-label" className="label">Day</span>
            <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '0.04em', color: dateLabel ? '#6B1238' : '#9B5C77' }}>{dateLabel || 'DD/MM/YYYY'}</span>
          </div>
          <div style={{ background: '#FFFFFF', borderRadius: 22, padding: '8px 10px 10px', boxShadow: '0 10px 28px rgba(194, 24, 91, 0.10)', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button type="button" aria-label="Previous month" disabled={!canPrev} onClick={() => shiftMonth(-1)}
                style={{ ...navBtn, background: canPrev ? '#FCE4EC' : 'transparent', color: canPrev ? '#C2185B' : '#E8B9CA', cursor: canPrev ? 'pointer' : 'default' }}>{chev('M15 18l-6-6 6-6')}</button>
              <span aria-live="polite" style={{ fontFamily: "'DM Serif Display', serif", fontSize: 21, color: '#6B1238' }}>{MONTHS[calM]} {calY}</span>
              <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} style={{ ...navBtn, background: '#FCE4EC', color: '#C2185B', cursor: 'pointer' }}>{chev('M9 18l6-6-6-6')}</button>
            </div>
            <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', textAlign: 'center', fontSize: 12, fontWeight: 700, color: '#7A2E4D', letterSpacing: '0.04em' }}>
              {['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].map((d) => <span key={d}>{d}</span>)}
            </div>
            <div role="group" aria-labelledby="day-label" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: 2 }}>
              {Array.from({ length: firstDow }, (_, i) => <span key={'b' + i} aria-hidden="true" />)}
              {Array.from({ length: daysIn }, (_, i) => {
                const n = i + 1;
                const iso = calY + '-' + pad(calM + 1) + '-' + pad(n);
                const past = iso < today, sel = iso === s.date, isToday = iso === today;
                const aria = pad(n) + '/' + pad(calM + 1) + '/' + calY + (isToday ? ', today' : '');
                if (past) return <button key={n} type="button" disabled aria-label={aria} style={{ ...dayBtn, cursor: 'default', color: '#D9AFC0', fontSize: 15 }}>{n}</button>;
                return (
                  <button key={n} type="button" aria-pressed={sel} aria-label={aria} onClick={() => this.setState({ date: iso })} style={dayBtn}>
                    <span style={sel ? { ...dot, background: '#C2185B', color: '#FFFFFF', fontWeight: 700 }
                      : isToday ? { ...dot, border: '2px solid #C2185B', color: '#C2185B', fontWeight: 700 }
                      : { ...dot, color: '#6B1238', fontWeight: 500 }}>{n}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span id="time-label" className="label">Time</span>
          <div role="group" aria-labelledby="time-label" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            {TIMES.map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={s.time === t} onClick={() => this.setState({ time: t })} style={{ minHeight: 44, fontSize: 17 }}>{t}</button>
            ))}
          </div>
        </div>
        <div style={{ flexGrow: 1 }} />
        <button type="button" className="btn-primary" disabled={!ready} onClick={() => this.go('food')}>
          {ready ? 'Next: pick the food' : 'Pick a day and a time'}
        </button>
      </div>
    );
  }

  renderFood() {
    const s = this.state;
    const ready = !!s.food && (s.food !== 'Other' || !!s.otherFood.trim());
    return (
      <div className="screen" style={{ padding: '24px 28px 32px', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <button type="button" className="btn-back" onClick={() => this.go('when')}>Back</button>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#7A2E4D' }}>Step 2 of 2</span>
        </div>
        <h1 className="title" style={{ fontSize: 40 }}>What are we eating?</h1>
        <div role="group" aria-label="Type of food" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          {FOODS.map((f) => {
            const sel = s.food === f;
            return (
              <button key={f} type="button" className="chip" aria-pressed={sel} onClick={() => this.setState({ food: f })}
                style={{ gridColumn: f === 'Other' ? '1 / -1' : 'auto', minHeight: 72, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '0 10px' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={sel ? 'currentColor' : '#C2185B'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={FOOD_ICONS[f]} /></svg>
                {f}
              </button>
            );
          })}
        </div>
        {s.food === 'Other' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: -6 }}>
            <label htmlFor="other-food" className="label">What are you craving?</label>
            <input id="other-food" type="text" className="text-input" maxLength={40} autoCapitalize="sentences" value={s.otherFood}
              onChange={(e) => this.setState({ otherFood: e.target.value.slice(0, 40) })}
              placeholder="Greek, tapas, brunch…" style={{ borderColor: '#C2185B' }} />
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="restaurant" className="label">Restaurant <span style={{ fontWeight: 400, color: '#7A2E4D' }}>(optional)</span></label>
          <input id="restaurant" type="text" className="text-input" maxLength={80} autoCapitalize="words" value={s.restaurant}
            onChange={(e) => this.setState({ restaurant: e.target.value })} placeholder="Any place you have in mind?" />
        </div>
        <div style={{ flexGrow: 1 }} />
        <button type="button" className="btn-primary" disabled={!ready} onClick={() => this.go('done')}>
          {ready ? 'Confirm our date' : s.food === 'Other' ? 'Tell me what you’re craving' : 'Pick a type of food'}
        </button>
      </div>
    );
  }

  renderDone() {
    const s = this.state;
    const status = {
      idle: '', sending: 'Sending your answers…',
      sent: 'Your answers are on their way. ♥',
      failed: 'Couldn’t send your answers.',
    }[s.sendState];
    return (
      <div className="screen" style={{ padding: '36px 24px 24px', alignItems: 'center', gap: 14, textAlign: 'center' }}>
        <h1 className="title" style={{ fontSize: 46 }}>It's a date!</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.45, color: '#7A2E4D', maxWidth: 300 }}>Can't wait, {this.displayName()}. Here's a little postcard to keep.</p>
        <div style={{ width: 225, height: 400, flex: 'none', borderRadius: 14, overflow: 'hidden', background: '#FCE4EA', boxShadow: '0 18px 40px rgba(194, 24, 91, 0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(-1.5deg)' }}>
          {s.postcardUrl
            ? <img src={s.postcardUrl} alt={'Postcard: our date on ' + this.dateLabel() + ' at ' + s.time + ', ' + this.foodName()} style={{ width: '100%', height: '100%', display: 'block' }} />
            : <span style={{ fontSize: 15, color: '#7A2E4D' }}>Drawing your postcard…</span>}
        </div>
        <div style={{ flexGrow: 1 }} />
        {s.postcardUrl ? (
          <a className="btn-primary" href={s.postcardUrl} download="our-date-postcard.png" onClick={this.savePostcard}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
            Save postcard
          </a>
        ) : (
          <button type="button" className="btn-primary" disabled>Save postcard</button>
        )}
        <p role="status" style={{ margin: 0, minHeight: 20, fontSize: 14, fontWeight: 600, color: s.sendState === 'failed' ? '#A3123F' : '#C2185B' }}>{status}</p>
        {s.sendState === 'failed' && <button type="button" className="btn-outline" onClick={this.send}>Try sending again</button>}
      </div>
    );
  }
}
