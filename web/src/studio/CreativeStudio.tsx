import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Eraser, Hand, MousePointer2, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useFloraStore } from '../app/store';
import { isDrawingPose } from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';
import { computeContentRect, mapNormToStage } from '../vision/coordinateMapping';
import { LIVE_LANDMARK_TTL_MS, perceptionBus } from '../vision/perceptionBus';

type BrushMode = 'classic' | 'neon' | 'floral' | 'particle' | 'rainbow';
const COLORS = ['#8b5cf6', '#22d3ee', '#10b981', '#f472b6', '#f59e0b', '#f1f5f9'];
const MAX_HISTORY = 30;

export function CreativeStudio({ mediaStream }: { mediaStream: MediaStream | null }) {
  const cameraState = useFloraStore((s) => s.cameraState);
  const videoDims = useFloraStore((s) => s.videoDims);
  const camMeta = getCameraUiMeta(cameraState);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgVideoRef = useRef<HTMLVideoElement>(null);
  const drawingRef = useRef(false);
  const prevPtRef = useRef<{ x: number; y: number } | null>(null);
  const prevMidRef = useRef<{ x: number; y: number } | null>(null);
  const floralAccRef = useRef(0);
  const drawConfirmRef = useRef(0);
  const hueRef = useRef(190);
  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);

  const [color, setColor] = useState(COLORS[1]);
  const [brush, setBrush] = useState<BrushMode>('neon');
  const [size, setSize] = useState(8);
  const [isEraser, setIsEraser] = useState(false);
  const [inputMode, setInputMode] = useState<'mouse' | 'gesture'>('mouse');
  const [showCamBg, setShowCamBg] = useState(true);
  const [camOpacity, setCamOpacity] = useState(0.45);
  const [drawState, setDrawState] = useState<'idle' | 'hover' | 'drawing' | 'lost'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);
  const [cursorInfo, setCursorInfo] = useState<{ x: number; y: number; drawing: boolean } | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  useEffect(() => {
    const el = bgVideoRef.current;
    if (!el) return;
    if (el.srcObject !== mediaStream) el.srcObject = mediaStream;
    if (mediaStream) void el.play().catch(() => {});
  }, [mediaStream, showCamBg, camMeta.isLive]);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    undoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (undoStackRef.current.length > MAX_HISTORY) undoStackRef.current.shift();
    redoStackRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(0);
  };

  const stampFlower = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((x + y) * 0.03);
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.55, -r * 0.25, -r * 0.5, -r * 1.1, 0, -r * 1.15);
      ctx.bezierCurveTo(r * 0.5, -r * 1.1, r * 0.55, -r * 0.25, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fef0c7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const paintSegment = (x: number, y: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const prev = prevPtRef.current ?? { x, y };
    const dist = Math.hypot(x - prev.x, y - prev.y);

    const { color: curColor, brush: curBrush, size: curSize, isEraser: curEraser } = brushStateRef.current;
    ctx.save();
    if (curEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = curSize * 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (curBrush === 'floral') {
      const spacing = Math.max(18, curSize * 2.2);
      floralAccRef.current += dist;
      if (floralAccRef.current >= spacing || prevPtRef.current === null) {
        const steps = prevPtRef.current === null ? 1 : Math.floor(floralAccRef.current / spacing);
        for (let i = 1; i <= steps; i++) {
          const f = prevPtRef.current === null ? 1 : i / steps;
          stampFlower(ctx, prev.x + (x - prev.x) * f, prev.y + (y - prev.y) * f, curSize * 0.95, curColor);
        }
        floralAccRef.current = 0;
      }
    } else if (curBrush === 'particle') {
      const count = Math.max(3, Math.min(12, Math.round(dist / 4) + 2));
      for (let i = 0; i < count; i++) {
        const f = i / count;
        ctx.fillStyle = curColor;
        ctx.globalAlpha = 0.4 + Math.random() * 0.5;
        ctx.beginPath();
        ctx.arc(
          prev.x + (x - prev.x) * f + (Math.random() - 0.5) * curSize * 2,
          prev.y + (y - prev.y) * f + (Math.random() - 0.5) * curSize * 2,
          Math.max(1.5, Math.random() * curSize * 0.5),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    } else {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = curSize;
      if (curBrush === 'neon') {
        ctx.shadowColor = curColor;
        ctx.shadowBlur = curSize * 2.0;
      }
      if (curBrush === 'rainbow') {
        hueRef.current = (hueRef.current + Math.max(2, dist * 0.35)) % 360;
        ctx.strokeStyle = `hsl(${hueRef.current}, 82%, 60%)`;
      } else {
        ctx.strokeStyle = curColor;
      }
      ctx.beginPath();
      const midX = (prev.x + x) * 0.5;
      const midY = (prev.y + y) * 0.5;
      const lastMid = prevMidRef.current;
      if (lastMid) {
        ctx.moveTo(lastMid.x, lastMid.y);
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      } else {
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(midX, midY);
      }
      ctx.stroke();
      prevMidRef.current = { x: midX, y: midY };
    }
    ctx.restore();
    prevPtRef.current = { x, y };
  };

  const videoDimsRef = useRef(videoDims);
  videoDimsRef.current = videoDims;
  const brushStateRef = useRef({ color, brush, size, isEraser });
  brushStateRef.current = { color, brush, size, isEraser };
  const drawStateRef = useRef<'idle' | 'hover' | 'drawing' | 'lost'>('idle');

  const liftGestureStroke = (nextState: 'idle' | 'hover' | 'lost') => {
    drawConfirmRef.current = 0;
    prevPtRef.current = null;
    prevMidRef.current = null;
    floralAccRef.current = 0;
    if (nextState !== 'hover') setCursorInfo(null);
    if (drawStateRef.current !== nextState) {
      drawStateRef.current = nextState;
      setDrawState(nextState);
    }
  };

  // High-frequency perceptionBus subscription (full 15-30Hz drawing smoothness, zero 5Hz stepping!)
  useEffect(() => {
    if (inputMode !== 'gesture') {
      drawConfirmRef.current = 0;
      prevPtRef.current = null;
      prevMidRef.current = null;
      floralAccRef.current = 0;
      const st = drawingRef.current ? 'drawing' : 'idle';
      drawStateRef.current = st;
      setDrawState(st);
      return;
    }
    if (!camMeta.isLive) {
      liftGestureStroke('idle');
      return;
    }

    const unsubscribe = perceptionBus.subscribe((frame) => {
      if (frame.source !== 'live' || frame.isTrackingLost || !frame.hands.length) {
        liftGestureStroke('lost');
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas) return;
      const hand = frame.hands[0];
      if (hand.landmarks.length < 21) {
        liftGestureStroke('lost');
        return;
      }
      const vw = frame.videoWidth > 0 ? frame.videoWidth : videoDimsRef.current.w;
      const vh = frame.videoHeight > 0 ? frame.videoHeight : videoDimsRef.current.h;
      const rect = computeContentRect(vw, vh, canvas.width, canvas.height, 'contain');
      const mapped = mapNormToStage(hand.landmarks[8].x, hand.landmarks[8].y, rect);
      const poseActive = isDrawingPose(hand.landmarks, hand.handedness);

      if (poseActive) {
        drawConfirmRef.current += 1;
      } else {
        liftGestureStroke('hover');
      }

      const active = drawConfirmRef.current >= 2;
      const nextSt = active ? 'drawing' : 'hover';
      if (drawStateRef.current !== nextSt) {
        drawStateRef.current = nextSt;
        setDrawState(nextSt);
      }
      setCursorInfo({
        x: (mapped.x / canvas.width) * 100,
        y: (mapped.y / canvas.height) * 100,
        drawing: active,
      });
      if (!active) return;
      if (!prevPtRef.current) pushHistory();
      paintSegment(mapped.x, mapped.y);
    });

    // TTL watchdog: lifts stroke promptly if camera stream stalls without emitting frames
    const watchdog = window.setInterval(() => {
      const fresh = perceptionBus.getFresh(performance.now(), LIVE_LANDMARK_TTL_MS);
      if (fresh.isTrackingLost || !fresh.hands.length) {
        liftGestureStroke('lost');
      }
    }, 180);

    return () => {
      unsubscribe();
      window.clearInterval(watchdog);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputMode, camMeta.isLive]);

  const toCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      nx: ((e.clientX - r.left) / r.width) * 100,
      ny: ((e.clientY - r.top) / r.height) * 100,
      x: ((e.clientX - r.left) / r.width) * e.currentTarget.width,
      y: ((e.clientY - r.top) / r.height) * e.currentTarget.height,
    };
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !undoStackRef.current.length) return;
    redoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    ctx.putImageData(undoStackRef.current.pop()!, 0, 0);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !redoStackRef.current.length) return;
    undoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    ctx.putImageData(redoStackRef.current.pop()!, 0, 0);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
  };

  const executeClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    pushHistory();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setConfirmClear(false);
  };

  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `floravision-aircanvas-${Date.now()}.png`;
    a.click();
  };

  const stateBanner =
    inputMode === 'mouse'
      ? { label: drawingRef.current ? 'DRAWING ACTIVE (Mouse)' : 'MOUSE MODE — Click & drag to draw', cls: drawingRef.current ? 'fv-badge-live' : 'fv-badge-violet' }
      : drawState === 'drawing'
        ? { label: 'DRAWING ACTIVE — Index finger locked', cls: 'fv-badge-live' }
        : drawState === 'lost'
          ? { label: 'TRACKING LOST — Stroke lifted safely', cls: 'fv-badge-busy' }
          : drawState === 'hover'
            ? { label: 'HOVERING — Raise ONLY index finger to draw', cls: 'fv-badge-cyan' }
            : { label: 'GESTURE MODE — Enable camera to air-draw', cls: 'fv-badge-busy' };

  return (
    <div className="fv-module-grid">
      <div ref={stageRef} className="fv-stage-box" style={{ background: '#070b15' }}>
        <div style={{ position: 'absolute', top: 10, left: 10, right: 10, zIndex: 5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, pointerEvents: 'none' }}>
          <span role="status" className={`fv-badge ${stateBanner.cls}`}>{stateBanner.label}</span>
          <span className="fv-badge fv-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: Math.max(8, Math.min(18, size)), height: Math.max(8, Math.min(18, size)), borderRadius: '50%', background: isEraser ? '#64748b' : color, display: 'inline-block' }} />
            {isEraser ? 'Eraser' : brush} • {size}px
          </span>
        </div>
        {mediaStream && camMeta.isLive && showCamBg && (
          <video
            ref={bgVideoRef}
            autoPlay
            playsInline
            muted
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', transform: 'scaleX(-1)', opacity: camOpacity }}
          />
        )}
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="fv-canvas-draw-surface"
          aria-label="Creative Studio Air Canvas drawing surface"
          style={{ position: 'relative', width: '100%', height: '100%', display: 'block', cursor: 'crosshair' }}
          onPointerDown={(e) => {
            if (inputMode !== 'mouse') return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pushHistory();
            drawingRef.current = true;
            prevPtRef.current = null;
            prevMidRef.current = null;
            floralAccRef.current = 0;
            const p = toCoords(e);
            paintSegment(p.x, p.y);
            setCursorInfo({ x: p.nx, y: p.ny, drawing: true });
          }}
          onPointerMove={(e) => {
            const p = toCoords(e);
            setCursorInfo({ x: p.nx, y: p.ny, drawing: drawingRef.current });
            if (!drawingRef.current || inputMode !== 'mouse') return;
            paintSegment(p.x, p.y);
          }}
          onPointerUp={() => { drawingRef.current = false; prevPtRef.current = null; prevMidRef.current = null; }}
          onPointerLeave={() => { drawingRef.current = false; prevPtRef.current = null; prevMidRef.current = null; setCursorInfo(null); }}
        />
        {cursorInfo && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${cursorInfo.x}%`,
              top: `${cursorInfo.y}%`,
              width: isEraser ? size * 3 : Math.max(14, size * 1.4),
              height: isEraser ? size * 3 : Math.max(14, size * 1.4),
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              pointerEvents: 'none',
              border: `2px solid ${cursorInfo.drawing ? color : '#94a3b8'}`,
              background: cursorInfo.drawing && !isEraser ? `${color}33` : 'transparent',
            }}
          />
        )}
      </div>

      {/* Contextual Right Controls */}
      <aside className="fv-right-rail">
        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 10 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>Input Mode</h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className={`fv-btn ${inputMode === 'mouse' ? 'fv-btn-primary' : 'fv-btn-outline'}`} style={{ flex: 1 }} onClick={() => setInputMode('mouse')}>
              <MousePointer2 size={13} /> Mouse
            </button>
            <button type="button" className={`fv-btn ${inputMode === 'gesture' ? 'fv-btn-cyan' : 'fv-btn-outline'}`} style={{ flex: 1 }} onClick={() => setInputMode('gesture')}>
              <Hand size={13} /> Gesture
            </button>
          </div>
          {camMeta.isLive && (
            <>
              <button type="button" className="fv-btn fv-btn-outline" onClick={() => setShowCamBg(!showCamBg)}>
                <Camera size={13} /> {showCamBg ? 'Hide Camera Backdrop' : 'Show Camera Backdrop'}
              </button>
              {showCamBg && (
                <label style={{ display: 'grid', gap: 3, fontSize: '0.74rem' }}>
                  <span>Backdrop opacity: <span className="fv-mono">{Math.round(camOpacity * 100)}%</span></span>
                  <input type="range" min={10} max={90} value={Math.round(camOpacity * 100)} onChange={(e) => setCamOpacity(Number(e.target.value) / 100)} />
                </label>
              )}
            </>
          )}
          <p style={{ fontSize: '0.74rem', color: 'var(--fv-text-muted)' }}>
            Gesture draw requires Index finger raised alone (2-frame debounce, un-pinched) — strokes break cleanly on tracking loss.
          </p>
        </section>

        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 10 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>Brush &amp; Color</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
            {(['classic', 'neon', 'floral', 'particle', 'rainbow'] as BrushMode[]).map((b) => (
              <button
                key={b}
                type="button"
                className={`fv-btn ${brush === b && !isEraser ? 'fv-btn-primary' : 'fv-btn-outline'}`}
                style={{ minBlockSize: 30, padding: '3px 6px', fontSize: '0.75rem' }}
                onClick={() => { setBrush(b); setIsEraser(false); }}
              >
                {b.charAt(0).toUpperCase() + b.slice(1)}
              </button>
            ))}
            <button type="button" className={`fv-btn ${isEraser ? 'fv-btn-cyan' : 'fv-btn-outline'}`} style={{ minBlockSize: 30, padding: '3px 6px', fontSize: '0.75rem' }} onClick={() => setIsEraser(!isEraser)} aria-pressed={isEraser}>
              <Eraser size={12} /> Erase
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Brush color">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={!isEraser && color === c}
                onClick={() => { setColor(c); setIsEraser(false); }}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  background: c,
                  border: !isEraser && color === c ? '3px solid #fff' : '1px solid rgba(255,255,255,0.28)',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
          <label style={{ display: 'grid', gap: 4, fontSize: '0.78rem' }}>
            <span>Thickness: <span className="fv-mono">{size}px</span></span>
            <input type="range" min={3} max={28} value={size} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
        </section>

        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>Actions</h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="fv-btn fv-btn-outline" style={{ flex: 1 }} onClick={handleUndo} disabled={undoCount === 0} aria-label="Undo">
              <Undo2 size={13} /> Undo
            </button>
            <button type="button" className="fv-btn fv-btn-outline" style={{ flex: 1 }} onClick={handleRedo} disabled={redoCount === 0} aria-label="Redo">
              <Redo2 size={13} /> Redo
            </button>
          </div>
          <button type="button" className="fv-btn fv-btn-emerald" onClick={handleExport}>
            <Download size={13} /> Export Transparent PNG
          </button>
          {!confirmClear ? (
            <button type="button" className="fv-btn fv-btn-danger" onClick={() => setConfirmClear(true)}>
              <Trash2 size={13} /> Clear Canvas
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="fv-btn fv-btn-danger" style={{ flex: 1 }} onClick={executeClear}>Confirm Clear</button>
              <button type="button" className="fv-btn fv-btn-outline" onClick={() => setConfirmClear(false)}>Cancel</button>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
