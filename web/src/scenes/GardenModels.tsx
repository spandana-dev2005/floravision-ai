import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GardenFlower } from '../app/store';
import {
  createButterflyWingGeometry,
  createGardenTerrainGeometry,
  createLeafGeometry,
  createPetalGeometry,
  createThinPetalGeometry,
} from './botanicalShapes';

/** Whisper-thin curved teardrop petals drifting gently (zero chunky polygons). */
export function FloatingPetals({
  count = 52,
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
  const petalGeo = useMemo(() => createThinPetalGeometry(0.22, 0.11), []);
  const lastBurstRef = useRef(burstNonce);
  const burstBoostRef = useRef(0);

  const seeds = useMemo(() => {
    const out: Array<{ angle: number; radius: number; y: number; speed: number; spin: number; scale: number; colorIdx: number }> = [];
    for (let i = 0; i < count; i++) {
      const f = i / Math.max(1, count);
      out.push({
        angle: i * 2.39996,
        radius: 1.05 + ((i * 0.77) % (spread * 0.54)),
        y: (f - 0.3) * 4.4,
        speed: 0.22 + (i % 7) * 0.055,
        spin: 0.55 + (i % 5) * 0.26,
        scale: 0.78 + (i % 4) * 0.22,
        colorIdx: i % 5,
      });
    }
    return out;
  }, [count, spread]);

  const colors = useMemo(
    () => [
      new THREE.Color('#c4b5fd'),
      new THREE.Color('#f4c4d8'),
      new THREE.Color('#d98982'),
      new THREE.Color('#faf6ed'),
      new THREE.Color('#e5b963'),
    ],
    [],
  );

  useFrame((state, delta) => {
    const inst = meshRef.current;
    if (!inst) return;
    if (burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = burstNonce;
      burstBoostRef.current = 1.65;
    }
    if (!paused) burstBoostRef.current = Math.max(0, burstBoostRef.current - delta * 1.1);

    const t = paused ? 0 : state.clock.elapsedTime;
    const boost = 1 + burstBoostRef.current;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const ang = s.angle + t * s.speed * 0.52;
      const rad = s.radius + Math.sin(t * s.speed + i) * 0.28 + burstBoostRef.current * 0.7;
      const yy = ((s.y - t * s.speed * 0.28 * boost + 4.8) % 5.0) - 0.8;
      dummy.position.set(Math.cos(ang) * rad, yy, Math.sin(ang) * rad);
      dummy.rotation.set(t * s.spin + i * 0.4, t * s.spin * 0.65, Math.sin(t + i) * 0.8);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, colors[s.colorIdx]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[petalGeo, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.42} metalness={0.04} transparent opacity={0.92} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/** Graceful butterflies using sculpted double-scalloped wing shapes. */
export function ButterflySwarm({
  count = 5,
  paused = false,
  burstNonce = 0,
}: {
  count?: number;
  paused?: boolean;
  burstNonce?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const wingGeo = useMemo(() => createButterflyWingGeometry(), []);
  const lastBurstRef = useRef(burstNonce);
  const boostRef = useRef(0);

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    if (burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = burstNonce;
      boostRef.current = 1.9;
    }
    if (paused) return;
    boostRef.current = Math.max(0, boostRef.current - delta * 0.85);
    const t = state.clock.elapsedTime;
    const speedMult = 1 + boostRef.current * 0.85;

    grp.children.forEach((child, idx) => {
      const phase = idx * 1.45 + t * (0.58 + idx * 0.08) * speedMult;
      const r = 1.35 + (idx % 3) * 0.62 + boostRef.current * 0.45;
      child.position.set(
        Math.sin(phase) * r,
        1.15 + Math.sin(phase * 2.15) * 0.42 + boostRef.current * 0.45,
        Math.cos(phase * 0.82) * r,
      );
      child.rotation.y = Math.atan2(Math.cos(phase) * r, -Math.sin(phase * 0.82) * r * 0.82);
      const wingFlap = Math.sin(t * 14 + idx * 2.2) * 0.82;
      if (child.children[0]) child.children[0].rotation.y = wingFlap;
      if (child.children[1]) child.children[1].rotation.y = -wingFlap;
    });
  });

  const palette = ['#c4b5fd', '#f5d78e', '#f2b5c8', '#9fd7bc', '#faf6ed'];
  return (
    <group ref={groupRef}>
      {Array.from({ length: count }).map((_, idx) => (
        <group key={idx} scale={0.42}>
          <mesh geometry={wingGeo}>
            <meshStandardMaterial color={palette[idx % palette.length]} emissive={palette[idx % palette.length]} emissiveIntensity={0.45} side={THREE.DoubleSide} transparent opacity={0.92} />
          </mesh>
          <mesh geometry={wingGeo} scale={[-1, 1, 1]}>
            <meshStandardMaterial color={palette[idx % palette.length]} emissive={palette[idx % palette.length]} emissiveIntensity={0.45} side={THREE.DoubleSide} transparent opacity={0.92} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.04, 0.34, 4, 8]} />
            <meshStandardMaterial color="#3c3024" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Instanced lush grass blades gently framing the terrain. */
function GrassTufts({ count = 90, paused = false }: { count?: number; paused?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const leafGeo = useMemo(() => createLeafGeometry(0.32, 0.065), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const blades = useMemo(() => {
    const out: Array<{ x: number; z: number; rotY: number; scale: number; tint: THREE.Color }> = [];
    const greens = [new THREE.Color('#2c6b4d'), new THREE.Color('#3f8a66'), new THREE.Color('#66a382')];
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const r = 1.6 + ((i * 0.57) % 1.85);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x + 1.35, z + 0.45) < 1.15) continue; // skip pond
      out.push({ x, z, rotY: a, scale: 0.75 + (i % 5) * 0.16, tint: greens[i % greens.length] });
    }
    return out;
  }, [count]);

  useFrame((state) => {
    const inst = ref.current;
    if (!inst) return;
    const t = paused ? 0 : state.clock.elapsedTime;
    blades.forEach((b, i) => {
      dummy.position.set(b.x, 0.02, b.z);
      dummy.rotation.set(0.18 + Math.sin(t * 1.4 + i) * 0.09, b.rotY, Math.cos(t * 1.1 + i) * 0.08);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, b.tint);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[leafGeo, undefined, blades.length]}><meshStandardMaterial roughness={0.78} side={THREE.DoubleSide} /></instancedMesh>;
}

/** Tiny warm glowing fireflies gently bobbing around lantern & pond. */
export function FireflyDots({ count = 16, paused = false }: { count?: number; paused?: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pts = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: i * 1.9,
        radius: 0.9 + (i % 5) * 0.55,
        y: 0.45 + (i % 4) * 0.42,
        speed: 0.45 + (i % 5) * 0.12,
      })),
    [count],
  );

  useFrame((state) => {
    const inst = meshRef.current;
    if (!inst) return;
    const t = paused ? 0 : state.clock.elapsedTime;
    pts.forEach((p, i) => {
      const a = p.angle + t * p.speed * 0.35;
      dummy.position.set(
        Math.cos(a) * p.radius,
        p.y + Math.sin(t * 2.1 + i) * 0.16,
        Math.sin(a) * p.radius,
      );
      dummy.scale.setScalar(0.65 + Math.sin(t * 3.5 + i * 2) * 0.3);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[0.032, 8, 8]} />
      <meshBasicMaterial color="#fef0c7" transparent opacity={0.85} />
    </instancedMesh>
  );
}

/** Rich organic miniature botanical island with rolling moss, curved path, pond, shrubs, and stone lantern. */
export function GardenIsland({ paused = false }: { paused?: boolean }) {
  const terrainGeo = useMemo(() => createGardenTerrainGeometry(3.75), []);

  const pathStones = useMemo(
    () => [
      [0.15, 0.055, 2.35, 0.25],
      [0.25, 0.06, 1.82, 0.22],
      [0.32, 0.065, 1.32, 0.26],
      [0.1, 0.065, 0.85, 0.21],
      [-0.2, 0.06, 0.35, 0.24],
      [-0.1, 0.055, -0.18, 0.2],
      [0.35, 0.05, -0.68, 0.23],
      [0.82, 0.05, -1.1, 0.21],
    ],
    [],
  );

  return (
    <group position={[0, -0.22, 0]}>
      {/* Sculpted rolling mossy terrain */}
      <mesh geometry={terrainGeo} receiveShadow position={[0, 0.08, 0]}>
        <meshStandardMaterial color="#4c8465" roughness={0.88} />
      </mesh>
      {/* Tiered warm soil & cliff base */}
      <mesh position={[0, -0.32, 0]}>
        <cylinderGeometry args={[3.45, 2.05, 0.62, 42]} />
        <meshStandardMaterial color="#7d6c5a" roughness={0.94} />
      </mesh>
      <mesh position={[0, -0.82, 0]}>
        <coneGeometry args={[2.0, 0.78, 28]} />
        <meshStandardMaterial color="#594c3f" roughness={0.96} />
      </mesh>

      {/* Curved warm cobblestone garden path embedded gently into the moss */}
      {pathStones.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y + 0.145, z]} scale={[1.15, 0.2, 0.85]} receiveShadow>
          <sphereGeometry args={[r, 16, 10]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#e3d9c5' : '#d5c9b2'} roughness={0.92} />
        </mesh>
      ))}

      {/* Winding reflective lily pond + mossy bank pebbles */}
      <group position={[-1.35, 0.22, -0.45]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <circleGeometry args={[0.98, 36]} />
          <meshPhysicalMaterial color="#5ca6b8" roughness={0.14} metalness={0.18} clearcoat={0.9} />
        </mesh>
        {[0, 0.7, 1.5, 2.3, 3.1, 3.9, 4.7, 5.4].map((ang, i) => (
          <mesh key={i} position={[Math.cos(ang) * 0.98, 0.04, Math.sin(ang) * 0.98]} scale={[1.15, 0.6, 0.9]}>
            <sphereGeometry args={[0.14 + (i % 3) * 0.03, 12, 10]} />
            <meshStandardMaterial color="#d4cbb8" roughness={0.88} />
          </mesh>
        ))}
        {/* Lily pads */}
        <mesh rotation={[-Math.PI / 2, 0, 0.4]} position={[-0.28, 0.015, 0.22]}>
          <circleGeometry args={[0.25, 20, 0.22, Math.PI * 1.8]} />
          <meshStandardMaterial color="#215c41" roughness={0.62} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 2.2]} position={[0.32, 0.015, -0.18]}>
          <circleGeometry args={[0.2, 18, 0.22, Math.PI * 1.8]} />
          <meshStandardMaterial color="#2d7150" roughness={0.62} />
        </mesh>
        {/* Tiny floating pond blossom */}
        <mesh position={[-0.26, 0.06, 0.2]}>
          <sphereGeometry args={[0.08, 12, 10]} />
          <meshStandardMaterial color="#f2c4d4" emissive="#d98982" emissiveIntensity={0.25} />
        </mesh>
      </group>

      {/* Framing miniature blossom trees / shrubs tucked softly to the outer edges */}
      <group position={[-2.75, 0.22, -1.95]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 1.24, 10]} />
          <meshStandardMaterial color="#5b4636" roughness={0.92} />
        </mesh>
        <mesh position={[0, 1.38, 0]} castShadow>
          <sphereGeometry args={[0.62, 22, 18]} />
          <meshStandardMaterial color="#f0c8d9" roughness={0.74} />
        </mesh>
        <mesh position={[-0.4, 1.15, 0.22]} castShadow>
          <sphereGeometry args={[0.42, 18, 14]} />
          <meshStandardMaterial color="#e5b1ca" roughness={0.74} />
        </mesh>
        <mesh position={[0.38, 1.18, -0.18]} castShadow>
          <sphereGeometry args={[0.44, 18, 14]} />
          <meshStandardMaterial color="#cbb9f8" roughness={0.74} />
        </mesh>
        <mesh position={[0.05, 1.72, 0.1]} castShadow>
          <sphereGeometry args={[0.36, 16, 14]} />
          <meshStandardMaterial color="#f7dce7" roughness={0.72} />
        </mesh>
      </group>

      <group position={[2.68, 0.22, -1.62]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.1, 0.84, 10]} />
          <meshStandardMaterial color="#5b4636" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.96, 0]} castShadow>
          <sphereGeometry args={[0.5, 20, 16]} />
          <meshStandardMaterial color="#2a684c" roughness={0.78} />
        </mesh>
        <mesh position={[0.28, 0.8, 0.2]} castShadow>
          <sphereGeometry args={[0.34, 16, 12]} />
          <meshStandardMaterial color="#3c8663" roughness={0.78} />
        </mesh>
        <mesh position={[-0.22, 1.24, -0.05]} castShadow>
          <sphereGeometry args={[0.32, 16, 12]} />
          <meshStandardMaterial color="#4e9974" roughness={0.76} />
        </mesh>
      </group>

      {/* Traditional carved warm garden lantern */}
      <group position={[1.95, 0.24, 0.18]}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.09, 0.64, 8]} />
          <meshStandardMaterial color="#b7aa97" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[0.24, 0.26, 0.24]} />
          <meshStandardMaterial color="#fef0c7" emissive="#e5b963" emissiveIntensity={1.1} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.92, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.28, 0.22, 4]} />
          <meshStandardMaterial color="#7d7263" roughness={0.88} />
        </mesh>
        <pointLight position={[0, 0.74, 0]} intensity={1.15} distance={4.8} color="#f5cc78" />
      </group>

      <GrassTufts count={105} paused={paused} />
    </group>
  );
}

