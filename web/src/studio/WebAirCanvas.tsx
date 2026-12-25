import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useFloraStore } from '../app/store';
import { getFingerStates } from '../gestures/types';

type BrushMode = 'classic' | 'neon' | 'floral' | 'particle' | 'rainbow';

const COLORS = ['#e06d5b', '#5b21b6', '#1e5d46', '#c9922c', '#4f86c6', '#ec4899'];
const MAX_HISTORY = 30;

export function WebAirCanvas() {
  const latestHands = useFloraStore((s) => s.latestHands);
  const isLiveCamera = useFloraStore((s) => s.isLiveCamera);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const prevPtRef = useRef<{ x: number; y: number } | null>(null);
  const hueRef = useRef(0);
  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);

  const [color, setColor] = useState(COLORS[1]);
  const [brush, setBrush] = useState<BrushMode>('floral');
  const [size, setSize] = useState(8);
  const [isEraser, setIsEraser] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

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

  const paintSegment = (x: number, y: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const prev = prevPtRef.current ?? { x, y };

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
      const dist = Math.hypot(x - prev.x, y - prev.y);
      if (dist >= size * 1.1 || prev === null) {
        const petalCount = 5;
        ctx.translate(x, y);
        ctx.rotate((x + y) * 0.04);
        ctx.fillStyle = color;
        for (let i = 0; i < petalCount; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / petalCount);
          ctx.beginPath();
          ctx.ellipse(0, -size * 0.85, size * 0.45, size * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#e6b85c';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (brush === 'particle') {
      for (let i = 0; i < 6; i++) {
        const ox = (Math.random() - 0.5) * size * 2.8;
        const oy = (Math.random() - 0.5) * size * 2.8;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.35 + Math.random() * 0.55;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, Math.max(1.5, Math.random() * size * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size;
      if (brush === 'neon') {
        ctx.shadowColor = color;
        ctx.shadowBlur = size * 2.2;
        ctx.strokeStyle = color;
      } else if (brush === 'rainbow') {
        hueRef.current = (hueRef.current + 5) % 360;
        ctx.strokeStyle = `hsl(${hueRef.current}, 78%, 55%)`;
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

  // Optional live gesture drawing (Index ONLY raised; blocks Rock Sign & Peace Sign)
  useEffect(() => {
    if (!isLiveCamera || !latestHands.length) {
      prevPtRef.current = null;
      return;
    }
    const hand = latestHands[0];
    const fs = getFingerStates(hand.landmarks, hand.handedness);
    const active = fs.Index && !fs.Middle && !fs.Ring && !fs.Pinky;
    const canvas = canvasRef.current;
    if (!active || !canvas) {
      prevPtRef.current = null;
      return;
    }
    const tip = hand.landmarks[8];
    if (!prevPtRef.current) pushHistory();
    paintSegment(tip.x * canvas.width, tip.y * canvas.height);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestHands, isLiveCamera]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !undoStackRef.current.length) return;
    redoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    const prev = undoStackRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !redoStackRef.current.length) return;
    undoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    const next = redoStackRef.current.pop()!;
    ctx.putImageData(next, 0, 0);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    pushHistory();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `floravision-air-canvas-${Date.now()}.png`;
    a.click();
  };

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Web Air Canvas</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
            Draw with mouse/touch, or enable Live Camera and raise <strong>only</strong> your index finger.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleUndo} disabled={undoCount === 0} aria-label="Undo">
            <Undo2 size={15} /> Undo ({undoCount})
          </button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleRedo} disabled={redoCount === 0} aria-label="Redo">
            <Redo2 size={15} /> Redo ({redoCount})
          </button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleExport}>
            <Download size={15} /> PNG
          </button>
          <button type="button" className="fv-btn fv-btn-danger" onClick={handleClear}>
            <Trash2 size={15} /> Clear
          </button>
        </div>
      </div>

      <div className="fv-surface" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 6 }} role="group" aria-label="Colors">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Color ${c}`}
              aria-pressed={!isEraser && color === c}
              onClick={() => { setColor(c); setIsEraser(false); }}
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: c,
                border: !isEraser && color === c ? '3px solid #17231e' : '2px solid #fff',
                boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
                cursor: 'pointer',
              }}
            />
          ))}
          <button type="button" className={`fv-btn ${isEraser ? 'fv-btn-violet' : 'fv-btn-outline'}`} style={{ minBlockSize: 32, padding: '4px 10px' }} onClick={() => setIsEraser(!isEraser)} aria-pressed={isEraser}>
            <Eraser size={14} /> Eraser
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Brush style">
          {(['classic', 'neon', 'floral', 'particle', 'rainbow'] as BrushMode[]).map((b) => (
            <button key={b} type="button" className={`fv-btn ${brush === b && !isEraser ? 'fv-btn-primary' : 'fv-btn-outline'}`} style={{ minBlockSize: 32, padding: '4px 10px', fontSize: '0.82rem' }} onClick={() => { setBrush(b); setIsEraser(false); }}>
              {b.charAt(0).toUpperCase() + b.slice(1)}
            </button>
          ))}
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem' }}>
          Size:
          <input type="range" min={2} max={28} value={size} onChange={(e) => setSize(Number(e.target.value))} />
          <span className="fv-mono">{size}px</span>
        </label>
      </div>

      <div className="fv-surface" style={{ padding: 10, background: 'repeating-conic-gradient(#f4efe3 0% 25%, #fcfbf7 0% 50%) 50% / 20px 20px' }}>
        <canvas
          ref={canvasRef}
          width={960}
          height={520}
          className="fv-canvas-draw-surface"
          aria-label="Air Canvas drawing area"
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 12, cursor: 'crosshair', background: 'rgba(255,255,255,0.65)' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pushHistory();
            drawingRef.current = true;
            prevPtRef.current = null;
            const p = toCanvasCoords(e);
            paintSegment(p.x, p.y);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return;
            const p = toCanvasCoords(e);
            paintSegment(p.x, p.y);
          }}
          onPointerUp={() => {
            drawingRef.current = false;
            prevPtRef.current = null;
          }}
          onPointerLeave={() => {
            drawingRef.current = false;
            prevPtRef.current = null;
          }}
        />
      </div>
    </div>
  );
}
