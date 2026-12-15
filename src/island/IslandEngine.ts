import * as THREE from 'three';
import { qualityStore, QUALITY_SPECS, type Quality } from './quality';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OnsenEngine } from '../zones/onsen/OnsenEngine';
import type { HudSnapshot as OnsenHud } from '../zones/onsen/types';
import { DreamIslandEngine } from '../zones/cafe/DreamIslandEngine';
import type { GameSnapshot as CafeHud } from '../zones/cafe/constants';
import { PastoralEngine } from '../zones/farm/PastoralEngine';
import type { GameHudState as FarmHud, ModalInfo as FarmModal } from '../zones/farm/types';
import {
  DayNightInfo,
  FocusId,
  Pantry,
  PANTRY_META,
  type PantryId,
  IslandZone,
  TimeOfDayPhase,
  Wallet,
  ZoneHost,
  ZoneId,
} from './host';
import { buildBridge, buildIslet, buildPlaza } from './terrain';
import { IslandVisitors, type ZoneRoute } from './visitors';
import { ISLAND_WEATHER, WeatherSystem, type IslandWeather } from './weather';
import { DECOR_BY_ID, DecorManager, type DecorHud, type DecorId, type DecorSave } from './decor';

export const DAY_NIGHT_DURATION = 300;
export const START_COINS = 200;

/** 三個區域在島上的位置（世界座標） */
export const ZONE_LAYOUT: Record<ZoneId, { center: THREE.Vector3; radius: number }> = {
  onsen: { center: new THREE.Vector3(-25, 0, -14), radius: 13.6 },
  farm: { center: new THREE.Vector3(25, 0, -14), radius: 16.4 },
  cafe: { center: new THREE.Vector3(0, 0, 24), radius: 13.4 },
};
const PLAZA_RADIUS = 7.4;

const SKY_DAWN = new THREE.Color(0xfbcfe8);
const SKY_DAY = new THREE.Color(0xa6e5ff);
const SKY_SUNSET = new THREE.Color(0xfb923c);
const SKY_DUSK = new THREE.Color(0x4c3575);
const SKY_NIGHT = new THREE.Color(0x0f172a);
const SUN_DAWN = new THREE.Color(0xffcdb2);
const SUN_DAY = new THREE.Color(0xfff5db);
const SUN_SUNSET = new THREE.Color(0xff8c42);
const SUN_NIGHT = new THREE.Color(0x93c5fd);
const HEMI_SKY_DAY = new THREE.Color(0xfff9e8);
const HEMI_SKY_SUNSET = new THREE.Color(0xffb4a2);
const HEMI_SKY_NIGHT = new THREE.Color(0x3b4d7a);
const HEMI_GND_DAY = new THREE.Color(0x76b865);
const HEMI_GND_NIGHT = new THREE.Color(0x1e293b);

export interface IslandHud {
  coins: number;
  focus: FocusId;
  phase: TimeOfDayPhase;
  cycleProgress: number;
  nightFactor: number;
  soundEnabled: boolean;
  pantry: Record<PantryId, number>;
  visitors: number;
  toursDone: number;
  decor: DecorHud;
  weather: IslandWeather;
}

export interface IslandCallbacks {
  onIslandHud: (hud: IslandHud) => void;
  onOnsenHud: (hud: OnsenHud) => void;
  onCafeHud: (hud: CafeHud) => void;
  onFarmHud: (hud: FarmHud) => void;
  onFloatingText: (x: number, y: number, text: string, isGold: boolean) => void;
  onFarmModal: (modal: FarmModal) => void;
  onToast: (msg: string) => void;
  onContextLost: (lost: boolean) => void;
}

export interface IslandSave {
  v: 1;
  coins: number;
  cycleTime: number;
  soundEnabled: boolean;
  pantry?: Record<PantryId, number>;
  toursDone?: number;
  decor?: DecorSave;
  weather?: IslandWeather;
  onsen: ReturnType<OnsenEngine['toSaveData']>;
  cafe: ReturnType<DreamIslandEngine['toSaveData']>;
  farm: ReturnType<PastoralEngine['toSaveData']>;
}

