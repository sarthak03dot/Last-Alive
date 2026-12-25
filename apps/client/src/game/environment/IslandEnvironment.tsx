import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import {
  GAME_CONSTANTS,
  MAP_OBSTACLES,
  getTerrainHeight,
  type LootType,
  type MapObstacle,
} from '@los/shared';
import type { ClientLootSnapshot, ClientSafeZoneSnapshot } from '../../stores/gameStore';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';

function TerrainMesh({ textures }: { textures: ProceduralTextureSet }) {
  const geometry = useMemo(() => {
    const size = GAME_CONSTANTS.ISLAND_RADIUS * 2 + 28;
    const segments = 112;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const dist = Math.hypot(x, z);
      const onCrossRoad =
        (Math.abs(x) < 2.2 && dist < 42) || (Math.abs(z) < 2.2 && dist < 42);
      const noise = Math.sin(x * 0.21 + z * 0.17) * 0.04 + Math.cos(x * 0.09 - z * 0.13) * 0.03;

      if (y < -0.55) {
        color.set('#bfa06c');
      } else if (y < 0.35 || dist > 53) {
        color.set('#e6cb91');
      } else if (onCrossRoad) {
        color.set('#b8a58d');
      } else if (y > 1.75) {
        color.set('#446e42');
      } else {
        color.set('#4f8f42').offsetHSL(noise * 0.3, 0, noise);
      }

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        vertexColors
        map={textures.terrainDetail}
        bumpMap={textures.terrainBump}
        bumpScale={0.18}
        roughness={0.95}
        metalness={0.02}
      />
    </mesh>
  );
}

function OceanMesh() {
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const foamRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (matRef.current) {
      matRef.current.roughness = 0.14 + Math.sin(t * 1.3) * 0.04;
    }
    if (foamRef.current) {
      foamRef.current.opacity = 0.24 + Math.sin(t * 1.9) * 0.08;
    }
  });

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.92, 0]} receiveShadow>
        <circleGeometry args={[260, 72]} />
        <meshPhysicalMaterial
          ref={matRef}
          color="#0284c7"
          roughness={0.15}
          metalness={0.15}
          clearcoat={0.7}
          clearcoatRoughness={0.15}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.88, 0]}>
        <ringGeometry args={[57.5, 62.5, 72]} />
        <meshBasicMaterial ref={foamRef} color="#e0f2fe" transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

