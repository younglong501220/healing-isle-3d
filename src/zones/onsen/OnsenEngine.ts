import * as THREE from 'three';
import type { DayNightInfo, FocusView, IslandZone, ZoneHost } from '../../island/host';
import { OnsenAudioFX } from './audio';
import { CaretakerRig, createCaretakerMesh, createGuestMesh } from './characters';
import {
  buildOnsenEnvironment,
  OnsenEnvironment,
  POOL_CENTER,
  POOL_D,
  POOL_W,
  STEAM_COUNT,
  TATAMI_SURFACE_Y,
  WATER_Y,
} from './environment';
import { FacilityManager } from './facilities';
import {
  createHeartTexture,
  createNorenTexture,
  createPopupTexture,
  createStarTexture,
  createSteamTexture,
  createTatamiTexture,
  createWoodGridTexture,
} from './textures';
import {
  FACILITY_COSTS,
  GuestAgent,
  HudSnapshot,
  MAINTENANCE_COSTS,
  PoolSlot,
  RestTower,
  GuestType,
} from './types';

const GUEST_TYPES: GuestType[] = ['capybara', 'snowmonkey', 'duckling', 'otter'];
const STACK_LAYER_STEP = 0.9;

const DAY_SKY = new THREE.Color(0xffefe0);
const NIGHT_SKY = new THREE.Color(0x0b1533);
const DAY_AMB_COLOR = new THREE.Color(0xfff1d6);
const NIGHT_AMB_COLOR = new THREE.Color(0x3d5291);
const DAY_HEMI_SKY = new THREE.Color(0xffe9c9);
const NIGHT_HEMI_SKY = new THREE.Color(0x1e2e5c);
const DAY_DIR_COLOR = new THREE.Color(0xfff6e0);
const NIGHT_DIR_COLOR = new THREE.Color(0x88aaff);
const WATER_CLEAN_COLOR = new THREE.Color(0x7ed4f0);
const WATER_DIRTY_COLOR = new THREE.Color(0x8fa876);
const UPKEEP_INTERVAL = 15.0;

interface FloatingSprite {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  vy: number;
  vx: number;
  baseScale: number;
  isPopup: boolean;
  tex?: THREE.CanvasTexture;
}

interface ActiveYuzu {
  mesh: THREE.Group;
  vy: number;
  phase: number;
  isPermanent: boolean;
  life: number;
}

interface BounceAnim {
  mesh: THREE.Object3D;
  age: number;
  duration: number;
  targetScale: number;
}

interface FallenItem {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
}

type CaretakerState =
  | 'PATROL'
  | 'WALK_TO_LEAF'
  | 'SWEEPING'
  | 'WALK_TO_POOL'
  | 'CHANGING_WATER';

