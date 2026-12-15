import * as THREE from 'three';

export type GuestType = 'capybara' | 'snowmonkey' | 'duckling' | 'otter';

export type GuestState =
  | 'ENTERING'
  | 'WALKING_TO_POOL'
  | 'SOAKING'
  | 'WALKING_TO_REST'
  | 'RESTING'
  | 'LEAVING';

export interface HudSnapshot {
  coins: number;
  stars: number;
  guestCount: number;
  maxGuests: number;
  yuzuLevel: number;
  teaLevel: number;
  chairLevel: number;
  maxFacilityLevel: number;
  staffLevel: number;
  maxStaffLevel: number;
  waterCleanliness: number;
  tidiness: number;
  upkeepCost: number;
  upkeepSecondsLeft: number;
  isChangingWater: boolean;
  isNight: boolean;
  yuzuFeverTimer: number;
  yuzuCooldown: number;
  isStackingBonus: boolean;
  maxStackHeight: number;
  soundEnabled: boolean;
  snacksSold: number;
}

export const FACILITY_COSTS = {
  yuzu: [100, 220, 420] as const,
  tea: [150, 320, 560] as const,
  chair: [200, 400, 680] as const,
};

export const MAINTENANCE_COSTS = {
  changeWater: 30,
  tidyCourtyard: 20,
  staffUpgrade: [0, 140, 320] as const, // Lv1 -> Lv2: 140, Lv2 -> Lv3: 320
};

export interface LanternInstance {
  light: THREE.PointLight;
  coreMat: THREE.MeshStandardMaterial;
  phase: number;
}

export interface PoolSlot {
  pos: THREE.Vector3;
  rotY: number;
  occupant: GuestAgent | null;
}

export interface RestTower {
  id: number;
  basePos: THREE.Vector3;
  rotY: number;
  members: GuestAgent[];
  incomingCount: number;
}

export interface GuestAgent {
  id: string;
  type: GuestType;
  mesh: THREE.Group;
  state: GuestState;
  waypoints: THREE.Vector3[];
  targetSlot: PoolSlot | null;
  targetTower: RestTower | null;
  stackLayer: number;
  timer: number;
  heartTimer: number;
  stackCoinTimer: number;
  waddlePhase: number;
  speed: number;
}
