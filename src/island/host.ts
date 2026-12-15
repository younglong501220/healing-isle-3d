import * as THREE from 'three';

export type ZoneId = 'onsen' | 'cafe' | 'farm';
export type FocusId = 'island' | ZoneId;
export type TimeOfDayPhase = 'dawn' | 'day' | 'sunset' | 'night';

/** 全島共用的錢包：三個區域的收入與花費都進出同一個金幣數。 */
export class Wallet {
  private value: number;
  private listeners = new Set<(coins: number) => void>();

  constructor(initial: number) {
    this.value = initial;
  }

  get coins(): number {
    return this.value;
  }

  set coins(v: number) {
    if (!Number.isFinite(v)) return;
    this.value = v;
    this.listeners.forEach((fn) => fn(v));
  }

  subscribe(fn: (coins: number) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

/** 島嶼引擎提供給每個區域的共用資源。 */
export interface ZoneHost {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  overlayEl: HTMLElement;
  wallet: Wallet;
  isSoftwareGl: boolean;
  /** 這個區域目前是不是鏡頭對準、可以點擊的區域 */
  isActive(): boolean;
}

export interface DayNightInfo {
  /** 0..1，一整天的進度 */
  p: number;
  phase: TimeOfDayPhase;
  /** 0 = 白天，1 = 深夜 */
  nightFactor: number;
  cycleTime: number;
}

export interface FocusView {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
}

export interface IslandZone {
  readonly scene: THREE.Scene;
  readonly focusView: FocusView;
  update(dt: number, elapsed: number): void;
  postRender(): void;
  setDayNight(info: DayNightInfo): void;
  onPointerDown(e: PointerEvent): void;
  onPointerUp(e: PointerEvent): void;
  onPointerMove(e: PointerEvent): void;
  setSoundEnabled(on: boolean): void;
  unlockAudio(): void;
  dispose(): void;
}

/** 把區域內的座標換成螢幕座標（區域本身有位移，所以要先轉成世界座標）。 */
const _v = new THREE.Vector3();
export function projectZonePoint(
  scene: THREE.Object3D,
  local: THREE.Vector3,
  camera: THREE.Camera,
  canvas: HTMLElement,
): { x: number; y: number; visible: boolean } {
  _v.copy(local);
  scene.localToWorld(_v);
  _v.project(camera);
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  return {
    x: (_v.x * 0.5 + 0.5) * width,
    y: (-_v.y * 0.5 + 0.5) * height,
    visible: _v.z < 1 && _v.z > -1,
  };
}
