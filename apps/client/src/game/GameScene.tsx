import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  GAME_CONSTANTS,
  WEAPONS,
  getTerrainHeight,
  raycastObstacles,
  resolveObstacleCollisions,
  type WeaponId,
} from '@los/shared';
import { useGameStore, type ClientPlayerSnapshot } from '../stores/gameStore';
import { networkService } from '../services/network';
import { soundEngine } from '../services/audio';
import { IslandEnvironment } from './environment/IslandEnvironment';
import { CharacterModel } from './characters/CharacterModel';
import { CombatEffects } from './effects/CombatEffects';

export interface MobileControlState {
  moveX: number;
  moveZ: number;
  firing: boolean;
  jumpRequested: boolean;
  crouch: boolean;
}

export const mobileControlsRef: MobileControlState = {
  moveX: 0,
  moveZ: 0,
  firing: false,
  jumpRequested: false,
  crouch: false,
};

interface LocalPhysicsRef {
  x: number;
  y: number;
  z: number;
  vy: number;
  grounded: boolean;
  yaw: number;
  pitch: number;
  seq: number;
  initialized: boolean;
  lastShotAt: number;
  lastSendAt: number;
  lastFootstepAt: number;
}

function RemotePlayer({
  player,
  hasCrown,
}: {
  player: ClientPlayerSnapshot;
  hasCrown: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const initializedRef = useRef(false);

  useFrame(() => {
    if (!groupRef.current) return;
    if (!initializedRef.current) {
      groupRef.current.position.set(player.x, player.y, player.z);
      groupRef.current.rotation.y = player.yaw;
      initializedRef.current = true;
      return;
    }
    groupRef.current.position.lerp(new THREE.Vector3(player.x, player.y, player.z), 0.25);
    let diff = player.yaw - groupRef.current.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    groupRef.current.rotation.y += diff * 0.25;
  });

  return (
    <group ref={groupRef}>
      <CharacterModel
        color={player.color}
        anim={player.anim}
        equippedWeapon={player.equippedWeapon}
        health={player.health}
        username={player.username}
        alive={player.alive}
        hasCrown={hasCrown}
        showLabel
      />
    </group>
  );
}

function GameplayController() {
  const { camera, gl } = useThree();
  const keysRef = useRef(new Set<string>());
  const mouseDownRef = useRef(false);
  const localRef = useRef<LocalPhysicsRef>({
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    grounded: true,
    yaw: 0,
    pitch: -0.08,
    seq: 0,
    initialized: false,
    lastShotAt: 0,
    lastSendAt: 0,
    lastFootstepAt: 0,
  });

  const localMeshGroupRef = useRef<THREE.Group>(null);
  const touchLookRef = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        const paused = useGameStore.getState().paused;
        useGameStore.getState().setPaused(!paused);
        return;
      }
      keysRef.current.add(e.code);

      const store = useGameStore.getState();
      if (store.phase !== 'playing' || store.paused) return;

      if (e.code === 'KeyR') {
        networkService.sendReload();
        soundEngine.playReload();
      } else if (e.code === 'Digit1') {
        networkService.sendSwitchWeapon('pistol');
      } else if (e.code === 'Digit2') {
        networkService.sendSwitchWeapon('rifle');
      } else if (e.code === 'Digit3') {
        networkService.sendSwitchWeapon('shotgun');
      } else if (e.code === 'KeyE') {
        networkService.sendInteract();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== dom) return;
      const sens = 0.0022 * useGameStore.getState().settings.mouseSensitivity;
      localRef.current.yaw -= e.movementX * sens;
      localRef.current.pitch = Math.max(
        -0.95,
        Math.min(0.75, localRef.current.pitch - e.movementY * sens)
      );
    };

    const onMouseDown = (e: MouseEvent) => {
      soundEngine.unlock();
      const store = useGameStore.getState();
      if (store.phase !== 'playing' || store.paused) return;
      if (document.pointerLockElement !== dom && e.button === 0) {
        dom.requestPointerLock?.();
      }
      if (e.button === 0) {
        mouseDownRef.current = true;
      } else if (e.button === 2) {
        store.setIsAiming(true);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) mouseDownRef.current = false;
      if (e.button === 2) useGameStore.getState().setIsAiming(false);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerLockChange = () => {
      useGameStore.getState().setPointerLocked(document.pointerLockElement === dom);
    };

    const onTouchStart = (e: TouchEvent) => {
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.clientX > window.innerWidth * 0.42 && !touchLookRef.current) {
          touchLookRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchLookRef.current) return;
      const sens = 0.004 * useGameStore.getState().settings.mobileSensitivity;
      for (const touch of Array.from(e.changedTouches)) {
        if (touch.identifier === touchLookRef.current.id) {
          const dx = touch.clientX - touchLookRef.current.x;
          const dy = touch.clientY - touchLookRef.current.y;
          touchLookRef.current.x = touch.clientX;
          touchLookRef.current.y = touch.clientY;
          localRef.current.yaw -= dx * sens;
          localRef.current.pitch = Math.max(-0.95, Math.min(0.75, localRef.current.pitch - dy * sens));
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      for (const touch of Array.from(e.changedTouches)) {
        if (touchLookRef.current?.id === touch.identifier) {
          touchLookRef.current = null;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
    };
  }, [gl]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const store = useGameStore.getState();
    const sid = store.sessionId;
    const localPlayer = sid ? store.players[sid] : null;
    const local = localRef.current;

    if (!localPlayer) return;

    if (!local.initialized || store.phase === 'countdown') {
      local.x = localPlayer.x;
      local.y = localPlayer.y;
      local.z = localPlayer.z;
      local.yaw = localPlayer.yaw;
      local.initialized = true;
    }

    // Active living player prediction & input sending
    if (store.phase === 'playing' && localPlayer.alive && !store.paused) {
      const keys = keysRef.current;
      let moveX = mobileControlsRef.moveX;
      let moveZ = mobileControlsRef.moveZ;

      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ -= 1;

      const mag = Math.hypot(moveX, moveZ);
      if (mag > 1) {
        moveX /= mag;
        moveZ /= mag;
      }

      const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const crouch = keys.has('KeyC') || mobileControlsRef.crouch;
      const jump = keys.has('Space') || mobileControlsRef.jumpRequested;
      mobileControlsRef.jumpRequested = false;

      const speedMul = store.chaosEvent === 'speed_blitz' ? 1.25 : 1.0;
      const speed =
        (crouch
          ? GAME_CONSTANTS.CROUCH_SPEED
          : sprint
            ? GAME_CONSTANTS.RUN_SPEED
            : GAME_CONSTANTS.WALK_SPEED) * speedMul;

      // Local forward = (-sinY, -cosY), right = (cosY, -sinY)
      const sinY = Math.sin(local.yaw);
      const cosY = Math.cos(local.yaw);
      const vx = (moveX * cosY - moveZ * sinY) * speed;
      const vz = (-moveX * sinY - moveZ * cosY) * speed;

      const resolved = resolveObstacleCollisions(
        local.x + vx * dt,
        local.z + vz * dt,
        GAME_CONSTANTS.PLAYER_RADIUS
      );
      local.x = resolved.x;
      local.z = resolved.z;

      const groundY = getTerrainHeight(local.x, local.z);
      if (jump && local.grounded && !crouch) {
        local.vy = GAME_CONSTANTS.JUMP_VELOCITY;
        local.grounded = false;
        soundEngine.playJump();
      }
      const gravMul = store.chaosEvent === 'low_gravity' ? 0.48 : 1.0;
      if (!local.grounded) {
        local.vy -= GAME_CONSTANTS.GRAVITY * gravMul * dt;
        local.y += local.vy * dt;
        if (local.y <= groundY) {
          local.y = groundY;
          local.vy = 0;
          local.grounded = true;
          soundEngine.playLand();
        }
      } else {
        local.y = groundY;
      }

      const now = performance.now();
      if (local.grounded && mag > 0.05) {
        const stepIntervalMs = crouch ? 600 : sprint ? 310 : 450;
        if (now - local.lastFootstepAt >= stepIntervalMs) {
          local.lastFootstepAt = now;
          soundEngine.playFootstep(sprint, crouch);
        }
      }

      // Gentle reconciliation toward authoritative server position
      const drift = Math.hypot(localPlayer.x - local.x, localPlayer.z - local.z);
      if (drift > 2.8) {
        local.x = localPlayer.x;
        local.z = localPlayer.z;
        local.y = localPlayer.y;
      } else if (drift > 0.35) {
        local.x = THREE.MathUtils.lerp(local.x, localPlayer.x, 0.1);
        local.z = THREE.MathUtils.lerp(local.z, localPlayer.z, 0.1);
      }

      if (now - local.lastSendAt >= 32) {
        local.seq += 1;
        local.lastSendAt = now;
        networkService.sendInput({
          seq: local.seq,
          moveX,
          moveZ,
          yaw: local.yaw,
          pitch: local.pitch,
          sprint,
          crouch,
          jump,
          dt: 0.033,
        });
      }

      // Shooting
      const wantsFire = mouseDownRef.current || mobileControlsRef.firing;
      if (wantsFire && !localPlayer.isReloading) {
        const weapon = WEAPONS[localPlayer.equippedWeapon as WeaponId];
        if (now - local.lastShotAt >= weapon.fireRateMs) {
          local.lastShotAt = now;
          networkService.sendShoot({
            weaponId: localPlayer.equippedWeapon,
            yaw: local.yaw,
            pitch: local.pitch,
          });
          store.addScreenShake(localPlayer.equippedWeapon === 'shotgun' ? 0.35 : 0.14);
          if (!weapon.automatic) {
            mouseDownRef.current = false;
          }
        }
      }

      if (localMeshGroupRef.current) {
        localMeshGroupRef.current.position.set(local.x, local.y, local.z);
        localMeshGroupRef.current.rotation.y = local.yaw;
      }
    }

    // Determine camera target (local player if alive, else spectator target)
    let targetPos = new THREE.Vector3(local.x, local.y, local.z);
    let camYaw = local.yaw;
    let camPitch = local.pitch;

    if (!localPlayer.alive) {
      const livingOthers = Object.values(store.players).filter((p) => p.alive);
      let specTarget: ClientPlayerSnapshot | undefined = livingOthers.find(
        (p) => p.sessionId === store.spectateTargetId
      );
      if (!specTarget && livingOthers.length > 0) {
        specTarget = livingOthers[0];
        store.setSpectateTargetId(specTarget.sessionId);
      }
      if (specTarget) {
        targetPos.set(specTarget.x, specTarget.y, specTarget.z);
        camYaw = specTarget.yaw;
        camPitch = -0.15;
      }
    }

    // Third-person camera with collision raycast
    const isAiming = store.isAiming && localPlayer.alive;
    const camDist = isAiming ? 2.6 : 5.4;
    const shoulderOffset = isAiming ? 0.72 : 0.45;
    const pivotHeight = localPlayer.stance === 'crouching' && localPlayer.alive ? 1.25 : 1.72;

    const pivot = new THREE.Vector3(
      targetPos.x + Math.cos(camYaw) * shoulderOffset,
      targetPos.y + pivotHeight,
      targetPos.z - Math.sin(camYaw) * shoulderOffset
    );

    const desiredDir = new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch),
      -Math.sin(camPitch),
      Math.cos(camYaw) * Math.cos(camPitch)
    ).normalize();

    const hitDist = raycastObstacles(
      { x: pivot.x, y: pivot.y, z: pivot.z },
      { x: desiredDir.x, y: desiredDir.y, z: desiredDir.z },
      camDist
    );
    const safeDist = hitDist !== null ? Math.max(0.9, hitDist - 0.35) : camDist;

    const desiredCamPos = pivot.clone().addScaledVector(desiredDir, safeDist);
    const minGround = getTerrainHeight(desiredCamPos.x, desiredCamPos.z) + 0.55;
    if (desiredCamPos.y < minGround) desiredCamPos.y = minGround;

    camera.position.lerp(desiredCamPos, 0.28);

    // Subtle tactile screen shake decay
    if (store.screenShake > 0.01) {
      const shakeAmt = store.screenShake * 0.14;
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
      useGameStore.setState({ screenShake: Math.max(0, store.screenShake - dt * 3.8) });
    }

    const lookAtPoint = pivot.clone().addScaledVector(desiredDir, -12);
    camera.lookAt(lookAtPoint);
  });

  const players = useGameStore((s) => s.players);
  const sessionId = useGameStore((s) => s.sessionId);
  const crownHolderId = useGameStore((s) => s.crownHolderId);
  const localPlayer = sessionId ? players[sessionId] : null;

  return (
    <>
      {localPlayer && (
        <group ref={localMeshGroupRef}>
          <CharacterModel
            color={localPlayer.color}
            username={localPlayer.username}
            anim={localPlayer.anim}
            equippedWeapon={localPlayer.equippedWeapon}
            alive={localPlayer.alive}
            hasCrown={crownHolderId === localPlayer.sessionId}
          />
        </group>
      )}
      {Object.values(players)
        .filter((p) => p.sessionId !== sessionId)
        .map((p) => (
          <RemotePlayer
            key={p.sessionId}
            player={p}
            hasCrown={crownHolderId === p.sessionId}
          />
        ))}
    </>
  );
}

export function GameScene() {
  const loot = useGameStore((s) => s.loot);
  const safeZone = useGameStore((s) => s.safeZone);
  const chaosEvent = useGameStore((s) => s.chaosEvent);
  const quality = useGameStore((s) => s.settings.graphicsQuality);

  const dpr: [number, number] = quality === 'low' ? [0.75, 1] : quality === 'medium' ? [1, 1.5] : [1, 2];

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ fov: 62, near: 0.1, far: 300, position: [0, 6, 44] }}
      className="h-full w-full"
    >
      <IslandEnvironment loot={loot} safeZone={safeZone} chaosEvent={chaosEvent} shadows={quality !== 'low'} />
      <GameplayController />
      <CombatEffects />
    </Canvas>
  );
}
