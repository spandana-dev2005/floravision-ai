import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GardenFlower } from '../app/store';

/** Instanced floating botanical petals — zero per-petal React re-renders. */
export function FloatingPetals({
  count = 80,
  spread = 8,
  paused = false,
  burstNonce = 0,
}: {
  count?: number;
  spread?: number;
  paused?: boolean;
  burstNonce?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastBurstRef = useRef(burstNonce);
  const burstBoostRef = useRef(0);

  const seeds = useMemo(() => {
    const out: Array<{
      angle: number;
      radius: number;
      y: number;
      speed: number;
      spin: number;
      scale: number;
      colorIdx: number;
    }> = [];
    for (let i = 0; i < count; i++) {
      // Deterministic golden-ratio spiral layout
      const f = i / Math.max(1, count);
      out.push({
        angle: i * 2.39996,
        radius: 0.9 + ((i * 0.73) % (spread * 0.55)),
        y: (f - 0.35) * 4.5,
        speed: 0.25 + (i % 7) * 0.06,
        spin: 0.6 + (i % 5) * 0.32,
        scale: 0.065 + (i % 4) * 0.022,
        colorIdx: i % 5,
      });
    }
    return out;
  }, [count, spread]);

  const colors = useMemo(
    () => [
      new THREE.Color('#c4b5fd'),
      new THREE.Color('#f7c6d9'),
      new THREE.Color('#ea8272'),
      new THREE.Color('#a7d7be'),
      new THREE.Color('#f4d58d'),
    ],
    [],
  );

  useFrame((state, delta) => {
    const inst = meshRef.current;
    if (!inst) return;
    if (burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = burstNonce;
      burstBoostRef.current = 1.6;
    }
    if (!paused) {
      burstBoostRef.current = Math.max(0, burstBoostRef.current - delta * 1.1);
    }

    const t = paused ? 0 : state.clock.elapsedTime;
    const boost = 1 + burstBoostRef.current;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const ang = s.angle + t * s.speed * 0.6;
      const rad = s.radius + Math.sin(t * s.speed + i) * 0.3 + burstBoostRef.current * 0.75;
      const yy = ((s.y + t * s.speed * 0.45 * boost + 2.5) % 5.2) - 1.2;
      dummy.position.set(Math.cos(ang) * rad, yy, Math.sin(ang) * rad);
      dummy.rotation.set(t * s.spin + i, t * s.spin * 0.7, i * 0.5);
      dummy.scale.set(s.scale * 1.3, s.scale * 0.25, s.scale * 0.8);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, colors[s.colorIdx]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 14, 10]} />
      <meshStandardMaterial roughness={0.4} metalness={0.04} transparent opacity={0.88} />
    </instancedMesh>
  );
}

