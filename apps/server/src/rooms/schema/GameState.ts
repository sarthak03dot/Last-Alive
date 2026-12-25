import { Schema, type, MapSchema, ArraySchema } from '@colyseus/schema';

export class PlayerState extends Schema {
  @type('string') sessionId = '';
  @type('string') userId = '';
  @type('string') username = 'Player';
  @type('string') color = 'crimson';
  @type('boolean') isHost = false;
  @type('boolean') isBot = false;
  @type('boolean') ready = false;
  @type('boolean') connected = true;
  @type('boolean') alive = true;

  // Position & orientation
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
  @type('number') vx = 0;
  @type('number') vy = 0;
  @type('number') vz = 0;
  @type('number') yaw = 0;
  @type('number') pitch = 0;
  @type('boolean') grounded = true;
  @type('string') stance = 'standing';
  @type('string') anim = 'idle';

  // Vitals
  @type('number') health = 100;
  @type('number') armour = 0;

  // Weapons & inventory
  @type('string') equippedWeapon = 'pistol';
  @type('boolean') hasPistol = true;
  @type('boolean') hasRifle = false;
  @type('boolean') hasShotgun = false;

  @type('number') ammoPistolMag = 12;
  @type('number') ammoPistolReserve = 36;
  @type('number') ammoRifleMag = 0;
  @type('number') ammoRifleReserve = 0;
  @type('number') ammoShotgunMag = 0;
  @type('number') ammoShotgunReserve = 0;

  @type('boolean') isReloading = false;
  @type('number') reloadEndTime = 0;

  // Stats
  @type('number') kills = 0;
  @type('number') deaths = 0;
  @type('number') survivalTime = 0;
  @type('string') eliminationCause = '';
  @type('number') lastProcessedSeq = 0;
}

export class LootItemState extends Schema {
  @type('string') id = '';
  @type('string') type = 'health_small';
  @type('number') x = 0;
  @type('number') y = 0;
  @type('number') z = 0;
  @type('boolean') collected = false;
}

export class SafeZoneState extends Schema {
  @type('number') centerX = 0;
  @type('number') centerZ = 0;
  @type('number') radius = 62;
  @type('number') targetRadius = 42;
  @type('number') phase = 0;
  @type('boolean') shrinking = false;
  @type('number') phaseTimeRemaining = 18;
  @type('number') damagePerSec = 0;
}

export class KillFeedEntry extends Schema {
  @type('string') id = '';
  @type('string') killerName = '';
  @type('string') victimName = '';
  @type('string') cause = 'weapon';
  @type('string') weaponId = '';
  @type('number') timestamp = 0;
}

export class GameState extends Schema {
  @type('string') roomCode = '';
  @type('string') phase = 'lobby'; // lobby | countdown | playing | ended
  @type('string') mapId = 'small_island';
  @type('number') countdownSec = 0;
  @type('number') matchTimeSec = 0;
  @type('number') maxMatchDurationSec = 300;
  @type('number') aliveCount = 0;
  @type('string') winnerId = '';
  @type('string') winnerName = '';
  @type('boolean') isDraw = false;
  @type('string') endReason = '';
  @type('string') hostSessionId = '';
  @type('string') chaosEvent = 'none';
  @type('string') crownHolderId = '';
  @type('boolean') airdropSpawned = false;
  @type('boolean') finalDuel = false;

  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: LootItemState }) loot = new MapSchema<LootItemState>();
  @type(SafeZoneState) safeZone = new SafeZoneState();
  @type([KillFeedEntry]) killFeed = new ArraySchema<KillFeedEntry>();
}
