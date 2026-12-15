import * as THREE from 'three';
import {
  DayNightInfo,
  FocusView,
  IslandZone,
  ZoneHost,
  PANTRY_META,
  PantryId,
  projectZonePoint,
} from '../../island/host';
import { clayMat, disposeObject3D, enableShadows } from './materials';
import { PastoralSoundManager } from './sound';
import {
  CROPS,
  GUEST_ORDER,
  MANSION_STAGES,
  WEATHER_CYCLE,
  WEATHER_SPECS,
  ZHUGE_TIPS,
  type CropId,
  type GameHudState,
  type GuestId,
  type ModalInfo,
  type WeatherMode,
} from './types';
import {
  buildDioramaTerrain,
  buildMansionStage1,
  buildMansionStage2,
  buildMansionStage3,
  createChickenMesh,
  createCropMesh,
  createVillagerMesh,
  type StreamRippleMesh,
} from './worldBuilder';
import { createBrewerIslander, createTeaIslander, createWoodcutterIslander } from './islanders';

/** 收成時送進全島食材庫的量 */
const PANTRY_FROM_CROP: Record<CropId, { id: PantryId; n: number }> = {
  cabbage: { id: 'cabbage', n: 2 },
  pumpkin: { id: 'pumpkin', n: 1 },
  lingzhi: { id: 'mushroom', n: 1 },
};

interface FarmPlot {
  index: number;
  onTerrace: boolean;
  pos: THREE.Vector3;
  group: THREE.Group;
  cropType: CropId | null;
  progress: number;
  mature: boolean;
  cropsMeshGroup: THREE.Group | null;
  sparkleTimer: number;
}

interface ChickenActor {
  mesh: THREE.Group;
  isRooster: boolean;
  target: THREE.Vector3;
  waitTimer: number;
  peckPhase: number;
  hopPhase: number;
  eggTimer: number;
}

interface EggItem {
  group: THREE.Group;
  mesh: THREE.Mesh;
  hitBox: THREE.Mesh;
  phase: number;
}

interface VillagerActor {
  mesh: THREE.Group;
  bucketPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  state: 'toPlot' | 'pouring' | 'toWell' | 'filling';
  waypoints: THREE.Vector3[];
  returnWaypoints: THREE.Vector3[];
  targetPlot: FarmPlot;
  timer: number;
  waddlePhase: number;
}

interface ChestItem {
  group: THREE.Group;
  hitBox: THREE.Mesh;
  phase: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  gravity: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudChange: (state: GameHudState) => void;
  onFloatingText: (x: number, y: number, text: string, isGold: boolean) => void;
  onOpenModal: (modal: ModalInfo) => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(13.5, 12.2, 16.5);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0.5, 1.4, 0.5);

const RAIN_COUNT = 160;
const BLOSSOM_COUNT = 85;

const WEATHER_THEMES: Record<
  WeatherMode,
  { sky: THREE.Color; fog: THREE.Color; sunColor: THREE.Color; sunIntensity: number; hemiIntensity: number }
> = {
  clear: {
    sky: new THREE.Color('#dcefe7'),
    fog: new THREE.Color('#e6efe3'),
    sunColor: new THREE.Color('#ffdf9e'),
    sunIntensity: 1.12,
    hemiIntensity: 0.72,
  },
  rain: {
    sky: new THREE.Color('#c0d8de'),
    fog: new THREE.Color('#cadfe3'),
    sunColor: new THREE.Color('#d2e7ff'),
    sunIntensity: 0.7,
    hemiIntensity: 0.8,
  },
  blossom: {
    sky: new THREE.Color('#efe2df'),
    fog: new THREE.Color('#f4e7df'),
    sunColor: new THREE.Color('#ffd9c2'),
    sunIntensity: 1.18,
    hemiIntensity: 0.76,
  },
};

// Reusable scratch math objects (zero GC in loop)
const _projVec = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _ndcVec = new THREE.Vector2();
const _tempOrigin = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

interface RainDropState {
  x: number;
  y: number;
  z: number;
  speed: number;
}

interface PetalState {
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  phase: number;
  rotSpeed: number;
  scale: number;
}

export class PastoralEngine implements IslandZone {
  private readonly host: ZoneHost;
  private readonly callbacks: EngineCallbacks;
  public readonly focusView: FocusView = {
    pos: DEFAULT_CAM_POS.clone(),
    target: DEFAULT_CAM_TARGET.clone(),
    minDistance: 8,
    maxDistance: 34,
  };
  public readonly sound = new PastoralSoundManager();

  private renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup = new THREE.Group();

  private isSoftwareGl = false;
  private disposed = false;

  // Game state
  // 金幣放在全島共用錢包
  private get coins(): number {
    return this.host.wallet.coins;
  }
  private set coins(v: number) {
    this.host.wallet.coins = v;
  }
  private food = 0;
  private prosperity = 100;
  private mansionStage = 1;
  private selectedCrop: CropId = 'cabbage';
  private weather: WeatherMode = 'clear';
  private guests: Record<GuestId, boolean> = {
    guanyu: false,
    zhangfei: false,
    zhugeliang: false,
  };
  private guestCount = 0;
  private passiveTimer = 0;
  private finalModalShown = false;

  // Lighting & Weather systems
  private sunLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private rainMesh: THREE.InstancedMesh | null = null;
  private rainMat: THREE.MeshBasicMaterial | null = null;
  private rainDrops: RainDropState[] = [];
  private blossomMesh: THREE.InstancedMesh | null = null;
  private blossomMat: THREE.MeshBasicMaterial | null = null;
  private petals: PetalState[] = [];

  // Scene dynamic entities
  private streamRipples: StreamRippleMesh[] = [];
  private foamGroup = new THREE.Group();
  private interactiveMeshes: THREE.Mesh[] = [];
  private farmPlots: FarmPlot[] = [];
  private chickens: ChickenActor[] = [];
  private eggs: EggItem[] = [];
  private villagers: VillagerActor[] = [];
  private treasureChests: ChestItem[] = [];
  private particles: ParticleItem[] = [];
  private particleGeo = new THREE.SphereGeometry(0.08, 6, 6);

