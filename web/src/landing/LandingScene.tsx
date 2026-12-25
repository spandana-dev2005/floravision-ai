import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CompanionMesh } from '../characters/CompanionMesh';
import { createInitialMotion, type CharacterAnimState } from '../characters/stateMachine';
import {
  AwakeningBloom,
  ButterflySwarm,
  FireflyDots,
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

const HERO_FLOWERS: GardenFlower[] = [
  { id: 'hf-1', species: 'lotus', x: -1.65, z: 1.05, scale: 0.92, bloomProgress: 1, hue: '#b79eff', createdAtMs: 0 },
  { id: 'hf-2', species: 'tulip', x: 2.25, z: -0.25, scale: 0.95, bloomProgress: 0.95, hue: '#d98982', createdAtMs: 0 },
  { id: 'hf-3', species: 'blossom', x: 0.25, z: 1.65, scale: 0.82, bloomProgress: 0.92, hue: '#f2c4d4', createdAtMs: 0 },
  { id: 'hf-4', species: 'fern', x: -1.15, z: -1.35, scale: 1.02, bloomProgress: 1, hue: '#5e9b79', createdAtMs: 0 },
];

function HeroCameraRig({
  pointerRef,
  paused,
}: {
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  paused: boolean;
}) {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(-0.35, 1.05, 0), []);
  const desired = useMemo(() => new THREE.Vector3(0.4, 1.65, 5.4), []);

  useFrame((state) => {
    const sway = paused ? 0 : Math.sin(state.clock.elapsedTime * 0.24) * 0.22;
    desired.set(0.45 + pointerRef.current.x * 0.4 + sway, 1.7 + pointerRef.current.y * 0.2, 5.35);
    camera.position.lerp(desired, 0.05);
    camera.lookAt(target);
  });
  return null;
}

function HeroWorld({ scrollProgressRef, pointerRef, paused, previewCompanionState }: LandingSceneProps) {
  const bloomMotionRef = useRef(createInitialMotion(1.42, 1.32));
  const lookVec = useMemo(() => new THREE.Vector2(0, 0), []);

  useFrame(() => {
    bloomMotionRef.current.state = previewCompanionState;
    bloomMotionRef.current.rotationY = -0.38;
    lookVec.set(pointerRef.current.x, pointerRef.current.y);
  });

  return (
    <>
      <color attach="background" args={['#091a14']} />
      <fog attach="fog" args={['#091a14', 6.5, 16]} />
      <hemisphereLight args={['#e5d8ff', '#163829', 0.85]} />
      <directionalLight position={[4, 7, 5]} intensity={1.35} color="#fce3a8" castShadow />
      <pointLight position={[-3.5, 2.5, 2]} intensity={1.4} color="#a78bfa" />
      <pointLight position={[2.2, 2.2, 1.5]} intensity={1.2} color="#f5cc78" />

      <HeroCameraRig pointerRef={pointerRef} paused={paused} />
      <GardenIsland paused={paused} />
      <AwakeningBloom progressRef={scrollProgressRef} pointerRef={pointerRef} paused={paused} />

      {HERO_FLOWERS.map((f) => (
        <GardenFlowerMesh key={f.id} flower={f} selected={false} paused={paused} onSelect={() => undefined} />
      ))}

      <CompanionMesh
        companionId="bloom"
        motionRef={bloomMotionRef}
        paused={paused}
        scale={0.98}
        positionOverride={[1.45, 0.08, 1.32]}
        lookAtTarget={lookVec}
      />

      <ButterflySwarm count={6} paused={paused} />
      <FireflyDots count={18} paused={paused} />
      <FloatingPetals count={42} spread={7.2} paused={paused} />
    </>
  );
}

export function LandingScene(props: LandingSceneProps) {
  if (typeof window === 'undefined' || !isWebGLAvailable()) {
    return <BotanicalStaticFallback label="Enchanted botanical night scene" />;
  }
  return (
    <WebGLErrorBoundary fallback={<BotanicalStaticFallback />}>
      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0.4, 1.65, 5.35], fov: 42 }} frameloop={props.paused ? 'demand' : 'always'}>
        <HeroWorld {...props} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
