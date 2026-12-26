import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createButterflyWingGeometry,
  createPetalGeometry,
} from '../scenes/botanicalShapes';
import { BotanicalStaticFallback, WebGLErrorBoundary } from '../components/WebGLErrorBoundary';
import { isWebGLAvailable } from '../components/webglSupport';

interface FingerConfig {
  name: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  spreadZ: number;
  lengths: [number, number, number];
  radius: number;
  hue: string;
}

/** Refined anatomical proportions (slimmer tapered phalanges, natural spread). */
const FINGERS: FingerConfig[] = [
  { name: 'Thumb', baseX: -0.62, baseY: -0.2, baseZ: 0.14, spreadZ: 0.72, lengths: [0.42, 0.34, 0.24], radius: 0.052, hue: '#22d3ee' },
  { name: 'Index', baseX: -0.35, baseY: 0.56, baseZ: 0.03, spreadZ: 0.14, lengths: [0.5, 0.35, 0.24], radius: 0.044, hue: '#818cf8' },
  { name: 'Middle', baseX: -0.07, baseY: 0.63, baseZ: 0.0, spreadZ: 0.01, lengths: [0.56, 0.4, 0.27], radius: 0.046, hue: '#c4b5fd' },
  { name: 'Ring', baseX: 0.22, baseY: 0.57, baseZ: -0.01, spreadZ: -0.1, lengths: [0.51, 0.36, 0.24], radius: 0.042, hue: '#f472b6' },
  { name: 'Pinky', baseX: 0.47, baseY: 0.42, baseZ: -0.02, spreadZ: -0.22, lengths: [0.39, 0.28, 0.2], radius: 0.036, hue: '#34d399' },
];

function createSlimPalmGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.3, -0.78);
  s.quadraticCurveTo(-0.56, -0.42, -0.62, -0.08);
  s.quadraticCurveTo(-0.58, 0.34, -0.4, 0.56);
  s.quadraticCurveTo(-0.08, 0.68, 0.24, 0.59);
  s.quadraticCurveTo(0.49, 0.49, 0.5, 0.32);
  s.quadraticCurveTo(0.46, -0.32, 0.25, -0.78);
  s.quadraticCurveTo(-0.03, -0.89, -0.3, -0.78);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 5,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}

/** Glowing energy conduit connecting palm landmarks with a travelling signal pulse. */
function EnergyConduit({
  a,
  b,
  color,
  phase,
  paused,
}: {
  a: [number, number, number];
  b: [number, number, number];
  color: string;
  phase: number;
  paused: boolean;
}) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const { va, vb, pos, quat, len } = useMemo(() => {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(end, start);
    const length = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return { va: start, vb: end, pos: [mid.x, mid.y, mid.z] as [number, number, number], quat: q, len: length };
  }, [a, b]);

  useFrame((state) => {
    if (!pulseRef.current) return;
    const t = paused ? 0.45 : (state.clock.elapsedTime * 0.65 + phase) % 1;
    pulseRef.current.position.lerpVectors(va, vb, t);
  });

  return (
    <group>
      <mesh position={pos} quaternion={quat}>
        <cylinderGeometry args={[0.008, 0.008, len, 6]} />
        <meshBasicMaterial color={color} transparent opacity={0.55} />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.02, 8, 8]} />
        <meshBasicMaterial color="#ecfeff" transparent opacity={0.92} />
      </mesh>
    </group>
  );
}

function BoneSegment({ a, b, color }: { a: [number, number, number]; b: [number, number, number]; color: string }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const length = dir.length();
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { pos: [mid.x, mid.y, mid.z] as [number, number, number], quat: q, len: length };
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[0.007, 0.007, len, 6]} />
      <meshBasicMaterial color={color} transparent opacity={0.42} />
    </mesh>
  );
}

