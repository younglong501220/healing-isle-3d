import * as THREE from 'three';

/**
 * 全島天氣：晴朗、細雨、落英（櫻花瓣）。
 * 天氣每隔一段時間會自己換，也可以點頂端的天氣按鈕切換。
 * 雨停之後天空會掛一道彩虹。
 */

export type IslandWeather = 'clear' | 'rain' | 'blossom';

export const ISLAND_WEATHER: Record<IslandWeather, { label: string; emoji: string; effect: string }> = {
  clear: { label: '晴朗', emoji: '☀️', effect: '遊客正常來訪' },
  rain: { label: '細雨', emoji: '🌧️', effect: '田園作物長得快 50%，遊客少一點，但泡湯的客人更開心' },
  blossom: { label: '落英', emoji: '🌸', effect: '母雞多下蛋，遊客變多，小費加成' },
};

export const WEATHER_ORDER: IslandWeather[] = ['clear', 'rain', 'blossom'];

const RAIN_COUNT = 650;
const PETAL_COUNT = 240;
const _m = new THREE.Object3D();

interface Particle {
  x: number;
  y: number;
  z: number;
  s: number;
  ph: number;
}

export class WeatherSystem {
  readonly group = new THREE.Group();
  weather: IslandWeather = 'clear';
  /** 距離下次自動換天氣還有幾秒 */
  private timer = 80 + Math.random() * 40;
  private rainMesh: THREE.InstancedMesh;
  private rainMat: THREE.MeshBasicMaterial;
  private petalMesh: THREE.InstancedMesh;
  private petalMat: THREE.MeshBasicMaterial;
  private rain: Particle[] = [];
  private petals: Particle[] = [];
  private rainbow: THREE.Group;
  private rainbowMats: THREE.MeshBasicMaterial[] = [];
  private rainbowTime = 0;
  /** 0 = 完全晴朗，1 = 雨下得最大（用來讓天空變灰） */
  rainAmount = 0;
  blossomAmount = 0;
  private area = 40;

  /** 畫質：粒子數量比例（1 = 全部） */
  setDensity(f: number): void {
    const k = Math.min(1, Math.max(0.1, f));
    this.rainMesh.count = Math.round(RAIN_COUNT * k);
    this.petalMesh.count = Math.round(PETAL_COUNT * k);
  }

