import { GAME_CONSTANTS, MAP_OBSTACLES } from '../constants';
import type { MapObstacle, Vec3 } from '../types';

/**
 * Deterministic terrain height for the Small Island.
 * Used identically on the server (authoritative physics/raycasts) and client (mesh/camera).
 */
export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const edgeStart = 50;
  const edgeEnd = GAME_CONSTANTS.ISLAND_RADIUS + 4;

  // Keep central arena and villages gently rolling
  const hill1 = Math.sin(x * 0.055) * Math.cos(z * 0.055) * 1.15;
  const hill2 = Math.sin(x * 0.11 + 1.4) * Math.sin(z * 0.09 - 0.7) * 0.45;
  // Slightly flatten near the center arena so combat feels crisp
  const centerBlend = Math.min(1, Math.max(0, (dist - 10) / 14));
  let h = (hill1 + hill2) * centerBlend;

  // Raised perimeter rim ridges outside the spawn ring
  const ridgeFactor = Math.exp(-Math.pow((dist - 50) / 7, 2));
  h += ridgeFactor * 1.6;

  // Smooth beach slope down toward the ocean
  if (dist > edgeStart) {
    const t = Math.min(1, (dist - edgeStart) / (edgeEnd - edgeStart));
    const smooth = t * t * (3 - 2 * t);
    h = h * (1 - smooth) - smooth * 3.2;
  }

  return h;
}

export function clampToPlayableRadius(x: number, z: number, margin = 0): { x: number; z: number } {
  const maxR = GAME_CONSTANTS.PLAYABLE_RADIUS - margin;
  const dist = Math.hypot(x, z);
  if (dist > maxR && dist > 0.0001) {
    const scale = maxR / dist;
    return { x: x * scale, z: z * scale };
  }
  return { x, z };
}

/**
 * Push a circular player body (x, z, radius) out of all solid map obstacles.
 */
export function resolveObstacleCollisions(
  x: number,
  z: number,
  radius: number = GAME_CONSTANTS.PLAYER_RADIUS,
  obstacles: readonly MapObstacle[] = MAP_OBSTACLES
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (const obs of obstacles) {
      if (obs.isCylinder) {
        const dx = px - obs.x;
        const dz = pz - obs.z;
        const minDist = obs.hx + radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          if (dist < 0.0001) {
            px += minDist;
          } else {
            const push = minDist - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          }
        }
      } else {
        const minX = obs.x - obs.hx;
        const maxX = obs.x + obs.hx;
        const minZ = obs.z - obs.hz;
        const maxZ = obs.z + obs.hz;
        const closestX = Math.max(minX, Math.min(px, maxX));
        const closestZ = Math.max(minZ, Math.min(pz, maxZ));
        const dx = px - closestX;
        const dz = pz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 0.000001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            // Inside box: push out along nearest edge
            const dLeft = Math.abs(px - minX);
            const dRight = Math.abs(maxX - px);
            const dTop = Math.abs(pz - minZ);
            const dBottom = Math.abs(maxZ - pz);
            const m = Math.min(dLeft, dRight, dTop, dBottom);
            if (m === dLeft) px = minX - radius;
            else if (m === dRight) px = maxX + radius;
            else if (m === dTop) pz = minZ - radius;
            else pz = maxZ + radius;
          }
        }
      }
    }
  }

  return clampToPlayableRadius(px, pz, radius);
}

/**
 * Ray vs Axis-Aligned Bounding Box (slab method). Returns distance t >= 0 or null.
 */
export function rayIntersectAABB(
  origin: Vec3,
  dir: Vec3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  maxDist: number
): number | null {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dir.x) < 1e-8) {
    if (origin.x < minX || origin.x > maxX) return null;
  } else {
    const ood = 1 / dir.x;
    let t1 = (minX - origin.x) * ood;
    let t2 = (maxX - origin.x) * ood;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.y) < 1e-8) {
    if (origin.y < minY || origin.y > maxY) return null;
  } else {
    const ood = 1 / dir.y;
    let t1 = (minY - origin.y) * ood;
    let t2 = (maxY - origin.y) * ood;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.z) < 1e-8) {
    if (origin.z < minZ || origin.z > maxZ) return null;
  } else {
    const ood = 1 / dir.z;
    let t1 = (minZ - origin.z) * ood;
    let t2 = (maxZ - origin.z) * ood;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

/**
 * Ray vs vertical finite cylinder (x, z, radius, yMin..yMax). Returns distance t >= 0 or null.
 */
export function rayIntersectCylinder(
  origin: Vec3,
  dir: Vec3,
  cx: number,
  cz: number,
  radius: number,
  yMin: number,
  yMax: number,
  maxDist: number
): number | null {
  const ox = origin.x - cx;
  const oz = origin.z - cz;
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-8) return null;

  const b = 2 * (ox * dir.x + oz * dir.z);
  const c = ox * ox + oz * oz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b - sqrtDisc) / (2 * a);
  const t2 = (-b + sqrtDisc) / (2 * a);

  for (const t of [t1, t2]) {
    if (t >= 0 && t <= maxDist) {
      const y = origin.y + dir.y * t;
      if (y >= yMin && y <= yMax) {
        return t;
      }
    }
  }
  return null;
}

/**
 * Returns closest hit distance against map obstacles (for bullet LOS & camera collision).
 */
export function raycastObstacles(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  obstacles: readonly MapObstacle[] = MAP_OBSTACLES,
  requireBlocksBullets = false
): number | null {
  let closest: number | null = null;

  for (const obs of obstacles) {
    if (requireBlocksBullets && !obs.blocksBullets) continue;
    const baseY = getTerrainHeight(obs.x, obs.z) + (obs.yOffset ?? 0);
    let t: number | null;
    if (obs.isCylinder) {
      t = rayIntersectCylinder(origin, dir, obs.x, obs.z, obs.hx, baseY - 0.5, baseY + obs.height, maxDist);
    } else {
      t = rayIntersectAABB(
        origin,
        dir,
        obs.x - obs.hx,
        baseY - 0.5,
        obs.z - obs.hz,
        obs.x + obs.hx,
        baseY + obs.height,
        obs.z + obs.hz,
        maxDist
      );
    }
    if (t !== null && (closest === null || t < closest)) {
      closest = t;
    }
  }

  return closest;
}

/**
 * Computes unit direction vector from yaw and pitch (matching Three.js camera forward -Z at yaw=0).
 */
export function directionFromYawPitch(yaw: number, pitch: number): Vec3 {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}
