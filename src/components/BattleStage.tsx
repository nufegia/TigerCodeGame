import React, { useEffect, useRef, useState } from 'react';
import {
  Flag,
  Heart,
  Home,
  Pause,
  Play,
  ShieldAlert,
  Swords,
} from 'lucide-react';
import { BOSS_ARCHETYPE_META } from '../engine/progression';
import type { BossArchetype, BossSpriteId } from '../engine/types';
import type { FeverTier } from './ParticleCanvas';

export interface CombatEvent {
  id: number;
  kind:
    | 'strike'
    | 'crit'
    | 'godspeed'
    | 'fury'
    | 'puppet_ko'
    | 'boss_enter'
    | 'miss'
    | 'boss_ko';
  damage?: number;
  label?: string;
  heroShout?: string;
  enemyShout?: string;
}

const sprites = `${import.meta.env.BASE_URL}sprites/`;

export function getBossSpritePath(
  archetype: BossArchetype,
  spriteId?: BossSpriteId
): string {
  const key = spriteId ?? archetype;
  switch (key) {
    case 'slime_king':
      return `${sprites}boss-slime-king.gif`;
    case 'crab_captain':
      return `${sprites}boss-crab-captain.gif`;
    case 'penguin_maestro':
      return `${sprites}boss-penguin-maestro.gif`;
    case 'cloud_dragon':
      return `${sprites}boss-cloud-dragon.gif`;
    case 'star_lion':
      return `${sprites}boss-star-lion.gif`;
    case 'acorn_knight':
      return `${sprites}boss-acorn-knight.gif`;
    case 'sakura_fox':
      return `${sprites}boss-sakura-fox.gif`;
    case 'mushroom_mage':
      return `${sprites}boss-mushroom-mage.gif`;
    case 'crystal_golem':
      return `${sprites}boss-crystal-golem.gif`;
    case 'blind_mirror':
      return `${sprites}boss-blind-mirror.gif`;
    case 'phantom_variants':
      return `${sprites}boss-phantom.gif`;
    case 'nemesis_confusion':
      return `${sprites}boss-nemesis.gif`;
  }
}

export const HERO_SPRITE_PATH = `${sprites}hero-tiger.gif`;
export const PUPPET_SPRITE_PATH = `${sprites}enemy-puppet.gif`;
export const BG_DOJO_WAVE_PATH = `${sprites}bg-dojo-wave.gif`;
export const BG_DOJO_BOSS_PATH = `${sprites}bg-dojo-boss.gif`;

export function getHeroSpritePath(weaponIndex = 0): string {
  if (weaponIndex >= 1 && weaponIndex <= 9) {
    return `${sprites}hero-tiger-w${weaponIndex}.gif`;
  }
  return HERO_SPRITE_PATH;
}

export function getWeaponIconPath(weaponIndex = 0): string {
  const clamped = Math.max(0, Math.min(9, Math.floor(weaponIndex)));
  return `${import.meta.env.BASE_URL}weapons/weapon-${clamped}.png`;
}

interface BattleStageProps {
  title: string;
  isBoundedRun: boolean;
  phase: 'wave' | 'boss';
  bossArchetype: BossArchetype;
  bossName?: string;
  bossSpriteId?: BossSpriteId;
  stage: number;
  waveDone: number;
  waveTarget: number;
  bossDone: number;
  bossTarget: number;
  bossShields: number;
  bossClearCount: number;
  hp: number;
  hpPct: number;
  trailHpPct: number;
  feverTier: FeverTier;
  furyPct: number; // 0..100 Tiger Fury ultimate gauge
  isCharging: boolean;
  combatEvent: CombatEvent | null;
  started: boolean;
  paused: boolean;
  sessionHits: number;
  weaponIndex?: number;
  onReturnHome: () => void;
  onTogglePause: () => void;
  onEndEndlessRun?: () => void;
}

type WeaponVfxStyle =
  | 'mallet'
  | 'honey_star'
  | 'boomerang'
  | 'sakura_fan'
  | 'emerald_sonic'
  | 'coral_bubble'
  | 'aurora_lance'
  | 'thunder_taiko'
  | 'astral_moon'
  | 'rainbow_crown';

interface WeaponVfxProfile {
  style: WeaponVfxStyle;
  primary: string;
  secondary: string;
  core: string;
  power: number; // Scales size, trails, and impact explosion intensity
  trailCount: number;
}

const WEAPON_VFX_PROFILES: WeaponVfxProfile[] = [
  { style: 'mallet', primary: '#F59E0B', secondary: '#FDE68A', core: '#FFFBEB', power: 0.88, trailCount: 1 },
  { style: 'honey_star', primary: '#FBBF24', secondary: '#FDE047', core: '#FFFFFF', power: 0.96, trailCount: 2 },
  { style: 'boomerang', primary: '#38BDF8', secondary: '#7DD3FC', core: '#FFFFFF', power: 1.04, trailCount: 2 },
  { style: 'sakura_fan', primary: '#F472B6', secondary: '#FBCFE8', core: '#FFF1F2', power: 1.12, trailCount: 2 },
  { style: 'emerald_sonic', primary: '#10B981', secondary: '#6EE7B7', core: '#ECFDF5', power: 1.2, trailCount: 2 },
  { style: 'coral_bubble', primary: '#FB7185', secondary: '#67E8F9', core: '#FFFFFF', power: 1.28, trailCount: 3 },
  { style: 'aurora_lance', primary: '#0EA5E9', secondary: '#5EEAD4', core: '#FFFFFF', power: 1.38, trailCount: 3 },
  { style: 'thunder_taiko', primary: '#EF4444', secondary: '#FACC15', core: '#FEF9C3', power: 1.48, trailCount: 3 },
  { style: 'astral_moon', primary: '#8B5CF6', secondary: '#FDE68A', core: '#FFFFFF', power: 1.6, trailCount: 4 },
  { style: 'rainbow_crown', primary: '#FF5A5F', secondary: '#FBBF24', core: '#FFFFFF', power: 1.78, trailCount: 4 },
];

const RAINBOW_BANDS = ['#FF5A5F', '#FB923C', '#FACC15', '#34D399', '#38BDF8', '#A78BFA'];

function getWeaponVfxProfile(weaponIndex = 0): WeaponVfxProfile {
  const idx = Math.max(0, Math.min(WEAPON_VFX_PROFILES.length - 1, Math.floor(weaponIndex)));
  return WEAPON_VFX_PROFILES[idx];
}

function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
  rotation = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = rotation + (i * Math.PI) / spikes;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

interface Projectile {
  kind: 'wave' | 'crit_wave' | 'enemy_orb';
  weaponIndex: number;
  x: number;
  y: number;
  startX: number;
  targetX: number;
  progress: number;
  durationMs: number;
  color: string;
  coreColor: string;
  impacted: boolean;
  onImpactKind: CombatEvent['kind'];
}

