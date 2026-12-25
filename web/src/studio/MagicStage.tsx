import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Crown,
  Eye,
  EyeOff,
  Flower2,
  Hand,
  Hash,
  Sparkles,
  Star,
  Smile,
} from 'lucide-react';
import { useFloraStore, type MagicEffectId } from '../app/store';
import { COMPANIONS, type CompanionId } from '../characters/stateMachine';
import {
  classifyGestureFromStates,
  countRaisedFingers,
  getFingerStates,
  GESTURE_EMOJIS,
  type TrackedHand,
} from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';

interface EffectMeta {
  id: MagicEffectId;
  label: string;
  hint: string;
  icon: typeof Flower2;
}

const EFFECTS: EffectMeta[] = [
  { id: 'flowers', label: 'Flowers', hint: 'Raise your fingers to bloom glowing flowers on each fingertip.', icon: Flower2 },
  { id: 'butterflies', label: 'Butterflies', hint: 'Open your palm to release luminous butterflies into flight.', icon: Sparkles },
  { id: 'stars', label: 'Stars', hint: 'Move your hand to paint shimmering starlight trails.', icon: Star },
  { id: 'companions', label: 'Companions', hint: 'Move your hand or pointer — your companion floats gently beside you.', icon: Smile },
  { id: 'crown', label: 'Floral Crown', hint: 'Look toward the camera to wear a tilt-aligned botanical crown.', icon: Crown },
  { id: 'skeleton', label: 'Hand Skeleton', hint: 'Inspect clean 21-point hand landmarks and skeletal lines.', icon: Hand },
  { id: 'fingers', label: 'Finger Counter', hint: 'Raise or fold fingers on either hand to count from 0 to 10.', icon: Hash },
];

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17],
  [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
];

const TIP_INDICES = [4, 8, 12, 16, 20];
const FLOWER_COLORS = ['#c4b5fd', '#f4b6c2', '#9fd7bc', '#e5b963', '#d98982'];

interface OverlayParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: string;
  phase: number;
  kind: 'butterfly' | 'star' | 'petal';
}

