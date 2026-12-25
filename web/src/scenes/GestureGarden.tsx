import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useFloraStore, MAX_GARDEN_FLOWERS } from '../app/store';
import { CompanionMesh } from '../characters/CompanionMesh';
import {
  createInitialMotion,
  stepCharacterMotion,
  transitionCharacterState,
} from '../characters/stateMachine';
import { BotanicalStaticFallback, WebGLErrorBoundary } from '../components/WebGLErrorBoundary';
import { isWebGLAvailable } from '../components/webglSupport';
import {
  ButterflySwarm,
  FloatingPetals,
  GardenFlowerMesh,
  GardenIsland,
} from './GardenModels';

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
  const butterflyBurstNonce = useFloraStore((s) => s.butterflyBurstNonce);
  const petalBurstNonce = useFloraStore((s) => s.petalBurstNonce);
  const triggerCompanionState = useFloraStore((s) => s.triggerCompanionState);

  const motionRef = useRef(createInitialMotion(0.35, 0.25));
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
      motionRef.current = stepCharacterMotion(motionRef.current, delta, 2.7);
    }
    const elapsed = performance.now() - t0;
    const w = perfWindowRef.current;
    w.frames += 1;
    w.sumMs += elapsed;
    const now = performance.now();
    if (now - w.start >= 700) {
      const fps = (w.frames * 1000) / Math.max(1, now - w.start);
      onRenderLatency(w.sumMs / Math.max(1, w.frames), fps);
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
      <color attach="background" args={['#f5f1e7']} />
      <fog attach="fog" args={['#f5f1e7', 10, 22]} />
      <ambientLight intensity={0.9} color="#fffbf0" />
      <directionalLight position={[5, 9, 5]} intensity={1.2} color="#fff2d6" castShadow />
      <pointLight position={[-4, 3, 3]} intensity={0.85} color="#c4b5fd" />
      <pointLight position={[3, 2, -3]} intensity={0.5} color="#a7f3d0" />

      <OrbitControls
        enabled={!draggingId}
        enablePan={false}
        minDistance={4.2}
        maxDistance={10.5}
        maxPolarAngle={Math.PI / 2.15}
      />

      <GardenIsland />

      {/* Invisible ground raycast plane for planting, dragging & companion follow */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.08, 0]}
        onPointerMove={handlePlanePointerMove}
        onPointerUp={() => setDraggingId(null)}
        onClick={handlePlaneClick}
      >
        <circleGeometry args={[3.35, 36]} />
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
        scale={0.9}
        onClick={() => triggerCompanionState('wave')}
      />

      <ButterflySwarm count={5} paused={paused} burstNonce={butterflyBurstNonce} />
      <FloatingPetals count={96} spread={7.2} paused={paused} burstNonce={petalBurstNonce} />
    </>
  );
}