function ArticulatedFinger({
  cfg,
  phaseOffset,
  scrollRef,
  paused,
  petalGeo,
}: {
  cfg: FingerConfig;
  phaseOffset: number;
  scrollRef: React.MutableRefObject<number>;
  paused: boolean;
  petalGeo: THREE.ExtrudeGeometry;
}) {
  const j1Ref = useRef<THREE.Group>(null);
  const j2Ref = useRef<THREE.Group>(null);
  const j3Ref = useRef<THREE.Group>(null);
  const blossomRef = useRef<THREE.Group>(null);
  const [l1, l2, l3] = cfg.lengths;

  useFrame((state) => {
    const t = paused ? 0 : state.clock.elapsedTime;
    const p = scrollRef.current;
    const wave = Math.sin(t * 0.85 + phaseOffset) * 0.08 + 0.09;
    const curl = Math.max(0.03, Math.min(0.5, wave + Math.sin(p * Math.PI) * 0.22));

    if (j1Ref.current) j1Ref.current.rotation.x = curl * 0.62;
    if (j2Ref.current) j2Ref.current.rotation.x = curl * 0.82;
    if (j3Ref.current) j3Ref.current.rotation.x = curl * 0.62;
    if (blossomRef.current) {
      const bloomScale = 0.72 + (1 - curl) * 0.3;
      blossomRef.current.scale.setScalar(bloomScale);
      blossomRef.current.rotation.z = t * 0.22 + phaseOffset;
    }
  });

  const isThumb = cfg.name === 'Thumb';

  return (
    <group position={[cfg.baseX, cfg.baseY, cfg.baseZ]} rotation={[0, isThumb ? 0.24 : 0, cfg.spreadZ]}>
      {/* MCP holographic landmark node */}
      <mesh>
        <sphereGeometry args={[cfg.radius * 0.92, 16, 14]} />
        <meshStandardMaterial color="#e0f2fe" emissive={cfg.hue} emissiveIntensity={0.85} roughness={0.18} />
      </mesh>
      <group ref={j1Ref}>
        <mesh position={[0, l1 / 2, 0]}>
          <cylinderGeometry args={[cfg.radius * 0.62, cfg.radius * 0.78, l1, 14]} />
          <meshPhysicalMaterial
            color="#0f172a"
            emissive={cfg.hue}
            emissiveIntensity={0.2}
            roughness={0.18}
            metalness={0.62}
            clearcoat={0.7}
            transparent
            opacity={0.72}
          />
        </mesh>
        {/* Inner glowing skeletal core */}
        <mesh position={[0, l1 / 2, 0]}>
          <cylinderGeometry args={[0.008, 0.008, l1, 6]} />
          <meshBasicMaterial color={cfg.hue} transparent opacity={0.7} />
        </mesh>
        {/* PIP */}
        <group position={[0, l1, 0]}>
          <mesh>
            <sphereGeometry args={[cfg.radius * 0.82, 14, 12]} />
            <meshStandardMaterial color="#f8fafc" emissive={cfg.hue} emissiveIntensity={0.9} roughness={0.15} />
          </mesh>
          <group ref={j2Ref}>
            <mesh position={[0, l2 / 2, 0]}>
              <cylinderGeometry args={[cfg.radius * 0.54, cfg.radius * 0.62, l2, 14]} />
              <meshPhysicalMaterial
                color="#0f172a"
                emissive={cfg.hue}
                emissiveIntensity={0.18}
                roughness={0.18}
                metalness={0.62}
                transparent
                opacity={0.78}
              />
            </mesh>
            <mesh position={[0, l2 / 2, 0]}>
              <cylinderGeometry args={[0.007, 0.007, l2, 6]} />
              <meshBasicMaterial color={cfg.hue} transparent opacity={0.75} />
            </mesh>
            {/* DIP */}
            <group position={[0, l2, 0]}>
              <mesh>
                <sphereGeometry args={[cfg.radius * 0.74, 12, 10]} />
                <meshStandardMaterial color="#f8fafc" emissive={cfg.hue} emissiveIntensity={0.95} roughness={0.14} />
              </mesh>
              <group ref={j3Ref}>
                <mesh position={[0, l3 / 2, 0]}>
                  <cylinderGeometry args={[cfg.radius * 0.42, cfg.radius * 0.54, l3, 12]} />
                  <meshPhysicalMaterial
                    color="#1e293b"
                    emissive={cfg.hue}
                    emissiveIntensity={0.22}
                    roughness={0.16}
                    metalness={0.55}
                    transparent
                    opacity={0.8}
                  />
                </mesh>
                {/* Fingertip glowing sensor + delicate translucent 6-petal flower */}
                <group position={[0, l3, 0]}>
                  <mesh>
                    <sphereGeometry args={[cfg.radius * 0.85, 16, 14]} />
                    <meshStandardMaterial color="#ecfeff" emissive={cfg.hue} emissiveIntensity={1.4} roughness={0.1} />
                  </mesh>
                  <group ref={blossomRef} position={[0, 0.04, 0.08]} rotation={[0.1, 0, 0]}>
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <group key={i} rotation={[0, 0, (i * Math.PI) / 3]}>
                        <mesh geometry={petalGeo} rotation={[-0.26, 0, 0]} scale={0.33}>
                          <meshPhysicalMaterial
                            color={cfg.hue}
                            emissive={cfg.hue}
                            emissiveIntensity={0.48}
                            roughness={0.18}
                            clearcoat={0.75}
                            transparent
                            opacity={0.84}
                            side={THREE.DoubleSide}
                          />
                        </mesh>
                      </group>
                    ))}
                    <mesh position={[0, 0, 0.025]}>
                      <sphereGeometry args={[0.042, 12, 10]} />
                      <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={1.1} roughness={0.2} />
                    </mesh>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

