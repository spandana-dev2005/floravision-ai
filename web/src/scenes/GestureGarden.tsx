import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useFloraStore, MAX_GARDEN_FLOWERS } from '../app/store';
import { CompanionMesh } from '../characters/CompanionMesh';
import {
  COMPANIONS,
  createInitialMotion,
  stepCharacterMotion,
  transitionCharacterState,
  type CompanionId,
} from '../characters/stateMachine';
import { BotanicalStaticFallback, WebGLErrorBoundary } from '../components/WebGLErrorBoundary';
import { isWebGLAvailable } from '../components/webglSupport';
import {
  ButterflySwarm,
  FireflyDots,
  FloatingPetals,
  GardenFlowerMesh,
  GardenIsland,
} from './GardenModels';
import { getCameraUiMeta } from '../vision/cameraState';

function GardenStage({
  draggingId,
  setDraggingId,
  onRenderLatency,
}: {
  draggingId: string | null;
  setDraggingId: (id: string | null) => void;
  onRenderLatency: (ms: number, fps: number) => void;
}) {
  const flowers = useFloraStore((s) => s.flowers);
  const selectedFlowerId = useFloraStore((s) => s.selectedFlowerId);
  const selectFlower = useFloraStore((s) => s.selectFlower);
  const moveFlower = useFloraStore((s) => s.moveFlower);
  const spawnFlower = useFloraStore((s) => s.spawnFlower);
  const selectedCompanion = useFloraStore((s) => s.selectedCompanion);
  const companionCommand = useFloraStore((s) => s.companionCommand);
  const effectsPaused = useFloraStore((s) => s.effectsPaused);
  const motionPaused = useFloraStore((s) => s.motionPaused);
  const quality = useFloraStore((s) => s.quality);
  const butterflyBurstNonce = useFloraStore((s) => s.butterflyBurstNonce);
  const petalBurstNonce = useFloraStore((s) => s.petalBurstNonce);
  const triggerCompanionState = useFloraStore((s) => s.triggerCompanionState);

  const motionRef = useRef(createInitialMotion(0.45, 0.55));
  const lastCmdNonce = useRef(0);
  const perfWindowRef = useRef({ frames: 0, start: performance.now(), sumMs: 0 });
  const paused = effectsPaused || motionPaused;

  useEffect(() => {
    if (companionCommand && companionCommand.nonce !== lastCmdNonce.current) {
      lastCmdNonce.current = companionCommand.nonce;
      motionRef.current = transitionCharacterState(motionRef.current, companionCommand.state);
    }
  }, [companionCommand]);

  useFrame((_, delta) => {
    const t0 = performance.now();
    if (!paused) {
      motionRef.current = stepCharacterMotion(motionRef.current, delta, 2.75);
    }
    const elapsed = performance.now() - t0;
    const w = perfWindowRef.current;
    w.frames += 1;
    w.sumMs += elapsed;
    const now = performance.now();
    if (now - w.start >= 700) {
      onRenderLatency(w.sumMs / Math.max(1, w.frames), (w.frames * 1000) / Math.max(1, now - w.start));
      w.frames = 0;
      w.sumMs = 0;
      w.start = now;
    }
  });

  const handlePlanePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (draggingId) {
      e.stopPropagation();
      moveFlower(draggingId, e.point.x, e.point.z);
    }
  };

  const handlePlaneClick = (e: ThreeEvent<MouseEvent>) => {
    if (draggingId) {
      setDraggingId(null);
      return;
    }
    if (e.shiftKey) {
      spawnFlower(e.point.x, e.point.z);
    } else {
      motionRef.current.targetX = e.point.x;
      motionRef.current.targetZ = e.point.z;
      motionRef.current = transitionCharacterState(motionRef.current, 'follow');
    }
  };

  return (
    <>
      <color attach="background" args={['#0e172a']} />
      <fog attach="fog" args={['#0e172a', 10, 22]} />
      <hemisphereLight args={['#e0d4ff', '#163829', 0.92]} />
      <directionalLight position={[5, 9, 5]} intensity={1.4} color="#fde68a" castShadow />
      <pointLight position={[-4, 3, 2]} intensity={1.1} color="#8b5cf6" />

      <OrbitControls enabled={!draggingId} enablePan={false} minDistance={4.8} maxDistance={11.5} maxPolarAngle={Math.PI / 2.2} />

      <GardenIsland paused={paused} />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.14, 0]}
        onPointerMove={handlePlanePointerMove}
        onPointerUp={() => setDraggingId(null)}
        onClick={handlePlaneClick}
      >
        <circleGeometry args={[3.55, 36]} />
        <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {flowers.map((flower) => (
        <GardenFlowerMesh
          key={flower.id}
          flower={flower}
          selected={flower.id === selectedFlowerId}
          paused={paused}
          onSelect={() => {
            selectFlower(flower.id);
            setDraggingId(draggingId === flower.id ? null : flower.id);
          }}
        />
      ))}

      <CompanionMesh
        companionId={selectedCompanion}
        motionRef={motionRef}
        paused={paused}
        scale={0.95}
        onClick={() => triggerCompanionState('wave')}
      />

      <ButterflySwarm count={quality === 'high' ? 6 : 3} paused={paused} burstNonce={butterflyBurstNonce} />
      <FireflyDots count={quality === 'high' ? 14 : 7} paused={paused} />
      <FloatingPetals count={quality === 'high' ? 42 : 20} spread={7.6} paused={paused} burstNonce={petalBurstNonce} />
    </>
  );
}