/** Graceful luminous butterflies fluttering along organic figure-8 curves. */
export function ButterflySwarm({
  count = 4,
  paused = false,
  burstNonce = 0,
}: {
  count?: number;
  paused?: boolean;
  burstNonce?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const lastBurstRef = useRef(burstNonce);
  const boostRef = useRef(0);

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    if (burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = burstNonce;
      boostRef.current = 1.8;
    }
    if (paused) return;
    boostRef.current = Math.max(0, boostRef.current - delta * 0.9);
    const t = state.clock.elapsedTime;
    const speedMult = 1 + boostRef.current * 0.85;

    grp.children.forEach((child, idx) => {
      const phase = idx * 1.7 + t * (0.65 + idx * 0.1) * speedMult;
      const r = 1.55 + (idx % 3) * 0.55 + boostRef.current * 0.4;
      child.position.set(
        Math.sin(phase) * r,
        1.25 + Math.sin(phase * 2.1) * 0.45 + boostRef.current * 0.5,
        Math.cos(phase * 0.8) * r,
      );
      child.rotation.y = Math.atan2(Math.cos(phase) * r, -Math.sin(phase * 0.8) * r * 0.8);
      const wingFlap = Math.sin(t * 14 + idx * 2) * 0.7;
      if (child.children[0]) child.children[0].rotation.z = wingFlap;
      if (child.children[1]) child.children[1].rotation.z = -wingFlap;
    });
  });

  const palette = ['#c4b5fd', '#f4d58d', '#f2b5d4', '#a7d7be'];
  return (
    <group ref={groupRef}>
      {Array.from({ length: count }).map((_, idx) => (
        <group key={idx} scale={0.9}>
          <mesh position={[-0.09, 0, 0]} rotation={[0.3, 0, 0.2]}>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color={palette[idx % palette.length]} emissive={palette[idx % palette.length]} emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[0.09, 0, 0]} rotation={[0.3, 0, -0.2]}>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color={palette[idx % palette.length]} emissive={palette[idx % palette.length]} emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Miniature floating botanical garden island. */
export function GardenIsland() {
  return (
    <group position={[0, -0.22, 0]}>
      {/* Mossy top disk */}
      <mesh receiveShadow position={[0, 0.14, 0]}>
        <cylinderGeometry args={[3.45, 3.2, 0.34, 48]} />
        <meshStandardMaterial color="#87b398" roughness={0.86} />
      </mesh>
      {/* Cream earth underside */}
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[3.18, 1.85, 0.56, 36]} />
        <meshStandardMaterial color="#b8a58d" roughness={0.94} />
      </mesh>
      <mesh position={[0, -0.68, 0]}>
        <coneGeometry args={[1.82, 0.72, 24]} />
        <meshStandardMaterial color="#9e8c76" roughness={0.96} />
      </mesh>
      {/* Decorative stepping pebbles */}
      {[
        [-0.35, 0.32, 0.9, 0.24],
        [0.15, 0.32, 1.35, 0.19],
        [-2.2, 0.32, -0.45, 0.28],
        [2.05, 0.32, 0.65, 0.22],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1.2, 0.42, 0.95]} receiveShadow>
          <sphereGeometry args={[r, 14, 10]} />
          <meshStandardMaterial color="#e8e0cf" roughness={0.88} />
        </mesh>
      ))}
      {/* Shallow reflective lily pond + stone rim */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.4, 0.312, -0.35]}>
        <ringGeometry args={[0.84, 0.92, 32]} />
        <meshStandardMaterial color="#e8e0cf" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.4, 0.315, -0.35]}>
        <circleGeometry args={[0.85, 32]} />
        <meshStandardMaterial color="#98c5d0" roughness={0.18} metalness={0.15} />
      </mesh>
      {/* Lily pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.25, 0.325, -0.25]}>
        <circleGeometry args={[0.24, 18, 0.2, Math.PI * 1.82]} />
        <meshStandardMaterial color="#2f7053" roughness={0.65} />
      </mesh>
      {/* Warm golden garden lantern */}
      <group position={[2.25, 0.3, -1.05]}>
        <mesh position={[0, 0.38, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.05, 0.76, 10]} />
          <meshStandardMaterial color="#4e4033" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.82, 0]}>
          <sphereGeometry args={[0.14, 16, 12]} />
          <meshStandardMaterial color="#fef0c7" emissive="#e6b85c" emissiveIntensity={0.9} roughness={0.2} />
        </mesh>
        <pointLight position={[0, 0.82, 0]} intensity={0.65} distance={4} color="#f7d384" />
      </group>
    </group>
  );
}