function drawBlossom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  // Glow halo
  const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.9);
  grad.addColorStop(0, `${color}aa`);
  grad.addColorStop(1, `${color}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Stem & leaf
  ctx.strokeStyle = '#2d7a58';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(r * 0.25, r * 0.7, r * 0.08, r * 1.35);
  ctx.stroke();

  // 6 curved petals
  ctx.rotate(angle);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.55, -r * 0.3, -r * 0.55, -r * 1.15, 0, -r * 1.25);
    ctx.bezierCurveTo(r * 0.55, -r * 1.15, r * 0.55, -r * 0.3, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fef0c7';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  tiltDeg: number,
  t: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((tiltDeg * Math.PI) / 180);

  const half = width * 0.52;
  // Golden band arc
  ctx.strokeStyle = '#e5b963';
  ctx.lineWidth = Math.max(5, width * 0.065);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, width * 0.1, half, width * 0.16, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // 5 blossoms + botanical leaves along crown
  const spots = [-0.82, -0.42, 0, 0.42, 0.82];
  spots.forEach((f, idx) => {
    const px = f * half;
    const py = -Math.cos(f * 1.25) * width * 0.09;
    const r = (idx === 2 ? 0.12 : 0.088) * width;
    drawBlossom(ctx, px, py, r, FLOWER_COLORS[idx], t * 0.3 + idx);
  });
  ctx.restore();
}

function drawCompanionSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  id: CompanionId,
  t: number,
  happy: boolean,
) {
  const meta = COMPANIONS[id];
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.5) * 9);
  const scale = happy ? 1.15 : 1;
  ctx.scale(scale, scale);

  // Soft aura
  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 62);
  aura.addColorStop(0, `${meta.accentColor}66`);
  aura.addColorStop(1, `${meta.accentColor}00`);
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fill();

  if (id === 'lumi') {
    const flap = 0.72 + Math.sin(t * 10) * 0.25;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.fillStyle = side === -1 ? '#c4b5fd' : '#f5d78e';
      ctx.beginPath();
      ctx.ellipse(24, -6, 24, 16, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(16, 12, 16, 11, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'bloom') {
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3 + 0.2);
      ctx.fillStyle = i % 2 === 0 ? '#b79eff' : '#d4c3ff';
      ctx.beginPath();
      ctx.ellipse(0, 22, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Main silhouette
  ctx.fillStyle = meta.primaryColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, id === 'nimbus' ? 36 : 28, id === 'lumi' ? 24 : 30, 0, 0, Math.PI * 2);
  ctx.fill();

  if (id === 'nimbus') {
    ctx.beginPath();
    ctx.arc(-22, 6, 18, 0, Math.PI * 2);
    ctx.arc(22, 6, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  if (id === 'sprout') {
    ctx.fillStyle = '#7bb093';
    ctx.beginPath();
    ctx.ellipse(-12, -32, 14, 7, -0.5, 0, Math.PI * 2);
    ctx.ellipse(12, -32, 14, 7, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (id === 'bloom') {
    drawBlossom(ctx, 0, -32, 9, '#b79eff', t * 0.4);
  }

  // Catchlight eyes + smile
  ctx.fillStyle = '#121d18';
  ctx.beginPath();
  ctx.ellipse(-9, -2, 3.8, 4.6, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -2, 3.8, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-7.6, -3.5, 1.5, 0, Math.PI * 2);
  ctx.arc(10.4, -3.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(217,137,130,0.5)';
  ctx.beginPath();
  ctx.ellipse(-15, 5, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(15, 5, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3c2f2f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 3, happy ? 6 : 4, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();
}

export function MagicStage({
  mediaStream,
  onToggleCamera,
}: {
  mediaStream: MediaStream | null;
  onToggleCamera: () => void;
}) {
  const magicEffect = useFloraStore((s) => s.magicEffect);
  const setMagicEffect = useFloraStore((s) => s.setMagicEffect);
  const showTrackingOverlay = useFloraStore((s) => s.showTrackingOverlay);
  const setShowTrackingOverlay = useFloraStore((s) => s.setShowTrackingOverlay);
  const selectedCompanion = useFloraStore((s) => s.selectedCompanion);
  const setSelectedCompanion = useFloraStore((s) => s.setSelectedCompanion);
  const cameraState = useFloraStore((s) => s.cameraState);
  const cameraDetail = useFloraStore((s) => s.cameraDetail);
  const latestHands = useFloraStore((s) => s.latestHands);
  const latestFaces = useFloraStore((s) => s.latestFaces);
  const motionPaused = useFloraStore((s) => s.motionPaused);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const displayVideoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointerNormRef = useRef({ x: 0.5, y: 0.55 });
  const particlesRef = useRef<OverlayParticle[]>([]);
  const companionPosRef = useRef({ x: 0.5, y: 0.52 });
  const handsRef = useRef<TrackedHand[]>(latestHands);
  const facesRef = useRef(latestFaces);
  handsRef.current = latestHands;
  facesRef.current = latestFaces;

  const [liveFingerTotal, setLiveFingerTotal] = useState(0);
  const [liveGestureLabel, setLiveGestureLabel] = useState<string>('Demo Pointer');

  const meta = getCameraUiMeta(cameraState, cameraDetail);
  const activeEffect = EFFECTS.find((e) => e.id === magicEffect) ?? EFFECTS[0];

  // Mirror authoritative live MediaStream onto display video cleanly across mode switches
  useEffect(() => {
    const el = displayVideoRef.current;
    if (!el) return;
    if (el.srcObject !== mediaStream) {
      el.srcObject = mediaStream;
    }
    if (mediaStream) {
      void el.play().catch(() => {});
    }
  }, [mediaStream]);

  useEffect(() => {
    const hands = latestHands;
    if (!hands.length) {
      setLiveFingerTotal(0);
      setLiveGestureLabel(meta.isLive ? 'Show a hand' : 'Demo Pointer');
      return;
    }
    let total = 0;
    let label = 'Unknown';
    hands.forEach((h) => {
      const fs = getFingerStates(h.landmarks, h.handedness);
      total += countRaisedFingers(fs);
      if (label === 'Unknown') label = classifyGestureFromStates(fs);
    });
    setLiveFingerTotal(total);
    setLiveGestureLabel(`${GESTURE_EMOJIS[label as keyof typeof GESTURE_EMOJIS] ?? '✨'} ${label}`);
  }, [latestHands, meta.isLive]);

  // Unified crisp canvas overlay render loop aligned cleanly on resize
  useEffect(() => {
    let raf = 0;
    let prevTs = performance.now();
    let lastSpawn = 0;

    const resize = () => {
      const canvas = canvasRef.current;
      const box = stageRef.current;
      if (!canvas || !box) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(box.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(box.clientHeight * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (stageRef.current) ro.observe(stageRef.current);

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dt = Math.min(0.06, (now - prevTs) / 1000);
        prevTs = now;
        const t = motionPaused ? 0 : now / 1000;
        const w = canvas.width;
        const h = canvas.height;
        const scale = Math.min(w, h) / 720;

        ctx.clearRect(0, 0, w, h);

        const hands = handsRef.current;
        const faces = facesRef.current;

        // Ambient demo hand guide if camera off
        const anchorPoints: Array<{ x: number; y: number; color: string }> = [];
        if (hands.length) {
          for (const hand of hands) {
            const fs = getFingerStates(hand.landmarks, hand.handedness);
            const names = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const;
            TIP_INDICES.forEach((tipIdx, fi) => {
              if (fs[names[fi]]) {
                anchorPoints.push({
                  x: hand.landmarks[tipIdx].x * w,
                  y: hand.landmarks[tipIdx].y * h,
                  color: FLOWER_COLORS[fi],
                });
              }
            });
          }
        } else {
          // Graceful interactive pointer-driven Demo bloom cluster
          const px = pointerNormRef.current.x * w;
          const py = pointerNormRef.current.y * h;
          anchorPoints.push(
            { x: px, y: py, color: FLOWER_COLORS[0] },
            { x: px - 68 * scale, y: py + 24 * scale, color: FLOWER_COLORS[1] },
            { x: px + 68 * scale, y: py + 20 * scale, color: FLOWER_COLORS[2] },
          );
        }

        // Hand skeleton (when skeleton mode OR Tracking toggle active)
        if ((magicEffect === 'skeleton' || showTrackingOverlay) && hands.length) {
          for (const hand of hands) {
            ctx.strokeStyle = 'rgba(183,158,255,0.92)';
            ctx.lineWidth = Math.max(2, 3 * scale);
            for (const [a, b] of HAND_CONNECTIONS) {
              const p1 = hand.landmarks[a];
              const p2 = hand.landmarks[b];
              ctx.beginPath();
              ctx.moveTo(p1.x * w, p1.y * h);
              ctx.lineTo(p2.x * w, p2.y * h);
              ctx.stroke();
            }
            hand.landmarks.forEach((p, idx) => {
              const isTip = TIP_INDICES.includes(idx);
              ctx.fillStyle = isTip ? '#e5b963' : '#faf6ed';
              ctx.beginPath();
              ctx.arc(p.x * w, p.y * h, (isTip ? 7 : 4) * scale, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }

        if (magicEffect === 'flowers') {
          anchorPoints.forEach((pt, idx) => {
            drawBlossom(ctx, pt.x, pt.y, 26 * scale, pt.color, t * 0.65 + idx);
          });
        }

        if (magicEffect === 'butterflies' || magicEffect === 'stars') {
          const kind = magicEffect === 'butterflies' ? 'butterfly' : 'star';
          if (!motionPaused && now - lastSpawn > (kind === 'star' ? 55 : 170) && particlesRef.current.length < 75) {
            lastSpawn = now;
            const origin = anchorPoints[0] ?? { x: w * 0.5, y: h * 0.5 };
            particlesRef.current.push({
              x: origin.x + (Math.random() - 0.5) * 40 * scale,
              y: origin.y + (Math.random() - 0.5) * 30 * scale,
              vx: (Math.random() - 0.5) * 90 * scale,
              vy: (-45 - Math.random() * 85) * scale,
              life: 0,
              maxLife: kind === 'star' ? 1.4 : 3.2,
              size: (kind === 'star' ? 12 + Math.random() * 10 : 18 + Math.random() * 10) * scale,
              hue: FLOWER_COLORS[Math.floor(Math.random() * FLOWER_COLORS.length)],
              phase: Math.random() * Math.PI * 2,
              kind,
            });
          }
        }

        // Advance & render particles
        particlesRef.current = particlesRef.current.filter((p) => {
          p.life += motionPaused ? 0 : dt;
          if (p.life >= p.maxLife) return false;
          p.x += (p.vx + Math.sin(t * 2.8 + p.phase) * 32 * scale) * dt;
          p.y += p.vy * dt;
          const alpha = 1 - p.life / p.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          if (p.kind === 'star') {
            ctx.rotate(t * 2 + p.phase);
            ctx.fillStyle = p.hue;
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
              const r = i % 2 === 0 ? p.size : p.size * 0.4;
              const a = (i * Math.PI) / 5;
              if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
              else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            const flap = 0.45 + Math.abs(Math.sin(t * 9 + p.phase)) * 0.6;
            ctx.fillStyle = p.hue;
            for (const side of [-1, 1]) {
              ctx.save();
              ctx.scale(side * flap, 1);
              ctx.beginPath();
              ctx.ellipse(p.size * 0.55, -p.size * 0.15, p.size * 0.58, p.size * 0.36, -0.35, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
          ctx.restore();
          return true;
        });

        if (magicEffect === 'companions') {
          const target = anchorPoints[0] ?? { x: w * 0.5, y: h * 0.55 };
          companionPosRef.current.x += (target.x / w - companionPosRef.current.x) * 0.08;
          companionPosRef.current.y += (Math.max(0.2, target.y / h - 0.1) - companionPosRef.current.y) * 0.08;
          drawCompanionSprite(
            ctx,
            companionPosRef.current.x * w,
            companionPosRef.current.y * h,
            selectedCompanion,
            t,
            liveGestureLabel.includes('Peace') || liveGestureLabel.includes('Thumbs'),
          );
        }

        if (magicEffect === 'crown') {
          if (faces.length) {
            for (const f of faces) {
              drawCrown(ctx, (f.xMin + f.width * 0.5) * w, (f.yMin - f.height * 0.08) * h, f.width * w * 1.15, f.tiltDegrees, t);
            }
          } else {
            // Friendly positioned Demo Crown preview so the feature reads immediately
            drawCrown(ctx, w * 0.5, h * 0.3, Math.min(w, h) * 0.32, Math.sin(t * 0.8) * 3, t);
          }
        }

        if (magicEffect === 'fingers') {
          const displayCount = hands.length ? liveFingerTotal : 3;
          ctx.save();
          ctx.fillStyle = 'rgba(14,36,29,0.78)';
          ctx.strokeStyle = '#e5b963';
          ctx.lineWidth = 2.5 * scale;
          const r = 68 * scale;
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.48, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#faf6ed';
          ctx.font = `700 ${Math.round(62 * scale)}px Fraunces, Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(displayCount), w * 0.5, h * 0.48);
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [magicEffect, showTrackingOverlay, selectedCompanion, motionPaused, liveFingerTotal, liveGestureLabel]);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--fv-midnight)', color: 'var(--fv-ivory)', minHeight: 'calc(100vh - 64px)' }}>
      {/* Central Full-Bleed Camera-First Stage */}
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerNormRef.current = {
            x: Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width)),
            y: Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height)),
          };
        }}
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 'clamp(420px, 64vh, 660px)',
          overflow: 'hidden',
          background:
            'radial-gradient(circle at 50% 35%, #1d4939 0%, #0d221b 52%, #071410 100%)',
        }}
      >
        {/* Mirrored Full-Stage Webcam Video */}
        <video
          ref={displayVideoRef}
          autoPlay
          playsInline
          muted
          aria-label="Live mirrored webcam feed"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)',
            opacity: meta.isLive ? 1 : 0,
            transition: 'opacity 300ms ease',
          }}
        />

        {/* Aligned Effects Canvas */}
        <canvas
          ref={canvasRef}
          aria-label={`${activeEffect.label} visual effects layer`}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        />

        {/* Unified responsive top bar (prevents mobile overlap at 390px) */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            right: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', pointerEvents: 'auto' }}>
            <span
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                background: 'rgba(7, 20, 16, 0.72)',
                border: '1px solid rgba(250, 246, 237, 0.2)',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {liveGestureLabel}
            </span>
            {!meta.isLive && (
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(229, 185, 99, 0.2)',
                  border: '1px solid rgba(229, 185, 99, 0.5)',
                  color: '#fef0c7',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                }}
              >
                Interactive Preview
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', pointerEvents: 'auto' }}>
            <button
              type="button"
              className="fv-btn fv-btn-outline-light"
              style={{ minBlockSize: 36, padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => setShowTrackingOverlay(!showTrackingOverlay)}
              aria-pressed={showTrackingOverlay}
            >
              {showTrackingOverlay ? <Eye size={14} /> : <EyeOff size={14} />}
              {showTrackingOverlay ? 'Tracking On' : 'Clean View'}
            </button>
            <button
              type="button"
              className={`fv-btn ${meta.isLive ? 'fv-btn-danger' : 'fv-btn-gold'}`}
              style={{ minBlockSize: 36, padding: '6px 14px', fontSize: '0.82rem' }}
              disabled={meta.buttonDisabled}
              onClick={onToggleCamera}
            >
              {meta.isLive ? <CameraOff size={14} /> : <Camera size={14} />}
              {meta.buttonLabel}
            </button>
          </div>
        </div>

        {/* Gentle Companion Sub-Picker when Companion effect active */}
        {magicEffect === 'companions' && (
          <div style={{ position: 'absolute', bottom: 88, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 8, padding: '6px 10px', borderRadius: 999, background: 'rgba(7,20,16,0.72)', border: '1px solid rgba(250,246,237,0.18)' }}>
            {(Object.keys(COMPANIONS) as CompanionId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedCompanion(id)}
                className={`fv-btn ${selectedCompanion === id ? 'fv-btn-violet' : 'fv-btn-ghost-light'}`}
                style={{ minBlockSize: 32, padding: '4px 12px', fontSize: '0.8rem' }}
              >
                {COMPANIONS[id].name}
              </button>
            ))}
          </div>
        )}

        {/* Contextual Hint Pill right above effect selector */}
        <div
          aria-live="polite"
          style={{
            position: 'absolute',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '7px 16px',
            borderRadius: 20,
            background: 'rgba(7, 20, 16, 0.78)',
            border: '1px solid rgba(250, 246, 237, 0.18)',
            fontSize: '0.84rem',
            color: '#faf6ed',
            textAlign: 'center',
            width: 'max-content',
            maxWidth: '92vw',
          }}
        >
          {activeEffect.hint}
        </div>
      </div>

      {/* Bottom Clean Effect Selector Dock */}
      <nav
        aria-label="Magic visual effects"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          padding: '14px clamp(12px, 3vw, 24px)',
          background: '#0a1b15',
          borderTop: '1px solid var(--fv-border-light)',
          flexWrap: 'wrap',
        }}
      >
        {EFFECTS.map(({ id, label, icon: Icon }) => {
          const active = magicEffect === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMagicEffect(id);
                particlesRef.current = [];
              }}
              aria-pressed={active}
              className={`fv-btn ${active ? 'fv-btn-gold' : 'fv-btn-outline-light'}`}
              style={{ minBlockSize: 38, padding: '7px 14px', fontSize: '0.84rem' }}
            >
              <Icon size={15} />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
