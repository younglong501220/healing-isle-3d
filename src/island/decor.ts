import * as THREE from 'three';

/**
 * 島嶼裝潢：在中央廣場的固定位置擺放程式畫出來的裝飾。
 * 擺出來的裝潢會增加「島嶼魅力」，魅力越高，來逛的遊客越多、小費越多。
 * 「特別裝潢」是比較華麗的款式，之後可以改成付費解鎖。
 */

export type DecorId =
  | 'lantern'
  | 'flowerbed'
  | 'bench'
  | 'umbrella'
  | 'sakura'
  | 'hammock'
  | 'windmill'
  | 'fountain'
  | 'starlights'
  | 'rainbow'
  | 'goldcapy'
  | 'balloon';

export interface DecorDef {
  id: DecorId;
  name: string;
  emoji: string;
  price: number;
  charm: number;
  special: boolean;
  desc: string;
}

export const DECOR_DEFS: DecorDef[] = [
  { id: 'lantern', name: '石燈籠', emoji: '🏮', price: 60, charm: 2, special: false, desc: '晚上會亮起暖暖的燈' },
  { id: 'flowerbed', name: '花圃', emoji: '🌷', price: 80, charm: 3, special: false, desc: '五顏六色的小花' },
  { id: 'bench', name: '木長椅', emoji: '🪑', price: 90, charm: 3, special: false, desc: '讓遊客歇歇腳' },
  { id: 'umbrella', name: '海灘陽傘', emoji: '⛱️', price: 120, charm: 4, special: false, desc: '條紋陽傘和沙灘巾' },
  { id: 'sakura', name: '櫻花樹', emoji: '🌸', price: 150, charm: 5, special: false, desc: '粉紅色的花樹' },
  { id: 'hammock', name: '吊床', emoji: '🛏️', price: 180, charm: 5, special: false, desc: '隨風輕輕搖晃' },
  { id: 'windmill', name: '小風車', emoji: '🌬️', price: 200, charm: 6, special: false, desc: '葉片會一直轉' },
  { id: 'fountain', name: '噴水池', emoji: '⛲', price: 260, charm: 8, special: false, desc: '水花跳呀跳' },
  { id: 'starlights', name: '星星燈串', emoji: '✨', price: 450, charm: 12, special: true, desc: '夜裡閃閃發亮的燈串' },
  { id: 'rainbow', name: '彩虹拱門', emoji: '🌈', price: 600, charm: 15, special: true, desc: '踩在雲朵上的彩虹' },
  { id: 'goldcapy', name: '黃金水豚像', emoji: '🏆', price: 900, charm: 20, special: true, desc: '閃亮亮的島嶼守護神' },
  { id: 'balloon', name: '熱氣球', emoji: '🎈', price: 1200, charm: 25, special: true, desc: '綁在廣場上的熱氣球' },
];

export const DECOR_BY_ID = Object.fromEntries(DECOR_DEFS.map((d) => [d.id, d])) as Record<DecorId, DecorDef>;

/** 廣場上可擺放的位置（角度避開三座橋和原本的四棵樹） */
const SLOT_ANGLES_DEG = [-120, -100, -80, -60, 6, 60, 118, 170];
const SLOT_RADIUS = 5.5;

export interface DecorSave {
  owned: Partial<Record<DecorId, number>>;
  slots: (DecorId | null)[];
}

export interface DecorHud {
  owned: Record<DecorId, number>;
  placed: Record<DecorId, number>;
  selected: DecorId | null;
  mode: boolean;
  charm: number;
  freeSlots: number;
  totalSlots: number;
}

interface Slot {
  pos: THREE.Vector3;
  item: DecorId | null;
  ring: THREE.Mesh;
  obj: THREE.Group | null;
}

// ---------- 材質 ----------
const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const M = {
  wood: mat(0xb98557),
  darkWood: mat(0x8a5a36),
  stone: mat(0xd2c6b2, { roughness: 0.9 }),
  darkStone: mat(0xa89b88, { roughness: 0.9 }),
  soil: mat(0x7a5236, { roughness: 1 }),
  leaf: mat(0x5fae5a),
  pink: mat(0xffb7cf),
  pink2: mat(0xff9fc0),
  white: mat(0xfffaf0),
  cloud: mat(0xffffff, { roughness: 0.95 }),
  water: new THREE.MeshStandardMaterial({ color: 0x7fd3ee, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }),
  red: mat(0xf26b6b),
  canvas: mat(0xf5e1b8),
  gold: new THREE.MeshStandardMaterial({ color: 0xf4c542, roughness: 0.25, metalness: 0.85, emissive: 0x4a3500, emissiveIntensity: 0.3 }),
  rope: mat(0xcfb08a),
};

