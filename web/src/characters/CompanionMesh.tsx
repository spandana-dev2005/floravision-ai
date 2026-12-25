import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CharacterMotion, CompanionId } from './stateMachine';

interface CompanionMeshProps {
  companionId: CompanionId;
  motionRef: React.MutableRefObject<CharacterMotion>;
  paused?: boolean;
  scale?: number;
  positionOverride?: [number, number, number];
  lookAtTarget?: THREE.Vector2;
  onClick?: () => void;
}

/**
 * Original procedural 3D companions:
 * - Bloom: White botanical spirit with lavender crown petals, expressive blinking eyes, waving arms.
 * - Sprout: Cheerful botanical green seedling sprite with twin head leaves.
 * - Lumi: Luminous golden butterfly-moth with flapping translucent wings.
 * - Nimbus: Soft layered cloud spirit with warm gold star crest.
 */
export function CompanionMesh({
  companionId,
  motionRef,
  paused = false,
  scale = 1,
  positionOverride,
  lookAtTarget,
  onClick,
}: CompanionMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const crownRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;
    const t = state.clock.elapsedTime;
    const m = motionRef.current;

    if (positionOverride) {
      root.position.set(positionOverride[0], positionOverride[1], positionOverride[2]);
    } else {
      root.position.set(m.x, m.y, m.z);
      root.rotation.y = m.rotationY;
    }

    if (paused) return;

    const bob =
      m.state === 'sleep'
        ? Math.sin(t * 1.1) * 0.03 - 0.12
        : companionId === 'lumi' || companionId === 'nimbus'
          ? 0.65 + Math.sin(t * 2.4) * 0.14
          : Math.sin(t * 2.2) * 0.07;
    body.position.y = 0.42 + bob;

    // Subtle breathing squash-and-stretch
    const breathe = 1 + Math.sin(t * 2.2) * 0.03;
    const jumpStretch = m.state === 'jump' || m.state === 'celebrate' ? 1.09 : 1;
    body.scale.set(scale / Math.sqrt(breathe), scale * breathe * jumpStretch, scale / Math.sqrt(breathe));

    // Expressive eyes (blink + pointer tracking)
    const eyeScaleY = m.state === 'sleep' ? 0.15 : m.isBlinking ? 0.12 : 1;
    const lx = lookAtTarget ? lookAtTarget.x * 0.05 : Math.sin(t * 0.9) * 0.025;
    const ly = lookAtTarget ? lookAtTarget.y * 0.035 : 0;
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.set(1, eyeScaleY, 1);
      rightEyeRef.current.scale.set(1, eyeScaleY, 1);
      leftEyeRef.current.position.x = -0.14 + lx;
      rightEyeRef.current.position.x = 0.14 + lx;
      leftEyeRef.current.position.y = 0.06 + ly;
      rightEyeRef.current.position.y = 0.06 + ly;
    }

    // Arms wave / celebrate
    if (leftArmRef.current && rightArmRef.current) {
      if (m.state === 'wave') {
        rightArmRef.current.rotation.z = -1.9 + Math.sin(t * 12) * 0.45;
        leftArmRef.current.rotation.z = 0.55;
      } else if (m.state === 'celebrate' || m.state === 'dance') {
        rightArmRef.current.rotation.z = -2.2 + Math.sin(t * 10) * 0.35;
        leftArmRef.current.rotation.z = 2.2 - Math.sin(t * 10) * 0.35;
      } else {
        rightArmRef.current.rotation.z = -0.55 + Math.sin(t * 2.1) * 0.12;
        leftArmRef.current.rotation.z = 0.55 - Math.sin(t * 2.1) * 0.12;
      }
    }

    // Wings flap (Lumi)
    if (leftWingRef.current && rightWingRef.current) {
      const flapSpeed = m.state === 'celebrate' || m.state === 'dance' ? 16 : 9;
      const flap = Math.sin(t * flapSpeed) * 0.65;
      leftWingRef.current.rotation.y = flap;
      rightWingRef.current.rotation.y = -flap;
    }

    if (crownRef.current) {
      crownRef.current.rotation.y = Math.sin(t * 1.4) * 0.18;
      crownRef.current.rotation.z = Math.sin(t * 1.9) * 0.08 * Math.min(1, 0.4 + delta * 10);
    }
  });

  const isBloom = companionId === 'bloom';
  const isSprout = companionId === 'sprout';
  const isLumi = companionId === 'lumi';
  const isNimbus = companionId === 'nimbus';

  return (
    <group ref={rootRef} onClick={onClick} name={`companion-${companionId}`}>
      {/* Grounded contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.38 * scale, 24]} />
        <meshBasicMaterial color="#17231e" transparent opacity={0.14} />
      </mesh>

      <group ref={bodyRef}>
        {isBloom && (
          <>
            {/* Rounded ivory botanical spirit body */}
            <mesh castShadow>
              <sphereGeometry args={[0.36, 32, 24]} />
              <meshStandardMaterial color="#fcfbf7" roughness={0.38} metalness={0.02} />
            </mesh>
            {/* Soft lavender leaf collar */}
            <group position={[0, -0.22, 0]}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh
                  key={i}
                  rotation={[0.95, (i * Math.PI * 2) / 6, 0]}
                  position={[Math.sin((i * Math.PI * 2) / 6) * 0.25, -0.02, Math.cos((i * Math.PI * 2) / 6) * 0.25]}
                >
                  <capsuleGeometry args={[0.075, 0.14, 6, 12]} />
                  <meshStandardMaterial color="#a78bfa" roughness={0.45} />
                </mesh>
              ))}
            </group>
            {/* Lavender bud crown */}
            <group ref={crownRef} position={[0, 0.34, 0]}>
              {[0, 1, 2].map((i) => (
                <mesh
                  key={i}
                  position={[Math.cos((i * Math.PI * 2) / 3) * 0.08, 0.06, Math.sin((i * Math.PI * 2) / 3) * 0.08]}
                  rotation={[0.35, (i * Math.PI * 2) / 3, 0.35]}
                >
                  <sphereGeometry args={[0.09, 14, 12]} />
                  <meshStandardMaterial color={i === 0 ? '#a78bfa' : '#c4b5fd'} roughness={0.4} />
                </mesh>
              ))}
              <mesh position={[0, 0.1, 0]}>
                <sphereGeometry args={[0.06, 12, 12]} />
                <meshStandardMaterial color="#e6b85c" emissive="#c9922c" emissiveIntensity={0.45} />
              </mesh>
            </group>
          </>
        )}

        {isSprout && (
          <>
            <mesh castShadow scale={[0.95, 1.05, 0.92]}>
              <sphereGeometry args={[0.34, 28, 22]} />
              <meshStandardMaterial color="#3f8f68" roughness={0.48} />
            </mesh>
            <mesh position={[0, -0.1, 0.14]} scale={[0.68, 0.56, 0.55]}>
              <sphereGeometry args={[0.32, 20, 16]} />
              <meshStandardMaterial color="#e3f0e9" roughness={0.55} />
            </mesh>
            <group ref={crownRef} position={[0, 0.34, 0]}>
              <mesh position={[0, 0.08, 0]}>
                <cylinderGeometry args={[0.025, 0.032, 0.18, 10]} />
                <meshStandardMaterial color="#1e5d46" />
              </mesh>
              <mesh position={[-0.14, 0.19, 0]} rotation={[0.1, 0, 0.85]} scale={[1.3, 0.35, 0.65]}>
                <sphereGeometry args={[0.14, 16, 12]} />
                <meshStandardMaterial color="#76a88d" roughness={0.4} />
              </mesh>
              <mesh position={[0.14, 0.19, 0]} rotation={[-0.1, 0, -0.85]} scale={[1.3, 0.35, 0.65]}>
                <sphereGeometry args={[0.14, 16, 12]} />
                <meshStandardMaterial color="#76a88d" roughness={0.4} />
              </mesh>
            </group>
          </>
        )}

        {isLumi && (
          <>
            <mesh castShadow scale={[0.68, 0.95, 0.68]}>
              <sphereGeometry args={[0.25, 24, 18]} />
              <meshStandardMaterial color="#fef7e2" emissive="#e6b85c" emissiveIntensity={0.42} roughness={0.28} />
            </mesh>
            {/* Layered rounded butterfly wings */}
            <group ref={leftWingRef} position={[-0.1, 0.08, -0.06]} rotation={[0.18, 0.35, 0.2]}>
              <mesh position={[-0.22, 0.11, 0]} scale={[1.35, 0.92, 0.12]}>
                <sphereGeometry args={[0.22, 18, 14]} />
                <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={0.26} transparent opacity={0.88} roughness={0.25} />
              </mesh>
              <mesh position={[-0.16, -0.14, 0]} scale={[1.0, 0.72, 0.1]}>
                <sphereGeometry args={[0.18, 16, 12]} />
                <meshStandardMaterial color="#f5d78e" emissive="#d9a441" emissiveIntensity={0.24} transparent opacity={0.86} roughness={0.25} />
              </mesh>
            </group>
            <group ref={rightWingRef} position={[0.1, 0.08, -0.06]} rotation={[0.18, -0.35, -0.2]}>
              <mesh position={[0.22, 0.11, 0]} scale={[1.35, 0.92, 0.12]}>
                <sphereGeometry args={[0.22, 18, 14]} />
                <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={0.26} transparent opacity={0.88} roughness={0.25} />
              </mesh>
              <mesh position={[0.16, -0.14, 0]} scale={[1.0, 0.72, 0.1]}>
                <sphereGeometry args={[0.18, 16, 12]} />
                <meshStandardMaterial color="#f5d78e" emissive="#d9a441" emissiveIntensity={0.24} transparent opacity={0.86} roughness={0.25} />
              </mesh>
            </group>
          </>
        )}

        {isNimbus && (
          <>
            <mesh castShadow>
              <sphereGeometry args={[0.31, 24, 20]} />
              <meshStandardMaterial color="#f0f4fa" roughness={0.62} />
            </mesh>
            <mesh position={[-0.25, -0.06, 0]}>
              <sphereGeometry args={[0.2, 20, 16]} />
              <meshStandardMaterial color="#e5edf7" roughness={0.65} />
            </mesh>
            <mesh position={[0.25, -0.06, 0]}>
              <sphereGeometry args={[0.2, 20, 16]} />
              <meshStandardMaterial color="#e5edf7" roughness={0.65} />
            </mesh>
            <group ref={crownRef} position={[0, 0.36, 0]}>
              <mesh rotation={[0, Math.PI / 4, 0]}>
                <octahedronGeometry args={[0.09, 0]} />
                <meshStandardMaterial color="#e6b85c" emissive="#c9922c" emissiveIntensity={0.5} />
              </mesh>
            </group>
          </>
        )}

        {/* Shared expressive eyes & rosy cheeks */}
        <mesh ref={leftEyeRef} position={[-0.14, 0.06, 0.31]}>
          <sphereGeometry args={[0.048, 12, 12]} />
          <meshStandardMaterial color="#17231e" roughness={0.18} />
        </mesh>
        <mesh ref={rightEyeRef} position={[0.14, 0.06, 0.31]}>
          <sphereGeometry args={[0.048, 12, 12]} />
          <meshStandardMaterial color="#17231e" roughness={0.18} />
        </mesh>
        <mesh position={[-0.2, -0.02, 0.28]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#ea8272" transparent opacity={0.42} />
        </mesh>
        <mesh position={[0.2, -0.02, 0.28]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#ea8272" transparent opacity={0.42} />
        </mesh>

        {/* Expressive stubby arms (Bloom & Sprout) */}
        {(isBloom || isSprout) && (
          <>
            <mesh ref={leftArmRef} position={[-0.36, -0.02, 0.06]} rotation={[0, 0, 0.55]}>
              <capsuleGeometry args={[0.065, 0.16, 6, 10]} />
              <meshStandardMaterial color={isBloom ? '#fcfbf7' : '#3f8f68'} roughness={0.42} />
            </mesh>
            <mesh ref={rightArmRef} position={[0.36, -0.02, 0.06]} rotation={[0, 0, -0.55]}>
              <capsuleGeometry args={[0.065, 0.16, 6, 10]} />
              <meshStandardMaterial color={isBloom ? '#fcfbf7' : '#3f8f68'} roughness={0.42} />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
}
