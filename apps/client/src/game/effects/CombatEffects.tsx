import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import { useGameStore } from '../../stores/gameStore';

export function CombatEffects() {
  const recentShots = useGameStore((s) => s.recentShots);
  const now = Date.now();

  const activeShots = useMemo(
    () => recentShots.filter((s) => now - s.timestamp < 240),
    [recentShots, now]
  );

  const damageNumbers = useMemo(
    () =>
      recentShots
        .filter((s) => now - s.timestamp < 650)
        .flatMap((s) =>
          s.impacts
            .filter((imp) => imp.hitPlayerId && (imp.damage ?? 0) > 0)
            .map((imp, idx) => ({
              key: `dmg_${s.timestamp}_${idx}`,
              point: imp.point,
              damage: imp.damage ?? 0,
              isKill: Boolean(imp.isKill),
            }))
        ),
    [recentShots, now]
  );

  return (
    <group>
      {activeShots.map((shot) =>
        shot.impacts.map((imp, idx) => (
          <group key={`${shot.timestamp}_${shot.shooterId}_${idx}`}>
            <Line
              points={[
                [shot.origin.x, shot.origin.y - 0.1, shot.origin.z],
                [imp.point.x, imp.point.y, imp.point.z],
              ]}
              color={imp.hitPlayerId ? '#fb7185' : '#fef08a'}
              lineWidth={2.0}
              transparent
              opacity={0.9}
            />
            <mesh position={[imp.point.x, imp.point.y, imp.point.z]}>
              <sphereGeometry args={[imp.hitPlayerId ? 0.24 : 0.14, 8, 8]} />
              <meshBasicMaterial color={imp.hitPlayerId ? '#ef4444' : '#fde047'} />
            </mesh>
            <pointLight
              position={[imp.point.x, imp.point.y, imp.point.z]}
              color={imp.hitPlayerId ? '#ef4444' : '#fbbf24'}
              intensity={2.5}
              distance={4}
            />
          </group>
        ))
      )}

      {/* Floating 3D Damage Numbers */}
      {damageNumbers.map((d) => (
        <Html key={d.key} position={[d.point.x, d.point.y + 0.55, d.point.z]} center distanceFactor={14}>
          <span
            className={`pointer-events-none select-none font-display text-lg font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
              d.isKill ? 'text-rose-400 text-2xl' : 'text-amber-300'
            }`}
          >
            -{d.damage}
          </span>
        </Html>
      ))}
    </group>
  );
}