interface BeamEffect {
  x1: number;
  x2: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
  isShield?: boolean;
}

export const BattleStage: React.FC<BattleStageProps> = ({
  title,
  isBoundedRun,
  phase,
  bossArchetype,
  bossName,
  bossSpriteId,
  stage,
  waveDone,
  waveTarget,
  bossDone,
  bossTarget,
  bossShields,
  bossClearCount,
  hp,
  hpPct,
  trailHpPct,
  feverTier,
  furyPct,
  isCharging,
  combatEvent,
  started,
  paused,
  sessionHits,
  weaponIndex = 0,
  onReturnHome,
  onTogglePause,
  onEndEndlessRun,
}) => {
  const bossMeta = BOSS_ARCHETYPE_META[bossArchetype];
  const resolvedBossName = bossName ?? bossMeta.name;
  const isBoss = phase === 'boss';
  const enemySprite = isBoss
    ? getBossSpritePath(bossArchetype, bossSpriteId)
    : PUPPET_SPRITE_PATH;
  const puppetIndex = Math.floor(waveDone / 4) + 1;
  const enemyName = isBoss
    ? resolvedBossName
    : `啪嗒木偶兵 · No.${puppetIndex}`;

  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroBoxRef = useRef<HTMLDivElement | null>(null);
  const enemyBoxRef = useRef<HTMLDivElement | null>(null);

  const projectilesRef = useRef<Projectile[]>([]);
  const beamsRef = useRef<BeamEffect[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const embersRef = useRef<
    Array<{ x: number; y: number; vx: number; vy: number; r: number; phase: number }>
  >([]);
  const chargingRef = useRef(isCharging);
  chargingRef.current = isCharging;
  const isBossRef = useRef(isBoss);
  isBossRef.current = isBoss;
  const feverTierRef = useRef(feverTier);
  feverTierRef.current = feverTier;

  // Synchronized impact states (fire after projectile travel time!)
  const [heroAnim, setHeroAnim] = useState<{ id: number; cls: string } | null>(null);
  const [enemyAnim, setEnemyAnim] = useState<{ id: number; cls: string } | null>(null);
  const [impactPopup, setImpactPopup] = useState<{
    id: number;
    side: 'hero' | 'enemy';
    text: string;
    cls: string;
  } | null>(null);
  const [heroBanter, setHeroBanter] = useState<{ id: number; text: string } | null>(
    null
  );
  const [enemyBanter, setEnemyBanter] = useState<{ id: number; text: string } | null>(
    null
  );
  const [stageFlash, setStageFlash] = useState<'none' | 'fury' | 'boss'>('none');

  // Helper to get relative fighter anchor coordinates inside the viewport
  const getAnchors = () => {
    const vp = stageViewportRef.current;
    if (!vp) return { hx: 160, hy: 84, ex: 720, ey: 84 };
    const vr = vp.getBoundingClientRect();
    const hr = heroBoxRef.current?.getBoundingClientRect();
    const er = enemyBoxRef.current?.getBoundingClientRect();
    const hx = hr ? hr.right - vr.left - 18 : vr.width * 0.22;
    const hy = hr ? hr.top - vr.top + hr.height * 0.48 : vr.height * 0.52;
    const ex = er ? er.left - vr.left + 22 : vr.width * 0.78;
    const ey = er ? er.top - vr.top + er.height * 0.48 : vr.height * 0.52;
    return { hx, hy, ex, ey };
  };

  // Spawn ranged projectile / beam on every combatEvent
  useEffect(() => {
    if (!combatEvent) return;
    const { hx, hy, ex, ey } = getAnchors();

    if (combatEvent.heroShout) {
      setHeroBanter({ id: combatEvent.id, text: combatEvent.heroShout });
    }
    if (combatEvent.enemyShout) {
      setEnemyBanter({ id: combatEvent.id, text: combatEvent.enemyShout });
    }

    if (combatEvent.kind === 'boss_enter') {
      setEnemyAnim({ id: combatEvent.id, cls: 'anim-boss-enter' });
      ringsRef.current.push({
        x: ex,
        y: ey,
        r: 14,
        maxR: 92,
        color: '#F43F5E',
        life: 0,
        maxLife: 380,
      });
      return;
    }

    if (combatEvent.kind === 'miss') {
      // Enemy casts crimson orb toward Hero!
      setEnemyAnim({ id: combatEvent.id, cls: 'anim-enemy-cast' });
      ringsRef.current.push({
        x: ex,
        y: ey,
        r: 8,
        maxR: 40,
        color: '#F43F5E',
        life: 0,
        maxLife: 220,
      });
      projectilesRef.current.push({
        kind: 'enemy_orb',
        weaponIndex: 0,
        x: ex,
        y: ey,
        startX: ex,
        targetX: hx + 12,
        progress: 0,
        durationMs: 165,
        color: '#F43F5E',
        coreColor: '#FDA4AF',
        impacted: false,
        onImpactKind: 'miss',
      });

      const tid = window.setTimeout(() => {
        setHeroAnim({ id: combatEvent.id, cls: 'anim-hero-guard' });
        setStageFlash('boss');
        window.setTimeout(() => setStageFlash('none'), 160);
        setImpactPopup({
          id: combatEvent.id,
          side: 'hero',
          text: isBoss ? '✕ 红心 -1!' : '✕ 失误招架!',
          cls: 'text-base xl:text-lg font-black text-white bg-[#E62E3D] border-2 border-white px-2.5 py-0.5 rounded-xl shadow-[0_3px_0_#991B1B]',
        });
      }, 140);
      return () => window.clearTimeout(tid);
    }

    // Hero ranged attack — tailored by equipped weapon tier & escalating VFX power!
    const wProfile = getWeaponVfxProfile(weaponIndex);
    const isFury = combatEvent.kind === 'fury';
    const isCrit =
      isFury ||
      combatEvent.kind === 'crit' ||
      combatEvent.kind === 'godspeed' ||
      combatEvent.kind === 'puppet_ko' ||
      combatEvent.kind === 'boss_ko';

    setHeroAnim({
      id: combatEvent.id,
      cls: isCrit ? 'anim-hero-slash-crit' : 'anim-hero-slash',
    });

    // Launch weapon-scaled muzzle flash ring (double ring for Tier 6+ weapons!)
    const muzzleMaxR = Math.round((isFury ? 98 : isCrit ? 70 : 48) * wProfile.power);
    ringsRef.current.push({
      x: hx,
      y: hy,
      r: 12,
      maxR: muzzleMaxR,
      color: isFury ? '#FF5A5F' : wProfile.primary,
      life: 0,
      maxLife: isFury ? 380 : 270,
    });
    if (weaponIndex >= 5 || isCrit) {
      ringsRef.current.push({
        x: hx,
        y: hy,
        r: 6,
        maxR: Math.round(muzzleMaxR * 0.68),
        color: wProfile.secondary,
        life: 0,
        maxLife: 230,
      });
    }

    // Energy beams scale with weapon tier (Tier 9 fires full rainbow beams on Fury/Crit!)
    if (isFury || combatEvent.kind === 'boss_ko') {
      setStageFlash('fury');
      window.setTimeout(() => setStageFlash('none'), 180);
      const beamCols =
        weaponIndex >= 9
          ? ['#FF5A5F', '#FACC15', '#34D399', '#38BDF8', '#A78BFA']
          : [wProfile.primary, wProfile.secondary, '#FF5A5F'];
      beamCols.forEach((col, bIdx) => {
        const offset = (bIdx - (beamCols.length - 1) / 2) * 11;
        beamsRef.current.push({
          x1: hx,
          x2: ex + 26,
          y: hy + offset,
          life: 0,
          maxLife: 500 - bIdx * 24,
          color: col,
          width: Math.round((bIdx === 0 ? 34 : 18) * Math.min(1.4, wProfile.power)),
        });
      });
    } else if (isCrit || weaponIndex >= 6) {
      beamsRef.current.push({
        x1: hx,
        x2: ex + 22,
        y: hy,
        life: 0,
        maxLife: isCrit ? 320 : 210,
        color: isCrit ? wProfile.primary : wProfile.secondary,
        width: Math.round((isCrit ? 22 : 12) * wProfile.power),
      });
    }

    const travelMs = isCrit ? 135 : 165;
    projectilesRef.current.push({
      kind: isCrit ? 'crit_wave' : 'wave',
      weaponIndex,
      x: hx,
      y: hy,
      startX: hx,
      targetX: ex + 12,
      progress: 0,
      durationMs: travelMs,
      color: isFury ? '#FF5A5F' : wProfile.primary,
      coreColor: wProfile.core,
      impacted: false,
      onImpactKind: combatEvent.kind,
    });

    // Secondary twin shockwave on Crit / Fury OR high-tier weapons (Tier 7+)
    if (isCrit || weaponIndex >= 7) {
      projectilesRef.current.push({
        kind: 'wave',
        weaponIndex,
        x: hx - 24,
        y: hy,
        startX: hx - 24,
        targetX: ex + 12,
        progress: 0,
        durationMs: travelMs + 34,
        color: wProfile.secondary,
        coreColor: '#FFFFFF',
        impacted: false,
        onImpactKind: combatEvent.kind,
      });
    }

    // Trigger synchronized Enemy hit-flash & bold outlined floating damage right as projectile lands!
    const timers: number[] = [];
    const hitTid = window.setTimeout(() => {
      if (combatEvent.kind === 'boss_ko') {
        setEnemyAnim({ id: combatEvent.id, cls: 'anim-enemy-ko' });
      } else if (combatEvent.kind === 'puppet_ko') {
        setEnemyAnim({ id: combatEvent.id, cls: 'anim-enemy-ko' });
        const spawnTid = window.setTimeout(() => {
          setEnemyAnim({ id: combatEvent.id + 0.5, cls: 'anim-enemy-spawn' });
        }, 360);
        timers.push(spawnTid);
      } else {
        setEnemyAnim({ id: combatEvent.id, cls: 'anim-enemy-hit' });
      }

      const dmgText = [
        combatEvent.damage ? `-${combatEvent.damage}` : '',
        combatEvent.label ?? '',
      ]
        .filter(Boolean)
        .join(' ');
      if (dmgText) {
        setImpactPopup({
          id: combatEvent.id,
          side: 'enemy',
          text: dmgText,
          cls: isFury
            ? 'text-xl xl:text-2xl font-black text-white bg-gradient-to-r from-[#FF5A5F] to-amber-500 border-2 border-white px-3 py-0.5 rounded-xl shadow-[0_4px_0_#B45309]'
            : combatEvent.kind === 'godspeed' || combatEvent.kind === 'boss_ko'
              ? 'text-lg xl:text-xl font-black text-white bg-sky-500 border-2 border-white px-2.5 py-0.5 rounded-xl shadow-[0_3px_0_#0369A1]'
              : combatEvent.kind === 'crit' || combatEvent.kind === 'puppet_ko'
                ? 'text-base xl:text-lg font-black text-white bg-emerald-500 border-2 border-white px-2.5 py-0.5 rounded-xl shadow-[0_3px_0_#047857]'
                : 'text-sm xl:text-base font-black text-amber-950 bg-[#FFD43B] border-2 border-white px-2.5 py-0.5 rounded-xl shadow-[0_3px_0_#B45309]',
        });
      }
    }, Math.max(70, travelMs - 15));
    timers.push(hitTid);

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [combatEvent, isBoss, weaponIndex]);

  // Dedicated 60fps Canvas Loop for Projectiles, Beams, Charge Orbs & Impact Explosions
  useEffect(() => {
    const canvas = canvasRef.current;
    const vp = stageViewportRef.current;
    if (!canvas || !vp) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = vp.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTs = performance.now();

    const spawnExplosion = (
      x: number,
      y: number,
      color: string,
      count: number,
      dirX: number,
      isShield = false
    ) => {
      // Double shockwave rings for massive Smash-Bros style impact!
      ringsRef.current.push({
        x,
        y,
        r: 14,
        maxR: isShield ? 68 : count > 30 ? 128 : 88,
        color,
        life: 0,
        maxLife: isShield ? 300 : 360,
        isShield,
      });
      ringsRef.current.push({
        x,
        y,
        r: 6,
        maxR: isShield ? 44 : count > 30 ? 86 : 56,
        color: '#FFFFFF',
        life: 0,
        maxLife: 240,
        isShield,
      });
      for (let i = 0; i < count; i++) {
        const angle = (Math.random() - 0.5) * Math.PI * 1.7 + (dirX < 0 ? Math.PI : 0);
        const speed = 150 + Math.random() * 440;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 3.5 + Math.random() * 5.0,
          color: i % 4 === 0 ? '#FFFFFF' : i % 4 === 1 ? '#FACC15' : color,
          life: 0,
          maxLife: 280 + Math.random() * 280,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(40, now - lastTs);
      lastTs = now;
      const w = vp.clientWidth;
      const h = vp.clientHeight;
      ctx.clearRect(0, 0, w, h);

      // 0. Ambient Drifting Embers across the Dojo Stage
      if (embersRef.current.length < 24 && w > 0 && h > 0) {
        while (embersRef.current.length < 24) {
          embersRef.current.push({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 18,
            vy: -(10 + Math.random() * 22),
            r: 0.9 + Math.random() * 1.8,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
      const emberColor = isBossRef.current
        ? '#FB7185'
        : feverTierRef.current === 3
          ? '#67E8F9'
          : '#FCD34D';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const e of embersRef.current) {
        e.x += (e.vx + Math.sin(now * 0.002 + e.phase) * 10) * (dt / 1000);
        e.y += e.vy * (dt / 1000);
        if (e.y < -8) {
          e.y = h + 6;
          e.x = Math.random() * w;
        }
        if (e.x < -8) e.x = w + 6;
        if (e.x > w + 8) e.x = -6;
        const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now * 0.004 + e.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = emberColor;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 0.5 Dynamic Speed Wind-Streaks in Blaze/Hyper Fever (25+ combo) & Boss Sky Lightning
      if (feverTierRef.current >= 2 && w > 0 && h > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const streakColor =
          feverTierRef.current === 3
            ? 'rgba(0,245,212,0.22)'
            : 'rgba(255,176,32,0.18)';
        ctx.strokeStyle = streakColor;
        ctx.lineWidth = 1.4;
        for (let s = 0; s < 5; s++) {
          const sx = ((now * 0.65 + s * 290) % (w + 220)) - 110;
          const sy = 22 + ((s * 37) % Math.max(40, h - 36));
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 75, sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (isBossRef.current && Math.random() < 0.008 && w > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(251,113,133,0.45)';
        ctx.lineWidth = 1.6;
        const bx = w * (0.2 + Math.random() * 0.6);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + (Math.random() - 0.5) * 30, 32);
        ctx.lineTo(bx + (Math.random() - 0.5) * 40, 68);
        ctx.stroke();
        ctx.restore();
      }

      // 1. Key-1 Charging Aura Vortex at Hero blade
      if (chargingRef.current) {
        const { hx, hy } = getAnchors();
        const pulse = 10 + Math.sin(now * 0.025) * 3.5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(hx, hy, 2, hx, hy, pulse * 2.2);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.4, 'rgba(255,176,32,0.75)');
        grad.addColorStop(1, 'rgba(255,176,32,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(hx, hy, pulse * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (Math.random() < 0.45) {
          const a = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 18;
          sparksRef.current.push({
            x: hx + Math.cos(a) * dist,
            y: hy + Math.sin(a) * dist,
            vx: -Math.cos(a) * 120,
            vy: -Math.sin(a) * 120,
            size: 2,
            color: '#FDE68A',
            life: 0,
            maxLife: 210,
          });
        }
      }

      // 2. Massive Nintendo-Style Piercing Energy Beams (source-over with crisp dark/white contrast!)
      for (let i = beamsRef.current.length - 1; i >= 0; i--) {
        const b = beamsRef.current[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          beamsRef.current.splice(i, 1);
          continue;
        }
        const alpha = 1 - b.life / b.maxLife;
        const curW = b.width * (0.45 + 0.65 * alpha);
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, alpha * 1.25);
        ctx.lineCap = 'round';

        // Bold outer contrast aura so beam pops vibrantly over sunlit sky
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
        ctx.lineWidth = curW + 8;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y);
        ctx.lineTo(b.x2, b.y);
        ctx.stroke();

        // Main vivid beam body
        ctx.strokeStyle = b.color;
        ctx.lineWidth = curW;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y);
        ctx.lineTo(b.x2, b.y);
        ctx.stroke();

        // Bright white-hot inner core
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = curW * 0.44;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y);
        ctx.lineTo(b.x2, b.y);
        ctx.stroke();

        // Crackling lightning arc around beam
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const segs = 10;
        for (let s = 0; s <= segs; s++) {
          const px = b.x1 + ((b.x2 - b.x1) * s) / segs;
          const py = b.y + (s === 0 || s === segs ? 0 : (Math.random() - 0.5) * 44);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3. Supercharged Flying Ranged Projectiles (10x bolder Smash-style Star-Crescent Waves & Enemy Orbs!)
      for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
        const p = projectilesRef.current[i];
        p.progress += dt / p.durationMs;
        const t = Math.min(1, p.progress);
        const eased = 1 - Math.pow(1 - t, 2);
        p.x = p.startX + (p.targetX - p.startX) * eased;

        // Dense weapon-themed trail sparks along flight path (higher tier = denser & richer!)
        const wp = getWeaponVfxProfile(p.weaponIndex);
        const trailCount = p.kind === 'enemy_orb' ? 2 : wp.trailCount;
        for (let k = 0; k < trailCount; k++) {
          const sparkCol =
            p.kind === 'enemy_orb'
              ? k === 0
                ? p.color
                : '#FFFFFF'
              : wp.style === 'rainbow_crown'
                ? RAINBOW_BANDS[(Math.floor(now * 0.03) + k) % RAINBOW_BANDS.length]
                : k === 0
                  ? wp.primary
                  : k === 1
                    ? wp.secondary
                    : '#FFFFFF';
          sparksRef.current.push({
            x: p.x + (Math.random() - 0.5) * 18,
            y: p.y + (Math.random() - 0.5) * (34 * wp.power),
            vx: (p.kind === 'enemy_orb' ? 80 : -110) + (Math.random() - 0.5) * 60,
            vy: (Math.random() - 0.5) * (wp.style === 'sakura_fan' ? 95 : 70),
            size: (2.6 + Math.random() * 3.4) * Math.min(1.35, wp.power),
            color: sparkCol,
            life: 0,
            maxLife: 185 + Math.random() * 145,
          });
        }

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowColor = p.color;
        ctx.shadowBlur = Math.round(18 * wp.power);

        if (p.kind === 'enemy_orb') {
          // Bold dark-rimmed crimson counter-blast orb streaking right-to-left
          const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x + 150, p.y);
          tailGrad.addColorStop(0, '#E11D48');
          tailGrad.addColorStop(0.5, 'rgba(244,63,94,0.75)');
          tailGrad.addColorStop(1, 'rgba(244,63,94,0)');
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 22;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 150, p.y);
          ctx.stroke();

          ctx.fillStyle = '#9F1239';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FF5A5F';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(p.x - 3, p.y - 3, 6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 10 SIGNATURE ESCALATING WEAPON SHOCKWAVE STYLES!
          const scale = (p.kind === 'crit_wave' ? 1.48 : 1.18) * wp.power;
          const tailLen = Math.round((p.kind === 'crit_wave' ? 185 : 135) * wp.power);
          const spin = t * Math.PI * 5;

          if (wp.style === 'rainbow_crown') {
            // Tier 9: Full-spectrum Prismatic Rainbow Comet + Rotating 8-Point Golden Crown Star!
            RAINBOW_BANDS.forEach((band, bIdx) => {
              const yOff = (bIdx - 2.5) * 6.5 * (scale * 0.55);
              const g = ctx.createLinearGradient(p.x, p.y + yOff, p.x - tailLen, p.y + yOff);
              g.addColorStop(0, band);
              g.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.strokeStyle = g;
              ctx.lineWidth = 7 * (scale * 0.65);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.x, p.y + yOff);
              ctx.lineTo(p.x - tailLen, p.y + yOff);
              ctx.stroke();
            });
            ctx.fillStyle = 'rgba(30,41,59,0.45)';
            drawStarPolygon(ctx, p.x, p.y, 8, 30 * (scale * 0.65), 14 * (scale * 0.65), spin);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            drawStarPolygon(ctx, p.x, p.y, 8, 26 * (scale * 0.65), 12 * (scale * 0.65), spin);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            drawStarPolygon(ctx, p.x, p.y, 8, 15 * (scale * 0.65), 7 * (scale * 0.65), -spin);
            ctx.fill();
          } else if (wp.style === 'honey_star') {
            // Tier 1: Spinning Golden Honey Star Orb!
            const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x - tailLen, p.y);
            tailGrad.addColorStop(0, wp.primary);
            tailGrad.addColorStop(1, 'rgba(251,191,36,0)');
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 16 * scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - tailLen, p.y);
            ctx.stroke();
            ctx.fillStyle = 'rgba(120,53,15,0.45)';
            drawStarPolygon(ctx, p.x, p.y, 5, 25 * scale, 11 * scale, spin);
            ctx.fill();
            ctx.fillStyle = wp.primary;
            drawStarPolygon(ctx, p.x, p.y, 5, 22 * scale, 10 * scale, spin);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            drawStarPolygon(ctx, p.x, p.y, 5, 11 * scale, 5 * scale, spin);
            ctx.fill();
          } else if (wp.style === 'boomerang') {
            // Tier 2: Fast-Spinning Sky-Blue Winged Boomerang!
            const curveY = p.y - Math.sin(t * Math.PI) * 24;
            ctx.strokeStyle = 'rgba(56,189,248,0.55)';
            ctx.lineWidth = 10 * scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, curveY);
            ctx.quadraticCurveTo(p.x - tailLen * 0.5, curveY + 14, p.x - tailLen, p.y);
            ctx.stroke();

            ctx.translate(p.x, curveY);
            ctx.rotate(spin * 1.4);
            ctx.strokeStyle = '#0369A1';
            ctx.lineWidth = 12 * scale;
            ctx.beginPath();
            ctx.arc(0, 0, 22 * scale, -Math.PI * 0.72, Math.PI * 0.25);
            ctx.stroke();
            ctx.strokeStyle = wp.primary;
            ctx.lineWidth = 8 * scale;
            ctx.beginPath();
            ctx.arc(0, 0, 22 * scale, -Math.PI * 0.72, Math.PI * 0.25);
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3 * scale;
            ctx.beginPath();
            ctx.arc(0, 0, 22 * scale, -Math.PI * 0.65, Math.PI * 0.18);
            ctx.stroke();
          } else if (wp.style === 'sakura_fan') {
            // Tier 3: Twin Pink Sakura Wind Crescents + Drifting Petals!
            for (const offset of [-14, 14]) {
              const g = ctx.createLinearGradient(p.x, p.y + offset, p.x - tailLen, p.y + offset);
              g.addColorStop(0, wp.primary);
              g.addColorStop(1, 'rgba(244,114,182,0)');
              ctx.strokeStyle = g;
              ctx.lineWidth = 11 * scale;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.x, p.y + offset);
              ctx.lineTo(p.x - tailLen * 0.85, p.y + offset);
              ctx.stroke();
            }
            ctx.fillStyle = 'rgba(157,23,77,0.38)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 26 * scale, -Math.PI * 0.55, Math.PI * 0.55);
            ctx.fill();
            ctx.fillStyle = wp.primary;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 22 * scale, -Math.PI * 0.55, Math.PI * 0.55);
            ctx.fill();
            ctx.fillStyle = '#FFF1F2';
            ctx.beginPath();
            ctx.arc(p.x + 2, p.y, 13 * scale, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.fill();
          } else if (wp.style === 'emerald_sonic') {
            // Tier 4: Twin Parallel Emerald Tuning-Fork Sonic Rings!
            for (const offset of [-12 * scale, 12 * scale]) {
              const g = ctx.createLinearGradient(p.x, p.y + offset, p.x - tailLen, p.y + offset);
              g.addColorStop(0, wp.primary);
              g.addColorStop(1, 'rgba(16,185,129,0)');
              ctx.strokeStyle = g;
              ctx.lineWidth = 9 * scale;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.x + 10, p.y + offset);
              ctx.lineTo(p.x - tailLen, p.y + offset);
              ctx.stroke();
            }
            for (let rIdx = 0; rIdx < 3; rIdx++) {
              const rx = p.x - rIdx * 22 * scale;
              const ry = (26 - rIdx * 5) * scale;
              ctx.strokeStyle = rIdx === 0 ? '#FFFFFF' : wp.primary;
              ctx.lineWidth = (5 - rIdx) * scale;
              ctx.beginPath();
              ctx.ellipse(rx, p.y, 9 * scale, ry, 0, -Math.PI * 0.55, Math.PI * 0.55);
              ctx.stroke();
            }
          } else if (wp.style === 'coral_bubble') {
            // Tier 5: Iridescent Coral-Turquoise Glossy Bubble Cluster!
            const bubbles = [
              { dx: 8, dy: 0, r: 17 * scale, c: wp.primary },
              { dx: -16, dy: -16 * scale, r: 12 * scale, c: wp.secondary },
              { dx: -18, dy: 15 * scale, r: 11 * scale, c: '#FDE047' },
            ];
            for (const b of bubbles) {
              ctx.fillStyle = b.c + 'AA';
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(p.x + b.dx, p.y + b.dy, b.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(p.x + b.dx - b.r * 0.32, p.y + b.dy - b.r * 0.32, b.r * 0.28, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (wp.style === 'aurora_lance') {
            // Tier 6: Piercing Faceted Aurora Crystal Lance!
            const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x - tailLen * 1.15, p.y);
            tailGrad.addColorStop(0, wp.secondary);
            tailGrad.addColorStop(0.5, wp.primary);
            tailGrad.addColorStop(1, 'rgba(14,165,233,0)');
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 14 * scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - tailLen * 1.15, p.y);
            ctx.stroke();

            ctx.fillStyle = '#0369A1';
            ctx.beginPath();
            ctx.moveTo(p.x + 34 * scale, p.y);
            ctx.lineTo(p.x - 10 * scale, p.y - 18 * scale);
            ctx.lineTo(p.x - 28 * scale, p.y);
            ctx.lineTo(p.x - 10 * scale, p.y + 18 * scale);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = wp.secondary;
            ctx.beginPath();
            ctx.moveTo(p.x + 28 * scale, p.y);
            ctx.lineTo(p.x - 8 * scale, p.y - 12 * scale);
            ctx.lineTo(p.x - 20 * scale, p.y);
            ctx.lineTo(p.x - 8 * scale, p.y + 12 * scale);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(p.x + 20 * scale, p.y);
            ctx.lineTo(p.x - 4 * scale, p.y - 5 * scale);
            ctx.lineTo(p.x - 12 * scale, p.y);
            ctx.lineTo(p.x - 4 * scale, p.y + 5 * scale);
            ctx.closePath();
            ctx.fill();
          } else if (wp.style === 'thunder_taiko') {
            // Tier 7: Massive Crimson-Gold Taiko Blast Wave + Crackling Lightning!
            const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x - tailLen, p.y);
            tailGrad.addColorStop(0, wp.primary);
            tailGrad.addColorStop(0.5, wp.secondary);
            tailGrad.addColorStop(1, 'rgba(239,68,68,0)');
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 22 * scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - tailLen, p.y);
            ctx.stroke();

            // Crackling thunderbolt zig-zag
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            for (let s = 0; s <= 6; s++) {
              const lx = p.x - (tailLen * s) / 6;
              const ly = p.y + (s === 0 || s === 6 ? 0 : (s % 2 === 0 ? 1 : -1) * 18 * scale);
              if (s === 0) ctx.moveTo(lx, ly);
              else ctx.lineTo(lx, ly);
            }
            ctx.stroke();

            // Heavy crimson-gold drum shock crescent
            ctx.fillStyle = '#991B1B';
            ctx.beginPath();
            ctx.moveTo(p.x - 18 * scale, p.y - 36 * scale);
            ctx.quadraticCurveTo(p.x + 30 * scale, p.y, p.x - 18 * scale, p.y + 36 * scale);
            ctx.quadraticCurveTo(p.x + 6 * scale, p.y, p.x - 18 * scale, p.y - 36 * scale);
            ctx.fill();
            ctx.fillStyle = wp.secondary;
            ctx.beginPath();
            ctx.moveTo(p.x - 12 * scale, p.y - 28 * scale);
            ctx.quadraticCurveTo(p.x + 24 * scale, p.y, p.x - 12 * scale, p.y + 28 * scale);
            ctx.quadraticCurveTo(p.x + 4 * scale, p.y, p.x - 12 * scale, p.y - 28 * scale);
            ctx.fill();
          } else if (wp.style === 'astral_moon') {
            // Tier 8: Dual-Orbiting Royal Violet & Gold Astral Crescent Chakram!
            const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x - tailLen, p.y);
            tailGrad.addColorStop(0, wp.primary);
            tailGrad.addColorStop(0.55, 'rgba(139,92,246,0.65)');
            tailGrad.addColorStop(1, 'rgba(139,92,246,0)');
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 18 * scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - tailLen, p.y);
            ctx.stroke();

            ctx.translate(p.x, p.y);
            ctx.rotate(spin * 1.2);
            ctx.strokeStyle = wp.secondary;
            ctx.lineWidth = 4 * scale;
            ctx.beginPath();
            ctx.arc(0, 0, 24 * scale, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = wp.primary;
            ctx.beginPath();
            ctx.arc(0, 0, 22 * scale, -Math.PI * 0.75, Math.PI * 0.75);
            ctx.arc(7 * scale, 0, 15 * scale, Math.PI * 0.65, -Math.PI * 0.65, true);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            drawStarPolygon(ctx, -6 * scale, 0, 4, 9 * scale, 3 * scale, -spin);
            ctx.fill();
          } else {
            // Tier 0 (Oak Mallet): Classic Crisp Sunlit Amber Star-Crescent Shockwave
            const tailGrad = ctx.createLinearGradient(p.x, p.y, p.x - tailLen, p.y);
            tailGrad.addColorStop(0, wp.primary);
            tailGrad.addColorStop(0.5, wp.primary + 'AA');
            tailGrad.addColorStop(1, 'rgba(255,176,32,0)');
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 18 * scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x - 4, p.y);
            ctx.lineTo(p.x - tailLen, p.y);
            ctx.stroke();

            ctx.fillStyle = 'rgba(30, 41, 59, 0.5)';
            ctx.beginPath();
            ctx.moveTo(p.x - 18 * scale, p.y - 34 * scale);
            ctx.quadraticCurveTo(p.x + 26 * scale, p.y, p.x - 18 * scale, p.y + 34 * scale);
            ctx.quadraticCurveTo(p.x + 6 * scale, p.y, p.x - 18 * scale, p.y - 34 * scale);
            ctx.fill();

            ctx.fillStyle = wp.primary;
            ctx.beginPath();
            ctx.moveTo(p.x - 14 * scale, p.y - 30 * scale);
            ctx.quadraticCurveTo(p.x + 22 * scale, p.y, p.x - 14 * scale, p.y + 30 * scale);
            ctx.quadraticCurveTo(p.x + 6 * scale, p.y, p.x - 14 * scale, p.y - 30 * scale);
            ctx.fill();

            ctx.fillStyle = p.coreColor;
            ctx.beginPath();
            ctx.moveTo(p.x - 7 * scale, p.y - 19 * scale);
            ctx.quadraticCurveTo(p.x + 15 * scale, p.y, p.x - 7 * scale, p.y + 19 * scale);
            ctx.quadraticCurveTo(p.x + 4 * scale, p.y, p.x - 7 * scale, p.y - 19 * scale);
            ctx.fill();
          }
        }
        ctx.restore();

        if (t >= 1 && !p.impacted) {
          p.impacted = true;
          if (p.kind === 'enemy_orb') {
            spawnExplosion(p.targetX, p.y, '#E11D48', 32, -1, true);
          } else {
            const baseCount =
              p.onImpactKind === 'boss_ko' || p.onImpactKind === 'fury'
                ? 64
                : p.onImpactKind === 'puppet_ko'
                  ? 46
                  : p.onImpactKind === 'godspeed' || p.onImpactKind === 'crit'
                    ? 38
                    : 24;
            const scaledCount = Math.round(baseCount * wp.power);
            spawnExplosion(p.targetX, p.y, wp.primary, scaledCount, 1, false);
            // High-tier weapons (Tier 6+) unleash multi-layered secondary impact shockwaves!
            if (p.weaponIndex >= 5) {
              ringsRef.current.push({
                x: p.targetX,
                y: p.y,
                r: 14,
                maxR: Math.round(92 * wp.power),
                color: wp.secondary,
                life: 0,
                maxLife: 340,
              });
            }
            if (p.weaponIndex >= 8) {
              ringsRef.current.push({
                x: p.targetX,
                y: p.y,
                r: 8,
                maxR: Math.round(126 * wp.power),
                color: wp.style === 'rainbow_crown' ? '#38BDF8' : '#FDE68A',
                life: 0,
                maxLife: 420,
              });
            }
          }
          projectilesRef.current.splice(i, 1);
        }
      }

      // 4. Bold Expanding Impact Shockwave Rings & Guard Shields (source-over for crispness!)
      for (let i = ringsRef.current.length - 1; i >= 0; i--) {
        const ring = ringsRef.current[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          ringsRef.current.splice(i, 1);
          continue;
        }
        const t = ring.life / ring.maxLife;
        const r = ring.r + (ring.maxR - ring.r) * (1 - Math.pow(1 - t, 3));
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, (1 - t) * 1.2);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.isShield ? 7 : 6.5 * (1 - t) + 2;
        ctx.beginPath();
        if (ring.isShield) {
          ctx.arc(ring.x - 8, ring.y, r * 0.85, -Math.PI * 0.45, Math.PI * 0.45);
        } else {
          ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 5. Bold Flying Impact Star Sparks (4-point Nintendo stars + bright dots)
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const s = sparksRef.current[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        const dtSec = dt / 1000;
        s.x += s.vx * dtSec;
        s.y += s.vy * dtSec;
        s.vy += 300 * dtSec;
        const alpha = 1 - s.life / s.maxLife;
        const rad = s.size * alpha + 1.2;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, alpha * 1.25);
        ctx.fillStyle = s.color;
        ctx.strokeStyle = 'rgba(30,41,59,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        // Crisp 4-point star spark
        ctx.moveTo(s.x, s.y - rad * 1.6);
        ctx.lineTo(s.x + rad * 0.45, s.y - rad * 0.45);
        ctx.lineTo(s.x + rad * 1.6, s.y);
        ctx.lineTo(s.x + rad * 0.45, s.y + rad * 0.45);
        ctx.lineTo(s.x, s.y + rad * 1.6);
        ctx.lineTo(s.x - rad * 0.45, s.y + rad * 0.45);
        ctx.lineTo(s.x - rad * 1.6, s.y);
        ctx.lineTo(s.x - rad * 0.45, s.y - rad * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const stageStr = String(stage).padStart(2, '0');

  return (
    <div
      className={`max-w-[1440px] w-full mx-auto rounded-3xl border-2 overflow-hidden transition-all duration-300 bg-white ${
        isBoss
          ? 'border-rose-400 shadow-[0_6px_0_#FDA4AF,0_14px_28px_rgba(244,63,94,0.16)]'
          : feverTier === 3
            ? 'border-sky-400 shadow-[0_6px_0_#7DD3FC,0_14px_28px_rgba(14,165,233,0.18)]'
            : 'border-[#EFE2C8] shadow-[0_6px_0_#E5D4B3,0_12px_24px_rgba(146,108,56,0.1)]'
      }`}
    >
      {/* Bright Nintendo Top Combat HUD Strip (Enlarged, crystal-clear typography) */}
      <div className="relative z-20 border-b-2 border-[#EFE2C8] bg-white/95 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-4">
        {/* Left: Home + Title + Boss Hearts */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onReturnHome}
            title="返回冒险广场"
            className="rounded-xl border-2 border-slate-200 bg-[#FFF9EE] p-2 text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer shrink-0 transition-colors"
          >
            <Home className="w-4 h-4" />
          </button>

          <span className="text-sm sm:text-base font-black text-slate-800 truncate max-w-[200px] sm:max-w-[280px]">
            {isBoundedRun ? title : `第 ${stageStr} 关 · 无尽星光`}
          </span>

          {isBoundedRun && isBoss && (
            <div
              className="flex items-center gap-1 rounded-xl border-2 border-rose-200 bg-rose-50 px-2.5 py-1 shrink-0"
              title="红心护盾：误按扣 1 颗，连续答对 3 次恢复 1 颗"
            >
              {[1, 2, 3].map((idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 transition-all ${
                    idx <= bossShields
                      ? 'text-rose-500 fill-rose-500'
                      : 'text-slate-300'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Center: Clean Enemy / Boss Progress Bar */}
        <div className="flex-1 max-w-lg flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between text-xs sm:text-sm leading-none">
            <span
              className={`font-black tracking-wide truncate flex items-center gap-1.5 ${
                isBoss ? 'text-rose-600' : 'text-slate-700'
              }`}
            >
              {isBoss ? (
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500" />
              ) : (
                <Swords className="w-4 h-4 shrink-0 text-amber-500" />
              )}
              <span>{enemyName}</span>
            </span>
            <span className="mono-font font-extrabold text-slate-600 shrink-0 ml-2">
              {isBoundedRun
                ? isBoss
                  ? `关主 ${Math.max(0, bossTarget - bossDone)}/${bossTarget}`
                  : `${waveDone} / ${waveTarget}`
                : `${Math.max(0, Math.round(hp))} HP`}
            </span>
          </div>

          <div className="relative h-3 w-full rounded-full bg-amber-100 border border-amber-200/80 overflow-hidden">
            {!isBoundedRun && (
              <div
                className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out ${
                  isBoss ? 'bg-rose-200' : 'bg-amber-200'
                }`}
                style={{ width: `${trailHpPct}%` }}
              />
            )}
            <div
              className={`relative h-full rounded-full transition-[width] duration-150 ${
                isBoss
                  ? 'bg-gradient-to-r from-[#FF5A5F] via-orange-400 to-amber-400'
                  : feverTier === 3
                    ? 'bg-gradient-to-r from-sky-400 via-violet-400 to-amber-400'
                    : 'bg-gradient-to-r from-emerald-400 to-sky-400'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        {/* Right: Starlight Gauge + Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="hidden sm:flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-amber-50 px-3 py-1.5"
            title="星光大招槽：满 100% 下次命中自动释放「彩虹星光冲击」"
          >
            <span
              className={`text-xs font-black whitespace-nowrap ${
                furyPct >= 100 ? 'text-amber-600 animate-pulse' : 'text-amber-700'
              }`}
            >
              {furyPct >= 100 ? '星光满格!' : '星光'}
            </span>
            <div className="w-16 h-2.5 rounded-full bg-amber-200/70 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-200 ${
                  furyPct >= 100
                    ? 'bg-gradient-to-r from-amber-400 via-rose-400 to-sky-400'
                    : 'bg-gradient-to-r from-amber-400 to-orange-400'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, furyPct))}%` }}
              />
            </div>
          </div>

          {started && !isBoundedRun && sessionHits > 0 && onEndEndlessRun && (
            <button
              type="button"
              onClick={onEndEndlessRun}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-sky-300 bg-sky-50 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-sky-700 hover:bg-sky-100 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" />
              结算
            </button>
          )}

          {started && (
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-[#FFF9EE] px-3 py-1.5 text-xs sm:text-sm font-extrabold text-slate-700 hover:border-amber-300 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              {paused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-500" /> 继续
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-500" /> 暂停
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Live 2D Sunlit Nintendo Combat Viewport */}
      <div
        ref={stageViewportRef}
        className="relative h-[140px] xl:h-[160px] w-full overflow-hidden select-none bg-sky-200"
      >
        {/* Animated Looping Sunlit Village <-> Starlight Festival Backdrops */}
        <div aria-hidden="true" className="absolute inset-0">
          <img
            src={BG_DOJO_WAVE_PATH}
            alt=""
            className={`absolute inset-0 w-full h-full object-cover object-[50%_62%] transition-opacity duration-700 ${
              isBoss ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <img
            src={BG_DOJO_BOSS_PATH}
            alt=""
            className={`absolute inset-0 w-full h-full object-cover object-[50%_58%] transition-opacity duration-700 ${
              isBoss ? 'opacity-100' : 'opacity-0'
            }`}
          />
          {/* Subtle sunlit atmospheric polish (never darkens the joyful sky) */}
          <div
            className={`absolute inset-0 transition-colors duration-500 ${
              feverTier === 3 && !isBoss
                ? 'bg-gradient-to-r from-sky-400/12 via-amber-200/10 to-violet-400/12'
                : 'bg-gradient-to-t from-amber-950/12 via-transparent to-white/10'
            }`}
          />
        </div>

        {/* Fighters Layer */}
        <div className="relative z-10 h-full max-w-5xl mx-auto px-8 sm:px-16 flex items-end justify-between pb-2 pointer-events-none">
          {/* LEFT: Hero Tiger Adventurer */}
          <div ref={heroBoxRef} className="relative flex flex-col items-center">
            <div
              className={`absolute -bottom-0.5 w-24 h-3.5 rounded-full blur-sm transition-all duration-200 ${
                isCharging
                  ? 'bg-amber-400/80 scale-125'
                  : feverTier === 3
                    ? 'bg-sky-400/70 scale-125'
                    : 'bg-amber-950/25'
              }`}
            />
            <div
              key={heroAnim ? `hero-${heroAnim.id}` : 'hero-idle'}
              className={`relative transition-transform duration-100 ${
                isCharging ? 'translate-x-3 scale-105' : ''
              } ${heroAnim?.cls ?? ''}`}
            >
              <img
                src={getHeroSpritePath(weaponIndex)}
                alt="元气小虎"
                className="h-[106px] xl:h-[122px] w-auto object-contain drop-shadow-[0_6px_10px_rgba(69,26,3,0.28)]"
              />
            </div>

            {impactPopup?.side === 'hero' && (
              <span
                key={`hero-pop-${impactPopup.id}`}
                className={`absolute top-6 left-1/2 -translate-x-1/2 z-30 mono-font font-black whitespace-nowrap anim-dmg-float ${impactPopup.cls}`}
              >
                {impactPopup.text}
              </span>
            )}

            {heroBanter && (
              <div
                key={`hero-banter-${heroBanter.id}`}
                className="absolute top-2 left-full ml-1.5 z-30 rounded-2xl border-2 border-amber-400 bg-white/95 px-3 py-1 text-xs font-black text-amber-800 whitespace-nowrap shadow-[0_3px_0_#F59E0B] anim-banter-pop"
              >
                {heroBanter.text}
              </div>
            )}
          </div>

          {/* CENTER: Ready Banner or Clear Stamp */}
          <div className="flex-1 h-full flex items-center justify-center">
            {!started && (
              <div className="flex flex-col items-center gap-1.5 text-center">
                <span className="rounded-2xl border-2 border-amber-300 bg-white/92 px-4 py-1 text-xl xl:text-2xl font-black tracking-widest text-[#E62E3D] shadow-[0_4px_0_#F59E0B]">
                  准备出发！
                </span>
                <span className="text-[11px] font-bold text-slate-700 bg-white/90 px-3 py-0.5 rounded-full border border-amber-200 shadow-sm">
                  {isBoundedRun
                    ? `完成 ${waveTarget} 题后挑战 ${resolvedBossName}`
                    : `已通关 ${bossClearCount} 位关主`}
                </span>
              </div>
            )}

            {combatEvent?.kind === 'boss_ko' && (
              <span
                key={`ko-${combatEvent.id}`}
                className="text-4xl xl:text-5xl font-black tracking-wider text-amber-400 drop-shadow-[0_4px_0_#B45309] anim-callout-slam"
              >
                通关成功！
              </span>
            )}
          </div>

          {/* RIGHT: Wind-up Acorn Puppet or Star Boss */}
          <div ref={enemyBoxRef} className="relative flex flex-col items-center">
            <div
              className={`absolute -bottom-0.5 w-28 h-3.5 rounded-full blur-sm transition-all duration-300 ${
                isBoss
                  ? bossArchetype === 'phantom_variants'
                    ? 'bg-violet-500/45 scale-125'
                    : 'bg-rose-500/45 scale-125'
                  : 'bg-amber-950/25'
              }`}
            />
            <div
              key={enemyAnim ? `enemy-${enemyAnim.id}` : `enemy-${enemySprite}`}
              className={`relative ${enemyAnim?.cls ?? ''}`}
            >
              <img
                src={enemySprite}
                alt={enemyName}
                className={`w-auto object-contain ${
                  isBoss
                    ? 'h-[112px] xl:h-[128px] drop-shadow-[0_6px_12px_rgba(30,27,75,0.32)]'
                    : 'h-[102px] xl:h-[116px] drop-shadow-[0_6px_10px_rgba(69,26,3,0.28)]'
                }`}
              />
            </div>

            {impactPopup?.side === 'enemy' && (
              <span
                key={`enemy-pop-${impactPopup.id}`}
                className={`absolute top-6 left-1/2 -translate-x-1/2 z-30 mono-font font-black whitespace-nowrap anim-dmg-float ${impactPopup.cls}`}
              >
                {impactPopup.text}
              </span>
            )}

            {enemyBanter && (
              <div
                key={`enemy-banter-${enemyBanter.id}`}
                className="absolute top-2 right-full mr-1.5 z-30 rounded-2xl border-2 border-rose-400 bg-white/95 px-3 py-1 text-xs font-black text-rose-700 whitespace-nowrap shadow-[0_3px_0_#F43F5E] anim-banter-pop"
              >
                {enemyBanter.text}
              </div>
            )}
          </div>
        </div>

        {/* Layer 4: 60fps Ranged Sword-Wave, Piercing Beam & Explosion Canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />

        {/* Impact Hit-Stop Flash Overlay on Ultimate Fury / Miss / Boss K.O. */}
        {stageFlash !== 'none' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-30 transition-opacity duration-150 ${
              stageFlash === 'boss'
                ? 'bg-rose-500/35 ring-4 ring-inset ring-rose-500'
                : 'bg-gradient-to-r from-amber-300/45 via-white/55 to-sky-300/45'
            }`}
          />
        )}
      </div>
    </div>
  );
};
