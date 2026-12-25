import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useFloraStore } from '../app/store';
import { CompanionMesh } from '../characters/CompanionMesh';
import {
  COMPANIONS,
  createInitialMotion,
  stepCharacterMotion,
  transitionCharacterState,
  type CharacterAnimState,
  type CompanionId,
} from '../characters/stateMachine';
import { BotanicalStaticFallback, WebGLErrorBoundary } from '../components/WebGLErrorBoundary';
import { isWebGLAvailable } from '../components/webglSupport';
import { FloatingPetals } from '../scenes/GardenModels';

function PlaygroundStage({
  companionId,
  command,
  onStateChange,
}: {
  companionId: CompanionId;
  command: { state: CharacterAnimState; nonce: number } | null;
  onStateChange: (st: CharacterAnimState) => void;
}) {
  const motionRef = useRef(createInitialMotion(0, 0));
  const lastNonce = useRef(0);
  const lookTarget = useRef(new THREE.Vector2(0, 0));

  useEffect(() => {
    if (command && command.nonce !== lastNonce.current) {
      lastNonce.current = command.nonce;
      motionRef.current = transitionCharacterState(motionRef.current, command.state);
      onStateChange(motionRef.current.state);
    }
  }, [command, onStateChange]);

  useFrame((_, delta) => {
    const prev = motionRef.current.state;
    motionRef.current = stepCharacterMotion(motionRef.current, delta, 2.5);
    if (motionRef.current.state !== prev) onStateChange(motionRef.current.state);
  });

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    motionRef.current.targetX = e.point.x;
    motionRef.current.targetZ = e.point.z;
    motionRef.current = transitionCharacterState(motionRef.current, 'follow');
    onStateChange('follow');
  };

  return (
    <>
      <color attach="background" args={['#f6f2ea']} />
      <ambientLight intensity={0.95} color="#fffbf0" />
      <directionalLight position={[4, 7, 5]} intensity={1.2} color="#fff2d6" castShadow />
      <pointLight position={[-3, 2, 2]} intensity={0.85} color="#c4b5fd" />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, 0]}
        receiveShadow
        onClick={handleFloorClick}
        onPointerMove={(e) => {
          lookTarget.current.set(THREE.MathUtils.clamp(e.point.x * 0.4, -1, 1), THREE.MathUtils.clamp(-e.point.z * 0.25, -1, 1));
        }}
      >
        <circleGeometry args={[3.1, 48]} />
        <meshStandardMaterial color="#e3f0e9" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, 0]}>
        <ringGeometry args={[2.55, 2.62, 48]} />
        <meshBasicMaterial color="#76a88d" transparent opacity={0.45} />
      </mesh>

      <CompanionMesh
        companionId={companionId}
        motionRef={motionRef}
        scale={1.35}
        lookAtTarget={lookTarget.current}
        onClick={() => {
          const next = motionRef.current.state === 'picked_up' ? 'released' : 'picked_up';
          motionRef.current = transitionCharacterState(motionRef.current, next);
          onStateChange(next);
        }}
      />
      <FloatingPetals count={40} spread={6} />
    </>
  );
}

export function CharacterPlayground() {
  const selectedCompanion = useFloraStore((s) => s.selectedCompanion);
  const setSelectedCompanion = useFloraStore((s) => s.setSelectedCompanion);
  const [command, setCommand] = useState<{ state: CharacterAnimState; nonce: number } | null>(null);
  const [liveState, setLiveState] = useState<CharacterAnimState>('idle');

  const meta = COMPANIONS[selectedCompanion];
  const trigger = (state: CharacterAnimState) => setCommand((c) => ({ state, nonce: (c?.nonce ?? 0) + 1 }));
  const canWebGL = typeof window !== 'undefined' && isWebGLAvailable();

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Character Playground</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
            Click anywhere on the ring floor to guide {meta.name}, or click {meta.name} directly to pick up &amp; release.
          </p>
        </div>
        <span className="fv-pill fv-pill-violet">State: {liveState}</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(COMPANIONS) as CompanionId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={`fv-btn ${selectedCompanion === id ? 'fv-btn-primary' : 'fv-btn-outline'}`}
            onClick={() => setSelectedCompanion(id)}
            aria-pressed={selectedCompanion === id}
          >
            {COMPANIONS[id].name} — {COMPANIONS[id].tagline}
          </button>
        ))}
      </div>

      <div className="fv-surface" style={{ height: 'clamp(330px, 50vh, 480px)', overflow: 'hidden', borderRadius: 20 }}>
        {canWebGL ? (
          <WebGLErrorBoundary fallback={<BotanicalStaticFallback label="Character Playground fallback" />}>
            <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 2.2, 4.9], fov: 44 }}>
              <PlaygroundStage
                companionId={selectedCompanion}
                command={command}
                onStateChange={setLiveState}
              />
            </Canvas>
          </WebGLErrorBoundary>
        ) : (
          <BotanicalStaticFallback />
        )}
      </div>

      <div className="fv-surface" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(['idle', 'wave', 'jump', 'dance', 'celebrate', 'look_around', 'sleep'] as CharacterAnimState[]).map((st) => (
          <button
            key={st}
            type="button"
            className={`fv-btn ${liveState === st ? 'fv-btn-violet' : 'fv-btn-outline'}`}
            onClick={() => trigger(st)}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>
    </div>
  );
}