/** Interactive sculpted flower with curved extruded petals and swaying leaves. */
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
  const headRef = useRef<THREE.Group>(null);
  const petalGeo = useMemo(() => createPetalGeometry(0.32, 0.15), []);
  const leafGeo = useMemo(() => createLeafGeometry(0.32, 0.13), []);

  useFrame((state) => {
    if (paused || !headRef.current) return;
    const t = state.clock.elapsedTime;
    headRef.current.rotation.z = Math.sin(t * 1.55 + flower.x * 2) * 0.075;
    headRef.current.rotation.x = Math.cos(t * 1.25 + flower.z * 2) * 0.055;
  });

  const stemH = 0.52 + flower.bloomProgress * 0.44;
  const petalCount = flower.species === 'tulip' ? 5 : flower.species === 'fern' ? 8 : 6;

  return (
    <group
      position={[flower.x, 0.08, flower.z]}
      scale={flower.scale}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.36, 0.44, 32]} />
          <meshBasicMaterial color="#e5b963" transparent opacity={0.88} />
        </mesh>
      )}
      <mesh position={[0, stemH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.028, 0.042, stemH, 10]} />
        <meshStandardMaterial color="#1c543f" roughness={0.58} />
      </mesh>
      <mesh geometry={leafGeo} position={[-0.02, stemH * 0.36, 0]} rotation={[0.25, 0.1, 1.0]}>
        <meshStandardMaterial color="#3c8663" roughness={0.52} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={leafGeo} position={[0.02, stemH * 0.28, 0]} rotation={[-0.2, -0.1, -1.0]}>
        <meshStandardMaterial color="#66a382" roughness={0.52} side={THREE.DoubleSide} />
      </mesh>
      <group ref={headRef} position={[0, stemH + 0.02, 0]}>
        {Array.from({ length: petalCount }).map((_, i) => {
          const ang = (i * Math.PI * 2) / petalCount;
          const openTilt = flower.species === 'tulip' ? 0.52 : 0.76 + flower.bloomProgress * 0.56;
          return (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh
                geometry={petalGeo}
                rotation={[openTilt, 0, 0]}
                scale={0.62 + flower.bloomProgress * 0.52}
                castShadow
              >
                <meshPhysicalMaterial
                  color={flower.hue}
                  roughness={0.32}
                  clearcoat={0.24}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.05, 0]}>
          <sphereGeometry args={[0.085 * flower.bloomProgress + 0.035, 16, 12]} />
          <meshStandardMaterial color="#f5d78e" emissive="#e5b963" emissiveIntensity={0.45} roughness={0.28} />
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
  const outerGeo = useMemo(() => createPetalGeometry(1.18, 0.46), []);
  const innerGeo = useMemo(() => createPetalGeometry(0.86, 0.34), []);

  useFrame((state) => {
    const grp = groupRef.current;
    const petals = petalsRef.current;
    const seed = seedRef.current;
    if (!grp || !petals || !seed) return;

    const p = Math.max(0, Math.min(1, progressRef.current));
    const bloom = Math.min(1, Math.max(0.2, p * 1.45 + 0.45));
    const t = paused ? 0 : state.clock.elapsedTime;

    grp.rotation.y += ((pointerRef.current.x * 0.4 + Math.sin(t * 0.3) * 0.18) - grp.rotation.y) * 0.05;
    grp.rotation.x += ((pointerRef.current.y * 0.18) - grp.rotation.x) * 0.05;

    const sScale = 1.0 - bloom * 0.25;
    seed.scale.setScalar(Math.max(0.4, sScale));
    seed.position.y = Math.sin(t * 1.8) * 0.04;

    petals.children.forEach((petalGroup, idx) => {
      const layer = idx < 6 ? 0 : 1;
      const baseAngle = ((idx % 6) * Math.PI * 2) / 6 + layer * (Math.PI / 6);
      const tilt = layer === 0 ? 0.62 + bloom * 0.72 : 0.42 + bloom * 0.5;
      petalGroup.rotation.set(0, baseAngle, 0);
      const innerMesh = petalGroup.children[0];
      if (innerMesh) {
        innerMesh.rotation.set(tilt + Math.sin(t * 1.15 + idx) * 0.035, 0, 0);
        innerMesh.scale.setScalar(0.55 + bloom * 0.5);
      }
    });
  });

  return (
    <group ref={groupRef} position={[0.72, 1.18, -0.1]}>
      <mesh ref={seedRef}>
        <sphereGeometry args={[0.26, 28, 24]} />
        <meshStandardMaterial color="#fef0c7" emissive="#e5b963" emissiveIntensity={1.2} roughness={0.16} />
      </mesh>
      <pointLight position={[0, 0.25, 0.35]} intensity={1.9} distance={7} color="#f5d287" />
      <group ref={petalsRef}>
        {Array.from({ length: 12 }).map((_, i) => (
          <group key={i}>
            <mesh geometry={i < 6 ? outerGeo : innerGeo} castShadow>
              <meshPhysicalMaterial
                color={i < 6 ? '#c4b5fd' : '#faf6ed'}
                emissive={i < 6 ? '#6d28d9' : '#e5b963'}
                emissiveIntensity={i < 6 ? 0.26 : 0.16}
                roughness={0.28}
                clearcoat={0.35}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
