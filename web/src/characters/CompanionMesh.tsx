import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createBloomBodyGeometry,
  createButterflyWingGeometry,
  createLeafGeometry,
  createPetalGeometry,
  createSproutBodyGeometry,
  createStarGeometry,
} from '../scenes/botanicalShapes';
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
 * Handcrafted sculptural procedural companions with glossy catchlight eyes,
 * delicate smiles, organic LatheGeometry silhouettes, and curved botanical parts.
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
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const crownRef = useRef<THREE.Group>(null);

  const geos = useMemo(
    () => ({
      bloomBody: createBloomBodyGeometry(),
      sproutBody: createSproutBodyGeometry(),
      skirtPetal: createPetalGeometry(0.28, 0.14),
      crownPetal: createPetalGeometry(0.18, 0.09),
      leaf: createLeafGeometry(0.32, 0.15),
      wing: createButterflyWingGeometry(),
      star: createStarGeometry(0.12, 0.05),
    }),
    [],
  );

  useFrame((state, delta) => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;
    const t = state.clock.elapsedTime;
    const m = motionRef.current;

    if (positionOverride) {
      root.position.set(positionOverride[0], positionOverride[1], positionOverride[2]);
      root.rotation.y = m.rotationY;
    } else {
      root.position.set(m.x, m.y, m.z);
      root.rotation.y = m.rotationY;
    }

    if (paused) return;

    const bob =
      m.state === 'sleep'
        ? Math.sin(t * 1.1) * 0.025 - 0.1
        : companionId === 'lumi' || companionId === 'nimbus'
          ? 0.56 + Math.sin(t * 2.2) * 0.13
          : Math.sin(t * 2.1) * 0.055;
    body.position.y = 0.4 + bob;

    const breathe = 1 + Math.sin(t * 2.1) * 0.028;
    const jumpStretch = m.state === 'jump' || m.state === 'celebrate' ? 1.09 : 1;
    body.scale.set(scale / Math.sqrt(breathe), scale * breathe * jumpStretch, scale / Math.sqrt(breathe));

    if (eyesRef.current) {
      const sy = m.state === 'sleep' ? 0.14 : m.isBlinking ? 0.12 : 1;
      const lx = lookAtTarget ? lookAtTarget.x * 0.04 : Math.sin(t * 0.85) * 0.02;
      const ly = lookAtTarget ? lookAtTarget.y * 0.025 : 0;
      eyesRef.current.scale.set(1, sy, 1);
      eyesRef.current.position.set(lx, ly, 0);
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (m.state === 'wave') {
        rightArmRef.current.rotation.z = -2.0 + Math.sin(t * 12) * 0.42;
        leftArmRef.current.rotation.z = 0.45;
      } else if (m.state === 'celebrate' || m.state === 'dance') {
        rightArmRef.current.rotation.z = -2.2 + Math.sin(t * 10) * 0.35;
        leftArmRef.current.rotation.z = 2.2 - Math.sin(t * 10) * 0.35;
      } else {
        rightArmRef.current.rotation.z = -0.45 + Math.sin(t * 2.0) * 0.12;
        leftArmRef.current.rotation.z = 0.45 - Math.sin(t * 2.0) * 0.12;
      }
    }

    if (leftWingRef.current && rightWingRef.current) {
      const flap = Math.sin(t * (m.state === 'celebrate' ? 16 : 9.5)) * 0.65;
      leftWingRef.current.rotation.y = flap;
      rightWingRef.current.rotation.y = -flap;
    }

    if (crownRef.current) {
      crownRef.current.rotation.y = Math.sin(t * 1.3) * 0.16;
      crownRef.current.rotation.z = Math.sin(t * 1.8) * 0.07 * Math.min(1, 0.5 + delta * 10);
    }
  });

  const isBloom = companionId === 'bloom';
  const isSprout = companionId === 'sprout';
  const isLumi = companionId === 'lumi';
  const isNimbus = companionId === 'nimbus';

  const eyeZ = isLumi ? 0.22 : isNimbus ? 0.29 : 0.335;
  const eyeX = isLumi ? 0.085 : 0.125;

  return (
    <group ref={rootRef} onClick={onClick} name={`companion-${companionId}`}>
      {/* Soft grounded shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.38 * scale, 28]} />
        <meshBasicMaterial color="#071410" transparent opacity={0.18} />
      </mesh>

      <group ref={bodyRef}>
        {isBloom && (
          <>
            {/* Sculpted porcelain pear silhouette */}
            <mesh geometry={geos.bloomBody} castShadow>
              <meshPhysicalMaterial
                color="#faf6ed"
                roughness={0.32}
                metalness={0.0}
                clearcoat={0.28}
                clearcoatRoughness={0.45}
                emissive="#efeafd"
                emissiveIntensity={0.12}
              />
            </mesh>
            {/* Ruffled lavender curved-petal collar skirt — radial group then outward tilt */}
            <group position={[0, -0.14, 0]}>
              {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                const a = (i * Math.PI * 2) / 7;
                return (
                  <group key={i} rotation={[0, a, 0]}>
                    <mesh
                      geometry={geos.skirtPetal}
                      position={[0, -0.02, 0.22]}
                      rotation={[Math.PI * 0.65, 0, 0]}
                      castShadow
                    >
                      <meshStandardMaterial color={i % 2 === 0 ? '#a78bfa' : '#c8b6ff'} roughness={0.42} side={THREE.DoubleSide} />
                    </mesh>
                  </group>
                );
              })}
            </group>
            {/* Delicate glowing flower-bud crown */}
            <group ref={crownRef} position={[0, 0.37, 0]}>
              <mesh position={[0, 0.04, 0]}>
                <cylinderGeometry args={[0.022, 0.032, 0.1, 10]} />
                <meshStandardMaterial color="#1c543f" roughness={0.6} />
              </mesh>
              {[0, 1, 2, 3, 4].map((i) => {
                const a = (i * Math.PI * 2) / 5;
                return (
                  <group key={i} rotation={[0, a, 0]}>
                    <mesh
                      geometry={geos.crownPetal}
                      position={[0, 0.08, 0]}
                      rotation={[0.92, 0, 0]}
                    >
                      <meshStandardMaterial color={i % 2 === 0 ? '#b79eff' : '#faf6ed'} emissive="#7c3aed" emissiveIntensity={0.14} side={THREE.DoubleSide} />
                    </mesh>
                  </group>
                );
              })}
              <mesh position={[0, 0.12, 0]}>
                <sphereGeometry args={[0.06, 14, 12]} />
                <meshStandardMaterial color="#f5d78e" emissive="#e5b963" emissiveIntensity={0.7} />
              </mesh>
            </group>
          </>
        )}

        {isSprout && (
          <>
            <mesh geometry={geos.sproutBody} castShadow>
              <meshPhysicalMaterial color="#3c8a64" roughness={0.42} clearcoat={0.18} />
            </mesh>
            <mesh position={[0, -0.07, 0.15]} scale={[0.66, 0.56, 0.52]}>
              <sphereGeometry args={[0.31, 20, 16]} />
              <meshStandardMaterial color="#e8f3ec" roughness={0.55} />
            </mesh>
            {/* Woven golden-moss neck scarf */}
            <mesh position={[0, -0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.25, 0.045, 10, 24]} />
              <meshStandardMaterial color="#e5b963" roughness={0.6} />
            </mesh>
            <group ref={crownRef} position={[0, 0.31, 0]}>
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.024, 0.036, 0.2, 10]} />
                <meshStandardMaterial color="#1c543f" />
              </mesh>
              <mesh geometry={geos.leaf} position={[-0.02, 0.18, 0]} rotation={[0.2, 0.2, 1.05]}>
                <meshStandardMaterial color="#7bb093" roughness={0.38} side={THREE.DoubleSide} />
              </mesh>
              <mesh geometry={geos.leaf} position={[0.02, 0.18, 0]} rotation={[-0.2, -0.2, -1.05]}>
                <meshStandardMaterial color="#609d7b" roughness={0.38} side={THREE.DoubleSide} />
              </mesh>
            </group>
          </>
        )}

        {isLumi && (
          <>
            <mesh castShadow scale={[0.66, 0.96, 0.66]}>
              <sphereGeometry args={[0.24, 24, 18]} />
              <meshPhysicalMaterial
                color="#fef4d4"
                emissive="#e5b963"
                emissiveIntensity={0.48}
                roughness={0.22}
                clearcoat={0.4}
              />
            </mesh>
            {/* Curved golden antennae */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.07, 0.22, 0.02]} rotation={[0.2, 0, side * -0.45]}>
                <mesh position={[0, 0.1, 0]}>
                  <cylinderGeometry args={[0.008, 0.01, 0.22, 6]} />
                  <meshStandardMaterial color="#b88424" />
                </mesh>
                <mesh position={[0, 0.21, 0]}>
                  <sphereGeometry args={[0.026, 10, 10]} />
                  <meshStandardMaterial color="#fef0c7" emissive="#e5b963" emissiveIntensity={0.9} />
                </mesh>
              </group>
            ))}
            {/* Sculpted butterfly wings */}
            <group ref={leftWingRef} position={[-0.08, 0.06, -0.06]} scale={[-1.08, 1.08, 1]}>
              <mesh geometry={geos.wing}>
                <meshStandardMaterial
                  color="#c4b5fd"
                  emissive="#7c3aed"
                  emissiveIntensity={0.34}
                  transparent
                  opacity={0.9}
                  roughness={0.24}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
            <group ref={rightWingRef} position={[0.08, 0.06, -0.06]} scale={[1.08, 1.08, 1]}>
              <mesh geometry={geos.wing}>
                <meshStandardMaterial
                  color="#f5d78e"
                  emissive="#d9a441"
                  emissiveIntensity={0.34}
                  transparent
                  opacity={0.9}
                  roughness={0.24}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          </>
        )}

        {isNimbus && (
          <>
            <mesh castShadow scale={[1.08, 0.86, 0.92]}>
              <sphereGeometry args={[0.31, 28, 22]} />
              <meshPhysicalMaterial color="#f4f7fc" roughness={0.55} emissive="#e8e2f8" emissiveIntensity={0.14} />
            </mesh>
            <mesh position={[-0.25, -0.05, 0]} scale={[0.95, 0.85, 0.85]}>
              <sphereGeometry args={[0.21, 20, 16]} />
              <meshStandardMaterial color="#eef2fb" roughness={0.6} />
            </mesh>
            <mesh position={[0.25, -0.05, 0]} scale={[0.95, 0.85, 0.85]}>
              <sphereGeometry args={[0.21, 20, 16]} />
              <meshStandardMaterial color="#eef2fb" roughness={0.6} />
            </mesh>
            <group ref={crownRef} position={[0, 0.36, 0]}>
              <mesh geometry={geos.star}>
                <meshStandardMaterial color="#f7dc94" emissive="#e5b963" emissiveIntensity={0.85} side={THREE.DoubleSide} />
              </mesh>
            </group>
          </>
        )}

        {/* Expressive glossy eyes with white specular catchlights */}
        <group ref={eyesRef}>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * eyeX, 0.055, eyeZ]}>
              <mesh scale={[0.88, 1.08, 0.65]}>
                <sphereGeometry args={[isLumi ? 0.04 : 0.05, 16, 14]} />
                <meshPhysicalMaterial color="#121d18" roughness={0.08} clearcoat={1.0} />
              </mesh>
              <mesh position={[0.015, 0.018, 0.032]}>
                <sphereGeometry args={[isLumi ? 0.013 : 0.017, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
              <mesh position={[-0.014, -0.015, 0.028]}>
                <sphereGeometry args={[0.008, 6, 6]} />
                <meshBasicMaterial color="#e8f3ff" transparent opacity={0.85} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Sweet tiny smile arc + rosy blushes positioned proud of face curvature */}
        <mesh position={[0, -0.004, eyeZ + 0.024]} rotation={[0, 0, Math.PI * 1.1]}>
          <torusGeometry args={[0.042, 0.0085, 8, 16, Math.PI * 0.8]} />
          <meshBasicMaterial color="#3c2f2f" />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (eyeX + 0.068), -0.014, eyeZ - 0.02]} scale={[1.2, 0.72, 0.5]}>
            <sphereGeometry args={[0.04, 12, 10]} />
            <meshBasicMaterial color="#e89488" transparent opacity={0.52} />
          </mesh>
        ))}

        {/* Tapered expressive arms (Bloom & Sprout) */}
        {(isBloom || isSprout) && (
          <>
            <group ref={leftArmRef} position={[-0.31, -0.01, 0.06]}>
              <mesh position={[-0.06, -0.05, 0]} rotation={[0, 0, 0.45]}>
                <capsuleGeometry args={[0.058, 0.14, 8, 12]} />
                <meshStandardMaterial color={isBloom ? '#faf6ed' : '#3c8a64'} roughness={0.38} />
              </mesh>
            </group>
            <group ref={rightArmRef} position={[0.31, -0.01, 0.06]}>
              <mesh position={[0.06, -0.05, 0]} rotation={[0, 0, -0.45]}>
                <capsuleGeometry args={[0.058, 0.14, 8, 12]} />
                <meshStandardMaterial color={isBloom ? '#faf6ed' : '#3c8a64'} roughness={0.38} />
              </mesh>
            </group>
          </>
        )}
      </group>
    </group>
  );
}