function elasticOut(t: number): number {
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

export class OnsenEngine implements IslandZone {
  private host: ZoneHost;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onToast: (msg: string) => void;
  public readonly focusView: FocusView = {
    pos: new THREE.Vector3(11.5, 10.5, 13.5),
    target: new THREE.Vector3(0, 0.6, 0.5),
    minDistance: 7,
    maxDistance: 30,
  };

  private isSoftwareGl: boolean;
  public readonly scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;

  private audio = new OnsenAudioFX();
  private env: OnsenEnvironment;
  private facilities: FacilityManager;
  private maxAnisotropy: number;

  private texSteam: THREE.CanvasTexture;
  private texHeart: THREE.CanvasTexture;
  private texStar: THREE.CanvasTexture;
  private texTatami: THREE.CanvasTexture;
  private texWoodGrid: THREE.CanvasTexture;
  private texNoren: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture];

  private poolSlots: PoolSlot[];
  private restTowers: RestTower[];
  private guests: GuestAgent[] = [];
  private floatingSprites: FloatingSprite[] = [];
  private activeYuzus: ActiveYuzu[] = [];
  private bounceAnimations: BounceAnim[] = [];

  // 金幣放在全島共用錢包
  private get coins(): number {
    return this.host.wallet.coins;
  }
  private set coins(v: number) {
    this.host.wallet.coins = v;
  }
  private stars = 1.0;
  private servedCount = 0;
  private maxGuests = 6;
  private yuzuLevel = 0;
  private teaLevel = 0;
  private chairLevel = 0;
  private readonly maxFacilityLevel = 3;
  private isNight = false;
  private nightFactor = 0;
  private yuzuFeverTimer = 0;
  private yuzuCooldown = 0;
  private isStackingBonus = false;
  private maxStackHeight = 0;
  private teaIncomeTimer = 0;
  private chairIncomeTimer = 0;
  private guestSpawnTimer = 1.0;
  private uiSyncTimer = 0;

  // Maintenance, Cleanliness & Caretaker Staff
  private staffLevel = 1;
  private readonly maxStaffLevel = 3;
  private waterCleanliness = 96;
  private ambientMess = 0;
  private tidiness = 94;
  private upkeepTimer = UPKEEP_INTERVAL;
  private isChangingWater = false;
  private waterRefreshTimer = 0;
  private waterRefillApplied = false;
  private leafSpawnTimer = 4.5;
  private fallenItems: FallenItem[] = [];
  private caretakerRig: CaretakerRig;
  private caretakerState: CaretakerState = 'PATROL';
  private caretakerWaypoints: THREE.Vector3[] = [];
  private caretakerTargetLeaf: FallenItem | null = null;
  private caretakerActionTimer = 0;
  private caretakerWalkPhase = 0;
  private caretakerPatrolIdx = 0;
  private readonly patrolPoints: THREE.Vector3[] = [
    new THREE.Vector3(-3.3, 0.52, 3.8),
    new THREE.Vector3(2.8, 0.52, 4.4),
    new THREE.Vector3(3.4, 0.52, -2.2),
    new THREE.Vector3(-3.5, 0.52, -2.5),
  ];

  private isDisposed = false;
  private spawnTimeouts: number[] = [];

  // 點心攤：用田園送來的雞蛋、南瓜做溫泉蛋與南瓜糰子，賣給泡湯的客人
  private snackTimer = 9;
  private snacksSold = 0;

  constructor(
    host: ZoneHost,
    callbacks: {
      onHudUpdate: (snapshot: HudSnapshot) => void;
      onToast: (msg: string) => void;
    },
  ) {
    this.host = host;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onToast = callbacks.onToast;

    this.isSoftwareGl = host.isSoftwareGl;

    // 區域自己的場景，會被放進整座島的場景裡（天空、霧與主光源由島嶼負責）
    this.scene = new THREE.Scene();
    this.camera = host.camera;
    this.renderer = host.renderer;

    this.ambientLight = new THREE.AmbientLight(DAY_AMB_COLOR.clone(), 0.72);

    this.hemiLight = new THREE.HemisphereLight(DAY_HEMI_SKY.clone(), 0x8d6e63, 0.35);

    this.dirLight = new THREE.DirectionalLight(DAY_DIR_COLOR.clone(), 0.95);
    this.dirLight.position.set(10, 15, 9);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 42;
    const d = 11.5;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.texSteam = createSteamTexture(this.maxAnisotropy);
    this.texHeart = createHeartTexture(this.maxAnisotropy);
    this.texStar = createStarTexture(this.maxAnisotropy);
    this.texTatami = createTatamiTexture(this.maxAnisotropy);
    this.texWoodGrid = createWoodGridTexture(this.maxAnisotropy);
    this.texNoren = [
      createNorenTexture('暖', this.maxAnisotropy),
      createNorenTexture('呼', this.maxAnisotropy),
      createNorenTexture('呼', this.maxAnisotropy),
    ];

    this.env = buildOnsenEnvironment(this.scene, {
      starTex: this.texStar,
      tatamiTex: this.texTatami,
      woodGridTex: this.texWoodGrid,
      steamTex: this.texSteam,
      norenTextures: this.texNoren,
    });

    this.facilities = new FacilityManager(
      this.scene,
      this.env.hinokiMat,
      this.env.fencePostMat,
      this.env.lanterns,
      (obj, targetScale = 1) => this.triggerBounceIn(obj, targetScale),
      (isPermanent) => this.createYuzuMesh(isPermanent),
    );

    this.poolSlots = [
      { pos: new THREE.Vector3(-1.35, WATER_Y - 0.14, -1.2), rotY: 0.3, occupant: null },
      { pos: new THREE.Vector3(0.0, WATER_Y - 0.14, -1.25), rotY: 0.0, occupant: null },
      { pos: new THREE.Vector3(1.35, WATER_Y - 0.14, -1.2), rotY: -0.3, occupant: null },
      { pos: new THREE.Vector3(-1.35, WATER_Y - 0.14, 0.6), rotY: 2.7, occupant: null },
      { pos: new THREE.Vector3(0.0, WATER_Y - 0.14, 0.65), rotY: Math.PI, occupant: null },
      { pos: new THREE.Vector3(1.35, WATER_Y - 0.14, 0.6), rotY: -2.7, occupant: null },
    ];

    this.restTowers = [
      {
        id: 0,
        basePos: new THREE.Vector3(4.35, TATAMI_SURFACE_Y + 0.5, 3.85),
        rotY: -0.55,
        members: [],
        incomingCount: 0,
      },
      {
        id: 1,
        basePos: new THREE.Vector3(6.0, TATAMI_SURFACE_Y + 0.5, 3.6),
        rotY: -0.85,
        members: [],
        incomingCount: 0,
      },
      {
        id: 2,
        basePos: new THREE.Vector3(4.75, TATAMI_SURFACE_Y + 0.5, 2.2),
        rotY: -0.3,
        members: [],
        incomingCount: 0,
      },
    ];

    // Initialize 3D Caretaker Staff & initial fallen courtyard petals
    this.caretakerRig = createCaretakerMesh();
    this.caretakerRig.group.position.set(-2.8, 0.52, 4.2);
    this.scene.add(this.caretakerRig.group);
    this.caretakerWaypoints = [this.patrolPoints[0].clone()];

    for (let i = 0; i < 3; i++) {
      this.spawnFallenItem();
    }

    this.spawnGuest();
    this.spawnTimeouts.push(window.setTimeout(() => !this.isDisposed && this.spawnGuest(), 900));
    this.spawnTimeouts.push(window.setTimeout(() => !this.isDisposed && this.spawnGuest(), 1800));
    // 島嶼的星空與月亮由島嶼統一處理
    this.env.starField.visible = false;
    this.env.moonMesh.visible = false;
    this.emitHud();
  }

  public update(dt: number, elapsed: number): void {
    if (this.isDisposed) return;
    dt = Math.min(dt, 0.08);
    this.updateDayNight(dt, elapsed);
    this.updateWaterAndSteam(dt, elapsed);
    this.updateYuzus(dt, elapsed);
    this.updateFloatingSprites(dt);
    this.updateBounces(dt);
    this.updateEconomyAndFever(dt);
    this.updateMaintenanceAndCleanliness(dt);
    this.updateCaretakerAI(dt, elapsed);
    this.updateSnackStall(dt);

    this.guestSpawnTimer -= dt;
    if (this.guestSpawnTimer <= 0) {
      this.spawnGuest();
      this.guestSpawnTimer = 3.2 + Math.random() * 1.6;
    }
    this.updateGuestAI(dt, elapsed);

    this.uiSyncTimer += dt;
    if (this.uiSyncTimer >= 0.25) {
      this.uiSyncTimer = 0;
      this.emitHud();
    }
  }

  public postRender(): void {
    /* 溫泉區沒有畫面上的對話框需要跟著移動 */
  }

  /** 由島嶼統一推進日夜 */
  public setDayNight(info: DayNightInfo): void {
    this.nightFactor = info.nightFactor;
    this.isNight = info.nightFactor > 0.5;
  }

  /* 溫泉區用下方面板操作，不需要點擊場景 */
  public onPointerDown(): void {}
  public onPointerUp(): void {}
  public onPointerMove(): void {}

  public setSoundEnabled(on: boolean): void {
    this.audio.enabled = on;
  }

  public unlockAudio(): void {
    /* 第一次播放音效時才建立音訊 */
  }

  private updateDayNight(dt: number, elapsed: number): void {
    void dt;
    const nf = this.nightFactor;

    this.ambientLight.color.lerpColors(DAY_AMB_COLOR, NIGHT_AMB_COLOR, nf);
    this.ambientLight.intensity = 0.72 * (1 - nf) + 0.48 * nf;
    this.hemiLight.color.lerpColors(DAY_HEMI_SKY, NIGHT_HEMI_SKY, nf);
    this.dirLight.color.lerpColors(DAY_DIR_COLOR, NIGHT_DIR_COLOR, nf);
    this.dirLight.intensity = 0.95 * (1 - nf) + 0.42 * nf;

    this.env.starMat.opacity = Math.max(0, nf * (0.85 + Math.sin(elapsed * 2.2) * 0.12));
    this.env.starField.rotation.y = elapsed * 0.008;
    this.env.moonMat.opacity = nf * 0.92;

    for (const l of this.env.lanterns) {
      const flicker = 1 + Math.sin(elapsed * 7.5 + l.phase) * 0.07;
      l.light.intensity = nf * 1.75 * flicker;
      l.coreMat.emissiveIntensity = nf * 1.85 * flicker;
    }
  }

  private updateWaterAndSteam(dt: number, elapsed: number): void {
    const waterPosAttr = this.env.waterGeo.attributes.position;
    const waterCount = waterPosAttr.count;
    for (let i = 0; i < waterCount; i++) {
      const vx = waterPosAttr.getX(i);
      const vy = waterPosAttr.getY(i);
      const wave =
        Math.sin(vx * 2.2 + elapsed * 2.4) * 0.025 +
        Math.cos(vy * 2.6 + elapsed * 1.9) * 0.02;
      waterPosAttr.setZ(i, wave);
    }
    waterPosAttr.needsUpdate = true;
    this.env.waterGeo.computeVertexNormals();

    // Water drain & refill animation + cleanliness color tint
    if (this.isChangingWater) {
      this.waterRefreshTimer += dt;
      const dur = 2.2;
      const p = Math.min(1, this.waterRefreshTimer / dur);
      if (p < 0.45) {
        const drainT = p / 0.45;
        this.env.waterMesh.position.y = WATER_Y - 0.22 * drainT;
      } else {
        if (!this.waterRefillApplied) {
          this.waterRefillApplied = true;
          this.waterCleanliness = 100;
          this.audio.splash();
        }
        const fillT = (p - 0.45) / 0.55;
        this.env.waterMesh.position.y = WATER_Y - 0.22 * (1 - fillT);
      }
      if (p >= 1) {
        this.env.waterMesh.position.y = WATER_Y;
        this.isChangingWater = false;
        this.waterRefreshTimer = 0;
      }
    } else {
      this.env.waterMesh.position.y = WATER_Y;
    }

    const cleanRatio = Math.max(0, Math.min(1, this.waterCleanliness / 100));
    this.env.waterMat.color.lerpColors(WATER_DIRTY_COLOR, WATER_CLEAN_COLOR, cleanRatio);

    const sPos = this.env.steamGeo.attributes.position;
    for (let i = 0; i < STEAM_COUNT; i++) {
      const d = this.env.steamData[i];
      d.life += d.speed * dt;
      if (d.life >= 1.0) {
        d.life = 0;
        d.baseX = POOL_CENTER.x + (Math.random() - 0.5) * (POOL_W - 0.45);
        d.baseZ = POOL_CENTER.z + (Math.random() - 0.5) * (POOL_D - 0.45);
      }
      const y = WATER_Y + 0.05 + d.life * 2.6;
      const x =
        d.baseX + Math.sin(elapsed * d.swayFreq + d.phase) * d.swayAmp * (0.4 + d.life);
      const z =
        d.baseZ + Math.cos(elapsed * d.swayFreq * 0.8 + d.phase) * d.swayAmp * 0.6;
      sPos.setXYZ(i, x, y, z);
    }
    sPos.needsUpdate = true;
    this.env.steamMat.opacity = (0.28 + 0.14 * cleanRatio) + this.nightFactor * 0.14;
  }

  private updateYuzus(dt: number, elapsed: number): void {
    for (let i = this.activeYuzus.length - 1; i >= 0; i--) {
      const yz = this.activeYuzus[i];
      if (!yz.isPermanent) {
        yz.life -= dt;
        if (yz.life <= 0) {
          this.scene.remove(yz.mesh);
          this.activeYuzus.splice(i, 1);
          continue;
        }
        if (yz.life < 1.0) {
          yz.mesh.scale.setScalar(Math.max(0.01, yz.life));
        }
      }
      if (yz.mesh.position.y > WATER_Y + 0.02 || yz.vy > 0) {
        yz.vy -= 9.8 * dt;
        yz.mesh.position.y += yz.vy * dt;
        if (yz.mesh.position.y <= WATER_Y) {
          yz.mesh.position.y = WATER_Y;
          yz.vy = Math.abs(yz.vy) * 0.35;
          if (yz.vy < 0.3) yz.vy = 0;
        }
      } else {
        yz.mesh.position.y = WATER_Y + Math.sin(elapsed * 2.8 + yz.phase) * 0.035;
        yz.mesh.rotation.z = Math.sin(elapsed * 1.9 + yz.phase) * 0.15;
      }
    }
  }

  private updateFloatingSprites(dt: number): void {
    for (let i = this.floatingSprites.length - 1; i >= 0; i--) {
      const f = this.floatingSprites[i];
      f.life += dt;
      const p = f.life / f.maxLife;
      if (p >= 1) {
        this.scene.remove(f.sprite);
        f.sprite.material.dispose();
        if (f.tex) f.tex.dispose();
        this.floatingSprites.splice(i, 1);
        continue;
      }
      f.sprite.position.y += f.vy * dt;
      f.sprite.position.x += f.vx * dt;
      f.sprite.material.opacity = 1 - Math.pow(p, 1.8);
      if (!f.isPopup) {
        const sc = f.baseScale * (0.85 + Math.sin(p * Math.PI) * 0.35);
        f.sprite.scale.set(sc, sc, 1);
      }
    }
  }

  private updateBounces(dt: number): void {
    for (let i = this.bounceAnimations.length - 1; i >= 0; i--) {
      const b = this.bounceAnimations[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);
      b.mesh.scale.setScalar(b.targetScale * elasticOut(t));
      if (t >= 1) {
        b.mesh.scale.setScalar(b.targetScale);
        this.bounceAnimations.splice(i, 1);
      }
    }
  }

  private updateEconomyAndFever(dt: number): void {
    if (this.yuzuFeverTimer > 0) this.yuzuFeverTimer = Math.max(0, this.yuzuFeverTimer - dt);
    if (this.yuzuCooldown > 0) this.yuzuCooldown = Math.max(0, this.yuzuCooldown - dt);

    const autoSpeedMult = this.isStackingBonus ? 2.0 : 1.0;

    if (this.teaLevel > 0) {
      this.teaIncomeTimer += dt * autoSpeedMult;
      if (this.teaIncomeTimer >= 4.2) {
        this.teaIncomeTimer = 0;
        const tip = this.addCoins(12 * this.teaLevel);
        this.audio.coin();
        this.spawnPopupBadge(
          new THREE.Vector3(-5.1, 1.3, 2.2),
          `茶攤 +${tip}`,
          '#DCF4CE',
          '#2F6F28',
        );
      }
    }

    if (this.chairLevel > 0) {
      this.chairIncomeTimer += dt * autoSpeedMult;
      if (this.chairIncomeTimer >= 5.0) {
        this.chairIncomeTimer = 0;
        const tip = this.addCoins(16 * this.chairLevel);
        this.audio.coin();
        this.spawnPopupBadge(
          new THREE.Vector3(-4.9, 1.2, -3.1),
          `按摩 +${tip}`,
          '#FFE0EA',
          '#A62B5A',
        );
      }
    }
  }

  private triggerBounceIn(obj: THREE.Object3D, targetScale = 1): void {
    obj.scale.setScalar(0.01);
    this.bounceAnimations.push({
      mesh: obj,
      age: 0,
      duration: 0.65,
      targetScale,
    });
  }

  private createYuzuMesh(isPermanent = false): void {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.42 }),
    );
    body.scale.set(1.05, 0.92, 1.05);
    body.castShadow = true;
    g.add(body);

    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x56a844, roughness: 0.6 }),
    );
    leaf.scale.set(1.5, 0.4, 0.8);
    leaf.position.set(0.05, 0.15, 0);
    leaf.rotation.z = 0.3;
    g.add(leaf);

    const rx = POOL_CENTER.x + (Math.random() - 0.5) * (POOL_W - 0.8);
    const rz = POOL_CENTER.z + (Math.random() - 0.5) * (POOL_D - 0.8);
    g.position.set(rx, isPermanent ? WATER_Y : 3.2 + Math.random() * 1.4, rz);
    this.scene.add(g);

    this.activeYuzus.push({
      mesh: g,
      vy: isPermanent ? 0 : -2.5,
      phase: Math.random() * Math.PI * 2,
      isPermanent,
      life: isPermanent ? Infinity : 10.5,
    });
  }

  private spawnHeartParticle(pos: THREE.Vector3): void {
    const mat = new THREE.SpriteMaterial({
      map: this.texHeart,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(
      pos.x + (Math.random() - 0.5) * 0.35,
      pos.y + 0.65,
      pos.z + (Math.random() - 0.5) * 0.35,
    );
    sp.scale.set(0.32, 0.32, 1);
    this.scene.add(sp);
    this.floatingSprites.push({
      sprite: sp,
      life: 0,
      maxLife: 1.45,
      vy: 0.75 + Math.random() * 0.25,
      vx: (Math.random() - 0.5) * 0.25,
      baseScale: 0.34,
      isPopup: false,
    });
  }

  private spawnPopupBadge(
    pos: THREE.Vector3,
    text: string,
    bgColor = '#FFF2B2',
    textColor = '#C95912',
  ): void {
    const tex = createPopupTexture(text, bgColor, textColor, this.maxAnisotropy);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(pos.x, pos.y + 1.05, pos.z);
    sp.scale.set(1.25, 0.44, 1);
    this.scene.add(sp);
    this.floatingSprites.push({
      sprite: sp,
      life: 0,
      maxLife: 1.5,
      vy: 0.85,
      vx: 0,
      baseScale: 1.25,
      isPopup: true,
      tex,
    });
  }

  private buildSafePath(fromPos: THREE.Vector3, toPos: THREE.Vector3): THREE.Vector3[] {
    const path: THREE.Vector3[] = [];
    const crossZ =
      (fromPos.z > 1.8 && toPos.z < -0.5) || (fromPos.z < -0.5 && toPos.z > 1.8);
    const insideCenterX = Math.abs(fromPos.x) < 2.6 && Math.abs(toPos.x) < 2.6;
    if (crossZ && insideCenterX) {
      const sideX = fromPos.x >= 0 ? 3.2 : -3.2;
      path.push(new THREE.Vector3(sideX, 0.52, 2.3));
      path.push(new THREE.Vector3(sideX, 0.52, -2.5));
    } else if (fromPos.z < 1.5 && toPos.x > 3.2 && toPos.z > 1.8) {
      path.push(new THREE.Vector3(3.15, 0.52, 1.8));
    }
    path.push(toPos.clone());
    return path;
  }

  private spawnGuest(): void {
    if (this.guests.length >= this.maxGuests) return;
    const type = GUEST_TYPES[Math.floor(Math.random() * GUEST_TYPES.length)];
    const mesh = createGuestMesh(type);
    const startX = (Math.random() - 0.5) * 1.1;
    mesh.position.set(startX, 0.52, 8.6);
    this.scene.add(mesh);

    const guest: GuestAgent = {
      id: Math.random().toString(36).slice(2, 9),
      type,
      mesh,
      state: 'ENTERING',
      waypoints: [],
      targetSlot: null,
      targetTower: null,
      stackLayer: 0,
      timer: 0,
      heartTimer: 0,
      stackCoinTimer: 0,
      waddlePhase: Math.random() * Math.PI * 2,
      speed: 2.0 + Math.random() * 0.45,
    };

    this.assignPoolOrRest(guest);
    this.guests.push(guest);
  }

  private assignPoolOrRest(guest: GuestAgent): void {
    const freePool = this.poolSlots.filter((s) => s.occupant === null);
    if (freePool.length > 0) {
      const slot = freePool[Math.floor(Math.random() * freePool.length)];
      slot.occupant = guest;
      guest.targetSlot = slot;
      guest.state = 'WALKING_TO_POOL';
      guest.waypoints = this.buildSafePath(
        guest.mesh.position,
        new THREE.Vector3(slot.pos.x, 0.52, slot.pos.z),
      );
    } else {
      this.assignRestTower(guest);
    }
  }

  private assignRestTower(guest: GuestAgent): void {
    let candidate = this.restTowers.find(
      (t) => t.members.length + t.incomingCount === 1 || t.members.length + t.incomingCount === 2,
    );
    if (!candidate) {
      candidate = this.restTowers.find((t) => t.members.length + t.incomingCount === 0);
    }
    if (!candidate) {
      candidate = this.restTowers
        .slice()
        .sort((a, b) => a.members.length + a.incomingCount - (b.members.length + b.incomingCount))[0];
    }

    candidate.incomingCount++;
    guest.targetTower = candidate;
    guest.state = 'WALKING_TO_REST';
    const approachPos = new THREE.Vector3(
      candidate.basePos.x,
      candidate.basePos.y,
      candidate.basePos.z,
    );
    guest.waypoints = this.buildSafePath(guest.mesh.position, approachPos);
  }

  private getCoinMultiplier(): number {
    const yuzuBonus = 1 + this.yuzuLevel * 0.5;
    const stackBonus = this.isStackingBonus ? 2 : 1;
    const feverBonus = this.yuzuFeverTimer > 0 ? 1.5 : 1;
    const hygieneFactor =
      this.waterCleanliness < 40 || this.tidiness < 40
        ? 0.7
        : this.waterCleanliness >= 75 && this.tidiness >= 75
          ? 1.15
          : 1.0;
    return yuzuBonus * stackBonus * feverBonus * hygieneFactor * this.rainBonus;
  }

  /** 下雨時泡湯特別舒服，收入 ×1.2（由島嶼天氣設定） */
  rainBonus = 1;

  private getUpkeepCost(): number {
    const facilitySum = this.yuzuLevel + this.teaLevel + this.chairLevel;
    return 10 + facilitySum * 5 + this.staffLevel * 8;
  }

  private spawnFallenItem(): void {
    if (this.fallenItems.length >= 12) return;
    let x = 0;
    let z = 0;
    for (let attempt = 0; attempt < 10; attempt++) {
      x = (Math.random() - 0.5) * 12.6;
      z = (Math.random() - 0.5) * 12.6;
      const inPool = Math.abs(x) < 2.95 && z > -2.65 && z < 2.05;
      const onTatami = x > 2.8 && z > 0.9;
      if (!inPool && !onTatami) break;
    }

    const isSakura = Math.random() < 0.65;
    const mat = new THREE.MeshStandardMaterial({
      color: isSakura ? 0xffb7ce : 0xa5be6b,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.16, 7), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.scale.set(1.25, 0.75, 1);
    mesh.position.set(x, 0.025, z);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    this.fallenItems.push({
      mesh,
      pos: new THREE.Vector3(x, 0.52, z),
    });
  }

  private removeFallenItem(item: FallenItem): void {
    this.scene.remove(item.mesh);
    item.mesh.geometry.dispose();
    (item.mesh.material as THREE.Material).dispose();
    const idx = this.fallenItems.indexOf(item);
    if (idx >= 0) this.fallenItems.splice(idx, 1);
  }

  private triggerWaterRefresh(byStaff: boolean): void {
    if (this.isChangingWater) return;
    this.isChangingWater = true;
    this.waterRefreshTimer = 0;
    this.waterRefillApplied = false;
    this.spawnPopupBadge(
      new THREE.Vector3(POOL_CENTER.x, 1.0, POOL_CENTER.z + 1.4),
      byStaff ? '管理員換新水!' : '換新溫泉水!',
      '#D6F4FF',
      '#1864AB',
    );
  }

  private updateMaintenanceAndCleanliness(dt: number): void {
    // 1. Water cleanliness drains based on soaking guests + slight ambient drift
    const soakingCount = this.guests.filter((g) => g.state === 'SOAKING').length;
    if (!this.isChangingWater) {
      const drainRate = 0.25 + soakingCount * 0.45;
      this.waterCleanliness = Math.max(0, this.waterCleanliness - drainRate * dt);
    }

    // 2. Courtyard fallen leaves / petals accumulate gradually
    this.leafSpawnTimer -= dt;
    if (this.leafSpawnTimer <= 0) {
      this.spawnFallenItem();
      this.leafSpawnTimer = 5.5 + Math.random() * 2.5;
    }

    this.ambientMess = Math.min(28, this.ambientMess + (0.22 + this.guests.length * 0.05) * dt);
    this.tidiness = Math.max(
      0,
      Math.min(100, Math.round(100 - this.fallenItems.length * 6 - this.ambientMess)),
    );

    // 3. Periodic Maintenance & Management Upkeep Cost
    this.upkeepTimer -= dt;
    if (this.upkeepTimer <= 0) {
      this.upkeepTimer = UPKEEP_INTERVAL;
      const cost = this.getUpkeepCost();
      const paid = Math.min(this.coins, cost);
      this.coins -= paid;
      if (paid > 0) {
        this.spawnPopupBadge(
          new THREE.Vector3(0, 1.5, 7.6),
          `維護管理 -${paid}`,
          '#FFE8CC',
          '#9C4221',
        );
      }
    }
  }

  private updateCaretakerAI(dt: number, elapsed: number): void {
    const rig = this.caretakerRig;
    const speed = 1.75 + (this.staffLevel - 1) * 0.65;
    const autoWaterThreshold = 52 + (this.staffLevel - 1) * 10;

    // Reset arm poses smoothly when not actively sweeping/pouring
    if (this.caretakerState !== 'SWEEPING') {
      rig.broomPivot.rotation.y += (Math.sin(elapsed * 3.5) * 0.15 - rig.broomPivot.rotation.y) * Math.min(1, dt * 8);
    }
    if (this.caretakerState !== 'CHANGING_WATER') {
      rig.bucketPivot.rotation.x += (0 - rig.bucketPivot.rotation.x) * Math.min(1, dt * 8);
    }

    // Decide next duty when patrolling
    if (this.caretakerState === 'PATROL') {
      if (this.waterCleanliness < autoWaterThreshold && !this.isChangingWater && this.coins >= 15) {
        this.caretakerState = 'WALK_TO_POOL';
        this.caretakerWaypoints = this.buildSafePath(
          rig.group.position,
          new THREE.Vector3(0, 0.52, 2.35),
        );
      } else if (this.fallenItems.length > 0) {
        // Pick closest leaf/petal
        let nearest = this.fallenItems[0];
        let minDist = rig.group.position.distanceTo(nearest.pos);
        for (let i = 1; i < this.fallenItems.length; i++) {
          const d = rig.group.position.distanceTo(this.fallenItems[i].pos);
          if (d < minDist) {
            minDist = d;
            nearest = this.fallenItems[i];
          }
        }
        this.caretakerTargetLeaf = nearest;
        this.caretakerState = 'WALK_TO_LEAF';
        this.caretakerWaypoints = this.buildSafePath(rig.group.position, nearest.pos);
      }
    }

    // Movement along waypoints
    if (
      this.caretakerState === 'PATROL' ||
      this.caretakerState === 'WALK_TO_LEAF' ||
      this.caretakerState === 'WALK_TO_POOL'
    ) {
      if (this.caretakerWaypoints.length > 0) {
        const target = this.caretakerWaypoints[0];
        const dx = target.x - rig.group.position.x;
        const dz = target.z - rig.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.16) {
          rig.group.position.x = target.x;
          rig.group.position.z = target.z;
          this.caretakerWaypoints.shift();
        } else {
          const step = Math.min(dist, speed * dt);
          rig.group.position.x += (dx / dist) * step;
          rig.group.position.z += (dz / dist) * step;

          const desiredRot = Math.atan2(dx, dz);
          let diff = desiredRot - rig.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rig.group.rotation.y += diff * Math.min(1, dt * 9);

          this.caretakerWalkPhase += dt * 11;
          rig.group.rotation.z = Math.sin(this.caretakerWalkPhase) * 0.1;
          rig.group.position.y = 0.52 + Math.abs(Math.sin(this.caretakerWalkPhase)) * 0.06;
        }
      } else {
        rig.group.rotation.z = 0;
        rig.group.position.y = 0.52;

        if (this.caretakerState === 'PATROL') {
          this.caretakerPatrolIdx = (this.caretakerPatrolIdx + 1) % this.patrolPoints.length;
          this.caretakerWaypoints = this.buildSafePath(
            rig.group.position,
            this.patrolPoints[this.caretakerPatrolIdx],
          );
        } else if (this.caretakerState === 'WALK_TO_LEAF') {
          this.caretakerState = 'SWEEPING';
          this.caretakerActionTimer = Math.max(0.45, 1.0 - (this.staffLevel - 1) * 0.22);
        } else if (this.caretakerState === 'WALK_TO_POOL') {
          this.caretakerState = 'CHANGING_WATER';
          this.caretakerActionTimer = 1.6;
          if (this.coins >= 15) {
            this.coins -= 15;
            this.spawnPopupBadge(
              new THREE.Vector3(0, 1.35, 2.35),
              '換水耗材 -15',
              '#E7F5FF',
              '#1864AB',
            );
          }
          this.triggerWaterRefresh(true);
        }
      }
    } else if (this.caretakerState === 'SWEEPING') {
      rig.broomPivot.rotation.y = Math.sin(elapsed * 16) * 0.55;
      this.caretakerActionTimer -= dt;
      if (this.caretakerActionTimer <= 0) {
        if (this.caretakerTargetLeaf && this.fallenItems.includes(this.caretakerTargetLeaf)) {
          this.removeFallenItem(this.caretakerTargetLeaf);
        }
        this.caretakerTargetLeaf = null;
        this.ambientMess = Math.max(0, this.ambientMess - 6);
        rig.broomPivot.rotation.y = 0;
        this.caretakerState = 'PATROL';
      }
    } else if (this.caretakerState === 'CHANGING_WATER') {
      // Face the hot spring pool and pour water bucket
      let rotDiff = Math.PI - rig.group.rotation.y;
      while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      rig.group.rotation.y += rotDiff * Math.min(1, dt * 8);
      rig.bucketPivot.rotation.x = 0.85 + Math.sin(elapsed * 6) * 0.12;

      this.caretakerActionTimer -= dt;
      if (this.caretakerActionTimer <= 0) {
        rig.bucketPivot.rotation.x = 0;
        this.caretakerState = 'PATROL';
        this.caretakerWaypoints = this.buildSafePath(
          rig.group.position,
          this.patrolPoints[this.caretakerPatrolIdx],
        );
      }
    }
  }

  private updateSnackStall(dt: number): void {
    this.snackTimer -= dt;
    if (this.snackTimer > 0) return;
    this.snackTimer = 11 + Math.random() * 4;
    const soakers = this.guests.filter((g) => g.state === 'SOAKING' || g.state === 'RESTING');
    if (soakers.length === 0) return;
    const pantry = this.host.pantry;
    let label = '';
    let gain = 0;
    if (pantry.take({ pumpkin: 1 })) {
      label = '🎃 南瓜糰子';
      gain = 34;
    } else if (pantry.take({ egg: 1 })) {
      label = '🥚 溫泉蛋';
      gain = 20;
    } else {
      return;
    }
    const paid = this.addCoins(gain * this.getCoinMultiplier());
    this.snacksSold++;
    const who = soakers[Math.floor(Math.random() * soakers.length)];
    this.spawnHeartParticle(who.mesh.position);
    this.spawnPopupBadge(
      who.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
      `${label} +${paid}`,
      '#FFF4C2',
      '#9C4221',
    );
  }

  public visitorSpend(): number {
    return Math.round(5 + this.stars * 2 + (this.yuzuLevel + this.teaLevel + this.chairLevel));
  }

  private addCoins(amount: number): number {
    const val = Math.max(1, Math.round(amount));
    this.coins += val;
    return val;
  }

  private updateGuestAI(dt: number, elapsed: number): void {
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const g = this.guests[i];

      if (
        g.state === 'WALKING_TO_POOL' ||
        g.state === 'WALKING_TO_REST' ||
        g.state === 'LEAVING'
      ) {
        if (g.waypoints.length > 0) {
          const target = g.waypoints[0];
          const dx = target.x - g.mesh.position.x;
          const dz = target.z - g.mesh.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.14) {
            g.mesh.position.x = target.x;
            g.mesh.position.z = target.z;
            g.waypoints.shift();
          } else {
            const step = Math.min(dist, g.speed * dt);
            g.mesh.position.x += (dx / dist) * step;
            g.mesh.position.z += (dz / dist) * step;

            const desiredRot = Math.atan2(dx, dz);
            let diff = desiredRot - g.mesh.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            g.mesh.rotation.y += diff * Math.min(1, dt * 8);

            g.waddlePhase += dt * 11;
            g.mesh.rotation.z = Math.sin(g.waddlePhase) * 0.13;
            const baseFloorY =
              g.state === 'WALKING_TO_REST' &&
              g.mesh.position.x > 3.1 &&
              g.mesh.position.z > 1.1
                ? TATAMI_SURFACE_Y + 0.5
                : 0.52;
            const hop = Math.abs(Math.sin(g.waddlePhase)) * 0.08;
            g.mesh.position.y += (baseFloorY + hop - g.mesh.position.y) * Math.min(1, dt * 12);
          }
        } else {
          g.mesh.rotation.z = 0;
          if (g.state === 'WALKING_TO_POOL') {
            g.state = 'SOAKING';
            g.timer = 7.5 + Math.random() * 3.0;
            g.heartTimer = 0.4;
            this.audio.splash();
          } else if (g.state === 'WALKING_TO_REST') {
            const tower = g.targetTower!;
            tower.incomingCount = Math.max(0, tower.incomingCount - 1);
            const layerIdx = Math.min(2, tower.members.length);
            tower.members.push(g);
            g.stackLayer = layerIdx;
            g.state = 'RESTING';
            g.timer = 9.0 + Math.random() * 4.0;
            g.stackCoinTimer = 1.6;
            g.mesh.position.set(
              tower.basePos.x,
              tower.basePos.y + layerIdx * STACK_LAYER_STEP,
              tower.basePos.z,
            );
            g.mesh.rotation.y = tower.rotY;

            if (layerIdx >= 1) {
              this.audio.stack();
              this.spawnHeartParticle(g.mesh.position);
              this.spawnPopupBadge(
                g.mesh.position,
                `疊疊樂 ${layerIdx + 1}層!`,
                '#FFE3EC',
                '#C2255C',
              );
            }
          } else if (g.state === 'LEAVING') {
            this.scene.remove(g.mesh);
            this.guests.splice(i, 1);
            continue;
          }
        }
      } else if (g.state === 'SOAKING') {
        const slot = g.targetSlot!;
        const targetY = slot.pos.y + Math.sin(elapsed * 2.5 + g.waddlePhase) * 0.025;
        g.mesh.position.y += (targetY - g.mesh.position.y) * Math.min(1, dt * 6);
        g.mesh.rotation.z = Math.sin(elapsed * 1.8 + g.waddlePhase) * 0.04;
        let rotDiff = slot.rotY - g.mesh.rotation.y;
        while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
        while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
        g.mesh.rotation.y += rotDiff * Math.min(1, dt * 6);

        const speedBoost = this.yuzuFeverTimer > 0 ? 1.8 : 1.0;
        g.timer -= dt * speedBoost;
        g.heartTimer -= dt * speedBoost;

        if (g.heartTimer <= 0) {
          this.spawnHeartParticle(g.mesh.position);
          g.heartTimer = this.yuzuFeverTimer > 0 ? 0.6 : 1.25;
        }

        if (g.timer <= 0) {
          const earned = this.addCoins(20 * this.getCoinMultiplier());
          this.servedCount++;
          this.audio.coin();
          this.spawnPopupBadge(g.mesh.position, `+${earned} 💰`);
          slot.occupant = null;
          g.targetSlot = null;
          g.mesh.position.y = 0.55;
          this.assignRestTower(g);
        }
      } else if (g.state === 'RESTING') {
        const tower = g.targetTower!;
        const currentIdx = tower.members.indexOf(g);
        g.stackLayer = currentIdx >= 0 ? currentIdx : 0;

        const targetY = tower.basePos.y + g.stackLayer * STACK_LAYER_STEP;
        const sway = Math.sin(elapsed * 2.4 + tower.id) * (0.015 * (g.stackLayer + 1));
        g.mesh.position.y += (targetY - g.mesh.position.y) * Math.min(1, dt * 10);
        g.mesh.position.x = tower.basePos.x + sway;
        g.mesh.rotation.z = -sway * 1.5;

        const isTopOfStack = currentIdx === tower.members.length - 1;
        const isStacked = tower.members.length >= 2;

        if (isStacked) {
          g.stackCoinTimer -= dt * 2.0;
          if (g.stackCoinTimer <= 0) {
            g.stackCoinTimer = 3.2;
            if (isTopOfStack) {
              const bonus = this.addCoins(
                (6 + tower.members.length * 4) * (1 + this.yuzuLevel * 0.5),
              );
              this.audio.coin();
              this.spawnHeartParticle(g.mesh.position);
              this.spawnPopupBadge(g.mesh.position, `+${bonus} x2!`, '#FFF2B2', '#B85214');
            }
          }
        }

        if (isTopOfStack && tower.incomingCount === 0) {
          g.timer -= dt;
          if (g.timer <= 0) {
            tower.members.pop();
            g.targetTower = null;
            g.state = 'LEAVING';
            const tip = this.addCoins(10 * this.getCoinMultiplier());
            this.spawnPopupBadge(g.mesh.position, `滿意 +${tip}`, '#E2F8D9', '#2F6F28');
            g.waypoints = this.buildSafePath(
              g.mesh.position,
              new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.52, 8.7),
            );
          }
        }
      }
    }

    let maxStack = 0;
    for (const t of this.restTowers) {
      if (t.members.length > maxStack) maxStack = t.members.length;
    }
    this.maxStackHeight = maxStack;
    this.isStackingBonus = maxStack >= 2;
  }

  private recalcRating(): void {
    const facilitySum = this.yuzuLevel + this.teaLevel + this.chairLevel;
    const guestBonus = Math.min(0.4, this.servedCount * 0.02);
    const hygienePenalty =
      (this.waterCleanliness < 40 ? 0.35 : 0) + (this.tidiness < 40 ? 0.25 : 0);
    const hygieneBonus =
      this.waterCleanliness >= 80 && this.tidiness >= 80 ? 0.2 : 0;
    this.stars = Math.max(
      1.0,
      Math.min(5.0, 1.0 + facilitySum * 0.4 + guestBonus + hygieneBonus - hygienePenalty),
    );
    this.maxGuests = 6 + Math.min(4, Math.floor(facilitySum / 2));
  }

  private emitHud(): void {
    this.recalcRating();
    this.onHudUpdate({
      coins: this.coins,
      stars: this.stars,
      guestCount: this.guests.length,
      maxGuests: this.maxGuests,
      yuzuLevel: this.yuzuLevel,
      teaLevel: this.teaLevel,
      chairLevel: this.chairLevel,
      maxFacilityLevel: this.maxFacilityLevel,
      staffLevel: this.staffLevel,
      maxStaffLevel: this.maxStaffLevel,
      waterCleanliness: Math.round(this.waterCleanliness),
      tidiness: Math.round(this.tidiness),
      upkeepCost: this.getUpkeepCost(),
      upkeepSecondsLeft: Math.max(1, Math.ceil(this.upkeepTimer)),
      isChangingWater: this.isChangingWater,
      isNight: this.isNight,
      yuzuFeverTimer: this.yuzuFeverTimer,
      yuzuCooldown: this.yuzuCooldown,
      isStackingBonus: this.isStackingBonus,
      maxStackHeight: this.maxStackHeight,
      soundEnabled: this.audio.enabled,
      snacksSold: this.snacksSold,
    });
  }

  // ==================== 存檔 ====================
  public toSaveData() {
    return {
      v: 1 as const,
      coins: this.coins,
      servedCount: this.servedCount,
      yuzuLevel: this.yuzuLevel,
      teaLevel: this.teaLevel,
      chairLevel: this.chairLevel,
      staffLevel: this.staffLevel,
      waterCleanliness: this.waterCleanliness,
      tidiness: this.tidiness,
      ambientMess: this.ambientMess,
      isNight: this.isNight,
      maxStackHeight: this.maxStackHeight,
      snacksSold: this.snacksSold,
    };
  }

  /** 讀取存檔：還原金幣與數值，並依等級重新蓋出設施 */
  public applySaveData(d: ReturnType<OnsenEngine['toSaveData']> | null): boolean {
    if (!d || d.v !== 1) return false;
    this.coins = d.coins;
    this.servedCount = d.servedCount;
    this.staffLevel = Math.min(this.maxStaffLevel, Math.max(1, d.staffLevel));
    this.waterCleanliness = d.waterCleanliness;
    this.tidiness = d.tidiness;
    this.ambientMess = d.ambientMess;
    this.isNight = d.isNight;
    this.maxStackHeight = d.maxStackHeight;
    this.snacksSold = typeof d.snacksSold === 'number' ? d.snacksSold : 0;
    const clamp = (n: number) => Math.min(this.maxFacilityLevel, Math.max(0, n | 0));
    for (let lv = 1; lv <= clamp(d.yuzuLevel); lv++) { this.yuzuLevel = lv; this.facilities.buildOrUpgradeYuzuBath(lv); }
    for (let lv = 1; lv <= clamp(d.teaLevel); lv++) { this.teaLevel = lv; this.facilities.buildOrUpgradeTeaStall(lv); }
    for (let lv = 1; lv <= clamp(d.chairLevel); lv++) { this.chairLevel = lv; this.facilities.buildOrUpgradeMassageChair(lv); }
    this.emitHud();
    return true;
  }

  // Public interactive actions called from React HUD
  public buildYuzu(): void {
    if (this.yuzuLevel >= this.maxFacilityLevel) return;
    const cost = FACILITY_COSTS.yuzu[this.yuzuLevel];
    if (this.coins < cost) return;
    this.coins -= cost;
    this.yuzuLevel++;
    this.facilities.buildOrUpgradeYuzuBath(this.yuzuLevel);
    this.audio.build();
    this.onToast(`🍊 加蓋柚子溫泉 Lv.${this.yuzuLevel} 完成！泡湯收益提升！`);
    this.emitHud();
  }

  public buildTea(): void {
    if (this.teaLevel >= this.maxFacilityLevel) return;
    const cost = FACILITY_COSTS.tea[this.teaLevel];
    if (this.coins < cost) return;
    this.coins -= cost;
    this.teaLevel++;
    this.facilities.buildOrUpgradeTeaStall(this.teaLevel);
    this.audio.build();
    this.onToast(`🍡 抹茶糰子茶攤 Lv.${this.teaLevel} 開張！開始自動賺取小費！`);
    this.emitHud();
  }

  public buildChair(): void {
    if (this.chairLevel >= this.maxFacilityLevel) return;
    const cost = FACILITY_COSTS.chair[this.chairLevel];
    if (this.coins < cost) return;
    this.coins -= cost;
    this.chairLevel++;
    this.facilities.buildOrUpgradeMassageChair(this.chairLevel);
    this.audio.build();
    this.onToast(`💆 暖呼呼按摩椅 Lv.${this.chairLevel} 擺放完成！評價大幅上升！`);
    this.emitHud();
  }

  public changeWater(): void {
    if (this.isChangingWater) return;
    const cost = MAINTENANCE_COSTS.changeWater;
    if (this.coins < cost) return;
    this.coins -= cost;
    this.triggerWaterRefresh(false);
    this.onToast('💧 已安排更換全新暖呼呼溫泉水！（維護費 -30 金幣）');
    this.emitHud();
  }

  public tidyCourtyard(): void {
    const cost = MAINTENANCE_COSTS.tidyCourtyard;
    if (this.coins < cost) return;
    this.coins -= cost;
    while (this.fallenItems.length > 0) {
      this.removeFallenItem(this.fallenItems[0]);
    }
    this.ambientMess = 0;
    this.tidiness = 100;
    this.audio.stack();
    this.spawnPopupBadge(new THREE.Vector3(0, 1.3, 4.0), '🧹 庭園煥然一新!', '#E2F8D9', '#2F6F28');
    this.onToast('🧹 庭園落葉與榻榻米已整理完畢！（維護費 -20 金幣）');
    this.emitHud();
  }

  public upgradeStaff(): void {
    if (this.staffLevel >= this.maxStaffLevel) return;
    const cost = MAINTENANCE_COSTS.staffUpgrade[this.staffLevel];
    if (this.coins < cost) return;
    this.coins -= cost;
    this.staffLevel++;
    this.triggerBounceIn(this.caretakerRig.group, 1);
    this.audio.build();
    this.onToast(`🧑‍🔧 溫泉管理員升至 Lv.${this.staffLevel}！整理與換水速度提升！`);
    this.emitHud();
  }

  public triggerYuzuFever(): void {
    if (this.yuzuCooldown > 0) return;
    this.yuzuFeverTimer = 10.0;
    this.yuzuCooldown = 16.0;
    this.audio.splash();
    for (let i = 0; i < 12; i++) {
      this.spawnTimeouts.push(
        window.setTimeout(() => !this.isDisposed && this.createYuzuMesh(false), i * 65),
      );
    }
    for (const g of this.guests) {
      this.spawnHeartParticle(g.mesh.position);
    }
    this.onToast('✨ 投放大量溫泉柚子！全場愛心噴發加速！');
    this.emitHud();
  }

  public toggleSound(): void {
    this.audio.enabled = !this.audio.enabled;
    if (this.audio.enabled) this.audio.coin();
    this.emitHud();
  }

  public dispose(): void {
    this.isDisposed = true;
    this.spawnTimeouts.forEach((id) => clearTimeout(id));
    this.spawnTimeouts = [];
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Sprite).isSprite) {
        const renderable = obj as THREE.Mesh;
        if (renderable.geometry) renderable.geometry.dispose();
        const mat = renderable.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      }
    });

    this.texSteam.dispose();
    this.texHeart.dispose();
    this.texStar.dispose();
    this.texTatami.dispose();
    this.texWoodGrid.dispose();
    this.texNoren.forEach((t) => t.dispose());
  }
}