function Clouds() {
  const groupRef = useRef<THREE.Group>(null);
  const cloudPositions = useMemo(
    () => [
      { x: -45, y: 34, z: -55, s: 1.4 },
      { x: 25, y: 38, z: -65, s: 1.8 },
      { x: 60, y: 32, z: -15, s: 1.3 },
      { x: -65, y: 36, z: 18, s: 1.6 },
      { x: 10, y: 40, z: 58, s: 1.5 },
      { x: -20, y: 35, z: -5, s: 1.1 },
    ],
    []
  );

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = clock.elapsedTime * 0.012;
    }
  });

  return (
    <group ref={groupRef}>
      {cloudPositions.map((c, idx) => (
        <group key={idx} position={[c.x, c.y, c.z]} scale={c.s}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[4.5, 10, 8]} />
            <meshStandardMaterial color="#f8fafc" roughness={1} transparent opacity={0.88} />
          </mesh>
          <mesh position={[4.2, -0.6, 0.8]}>
            <sphereGeometry args={[3.4, 10, 8]} />
            <meshStandardMaterial color="#f1f5f9" roughness={1} transparent opacity={0.85} />
          </mesh>
          <mesh position={[-4.0, -0.8, -0.6]}>
            <sphereGeometry args={[3.1, 10, 8]} />
            <meshStandardMaterial color="#f1f5f9" roughness={1} transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FoliageScatter() {
  const bushes = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; s: number; shade: string }> = [];
    const shades = ['#2e6f32', '#3a7d39', '#255c2a', '#488a3c'];
    for (let i = 0; i < 65; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const r = 10 + ((i * 7.3) % 40);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (Math.abs(x) < 3.2 || Math.abs(z) < 3.2) continue;
      items.push({
        x,
        z,
        y: getTerrainHeight(x, z),
        s: 0.45 + ((i * 13) % 10) * 0.06,
        shade: shades[i % shades.length],
      });
    }
    return items;
  }, []);

  return (
    <group>
      {bushes.map((b, i) => (
        <mesh key={i} position={[b.x, b.y + b.s * 0.4, b.z]} castShadow receiveShadow>
          <dodecahedronGeometry args={[b.s, 1]} />
          <meshStandardMaterial color={b.shade} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function BuildingMesh({ obs, textures }: { obs: MapObstacle; textures: ProceduralTextureSet }) {
  const baseY = getTerrainHeight(obs.x, obs.z);
  const w = obs.hx * 2;
  const d = obs.hz * 2;
  const h = obs.height;
  return (
    <group position={[obs.x, baseY, obs.z]}>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.35, 0.5, d + 0.35]} />
        <meshStandardMaterial color="#64748b" roughness={0.95} />
      </mesh>
      <mesh position={[0, h / 2 + 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={obs.wallColor || '#f1f5f9'} map={textures.wall} roughness={0.88} />
      </mesh>
      <mesh position={[0, h + 1.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <coneGeometry args={[Math.max(w, d) * 0.88, 2.1, 4]} />
        <meshStandardMaterial color={obs.roofColor || '#b45309'} map={textures.roof} roughness={0.78} />
      </mesh>
      <mesh position={[w * 0.25, h + 1.5, -d * 0.18]} castShadow>
        <boxGeometry args={[0.55, 1.3, 0.55]} />
        <meshStandardMaterial color="#78716c" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.15, d / 2 + 0.04]}>
        <boxGeometry args={[1.28, 2.18, 0.1]} />
        <meshStandardMaterial color="#3b1d0a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.1, d / 2 + 0.07]}>
        <boxGeometry args={[1.05, 1.98, 0.08]} />
        <meshStandardMaterial color="#5c2d10" map={textures.wood} roughness={0.85} />
      </mesh>
      {[-w * 0.29, w * 0.29].map((wx, idx) => (
        <group key={idx} position={[wx, h * 0.58, d / 2 + 0.04]}>
          <mesh>
            <boxGeometry args={[1.02, 1.02, 0.08]} />
            <meshStandardMaterial color="#334155" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.82, 0.82, 0.06]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#f59e0b"
              emissiveIntensity={0.2}
              metalness={0.6}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function TreeMesh({ obs, textures }: { obs: MapObstacle; textures: ProceduralTextureSet }) {
  const baseY = getTerrainHeight(obs.x, obs.z);
  return (
    <group position={[obs.x, baseY, obs.z]}>
      <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.52, 3.6, 8]} />
        <meshStandardMaterial color="#6b4423" map={textures.bark} roughness={0.95} />
      </mesh>
      <mesh position={[0, 3.9, 0]} castShadow receiveShadow>
        <coneGeometry args={[2.35, 3.1, 8]} />
        <meshStandardMaterial color="#1e5631" roughness={0.88} />
      </mesh>
      <mesh position={[0.45, 4.9, 0.25]} castShadow receiveShadow>
        <coneGeometry args={[1.75, 2.6, 8]} />
        <meshStandardMaterial color="#2d6a3e" roughness={0.88} />
      </mesh>
      <mesh position={[-0.25, 5.7, -0.15]} castShadow receiveShadow>
        <coneGeometry args={[1.25, 2.1, 8]} />
        <meshStandardMaterial color="#3e8249" roughness={0.86} />
      </mesh>
    </group>
  );
}

function RockMesh({ obs, textures }: { obs: MapObstacle; textures: ProceduralTextureSet }) {
  const baseY = getTerrainHeight(obs.x, obs.z);
  return (
    <mesh
      position={[obs.x, baseY + obs.height * 0.34, obs.z]}
      scale={[obs.hx * 0.94, obs.height * 0.55, obs.hz * 0.94]}
      rotation={[0.2, obs.x * 0.5, 0.1]}
      castShadow
      receiveShadow
    >
      <dodecahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color="#808b96" map={textures.rock} roughness={0.92} />
    </mesh>
  );
}

function CoverMesh({ obs, textures }: { obs: MapObstacle; textures: ProceduralTextureSet }) {
  const baseY = getTerrainHeight(obs.x, obs.z);
  const isCrate = obs.kind === 'crate';
  return (
    <mesh position={[obs.x, baseY + obs.height / 2 - 0.1, obs.z]} castShadow receiveShadow>
      <boxGeometry args={[obs.hx * 2, obs.height + 0.2, obs.hz * 2]} />
      <meshStandardMaterial
        color={obs.wallColor || (isCrate ? '#c28b4a' : '#94a3b8')}
        map={isCrate ? textures.wood : textures.wall}
        roughness={0.85}
      />
    </mesh>
  );
}

function LootVisual({ item }: { item: ClientLootSnapshot }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    groupRef.current.rotation.y = t * 1.6;
    groupRef.current.position.y = item.y + 0.28 + Math.sin(t * 3 + item.x) * 0.14;
  });

  if (item.collected) return null;

  const isHealth = item.type === 'health_small' || item.type === 'health_large';
  const isWeapon = item.type.startsWith('weapon_');

  const colorMap: Record<LootType, string> = {
    health_small: '#22c55e',
    health_large: '#10b981',
    armour_vest: '#06b6d4',
    golden_airdrop: '#facc15',
    ammo_pistol: '#94a3b8',
    ammo_rifle: '#eab308',
    ammo_shotgun: '#f97316',
    weapon_pistol: '#cbd5e1',
    weapon_rifle: '#38bdf8',
    weapon_shotgun: '#fb7185',
  };

  return (
    <group position={[item.x, 0, item.z]}>
      <mesh position={[0, getTerrainHeight(item.x, item.z) + 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.48, 0.72, 28]} />
        <meshBasicMaterial color={colorMap[item.type]} transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>
      <group ref={groupRef} position={[0, item.y, 0]}>
        {isHealth ? (
          <group>
            <mesh castShadow>
              <boxGeometry args={[0.62, 0.44, 0.44]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.28} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0, 0.23]}>
              <boxGeometry args={[0.32, 0.1, 0.04]} />
              <meshStandardMaterial color={colorMap[item.type]} emissive={colorMap[item.type]} emissiveIntensity={0.65} />
            </mesh>
            <mesh position={[0, 0, 0.23]}>
              <boxGeometry args={[0.1, 0.32, 0.04]} />
              <meshStandardMaterial color={colorMap[item.type]} emissive={colorMap[item.type]} emissiveIntensity={0.65} />
            </mesh>
          </group>
        ) : isWeapon ? (
          <mesh castShadow>
            <boxGeometry args={[0.2, 0.24, item.type === 'weapon_pistol' ? 0.52 : 1.0]} />
            <meshStandardMaterial
              color={colorMap[item.type]}
              emissive={colorMap[item.type]}
              emissiveIntensity={0.35}
              metalness={0.7}
              roughness={0.25}
            />
          </mesh>
        ) : (
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.34, 0.34]} />
            <meshStandardMaterial
              color={colorMap[item.type]}
              emissive={colorMap[item.type]}
              emissiveIntensity={0.3}
              roughness={0.35}
              metalness={0.3}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

function SafeZoneWall({ safeZone }: { safeZone: ClientSafeZoneSnapshot }) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (matRef.current) {
      const base = safeZone.shrinking ? 0.2 : 0.12;
      matRef.current.opacity = base + Math.sin(clock.elapsedTime * 3.2) * 0.04;
    }
  });
  return (
    <group position={[safeZone.centerX, 0, safeZone.centerZ]}>
      <mesh position={[0, 16, 0]}>
        <cylinderGeometry args={[safeZone.radius, safeZone.radius, 38, 72, 1, true]} />
        <meshBasicMaterial
          ref={matRef}
          color={safeZone.shrinking ? '#ef4444' : '#38bdf8'}
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {safeZone.targetRadius > 0 && safeZone.targetRadius < safeZone.radius && (
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[safeZone.targetRadius - 0.22, safeZone.targetRadius + 0.22, 72]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

interface IslandEnvironmentProps {
  loot?: Record<string, ClientLootSnapshot>;
  safeZone?: ClientSafeZoneSnapshot;
  shadows?: boolean;
  chaosEvent?: string;
}

export function IslandEnvironment({
  loot = {},
  safeZone,
  shadows = true,
  chaosEvent = 'none',
}: IslandEnvironmentProps) {
  const textures = useMemo(() => createProceduralTextures(), []);
  const isNight = chaosEvent === 'night_mode';
  const isFoggy = chaosEvent === 'fog_of_war';

  useEffect(() => {
    return () => textures.dispose();
  }, [textures]);

  return (
    <group>
      <color attach="background" args={[isNight ? '#0a1224' : '#b8dbf2']} />
      <fog
        attach="fog"
        args={[
          isNight ? '#0f172a' : isFoggy ? '#d8e4ec' : '#cfe4f2',
          isFoggy ? 14 : isNight ? 28 : 65,
          isFoggy ? 48 : isNight ? 88 : 190,
        ]}
      />
      {!isNight && (
        <Sky sunPosition={[65, 34, 42]} turbidity={7} rayleigh={0.85} mieCoefficient={0.004} mieDirectionalG={0.82} />
      )}

      <hemisphereLight
        args={[isNight ? '#3b82f6' : '#dbeafe', isNight ? '#0f172a' : '#3f6212', isNight ? 0.35 : 0.92]}
      />
      <directionalLight
        position={[58, 46, 40]}
        intensity={isNight ? 0.65 : 2.05}
        color={isNight ? '#93c5fd' : '#fff3d6'}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-72}
        shadow-camera-right={72}
        shadow-camera-top={72}
        shadow-camera-bottom={-72}
        shadow-camera-near={5}
        shadow-camera-far={185}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-45, 28, -35]} intensity={0.45} color="#93c5fd" />

      <Clouds />
      <TerrainMesh textures={textures} />
      <OceanMesh />
      <FoliageScatter />

      {MAP_OBSTACLES.map((obs) => {
        if (obs.kind === 'building') return <BuildingMesh key={obs.id} obs={obs} textures={textures} />;
        if (obs.kind === 'tree') return <TreeMesh key={obs.id} obs={obs} textures={textures} />;
        if (obs.kind === 'rock') return <RockMesh key={obs.id} obs={obs} textures={textures} />;
        return <CoverMesh key={obs.id} obs={obs} textures={textures} />;
      })}

      {Object.values(loot).map((item) => (
        <LootVisual key={item.id} item={item} />
      ))}

      {safeZone && <SafeZoneWall safeZone={safeZone} />}
    </group>
  );
}
