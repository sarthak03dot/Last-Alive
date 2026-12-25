import { z } from 'zod';
import { CHARACTER_COLOR_ORDER, GAME_CONSTANTS, WEAPON_ORDER } from '../constants';

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(GAME_CONSTANTS.ROOM_CODE_LENGTH, 'Room code must be exactly 6 characters')
  .regex(/^[A-Z0-9]+$/, 'Room code must be alphanumeric');

export const usernameSchema = z
  .string()
  .trim()
  .min(2, 'Username must be at least 2 characters')
  .max(18, 'Username must be at most 18 characters')
  .regex(/^[a-zA-Z0-9 _-]+$/, 'Username contains invalid characters');

export const colorIdSchema = z.enum(CHARACTER_COLOR_ORDER as [string, ...string[]]);

export const weaponIdSchema = z.enum(WEAPON_ORDER as [string, ...string[]]);

export const joinOptionsSchema = z.object({
  username: usernameSchema.optional(),
  color: colorIdSchema.optional(),
  userId: z.string().trim().min(1).max(64).optional(),
  roomCode: roomCodeSchema.optional(),
  isCreate: z.boolean().optional(),
  isSolo: z.boolean().optional(),
});

export const clientInputSchema = z.object({
  seq: z.number().int().nonnegative(),
  moveX: z.number().finite().min(-1.1).max(1.1),
  moveZ: z.number().finite().min(-1.1).max(1.1),
  yaw: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4),
  pitch: z.number().finite().min(-1.45).max(1.45),
  sprint: z.boolean(),
  crouch: z.boolean(),
  jump: z.boolean(),
  dt: z.number().finite().positive().max(0.25),
});

export const shootMessageSchema = z.object({
  weaponId: weaponIdSchema,
  yaw: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4),
  pitch: z.number().finite().min(-1.45).max(1.45),
});

export const switchWeaponSchema = z.object({
  weaponId: weaponIdSchema,
});

export const setColorSchema = z.object({
  color: colorIdSchema,
});

export const setReadySchema = z.object({
  ready: z.boolean(),
});

export const interactSchema = z.object({
  lootId: z.string().trim().min(1).max(64).optional(),
});

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidRoomCode(raw: string): boolean {
  return roomCodeSchema.safeParse(raw).success;
}
