import { Suspense, lazy, useCallback, useEffect, useRef } from 'react';
import { Crown, Flower2, Smile, Sparkles, Star, Trees } from 'lucide-react';
import { useFloraStore, type ArSubMode } from '../app/store';
import { COMPANIONS, type CompanionId } from '../characters/stateMachine';
import { CameraAlignedStage } from '../components/CameraAlignedStage';
import { getFingerStates, type TrackedHand } from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';
import { mapNormToStage } from '../vision/coordinateMapping';
import { perceptionBus } from '../vision/perceptionBus';
import type { FaceDetectionBox } from '../vision/browserHandEngine';

const GestureGarden = lazy(() =>
  import('../scenes/GestureGarden').then((m) => ({ default: m.GestureGarden })),
);

const AR_TABS: Array<{ id: ArSubMode; label: string; icon: typeof Flower2 }> = [
  { id: 'flowers', label: 'Flower Fingers', icon: Flower2 },
  { id: 'crown', label: 'Floral Crown', icon: Crown },
  { id: 'butterflies', label: 'Butterflies', icon: Sparkles },
  { id: 'stars', label: 'Stars', icon: Star },
  { id: 'companions', label: 'Companions', icon: Smile },
  { id: 'garden', label: '3D Garden (Demo)', icon: Trees },
];

const TIPS = [4, 8, 12, 16, 20];
const NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const;
const PALETTE = ['#c4b5fd', '#22d3ee', '#f472b6', '#fbbf24', '#34d399'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: string;
  phase: number;
  kind: 'butterfly' | 'star';
}