  // Mansion state
  private mansionRoot = new THREE.Group();
  private mansionStageMeshes: Partial<Record<number, THREE.Group>> = {};
  private stoneMillRotor: THREE.Group | null = null;
  private mansionBounceAnim: { active: boolean; target: THREE.Group | null; progress: number } = {
    active: false,
    target: null,
    progress: 0,
  };

  // Guests actors
  private guanyuActor: {
    group: THREE.Group;
    actor: THREE.Group;
    weaponArm: THREE.Group;
    chopTimer: number;
    didChop: boolean;
  } | null = null;
  private zhangfeiActor: {
    group: THREE.Group;
    actor: THREE.Group;
    bubbleTimer: number;
    wineIncomeTimer: number;
  } | null = null;
  private zhugeliangActor: {
    group: THREE.Group;
    fanPivot: THREE.Group;
    chestTimer: number;
  } | null = null;

  // Pointer tracking
  private pointerDownPos = { x: 0, y: 0 };
  private raycaster = new THREE.Raycaster();
  private lastHoverCheck = 0;

  constructor(host: ZoneHost, callbacks: EngineCallbacks) {
    this.host = host;
    this.callbacks = callbacks;

    // 區域自己的場景，放進整座島的場景裡（天空、霧與主光源由島嶼負責）
    this.scene = new THREE.Scene();
    this.camera = host.camera;
    this.renderer = host.renderer;
    this.isSoftwareGl = host.isSoftwareGl;

    this.init();
  }

  private init(): void {
    // 3-Point Warm Sun + Cool Hemisphere Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#fff8e6', '#8ab07c', 0.72);
    // 島嶼統一打光：這幾盞光只保留數值，不放進場景
    this.hemiLight = hemiLight;

    const sunLight = new THREE.DirectionalLight('#ffdf9e', 1.12);
    sunLight.position.set(14, 22, 12);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 55;
    const d = 16;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    this.sunLight = sunLight;

    const fillLight = new THREE.DirectionalLight('#b9e4f5', 0.3);
    fillLight.position.set(-14, 8, -8);
    void fillLight;

    // World diorama geometry
    this.scene.add(this.worldGroup);
    const { streamRipples, foamGroup } = buildDioramaTerrain(this.worldGroup);
    this.streamRipples = streamRipples;
    this.foamGroup = foamGroup;

    // Weather InstancedMeshes (rain streaks + blossom petals)
    this.initWeatherParticles();

    // Mansion root
    this.worldGroup.add(this.mansionRoot);
    this.setMansionStage(1, false);

    // Farm plots
    this.initFarmPlots();

    // Initial chickens (2 hens + 1 rooster)
    this.spawnChicken(false);
    this.spawnChicken(false);
    this.spawnChicken(true);

    // Initial Q-style villagers
    this.spawnVillager('#689ec2', 0);
    this.spawnVillager('#d9885b', 3);

    this.emitHudState();
  }

