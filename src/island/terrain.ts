import * as THREE from 'three';

const sandMat = new THREE.MeshStandardMaterial({ color: 0xf3dfb0, roughness: 0.95 });
const grassMat = new THREE.MeshStandardMaterial({ color: 0x9bd47a, roughness: 0.92 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.9 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0xb98557, roughness: 0.8 });
const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.85 });
const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0.6 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x5fae5a, roughness: 0.85 });
const blossomMat = new THREE.MeshStandardMaterial({ color: 0xffc4d6, roughness: 0.8 });

function shadows<T extends THREE.Object3D>(o: T, cast = true, receive = true): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
  return o;
}

/** 一座圓形小島：外圈沙灘、內圈草地，四周有浪花。 */
export function buildIslet(center: THREE.Vector3, grassRadius: number, sandRadius: number): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(center);

  const foamGeo = new THREE.RingGeometry(sandRadius - 1.2, sandRadius + 0.6, 56);
  foamGeo.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.position.y = -0.58;
  g.add(foam);

  const beach = new THREE.Mesh(new THREE.CylinderGeometry(sandRadius - 0.8, sandRadius, 0.7, 48), sandMat);
  beach.position.y = -0.45;
  beach.receiveShadow = true;
  g.add(beach);

  const grass = new THREE.Mesh(new THREE.CylinderGeometry(grassRadius, grassRadius + 0.5, 0.5, 48), grassMat);
  grass.position.y = -0.27;
  grass.receiveShadow = true;
  g.add(grass);
  return g;
}

function makeSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff8e7';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#8a5a36';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = '#5a3e2b';
  ctx.font = 'bold 64px "M PLUS Rounded 1c", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('療癒島嶼', 256, 82);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTree(x: number, z: number, blossom: boolean, scale = 1): THREE.Group {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.4, 8), darkWoodMat);
  trunk.position.y = 0.7;
  t.add(trunk);
  const crownMat = blossom ? blossomMat : leafMat;
  [
    [0, 1.9, 0, 1.0],
    [0.55, 1.7, 0.2, 0.7],
    [-0.5, 1.75, -0.15, 0.72],
  ].forEach(([cx, cy, cz, r]) => {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), crownMat);
    puff.position.set(cx, cy, cz);
    t.add(puff);
  });
  t.position.set(x, 0, z);
  t.scale.setScalar(scale);
  return shadows(t);
}

/** 島中央的小廣場：三條橋從這裡通往溫泉、咖啡吧和田園。 */
export function buildPlaza(radius: number): THREE.Group {
  const g = buildIslet(new THREE.Vector3(0, 0, 0), radius - 1, radius);

  const paving = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.1, 40), stoneMat);
  paving.position.y = 0.0;
  paving.receiveShadow = true;
  g.add(paving);

  // 迎賓木牌
  const sign = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.12, 0.14, 2.6, 8);
  [-1.5, 1.5].forEach((x) => {
    const post = new THREE.Mesh(postGeo, darkWoodMat);
    post.position.set(x, 1.3, 0);
    sign.add(post);
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.05, 0.14),
    [woodMat, woodMat, woodMat, woodMat, new THREE.MeshStandardMaterial({ map: makeSignTexture(), roughness: 0.8 }), woodMat],
  );
  board.position.set(0, 2.15, 0);
  sign.add(board);
  sign.position.set(0, 0, -1.6);
  g.add(shadows(sign));

  // 廣場四周的花樹
  g.add(makeTree(-4.6, -2.8, true, 0.9));
  g.add(makeTree(4.8, -2.4, false, 0.85));
  g.add(makeTree(-4.2, 3.6, false, 0.8));
  g.add(makeTree(4.4, 3.4, true, 0.85));
  return g;
}

/** 木棧橋：從廣場邊緣接到某個區域的小島邊緣。 */
export function buildBridge(
  from: THREE.Vector3,
  fromRadius: number,
  to: THREE.Vector3,
  toRadius: number,
): THREE.Group {
  const g = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from).setY(0);
  const total = dir.length();
  dir.normalize();
  const start = from.clone().addScaledVector(dir, fromRadius - 1.4);
  const end = to.clone().addScaledVector(dir, -(toRadius - 1.4));
  const length = start.distanceTo(end);
  const mid = start.clone().add(end).multiplyScalar(0.5);
  void total;

  const width = 2.4;
  const plankCount = Math.max(4, Math.round(length / 0.55));
  const plankGeo = new THREE.BoxGeometry(width, 0.12, (length / plankCount) * 0.86);
  for (let i = 0; i < plankCount; i++) {
    const plank = new THREE.Mesh(plankGeo, i % 2 ? woodMat : darkWoodMat);
    const t = (i + 0.5) / plankCount - 0.5;
    plank.position.set(0, 0.04 + Math.sin((i / (plankCount - 1)) * Math.PI) * 0.18, t * length);
    g.add(plank);
  }
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.3, 6);
  const postCount = Math.max(2, Math.round(length / 2.4) + 1);
  for (let i = 0; i < postCount; i++) {
    const t = i / (postCount - 1) - 0.5;
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(side * (width / 2 + 0.05), 0.2, t * length);
      g.add(post);
    });
  }
  const railGeo = new THREE.BoxGeometry(0.08, 0.08, length);
  [-1, 1].forEach((side) => {
    const rail = new THREE.Mesh(railGeo, woodMat);
    rail.position.set(side * (width / 2 + 0.05), 0.78, 0);
    g.add(rail);
  });

  g.position.set(mid.x, 0, mid.z);
  g.rotation.y = Math.atan2(dir.x, dir.z);
  return shadows(g);
}
