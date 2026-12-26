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

const FINGERS: FingerConfig[] = [
  { name: 'Thumb', baseX: -0.66, baseY: -0.22, baseZ: 0.1, spreadZ: 0.72, lengths: [0.42, 0.34, 0.25], radius: 0.068, hue: '#22d3ee' },
  { name: 'Index', baseX: -0.39, baseY: 0.56, baseZ: 0.02, spreadZ: 0.16, lengths: [0.52, 0.38, 0.27], radius: 0.06, hue: '#8b5cf6' },
  { name: 'Middle', baseX: -0.08, baseY: 0.64, baseZ: 0, spreadZ: 0.02, lengths: [0.58, 0.43, 0.3], radius: 0.063, hue: '#c4b5fd' },
  { name: 'Ring', baseX: 0.24, baseY: 0.58, baseZ: -0.01, spreadZ: -0.1, lengths: [0.53, 0.39, 0.27], radius: 0.058, hue: '#f472b6' },
  { name: 'Pinky', baseX: 0.52, baseY: 0.43, baseZ: -0.01, spreadZ: -0.24, lengths: [0.41, 0.3, 0.22], radius: 0.05, hue: '#34d399' },
];

function createPalmGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.36, -0.78);
  s.quadraticCurveTo(-0.62, -0.46, -0.68, -0.12);
  s.quadraticCurveTo(-0.66, 0.34, -0.44, 0.58);
  s.quadraticCurveTo(-0.08, 0.72, 0.26, 0.62);
  s.quadraticCurveTo(0.55, 0.52, 0.56, 0.36);
  s.quadraticCurveTo(0.52, -0.32, 0.3, -0.78);
  s.quadraticCurveTo(-0.03, -0.92, -0.36, -0.78);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

function BoneLine({ a, b, color }: { a: [number, number, number]; b: [number, number, number]; color: string }) {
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
      <cylinderGeometry args={[0.011, 0.011, len, 6]} />
      <meshBasicMaterial color={color} transparent opacity={0.62} />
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
    const wave = Math.sin(t * 0.9 + phaseOffset) * 0.09 + 0.09;
    const curl = Math.max(0.04, Math.min(0.55, wave + Math.sin(p * Math.PI) * 0.2));

    if (j1Ref.current) j1Ref.current.rotation.x = curl * 0.65;
    if (j2Ref.current) j2Ref.current.rotation.x = curl * 0.85;
    if (j3Ref.current) j3Ref.current.rotation.x = curl * 0.65;
    if (blossomRef.current) {
      const bloomScale = 0.72 + (1 - curl) * 0.34;
      blossomRef.current.scale.setScalar(bloomScale);
      blossomRef.current.rotation.z = t * 0.28 + phaseOffset;
    }
  });

  const isThumb = cfg.name === 'Thumb';

  return (
    <group position={[cfg.baseX, cfg.baseY, cfg.baseZ]} rotation={[0, isThumb ? 0.25 : 0, cfg.spreadZ]}>
      {/* MCP joint sphere */}
      <mesh>
        <sphereGeometry args={[cfg.radius * 1.15, 16, 14]} />
        <meshStandardMaterial color="#e2e8f0" emissive={cfg.hue} emissiveIntensity={0.65} roughness={0.22} />
      </mesh>
      <group ref={j1Ref}>
        <mesh position={[0, l1 / 2, 0]}>
          <capsuleGeometry args={[cfg.radius * 0.68, l1 * 0.74, 6, 12]} />
          <meshPhysicalMaterial color="#18233c" emissive="#4c1d95" emissiveIntensity={0.32} roughness={0.26} metalness={0.42} transparent opacity={0.92} />
        </mesh>
        {/* PIP */}
        <group position={[0, l1, 0]}>
          <mesh>
            <sphereGeometry args={[cfg.radius * 0.98, 14, 12]} />
            <meshStandardMaterial color="#f8fafc" emissive={cfg.hue} emissiveIntensity={0.7} roughness={0.2} />
          </mesh>
          <group ref={j2Ref}>
            <mesh position={[0, l2 / 2, 0]}>
              <capsuleGeometry args={[cfg.radius * 0.58, l2 * 0.74, 6, 12]} />
              <meshPhysicalMaterial color="#18233c" emissive="#3b0764" emissiveIntensity={0.32} roughness={0.26} metalness={0.42} transparent opacity={0.92} />
            </mesh>
            {/* DIP */}
            <group position={[0, l2, 0]}>
              <mesh>
                <sphereGeometry args={[cfg.radius * 0.85, 12, 10]} />
                <meshStandardMaterial color="#f8fafc" emissive={cfg.hue} emissiveIntensity={0.72} roughness={0.18} />
              </mesh>
              <group ref={j3Ref}>
                <mesh position={[0, l3 / 2, 0]}>
                  <capsuleGeometry args={[cfg.radius * 0.48, l3 * 0.72, 6, 10]} />
                  <meshPhysicalMaterial color="#253453" emissive={cfg.hue} emissiveIntensity={0.32} roughness={0.24} metalness={0.38} />
                </mesh>
                {/* Fingertip glowing landmark + viewer-facing delicate 6-petal flower */}
                <group position={[0, l3, 0]}>
                  <mesh>
                    <sphereGeometry args={[cfg.radius * 0.9, 16, 14]} />
                    <meshStandardMaterial color="#ecfeff" emissive={cfg.hue} emissiveIntensity={1.25} roughness={0.14} />
                  </mesh>
                  <group ref={blossomRef} position={[0, 0.04, 0.1]} rotation={[0.12, 0, 0]}>
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <group key={i} rotation={[0, 0, (i * Math.PI) / 3]}>
                        <mesh geometry={petalGeo} rotation={[-0.24, 0, 0]} scale={0.38}>
                          <meshPhysicalMaterial
                            color={cfg.hue}
                            emissive={cfg.hue}
                            emissiveIntensity={0.42}
                            roughness={0.22}
                            clearcoat={0.6}
                            transparent
                            opacity={0.92}
                            side={THREE.DoubleSide}
                          />
                        </mesh>
                      </group>
                    ))}
                    <mesh position={[0, 0, 0.03]}>
                      <sphereGeometry args={[0.055, 12, 10]} />
                      <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={0.9} roughness={0.25} />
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