const DETAIL_LAYER = 4;
const _detailPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class IslandEngine {
  readonly wallet = new Wallet(START_COINS);
  readonly pantry = new Pantry();
  private visitors!: IslandVisitors;
  private bridges: { start: THREE.Vector3; end: THREE.Vector3 }[] = [];
  private toursDone = 0;
  readonly decor = new DecorManager();
  private weather!: WeatherSystem;
  private skyTint = new THREE.Color(0x9aa7b4);
  readonly onsen: OnsenEngine;
  readonly cafe: DreamIslandEngine;
  readonly farm: PastoralEngine;

  private container: HTMLElement;
  private callbacks: IslandCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private scene = new THREE.Scene();
  private envRT: THREE.WebGLRenderTarget;
  private zones: Record<ZoneId, IslandZone>;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private skyColor = SKY_DAY.clone();
  private fog: THREE.FogExp2;
  private oceanGeo: THREE.PlaneGeometry;
  private clouds: THREE.Group[] = [];
  private starMat!: THREE.PointsMaterial;
  private moonMat!: THREE.MeshBasicMaterial;

  private focus: FocusId = 'island';
  private flyGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private cycleTime = DAY_NIGHT_DURATION * 0.25;
  private dayNight: DayNightInfo = { p: 0.25, phase: 'day', nightFactor: 0, cycleTime: 0 };
  private soundEnabled = true;
  private audioUnlocked = false;
  private pointerDown = { x: 0, y: 0 };

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudTimer = 0;
  private quality: Quality = 'high';
  private oceanFrame = 0;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fpsWarmup = 6;
  private unsubQuality: (() => void) | null = null;
  /** 各區的點光源（燈籠、爐火、路燈）：白天全部關掉，省下每個像素的計算 */
  private pointLights: THREE.PointLight[] = [];
  private pointLightsOn: boolean | null = null;
  /** 遠處細節：各區的小物件清單（定時重新整理），和下次檢查的倒數 */
  private details: { mesh: THREE.Mesh; r: number; zone: ZoneId }[] = [];
  private detailListTimer = 0;
  private detailTimer = 0;
  /** 測試用：關掉遠處細節省略 */
  detailCullEnabled = true;
  /** 被操作區蓋住的右側／下方像素 */
  private insetRight = 0;
  private insetBottom = 0;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(container: HTMLElement, overlayRoot: HTMLElement, callbacks: IslandCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 420);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.scene.background = this.skyColor;
    this.fog = new THREE.FogExp2(this.skyColor.getHex(), 0.0045);
    this.scene.fog = this.fog;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.minPolarAngle = 0.2;
    this.controls.addEventListener('start', () => {
      this.flyGoal = null;
    });

    // 全島共用的光源
    this.hemiLight = new THREE.HemisphereLight(0xfff9e8, 0x76b865, 0.86);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.1);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.rimLight = new THREE.DirectionalLight(0xcceeff, 0.35);
    this.rimLight.position.set(-30, 24, -32);
    this.scene.add(this.rimLight);

    this.oceanGeo = this.buildOcean();
    this.buildSkyDecor();
    this.buildIslandTerrain();

    // 三個區域：每個區域一個子場景，放到島上的位置
    const makeHost = (id: ZoneId): ZoneHost => {
      const overlay = document.createElement('div');
      overlay.className = 'pointer-events-none absolute inset-0 overflow-hidden';
      overlay.dataset.zone = id;
      overlayRoot.appendChild(overlay);
      return {
        renderer: this.renderer,
        camera: this.camera,
        overlayEl: overlay,
        wallet: this.wallet,
        pantry: this.pantry,
        isSoftwareGl: this.isSoftwareGl,
        isActive: () => this.focus === id,
      };
    };

    this.onsen = new OnsenEngine(makeHost('onsen'), {
      onHudUpdate: callbacks.onOnsenHud,
      onToast: callbacks.onToast,
    });
    this.cafe = new DreamIslandEngine(makeHost('cafe'), {
      onSnapshot: callbacks.onCafeHud,
      onToast: callbacks.onToast,
      onSoundStateChange: () => {},
    });
    this.farm = new PastoralEngine(makeHost('farm'), {
      onHudChange: callbacks.onFarmHud,
      onFloatingText: callbacks.onFloatingText,
      onOpenModal: callbacks.onFarmModal,
    });
    this.zones = { onsen: this.onsen, cafe: this.cafe, farm: this.farm };
    (Object.keys(this.zones) as ZoneId[]).forEach((id) => {
      const z = this.zones[id];
      z.scene.position.copy(ZONE_LAYOUT[id].center);
      z.scene.updateMatrixWorld(true);
      this.scene.add(z.scene);
    });

    this.wallet.subscribe(() => this.emitHud());
    this.pantry.subscribe(() => this.emitHud());

    this.buildVisitors();
    this.scene.add(this.decor.group);
    this.weather = new WeatherSystem((w, auto) => this.onWeatherChanged(w, auto));
    this.scene.add(this.weather.group);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
    window.addEventListener('resize', this.handleResize);

    this.scene.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight) this.pointLights.push(o as THREE.PointLight);
    });
    this.applyQuality(qualityStore.get());
    this.unsubQuality = qualityStore.subscribe((q) => this.applyQuality(q));

    this.applyFocusLimits();
    const view = this.getFocusView('island');
    this.camera.position.copy(view.pos);
    this.controls.target.copy(view.target);
    this.controls.update();

    this.applyDayNight(0);
    this.emitHud();
    this.tick();
  }

  // ==================== 場景 ====================

  private buildOcean(): THREE.PlaneGeometry {
    const geo = new THREE.PlaneGeometry(320, 320, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3ab6e8,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
    });
    const ocean = new THREE.Mesh(geo, mat);
    ocean.position.y = -0.68;
    ocean.receiveShadow = true;
    this.scene.add(ocean);
    return geo;
  }

  private buildSkyDecor(): void {
    // 雲
    const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    for (let i = 0; i < 9; i++) {
      const cloud = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.6 + (p === 1 ? 0.6 : 0), 12, 10), puffMat);
        puff.position.set((p - 1) * 1.6, p === 1 ? 0.5 : 0, 0);
        puff.scale.y = 0.72;
        cloud.add(puff);
      }
      cloud.position.set(-70 + i * 17, 20 + (i % 3) * 3, -45 + (i % 4) * 9);
      cloud.userData.speed = 0.5 + (i % 3) * 0.2;
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }

    // 星空
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 150 + Math.random() * 25;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 6;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xfff8dc,
      size: 1.1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const stars = new THREE.Points(geo, this.starMat);
    stars.frustumCulled = false;
    this.scene.add(stars);

    // 月亮
    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xfff6d5, transparent: true, opacity: 0, fog: false });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 24), this.moonMat);
    moon.position.set(-60, 62, -110);
    this.scene.add(moon);
  }

  private buildIslandTerrain(): void {
    this.scene.add(buildPlaza(PLAZA_RADIUS));
    // 溫泉與田園各放一座小島（咖啡吧原本就有自己的沙灘小島）
    this.scene.add(buildIslet(ZONE_LAYOUT.onsen.center, 12.8, ZONE_LAYOUT.onsen.radius));
    this.scene.add(buildIslet(ZONE_LAYOUT.farm.center, 15.6, ZONE_LAYOUT.farm.radius));
    const cafeBeachCenter = ZONE_LAYOUT.cafe.center.clone().add(new THREE.Vector3(0, 0, 0.5));
    this.scene.add(buildBridge(new THREE.Vector3(0, 0, 0), PLAZA_RADIUS, ZONE_LAYOUT.onsen.center, ZONE_LAYOUT.onsen.radius));
    this.scene.add(buildBridge(new THREE.Vector3(0, 0, 0), PLAZA_RADIUS, ZONE_LAYOUT.farm.center, ZONE_LAYOUT.farm.radius));
    this.scene.add(buildBridge(new THREE.Vector3(0, 0, 0), PLAZA_RADIUS, cafeBeachCenter, ZONE_LAYOUT.cafe.radius));
  }

  /** 橋的兩端（與 buildBridge 同樣的算法），給遊客走路用 */
  private bridgeEnds(to: THREE.Vector3, toRadius: number): { start: THREE.Vector3; end: THREE.Vector3; dir: THREE.Vector3 } {
    const dir = to.clone().setY(0).normalize();
    const start = dir.clone().multiplyScalar(PLAZA_RADIUS - 1.4);
    const end = to.clone().setY(0).addScaledVector(dir, -(toRadius - 1.4));
    return { start, end, dir };
  }

  private buildVisitors(): void {
    const routes = {} as Record<ZoneId, ZoneRoute>;
    (Object.keys(ZONE_LAYOUT) as ZoneId[]).forEach((id) => {
      const center = id === 'cafe' ? ZONE_LAYOUT.cafe.center.clone().add(new THREE.Vector3(0, 0, 0.5)) : ZONE_LAYOUT[id].center;
      const r = ZONE_LAYOUT[id].radius;
      const { start, end, dir } = this.bridgeEnds(center, r);
      this.bridges.push({ start: start.clone(), end: end.clone() });
      routes[id] = {
        bridgeStart: start.clone().addScaledVector(dir, -0.6),
        bridgeEnd: end.clone().addScaledVector(dir, 0.8),
        stop: end.clone().addScaledVector(dir, 2.6),
      };
    });
    this.visitors = new IslandVisitors(
      routes,
      {
        onSpend: (zone, world) => {
          const amount = Math.round(this.zones[zone].visitorSpend() * (this.weather?.tipMul ?? 1));
          this.wallet.coins += amount;
          this.floatAt(world, `💰+${amount}`, true);
        },
        onTourDone: (world) => {
          this.toursDone++;
          const tip = Math.round((20 + Math.min(40, this.toursDone) + Math.floor(this.decor.charm / 5)) * (this.weather?.tipMul ?? 1));
          this.wallet.coins += tip;
          this.floatAt(world, `🎒 逛完三區 小費 +${tip}`, true);
          if (this.toursDone === 1 || this.toursDone % 10 === 0) {
            this.callbacks.onToast(`🎒 已有 ${this.toursDone} 位遊客逛完溫泉、咖啡吧和田園！`);
          }
        },
      },
      (p) => this.groundHeight(p),
    );
    this.scene.add(this.visitors.group);
  }

  /** 遊客腳下的高度：在橋上就跟著拱橋，其他地方算地面 */
  private groundHeight(p: THREE.Vector3): number {
    for (const b of this.bridges) {
      const ab = b.end.clone().sub(b.start);
      const len = ab.length();
      const t = ((p.x - b.start.x) * ab.x + (p.z - b.start.z) * ab.z) / (len * len);
      if (t < 0 || t > 1) continue;
      const cx = b.start.x + ab.x * t;
      const cz = b.start.z + ab.z * t;
      if (Math.hypot(p.x - cx, p.z - cz) < 1.4) return 0.1 + Math.sin(t * Math.PI) * 0.18;
    }
    return 0.05;
  }

  private floatAt(world: THREE.Vector3, text: string, isGold: boolean): void {
    const v = world.clone().project(this.camera);
    if (v.z > 1 || v.z < -1) return;
    const canvas = this.renderer.domElement;
    const x = (v.x * 0.5 + 0.5) * (canvas.clientWidth || window.innerWidth);
    const y = (-v.y * 0.5 + 0.5) * (canvas.clientHeight || window.innerHeight);
    this.callbacks.onFloatingText(x, y, text, isGold);
  }

  // ==================== 鏡頭 ====================

  private getFocusView(id: FocusId): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const aspect = this.camera.aspect || 1.6;
    if (id === 'island') {
      const target = new THREE.Vector3(0, 0, 3);
      const dir = new THREE.Vector3(0, 0.78, 1).normalize();
      // 直式手機畫面比較窄，鏡頭要拉遠一點才看得到整座島
      const dist = 98 * Math.max(1, 1.45 / aspect);
      return { pos: target.clone().addScaledVector(dir, dist), target };
    }
    const zone = this.zones[id];
    const center = ZONE_LAYOUT[id].center;
    const target = zone.focusView.target.clone().add(center);
    const offset = zone.focusView.pos.clone().sub(zone.focusView.target);
    if (aspect < 1) offset.multiplyScalar(Math.min(1.7, 1 / aspect) * 0.92);
    return { pos: target.clone().add(offset), target };
  }

  private applyFocusLimits(): void {
    if (this.focus === 'island') {
      this.controls.minDistance = 30;
      this.controls.maxDistance = 190;
    } else {
      const v = this.zones[this.focus].focusView;
      this.controls.minDistance = v.minDistance;
      this.controls.maxDistance = v.maxDistance * (this.camera.aspect < 1 ? 1.7 : 1);
    }
    // 陰影範圍跟著目前看的區域
    const d = this.focus === 'island' ? 52 : 22;
    const cam = this.sunLight.shadow.camera;
    cam.left = -d;
    cam.right = d;
    cam.top = d;
    cam.bottom = -d;
    cam.near = 2;
    cam.far = 160;
    cam.updateProjectionMatrix();
  }

  setFocus(id: FocusId): void {
    if (this.decor.isMode) this.decor.setMode(false);
    this.focus = id;
    this.applyFocusLimits();
    this.flyGoal = this.getFocusView(id);
    this.emitHud();
  }

  getFocus(): FocusId {
    return this.focus;
  }

  // ==================== 日夜 ====================

  private applyDayNight(dt: number): void {
    this.cycleTime = (this.cycleTime + dt) % DAY_NIGHT_DURATION;
    const p = this.cycleTime / DAY_NIGHT_DURATION;

    let phase: TimeOfDayPhase = 'day';
    if (p < 0.15) phase = 'dawn';
    else if (p < 0.58) phase = 'day';
    else if (p < 0.72) phase = 'sunset';
    else if (p < 0.96) phase = 'night';
    else phase = 'dawn';

    let nightFactor = 0;
    if (p >= 0.62 && p < 0.75) nightFactor = (p - 0.62) / 0.13;
    else if (p >= 0.75 && p < 0.92) nightFactor = 1;
    else if (p >= 0.92) nightFactor = 1 - (p - 0.92) / 0.12;
    else if (p < 0.08) nightFactor = Math.max(0, 0.33 - (p / 0.08) * 0.33);
    nightFactor = THREE.MathUtils.clamp(nightFactor, 0, 1);

    if (p < 0.15) this.skyColor.lerpColors(SKY_DAWN, SKY_DAY, p / 0.15);
    else if (p < 0.58) this.skyColor.copy(SKY_DAY);
    else if (p < 0.66) this.skyColor.lerpColors(SKY_DAY, SKY_SUNSET, (p - 0.58) / 0.08);
    else if (p < 0.73) this.skyColor.lerpColors(SKY_SUNSET, SKY_DUSK, (p - 0.66) / 0.07);
    else if (p < 0.79) this.skyColor.lerpColors(SKY_DUSK, SKY_NIGHT, (p - 0.73) / 0.06);
    else if (p < 0.93) this.skyColor.copy(SKY_NIGHT);
    else this.skyColor.lerpColors(SKY_NIGHT, SKY_DAWN, (p - 0.93) / 0.07);
    const rain = this.weather?.rainAmount ?? 0;
    const blossom = this.weather?.blossomAmount ?? 0;
    if (rain > 0.001) this.skyColor.lerp(this.skyTint, rain * 0.45 * (1 - nightFactor * 0.6));
    if (blossom > 0.001) this.skyColor.lerp(SKY_DAWN, blossom * 0.18 * (1 - nightFactor));
    this.fog.color.copy(this.skyColor);
    // 鏡頭拉遠（手機直放時全島畫面特別遠）霧要跟著變淡，不然整座島會變灰
    const camDist = this.camera.position.distanceTo(this.controls.target);
    this.fog.density = (0.0045 + rain * 0.004) * Math.min(1, 75 / Math.max(1, camDist));

    // 太陽繞著目前看的地方轉
    const sunAngle = (p - 0.08) * Math.PI * 2;
    const focusTarget = this.controls.target;
    this.sunLight.target.position.copy(focusTarget);
    this.sunLight.position.set(
      focusTarget.x + Math.cos(sunAngle) * 40,
      Math.max(14, Math.sin(sunAngle) * 48 + 16),
      focusTarget.z + 28,
    );

    if (p >= 0.58 && p < 0.73) {
      this.sunLight.color.lerpColors(SUN_DAY, SUN_SUNSET, Math.sin(((p - 0.58) / 0.15) * Math.PI));
    } else if (nightFactor > 0.4) {
      this.sunLight.color.lerpColors(SUN_SUNSET, SUN_NIGHT, (nightFactor - 0.4) / 0.6);
    } else if (p < 0.15) {
      this.sunLight.color.lerpColors(SUN_DAWN, SUN_DAY, p / 0.15);
    } else {
      this.sunLight.color.copy(SUN_DAY);
    }

    this.hemiLight.intensity = THREE.MathUtils.lerp(0.86, 0.3, nightFactor);
    if (p >= 0.58 && p < 0.74) {
      this.hemiLight.color.lerpColors(HEMI_SKY_DAY, HEMI_SKY_SUNSET, Math.sin(((p - 0.58) / 0.16) * Math.PI));
    } else {
      this.hemiLight.color.lerpColors(HEMI_SKY_DAY, HEMI_SKY_NIGHT, nightFactor);
    }
    this.hemiLight.groundColor.lerpColors(HEMI_GND_DAY, HEMI_GND_NIGHT, nightFactor);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.1, 0.34, nightFactor) * (1 - rain * 0.35);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.35, 0.18, nightFactor);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.05, 0.86, nightFactor);

    this.starMat.opacity = Math.max(0, (nightFactor - 0.35) / 0.65) * 0.92;
    this.moonMat.opacity = nightFactor * 0.92;

    this.dayNight = { p, phase, nightFactor, cycleTime: this.cycleTime };
    this.onsen?.setDayNight(this.dayNight);
    this.cafe?.setDayNight(this.dayNight);
    this.farm?.setDayNight(this.dayNight);
  }

  /** 直接跳到下一個時段（清晨→白天→黃昏→夜晚） */
  skipTimeOfDay(): void {
    const p = this.cycleTime / DAY_NIGHT_DURATION;
    if (p < 0.15 || p >= 0.96) this.cycleTime = DAY_NIGHT_DURATION * 0.35;
    else if (p < 0.58) this.cycleTime = DAY_NIGHT_DURATION * 0.64;
    else if (p < 0.72) this.cycleTime = DAY_NIGHT_DURATION * 0.84;
    else this.cycleTime = DAY_NIGHT_DURATION * 0.06;
    this.applyDayNight(0);
    this.emitHud();
  }

  // ==================== 迴圈 ====================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.1);
    this.watchFps(rawDt);
    const time = this.clock.elapsedTime;

    if (this.flyGoal) {
      const k = 1 - Math.exp(-3.6 * dt);
      this.camera.position.lerp(this.flyGoal.pos, k);
      this.controls.target.lerp(this.flyGoal.target, k);
      if (
        this.camera.position.distanceToSquared(this.flyGoal.pos) < 0.01 &&
        this.controls.target.distanceToSquared(this.flyGoal.target) < 0.01
      ) {
        this.camera.position.copy(this.flyGoal.pos);
        this.controls.target.copy(this.flyGoal.target);
        this.flyGoal = null;
      }
    }
    this.controls.update();

    // 海浪與雲
    this.oceanFrame = (this.oceanFrame + 1) % QUALITY_SPECS[this.quality].oceanEvery;
    if (this.oceanFrame === 0) {
      const pos = this.oceanGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, Math.sin(x * 0.25 + time * 1.4) * 0.14 + Math.cos(z * 0.22 + time * 1.1) * 0.12);
      }
      pos.needsUpdate = true;
    }
    this.clouds.forEach((c) => {
      c.position.x += (c.userData.speed as number) * dt;
      if (c.position.x > 90) c.position.x = -90;
    });

    this.weather.update(dt, time, this.controls.target, this.focus === 'island' && !this.decor.isMode, this.dayNight.nightFactor);
    this.applyDayNight(dt);
    this.onsen.update(dt, time);
    this.cafe.update(dt, time);
    this.farm.update(dt, time);
    this.visitors.update(dt, time);
    this.decor.update(dt, time, this.dayNight.nightFactor);

    this.syncPointLights();
    this.cullDetails(dt);
    this.renderer.render(this.scene, this.camera);
    this.onsen.postRender();
    this.cafe.postRender();
    this.farm.postRender();

    this.hudTimer += dt;
    if (this.hudTimer > 0.5) {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private emitHud(): void {
    this.callbacks.onIslandHud({
      coins: this.wallet.coins,
      focus: this.focus,
      phase: this.dayNight.phase,
      cycleProgress: this.dayNight.p,
      nightFactor: this.dayNight.nightFactor,
      soundEnabled: this.soundEnabled,
      pantry: this.pantry.snapshot(),
      visitors: this.visitors?.count ?? 0,
      toursDone: this.toursDone,
      decor: this.decor.hud(),
      weather: this.weather?.weather ?? 'clear',
    });
  }

  // ==================== 操作 ====================

  private unlockAudioOnce(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    Object.values(this.zones).forEach((z) => z.unlockAudio());
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.unlockAudioOnce();
    this.pointerDown = { x: e.clientX, y: e.clientY };
    if (this.focus !== 'island') this.zones[this.focus].onPointerDown(e);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.focus !== 'island') {
      this.zones[this.focus].onPointerUp(e);
      return;
    }
    // 全島畫面：點一下某個區域就飛過去
    const dist = Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y);
    if (dist > 7) return;
    if (this.decor.isMode) {
      this.handleDecorTap(e.clientX, e.clientY);
      return;
    }
    const zone = this.pickZoneAt(e.clientX, e.clientY);
    if (zone) this.setFocus(zone);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.focus !== 'island') {
      this.zones[this.focus].onPointerMove(e);
    } else {
      this.renderer.domElement.style.cursor = this.pickZoneAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
    }
  };

  private groundPointAt(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, hit) ? hit : null;
  }

  // ==================== 裝潢 ====================

  private getDecorView(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const aspect = this.camera.aspect || 1.6;
    const target = new THREE.Vector3(0, 0.5, 2.6);
    const dir = new THREE.Vector3(0, 1.0, 1).normalize();
    const dist = 19 * Math.max(1, 1.35 / aspect);
    return { pos: target.clone().addScaledVector(dir, dist), target };
  }

  /** 打開或關閉「裝潢模式」：鏡頭飛到中央廣場，地上出現可擺放的光圈 */
  setDecorMode(on: boolean): void {
    if (on === this.decor.isMode) return;
    if (on && this.focus !== 'island') {
      this.focus = 'island';
    }
    this.decor.setMode(on);
    if (on) {
      this.controls.minDistance = 8;
      this.controls.maxDistance = 70;
      this.flyGoal = this.getDecorView();
    } else {
      this.applyFocusLimits();
      this.flyGoal = this.getFocusView('island');
    }
    this.emitHud();
  }

  // ==================== 天氣 ====================

  setWeather(w: IslandWeather): void {
    this.weather.setWeather(w);
  }

  cycleWeather(): void {
    this.weather.cycle();
  }

  private syncWeatherToZones(): void {
    const w = this.weather.weather;
    this.farm.setWeather(w, true);
    this.onsen.rainBonus = w === 'rain' ? 1.2 : 1;
    this.visitors.spawnMul = this.weather.visitorSpawnMul;
  }

  private onWeatherChanged(w: IslandWeather, auto: boolean): void {
    this.syncWeatherToZones();
    const spec = ISLAND_WEATHER[w];
    this.callbacks.onToast(`${spec.emoji} ${auto ? '天氣變了：' : ''}${spec.label}，${spec.effect}`);
    this.emitHud();
  }

  buyDecor(id: DecorId): void {
    const def = DECOR_BY_ID[id];
    if (!def) return;
    if (this.wallet.coins < def.price) {
      this.callbacks.onToast(`💰 金幣不夠，還差 ${def.price - this.wallet.coins}`);
      return;
    }
    this.wallet.coins -= def.price;
    this.decor.addOwned(id);
    this.decor.select(id);
    this.callbacks.onToast(`${def.emoji} 買了「${def.name}」！點廣場上的黃色光圈擺上去`);
    this.emitHud();
  }

  selectDecor(id: DecorId | null): void {
    this.decor.select(id);
    this.emitHud();
  }

  private applyCharm(): void {
    const charm = this.decor.charm;
    this.visitors.charm = charm;
    this.visitors.maxVisitors = Math.min(10, 6 + Math.floor(charm / 15));
  }

  private handleDecorTap(clientX: number, clientY: number): void {
    const p = this.groundPointAt(clientX, clientY);
    if (!p) return;
    const idx = this.decor.pickSlot(p);
    if (idx < 0) return;
    const current = this.decor.slotItem(idx);
    const where = this.decor.slotPosition(idx).setY(1.2);
    if (current) {
      this.decor.remove(idx);
      this.floatAt(where, `${DECOR_BY_ID[current].emoji} 收起來了`, false);
    } else {
      const sel = this.decor.getSelected();
      if (!sel) {
        this.callbacks.onToast('先在下方選一個裝潢，再點光圈擺放');
        return;
      }
      if (this.decor.freeCount(sel) <= 0) {
        this.callbacks.onToast(`「${DECOR_BY_ID[sel].name}」都擺出去了，可以再買一個`);
        return;
      }
      this.decor.place(idx, sel);
      this.floatAt(where, `✨ 魅力 +${DECOR_BY_ID[sel].charm}`, true);
      if (this.decor.freeCount(sel) <= 0) this.decor.select(null);
    }
    this.applyCharm();
    this.emitHud();
  }

  private pickZoneAt(clientX: number, clientY: number): ZoneId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    let best: ZoneId | null = null;
    let bestD = Infinity;
    (Object.keys(ZONE_LAYOUT) as ZoneId[]).forEach((id) => {
      const d = Math.hypot(hit.x - ZONE_LAYOUT[id].center.x, hit.z - ZONE_LAYOUT[id].center.z);
      if (d < ZONE_LAYOUT[id].radius + 1 && d < bestD) {
        best = id;
        bestD = d;
      }
    });
    return best;
  }

  /** 套用畫質：解析度、影子、粒子數量 */
  private applyQuality(q: Quality): void {
    this.quality = this.isSoftwareGl ? 'low' : q;
    const spec = QUALITY_SPECS[this.quality];
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, spec.maxPixelRatio));
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);

    const shadows = spec.shadows && !this.isSoftwareGl;
    const shadowChanged = this.renderer.shadowMap.enabled !== shadows;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = this.quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.scene.traverse((obj) => {
      const light = obj as THREE.DirectionalLight;
      if (light.isDirectionalLight && light.castShadow && light.shadow.mapSize.x !== spec.shadowSize) {
        light.shadow.mapSize.set(spec.shadowSize, spec.shadowSize);
        light.shadow.map?.dispose();
        light.shadow.map = null;
      }
      if (shadowChanged) {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m) m.needsUpdate = true;
          });
        }
      }
    });
    this.weather?.setDensity(spec.particles);
    this.oceanFrame = 0;
  }

  /**
   * 點光源就算亮度是 0，每個像素還是要算一次，筆電內建顯示卡會很吃力。
   * 白天整批關掉、晚上整批打開（只切兩種狀態，著色器只需編譯兩次）；省電畫質一律關掉。
   */
  private syncPointLights(): void {
    const on = this.quality !== 'low' && this.dayNight.nightFactor > 0.04;
    if (on === this.pointLightsOn) return;
    this.pointLightsOn = on;
    this.pointLights.forEach((l) => {
      l.visible = on;
    });
  }

  /**
   * 遠處的小東西（欄杆、石頭、小盆栽……）在畫面上只有幾個像素，卻各要畫一次，
   * 是內建顯示卡和手機卡頓的主因。沒在看的區域，把太小的物件移到另一個圖層先不畫。
   * 只改圖層、不動 visible，遊戲本身的顯示切換不受影響。
   */
  private cullDetails(dt: number): void {
    this.detailListTimer -= dt;
    if (this.detailListTimer <= 0) {
      this.detailListTimer = 3;
      this.details.forEach((d) => d.mesh.layers.set(0));
      this.details = [];
      (Object.keys(this.zones) as ZoneId[]).forEach((zone) => {
        this.zones[zone].scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !mesh.geometry) return;
          if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
          const r = (mesh.geometry.boundingSphere?.radius ?? 0) * mesh.matrixWorld.getMaxScaleOnAxis();
          if (r > 0 && r < 2.5) this.details.push({ mesh, r, zone });
        });
      });
      this.detailTimer = 0;
    }
    this.detailTimer -= dt;
    if (this.detailTimer > 0) return;
    this.detailTimer = 0.25;
    const k = this.detailCullEnabled ? QUALITY_SPECS[this.quality].detailCull : 0;
    const cam = this.camera.position;
    for (const d of this.details) {
      let hide = false;
      if (k > 0 && d.zone !== this.focus) {
        d.mesh.getWorldPosition(_detailPos);
        hide = d.r < k * cam.distanceTo(_detailPos);
      }
      d.mesh.layers.set(hide ? DETAIL_LAYER : 0);
    }
  }

  /** 太卡時（使用者沒自己選畫質）自動降一級 */
  private watchFps(rawDt: number): void {
    if (this.isSoftwareGl || !qualityStore.isAuto() || this.quality === 'low') return;
    if (rawDt > 0.5 || document.hidden) {
      this.fpsFrames = 0;
      this.fpsTime = 0;
      return;
    }
    if (this.fpsWarmup > 0) {
      this.fpsWarmup -= rawDt;
      return;
    }
    this.fpsFrames++;
    this.fpsTime += rawDt;
    if (this.fpsTime < 5) return;
    const fps = this.fpsFrames / this.fpsTime;
    this.fpsFrames = 0;
    this.fpsTime = 0;
    if (fps < 28) {
      const next = qualityStore.stepDown();
      if (next) {
        this.fpsWarmup = 4;
        this.callbacks.onToast(next === 'low' ? '🔋 畫面有點卡，已改成省電畫質（可在 ⚙️ 設定改回來）' : '🌤️ 畫面有點卡，已改成標準畫質（可在 ⚙️ 設定改回來）');
      }
    }
  }

  /** 操作區蓋住畫面的大小：鏡頭畫面中心往沒被蓋住的地方移 */
  setViewInsets(right: number, bottom: number): void {
    const r = Math.round(right);
    const b = Math.round(bottom);
    if (r === this.insetRight && b === this.insetBottom) return;
    this.insetRight = r;
    this.insetBottom = b;
    this.applyViewOffset();
  }

  private applyViewOffset(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const sx = Math.min(this.insetRight / 2, width * 0.3);
    const sy = Math.min(this.insetBottom * 0.4, height * 0.22);
    if (sx < 1 && sy < 1) this.camera.clearViewOffset();
    else this.camera.setViewOffset(width, height, sx, sy, width, height);
    this.camera.updateProjectionMatrix();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.applyViewOffset();
    this.applyFocusLimits();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  toggleSound(): void {
    this.setSoundEnabled(!this.soundEnabled);
  }

  setSoundEnabled(on: boolean): void {
    this.soundEnabled = on;
    Object.values(this.zones).forEach((z) => z.setSoundEnabled(on));
    this.emitHud();
  }

  // ==================== 存檔 ====================

  toSaveData(): IslandSave {
    return {
      v: 1,
      coins: this.wallet.coins,
      cycleTime: this.cycleTime,
      soundEnabled: this.soundEnabled,
      pantry: this.pantry.snapshot(),
      toursDone: this.toursDone,
      decor: this.decor.toSave(),
      weather: this.weather.weather,
      onsen: this.onsen.toSaveData(),
      cafe: this.cafe.toSaveData(),
      farm: this.farm.toSaveData(),
    };
  }

  applySaveData(d: IslandSave | null): boolean {
    if (!d || d.v !== 1) return false;
    // 各區域讀檔時會暫時動用金幣來重建設施，最後再還原共用金幣
    try { this.onsen.applySaveData(d.onsen); } catch { /* 單一區域讀檔失敗不影響其他區域 */ }
    try { this.cafe.applySaveData(d.cafe); } catch { /* 同上 */ }
    try { this.farm.applySaveData(d.farm); } catch { /* 同上 */ }
    this.wallet.coins = d.coins;
    this.pantry.load(d.pantry);
    if (typeof d.toursDone === 'number') this.toursDone = d.toursDone;
    try { this.decor.load(d.decor); } catch { /* 裝潢讀檔失敗就從空的廣場開始 */ }
    this.applyCharm();
    if (d.weather && d.weather in ISLAND_WEATHER) this.weather.setWeather(d.weather);
    this.syncWeatherToZones();
    if (Number.isFinite(d.cycleTime)) this.cycleTime = d.cycleTime % DAY_NIGHT_DURATION;
    this.setSoundEnabled(d.soundEnabled !== false);
    this.applyDayNight(0);
    this.emitHud();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('resize', this.handleResize);
    this.unsubQuality?.();
    this.visitors.dispose();
    this.decor.dispose();
    Object.values(this.zones).forEach((z) => z.dispose());
    this.controls.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) this.container.removeChild(dom);
  }
}