  private initWeatherParticles(): void {
    // 1. Gentle Rain streaks
    const rainGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.56, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#d4f1ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
    rainMesh.frustumCulled = false;
    rainMesh.visible = false;
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 24,
        y: Math.random() * 14,
        z: (Math.random() - 0.5) * 22,
        speed: 13 + Math.random() * 5.5,
      });
    }
    this.scene.add(rainMesh);
    this.rainMesh = rainMesh;
    this.rainMat = rainMat;

    // 2. Blossom Breeze petals
    const petalGeo = new THREE.PlaneGeometry(0.2, 0.13);
    const petalMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const blossomMesh = new THREE.InstancedMesh(petalGeo, petalMat, BLOSSOM_COUNT);
    blossomMesh.frustumCulled = false;
    blossomMesh.visible = false;
    const petalPalette = ['#ffb7c5', '#ffd1dc', '#ffa4ba', '#ffe3ec'];
    for (let i = 0; i < BLOSSOM_COUNT; i++) {
      _tempColor.set(petalPalette[i % petalPalette.length]);
      blossomMesh.setColorAt(i, _tempColor);
      this.petals.push({
        x: (Math.random() - 0.5) * 24,
        y: Math.random() * 13,
        z: (Math.random() - 0.5) * 22,
        vy: 1.2 + Math.random() * 1.1,
        vx: 0.9 + Math.random() * 0.85,
        vz: (Math.random() - 0.5) * 0.6,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: 1.5 + Math.random() * 2.2,
        scale: 0.75 + Math.random() * 0.6,
      });
    }
    if (blossomMesh.instanceColor) {
      blossomMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(blossomMesh);
    this.blossomMesh = blossomMesh;
    this.blossomMat = petalMat;
  }

  private initFarmPlots(): void {
    const plotCoords = [
      { x: -0.2, y: 1.6, z: 1.1, onTerrace: true },
      { x: 1.7, y: 1.6, z: 1.1, onTerrace: true },
      { x: -3.2, y: 0, z: 4.3, onTerrace: false },
      { x: -1.3, y: 0, z: 4.3, onTerrace: false },
      { x: -3.2, y: 0, z: 5.7, onTerrace: false },
      { x: -1.3, y: 0, z: 5.7, onTerrace: false },
    ];

    plotCoords.forEach((coord, idx) => {
      const plotGroup = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.08), clayMat('#8d572d'));
      frame.position.y = 0.07;
      plotGroup.add(frame);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.9), clayMat('#6b4428', false, { roughness: 0.92 }));
      soil.position.y = 0.08;
      plotGroup.add(soil);

      [-0.2, 0.2].forEach((rz) => {
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.24), clayMat('#56351d', false, { roughness: 0.92 }));
        ridge.position.set(0, 0.17, rz);
        plotGroup.add(ridge);
      });

      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.9, 1.1),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = 0.45;
      hitBox.userData = { interactType: 'plot', index: idx };
      plotGroup.add(hitBox);
      this.interactiveMeshes.push(hitBox);

      plotGroup.position.set(coord.x, coord.y + 0.02, coord.z);
      this.worldGroup.add(enableShadows(plotGroup));

      this.farmPlots.push({
        index: idx,
        onTerrace: coord.onTerrace,
        pos: new THREE.Vector3(coord.x, coord.y, coord.z),
        group: plotGroup,
        cropType: null,
        progress: 0,
        mature: false,
        cropsMeshGroup: null,
        sparkleTimer: 0,
      });
    });
  }

  private setMansionStage(stage: number, animate: boolean): void {
    Object.values(this.mansionStageMeshes).forEach((m) => {
      if (m) m.visible = false;
    });

    if (!this.mansionStageMeshes[stage]) {
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      if (stage === 1) {
        this.mansionStageMeshes[1] = buildMansionStage1();
      } else if (stage === 2) {
        const res = buildMansionStage2();
        this.mansionStageMeshes[2] = res.group;
        this.stoneMillRotor = res.stoneMillRotor;
      } else if (stage === 3) {
        const res = buildMansionStage3(maxAniso);
        this.mansionStageMeshes[3] = res.group;
        this.stoneMillRotor = res.stoneMillRotor;
      }
      const created = this.mansionStageMeshes[stage];
      if (created) this.mansionRoot.add(created);
    }

    const activeModel = this.mansionStageMeshes[stage];
    if (!activeModel) return;
    activeModel.visible = true;

    if (animate) {
      activeModel.scale.set(0.7, 0.05, 0.7);
      this.mansionBounceAnim = { active: true, target: activeModel, progress: 0 };
      _tempOrigin.set(1.5, 2.2, -3.0);
      this.spawnParticles(_tempOrigin, '#f6cf66', 26, 'dust');
    }
  }

  private plantPlot(plot: FarmPlot, cropId: CropId): boolean {
    if (plot.cropType) return false;
    const spec = CROPS[cropId];
    if (this.coins < spec.cost) return false;

    this.coins -= spec.cost;
    plot.cropType = cropId;
    plot.progress = 0;
    plot.mature = false;

    const meshHolder = new THREE.Group();
    [-0.32, 0.32].forEach((ox) => {
      const m = createCropMesh(cropId);
      m.position.set(ox, 0.16, 0);
      meshHolder.add(m);
    });
    meshHolder.scale.setScalar(0.22);
    plot.group.add(meshHolder);
    plot.cropsMeshGroup = meshHolder;

    _tempOrigin.copy(plot.pos).add(new THREE.Vector3(0, 0.35, 0));
    this.spawnParticles(_tempOrigin, '#8be060', 7, 'sparkle');
    this.emitFloatingText(plot.pos, `種下 ${spec.name}`, false);
    this.emitHudState();
    return true;
  }

  private harvestPlot(plot: FarmPlot): boolean {
    if (!plot.mature || !plot.cropType) return false;
    const spec = CROPS[plot.cropType];
    const stageMult = MANSION_STAGES[this.mansionStage].multiplier;
    const guanyuMult = this.guests.guanyu ? 1.3 : 1.0;
    const coinsEarned = Math.round(spec.rewardCoins * stageMult * guanyuMult);

    this.coins += coinsEarned;
    this.food += spec.rewardFood;
    this.prosperity += 8;
    const pantryGain = PANTRY_FROM_CROP[plot.cropType];
    this.host.pantry.add(pantryGain.id, pantryGain.n);

    if (plot.cropsMeshGroup) {
      plot.group.remove(plot.cropsMeshGroup);
      disposeObject3D(plot.cropsMeshGroup);
      plot.cropsMeshGroup = null;
    }
    plot.cropType = null;
    plot.progress = 0;
    plot.mature = false;

    _tempOrigin.copy(plot.pos).add(new THREE.Vector3(0, 0.5, 0));
    this.spawnParticles(_tempOrigin, '#ffd84d', 14, 'sparkle');
    this.emitFloatingText(plot.pos, `+${coinsEarned}  ${PANTRY_META[pantryGain.id].emoji}+${pantryGain.n}`, true);
    this.sound.playCoinChime();
    this.emitHudState();
    return true;
  }

  private spawnChicken(isRooster: boolean): void {
    const mesh = createChickenMesh(isRooster);
    const startX = 3.4 + Math.random() * 3.4;
    const startZ = 3.8 + Math.random() * 1.8;
    mesh.position.set(startX, 0, startZ);
    this.worldGroup.add(mesh);

    this.chickens.push({
      mesh,
      isRooster,
      target: new THREE.Vector3(3.4 + Math.random() * 3.4, 0, 3.8 + Math.random() * 1.8),
      waitTimer: Math.random() * 1.5,
      peckPhase: 0,
      hopPhase: Math.random() * Math.PI * 2,
      eggTimer: 5 + Math.random() * 6,
    });
  }

  private spawnEggAt(pos: THREE.Vector3): void {
    if (this.eggs.length >= 12) return;
    const eggGroup = new THREE.Group();
    const eggMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 8), clayMat('#fff9eb'));
    eggMesh.scale.set(0.85, 1.18, 0.85);
    eggMesh.position.y = 0.14;
    eggGroup.add(eggMesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.22, 16),
      new THREE.MeshBasicMaterial({ color: '#ffd24d', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    eggGroup.add(ring);

    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.position.y = 0.2;
    eggGroup.add(hitBox);

    eggGroup.position.set(pos.x, 0.02, pos.z);
    this.worldGroup.add(enableShadows(eggGroup));

    const eggObj: EggItem = { group: eggGroup, mesh: eggMesh, hitBox, phase: Math.random() * Math.PI * 2 };
    hitBox.userData = { interactType: 'egg', eggObj };
    this.interactiveMeshes.push(hitBox);
    this.eggs.push(eggObj);

    _tempOrigin.copy(pos).add(new THREE.Vector3(0, 0.6, 0));
    this.spawnParticles(_tempOrigin, '#ff5c77', 4, 'heart');
    this.sound.playChickenCluck();
  }

  private collectEgg(eggObj: EggItem): void {
    const idx = this.eggs.indexOf(eggObj);
    if (idx === -1) return;
    this.eggs.splice(idx, 1);
    const hi = this.interactiveMeshes.indexOf(eggObj.hitBox);
    if (hi !== -1) this.interactiveMeshes.splice(hi, 1);
    this.worldGroup.remove(eggObj.group);
    disposeObject3D(eggObj.group);

    const stageMult = MANSION_STAGES[this.mansionStage].multiplier;
    const guanyuMult = this.guests.guanyu ? 1.3 : 1.0;
    const reward = Math.round(35 * stageMult * guanyuMult);

    this.coins += reward;
    this.food += 1;
    this.prosperity += 5;
    this.host.pantry.add('egg', 1);

    _tempOrigin.copy(eggObj.group.position).add(new THREE.Vector3(0, 0.35, 0));
    this.spawnParticles(_tempOrigin, '#ffe159', 10, 'sparkle');
    this.emitFloatingText(eggObj.group.position, `🥚+1  +${reward}`, true);
    this.sound.playCoinChime();
    this.emitHudState();
  }

  private buildVillagerRoute(plot: FarmPlot): {
    toPlot: THREE.Vector3[];
    toWell: THREE.Vector3[];
  } {
    const wellPos = new THREE.Vector3(-4.3, 0, 2.1);
    const botLadder = new THREE.Vector3(-2.0, 0, 3.7);
    const topLadder = new THREE.Vector3(-2.0, 1.6, 2.3);
    const plotSpot = plot.onTerrace
      ? new THREE.Vector3(plot.pos.x, 1.6, plot.pos.z + 0.65)
      : new THREE.Vector3(plot.pos.x, 0, plot.pos.z - 0.65);

    if (plot.onTerrace) {
      return {
        toPlot: [botLadder, topLadder, plotSpot],
        toWell: [topLadder, botLadder, wellPos],
      };
    }
    return {
      toPlot: [plotSpot],
      toWell: [wellPos],
    };
  }

  private spawnVillager(color: string, startPlotIdx: number): void {
    const { mesh, bucketPivot, leftLegPivot, rightLegPivot } = createVillagerMesh(color);
    mesh.position.set(-4.3, 0, 2.1);
    this.worldGroup.add(mesh);

    const targetPlot = this.farmPlots[startPlotIdx % this.farmPlots.length];
    const route = this.buildVillagerRoute(targetPlot);
    this.villagers.push({
      mesh,
      bucketPivot,
      leftLegPivot,
      rightLegPivot,
      state: 'toPlot',
      waypoints: route.toPlot.slice(),
      returnWaypoints: route.toWell.slice(),
      targetPlot,
      timer: 0,
      waddlePhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnZhugeChest(): void {
    if (this.treasureChests.length >= 2) return;
    const chestGroup = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.4, 0.42), clayMat('#b83227'));
    box.position.y = 0.22;
    chestGroup.add(box);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.56, 8, 1, false, 0, Math.PI),
      clayMat('#d94638')
    );
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.42;
    chestGroup.add(lid);
    const goldBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.09, 0.46),
      clayMat('#f7cc48', false, { metalness: 0.45, roughness: 0.3 })
    );
    goldBand.position.y = 0.38;
    chestGroup.add(goldBand);

    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.5, 18),
      new THREE.MeshBasicMaterial({ color: '#ffe159', side: THREE.DoubleSide })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.03;
    chestGroup.add(glowRing);

    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.position.y = 0.35;
    chestGroup.add(hitBox);

    const offset = this.treasureChests.length === 0 ? 0 : -0.85;
    chestGroup.position.set(4.1 + offset, 1.6, 1.65);
    this.worldGroup.add(enableShadows(chestGroup));

    const chestObj: ChestItem = { group: chestGroup, hitBox, phase: 0 };
    hitBox.userData = { interactType: 'chest', chestObj };
    this.interactiveMeshes.push(hitBox);
    this.treasureChests.push(chestObj);

    _tempOrigin.copy(chestGroup.position).add(new THREE.Vector3(0, 0.5, 0));
    this.spawnParticles(_tempOrigin, '#ffe159', 14, 'sparkle');
    this.emitFloatingText(chestGroup.position, '🎁 雲伯的福袋出現了！', true);
  }

  private openZhugeChest(chestObj: ChestItem): void {
    const idx = this.treasureChests.indexOf(chestObj);
    if (idx === -1) return;
    this.treasureChests.splice(idx, 1);
    const hi = this.interactiveMeshes.indexOf(chestObj.hitBox);
    if (hi !== -1) this.interactiveMeshes.splice(hi, 1);
    this.worldGroup.remove(chestObj.group);
    disposeObject3D(chestObj.group);

    const bonus = 180 + Math.floor(Math.random() * 140);
    this.coins += bonus;
    this.prosperity += 25;

    _tempOrigin.copy(chestObj.group.position).add(new THREE.Vector3(0, 0.4, 0));
    this.spawnParticles(_tempOrigin, '#ffdf5e', 24, 'sparkle');
    this.sound.playFanfare();
    this.emitHudState();

    const tip = ZHUGE_TIPS[Math.floor(Math.random() * ZHUGE_TIPS.length)];
    this.callbacks.onOpenModal({
      seal: '雲伯福袋',
      title: `打開福袋！獲得 ${bonus} 金幣`,
      body: tip,
    });
  }

  private spawnParticles(origin: THREE.Vector3, color: string, count: number, mode: 'dust' | 'heart' | 'bubble' | 'sparkle' | 'water'): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const p = new THREE.Mesh(this.particleGeo, mat);
      p.position.copy(origin);
      const angle = Math.random() * Math.PI * 2;
      const speed = mode === 'dust' ? 1.8 + Math.random() * 2.2 : 0.7 + Math.random() * 1.4;
      const vy = mode === 'heart' || mode === 'bubble' ? 1.1 + Math.random() * 0.7 : 1.6 + Math.random() * 1.8;

      if (mode === 'heart') p.scale.set(1.2, 1.2, 0.6);
      if (mode === 'bubble') p.scale.setScalar(1.3);

      this.scene.add(p);
      this.particles.push({
        mesh: p,
        vel: new THREE.Vector3(Math.cos(angle) * speed, vy, Math.sin(angle) * speed),
        gravity: mode === 'heart' || mode === 'bubble' ? -0.2 : 4.5,
        life: 0,
        maxLife: mode === 'bubble' ? 1.4 : 0.95,
      });
    }
  }

  private emitFloatingText(worldPos: THREE.Vector3, text: string, isGold = false): void {
    _projVec.copy(worldPos);
    _projVec.y += 1.0;
    const p = projectZonePoint(this.scene, _projVec, this.camera, this.renderer.domElement);
    if (!p.visible) return;
    this.callbacks.onFloatingText(p.x, p.y, text, isGold);
  }

  /** 物件轉向區域內的某一點（區域有位移，要換成世界座標） */
  private lookAtLocal(obj: THREE.Object3D, x: number, y: number, z: number): void {
    const o = this.scene.position;
    obj.lookAt(x + o.x, y + o.y, z + o.z);
  }

  private getNextChickenCost(): number {
    return 60 + (this.chickens.length - 3) * 25;
  }

  private emitHudState(): void {
    this.callbacks.onHudChange({
      coins: this.coins,
      food: this.food,
      prosperity: this.prosperity,
      mansionStage: this.mansionStage,
      selectedCrop: this.selectedCrop,
      weather: this.weather,
      guests: { ...this.guests },
      guestCount: this.guestCount,
      chickenCount: this.chickens.length,
      maxChickens: 12,
      nextChickenCost: this.getNextChickenCost(),
    });
  }

  // Public user actions
  public setSelectedCrop(cropId: CropId): void {
    this.sound.unlock();
    this.selectedCrop = cropId;
    this.emitHudState();
  }

  public setWeather(mode: WeatherMode, quiet = false): void {
    this.weather = mode;
    this.sound.setRainAmbience(mode === 'rain');
    if (quiet) {
      this.emitHudState();
      return;
    }
    this.sound.unlock();
    this.sound.playGuzhengNote();

    const spec = WEATHER_SPECS[mode];
    _tempOrigin.set(0.5, 2.6, 0.5);
    this.emitFloatingText(_tempOrigin, `${spec.shortLabel}：${spec.effect}`, mode !== 'clear');
    this.emitHudState();
  }

  public cycleWeather(): void {
    const idx = WEATHER_CYCLE.indexOf(this.weather);
    const nextMode = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
    this.setWeather(nextMode);
  }

  public farmAll(): void {
    this.sound.unlock();
    let acted = 0;

    this.farmPlots.forEach((p) => {
      if (p.mature && this.harvestPlot(p)) acted++;
    });
    while (this.eggs.length > 0) {
      this.collectEgg(this.eggs[0]);
      acted++;
    }
    this.farmPlots.forEach((p) => {
      if (!p.cropType && this.plantPlot(p, this.selectedCrop)) acted++;
    });

    if (acted === 0) {
      _tempOrigin.set(0, 1.5, 3.5);
      this.emitFloatingText(_tempOrigin, '金幣不足，或作物還在長喔～', false);
    }
  }

  // ==================== 存檔 ====================
  public toSaveData() {
    return {
      v: 1 as const,
      coins: this.coins,
      food: this.food,
      prosperity: this.prosperity,
      mansionStage: this.mansionStage,
      selectedCrop: this.selectedCrop,
      weather: this.weather,
      guests: this.guests,
      chickens: this.chickens.length,
      finalModalShown: this.finalModalShown,
      plots: this.farmPlots.map((p) => ({ crop: p.cropType, progress: p.progress })),
    };
  }

  /** 讀取存檔：依序升級宅邸、邀請島民、補齊雞隻、種回作物，再還原金幣與數值 */
  public applySaveData(d: ReturnType<PastoralEngine['toSaveData']> | null): boolean {
    if (!d || d.v !== 1) return false;
    const self = this as unknown as { callbacks: EngineCallbacks };
    const realCallbacks = self.callbacks;
    self.callbacks = { ...realCallbacks, onOpenModal: () => {} };
    try {
      const RICH = Number.MAX_SAFE_INTEGER / 4;
      while (this.mansionStage < d.mansionStage) {
        this.coins = RICH;
        const before = this.mansionStage;
        this.upgradeMansion();
        if (this.mansionStage === before) break;
      }
      GUEST_ORDER.forEach((g) => {
        if (d.guests[g.id] && !this.guests[g.id]) { this.coins = RICH; this.inviteNextGuest(); }
      });
      while (this.chickens.length < Math.min(12, d.chickens)) {
        this.coins = RICH;
        const before = this.chickens.length;
        this.buyChicken();
        if (this.chickens.length === before) break;
      }
      d.plots.forEach((p, i) => {
        const plot = this.farmPlots[i];
        if (!plot || !p.crop || plot.cropType) return;
        this.coins = RICH;
        if (this.plantPlot(plot, p.crop)) plot.progress = Math.min(1, Math.max(0, p.progress));
      });
    } finally {
      self.callbacks = realCallbacks;
    }
    this.coins = d.coins;
    this.food = d.food;
    this.prosperity = d.prosperity;
    this.selectedCrop = d.selectedCrop;
    this.finalModalShown = d.finalModalShown;
    this.setWeather(d.weather);
    this.emitHudState();
    return true;
  }

  public buyChicken(): void {
    this.sound.unlock();
    const cost = this.getNextChickenCost();
    if (this.chickens.length >= 12 || this.coins < cost) return;
    this.coins -= cost;
    this.prosperity += 20;
    const isRooster = this.chickens.length % 4 === 3;
    this.spawnChicken(isRooster);
    this.sound.playChickenCluck();
    _tempOrigin.set(5.0, 0.5, 4.8);
    this.emitFloatingText(_tempOrigin, isRooster ? '🐓 紅冠大公雞報到！' : '🐔 可愛小母雞報到！', true);
    this.emitHudState();
  }

  public inviteNextGuest(): void {
    this.sound.unlock();
    const next = GUEST_ORDER.find((g) => !this.guests[g.id]);
    if (!next || this.coins < next.cost) return;

    this.coins -= next.cost;
    this.guests[next.id] = true;
    this.guestCount += 1;
    this.prosperity += 80;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    if (next.id === 'guanyu') {
      const actor = createWoodcutterIslander();
      this.worldGroup.add(actor.group);
      this.guanyuActor = { ...actor, chopTimer: 0, didChop: false };
    } else if (next.id === 'zhangfei') {
      const actor = createBrewerIslander();
      this.worldGroup.add(actor.group);
      this.zhangfeiActor = { ...actor, bubbleTimer: 0, wineIncomeTimer: 0 };
    } else if (next.id === 'zhugeliang') {
      const actor = createTeaIslander();
      this.worldGroup.add(actor.group);
      this.zhugeliangActor = { ...actor, chestTimer: 9.5 };
    }

    this.sound.playFanfare();
    this.emitHudState();
    this.callbacks.onOpenModal({
      seal: '島民來訪',
      title: `${next.name} 欣然赴約！`,
      body: next.quote,
    });
  }

  public upgradeMansion(): void {
    this.sound.unlock();
    const info = MANSION_STAGES[this.mansionStage];
    if (!info.nextCost || this.coins < info.nextCost) return;

    this.coins -= info.nextCost;
    this.mansionStage += 1;
    this.prosperity += 150;

    this.setMansionStage(this.mansionStage, true);
    this.sound.playFanfare();

    if (this.mansionStage === 2) {
      this.spawnVillager('#7ea862', 2);
      this.callbacks.onOpenModal({
        seal: '四合院落成',
        title: '升級為【青瓦紅柱四合院】！',
        body: '青瓦白牆映暖陽，溪畔還添了石磨坊與新村民幫手，全園農牧收益翻倍！',
      });
    } else if (this.mansionStage === 3 && !this.finalModalShown) {
      this.finalModalShown = true;
      this.callbacks.onOpenModal({
        seal: '島嶼宅院',
        title: '【海風豪華宅院】氣派落成！',
        body: '雙層飛簷閣樓與溪上涼亭都蓋好了，海風吹進院子，全園收益提升為三倍！',
      });
    }

    this.emitHudState();
  }

  public toggleMute(): boolean {
    return this.sound.toggleMute();
  }

  public onPointerDown(e: PointerEvent): void {
    this.sound.unlock();
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  }

  public onPointerMove(e: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndcVec.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(_ndcVec, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  }

  public onPointerUp(e: PointerEvent): void {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 7) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndcVec.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(_ndcVec, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
    if (hits.length === 0) return;

    const data = hits[0].object.userData as
      | { interactType: 'plot'; index: number }
      | { interactType: 'egg'; eggObj: EggItem }
      | { interactType: 'chest'; chestObj: ChestItem };

    if (data.interactType === 'plot') {
      const plot = this.farmPlots[data.index];
      if (plot.mature) {
        this.harvestPlot(plot);
      } else if (!plot.cropType) {
        if (!this.plantPlot(plot, this.selectedCrop)) {
          this.emitFloatingText(plot.pos, '金幣不夠買這種種子喔！', false);
        }
      } else {
        const pct = Math.min(99, Math.floor(plot.progress * 100));
        this.emitFloatingText(plot.pos, `🌱 生長中 ${pct}%`, false);
      }
    } else if (data.interactType === 'egg') {
      this.collectEgg(data.eggObj);
    } else if (data.interactType === 'chest') {
      this.openZhugeChest(data.chestObj);
    }
  }

  public update(dt: number, elapsed: number): void {
    if (this.disposed) return;
    dt = Math.min(dt, 0.1);
    {
      // 1. Stream ripples & waterfall foam
      this.streamRipples.forEach((rip) => {
        if (rip.userData.onLeft) {
          rip.position.z += dt * rip.userData.speed;
          if (rip.position.z > 7.8) rip.position.z = -7.5;
        } else {
          rip.position.x += dt * rip.userData.speed;
          if (rip.position.x > 9.4) rip.position.x = -9.4;
        }
      });
      this.foamGroup.children.forEach((f, idx) => {
        f.scale.setScalar(0.85 + Math.sin(elapsed * 5 + idx) * 0.22);
      });

      // 2. Stone mill & mansion upgrade bounce
      if (this.stoneMillRotor && this.mansionStage >= 2) {
        this.stoneMillRotor.rotation.y += dt * 1.1;
      }
      if (this.mansionBounceAnim.active && this.mansionBounceAnim.target) {
        this.mansionBounceAnim.progress += dt * 1.9;
        const t = Math.min(1, this.mansionBounceAnim.progress);
        const bounce = 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI * 2.5) * (1 - t) * 0.18;
        this.mansionBounceAnim.target.scale.set(0.85 + 0.15 * bounce, bounce, 0.85 + 0.15 * bounce);
        if (t >= 1) {
          this.mansionBounceAnim.target.scale.set(1, 1, 1);
          this.mansionBounceAnim.active = false;
        }
      }

      // 3. Weather particles (sky and lights are handled by the island)
      if (this.rainMesh && this.rainMat) {
        const targetRainOp = this.weather === 'rain' ? 0.62 : 0;
        this.rainMat.opacity = THREE.MathUtils.damp(this.rainMat.opacity, targetRainOp, 4.5, dt);
        this.rainMesh.visible = this.rainMat.opacity > 0.015;
        if (this.rainMesh.visible) {
          for (let i = 0; i < RAIN_COUNT; i++) {
            const drop = this.rainDrops[i];
            drop.y -= drop.speed * dt;
            drop.x -= 1.6 * dt;
            if (drop.y < -0.3) {
              drop.y = 12.5 + Math.random() * 3;
              drop.x = (Math.random() - 0.5) * 24 + 1.5;
              drop.z = (Math.random() - 0.5) * 22;
            }
            _dummy.position.set(drop.x, drop.y, drop.z);
            _dummy.rotation.set(0, 0, -0.11);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.rainMesh.setMatrixAt(i, _dummy.matrix);
          }
          this.rainMesh.instanceMatrix.needsUpdate = true;
        }
      }

      if (this.blossomMesh && this.blossomMat) {
        const targetPetalOp = this.weather === 'blossom' ? 0.92 : 0;
        this.blossomMat.opacity = THREE.MathUtils.damp(this.blossomMat.opacity, targetPetalOp, 3.8, dt);
        this.blossomMesh.visible = this.blossomMat.opacity > 0.015;
        if (this.blossomMesh.visible) {
          for (let i = 0; i < BLOSSOM_COUNT; i++) {
            const petal = this.petals[i];
            petal.y -= petal.vy * dt;
            petal.x += (petal.vx + Math.sin(elapsed * 1.4 + petal.phase) * 0.45) * dt;
            petal.z += (petal.vz + Math.cos(elapsed * 1.2 + petal.phase) * 0.35) * dt;
            if (petal.y < -0.2 || petal.x > 13.5) {
              petal.y = 11.5 + Math.random() * 3;
              petal.x = -12 + Math.random() * 18;
              petal.z = (Math.random() - 0.5) * 20;
            }
            _dummy.position.set(petal.x, petal.y, petal.z);
            _dummy.rotation.set(
              elapsed * petal.rotSpeed + petal.phase,
              elapsed * petal.rotSpeed * 0.7,
              Math.sin(elapsed * 2.2 + petal.phase) * 0.8
            );
            _dummy.scale.setScalar(petal.scale);
            _dummy.updateMatrix();
            this.blossomMesh.setMatrixAt(i, _dummy.matrix);
          }
          this.blossomMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // 4. Crops growth (Zhang Fei 2x + Rain 1.5x)
      const zhangfeiMult = this.guests.zhangfei ? 2.0 : 1.0;
      const rainGrowthMult = this.weather === 'rain' ? 1.5 : 1.0;
      const growthRateMult = zhangfeiMult * rainGrowthMult;
      this.farmPlots.forEach((plot) => {
        if (!plot.cropType) return;
        if (!plot.mature) {
          const spec = CROPS[plot.cropType];
          plot.progress += (dt * growthRateMult) / spec.growTime;
          if (plot.progress >= 1) {
            plot.progress = 1;
            plot.mature = true;
            _tempOrigin.copy(plot.pos).add(new THREE.Vector3(0, 0.45, 0));
            this.spawnParticles(_tempOrigin, '#ffe159', 10, 'sparkle');
          }
          if (plot.cropsMeshGroup) {
            const s = 0.22 + plot.progress * 0.88;
            plot.cropsMeshGroup.scale.setScalar(s);
          }
        } else {
          if (plot.cropsMeshGroup) {
            plot.cropsMeshGroup.scale.setScalar(1.08 + Math.sin(elapsed * 4 + plot.index) * 0.04);
          }
          plot.sparkleTimer += dt;
          if (plot.sparkleTimer > 1.8) {
            plot.sparkleTimer = 0;
            _tempOrigin.copy(plot.pos).add(new THREE.Vector3(0, 0.45, 0));
            this.spawnParticles(_tempOrigin, '#ffd84d', 3, 'sparkle');
          }
        }
      });

      // 5. Realistic human villagers AI with natural leg stride
      this.villagers.forEach((v) => {
        if (v.state === 'toPlot' || v.state === 'toWell') {
          const target = v.waypoints[0];
          _dirVec.subVectors(target, v.mesh.position);
          const dist = _dirVec.length();
          if (dist < 0.1) {
            v.waypoints.shift();
            if (v.waypoints.length === 0) {
              v.leftLegPivot.rotation.x = 0;
              v.rightLegPivot.rotation.x = 0;
              if (v.state === 'toPlot') {
                v.state = 'pouring';
                v.timer = 0.85;
                this.lookAtLocal(v.mesh, v.targetPlot.pos.x, v.mesh.position.y, v.targetPlot.pos.z);
                _tempOrigin.copy(v.targetPlot.pos).add(new THREE.Vector3(0, 0.4, 0));
                this.spawnParticles(_tempOrigin, '#4fd8f5', 14, 'water');
                this.sound.playWaterSplash();
                if (v.targetPlot.cropType && !v.targetPlot.mature) {
                  v.targetPlot.progress = Math.min(1, v.targetPlot.progress + 0.14);
                }
              } else {
                v.state = 'filling';
                v.timer = 0.8;
                this.lookAtLocal(v.mesh, -5.2, 0, 2.0);
              }
            }
          } else {
            _dirVec.normalize();
            v.mesh.position.addScaledVector(_dirVec, dt * 1.75);
            v.mesh.rotation.y = Math.atan2(_dirVec.x, _dirVec.z);
            v.waddlePhase += dt * 9.5;
            const stride = Math.sin(v.waddlePhase) * 0.52;
            v.leftLegPivot.rotation.x = stride;
            v.rightLegPivot.rotation.x = -stride;
            v.mesh.rotation.z = Math.sin(v.waddlePhase) * 0.025;
          }
        } else if (v.state === 'pouring') {
          v.timer -= dt;
          v.mesh.rotation.z = 0;
          v.leftLegPivot.rotation.x = THREE.MathUtils.damp(v.leftLegPivot.rotation.x, 0, 10, dt);
          v.rightLegPivot.rotation.x = THREE.MathUtils.damp(v.rightLegPivot.rotation.x, 0, 10, dt);
          v.bucketPivot.rotation.x = 0.85;
          if (v.timer <= 0) {
            v.bucketPivot.rotation.x = 0;
            v.state = 'toWell';
            v.waypoints = v.returnWaypoints.slice();
          }
        } else if (v.state === 'filling') {
          v.timer -= dt;
          v.mesh.rotation.z = 0;
          v.leftLegPivot.rotation.x = THREE.MathUtils.damp(v.leftLegPivot.rotation.x, 0, 10, dt);
          v.rightLegPivot.rotation.x = THREE.MathUtils.damp(v.rightLegPivot.rotation.x, 0, 10, dt);
          if (v.timer <= 0) {
            const nextPlot = this.farmPlots[Math.floor(Math.random() * this.farmPlots.length)];
            const route = this.buildVillagerRoute(nextPlot);
            v.targetPlot = nextPlot;
            v.waypoints = route.toPlot.slice();
            v.returnWaypoints = route.toWell.slice();
            v.state = 'toPlot';
          }
        }
      });

      // 5. Chickens hopping & egg laying
      this.chickens.forEach((ch) => {
        const dist = ch.mesh.position.distanceTo(ch.target);
        if (dist < 0.12) {
          ch.waitTimer -= dt;
          ch.peckPhase += dt * 14;
          ch.mesh.rotation.x = Math.max(0, Math.sin(ch.peckPhase)) * 0.42;
          ch.mesh.position.y = 0;
          if (ch.waitTimer <= 0) {
            ch.target.set(3.3 + Math.random() * 3.6, 0, 3.7 + Math.random() * 2.0);
            ch.waitTimer = 1.0 + Math.random() * 1.8;
            ch.mesh.rotation.x = 0;
          }
        } else {
          _dirVec.subVectors(ch.target, ch.mesh.position).normalize();
          ch.mesh.position.addScaledVector(_dirVec, dt * 1.05);
          ch.mesh.rotation.y = Math.atan2(_dirVec.x, _dirVec.z);
          ch.mesh.rotation.x = 0;
          ch.hopPhase += dt * 12;
          ch.mesh.position.y = Math.abs(Math.sin(ch.hopPhase)) * 0.11;
        }

        const eggRateMult = this.weather === 'blossom' ? 1.35 : 1.0;
        ch.eggTimer -= dt * eggRateMult;
        if (ch.eggTimer <= 0) {
          ch.eggTimer = ch.isRooster ? 14 : 7.5 + Math.random() * 5;
          if (!ch.isRooster) {
            this.spawnEggAt(ch.mesh.position);
          }
        }
      });

      this.eggs.forEach((e) => {
        e.phase += dt * 3.5;
        e.mesh.position.y = 0.14 + Math.sin(e.phase) * 0.03;
      });

      // 6. 島民動畫
      if (this.guanyuActor) {
        const gy = this.guanyuActor;
        gy.chopTimer += dt * 2.6;
        const swing = Math.sin(gy.chopTimer);
        gy.weaponArm.rotation.x = -0.15 + swing * 0.65;
        if (swing > 0.85 && !gy.didChop) {
          gy.didChop = true;
          _tempOrigin.copy(gy.group.position).add(new THREE.Vector3(0.22, 0.55, 0));
          this.spawnParticles(_tempOrigin, '#e6b87d', 7, 'dust');
        }
        if (swing < 0) gy.didChop = false;
      }

      if (this.zhangfeiActor) {
        const zf = this.zhangfeiActor;
        zf.actor.rotation.x = Math.sin(elapsed * 3.0) * 0.06;
        zf.bubbleTimer += dt;
        if (zf.bubbleTimer > 0.45) {
          zf.bubbleTimer = 0;
          _tempOrigin.copy(zf.group.position).add(new THREE.Vector3(0.28, 1.0, 0));
          this.spawnParticles(_tempOrigin, '#ffffff', 2, 'bubble');
        }
        zf.wineIncomeTimer += dt;
        if (zf.wineIncomeTimer >= 9) {
          zf.wineIncomeTimer = 0;
          const wineCoins = Math.round(
            28 * MANSION_STAGES[this.mansionStage].multiplier * (this.guests.guanyu ? 1.3 : 1)
          );
          this.coins += wineCoins;
          this.emitFloatingText(zf.group.position, `🍑 果露賣出 +${wineCoins}`, true);
          this.emitHudState();
        }
      }

      if (this.zhugeliangActor) {
        const zl = this.zhugeliangActor;
        zl.fanPivot.rotation.x = -0.1 + Math.sin(elapsed * 2.8) * 0.14;
        zl.fanPivot.rotation.z = -0.08 + Math.cos(elapsed * 2.8) * 0.1;
        zl.chestTimer += dt;
        if (zl.chestTimer >= 12) {
          zl.chestTimer = 0;
          this.spawnZhugeChest();
        }
      }

      this.treasureChests.forEach((c) => {
        c.phase += dt * 3;
        c.group.position.y = 1.6 + Math.abs(Math.sin(c.phase)) * 0.08;
      });

      // 7. Particles update
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          this.particles.splice(i, 1);
          continue;
        }
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - p.life / p.maxLife;
      }

      // 8. Passive mansion income
      this.passiveTimer += dt;
      if (this.passiveTimer >= 2.5) {
        this.passiveTimer = 0;
        const base = MANSION_STAGES[this.mansionStage].passiveCoins;
        const gain = Math.round(base * (this.guests.guanyu ? 1.3 : 1));
        this.coins += gain;
        this.emitHudState();
      }

    }
  }

  public visitorSpend(): number {
    const guests = Object.values(this.guests).filter(Boolean).length;
    return Math.round(4 + this.mansionStage * 4 + guests * 2);
  }

  public postRender(): void {
    /* 田園區的飄字由畫面上層處理 */
  }

  public setDayNight(info: DayNightInfo): void {
    void info;
  }

  public setSoundEnabled(on: boolean): void {
    if (this.sound.isMuted() === on) this.sound.toggleMute();
  }

  public unlockAudio(): void {
    this.sound.unlock();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rainMesh) {
      this.scene.remove(this.rainMesh);
      this.rainMesh.geometry.dispose();
      this.rainMat?.dispose();
    }
    if (this.blossomMesh) {
      this.scene.remove(this.blossomMesh);
      this.blossomMesh.geometry.dispose();
      this.blossomMat?.dispose();
    }
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
    this.particleGeo.dispose();

    disposeObject3D(this.worldGroup);
    this.sound.dispose();
  }
}