/** Interactive procedural flower sitting on the garden island. */
export function GardenFlowerMesh({
  flower,
  selected,
  paused = false,
  onSelect,
}: {
  flower: GardenFlower;
  selected: boolean;
  paused?: boolean;
  onSelect: () => void;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (paused || !headRef.current) return;
    const t = state.clock.elapsedTime;
    headRef.current.rotation.z = Math.sin(t * 1.6 + flower.x * 2) * 0.08;
    headRef.current.rotation.x = Math.cos(t * 1.3 + flower.z * 2) * 0.06;
  });

  const stemH = 0.55 + flower.bloomProgress * 0.45;
  const petalCount = flower.species === 'tulip' ? 5 : flower.species === 'fern' ? 8 : 6;

  return (
    <group
      ref={grpRef}
      position={[flower.x, 0.05, flower.z]}
      scale={flower.scale}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Selection halo ring */}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.36, 0.44, 32]} />
          <meshBasicMaterial color="#5b21b6" transparent opacity={0.78} />
        </mesh>
      )}
      {/* Stem */}
      <mesh position={[0, stemH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.045, stemH, 10]} />
        <meshStandardMaterial color="#1e5d46" roughness={0.6} />
      </mesh>
      {/* Leaf pair */}
      <mesh position={[-0.14, stemH * 0.45, 0]} rotation={[0.1, 0, 0.9]} scale={[1.15, 0.25, 0.5]}>
        <sphereGeometry args={[0.14, 12, 10]} />
        <meshStandardMaterial color="#4f8f6f" roughness={0.55} />
      </mesh>
      <mesh position={[0.14, stemH * 0.35, 0]} rotation={[-0.1, 0, -0.9]} scale={[1.15, 0.25, 0.5]}>
        <sphereGeometry args={[0.13, 12, 10]} />
        <meshStandardMaterial color="#76a88d" roughness={0.55} />
      </mesh>
      {/* Blossom head */}
      <group ref={headRef} position={[0, stemH + 0.04, 0]}>
        {Array.from({ length: petalCount }).map((_, i) => {
          const ang = (i * Math.PI * 2) / petalCount;
          const tilt = flower.species === 'tulip' ? 0.45 : 0.95 - (1 - flower.bloomProgress) * 0.45;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.16 * flower.bloomProgress, 0.06, Math.sin(ang) * 0.16 * flower.bloomProgress]}
              rotation={[0, -ang, tilt]}
              scale={[1.15 * flower.bloomProgress, 0.35, 0.65 * flower.bloomProgress]}
              castShadow
            >
              <sphereGeometry args={[0.2, 14, 12]} />
              <meshStandardMaterial color={flower.hue} roughness={0.38} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.09, 0]}>
          <sphereGeometry args={[0.11 * flower.bloomProgress + 0.04, 14, 12]} />
          <meshStandardMaterial color="#e6b85c" emissive="#c9922c" emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** Hero seed-to-flower centerpiece for the Landing Page Awakening scene. */
export function AwakeningBloom({
  progressRef,
  pointerRef,
  paused = false,
}: {
  progressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  paused?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const petalsRef = useRef<THREE.Group>(null);
  const seedRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const grp = groupRef.current;
    const petals = petalsRef.current;
    const seed = seedRef.current;
    if (!grp || !petals || !seed) return;

    const p = Math.max(0, Math.min(1, progressRef.current));
    // Smooth bloom curve: starts as glowing seed, opens into full 12-petal flower
    const bloom = Math.min(1, Math.max(0.08, p * 1.35 + 0.28));
    const t = paused ? 0 : state.clock.elapsedTime;

    grp.rotation.y += ((pointerRef.current.x * 0.45 + Math.sin(t * 0.35) * 0.2) - grp.rotation.y) * 0.06;
    grp.rotation.x += ((pointerRef.current.y * 0.25) - grp.rotation.x) * 0.06;

    const sScale = 1 - bloom * 0.42;
    seed.scale.setScalar(Math.max(0.32, sScale));
    seed.position.y = Math.sin(t * 1.8) * 0.04;

    petals.children.forEach((petal, idx) => {
      const layer = idx < 6 ? 0 : 1;
      const baseAngle = ((idx % 6) * Math.PI * 2) / 6 + layer * (Math.PI / 6);
      const openTilt = layer === 0 ? 0.32 + bloom * 0.85 : 0.18 + bloom * 0.58;
      petal.rotation.set(0, -baseAngle, openTilt + Math.sin(t * 1.2 + idx) * 0.04);
      const rad = (0.14 + bloom * (layer === 0 ? 0.34 : 0.2));
      petal.position.set(Math.cos(baseAngle) * rad, 0.04 + layer * 0.08, Math.sin(baseAngle) * rad);
      const sc = 0.25 + bloom * (layer === 0 ? 0.85 : 0.65);
      petal.scale.set(sc * 1.35, sc * 0.22, sc * 0.7);
    });
  });

  return (
    <group ref={groupRef} position={[0, 0.95, 0]}>
      <mesh ref={seedRef}>
        <sphereGeometry args={[0.38, 28, 24]} />
        <meshStandardMaterial color="#f5d78e" emissive="#d9a441" emissiveIntensity={0.75} roughness={0.22} />
      </mesh>
      <group ref={petalsRef}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i} castShadow>
            <sphereGeometry args={[0.42, 18, 14]} />
            <meshStandardMaterial
              color={i < 6 ? '#c4b5fd' : '#fcfbf7'}
              emissive={i < 6 ? '#7c3aed' : '#e6b85c'}
              emissiveIntensity={i < 6 ? 0.18 : 0.08}
              roughness={0.32}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