  constructor(private onChange: (w: IslandWeather, auto: boolean) => void) {
    const rainGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.9, 3);
    this.rainMat = new THREE.MeshBasicMaterial({ color: 0xd4f1ff, transparent: true, opacity: 0, depthWrite: false });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, this.rainMat, RAIN_COUNT);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rain.push({ x: Math.random() - 0.5, y: Math.random() * 26, z: Math.random() - 0.5, s: 16 + Math.random() * 6, ph: 0 });
    }
    this.group.add(this.rainMesh);

    const petalGeo = new THREE.PlaneGeometry(0.32, 0.2);
    this.petalMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false });
    this.petalMesh = new THREE.InstancedMesh(petalGeo, this.petalMat, PETAL_COUNT);
    this.petalMesh.frustumCulled = false;
    this.petalMesh.visible = false;
    const palette = [0xffb7c5, 0xffd1dc, 0xffa4ba, 0xffe3ec];
    const c = new THREE.Color();
    for (let i = 0; i < PETAL_COUNT; i++) {
      c.set(palette[i % palette.length]);
      this.petalMesh.setColorAt(i, c);
      this.petals.push({ x: Math.random() - 0.5, y: Math.random() * 22, z: Math.random() - 0.5, s: 1 + Math.random(), ph: Math.random() * 6.28 });
    }
    this.group.add(this.petalMesh);

    // 雨後彩虹
    this.rainbow = new THREE.Group();
    const colors = [0xff7b7b, 0xffb86b, 0xffe36b, 0x8de08a, 0x7ec8ff, 0xb59cff];
    colors.forEach((col, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, fog: false });
      this.rainbowMats.push(mat);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(70 - i * 2.2, 1.1, 6, 64, Math.PI), mat);
      this.rainbow.add(arc);
    });
    this.rainbow.position.set(10, -6, -120);
    this.rainbow.visible = false;
    this.group.add(this.rainbow);
  }

  setWeather(w: IslandWeather, auto = false): void {
    if (w === this.weather) return;
    if (this.weather === 'rain' && w !== 'rain') this.rainbowTime = 28;
    this.weather = w;
    this.timer = w === 'clear' ? 90 + Math.random() * 60 : 55 + Math.random() * 35;
    this.onChange(w, auto);
  }

  cycle(): void {
    const i = WEATHER_ORDER.indexOf(this.weather);
    this.setWeather(WEATHER_ORDER[(i + 1) % WEATHER_ORDER.length]);
  }

  /** 遊客多久來一位的倍率（越大越慢） */
  get visitorSpawnMul(): number {
    return this.weather === 'rain' ? 1.4 : this.weather === 'blossom' ? 0.75 : 1;
  }

  /** 遊客小費倍率 */
  get tipMul(): number {
    return this.weather === 'blossom' ? 1.25 : 1;
  }

  update(dt: number, time: number, center: THREE.Vector3, wide: boolean, nightFactor: number): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      const r = Math.random();
      let next: IslandWeather = 'clear';
      if (this.weather === 'clear') next = r < 0.55 ? 'rain' : 'blossom';
      this.setWeather(next, true);
    }
    this.area = THREE.MathUtils.damp(this.area, wide ? 110 : 34, 3, dt);

    this.rainAmount = THREE.MathUtils.damp(this.rainAmount, this.weather === 'rain' ? 1 : 0, 1.2, dt);
    this.blossomAmount = THREE.MathUtils.damp(this.blossomAmount, this.weather === 'blossom' ? 1 : 0, 1.2, dt);

    // 雨
    this.rainMat.opacity = this.rainAmount * 0.55;
    this.rainMesh.visible = this.rainMat.opacity > 0.02;
    if (this.rainMesh.visible) {
      const scale = this.area / 40;
      for (let i = 0; i < this.rainMesh.count; i++) {
        const d = this.rain[i];
        d.y -= d.s * dt;
        if (d.y < -0.5) {
          d.y = 24 + Math.random() * 4;
          d.x = Math.random() - 0.5;
          d.z = Math.random() - 0.5;
        }
        _m.position.set(center.x + d.x * this.area, d.y, center.z + d.z * this.area);
        _m.rotation.set(0, 0, -0.12);
        _m.scale.set(scale, 1, scale);
        _m.updateMatrix();
        this.rainMesh.setMatrixAt(i, _m.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // 花瓣
    this.petalMat.opacity = this.blossomAmount * 0.92;
    this.petalMesh.visible = this.petalMat.opacity > 0.02;
    if (this.petalMesh.visible) {
      const scale = Math.max(1, this.area / 34);
      for (let i = 0; i < this.petalMesh.count; i++) {
        const p = this.petals[i];
        p.y -= p.s * 1.1 * dt;
        p.x += (0.012 + Math.sin(time * 1.3 + p.ph) * 0.008) * dt;
        if (p.y < -0.2 || p.x > 0.5) {
          p.y = 18 + Math.random() * 4;
          p.x = Math.random() - 0.6;
          p.z = Math.random() - 0.5;
        }
        _m.position.set(center.x + p.x * this.area, p.y, center.z + p.z * this.area);
        _m.rotation.set(time * p.s + p.ph, time * 0.7 + p.ph, 0);
        _m.scale.setScalar(scale);
        _m.updateMatrix();
        this.petalMesh.setMatrixAt(i, _m.matrix);
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
    }

    // 彩虹
    if (this.rainbowTime > 0) this.rainbowTime -= dt;
    const want = this.rainbowTime > 0 && this.weather !== 'rain' ? (1 - nightFactor) * 0.55 : 0;
    const cur = this.rainbowMats[0].opacity;
    const next = THREE.MathUtils.damp(cur, want, 1.5, dt);
    this.rainbowMats.forEach((m) => (m.opacity = next));
    this.rainbow.visible = next > 0.01;
  }
}