function AmbientParticles({ count = 84, paused = false }: { count?: number; paused?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: i * 2.39996,
        radius: 1.65 + ((i * 0.57) % 3.4),
        y: ((i * 0.37) % 4.6) - 2.3,
        speed: 0.1 + (i % 6) * 0.026,
        scale: 0.012 + (i % 4) * 0.007,
        color: new THREE.Color(i % 3 === 0 ? '#22d3ee' : i % 3 === 1 ? '#818cf8' : '#c4b5fd'),
      })),
    [count],
  );

  useFrame((state) => {
    const inst = ref.current;
    if (!inst) return;
    const t = paused ? 0 : state.clock.elapsedTime;
    seeds.forEach((s, i) => {
      const a = s.angle + t * s.speed;
      dummy.position.set(Math.cos(a) * s.radius, s.y + Math.sin(t * 0.7 + i) * 0.2, Math.sin(a) * s.radius * 0.65 - 0.9);
      dummy.scale.setScalar(s.scale * (0.75 + Math.sin(t * 1.9 + i) * 0.25));
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, s.color);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial transparent opacity={0.72} />
    </instancedMesh>
  );
}

function OrbitButterflies({ count = 4, paused = false }: { count?: number; paused?: boolean }) {
  const grpRef = useRef<THREE.Group>(null);
  const wingGeo = useMemo(() => createButterflyWingGeometry(), []);
  useEffect(() => () => wingGeo.dispose(), [wingGeo]);
  const colors = ['#22d3ee', '#c4b5fd', '#f472b6', '#fbbf24'];

  useFrame((state) => {
    const g = grpRef.current;
    if (!g || paused) return;
    const t = state.clock.elapsedTime;
    g.children.forEach((c, idx) => {
      const ph = idx * 1.65 + t * (0.45 + idx * 0.06);
      c.position.set(
        Math.cos(ph) * (1.3 + idx * 0.16),
        Math.sin(ph * 1.45) * 0.52 + 0.52,
        Math.sin(ph) * 0.85,
      );
      c.rotation.y = Math.atan2(-Math.sin(ph), Math.cos(ph));
      const flap = Math.sin(t * 12.5 + idx * 2) * 0.68;
      if (c.children[0]) c.children[0].rotation.y = flap;
      if (c.children[1]) c.children[1].rotation.y = -flap;
    });
  });

  return (
    <group ref={grpRef}>
      {Array.from({ length: count }).map((_, i) => (
        <group key={i} scale={0.19}>
          <mesh geometry={wingGeo}>
            <meshStandardMaterial color={colors[i % colors.length]} emissive={colors[i % colors.length]} emissiveIntensity={0.68} side={THREE.DoubleSide} transparent opacity={0.8} />
          </mesh>
          <mesh geometry={wingGeo} scale={[-1, 1, 1]}>
            <meshStandardMaterial color={colors[i % colors.length]} emissive={colors[i % colors.length]} emissiveIntensity={0.68} side={THREE.DoubleSide} transparent opacity={0.8} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.032, 0.34, 4, 8]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function HandWorld({
  scrollRef,
  pointerRef,
  paused,
}: {
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  paused: boolean;
}) {
  const handRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const petalGeo = useMemo(() => createPetalGeometry(0.46, 0.21), []);
  const palmGeo = useMemo(() => createSlimPalmGeometry(), []);
  useEffect(() => {
    return () => {
      petalGeo.dispose();
      palmGeo.dispose();
    };
  }, [petalGeo, palmGeo]);

  useFrame((state) => {
    const t = paused ? 0 : state.clock.elapsedTime;
    const grp = handRef.current;
    if (grp) {
      const targetRotY = -0.2 + Math.sin(t * 0.32) * 0.22 + pointerRef.current.x * 0.3 + scrollRef.current * 0.55;
      const targetRotX = -0.05 + Math.cos(t * 0.26) * 0.05 + pointerRef.current.y * 0.12;
      grp.rotation.y += (targetRotY - grp.rotation.y) * 0.06;
      grp.rotation.x += (targetRotX - grp.rotation.x) * 0.06;
      grp.position.y = -0.24 + Math.sin(t * 0.8) * 0.06 - scrollRef.current * 0.22;
    }
    camera.position.lerp(new THREE.Vector3(-0.2 + pointerRef.current.x * 0.22, 0.22, 6.05), 0.05);
    camera.lookAt(0.32, 0.2, 0);
  });

  const wrist: [number, number, number] = [-0.04, -0.8, 0.1];

  return (
    <>
      <color attach="background" args={['#070c18']} />
      <fog attach="fog" args={['#070c18', 7, 15]} />
      <ambientLight intensity={0.44} />
      <directionalLight position={[4, 6, 5]} intensity={1.45} color="#f8fafc" />
      <pointLight position={[-2.8, 1.8, 3.0]} intensity={2.2} color="#22d3ee" distance={10} />
      <pointLight position={[3.0, 1.2, 2.2]} intensity={2.4} color="#8b5cf6" distance={10} />
      <pointLight position={[0.2, -2.0, 2.0]} intensity={1.1} color="#f472b6" distance={8} />

      <group ref={handRef} position={[1.38, -0.24, 0]} scale={0.95}>
        {/* Translucent holographic smoked-glass palm core */}
        <mesh geometry={palmGeo} position={[-0.04, -0.06, 0]}>
          <meshPhysicalMaterial
            color="#0b1326"
            emissive="#4c1d95"
            emissiveIntensity={0.28}
            roughness={0.2}
            metalness={0.55}
            clearcoat={0.7}
            transparent
            opacity={0.72}
          />
        </mesh>
        {/* Subtle holographic wireframe palm overlay */}
        <mesh geometry={palmGeo} position={[-0.04, -0.06, 0.002]} scale={[1.008, 1.008, 1.02]}>
          <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.12} />
        </mesh>

        {/* Palm glowing energy conduits: wrist -> MCP knuckles with travelling pulses */}
        {FINGERS.map((f, idx) => (
          <EnergyConduit
            key={f.name}
            a={wrist}
            b={[f.baseX, f.baseY, f.baseZ]}
            color={f.hue}
            phase={idx * 0.22}
            paused={paused}
          />
        ))}
        {/* Knuckle arch bone bridge */}
        <BoneSegment a={[FINGERS[1].baseX, FINGERS[1].baseY, 0.03]} b={[FINGERS[2].baseX, FINGERS[2].baseY, 0]} color="#a78bfa" />
        <BoneSegment a={[FINGERS[2].baseX, FINGERS[2].baseY, 0]} b={[FINGERS[3].baseX, FINGERS[3].baseY, -0.01]} color="#e879f9" />
        <BoneSegment a={[FINGERS[3].baseX, FINGERS[3].baseY, -0.01]} b={[FINGERS[4].baseX, FINGERS[4].baseY, -0.02]} color="#34d399" />

        {/* Wrist holographic anchor + subtle sensor ring */}
        <group position={wrist}>
          <mesh>
            <sphereGeometry args={[0.078, 16, 14]} />
            <meshStandardMaterial color="#f8fafc" emissive="#22d3ee" emissiveIntensity={1.3} roughness={0.12} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.135, 0.008, 8, 32]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.55} />
          </mesh>
        </group>

        {FINGERS.map((f, idx) => (
          <ArticulatedFinger key={f.name} cfg={f} phaseOffset={idx * 0.55} scrollRef={scrollRef} paused={paused} petalGeo={petalGeo} />
        ))}
        <OrbitButterflies count={4} paused={paused} />
      </group>

      <AmbientParticles count={84} paused={paused} />
    </>
  );
}

export function HeroHandScene({
  scrollRef,
  pointerRef,
  paused,
}: {
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  paused: boolean;
}) {
  if (typeof window === 'undefined' || !isWebGLAvailable()) {
    return <BotanicalStaticFallback label="Articulated 3D hand constellation preview" />;
  }
  return (
    <WebGLErrorBoundary fallback={<BotanicalStaticFallback />}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [-0.2, 0.22, 6.05], fov: 40 }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <HandWorld scrollRef={scrollRef} pointerRef={pointerRef} paused={paused} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