function lampMaterial(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2, roughness: 0.4 });
}

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

// ---------- 各款裝潢的模型 ----------
// 每個模型的原點在地面中心，正面朝 +z；放上去時會轉向廣場中央。

function buildLantern(g: THREE.Group): void {
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.25, 8), M.darkStone, 0, 0.12, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.8, 8), M.stone, 0, 0.65, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.1, 0.7), M.stone, 0, 1.1, 0));
  const light = mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), lampMaterial(0xffc46b), 0, 1.36, 0);
  light.userData.glow = true;
  g.add(light);
  const roof = mesh(new THREE.ConeGeometry(0.62, 0.45, 4), M.darkStone, 0, 1.8, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  g.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), M.darkStone, 0, 2.06, 0));
}

function buildFlowerbed(g: THREE.Group): void {
  const w = 1.6;
  const d = 1.0;
  g.add(mesh(new THREE.BoxGeometry(w, 0.22, 0.12), M.wood, 0, 0.11, d / 2));
  g.add(mesh(new THREE.BoxGeometry(w, 0.22, 0.12), M.wood, 0, 0.11, -d / 2));
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.22, d), M.wood, w / 2, 0.11, 0));
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.22, d), M.wood, -w / 2, 0.11, 0));
  g.add(mesh(new THREE.BoxGeometry(w - 0.1, 0.14, d - 0.1), M.soil, 0, 0.1, 0));
  const colors = [0xff6f91, 0xffd166, 0xb388eb, 0xffffff, 0xff9f43];
  const stemGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.3, 4);
  const headGeo = new THREE.SphereGeometry(0.1, 8, 6);
  let i = 0;
  for (let x = -0.6; x <= 0.61; x += 0.3) {
    for (let z = -0.3; z <= 0.31; z += 0.3) {
      const ox = x + (i % 2 ? 0.05 : -0.05);
      g.add(mesh(stemGeo, M.leaf, ox, 0.32, z));
      g.add(mesh(headGeo, mat(colors[i % colors.length]), ox, 0.5, z));
      i++;
    }
  }
}

function buildBench(g: THREE.Group): void {
  for (const x of [-0.7, 0.7]) {
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.45, 0.5), M.darkWood, x, 0.22, 0));
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), M.darkWood, x, 0.75, -0.22));
  }
  for (const z of [-0.15, 0, 0.15]) g.add(mesh(new THREE.BoxGeometry(1.7, 0.07, 0.13), M.wood, 0, 0.48, z));
  for (const y of [0.78, 0.98]) g.add(mesh(new THREE.BoxGeometry(1.7, 0.12, 0.06), M.wood, 0, y, -0.24));
}

function buildUmbrella(g: THREE.Group): void {
  const towel = mesh(new THREE.BoxGeometry(0.9, 0.03, 1.5), mat(0x6ec6e6), 0.2, 0.03, 0.2);
  g.add(towel);
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.035, 0.2), M.white, 0.2, 0.035, -0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), M.white, -0.3, 1.1, -0.3));
  const canopy = new THREE.Group();
  canopy.position.set(-0.3, 2.15, -0.3);
  canopy.rotation.z = 0.12;
  const seg = 8;
  for (let i = 0; i < seg; i++) {
    const piece = mesh(
      new THREE.ConeGeometry(1.25, 0.5, 2, 1, true, (i / seg) * Math.PI * 2, (Math.PI * 2) / seg),
      i % 2 ? M.white : M.red,
    );
    (piece.material as THREE.Material).side = THREE.DoubleSide;
    canopy.add(piece);
  }
  canopy.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), M.white, 0, 0.27, 0));
  g.add(canopy);
}