/** Visual portrait badge for selecting a companion cleanly. */
function CompanionAvatar({ id }: { id: CompanionId }) {
  const c = COMPANIONS[id];
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" width="28" height="28">
      <circle cx="18" cy="19" r="12" fill={c.primaryColor} stroke={c.accentColor} strokeWidth="2.5" />
      <circle cx="14" cy="18" r="2" fill="#16231d" />
      <circle cx="22" cy="18" r="2" fill="#16231d" />
      <circle cx="14.7" cy="17.2" r="0.7" fill="#fff" />
      <circle cx="22.7" cy="17.2" r="0.7" fill="#fff" />
    </svg>
  );
}

export function GestureGarden() {
  const flowers = useFloraStore((s) => s.flowers);
  const selectedFlowerId = useFloraStore((s) => s.selectedFlowerId);
  const selectedCompanion = useFloraStore((s) => s.selectedCompanion);
  const setSelectedCompanion = useFloraStore((s) => s.setSelectedCompanion);
  const effectsPaused = useFloraStore((s) => s.effectsPaused);
  const cameraState = useFloraStore((s) => s.cameraState);
  const quality = useFloraStore((s) => s.quality);
  const setQuality = useFloraStore((s) => s.setQuality);
  const lastActionToast = useFloraStore((s) => s.lastActionToast);
  const setLastActionToast = useFloraStore((s) => s.setLastActionToast);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);
  const scaleSelectedFlower = useFloraStore((s) => s.scaleSelectedFlower);
  const setEffectsPaused = useFloraStore((s) => s.setEffectsPaused);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [demoRunning, setDemoRunning] = useState(false);
  const camMeta = getCameraUiMeta(cameraState);

  const onRenderLatency = useCallback(
    (renderLatencyMs: number, fps: number) => updateMetrics({ renderLatencyMs, fps }),
    [updateMetrics],
  );

  // Auto-fade action toast feedback
  useEffect(() => {
    if (!lastActionToast) return;
    const t = window.setTimeout(() => setLastActionToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [lastActionToast, setLastActionToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === '1') executeSafeAction('spawn_flower', 'pointer', 'Open Palm [1]');
      else if (e.key === '2') executeSafeAction('grow_selected', 'pointer', 'Point [2]');
      else if (e.key === '3') executeSafeAction('release_butterflies', 'pointer', 'Peace Sign [3]');
      else if (e.key === '4') executeSafeAction('companion_celebrate', 'pointer', 'Thumbs Up [4]');
      else if (e.key === '0') executeSafeAction('pause_effects', 'pointer', 'Fist [0]');
      else if (e.key === '+' || e.key === '=') scaleSelectedFlower(0.15);
      else if (e.key === '-') scaleSelectedFlower(-0.15);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [executeSafeAction, scaleSelectedFlower]);

  // Sample gesture demo playback
  useEffect(() => {
    if (!demoRunning) return;
    const seq: Array<{ gesture: string; action: Parameters<typeof executeSafeAction>[0] }> = [
      { gesture: 'Open Palm (Sample)', action: 'spawn_flower' },
      { gesture: 'One Finger (Sample)', action: 'grow_selected' },
      { gesture: 'Peace Sign (Sample)', action: 'release_butterflies' },
      { gesture: 'Thumbs Up (Sample)', action: 'companion_celebrate' },
    ];
    let step = 0;
    const id = window.setInterval(() => {
      const item = seq[step % seq.length];
      executeSafeAction(item.action, 'synthetic', item.gesture);
      step += 1;
      if (step >= seq.length) setDemoRunning(false);
    }, 1050);
    return () => window.clearInterval(id);
  }, [demoRunning, executeSafeAction]);

  const canWebGL = typeof window !== 'undefined' && isWebGLAvailable();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
      {/* Slim Header + Visual Companion Chips */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ fontSize: '1.1rem' }}>3D Gesture Garden <span className="fv-badge fv-badge-violet" style={{ marginLeft: 6 }}>Optional AR Demo</span></h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>
            Arm Automation Lab to trigger via live gestures, or interact directly with mouse, touch &amp; keys 1–4.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {(Object.keys(COMPANIONS) as CompanionId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={selectedCompanion === id}
              onClick={() => setSelectedCompanion(id)}
              className={`fv-btn ${selectedCompanion === id ? 'fv-btn-primary' : 'fv-btn-outline'}`}
              style={{ minBlockSize: 34, padding: '2px 10px 2px 6px', fontSize: '0.8rem' }}
            >
              <CompanionAvatar id={id} />
              {COMPANIONS[id].name}
            </button>
          ))}
        </div>
      </div>

      {/* Lush 3D Botanical Diorama Viewport — explicit height so R3F Canvas fills 100% */}
      <div
        className="fv-panel"
        style={{
          position: 'relative',
          width: '100%',
          height: 'clamp(420px, calc(100vh - 220px), 620px)',
          overflow: 'hidden',
          borderRadius: 12,
          background: '#0e1726',
        }}
      >
        {canWebGL ? (
          <WebGLErrorBoundary fallback={<BotanicalStaticFallback label="Living Garden static illustration" />}>
            <Canvas
              shadows
              dpr={quality === 'high' ? [1, 1.75] : [1, 1.25]}
              camera={{ position: [0.25, 2.75, 6.4], fov: 40 }}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            >
              <GardenStage draggingId={draggingId} setDraggingId={setDraggingId} onRenderLatency={onRenderLatency} />
            </Canvas>
          </WebGLErrorBoundary>
        ) : (
          <BotanicalStaticFallback />
        )}

        {/* Top-left subtle count + input source */}
        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
          <span className={`fv-badge ${camMeta.isLive ? 'fv-badge-live' : 'fv-badge-busy'}`}>
            {camMeta.isLive ? 'Live Hand Control' : 'Mouse / Touch Mode'}
          </span>
          <span className="fv-badge fv-badge-violet">{flowers.length} / {MAX_GARDEN_FLOWERS} blooms</span>
        </div>

        {/* Top-right quality selector */}
        <button
          type="button"
          className="fv-btn fv-btn-outline"
          style={{ position: 'absolute', top: 14, right: 14, minBlockSize: 32, padding: '4px 10px', fontSize: '0.78rem' }}
          onClick={() => setQuality(quality === 'high' ? 'balanced' : 'high')}
        >
          Quality: {quality === 'high' ? 'High' : 'Balanced'}
        </button>

        {/* Action confirmation toast */}
        {lastActionToast && (
          <div
            role="status"
            style={{
              position: 'absolute',
              top: 58,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '6px 14px',
              borderRadius: 999,
              background: 'rgba(14, 36, 29, 0.88)',
              color: '#faf6ed',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            {lastActionToast}
          </div>
        )}

        {draggingId && (
          <div style={{ position: 'absolute', bottom: 72, left: '50%', transform: 'translateX(-50%)', background: 'rgba(23,35,30,0.88)', color: '#fff', padding: '5px 14px', borderRadius: 999, fontSize: '0.8rem' }}>
            Moving flower — click to place it
          </div>
        )}

        {/* Clean Floating Bottom Interaction Pill */}
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: 6,
            padding: '6px 10px',
            borderRadius: 10,
            background: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid var(--fv-border-strong)',
            flexWrap: 'wrap',
            justifyContent: 'center',
            width: 'max-content',
            maxWidth: '94vw',
          }}
        >
          <button type="button" className="fv-btn fv-btn-primary" style={{ minBlockSize: 30, padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => executeSafeAction('spawn_flower', 'pointer', 'Open Palm')}>
            ✋ Plant
          </button>
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 30, padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => executeSafeAction('grow_selected', 'pointer', 'One Finger')} disabled={!selectedFlowerId}>
            👆 Grow
          </button>
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 30, padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => executeSafeAction('release_butterflies', 'pointer', 'Peace Sign')}>
            ✌️ Butterflies
          </button>
          <button type="button" className="fv-btn fv-btn-cyan" style={{ minBlockSize: 30, padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => executeSafeAction('companion_celebrate', 'pointer', 'Thumbs Up')}>
            👍 Celebrate
          </button>
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 30, padding: '4px 8px', fontSize: '0.78rem' }} onClick={() => setDemoRunning((d) => !d)}>
            <Sparkles size={12} /> {demoRunning ? 'Stop' : 'Demo'}
          </button>
          <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 30, padding: '4px 8px', fontSize: '0.78rem' }} onClick={() => setEffectsPaused(!effectsPaused)} aria-label={effectsPaused ? 'Resume effects' : 'Pause effects'}>
            {effectsPaused ? <Play size={12} /> : <Pause size={12} />}
          </button>
          <button type="button" className="fv-btn fv-btn-danger" style={{ minBlockSize: 30, padding: '4px 8px', fontSize: '0.78rem' }} onClick={() => executeSafeAction('reset_garden', 'pointer', 'Reset')} aria-label="Reset garden">
            <RotateCcw size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