function AmbientParticles({ count = 80, paused = false }: { count?: number; paused?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: i * 2.39996,
        radius: 1.7 + ((i * 0.57) % 3.2),
        y: ((i * 0.37) % 4.6) - 2.3,
        speed: 0.12 + (i % 6) * 0.03,
        scale: 0.016 + (i % 4) * 0.009,
        color: new THREE.Color(i % 3 === 0 ? '#22d3ee' : i % 3 === 1 ? '#8b5cf6' : '#c4b5fd'),
      })),
    [count],
  );

  useFrame((state) => {
    const inst = ref.current;
    if (!inst) return;
    const t = paused ? 0 : state.clock.elapsedTime;
    seeds.forEach((s, i) => {
      const a = s.angle + t * s.speed;
      dummy.position.set(Math.cos(a) * s.radius, s.y + Math.sin(t * 0.75 + i) * 0.22, Math.sin(a) * s.radius * 0.65 - 0.8);
      dummy.scale.setScalar(s.scale * (0.75 + Math.sin(t * 2.1 + i) * 0.25));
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
      <meshBasicMaterial transparent opacity={0.78} />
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
      const ph = idx * 1.65 + t * (0.5 + idx * 0.07);
      c.position.set(
        Math.cos(ph) * (1.35 + idx * 0.16),
        Math.sin(ph * 1.5) * 0.55 + 0.55,
        Math.sin(ph) * 0.85,
      );
      c.rotation.y = Math.atan2(-Math.sin(ph), Math.cos(ph));
      const flap = Math.sin(t * 14 + idx * 2) * 0.72;
      if (c.children[0]) c.children[0].rotation.y = flap;
      if (c.children[1]) c.children[1].rotation.y = -flap;
    });
  });

  return (
    <group ref={grpRef}>
      {Array.from({ length: count }).map((_, i) => (
        <group key={i} scale={0.22}>
          <mesh geometry={wingGeo}>
            <meshStandardMaterial color={colors[i % colors.length]} emissive={colors[i % colors.length]} emissiveIntensity={0.6} side={THREE.DoubleSide} transparent opacity={0.86} />
          </mesh>
          <mesh geometry={wingGeo} scale={[-1, 1, 1]}>
            <meshStandardMaterial color={colors[i % colors.length]} emissive={colors[i % colors.length]} emissiveIntensity={0.6} side={THREE.DoubleSide} transparent opacity={0.86} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.04, 0.34, 4, 8]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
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
  const petalGeo = useMemo(() => createPetalGeometry(0.46, 0.22), []);
  const palmGeo = useMemo(() => createPalmGeometry(), []);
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
      const targetRotY = -0.22 + Math.sin(t * 0.35) * 0.2 + pointerRef.current.x * 0.32 + scrollRef.current * 0.55;
      const targetRotX = -0.06 + Math.cos(t * 0.28) * 0.06 + pointerRef.current.y * 0.14;
      grp.rotation.y += (targetRotY - grp.rotation.y) * 0.06;
      grp.rotation.x += (targetRotX - grp.rotation.x) * 0.06;
      grp.position.y = -0.26 + Math.sin(t * 0.85) * 0.07 - scrollRef.current * 0.25;
    }
    camera.position.lerp(new THREE.Vector3(-0.2 + pointerRef.current.x * 0.25, 0.24, 6.25), 0.05);
    camera.lookAt(0.32, 0.22, 0);
  });

  const wrist: [number, number, number] = [-0.04, -0.82, 0.14];

  return (
    <>
      <color attach="background" args={['#070c18']} />
      <ambientLight intensity={0.48} />
      <directionalLight position={[4, 6, 5]} intensity={1.45} color="#f8fafc" />
      <pointLight position={[-2.6, 1.8, 3.0]} intensity={2.0} color="#22d3ee" distance={10} />
      <pointLight position={[3.0, 1.0, 2.4]} intensity={2.4} color="#8b5cf6" distance={10} />
      <pointLight position={[0.4, -2.0, 2.2]} intensity={1.0} color="#f472b6" distance={8} />

      <group ref={handRef} position={[1.38, -0.26, 0]} scale={0.92}>
        {/* Sculpted translucent palm silhouette */}
        <mesh geometry={palmGeo} position={[-0.04, -0.06, 0]}>
          <meshPhysicalMaterial
            color="#0f172a"
            emissive="#4c1d95"
            emissiveIntensity={0.34}
            roughness={0.28}
            metalness={0.46}
            clearcoat={0.5}
            transparent
            opacity={0.86}
          />
        </mesh>
        {/* Palm glowing landmark lattice: wrist -> MCP knuckles & knuckle arch */}
        {FINGERS.map((f) => (
          <BoneLine
            key={f.name}
            a={wrist}
            b={[f.baseX, f.baseY, f.baseZ + 0.06]}
            color={f.hue}
          />
        ))}
        <BoneLine a={[FINGERS[1].baseX, FINGERS[1].baseY, 0.1]} b={[FINGERS[2].baseX, FINGERS[2].baseY, 0.1]} color="#a78bfa" />
        <BoneLine a={[FINGERS[2].baseX, FINGERS[2].baseY, 0.1]} b={[FINGERS[3].baseX, FINGERS[3].baseY, 0.1]} color="#e879f9" />
        <BoneLine a={[FINGERS[3].baseX, FINGERS[3].baseY, 0.1]} b={[FINGERS[4].baseX, FINGERS[4].baseY, 0.1]} color="#34d399" />

        {/* Wrist landmark anchor */}
        <mesh position={wrist}>
          <sphereGeometry args={[0.1, 16, 14]} />
          <meshStandardMaterial color="#f8fafc" emissive="#22d3ee" emissiveIntensity={1.1} roughness={0.16} />
        </mesh>
        {FINGERS.map((f, idx) => (
          <ArticulatedFinger key={f.name} cfg={f} phaseOffset={idx * 0.55} scrollRef={scrollRef} paused={paused} petalGeo={petalGeo} />
        ))}
        <OrbitButterflies count={4} paused={paused} />
      </group>

      <AmbientParticles count={76} paused={paused} />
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
        camera={{ position: [-0.2, 0.24, 6.25], fov: 40 }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <HandWorld scrollRef={scrollRef} pointerRef={pointerRef} paused={paused} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