function buildSakura(g: THREE.Group): void {
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 8), M.darkWood, 0, 0.8, 0));
  const branch = mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.8, 6), M.darkWood, 0.25, 1.6, 0);
  branch.rotation.z = -0.7;
  g.add(branch);
  const blobs: [number, number, number, number, THREE.Material][] = [
    [0, 2.1, 0, 0.85, M.pink],
    [0.6, 1.9, 0.2, 0.6, M.pink2],
    [-0.55, 1.85, -0.15, 0.6, M.pink2],
    [0.1, 1.85, 0.55, 0.55, M.pink],
    [-0.1, 2.5, -0.2, 0.5, M.pink2],
  ];
  blobs.forEach(([x, y, z, r, m]) => g.add(mesh(new THREE.IcosahedronGeometry(r, 1), m, x, y, z)));
  const petalGeo = new THREE.CircleGeometry(0.06, 5);
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(petalGeo, M.pink);
    const a = (i / 10) * Math.PI * 2;
    p.position.set(Math.cos(a) * (0.5 + (i % 3) * 0.25), 0.03, Math.sin(a) * (0.5 + (i % 3) * 0.25));
    p.rotation.x = -Math.PI / 2;
    g.add(p);
  }
}

function buildHammock(g: THREE.Group): void {
  for (const x of [-0.95, 0.95]) {
    g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), M.darkWood, x, 0.75, 0));
  }
  const swing = new THREE.Group();
  swing.position.set(0, 1.25, 0);
  swing.userData.swing = true;
  const bed = mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), mat(0x7cc4a4), 0, 0, 0);
  bed.scale.set(0.85, 0.5, 0.32);
  (bed.material as THREE.Material).side = THREE.DoubleSide;
  swing.add(bed);
  swing.add(mesh(new THREE.CapsuleGeometry(0.1, 0.25, 4, 8), M.white, -0.55, -0.22, 0).rotateZ(Math.PI / 2));
  g.add(swing);
  for (const x of [-0.9, 0.9]) {
    const rope = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 4), M.rope, x * 0.95, 1.3, 0);
    g.add(rope);
  }
}

function buildWindmill(g: THREE.Group): void {
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.0, 8), M.white, 0, 1.0, 0));
  g.add(mesh(new THREE.ConeGeometry(0.6, 0.7, 8), mat(0xd9694a), 0, 2.35, 0));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.5, 0.05), M.darkWood, 0, 0.25, 0.6));
  const hub = new THREE.Group();
  hub.position.set(0, 1.85, 0.55);
  hub.userData.spin = true;
  hub.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), M.darkWood));
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    blade.rotation.z = (i * Math.PI) / 2;
    blade.add(mesh(new THREE.BoxGeometry(0.06, 0.95, 0.04), M.darkWood, 0, 0.5, 0));
    blade.add(mesh(new THREE.BoxGeometry(0.26, 0.7, 0.02), M.canvas, 0.14, 0.58, 0));
    hub.add(blade);
  }
  g.add(hub);
}

function buildFountain(g: THREE.Group): void {
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.4, 20), M.stone, 0, 0.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.05, 20), M.water, 0, 0.38, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.9, 8), M.stone, 0, 0.75, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.2, 0.2, 14), M.stone, 0, 1.25, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 14), M.water, 0, 1.34, 0));
  const dropGeo = new THREE.SphereGeometry(0.06, 6, 4);
  for (let i = 0; i < 8; i++) {
    const drop = new THREE.Mesh(dropGeo, M.water);
    drop.userData.drop = i / 8;
    g.add(drop);
  }
}

function buildStarlights(g: THREE.Group): void {
  for (const x of [-0.9, 0.9]) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6), M.darkWood, x, 1.0, 0));
  const colors = [0xfff2a8, 0xffc4e1, 0xbfe8ff, 0xd6ffb8];
  const bulbGeo = new THREE.SphereGeometry(0.08, 8, 6);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const bulb = mesh(bulbGeo, lampMaterial(colors[i % colors.length]), -0.9 + t * 1.8, 1.9 - Math.sin(t * Math.PI) * 0.35, 0);
    bulb.userData.twinkle = i;
    g.add(bulb);
  }
  const star = mesh(new THREE.OctahedronGeometry(0.28, 0), lampMaterial(0xffe066), 0, 2.45, 0);
  star.userData.twinkle = 99;
  star.userData.spinStar = true;
  g.add(star);
}