function drawBlossom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, ang: number) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.85);
  g.addColorStop(0, `${color}88`);
  g.addColorStop(1, `${color}00`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(ang);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.52, -r * 0.28, -r * 0.52, -r * 1.12, 0, -r * 1.22);
    ctx.bezierCurveTo(r * 0.52, -r * 1.12, r * 0.52, -r * 0.28, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number, width: number, tiltDeg: number, t: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((tiltDeg * Math.PI) / 180);
  const half = width * 0.52;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(4, width * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, width * 0.09, half, width * 0.14, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  [-0.82, -0.42, 0, 0.42, 0.82].forEach((f, i) => {
    drawBlossom(ctx, f * half, -Math.cos(f * 1.25) * width * 0.08, (i === 2 ? 0.12 : 0.085) * width, PALETTE[i], t * 0.3 + i);
  });
  ctx.restore();
}

export function ArExperiences({ mediaStream }: { mediaStream: MediaStream | null }) {
  const arSubMode = useFloraStore((s) => s.arSubMode);
  const setArSubMode = useFloraStore((s) => s.setArSubMode);
  const selectedCompanion = useFloraStore((s) => s.selectedCompanion);
  const setSelectedCompanion = useFloraStore((s) => s.setSelectedCompanion);
  const cameraState = useFloraStore((s) => s.cameraState);
  const videoDims = useFloraStore((s) => s.videoDims);
  const latestHands = useFloraStore((s) => s.latestHands);
  const latestFaces = useFloraStore((s) => s.latestFaces);
  const motionPaused = useFloraStore((s) => s.motionPaused);

  const meta = getCameraUiMeta(cameraState);
  const handsRef = useRef<TrackedHand[]>(latestHands);
  handsRef.current = latestHands;
  const facesRef = useRef<FaceDetectionBox[]>(latestFaces);
  facesRef.current = latestFaces;
  const pointerNormRef = useRef({ x: 0.5, y: 0.55 });
  const particlesRef = useRef<Particle[]>([]);
  const smoothCrownRef = useRef<{ x: number; y: number; w: number; tilt: number } | null>(null);
  const compPosRef = useRef({ x: 0.5, y: 0.5 });
  const lastLiveRef = useRef<{
    anchors: Array<{ x: number; y: number; r: number; color: string }>;
    seenAtMs: number;
  }>({ anchors: [], seenAtMs: 0 });
  const lastFaceSeenMsRef = useRef(0);
  const compFadeRef = useRef(0);
  const prevTsRef = useRef(0);
  const lastSpawnRef = useRef(0);

  // Reset transient overlays cleanly when switching AR sub-modes or unmounting
  useEffect(() => {
    particlesRef.current = [];
    lastLiveRef.current = { anchors: [], seenAtMs: 0 };
    smoothCrownRef.current = null;
    lastFaceSeenMsRef.current = 0;
    compFadeRef.current = 0;
    return () => {
      particlesRef.current = [];
      lastLiveRef.current = { anchors: [], seenAtMs: 0 };
      smoothCrownRef.current = null;
    };
  }, [arSubMode, meta.isLive]);

  const onRender = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      rect: { x: number; y: number; width: number; height: number; scale: number },
      _w: number,
      _h: number,
      nowMs: number,
      dpr: number,
    ) => {
      const dt = Math.min(0.06, Math.max(0.001, (nowMs - (prevTsRef.current || nowMs)) / 1000));
      prevTsRef.current = nowMs;
      const t = motionPaused ? 0 : nowMs / 1000;
      const bus = perceptionBus.getFresh(nowMs);
      const isLiveMode = meta.isLive || bus.source === 'live';
      const hands = bus.source === 'live' ? bus.hands : (bus.source === 'synthetic' ? bus.hands : (isLiveMode ? [] : handsRef.current));
      const faces = bus.source === 'live' ? bus.faces : (bus.source === 'synthetic' ? bus.faces : (isLiveMode ? [] : facesRef.current));

      const FADE_OUT_MS = 220;
      let anchors: Array<{ x: number; y: number; r: number; color: string }> = [];
      let anchorAlpha = 1;

      if (hands.length) {
        for (const hand of hands) {
          if (hand.landmarks.length < 21) continue;
          const palmSizePx = Math.hypot(
            (hand.landmarks[9].x - hand.landmarks[0].x) * rect.width,
            (hand.landmarks[9].y - hand.landmarks[0].y) * rect.height,
          );
          const scaledR = Math.max(12 * dpr, Math.min(34 * dpr, palmSizePx * 0.165));
          const fs = getFingerStates(hand.landmarks, hand.handedness);
          TIPS.forEach((tipIdx, fi) => {
            if (fs[NAMES[fi]]) {
              const pt = mapNormToStage(hand.landmarks[tipIdx].x, hand.landmarks[tipIdx].y, rect);
              anchors.push({ x: pt.x, y: pt.y, r: scaledR, color: PALETTE[fi] });
            }
          });
        }
        lastLiveRef.current = { anchors, seenAtMs: nowMs };
      } else if (isLiveMode) {
        // NEVER draw phantom pointer-preview flowers over live webcam when hand is lost!
        const elapsed = nowMs - lastLiveRef.current.seenAtMs;
        if (lastLiveRef.current.anchors.length && elapsed >= 0 && elapsed < FADE_OUT_MS) {
          anchors = lastLiveRef.current.anchors;
          anchorAlpha = Math.max(0, 1 - elapsed / FADE_OUT_MS);
        } else {
          lastLiveRef.current.anchors = [];
          anchorAlpha = 0;
        }
      } else {
        // Explicit camera-free pointer preview only when webcam is inactive
        const pt = mapNormToStage(pointerNormRef.current.x, pointerNormRef.current.y, rect);
        anchors.push(
          { x: pt.x, y: pt.y, r: 22 * dpr, color: PALETTE[0] },
          { x: pt.x - 56 * dpr, y: pt.y + 18 * dpr, r: 19 * dpr, color: PALETTE[1] },
          { x: pt.x + 56 * dpr, y: pt.y + 16 * dpr, r: 19 * dpr, color: PALETTE[2] },
        );
      }

      if (arSubMode === 'flowers' && anchors.length && anchorAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = anchorAlpha;
        anchors.forEach((a, i) => drawBlossom(ctx, a.x, a.y, a.r, a.color, t * 0.6 + i));
        ctx.restore();
      }

      if (arSubMode === 'crown') {
        let target: { x: number; y: number; w: number; tilt: number } | null = null;
        let crownAlpha = 1;
        if (faces.length) {
          const f = faces[0];
          const center = mapNormToStage(f.xMin + f.width * 0.5, f.yMin - f.height * 0.08, rect);
          target = { x: center.x, y: center.y, w: f.width * rect.width * 1.15, tilt: f.tiltDegrees };
          lastFaceSeenMsRef.current = nowMs;
        } else if (isLiveMode) {
          const elapsed = nowMs - lastFaceSeenMsRef.current;
          if (smoothCrownRef.current && elapsed >= 0 && elapsed < FADE_OUT_MS) {
            crownAlpha = Math.max(0, 1 - elapsed / FADE_OUT_MS);
          } else {
            smoothCrownRef.current = null;
            crownAlpha = 0;
          }
        } else {
          const center = mapNormToStage(0.5, 0.34, rect);
          target = { x: center.x, y: center.y, w: Math.min(rect.width, rect.height) * 0.34, tilt: Math.sin(t * 0.8) * 3 };
        }
        if (target) {
          const cur = smoothCrownRef.current;
          smoothCrownRef.current = cur
            ? {
                x: cur.x + (target.x - cur.x) * 0.25,
                y: cur.y + (target.y - cur.y) * 0.25,
                w: cur.w + (target.w - cur.w) * 0.22,
                tilt: cur.tilt + (target.tilt - cur.tilt) * 0.2,
              }
            : target;
        }
        if (smoothCrownRef.current && crownAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = crownAlpha;
          drawCrown(ctx, smoothCrownRef.current.x, smoothCrownRef.current.y, smoothCrownRef.current.w, smoothCrownRef.current.tilt, t);
          ctx.restore();
        }
      }

      if (arSubMode === 'butterflies' || arSubMode === 'stars') {
        const kind = arSubMode === 'butterflies' ? 'butterfly' : 'star';
        const canSpawn = !motionPaused && (!isLiveMode || hands.length > 0);
        if (canSpawn && anchors.length && nowMs - lastSpawnRef.current > (kind === 'star' ? 60 : 180) && particlesRef.current.length < 64) {
          lastSpawnRef.current = nowMs;
          const o = anchors[0];
          particlesRef.current.push({
            x: o.x + (Math.random() - 0.5) * 36 * dpr,
            y: o.y + (Math.random() - 0.5) * 28 * dpr,
            vx: (Math.random() - 0.5) * 80 * dpr,
            vy: (-45 - Math.random() * 80) * dpr,
            life: 0,
            maxLife: kind === 'star' ? 1.3 : 3.0,
            size: (kind === 'star' ? 11 + Math.random() * 9 : 16 + Math.random() * 10) * dpr,
            hue: PALETTE[Math.floor(Math.random() * PALETTE.length)],
            phase: Math.random() * Math.PI * 2,
            kind,
          });
        }
      }

      particlesRef.current = particlesRef.current.filter((p) => {
        p.life += motionPaused ? 0 : dt;
        if (p.life >= p.maxLife) return false;
        p.x += (p.vx + Math.sin(t * 2.8 + p.phase) * 28 * dpr) * dt;
        p.y += p.vy * dt;
        ctx.save();
        ctx.globalAlpha = 1 - p.life / p.maxLife;
        ctx.translate(p.x, p.y);
        if (p.kind === 'star') {
          ctx.rotate(t * 2 + p.phase);
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rr = i % 2 === 0 ? p.size : p.size * 0.4;
            const aa = (i * Math.PI) / 5;
            if (i === 0) ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
            else ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          const flap = 0.4 + Math.abs(Math.sin(t * 9 + p.phase)) * 0.65;
          ctx.fillStyle = p.hue;
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.scale(side * flap, 1);
            ctx.beginPath();
            ctx.ellipse(p.size * 0.55, -p.size * 0.14, p.size * 0.58, p.size * 0.35, -0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
        return true;
      });

      if (arSubMode === 'companions') {
        const targetAlpha = !isLiveMode || hands.length > 0 ? 1 : 0;
        compFadeRef.current += (targetAlpha - compFadeRef.current) * (targetAlpha === 0 ? 0.2 : 0.28);
        if (compFadeRef.current > 0.02) {
          const o = anchors[0] ?? (isLiveMode ? null : mapNormToStage(0.5, 0.5, rect));
          if (o) {
            compPosRef.current.x += ((o.x - rect.x) / Math.max(1, rect.width) - compPosRef.current.x) * 0.14;
            compPosRef.current.y += ((o.y - rect.y) / Math.max(1, rect.height) - compPosRef.current.y) * 0.14;
          }
          const pos = mapNormToStage(compPosRef.current.x, compPosRef.current.y, rect);
          const c = COMPANIONS[selectedCompanion];
          ctx.save();
          ctx.globalAlpha = compFadeRef.current;
          ctx.translate(pos.x, pos.y + Math.sin(t * 2.5) * 8 * dpr);
          const g = ctx.createRadialGradient(0, 0, 8 * dpr, 0, 0, 52 * dpr);
          g.addColorStop(0, `${c.accentColor}66`);
          g.addColorStop(1, `${c.accentColor}00`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 52 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = c.primaryColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, 24 * dpr, 26 * dpr, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-8 * dpr, -2 * dpr, 3.2 * dpr, 0, Math.PI * 2);
          ctx.arc(8 * dpr, -2 * dpr, 3.2 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(-7 * dpr, -3 * dpr, 1.2 * dpr, 0, Math.PI * 2);
          ctx.arc(9 * dpr, -3 * dpr, 1.2 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    },
    [arSubMode, meta.isLive, motionPaused, selectedCompanion],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
      {/* Sub-mode switcher (Gesture Garden is clearly labeled optional demo!) */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {AR_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`fv-btn ${arSubMode === id ? 'fv-btn-primary' : 'fv-btn-outline'}`}
            style={{ minBlockSize: 32, padding: '4px 12px', fontSize: '0.8rem' }}
            onClick={() => {
              setArSubMode(id);
              particlesRef.current = [];
            }}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {arSubMode === 'garden' ? (
        <Suspense fallback={<div className="fv-panel" style={{ padding: 36, textAlign: 'center' }}>Loading optional 3D Gesture Garden…</div>}>
          <GestureGarden />
        </Suspense>
      ) : (
        <div className="fv-module-grid">
          <CameraAlignedStage
            mediaStream={mediaStream}
            videoWidth={videoDims.w}
            videoHeight={videoDims.h}
            isLive={meta.isLive}
            fit="contain"
            ariaLabel={`AR overlay: ${arSubMode}`}
            onRender={onRender}
            onPointerMoveNorm={(nx, ny) => {
              pointerNormRef.current = { x: nx, y: ny };
            }}
          >
            <div style={{ position: 'absolute', top: 10, left: 10, right: 10, display: 'flex', gap: 6, flexWrap: 'wrap', pointerEvents: 'none' }}>
              <span className={`fv-badge ${meta.isLive ? 'fv-badge-live' : 'fv-badge-busy'}`}>
                {meta.isLive ? 'AR Live Aligned' : 'Pointer Preview (No Camera)'}
              </span>
              {meta.isLive && arSubMode === 'crown' && latestFaces.length === 0 && (
                <span className="fv-badge fv-badge-busy">Look toward camera for Floral Crown</span>
              )}
              {meta.isLive && arSubMode !== 'crown' && latestHands.length === 0 && (
                <span className="fv-badge fv-badge-busy">Tracking lost — raise a hand</span>
              )}
            </div>
          </CameraAlignedStage>

          <aside className="fv-right-rail">
            <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
              <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
                Creative Overlay
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-secondary)' }}>
                Effects are applications of the gesture engine. Sizes scale dynamically from palm length and face width using exact <code>contain</code> alignment.
              </p>
              <p style={{ fontSize: '0.75rem', color: 'var(--fv-cyan)' }}>
                Raise fingers to bloom • Tilt head for Floral Crown • Move hand or cursor to guide effects
              </p>
              {arSubMode === 'companions' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                  {(Object.keys(COMPANIONS) as CompanionId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`fv-btn ${selectedCompanion === id ? 'fv-btn-cyan' : 'fv-btn-outline'}`}
                      style={{ minBlockSize: 30, fontSize: '0.78rem' }}
                      onClick={() => setSelectedCompanion(id)}
                    >
                      {COMPANIONS[id].name}
                    </button>
                  ))}
                </div>
              )}
              {arSubMode === 'crown' && (
                <p style={{ fontSize: '0.76rem', color: 'var(--fv-text-muted)' }}>
                  BlazeFace loads lazily on-device only when Floral Crown or Face Detection is active.
                </p>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
