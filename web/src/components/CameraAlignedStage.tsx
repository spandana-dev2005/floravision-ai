import { useEffect, useRef } from 'react';
import { computeContentRect, type ContentRect } from '../vision/coordinateMapping';
import { perceptionBus } from '../vision/perceptionBus';

interface CameraAlignedStageProps {
  mediaStream: MediaStream | null;
  videoWidth: number;
  videoHeight: number;
  isLive: boolean;
  fit?: 'contain' | 'cover';
  videoOpacity?: number;
  ariaLabel: string;
  onRender: (ctx: CanvasRenderingContext2D, rect: ContentRect, width: number, height: number, nowMs: number, dpr: number) => void;
  onPointerMoveNorm?: (nx: number, ny: number) => void;
  children?: React.ReactNode;
}

/**
 * Reusable zero-drift mirrored camera + HiDPI canvas overlay.
 * Maps normalized [0..1] landmarks/faces through `computeContentRect()` so
 * overlays align identically with the underlying webcam frame on every screen.
 */
export function CameraAlignedStage({
  mediaStream,
  videoWidth,
  videoHeight,
  isLive,
  fit = 'contain',
  videoOpacity = 1,
  ariaLabel,
  onRender,
  onPointerMoveNorm,
  children,
}: CameraAlignedStageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderCbRef = useRef(onRender);
  renderCbRef.current = onRender;
  const dimsRef = useRef({ vw: videoWidth, vh: videoHeight });
  dimsRef.current = { vw: videoWidth, vh: videoHeight };
  const lastRectRef = useRef<ContentRect>({ x: 0, y: 0, width: 1280, height: 720, scale: 1 });

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== mediaStream) el.srcObject = mediaStream;
    if (mediaStream) void el.play().catch(() => {});
  }, [mediaStream]);

  useEffect(() => {
    let raf = 0;
    let dpr = 1;

    const resize = () => {
      const box = boxRef.current;
      const canvas = canvasRef.current;
      if (!box || !canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(box.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(box.clientHeight * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (boxRef.current) ro.observe(boxRef.current);

    const frame = (nowMs: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const bus = perceptionBus.get();
        const vw = bus.videoWidth > 0 ? bus.videoWidth : dimsRef.current.vw || 16;
        const vh = bus.videoHeight > 0 ? bus.videoHeight : dimsRef.current.vh || 9;
        const rect = computeContentRect(vw, vh, w, h, fit);
        lastRectRef.current = {
          x: rect.x / dpr,
          y: rect.y / dpr,
          width: rect.width / dpr,
          height: rect.height / dpr,
          scale: rect.scale / dpr,
        };
        ctx.clearRect(0, 0, w, h);
        renderCbRef.current(ctx, rect, w, h, nowMs, dpr);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [fit]);

  return (
    <div
      ref={boxRef}
      className="fv-stage-box"
      onPointerMove={
        onPointerMoveNorm
          ? (e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const r = lastRectRef.current;
              const sx = e.clientX - box.left;
              const sy = e.clientY - box.top;
              const nx = Math.max(0, Math.min(1, (sx - r.x) / Math.max(1, r.width)));
              const ny = Math.max(0, Math.min(1, (sy - r.y) / Math.max(1, r.height)));
              onPointerMoveNorm(nx, ny);
            }
          : undefined
      }
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        aria-label="Live mirrored webcam feed"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: fit,
          transform: 'scaleX(-1)',
          opacity: isLive ? videoOpacity : 0,
          transition: 'opacity 220ms ease',
        }}
      />
      <canvas
        ref={canvasRef}
        aria-label={ariaLabel}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      {children}
    </div>
  );
}
