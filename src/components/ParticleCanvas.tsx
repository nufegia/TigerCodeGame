import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../engine/sound';
import type { Rating } from '../engine/types';

export type FeverTier = 0 | 1 | 2 | 3;

export interface BoxRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  kind:
    | 'spark'
    | 'spike'
    | 'diamond'
    | 'ring'
    | 'wingArc'
    | 'ember'
    | 'edgeStreak'
    | 'starFlint';
  angle?: number;
  spin?: number;
  maxRadius?: number;
  arcOffset?: number;
  arcCurve?: number;
}

interface HomingOrb {
  x: number;
  y: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  t: number;
  speed: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface ShockFrame {
  left: number;
  top: number;
  right: number;
  bottom: number;
  expand: number;
  speed: number;
  color: string;
  alpha: number;
  style: 'rect' | 'brackets';
}

interface Speedline {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  width: number;
}

interface JaggedBolt {
  pts: Array<{ x: number; y: number }>;
  color: string;
  alpha: number;
  width: number;
}

interface FlankCalloutItem {
  x: number;
  y: number;
  vy: number;
  title: string;
  subtext: string;
  color: string;
  alpha: number;
  age: number;
  align: 'left' | 'right' | 'center';
  compact: boolean;
  measuredW: number;
}

interface CornerFlare {
  color: string;
  alpha: number;
}

interface VignetteFlash {
  color: string;
  alpha: number;
}

export interface ParticleCanvasHandle {
  perimeterImpact: (
    rect: BoxRect,
    color: string,
    intensity: 'jab' | 'heavy' | 'counter'
  ) => void;
  perimeterGuardBreak: (rect: BoxRect) => void;
  bossKoExplosion: (rect: BoxRect) => void;
  horizontalRailBurst: (y: number, rect: BoxRect, color: string) => void;
  soulOrbs: (
    startX: number,
    startY: number,
    targetX: number,
    targetY: number,
    color: string,
    count?: number
  ) => void;
  screenCornerFlares: (color: string) => void;
  keyToBorderBolt: (
    x1: number,
    y1: number,
    targetX: number,
    targetY: number,
    color: string
  ) => void;
  flankCallout: (
    x: number,
    y: number,
    title: string,
    subtext: string,
    color: string,
    align: 'left' | 'right'
  ) => void;
  burst: (
    x: number,
    y: number,
    color: string,
    count?: number,
    rating?: Rating
  ) => void;
  scorePop: (x: number, y: number, text: string, color: string) => void;
  keycapRipple: (x: number, y: number, color: string) => void;
  launchShockwave: (x: number, y: number, color: string) => void;
  vignettePulse: (color: string, intensity?: number) => void;
  laserBeam: (x1: number, y1: number, x2: number, y2: number, color?: string) => void;
}

interface ParticleCanvasProps {
  enabled: boolean;
  feverTier?: FeverTier;
}

const PALETTE_HARMONIES: Record<string, string[]> = {
  '#00F5D4': ['#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', '#38BDF8'],
  '#FFB020': ['#F59E0B', '#FB923C', '#FF5A5F', '#FACC15', '#10B981'],
  '#FF4D2E': ['#FF5A5F', '#F97316', '#F59E0B', '#FB7185', '#FACC15'],
  '#F43F5E': ['#E11D48', '#FF5A5F', '#F97316', '#FB7185', '#F59E0B'],
};

function pickHarmonyColor(base: string): string {
  const list = PALETTE_HARMONIES[base];
  if (!list) return Math.random() < 0.2 ? '#FFFFFF' : base;
  return list[Math.floor(Math.random() * list.length)];
}

function buildJaggedPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments = 6,
  jitter = 18
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const offset = (Math.random() - 0.5) * 2 * jitter * envelope;
    pts.push({
      x: x1 + dx * t + nx * offset,
      y: y1 + dy * t + ny * offset,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

const MAX_PARTICLES = 150;
const CALLOUT_FONT_MAIN = '800 26px "MiSans", "PingFang SC", sans-serif';
const CALLOUT_FONT_COMPACT = '900 24px ui-monospace, "JetBrains Mono", monospace';
const CALLOUT_FONT_SUB = '700 12px ui-monospace, "JetBrains Mono", monospace';

export const ParticleCanvas = React.forwardRef<
  ParticleCanvasHandle,
  ParticleCanvasProps
>(({ enabled, feverTier = 0 }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const orbsRef = useRef<HomingOrb[]>([]);
  const framesRef = useRef<ShockFrame[]>([]);
  const speedlinesRef = useRef<Speedline[]>([]);
  const boltsRef = useRef<JaggedBolt[]>([]);
  const calloutsRef = useRef<FlankCalloutItem[]>([]);
  const flaresRef = useRef<CornerFlare | null>(null);
  const vignetteRef = useRef<VignetteFlash | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const reducedMotionRef = useRef(false);
  const feverTierRef = useRef<FeverTier>(feverTier);
  const enabledRef = useRef(enabled);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });

  feverTierRef.current = feverTier;
  enabledRef.current = enabled;

  const ensureLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);

    const resize = () => {
      const c = canvasRef.current;
      if (!c) return;
      // 1.25x cap preserves crisp neon edges while cutting Retina fill-rate by >2x
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = window.innerWidth;
      const h = window.innerHeight;
      sizeRef.current = { w, h, dpr };
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      ctxRef.current = c.getContext('2d', { alpha: true });
    };
    resize();
    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const ctx = ctxRef.current;
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const rawDt = lastTimeRef.current ? (now - lastTimeRef.current) / 16.667 : 1;
      lastTimeRef.current = now;
      const dt = Math.max(0.25, Math.min(1.8, rawDt));

      const { w, h, dpr } = sizeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const tier = feverTierRef.current;

      // Single analyser read per frame for playful Nintendo edge spectrum bars
      let audioActive = false;
      ctx.globalCompositeOperation = 'source-over';

      if (enabledRef.current && !reducedMotionRef.current) {
        const bands = soundEngine.getSpectrumBands(10);
        let peak = 0;
        for (let i = 0; i < bands.length; i++) {
          if (bands[i] > peak) peak = bands[i];
        }
        audioActive = peak > 0.025;
        if (audioActive || tier > 0) {
          const eqColor =
            tier === 3 ? '#0EA5E9' : tier === 2 ? '#FF5A5F' : '#F59E0B';
          const bandGap = (h * 0.48) / bands.length;
          const startY = h * 0.26;
          const barH = Math.max(3, bandGap * 0.34);
          ctx.fillStyle = eqColor;

          for (let i = 0; i < bands.length; i++) {
            const val = Math.max(tier * 0.07, bands[i]);
            const barLen = 3 + val * 22;
            const y = startY + i * bandGap;
            ctx.globalAlpha = 0.38 + val * 0.5;
            ctx.fillRect(0, y, barLen, barH);
            ctx.fillRect(w - barLen, y, barLen, barH);
          }
        }
      }

      // 2. Edge-only neon rim pulse (ZERO full-screen gradient fillRect!)
      if (vignetteRef.current) {
        const vf = vignetteRef.current;
        vf.alpha -= 0.032 * dt;
        if (vf.alpha <= 0) {
          vignetteRef.current = null;
        } else {
          ctx.strokeStyle = vf.color;
          ctx.globalAlpha = Math.min(0.22, vf.alpha * 0.45);
          ctx.lineWidth = 14 * Math.min(1, vf.alpha * 2);
          ctx.strokeRect(4, 4, w - 8, h - 8);

          ctx.globalAlpha = Math.min(0.85, vf.alpha * 1.4);
          ctx.lineWidth = 2.5;
          ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
        }
      }

      // 3. 4-Corner Viewport Plasma Chevrons
      if (flaresRef.current) {
        const fl = flaresRef.current;
        fl.alpha -= 0.052 * dt;
        if (fl.alpha <= 0) {
          flaresRef.current = null;
        } else {
          const arm = 58 * (1.16 - fl.alpha * 0.2);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(14 + arm, 14);
          ctx.lineTo(14, 14);
          ctx.lineTo(14, 14 + arm);

          ctx.moveTo(w - 14 - arm, 14);
          ctx.lineTo(w - 14, 14);
          ctx.lineTo(w - 14, 14 + arm);

          ctx.moveTo(w - 14 - arm, h - 14);
          ctx.lineTo(w - 14, h - 14);
          ctx.lineTo(w - 14, h - 14 - arm);

          ctx.moveTo(14 + arm, h - 14);
          ctx.lineTo(14, h - 14);
          ctx.lineTo(14, h - 14 - arm);

          ctx.globalAlpha = fl.alpha * 0.35;
          ctx.strokeStyle = fl.color;
          ctx.lineWidth = 7;
          ctx.stroke();

          ctx.globalAlpha = fl.alpha;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // 4. Subtle ambient fever embers along viewport edges
      if (enabledRef.current && !reducedMotionRef.current && tier > 0) {
        const spawnProb = (tier === 3 ? 0.38 : tier === 2 ? 0.24 : 0.14) * dt;
        if (Math.random() < spawnProb && particlesRef.current.length < MAX_PARTICLES) {
          const isLeft = Math.random() < 0.5;
          const x = isLeft
            ? Math.random() * (w * 0.08)
            : w - Math.random() * (w * 0.08);
          const emberColor =
            tier === 3
              ? pickHarmonyColor('#00F5D4')
              : tier === 2
                ? pickHarmonyColor('#FF4D2E')
                : pickHarmonyColor('#FFB020');
          particlesRef.current.push({
            x,
            y: h + 8,
            vx: (Math.random() - 0.5) * 0.6,
            vy: -(2.4 + Math.random() * (1.8 + tier * 0.7)),
            size: 2.0 + Math.random() * 1.8,
            alpha: 0.78,
            decay: 0.008 + Math.random() * 0.004,
            color: emberColor,
            kind: Math.random() < 0.35 ? 'edgeStreak' : 'ember',
          });
        }
      }

      // 5. Peripheral kinetic speedlines (razor-sharp single/dual stroke)
      const nextLines: Speedline[] = [];
      ctx.lineCap = 'round';
      for (let i = 0; i < speedlinesRef.current.length; i++) {
        const ln = speedlinesRef.current[i];
        ln.alpha -= 0.068 * dt;
        if (ln.alpha <= 0) continue;
        ln.x1 += ln.vx * dt;
        ln.y1 += ln.vy * dt;
        ln.x2 += ln.vx * 0.5 * dt;
        ln.y2 += ln.vy * 0.5 * dt;

        ctx.globalAlpha = ln.alpha * 0.9;
        ctx.strokeStyle = ln.color;
        ctx.lineWidth = Math.max(1, ln.width * ln.alpha);
        ctx.beginPath();
        ctx.moveTo(ln.x1, ln.y1);
        ctx.lineTo(ln.x2, ln.y2);
        ctx.stroke();
        nextLines.push(ln);
      }
      speedlinesRef.current = nextLines;

      // 6. Outer shock-frames (crisp rect & chamfered tactical brackets)
      const nextFrames: ShockFrame[] = [];
      for (let i = 0; i < framesRef.current.length; i++) {
        const fr = framesRef.current[i];
        fr.expand += fr.speed * dt;
        fr.alpha -= 0.052 * dt;
        if (fr.alpha <= 0) continue;

        const l = fr.left - fr.expand;
        const t = fr.top - fr.expand;
        const rw = fr.right - fr.left + fr.expand * 2;
        const rh = fr.bottom - fr.top + fr.expand * 2;
        const r = l + rw;
        const b = t + rh;

        ctx.beginPath();
        if (fr.style === 'brackets') {
          const arm = Math.min(rw, rh) * 0.22;
          ctx.moveTo(l + arm, t);
          ctx.lineTo(l, t);
          ctx.lineTo(l, t + arm);
          ctx.moveTo(r - arm, t);
          ctx.lineTo(r, t);
          ctx.lineTo(r, t + arm);
          ctx.moveTo(r, b - arm);
          ctx.lineTo(r, b);
          ctx.lineTo(r - arm, b);
          ctx.moveTo(l + arm, b);
          ctx.lineTo(l, b);
          ctx.lineTo(l, b - arm);
        } else {
          ctx.rect(l, t, rw, rh);
        }

        ctx.globalAlpha = fr.alpha * 0.45;
        ctx.strokeStyle = fr.color;
        ctx.lineWidth = 10 * fr.alpha;
        ctx.stroke();

        ctx.globalAlpha = Math.min(1, fr.alpha * 1.15);
        ctx.lineWidth = Math.max(2.5, 4.2 * fr.alpha);
        ctx.stroke();
        nextFrames.push(fr);
      }
      framesRef.current = nextFrames;

      // 7. Jagged lightning bolts & plasma rails
      const nextBolts: JaggedBolt[] = [];
      ctx.lineJoin = 'round';
      for (let i = 0; i < boltsRef.current.length; i++) {
        const b = boltsRef.current[i];
        b.alpha -= 0.078 * dt;
        if (b.alpha <= 0 || b.pts.length < 2) continue;

        ctx.beginPath();
        ctx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let j = 1; j < b.pts.length; j++) {
          ctx.lineTo(b.pts[j].x, b.pts[j].y);
        }
        ctx.globalAlpha = b.alpha * 0.3;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width * 2.2 * b.alpha;
        ctx.stroke();

        ctx.globalAlpha = b.alpha;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.2, b.width * 0.4 * b.alpha);
        ctx.stroke();
        nextBolts.push(b);
      }
      boltsRef.current = nextBolts;

      // 8. Homing Tension Orbs (sleek tapered ribbon trail)
      const nextOrbs: HomingOrb[] = [];
      for (let i = 0; i < orbsRef.current.length; i++) {
        const orb = orbsRef.current[i];
        orb.t += orb.speed * dt;
        if (orb.t >= 1) {
          for (let j = 0; j < 4; j++) {
            const ang = (Math.PI * 2 * j) / 4 + Math.random() * 0.6;
            const spd = 2.4 + Math.random() * 2.0;
            particlesRef.current.push({
              x: orb.tx,
              y: orb.ty,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 2.2,
              alpha: 0.9,
              decay: 0.07,
              color: orb.color,
              kind: 'spark',
            });
          }
          continue;
        }
        const u = 1 - orb.t;
        const ox = u * u * orb.x + 2 * u * orb.t * orb.cx + orb.t * orb.t * orb.tx;
        const oy = u * u * orb.y + 2 * u * orb.t * orb.cy + orb.t * orb.t * orb.ty;
        orb.trail.push({ x: ox, y: oy });
        if (orb.trail.length > 6) orb.trail.shift();

        if (orb.trail.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(orb.trail[0].x, orb.trail[0].y);
          for (let j = 1; j < orb.trail.length; j++) {
            ctx.lineTo(orb.trail[j].x, orb.trail[j].y);
          }
          ctx.globalAlpha = 0.75;
          ctx.strokeStyle = orb.color;
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        nextOrbs.push(orb);
      }
      orbsRef.current = nextOrbs;

      // 9. Particles (ZERO save/restore inside loop, inline trig math!)
      const nextParticles: Particle[] = [];
      const friction = Math.pow(0.935, dt);
      for (let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];
        p.alpha -= p.decay * dt;
        if (p.alpha <= 0) continue;

        if (p.kind === 'ring') {
          p.size += (p.maxRadius ?? 120) * 0.095 * dt;
          ctx.globalAlpha = p.alpha * 0.85;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, 2.4 * p.alpha);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.kind === 'starFlint') {
          const s = p.size * (1.14 - p.alpha * 0.16);
          const rot = (p.angle ?? 0) + (1 - p.alpha) * (p.spin ?? 0.4);
          const c = Math.cos(rot);
          const sn = Math.sin(rot);
          const inner = s * 0.2;
          ctx.beginPath();
          // 4-point star computed directly without ctx.save/rotate
          ctx.moveTo(p.x - sn * -s, p.y + c * -s);
          ctx.lineTo(p.x + c * inner - sn * -inner, p.y + sn * inner + c * -inner);
          ctx.lineTo(p.x + c * s, p.y + sn * s);
          ctx.lineTo(p.x + c * inner - sn * inner, p.y + sn * inner + c * inner);
          ctx.lineTo(p.x - sn * s, p.y + c * s);
          ctx.lineTo(p.x + c * -inner - sn * inner, p.y + sn * -inner + c * inner);
          ctx.lineTo(p.x + c * -s, p.y + sn * -s);
          ctx.lineTo(p.x + c * -inner - sn * -inner, p.y + sn * -inner + c * -inner);
          ctx.closePath();
          ctx.globalAlpha = p.alpha * 0.92;
          ctx.fillStyle = p.color;
          ctx.fill();
        } else if (p.kind === 'wingArc') {
          const span = p.size * (1.24 - p.alpha * 0.18);
          const ang = p.angle ?? 0;
          const off = (p.arcOffset ?? 0) + (1 - p.alpha) * 16;
          const curve = p.arcCurve ?? 28;
          const c = Math.cos(ang);
          const sn = Math.sin(ang);
          const x0 = p.x + c * off - sn * -span;
          const y0 = p.y + sn * off + c * -span;
          const cxPt = p.x + c * (off + curve);
          const cyPt = p.y + sn * (off + curve);
          const x1 = p.x + c * off - sn * span;
          const y1 = p.y + sn * off + c * span;

          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(cxPt, cyPt, x1, y1);
          ctx.globalAlpha = p.alpha * 0.3;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 8.5 * p.alpha;
          ctx.stroke();

          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.2, 2.0 * p.alpha);
          ctx.stroke();
        } else if (p.kind === 'spike') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= friction;
          p.vy *= friction;
          const spd = Math.hypot(p.vx, p.vy) || 1;
          const len = p.size * p.alpha;
          const dx = (p.vx / spd) * len;
          const dy = (p.vy / spd) * len;
          ctx.globalAlpha = p.alpha * 0.95;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, 2.3 * p.alpha);
          ctx.beginPath();
          ctx.moveTo(p.x - dx, p.y - dy);
          ctx.lineTo(p.x + dx, p.y + dy);
          ctx.stroke();
        } else if (p.kind === 'diamond') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.13 * dt;
          p.vx *= Math.pow(0.96, dt);
          const s = p.size * p.alpha;
          const rot = (p.angle ?? 0) + (1 - p.alpha) * (p.spin ?? 4);
          const c = Math.cos(rot);
          const sn = Math.sin(rot);
          const sy = s * 1.55;
          ctx.globalAlpha = p.alpha * 0.95;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(p.x - sn * -sy, p.y + c * -sy);
          ctx.lineTo(p.x + c * s, p.y + sn * s);
          ctx.lineTo(p.x - sn * sy, p.y + c * sy);
          ctx.lineTo(p.x + c * -s, p.y + sn * -s);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === 'edgeStreak') {
          p.y += p.vy * 1.5 * dt;
          ctx.globalAlpha = p.alpha * 0.65;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x, p.y + 28);
          ctx.stroke();
        } else if (p.kind === 'ember') {
          p.x += (p.vx + Math.sin(p.y * 0.025) * 0.4) * dt;
          p.y += p.vy * dt;
          ctx.globalAlpha = p.alpha * 0.85;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.13 * dt;
          p.vx *= Math.pow(0.95, dt);
          const r = Math.max(0.8, p.size * p.alpha);
          ctx.globalAlpha = p.alpha * 0.95;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        nextParticles.push(p);
      }
      particlesRef.current = nextParticles;

      // 10. Crisp Arcade HUD Callouts (NO strokeText, NO per-frame measureText!)
      ctx.globalCompositeOperation = 'source-over';
      const nextCallouts: FlankCalloutItem[] = [];
      for (let i = 0; i < calloutsRef.current.length; i++) {
        const st = calloutsRef.current[i];
        st.age += dt;
        st.y += st.vy * dt;
        st.vy *= Math.pow(0.86, dt);
        st.alpha -= (st.compact ? 0.026 : 0.02) * dt;
        if (st.alpha <= 0) continue;

        const slamScale = st.age < 4.5 ? 1.32 - (st.age / 4.5) * 0.32 : 1.0;

        ctx.save();
        ctx.globalAlpha = Math.min(1, st.alpha * 1.4);
        ctx.translate(st.x, st.y);
        ctx.scale(slamScale, slamScale);
        ctx.transform(1, 0, -0.14, 1, 0, 0);

        ctx.textAlign = st.align;
        ctx.font = st.compact ? CALLOUT_FONT_COMPACT : CALLOUT_FONT_MAIN;

        if (!st.compact) {
          const padX = 14;
          const bx =
            st.align === 'right'
              ? -st.measuredW - padX
              : st.align === 'center'
                ? -st.measuredW / 2 - padX / 2
                : -padX / 2;
          const bw = st.measuredW + padX * 1.5;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.fillRect(bx, -24, bw, 31);
          ctx.fillStyle = st.color;
          ctx.fillRect(bx, 5.5, bw, 3);
        }

        // Crisp Nintendo toy drop shadow + vivid main fill
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillText(st.title, 1.5, 1.5);
        ctx.fillStyle = st.color === '#00F5D4' ? '#0284C7' : st.color === '#FFB020' ? '#D97706' : st.color;
        ctx.fillText(st.title, 0, 0);

        if (st.subtext) {
          ctx.font = CALLOUT_FONT_SUB;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.fillText(st.subtext, 1, 19);
          ctx.fillStyle = '#475569';
          ctx.fillText(st.subtext, 0, 18);
        }

        ctx.restore();
        nextCallouts.push(st);
      }
      calloutsRef.current = nextCallouts;

      const keepAlive =
        particlesRef.current.length > 0 ||
        orbsRef.current.length > 0 ||
        framesRef.current.length > 0 ||
        speedlinesRef.current.length > 0 ||
        boltsRef.current.length > 0 ||
        calloutsRef.current.length > 0 ||
        flaresRef.current !== null ||
        vignetteRef.current !== null ||
        (enabledRef.current &&
          !reducedMotionRef.current &&
          (feverTierRef.current > 0 || audioActive));

      if (keepAlive) {
        rafRef.current = window.requestAnimationFrame(renderFrame);
      } else {
        rafRef.current = null;
        lastTimeRef.current = 0;
      }
    };

    const ensureLoop = () => {
      if (rafRef.current === null) {
        lastTimeRef.current = performance.now();
        rafRef.current = window.requestAnimationFrame(renderFrame);
      }
    };
    ensureLoopRef.current = ensureLoop;

    if (enabled && feverTier > 0) {
      ensureLoop();
    }

    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled, feverTier]);

  const ensureLoop = () => ensureLoopRef.current();

  const pushParticle = (p: Particle) => {
    if (particlesRef.current.length >= MAX_PARTICLES) {
      particlesRef.current.shift();
    }
    particlesRef.current.push(p);
  };

  const measureCalloutWidth = (text: string, compact: boolean): number => {
    const ctx = ctxRef.current;
    if (!ctx) return text.length * 16;
    ctx.font = compact ? CALLOUT_FONT_COMPACT : CALLOUT_FONT_MAIN;
    return Math.ceil(ctx.measureText(text).width);
  };

  const spawnPerimeterSparks = (
    rect: BoxRect,
    color: string,
    count: number,
    speedMin: number,
    speedMax: number
  ) => {
    const w = rect.right - rect.left;
    const h = rect.bottom - rect.top;
    const cx = (rect.left + rect.right) / 2;
    const cy = (rect.top + rect.bottom) / 2;
    const spikeBias = 0.4 + Math.random() * 0.35;

    for (let i = 0; i < count; i++) {
      const side = Math.floor(Math.random() * 4);
      let px: number;
      let py: number;
      if (side === 0) {
        px = rect.left + Math.random() * w;
        py = rect.top;
      } else if (side === 1) {
        px = rect.right;
        py = rect.top + Math.random() * h;
      } else if (side === 2) {
        px = rect.left + Math.random() * w;
        py = rect.bottom;
      } else {
        px = rect.left;
        py = rect.top + Math.random() * h;
      }

      const baseAng =
        Math.atan2(py - cy, px - cx) + (Math.random() - 0.5) * 0.6;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const roll = Math.random();
      const kind: Particle['kind'] =
        roll < spikeBias ? 'spike' : roll < 0.8 ? 'diamond' : 'spark';

      pushParticle({
        x: px,
        y: py,
        vx: Math.cos(baseAng) * spd,
        vy: Math.sin(baseAng) * spd,
        size:
          kind === 'spike'
            ? 14 + Math.random() * 18
            : kind === 'diamond'
              ? 3.2 + Math.random() * 3.6
              : 2.2 + Math.random() * 2.2,
        alpha: 0.96,
        decay: kind === 'spike' ? 0.048 + Math.random() * 0.014 : 0.028 + Math.random() * 0.014,
        color: pickHarmonyColor(color),
        kind,
        angle: baseAng,
        spin: (Math.random() - 0.5) * 9,
      });
    }
  };

  const spawnPeripheralSpeedlines = (rect: BoxRect, color: string, count: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = (rect.left + rect.right) / 2;
    const cy = (rect.top + rect.bottom) / 2;
    const clearRadius =
      Math.hypot((rect.right - rect.left) / 2, (rect.bottom - rect.top) / 2) + 28;

    const pattern = Math.floor(Math.random() * 3);
    const baseRotation = Math.random() * Math.PI * 2;

    for (let i = 0; i < count; i++) {
      let ang: number;
      if (pattern === 1) {
        const sector = i % 2 === 0 ? baseRotation : baseRotation + Math.PI;
        ang = sector + (Math.random() - 0.5) * 0.9;
      } else if (pattern === 2) {
        const sector = baseRotation + ((i % 3) * Math.PI * 2) / 3;
        ang = sector + (Math.random() - 0.5) * 0.58;
      } else {
        ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      }

      const outerDist = Math.max(w, h) * (0.56 + Math.random() * 0.2);
      const innerDist = clearRadius + 16 + Math.random() * 84;
      const slideSpd = 1.8 + Math.random() * 2.4;
      speedlinesRef.current.push({
        x1: cx + Math.cos(ang) * outerDist,
        y1: cy + Math.sin(ang) * outerDist,
        x2: cx + Math.cos(ang) * innerDist,
        y2: cy + Math.sin(ang) * innerDist,
        vx: Math.cos(ang) * slideSpd,
        vy: Math.sin(ang) * slideSpd,
        color: pickHarmonyColor(color),
        alpha: 0.9,
        width: 1.5 + Math.random() * 2.2,
      });
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      perimeterImpact(rect, color, intensity) {
        if (!enabled || reducedMotionRef.current) return;
        const count =
          intensity === 'counter'
            ? 28 + Math.floor(Math.random() * 8)
            : intensity === 'heavy'
              ? 18 + Math.floor(Math.random() * 6)
              : 8 + Math.floor(Math.random() * 4);

        spawnPerimeterSparks(
          rect,
          color,
          count,
          intensity === 'counter' ? 6.5 : 4.2,
          intensity === 'counter' ? 15.0 : 10.2
        );

        const frameStyle: 'rect' | 'brackets' =
          Math.random() < 0.5 ? 'brackets' : 'rect';
        framesRef.current.push({
          ...rect,
          expand: 0,
          speed: 5.2 + Math.random() * 2.0,
          color,
          alpha: intensity === 'jab' ? 0.65 : 0.94,
          style: frameStyle,
        });

        if (intensity === 'heavy' || intensity === 'counter') {
          const cy = (rect.top + rect.bottom) / 2;
          const h = rect.bottom - rect.top;
          const tilt = (Math.random() - 0.5) * 0.38;
          const curve = 22 + Math.random() * 22;

          framesRef.current.push({
            ...rect,
            expand: 9 + Math.random() * 5,
            speed: 7.8 + Math.random() * 1.8,
            color: '#FFFFFF',
            alpha: 0.82,
            style: frameStyle === 'rect' ? 'brackets' : 'rect',
          });

          pushParticle({
            x: rect.left - 16 - Math.random() * 8,
            y: cy + (Math.random() - 0.5) * 18,
            vx: 0,
            vy: 0,
            size: h * (0.4 + Math.random() * 0.12),
            alpha: 1,
            decay: 0.056,
            color: pickHarmonyColor(color),
            kind: 'wingArc',
            angle: Math.PI + tilt,
            arcOffset: 0,
            arcCurve: curve,
          });
          pushParticle({
            x: rect.right + 16 + Math.random() * 8,
            y: cy + (Math.random() - 0.5) * 18,
            vx: 0,
            vy: 0,
            size: h * (0.4 + Math.random() * 0.12),
            alpha: 1,
            decay: 0.056,
            color: pickHarmonyColor(color),
            kind: 'wingArc',
            angle: tilt,
            arcOffset: 0,
            arcCurve: curve,
          });

          const corners = [
            [rect.left, rect.top],
            [rect.right, rect.top],
            [rect.right, rect.bottom],
            [rect.left, rect.bottom],
          ];
          const flintCount = intensity === 'counter' ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);
          for (let i = 0; i < flintCount; i++) {
            const [cx, cyPt] = corners[Math.floor(Math.random() * corners.length)];
            pushParticle({
              x: cx + (Math.random() - 0.5) * 8,
              y: cyPt + (Math.random() - 0.5) * 8,
              vx: 0,
              vy: 0,
              size: 18 + Math.random() * 12,
              alpha: 1,
              decay: 0.072,
              color: pickHarmonyColor(color),
              kind: 'starFlint',
              angle: Math.random() * Math.PI,
              spin: (Math.random() - 0.5) * 1.6,
            });
          }

          spawnPeripheralSpeedlines(
            rect,
            color,
            intensity === 'counter' ? 20 + Math.floor(Math.random() * 8) : 11 + Math.floor(Math.random() * 5)
          );
        }

        if (intensity === 'counter') {
          const secondary = color === '#00F5D4' ? '#FFB020' : '#00F5D4';
          framesRef.current.push({
            ...rect,
            expand: 20,
            speed: 10.2,
            color: secondary,
            alpha: 0.8,
            style: 'brackets',
          });

          const cornerForks = [
            { x: rect.left, y: rect.top, dx: -135 - Math.random() * 55, dy: -90 - Math.random() * 45 },
            { x: rect.right, y: rect.top, dx: 135 + Math.random() * 55, dy: -90 - Math.random() * 45 },
            { x: rect.right, y: rect.bottom, dx: 135 + Math.random() * 55, dy: 90 + Math.random() * 45 },
            { x: rect.left, y: rect.bottom, dx: -135 - Math.random() * 55, dy: 90 + Math.random() * 45 },
          ];
          const chosen = cornerForks.filter(() => Math.random() < 0.65);
          const list = chosen.length >= 2 ? chosen : cornerForks.slice(0, 2);
          for (const cf of list) {
            boltsRef.current.push({
              pts: buildJaggedPoints(
                cf.x,
                cf.y,
                cf.x + cf.dx,
                cf.y + cf.dy,
                5 + Math.floor(Math.random() * 2),
                14 + Math.random() * 8
              ),
              color: pickHarmonyColor(color),
              alpha: 1,
              width: 3.6 + Math.random() * 1.2,
            });
          }
        }
        ensureLoop();
      },
      perimeterGuardBreak(rect) {
        if (!enabled || reducedMotionRef.current) return;
        const corners = [
          { x: rect.left, y: rect.top },
          { x: rect.right, y: rect.top },
          { x: rect.right, y: rect.bottom },
          { x: rect.left, y: rect.bottom },
        ];
        for (let i = 0; i < 4; i++) {
          const a = corners[i];
          const b = corners[(i + 1) % 4];
          boltsRef.current.push({
            pts: buildJaggedPoints(a.x, a.y, b.x, b.y, 6, 13 + Math.random() * 5),
            color: '#F43F5E',
            alpha: 1,
            width: 5,
          });
        }
        spawnPerimeterSparks(rect, '#F43F5E', 20, 6, 12);
        spawnPeripheralSpeedlines(rect, '#F43F5E', 16);
        ensureLoop();
      },
      bossKoExplosion(rect) {
        if (!enabled || reducedMotionRef.current) return;
        spawnPerimeterSparks(rect, '#FFB020', 42, 7, 17);

        framesRef.current.push(
          { ...rect, expand: 0, speed: 5.8, color: '#FFB020', alpha: 1, style: 'rect' },
          { ...rect, expand: 14, speed: 8.4, color: '#FFFFFF', alpha: 0.94, style: 'brackets' },
          { ...rect, expand: 28, speed: 11.0, color: '#00F5D4', alpha: 0.88, style: 'rect' },
          { ...rect, expand: 42, speed: 13.5, color: '#FF4D2E', alpha: 0.82, style: 'brackets' }
        );

        spawnPeripheralSpeedlines(rect, '#FFB020', 28);

        const midX = (rect.left + rect.right) / 2;
        const midY = (rect.top + rect.bottom) / 2;
        const rays = [
          { x: rect.left, y: rect.top, dx: -220, dy: -160 },
          { x: midX, y: rect.top, dx: (Math.random() - 0.5) * 60, dy: -200 },
          { x: rect.right, y: rect.top, dx: 220, dy: -160 },
          { x: rect.right, y: midY, dx: 250, dy: (Math.random() - 0.5) * 60 },
          { x: rect.right, y: rect.bottom, dx: 220, dy: 160 },
          { x: midX, y: rect.bottom, dx: (Math.random() - 0.5) * 60, dy: 200 },
          { x: rect.left, y: rect.bottom, dx: -220, dy: 160 },
          { x: rect.left, y: midY, dx: -250, dy: (Math.random() - 0.5) * 60 },
        ];
        rays.forEach((ray, i) => {
          boltsRef.current.push({
            pts: buildJaggedPoints(
              ray.x,
              ray.y,
              ray.x + ray.dx,
              ray.y + ray.dy,
              6,
              18 + Math.random() * 8
            ),
            color: i % 2 === 0 ? '#FFB020' : '#00F5D4',
            alpha: 1,
            width: 4.8,
          });
        });

        flaresRef.current = { color: '#FFB020', alpha: 1 };
        vignetteRef.current = { color: '#FFB020', alpha: 0.5 };
        ensureLoop();
      },
      horizontalRailBurst(y, rect, color) {
        if (!enabled || reducedMotionRef.current) return;
        const w = window.innerWidth;
        const tiltY = (Math.random() - 0.5) * 54;
        boltsRef.current.push(
          {
            pts: buildJaggedPoints(rect.left, y, 0, y + tiltY, 5, 9 + Math.random() * 4),
            color,
            alpha: 1,
            width: 5.5,
          },
          {
            pts: buildJaggedPoints(rect.right, y, w, y - tiltY, 5, 9 + Math.random() * 4),
            color,
            alpha: 1,
            width: 5.5,
          }
        );
        [
          [rect.left, rect.top],
          [rect.right, rect.top],
          [rect.right, rect.bottom],
          [rect.left, rect.bottom],
        ].forEach(([cx, cy]) => {
          pushParticle({
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            size: 20 + Math.random() * 10,
            alpha: 1,
            decay: 0.072,
            color: pickHarmonyColor(color),
            kind: 'starFlint',
            angle: Math.random() * Math.PI,
            spin: (Math.random() - 0.5) * 1.5,
          });
        });
        ensureLoop();
      },
      soulOrbs(startX, startY, targetX, targetY, color, count = 2) {
        if (!enabled || reducedMotionRef.current) return;
        const capped = Math.min(4, count);
        for (let i = 0; i < capped; i++) {
          const midX = (startX + targetX) / 2 + (Math.random() - 0.5) * 150;
          const midY = Math.min(startY, targetY) - 36 - Math.random() * 96;
          orbsRef.current.push({
            x: startX + (Math.random() - 0.5) * 24,
            y: startY + (Math.random() - 0.5) * 18,
            cx: midX,
            cy: midY,
            tx: targetX + (Math.random() - 0.5) * 16,
            ty: targetY + (Math.random() - 0.5) * 16,
            t: 0,
            speed: 0.048 + Math.random() * 0.02,
            color: pickHarmonyColor(color),
            trail: [],
          });
        }
        ensureLoop();
      },
      screenCornerFlares(color) {
        if (!enabled || reducedMotionRef.current) return;
        flaresRef.current = { color, alpha: 1 };
        ensureLoop();
      },
      keyToBorderBolt(x1, y1, targetX, targetY, color) {
        if (!enabled || reducedMotionRef.current) return;
        const spreadX = targetX + (Math.random() - 0.5) * 80;
        boltsRef.current.push({
          pts: buildJaggedPoints(x1, y1, spreadX, targetY, 5, 14 + Math.random() * 6),
          color,
          alpha: 1,
          width: 4.2,
        });
        for (const dir of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            pushParticle({
              x: spreadX,
              y: targetY,
              vx: dir * (3.5 + Math.random() * 7),
              vy: (Math.random() - 0.35) * 3,
              size: 10 + Math.random() * 9,
              alpha: 1,
              decay: 0.06,
              color: pickHarmonyColor(color),
              kind: 'spike',
            });
          }
        }
        ensureLoop();
      },
      flankCallout(x, y, title, subtext, color, align) {
        if (!enabled || reducedMotionRef.current) return;
        calloutsRef.current = calloutsRef.current.filter(
          (c) => c.compact || c.align !== align
        );
        calloutsRef.current.push({
          x,
          y,
          vy: -0.15,
          title,
          subtext,
          color,
          alpha: 1,
          age: 0,
          align,
          compact: false,
          measuredW: measureCalloutWidth(title, false),
        });
        ensureLoop();
      },
      burst(x, y, color, count = 18, rating = 'good') {
        if (!enabled || reducedMotionRef.current) return;
        const total = rating === 'perfect' ? Math.round(count * 1.25) : count;
        for (let i = 0; i < total; i++) {
          const ang = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.48;
          const speed = 3.8 + Math.random() * (rating === 'perfect' ? 9.5 : 6.5);
          pushParticle({
            x,
            y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed - 0.8,
            size: i % 2 === 0 ? 13 + Math.random() * 8 : 3.2 + Math.random() * 2,
            alpha: 1,
            decay: i % 2 === 0 ? 0.052 : 0.03,
            color: pickHarmonyColor(color),
            kind: i % 2 === 0 ? 'spike' : 'diamond',
            angle: ang,
            spin: (Math.random() - 0.5) * 8,
          });
        }
        pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 14,
          maxRadius: rating === 'perfect' ? 150 : 105,
          alpha: 0.95,
          decay: 0.052,
          color,
          kind: 'ring',
        });
        ensureLoop();
      },
      scorePop(x, y, text, color) {
        if (!enabled || reducedMotionRef.current) return;
        calloutsRef.current = calloutsRef.current.filter(
          (c) => !c.compact || Math.hypot(c.x - x, c.y - y) > 70
        );
        calloutsRef.current.push({
          x,
          y,
          vy: -0.6,
          title: text,
          subtext: '',
          color,
          alpha: 1,
          age: 0,
          align: 'center',
          compact: true,
          measuredW: measureCalloutWidth(text, true),
        });
        ensureLoop();
      },
      keycapRipple(x, y, color) {
        if (!enabled || reducedMotionRef.current) return;
        pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 12,
          maxRadius: 52 + Math.random() * 22,
          alpha: 0.88,
          decay: 0.072,
          color,
          kind: 'ring',
        });
        ensureLoop();
      },
      launchShockwave(x, y, color) {
        if (!enabled || reducedMotionRef.current) return;
        pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 20,
          maxRadius: 400,
          alpha: 0.95,
          decay: 0.04,
          color,
          kind: 'ring',
        });
        pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 10,
          maxRadius: 260,
          alpha: 0.85,
          decay: 0.048,
          color: '#FFFFFF',
          kind: 'ring',
        });
        ensureLoop();
      },
      vignettePulse(color, intensity = 0.35) {
        if (!enabled || reducedMotionRef.current) return;
        vignetteRef.current = {
          color,
          alpha: Math.max(vignetteRef.current?.alpha ?? 0, intensity),
        };
        ensureLoop();
      },
      laserBeam(x1, y1, x2, y2, color = '#00F5D4') {
        if (!enabled || reducedMotionRef.current) return;
        boltsRef.current.push({
          pts: buildJaggedPoints(x1, y1, x2, y2, 6, 10 + Math.random() * 5),
          color,
          alpha: 1,
          width: 6.5,
        });
        ensureLoop();
      },
    }),
    [enabled]
  );

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  );
});

ParticleCanvas.displayName = 'ParticleCanvas';
