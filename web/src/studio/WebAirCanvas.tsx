import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Eraser, Hand, MousePointer2, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useFloraStore } from '../app/store';
import { getFingerStates } from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';

type BrushMode = 'floral' | 'classic' | 'neon' | 'particle' | 'rainbow';

const COLORS = ['#b79eff', '#d98982', '#1c543f', '#e5b963', '#5ca6b8', '#f2b5d4'];
const MAX_HISTORY = 30;

export function WebAirCanvas({ mediaStream }: { mediaStream?: MediaStream | null }) {
  const latestHands = useFloraStore((s) => s.latestHands);
  const cameraState = useFloraStore((s) => s.cameraState);
  const cameraDetail = useFloraStore((s) => s.cameraDetail);
  const camMeta = getCameraUiMeta(cameraState, cameraDetail);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgVideoRef = useRef<HTMLVideoElement>(null);
  const drawingRef = useRef(false);
  const prevPtRef = useRef<{ x: number; y: number } | null>(null);
  const floralAccDistRef = useRef(0);
  const hueRef = useRef(0);
  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);

  const [color, setColor] = useState(COLORS[0]);
  const [brush, setBrush] = useState<BrushMode>('floral');
  const [size, setSize] = useState(10);
  const [isEraser, setIsEraser] = useState(false);
  const [inputMode, setInputMode] = useState<'mouse' | 'gesture'>('mouse');
  const [showCamBg, setShowCamBg] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const [cursorInfo, setCursorInfo] = useState<{ x: number; y: number; drawing: boolean } | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  useEffect(() => {
    const el = bgVideoRef.current;
    if (!el) return;
    if (el.srcObject !== (mediaStream ?? null)) {
      el.srcObject = mediaStream ?? null;
    }
    if (mediaStream) {
      void el.play().catch(() => {});
    }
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

    ctx.save();
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = size * 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (brush === 'floral') {
      // Consistent arc-length spacing along path — zero clustering or gaps
      const spacing = Math.max(18, size * 2.1);
      floralAccDistRef.current += dist;
      if (floralAccDistRef.current >= spacing || prevPtRef.current === null) {
        const steps = prevPtRef.current === null ? 1 : Math.floor(floralAccDistRef.current / spacing);
        for (let i = 1; i <= steps; i++) {
          const frac = prevPtRef.current === null ? 1 : i / steps;
          stampFlower(ctx, prev.x + (x - prev.x) * frac, prev.y + (y - prev.y) * frac, size * 0.95, color);
        }
        floralAccDistRef.current = 0;
      }
    } else if (brush === 'particle') {
      const count = Math.max(3, Math.min(12, Math.round(dist / 4) + 2));
      for (let i = 0; i < count; i++) {
        const f = i / count;
        const bx = prev.x + (x - prev.x) * f + (Math.random() - 0.5) * size * 2.2;
        const by = prev.y + (y - prev.y) * f + (Math.random() - 0.5) * size * 2.2;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.4 + Math.random() * 0.5;
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(1.5, Math.random() * size * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size;
      if (brush === 'neon') {
        ctx.shadowColor = color;
        ctx.shadowBlur = size * 2.1;
      }
      if (brush === 'rainbow') {
        hueRef.current = (hueRef.current + Math.max(2, dist * 0.3)) % 360;
        ctx.strokeStyle = `hsl(${hueRef.current}, 76%, 56%)`;
      } else {
        ctx.strokeStyle = color;
      }
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
    prevPtRef.current = { x, y };
  };

  // Optional gesture drawing loop (Index ONLY raised; prevents stray jumps on tracking loss)
  useEffect(() => {
    if (inputMode !== 'gesture' || !camMeta.isLive || !latestHands.length) {
      prevPtRef.current = null;
      floralAccDistRef.current = 0;
      setCursorInfo(null);
      return;
    }
    const hand = latestHands[0];
    const fs = getFingerStates(hand.landmarks, hand.handedness);
    const active = fs.Index && !fs.Middle && !fs.Ring && !fs.Pinky;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const tip = hand.landmarks[8];
    const cx = tip.x * canvas.width;
    const cy = tip.y * canvas.height;
    setCursorInfo({ x: tip.x * 100, y: tip.y * 100, drawing: active });

    if (!active) {
      prevPtRef.current = null;
      floralAccDistRef.current = 0;
      return;
    }
    if (!prevPtRef.current) pushHistory();
    paintSegment(cx, cy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestHands, inputMode, camMeta.isLive]);

  const toCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      nx: ((e.clientX - rect.left) / rect.width) * 100,
      ny: ((e.clientY - rect.top) / rect.height) * 100,
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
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
    a.download = `floravision-creation-${Date.now()}.png`;
    a.click();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '14px clamp(14px, 3vw, 28px)', flex: 1, background: 'var(--fv-ivory)' }}>
      {/* Slim Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: '1.45rem' }}>Air Canvas</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--fv-ink-soft)' }}>
            {inputMode === 'gesture'
              ? 'Point ONLY your index finger to draw — fold it or raise another finger to lift.'
              : 'Draw smoothly with your mouse or touch. Switch to Gesture mode when your camera is live.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className={`fv-btn ${inputMode === 'mouse' ? 'fv-btn-primary' : 'fv-btn-outline'}`} style={{ minBlockSize: 36, padding: '5px 12px' }} onClick={() => setInputMode('mouse')}>
            <MousePointer2 size={14} /> Mouse
          </button>
          <button type="button" className={`fv-btn ${inputMode === 'gesture' ? 'fv-btn-violet' : 'fv-btn-outline'}`} style={{ minBlockSize: 36, padding: '5px 12px' }} onClick={() => setInputMode('gesture')}>
            <Hand size={14} /> Gesture
          </button>
          {camMeta.isLive && (
            <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 36, padding: '5px 12px' }} onClick={() => setShowCamBg(!showCamBg)} aria-pressed={showCamBg}>
              <Camera size={14} /> {showCamBg ? 'Hide Cam' : 'Show Cam'}
            </button>
          )}
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 36, padding: '5px 10px' }} onClick={handleUndo} disabled={undoCount === 0} aria-label="Undo">
            <Undo2 size={14} />
          </button>
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 36, padding: '5px 10px' }} onClick={handleRedo} disabled={redoCount === 0} aria-label="Redo">
            <Redo2 size={14} />
          </button>
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 36, padding: '5px 12px' }} onClick={handleExport}>
            <Download size={14} /> Export PNG
          </button>
          {!confirmClear ? (
            <button type="button" className="fv-btn fv-btn-danger" style={{ minBlockSize: 36, padding: '5px 12px' }} onClick={() => setConfirmClear(true)}>
              <Trash2 size={14} /> Clear
            </button>
          ) : (
            <span style={{ display: 'inline-flex', gap: 4 }}>
              <button type="button" className="fv-btn fv-btn-danger" style={{ minBlockSize: 36, padding: '5px 10px' }} onClick={executeClear}>Confirm Clear</button>
              <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 36, padding: '5px 10px' }} onClick={() => setConfirmClear(false)}>Cancel</button>
            </span>
          )}
        </div>
      </div>

      {/* Full-Size Canvas Stage + Floating Toolbar */}
      <div
        className="fv-surface"
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 'clamp(420px, 66vh, 640px)',
          overflow: 'hidden',
          borderRadius: 20,
          background:
            brush === 'neon'
              ? '#0b1914'
              : 'repeating-conic-gradient(#f1eadb 0% 25%, #faf6ed 0% 50%) 50% / 22px 22px',
        }}
      >
        {/* Optional live webcam backdrop synced with studio media stream */}
        {mediaStream && camMeta.isLive && showCamBg && (
          <video
            ref={bgVideoRef}
            autoPlay
            playsInline
            muted
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', opacity: 0.45 }}
          />
        )}

        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="fv-canvas-draw-surface"
          aria-label="Full-size Air Canvas drawing surface"
          style={{ position: 'relative', width: '100%', height: '100%', display: 'block', cursor: 'crosshair' }}
          onPointerDown={(e) => {
            if (inputMode !== 'mouse') return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pushHistory();
            drawingRef.current = true;
            prevPtRef.current = null;
            floralAccDistRef.current = 0;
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
          onPointerUp={() => {
            drawingRef.current = false;
            prevPtRef.current = null;
          }}
          onPointerLeave={() => {
            drawingRef.current = false;
            prevPtRef.current = null;
            setCursorInfo(null);
          }}
        />

        {/* Visible hover/drawing cursor ring */}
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
              border: `2px solid ${cursorInfo.drawing ? color : '#16231d'}`,
              background: cursorInfo.drawing && !isEraser ? `${color}44` : 'transparent',
            }}
          />
        )}

        {/* Floating Minimal Brush Dock */}
        <div
          style={{
            position: 'absolute',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 14px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.95)',
            boxShadow: '0 10px 30px rgba(7,20,16,0.18)',
            border: '1px solid var(--fv-border)',
            flexWrap: 'wrap',
            width: 'max-content',
            maxWidth: '94vw',
            justifyContent: 'center',
          }}
        >
          <div style={{ display: 'flex', gap: 5 }} role="group" aria-label="Colors">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={!isEraser && color === c}
                onClick={() => { setColor(c); setIsEraser(false); }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: c,
                  border: !isEraser && color === c ? '3px solid #16231d' : '2px solid #fff',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>

          <button type="button" className={`fv-btn ${isEraser ? 'fv-btn-violet' : 'fv-btn-outline'}`} style={{ minBlockSize: 30, padding: '3px 9px', fontSize: '0.78rem' }} onClick={() => setIsEraser(!isEraser)} aria-pressed={isEraser}>
            <Eraser size={13} /> Eraser
          </button>

          <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Brush style">
            {(['floral', 'classic', 'neon', 'particle', 'rainbow'] as BrushMode[]).map((b) => (
              <button
                key={b}
                type="button"
                className={`fv-btn ${brush === b && !isEraser ? 'fv-btn-primary' : 'fv-btn-ghost'}`}
                style={{ minBlockSize: 30, padding: '3px 9px', fontSize: '0.78rem' }}
                onClick={() => { setBrush(b); setIsEraser(false); }}
              >
                {b.charAt(0).toUpperCase() + b.slice(1)}
              </button>
            ))}
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', fontWeight: 600 }}>
            <input type="range" min={3} max={28} value={size} onChange={(e) => setSize(Number(e.target.value))} style={{ width: 68 }} />
            <span className="fv-mono">{size}px</span>
          </label>
        </div>
      </div>
    </div>
  );
}