export function GestureGarden() {
  const flowers = useFloraStore((s) => s.flowers);
  const selectedFlowerId = useFloraStore((s) => s.selectedFlowerId);
  const effectsPaused = useFloraStore((s) => s.effectsPaused);
  const isLiveCamera = useFloraStore((s) => s.isLiveCamera);
  const executeSafeAction = useFloraStore((s) => s.executeSafeAction);
  const scaleSelectedFlower = useFloraStore((s) => s.scaleSelectedFlower);
  const setEffectsPaused = useFloraStore((s) => s.setEffectsPaused);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);
  const pushEvent = useFloraStore((s) => s.pushEvent);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [demoRunning, setDemoRunning] = useState(false);

  const onRenderLatency = useCallback(
    (renderLatencyMs: number, fps: number) => {
      updateMetrics({ renderLatencyMs, fps });
    },
    [updateMetrics],
  );

  // Keyboard shortcuts for camera-free Gesture Garden exploration
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === '1') executeSafeAction('spawn_flower', 'pointer', 'Open Palm [1]');
      else if (e.key === '2') executeSafeAction('grow_selected', 'pointer', 'One Finger [2]');
      else if (e.key === '3') executeSafeAction('release_butterflies', 'pointer', 'Peace Sign [3]');
      else if (e.key === '4') executeSafeAction('companion_celebrate', 'pointer', 'Thumbs Up [4]');
      else if (e.key === '0') executeSafeAction('pause_effects', 'pointer', 'Fist [0]');
      else if (e.key === '+' || e.key === '=') {
        scaleSelectedFlower(0.15);
        pushEvent('pointer', 'Two-Hand Expand [+]', 'scale_up');
      } else if (e.key === '-') {
        scaleSelectedFlower(-0.15);
        pushEvent('pointer', 'Two-Hand Pinch [-]', 'scale_down');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [executeSafeAction, scaleSelectedFlower, pushEvent]);

  // Deterministic sample gesture sequence playback (labeled synthetic!)
  useEffect(() => {
    if (!demoRunning) return;
    const sequence: Array<{ gesture: string; action: Parameters<typeof executeSafeAction>[0] }> = [
      { gesture: 'Open Palm (Synthetic)', action: 'spawn_flower' },
      { gesture: 'One Finger (Synthetic)', action: 'grow_selected' },
      { gesture: 'Peace Sign (Synthetic)', action: 'release_butterflies' },
      { gesture: 'Thumbs Up (Synthetic)', action: 'companion_celebrate' },
    ];
    let step = 0;
    const id = window.setInterval(() => {
      const item = sequence[step % sequence.length];
      executeSafeAction(item.action, 'synthetic', item.gesture);
      step += 1;
      if (step >= sequence.length) setDemoRunning(false);
    }, 1100);
    return () => window.clearInterval(id);
  }, [demoRunning, executeSafeAction]);

  const canWebGL = typeof window !== 'undefined' && isWebGLAvailable();

  return (
    <div style={{ display: 'grid', gap: 14, height: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Gesture Garden</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
            Click a flower to select/drag it, click ground to call your companion, or Shift+Click ground to plant.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className={`fv-pill ${isLiveCamera ? '' : 'fv-pill-gold'}`}>
            {isLiveCamera ? 'LIVE CAMERA INPUT' : 'DEMO MODE — Pointer / Synthetic Input'}
          </span>
          <span className="fv-pill fv-pill-violet">
            {flowers.length} / {MAX_GARDEN_FLOWERS} flowers
          </span>
        </div>
      </div>

      {/* 3D Canvas Viewport */}
      <div
        className="fv-surface"
        style={{
          position: 'relative',
          height: 'clamp(340px, 54vh, 520px)',
          overflow: 'hidden',
          borderRadius: 20,
        }}
      >
        {canWebGL ? (
          <WebGLErrorBoundary fallback={<BotanicalStaticFallback label="Gesture Garden 3D fallback" />}>
            <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 2.55, 6.7], fov: 44 }}>
              <GardenStage
                draggingId={draggingId}
                setDraggingId={setDraggingId}
                onRenderLatency={onRenderLatency}
              />
            </Canvas>
          </WebGLErrorBoundary>
        ) : (
          <BotanicalStaticFallback label="Gesture Garden static fallback" />
        )}

        {draggingId && (
          <div style={{ position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)', background: 'rgba(23,35,30,0.85)', color: '#fff', padding: '6px 14px', borderRadius: 999, fontSize: '0.82rem' }}>
            Dragging flower — click again to place
          </div>
        )}
      </div>

      {/* Action Controls Bar (Mouse / Keyboard / Touch equivalents for every gesture) */}
      <div className="fv-surface" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="fv-btn fv-btn-primary" onClick={() => executeSafeAction('spawn_flower', 'pointer', 'Open Palm')}>
          ✋ Plant Seed [1]
        </button>
        <button type="button" className="fv-btn fv-btn-outline" onClick={() => executeSafeAction('grow_selected', 'pointer', 'One Finger')} disabled={!selectedFlowerId}>
          👆 Grow Selected [2]
        </button>
        <button type="button" className="fv-btn fv-btn-outline" onClick={() => executeSafeAction('release_butterflies', 'pointer', 'Peace Sign')}>
          ✌️ Butterflies [3]
        </button>
        <button type="button" className="fv-btn fv-btn-violet" onClick={() => executeSafeAction('companion_celebrate', 'pointer', 'Thumbs Up')}>
          👍 Celebrate [4]
        </button>
        <button type="button" className="fv-btn fv-btn-outline" onClick={() => scaleSelectedFlower(0.18)} aria-label="Scale selected flower up">
          <Maximize2 size={15} /> +
        </button>
        <button type="button" className="fv-btn fv-btn-outline" onClick={() => scaleSelectedFlower(-0.18)} aria-label="Scale selected flower down">
          <Minimize2 size={15} /> -
        </button>
        <button type="button" className="fv-btn fv-btn-outline" onClick={() => setEffectsPaused(!effectsPaused)}>
          {effectsPaused ? <Play size={15} /> : <Pause size={15} />}
          {effectsPaused ? 'Resume' : 'Pause [0]'}
        </button>
        <button type="button" className="fv-btn fv-btn-outline" onClick={() => setDemoRunning((d) => !d)}>
          <Sparkles size={15} /> {demoRunning ? 'Stop Sample Playback' : 'Play Sample Gestures'}
        </button>
        <button type="button" className="fv-btn fv-btn-danger" onClick={() => executeSafeAction('reset_garden', 'pointer', 'Reset')}>
          <RotateCcw size={15} /> Reset
        </button>
      </div>
    </div>
  );
}
