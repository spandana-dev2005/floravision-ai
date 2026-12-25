import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CompanionMesh } from '../characters/CompanionMesh';
import { createInitialMotion, type CharacterAnimState } from '../characters/stateMachine';
import {
  AwakeningBloom,
  ButterflySwarm,
  FloatingPetals,
  GardenFlowerMesh,
  GardenIsland,
} from '../scenes/GardenModels';
import { BotanicalStaticFallback, WebGLErrorBoundary } from '../components/WebGLErrorBoundary';
import { isWebGLAvailable } from '../components/webglSupport';
import type { GardenFlower } from '../app/store';

interface LandingSceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  paused: boolean;
  previewCompanionState: CharacterAnimState;
}

const LANDING_FLOWERS: GardenFlower[] = [
  { id: 'lf-1', species: 'lotus', x: -1.65, z: 0.5, scale: 0.9, bloomProgress: 1, hue: '#a78bfa', createdAtMs: 0 },
  { id: 'lf-2', species: 'tulip', x: 1.7, z: -0.4, scale: 0.88, bloomProgress: 0.95, hue: '#ea8272', createdAtMs: 0 },
  { id: 'lf-3', species: 'blossom', x: 0.9, z: 1.4, scale: 0.78, bloomProgress: 0.92, hue: '#f2b5d4', createdAtMs: 0 },
  { id: 'lf-4', species: 'fern', x: -1.05, z: -1.3, scale: 0.95, bloomProgress: 1, hue: '#76a88d', createdAtMs: 0 },
];

function CameraChoreographer({
  scrollProgressRef,
  pointerRef,
  paused,
}: {
  scrollProgressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  paused: boolean;
}) {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(0, 0.9, 0), []);
  const desired = useMemo(() => new THREE.Vector3(0, 1.85, 6.2), []);

  useFrame((state) => {
    const p = Math.max(0, Math.min(1, scrollProgressRef.current));
    const sway = paused ? 0 : Math.sin(state.clock.elapsedTime * 0.25) * 0.18;

    // Cinematic path: Hero close-up -> Garden orbit -> Companion stage -> Overview
    const angle = p * Math.PI * 1.15 + pointerRef.current.x * 0.22 + sway;
    const dist = 5.9 + Math.sin(p * Math.PI) * 1.4 - p * 0.8;
    const height = 1.7 + p * 1.35 + pointerRef.current.y * 0.25;

    desired.set(Math.sin(angle) * dist, height, Math.cos(angle) * dist);
    camera.position.lerp(desired, 0.06);
    target.set(0, 0.75 + (1 - p) * 0.3, 0);
    camera.lookAt(target);
  });

  return null;
}

function LandingWorld({
  scrollProgressRef,
  pointerRef,
  paused,
  previewCompanionState,
}: LandingSceneProps) {
  const bloomMotionRef = useRef(createInitialMotion(1.1, 0.75));
  const sproutMotionRef = useRef(createInitialMotion(-1.55, 1.15));
  const lumiMotionRef = useRef(createInitialMotion(0.3, -1.25));
  const lookVec = useMemo(() => new THREE.Vector2(0, 0), []);

  useFrame(() => {
    bloomMotionRef.current.state = previewCompanionState;
    sproutMotionRef.current.state = previewCompanionState === 'celebrate' ? 'jump' : 'idle';
    lumiMotionRef.current.state = previewCompanionState === 'wave' ? 'dance' : 'idle';
    lookVec.set(pointerRef.current.x, pointerRef.current.y);
  });

  return (
    <>
      <color attach="background" args={['#f8f4ec']} />
      <fog attach="fog" args={['#f8f4ec', 9, 20]} />
      <ambientLight intensity={0.85} color="#fffbf0" />
      <directionalLight position={[5, 8, 5]} intensity={1.15} color="#fff2d6" castShadow />
      <pointLight position={[-4, 3, 2]} intensity={0.85} color="#c4b5fd" />
      <pointLight position={[3, 2, -3]} intensity={0.55} color="#a7f3d0" />

      <CameraChoreographer scrollProgressRef={scrollProgressRef} pointerRef={pointerRef} paused={paused} />

      <GardenIsland />
      <AwakeningBloom progressRef={scrollProgressRef} pointerRef={pointerRef} paused={paused} />

      {LANDING_FLOWERS.map((f) => (
        <GardenFlowerMesh key={f.id} flower={f} selected={false} paused={paused} onSelect={() => undefined} />
      ))}

      <CompanionMesh
        companionId="bloom"
        motionRef={bloomMotionRef}
        paused={paused}
        scale={0.86}
        positionOverride={[1.38, 0.04, 1.32]}
        lookAtTarget={lookVec}
      />
      <CompanionMesh
        companionId="sprout"
        motionRef={sproutMotionRef}
        paused={paused}
        scale={0.62}
        positionOverride={[-1.9, 0.04, 1.0]}
      />
      <CompanionMesh
        companionId="lumi"
        motionRef={lumiMotionRef}
        paused={paused}
        scale={0.65}
        positionOverride={[-0.2, 1.55, -1.35]}
      />

      <ButterflySwarm count={5} paused={paused} />
      <FloatingPetals count={64} spread={7.5} paused={paused} />
    </>
  );
}

export function LandingScene(props: LandingSceneProps) {
  const canWebGL = typeof window !== 'undefined' && isWebGLAvailable();
  if (!canWebGL) {
    return <BotanicalStaticFallback label="FloraVision botanical 3D illustration fallback" />;
  }

  return (
    <WebGLErrorBoundary fallback={<BotanicalStaticFallback />}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 1.85, 6.2], fov: 44 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        frameloop={props.paused ? 'demand' : 'always'}
      >
        <LandingWorld {...props} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