function buildRainbow(g: THREE.Group): void {
  const colors = [0xff7b7b, 0xffb86b, 0xffe36b, 0x8de08a, 0x7ec8ff, 0xb59cff];
  colors.forEach((c, i) => {
    const r = 1.35 - i * 0.11;
    const arc = mesh(new THREE.TorusGeometry(r, 0.055, 6, 28, Math.PI), mat(c, { emissive: c, emissiveIntensity: 0.15 }), 0, 0.25, 0);
    g.add(arc);
  });
  for (const x of [-1.1, 1.1]) {
    const puff = new THREE.Group();
    puff.position.set(x, 0.25, 0);
    [
      [0, 0, 0, 0.38],
      [0.28, -0.05, 0.1, 0.28],
      [-0.28, -0.05, -0.08, 0.3],
      [0, 0.12, 0.22, 0.25],
    ].forEach(([px, py, pz, r]) => puff.add(mesh(new THREE.SphereGeometry(r, 12, 8), M.cloud, px, py, pz)));
    g.add(puff);
  }
}

function buildGoldCapy(g: THREE.Group): void {
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.5, 1.1), M.stone, 0, 0.25, 0));
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.08, 1.2), M.darkStone, 0, 0.54, 0));
  const capy = new THREE.Group();
  capy.position.y = 0.58;
  const body = mesh(new THREE.SphereGeometry(0.42, 16, 12), M.gold, 0, 0.42, -0.05);
  body.scale.set(0.9, 0.85, 1.15);
  capy.add(body);
  const head = mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), M.gold, 0, 0.66, 0.38);
  capy.add(head);
  capy.add(mesh(new THREE.BoxGeometry(0.34, 0.2, 0.12), M.gold, 0, 0.6, 0.62));
  for (const x of [-0.16, 0.16]) {
    capy.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), M.gold, x, 0.87, 0.3));
    capy.add(mesh(new THREE.SphereGeometry(0.035, 6, 4), mat(0x3a2a1a), x * 0.9, 0.74, 0.6));
  }
  for (const [x, z] of [[-0.2, 0.25], [0.2, 0.25], [-0.2, -0.3], [0.2, -0.3]]) {
    capy.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 6), M.gold, x, 0.1, z));
  }
  // 頭上的小柚子
  capy.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(0xffb23f, { roughness: 0.5 }), 0, 0.93, 0.38));
  g.add(capy);
  const sparkGeo = new THREE.OctahedronGeometry(0.07, 0);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(sparkGeo, lampMaterial(0xfff2a8));
    s.userData.orbit = i;
    g.add(s);
  }
}

function buildBalloon(g: THREE.Group): void {
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.3, 6), M.darkWood, 0.8, 0.15, 0.4));
  const flying = new THREE.Group();
  flying.userData.bob = true;
  flying.position.y = 1.4;
  // 籃子
  flying.add(mesh(new THREE.BoxGeometry(0.7, 0.45, 0.7), M.wood, 0, 0, 0));
  flying.add(mesh(new THREE.BoxGeometry(0.76, 0.08, 0.76), M.darkWood, 0, 0.24, 0));
  // 吊繩
  for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
    const r = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4), M.rope, x * 1.3, 0.7, z * 1.3);
    r.rotation.set(z * 0.5, 0, -x * 0.5);
    flying.add(r);
  }
  // 氣球本體：八片交錯的顏色
  const stripes = [0xff8fa3, 0xffe08a];
  for (let i = 0; i < 8; i++) {
    const piece = mesh(
      new THREE.SphereGeometry(1.15, 6, 14, (i / 8) * Math.PI * 2, (Math.PI * 2) / 8),
      mat(stripes[i % 2], { roughness: 0.6 }),
      0,
      2.15,
      0,
    );
    piece.scale.set(1, 1.18, 1);
    flying.add(piece);
  }
  flying.add(mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.35, 12, 1, true), mat(0xff8fa3), 0, 1.0, 0));
  g.add(flying);
  // 綁在地上的繩子（跟著氣球一起動，在 update 裡更新長度）
  const tether = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), M.rope, 0, 0, 0);
  tether.userData.tether = true;
  g.add(tether);
}

