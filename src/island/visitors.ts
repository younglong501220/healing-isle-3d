import * as THREE from 'three';
import { createGuestMesh } from '../zones/onsen/characters';
import type { GuestType } from '../zones/onsen/types';
import type { ZoneId } from './host';

/**
 * 島上巡遊的動物遊客：從中央廣場出發，沿木橋依序逛三個區域，
 * 每到一區就在那裡消費；三區都逛完，離開前再留下一筆小費。
 */

export interface ZoneRoute {
  /** 橋在廣場這一端 */
  bridgeStart: THREE.Vector3;
  /** 橋在區域這一端 */
  bridgeEnd: THREE.Vector3;
  /** 區域裡的停留點 */
  stop: THREE.Vector3;
}

interface Visitor {
  mesh: THREE.Group;
  path: THREE.Vector3[];
  /** path 上哪些點要停下來消費（對應區域） */
  stops: Map<number, ZoneId>;
  index: number;
  wait: number;
  speed: number;
  phase: number;
  visited: Set<ZoneId>;
  state: 'appear' | 'walk' | 'leave';
  t: number;
}

const TYPES: GuestType[] = ['capybara', 'snowmonkey', 'duckling', 'otter'];
const SCALE = 0.58;
const LIFT = 0.3;
const PLAZA_SPAWN = new THREE.Vector3(0, 0.05, 1.6);

export interface VisitorEvents {
  onSpend: (zone: ZoneId, worldPos: THREE.Vector3) => void;
  onTourDone: (worldPos: THREE.Vector3) => void;
}

export class IslandVisitors {
  readonly group = new THREE.Group();
  private visitors: Visitor[] = [];
  private spawnTimer = 6;
  /** 魅力值越高，遊客來得越勤 */
  charm = 0;
  maxVisitors = 6;
  /** 天氣影響：越大來得越慢 */
  spawnMul = 1;

  constructor(
    private routes: Record<ZoneId, ZoneRoute>,
    private events: VisitorEvents,
    private bridgeHeight: (p: THREE.Vector3) => number,
  ) {}

  get count(): number {
    return this.visitors.length;
  }

  private buildPath(order: ZoneId[]): { path: THREE.Vector3[]; stops: Map<number, ZoneId> } {
    const path: THREE.Vector3[] = [PLAZA_SPAWN.clone()];
    const stops = new Map<number, ZoneId>();
    for (const z of order) {
      const r = this.routes[z];
      path.push(r.bridgeStart.clone(), r.bridgeEnd.clone(), r.stop.clone());
      stops.set(path.length - 1, z);
      path.push(r.bridgeEnd.clone(), r.bridgeStart.clone());
    }
    path.push(PLAZA_SPAWN.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, 0.6)));
    return { path, stops };
  }

  private spawn(): void {
    const type = TYPES[Math.floor(Math.random() * TYPES.length)];
    const mesh = createGuestMesh(type);
    mesh.scale.setScalar(0.001);
    mesh.position.copy(PLAZA_SPAWN);
    mesh.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    this.group.add(mesh);
    const order = (['onsen', 'cafe', 'farm'] as ZoneId[]).sort(() => Math.random() - 0.5);
    const { path, stops } = this.buildPath(order);
    this.visitors.push({
      mesh,
      path,
      stops,
      index: 1,
      wait: 0,
      speed: 1.9 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      visited: new Set(),
      state: 'appear',
      t: 0,
    });
  }

  update(dt: number, elapsed: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      if (this.visitors.length < this.maxVisitors) this.spawn();
      const base = 16 - Math.min(9, this.charm * 0.12);
      this.spawnTimer = (base + Math.random() * 5) * this.spawnMul;
    }

    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      v.t += dt;
      if (v.state === 'appear') {
        const s = Math.min(1, v.t / 0.5) * SCALE;
        v.mesh.scale.setScalar(Math.max(0.001, s));
        if (v.t >= 0.5) v.state = 'walk';
      }
      if (v.state === 'leave') {
        const s = Math.max(0, 1 - v.t / 0.6) * SCALE;
        v.mesh.scale.setScalar(Math.max(0.001, s));
        if (v.t >= 0.6) {
          this.group.remove(v.mesh);
          this.visitors.splice(i, 1);
        }
        continue;
      }
      if (v.wait > 0) {
        v.wait -= dt;
        v.mesh.position.y = this.bridgeHeight(v.mesh.position) + LIFT + Math.abs(Math.sin(elapsed * 3 + v.phase)) * 0.04;
        continue;
      }
      const target = v.path[v.index];
      const pos = v.mesh.position;
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const step = v.speed * dt;
      if (dist <= step) {
        pos.x = target.x;
        pos.z = target.z;
        const zone = v.stops.get(v.index);
        if (zone) {
          v.wait = 2.4 + Math.random() * 1.6;
          v.visited.add(zone);
          this.events.onSpend(zone, pos.clone().setY(pos.y + 1.1));
        }
        v.index++;
        if (v.index >= v.path.length) {
          if (v.visited.size === 3) this.events.onTourDone(pos.clone().setY(pos.y + 1.1));
          v.state = 'leave';
          v.t = 0;
        }
      } else {
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        v.mesh.rotation.y = Math.atan2(dx, dz);
      }
      pos.y = this.bridgeHeight(pos) + LIFT + Math.abs(Math.sin(elapsed * 9 + v.phase)) * 0.06;
      v.mesh.rotation.z = Math.sin(elapsed * 9 + v.phase) * 0.06;
    }
  }

  dispose(): void {
    this.visitors.forEach((v) => this.group.remove(v.mesh));
    this.visitors = [];
  }
}
