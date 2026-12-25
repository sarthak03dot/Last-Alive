import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  CHARACTER_COLORS,
  type PlayerColorId,
  type WeaponId,
} from '@los/shared';

interface ModelSpec {
  url: string;
  scale: number;
  rotationY: number;
  yOffset: number;
}

const BASE = import.meta.env.BASE_URL;

const CHARACTER_MODELS: Record<PlayerColorId, ModelSpec> = {
  crimson: { url: `${BASE}models/human.glb`, scale: 1.0, rotationY: 0, yOffset: 0 },
  cobalt: { url: `${BASE}models/xbot.glb`, scale: 1.0, rotationY: Math.PI, yOffset: 0 },
  emerald: { url: `${BASE}models/michelle.glb`, scale: 1.0, rotationY: Math.PI, yOffset: 0 },
  amber: { url: `${BASE}models/robot.glb`, scale: 0.44, rotationY: Math.PI, yOffset: 0 },
  violet: { url: `${BASE}models/rpm.glb`, scale: 1.0, rotationY: Math.PI, yOffset: 0 },
};

interface CharacterModelProps {
  color: PlayerColorId;
  anim?: string;
  equippedWeapon?: WeaponId;
  health?: number;
  username?: string;
  showLabel?: boolean;
  alive?: boolean;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  hasCrown?: boolean;
}

function RiggedCharacter({
  color,
  anim = 'idle',
  alive = true,
  equippedWeapon = 'pistol',
}: {
  color: PlayerColorId;
  anim: string;
  alive: boolean;
  equippedWeapon: WeaponId;
}) {
  const spec = CHARACTER_MODELS[color] ?? CHARACTER_MODELS.crimson;
  const { scene, animations } = useGLTF(spec.url);
  const rootRef = useRef<THREE.Group>(null);

  const clonedScene = useMemo(() => {
    const clone = cloneSkinned(scene);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }, [scene]);

  const mixer = useMemo(() => new THREE.AnimationMixer(clonedScene), [clonedScene]);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const palette = CHARACTER_COLORS[color] ?? CHARACTER_COLORS.crimson;

  useEffect(() => {
    if (!animations || animations.length === 0) return;

    const findClip = (keywords: string[]) =>
      animations.find((c) => keywords.some((k) => c.name.toLowerCase() === k)) ??
      animations.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));

    let targetClip: THREE.AnimationClip | undefined;
    if (anim === 'dead' || !alive) {
      targetClip = findClip(['death', 'dead', 'die']);
    } else if (anim === 'run') {
      targetClip = findClip(['run', 'running', 'sprint']);
    } else if (anim === 'walk' || anim === 'crouch_walk') {
      targetClip = findClip(['walk', 'walking']);
    } else if (anim === 'jump') {
      targetClip = findClip(['jump']);
    } else if (anim === 'shoot') {
      targetClip = findClip(['punch', 'shoot', 'attack', 'idle']);
    } else {
      targetClip = findClip(['idle', 'standing', 'samba']);
    }

    targetClip = targetClip ?? animations[0];
    if (!targetClip) return;

    const nextAction = mixer.clipAction(targetClip);
    if (activeActionRef.current && activeActionRef.current !== nextAction) {
      activeActionRef.current.fadeOut(0.2);
    }
    nextAction.reset().fadeIn(0.2).play();
    if (!alive || anim === 'dead') {
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = true;
    }
    activeActionRef.current = nextAction;
  }, [animations, anim, alive, mixer]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer]);

  const hasDeathClip = useMemo(
    () => animations.some((c) => /death|dead|die/i.test(c.name)),
    [animations]
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (alive || hasDeathClip) {
      mixer.update(dt);
    }
    if (rootRef.current) {
      const isDead = !alive || anim === 'dead';
      const isCrouch = anim === 'crouch' || anim === 'crouch_walk';
      const targetScaleY = isCrouch && !isDead ? 0.72 : 1;
      rootRef.current.scale.y = THREE.MathUtils.lerp(rootRef.current.scale.y, targetScaleY, 0.16);
      if (isDead && !hasDeathClip) {
        rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, -Math.PI / 2, 0.16);
        rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, 0.18, 0.16);
      } else {
        rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, 0, 0.16);
        rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, spec.yOffset, 0.16);
      }
    }
  });

  const weaponLen = equippedWeapon === 'rifle' ? 0.85 : equippedWeapon === 'shotgun' ? 0.78 : 0.34;

  return (
    <group>
      {alive && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.38, 0.48, 28]} />
          <meshBasicMaterial color={palette.primary} transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      )}

      <group ref={rootRef}>
        <primitive
          object={clonedScene}
          scale={spec.scale}
          rotation={[0, spec.rotationY, 0]}
        />

        {anim === 'shoot' && alive && (
          <group position={[0.22, 1.32, -weaponLen * 0.85]}>
            <mesh>
              <sphereGeometry args={[0.16, 8, 8]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
            <pointLight color="#fbbf24" intensity={4.5} distance={6} />
          </group>
        )}
      </group>
    </group>
  );
}

// Preload all 4 characters so switching in menu/profile is instant
Object.values(CHARACTER_MODELS).forEach((m) => useGLTF.preload(m.url));

export function CharacterModel({
  color,
  anim = 'idle',
  equippedWeapon = 'pistol',
  health = 100,
  username,
  showLabel = false,
  alive = true,
  position,
  rotationY = 0,
  scale = 1,
  hasCrown = false,
}: CharacterModelProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <Suspense fallback={null}>
        <RiggedCharacter
          color={color}
          anim={anim}
          alive={alive}
          equippedWeapon={equippedWeapon}
        />
      </Suspense>

      {/* Glowing golden Bounty Crown for the kill leader */}
      {hasCrown && alive && (
        <group position={[0, 2.02, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.17, 0.13, 0.14, 6]} />
            <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.85} metalness={0.85} roughness={0.18} />
          </mesh>
          <pointLight color="#facc15" intensity={2.2} distance={3.5} />
        </group>
      )}

      {showLabel && alive && username && (
        <Html position={[0, 2.08, 0]} center distanceFactor={16}>
          <div className="pointer-events-none flex flex-col items-center gap-0.5 whitespace-nowrap">
            <span className="rounded bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
              {username}
            </span>
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-900/90 ring-1 ring-white/20">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, health))}%`,
                  backgroundColor: health > 55 ? '#22c55e' : health > 25 ? '#eab308' : '#ef4444',
                }}
              />
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