const BUILDERS: Record<DecorId, (g: THREE.Group) => void> = {
  lantern: buildLantern,
  flowerbed: buildFlowerbed,
  bench: buildBench,
  umbrella: buildUmbrella,
  sakura: buildSakura,
  hammock: buildHammock,
  windmill: buildWindmill,
  fountain: buildFountain,
  starlights: buildStarlights,
  rainbow: buildRainbow,
  goldcapy: buildGoldCapy,
  balloon: buildBalloon,
};

export function buildDecor(id: DecorId): THREE.Group {
  const g = new THREE.Group();
  g.name = `decor-${id}`;
  BUILDERS[id](g);
  return g;
}

// ---------- 管理擺放 ----------

export class DecorManager {
  readonly group = new THREE.Group();
  private slots: Slot[] = [];
  private owned = {} as Record<DecorId, number>;
  private selected: DecorId | null = null;
  private mode = false;
  private ringEmpty = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.75, depthWrite: false });
  private ringUsed = new THREE.MeshBasicMaterial({ color: 0x7ec8ff, transparent: true, opacity: 0.6, depthWrite: false });
  private placeAnim = new Map<THREE.Group, number>();

  constructor() {
    DECOR_DEFS.forEach((d) => (this.owned[d.id] = 0));
    const ringGeo = new THREE.RingGeometry(0.85, 1.1, 32);
    ringGeo.rotateX(-Math.PI / 2);
    SLOT_ANGLES_DEG.forEach((deg) => {
      const a = (deg * Math.PI) / 180;
      const pos = new THREE.Vector3(Math.cos(a) * SLOT_RADIUS, 0.04, Math.sin(a) * SLOT_RADIUS);
      const ring = new THREE.Mesh(ringGeo, this.ringEmpty);
      ring.position.copy(pos).setY(0.09);
      ring.renderOrder = 3;
      ring.visible = false;
      this.group.add(ring);
      this.slots.push({ pos, item: null, ring, obj: null });
    });
  }

  get isMode(): boolean {
    return this.mode;
  }

  get charm(): number {
    return this.slots.reduce((sum, s) => sum + (s.item ? DECOR_BY_ID[s.item].charm : 0), 0);
  }

  placedCount(id: DecorId): number {
    return this.slots.filter((s) => s.item === id).length;
  }

  freeCount(id: DecorId): number {
    return this.owned[id] - this.placedCount(id);
  }

  addOwned(id: DecorId): void {
    this.owned[id] = Math.min(99, this.owned[id] + 1);
  }

  setMode(on: boolean): void {
    this.mode = on;
    if (!on) this.selected = null;
    this.refreshRings();
  }

  select(id: DecorId | null): void {
    this.selected = id;
    this.refreshRings();
  }

  getSelected(): DecorId | null {
    return this.selected;
  }

  /** 找出某個地面座標最靠近的位置 */
  pickSlot(point: THREE.Vector3): number {
    let best = -1;
    let bestD = 1.35;
    this.slots.forEach((s, i) => {
      const d = Math.hypot(point.x - s.pos.x, point.z - s.pos.z);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  slotItem(index: number): DecorId | null {
    return this.slots[index]?.item ?? null;
  }

  slotPosition(index: number): THREE.Vector3 {
    return this.slots[index].pos.clone();
  }

  place(index: number, id: DecorId, animate = true): boolean {
    const slot = this.slots[index];
    if (!slot || slot.item || this.freeCount(id) <= 0) return false;
    slot.item = id;
    const obj = buildDecor(id);
    obj.position.copy(slot.pos).setY(0.02);
    obj.rotation.y = Math.atan2(-slot.pos.x, -slot.pos.z);
    if (animate) {
      obj.scale.setScalar(0.01);
      this.placeAnim.set(obj, 0);
    }
    slot.obj = obj;
    this.group.add(obj);
    this.refreshRings();
    return true;
  }

  remove(index: number): DecorId | null {
    const slot = this.slots[index];
    if (!slot || !slot.item) return null;
    const id = slot.item;
    slot.item = null;
    if (slot.obj) {
      this.group.remove(slot.obj);
      this.placeAnim.delete(slot.obj);
      disposeGroup(slot.obj);
    }
    slot.obj = null;
    this.refreshRings();
    return id;
  }

  private refreshRings(): void {
    this.slots.forEach((s) => {
      s.ring.visible = this.mode;
      s.ring.material = s.item ? this.ringUsed : this.ringEmpty;
    });
  }

  hud(): DecorHud {
    const placed = {} as Record<DecorId, number>;
    DECOR_DEFS.forEach((d) => (placed[d.id] = this.placedCount(d.id)));
    return {
      owned: { ...this.owned },
      placed,
      selected: this.selected,
      mode: this.mode,
      charm: this.charm,
      freeSlots: this.slots.filter((s) => !s.item).length,
      totalSlots: this.slots.length,
    };
  }

  update(dt: number, time: number, nightFactor: number): void {
    // 光圈閃爍
    if (this.mode) {
      const pulse = 0.5 + Math.sin(time * 4) * 0.25;
      this.ringEmpty.opacity = this.selected ? pulse + 0.2 : pulse;
      this.ringUsed.opacity = 0.45 + Math.sin(time * 3) * 0.15;
    }
    this.placeAnim.forEach((t, obj) => {
      const nt = t + dt * 2.6;
      const s = nt >= 1 ? 1 : 1 + Math.sin(nt * Math.PI) * 0.25 - (1 - nt) * 0.9;
      obj.scale.setScalar(Math.max(0.01, s));
      if (nt >= 1) this.placeAnim.delete(obj);
      else this.placeAnim.set(obj, nt);
    });

    this.slots.forEach((slot, si) => {
      const obj = slot.obj;
      if (!obj) return;
      obj.traverse((c) => {
        const u = c.userData;
        if (u.spin) c.rotation.z += dt * 1.6;
        if (u.swing) c.rotation.x = Math.sin(time * 1.3 + si) * 0.12;
        if (u.bob) {
          c.position.y = 1.4 + Math.sin(time * 0.9 + si) * 0.2;
          c.rotation.y = Math.sin(time * 0.3) * 0.15;
        }
        if (u.tether) {
          // 從地上的木樁拉到籃子
          const basketY = 1.4 + Math.sin(time * 0.9 + si) * 0.2;
          const from = new THREE.Vector3(0.8, 0.3, 0.4);
          const to = new THREE.Vector3(0.3, basketY - 0.2, 0.3);
          const mid = from.clone().add(to).multiplyScalar(0.5);
          c.position.copy(mid);
          c.scale.set(1, from.distanceTo(to), 1);
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
        }
        if (u.drop !== undefined) {
          const p = (time * 0.8 + (u.drop as number)) % 1;
          const a = (u.drop as number) * Math.PI * 2;
          const r = 0.1 + p * 0.55;
          c.position.set(Math.cos(a) * r, 1.4 + Math.sin(p * Math.PI) * 0.45 - p * 0.95, Math.sin(a) * r);
        }
        if (u.orbit !== undefined) {
          const a = time * 1.2 + (u.orbit as number) * (Math.PI / 2);
          c.position.set(Math.cos(a) * 0.75, 1.4 + Math.sin(time * 2 + (u.orbit as number)) * 0.2, Math.sin(a) * 0.75);
          c.rotation.y += dt * 3;
        }
        if (u.spinStar) c.rotation.y += dt * 1.2;
        const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && (u.glow || u.twinkle !== undefined) && m.emissive) {
          const base = 0.2 + nightFactor * 1.4;
          const tw = u.twinkle !== undefined ? 0.75 + Math.sin(time * 3 + (u.twinkle as number) * 1.7) * 0.25 : 1;
          m.emissiveIntensity = base * tw;
        }
      });
    });
  }

  toSave(): DecorSave {
    const owned: Partial<Record<DecorId, number>> = {};
    DECOR_DEFS.forEach((d) => {
      if (this.owned[d.id] > 0) owned[d.id] = this.owned[d.id];
    });
    return { owned, slots: this.slots.map((s) => s.item) };
  }

  load(save: DecorSave | undefined): void {
    if (!save) return;
    this.slots.forEach((_, i) => this.remove(i));
    DECOR_DEFS.forEach((d) => {
      const n = save.owned?.[d.id];
      this.owned[d.id] = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(99, Math.floor(n))) : 0;
    });
    (save.slots ?? []).forEach((id, i) => {
      if (id && id in DECOR_BY_ID && i < this.slots.length) this.place(i, id, false);
    });
  }

  dispose(): void {
    disposeGroup(this.group);
  }
}

function disposeGroup(g: THREE.Object3D): void {
  g.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) m.geometry.dispose();
  });
}
