import * as THREE from 'three';
import { createGuestMesh } from '../onsen/characters';
import { clayMat, enableShadows } from './materials';
import { createGuanYuActor, createZhangFeiActor } from './worldBuilder';

/**
 * 田園的三位原創島民（取代原版的人物角色）：
 * 水豚阿杉（劈柴）、水獺小桃（釀果露）、雪猴雲伯（品茶送福袋）。
 * 沿用原本的道具與動畫掛點，只把人物換成島上的動物。
 */

function islanderBody(type: Parameters<typeof createGuestMesh>[0], scale: number, y: number): THREE.Group {
  const body = createGuestMesh(type);
  body.scale.setScalar(scale);
  body.position.y = y;
  return body;
}

function clearChildren(g: THREE.Object3D): void {
  for (const c of [...g.children]) g.remove(c);
}

/** 水豚阿杉：在樹墩旁劈柴 */
export function createWoodcutterIslander(): { group: THREE.Group; actor: THREE.Group; weaponArm: THREE.Group } {
  const base = createGuanYuActor();
  clearChildren(base.actor);
  base.actor.add(islanderBody('capybara', 0.95, 0.5));

  // 頭巾
  const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 16), clayMat('#e56b6f'));
  bandana.rotation.x = Math.PI / 2;
  bandana.position.set(0, 0.86, 0.1);
  base.actor.add(bandana);

  // 斧頭（沿用揮動用的掛點）
  const axeArm = new THREE.Group();
  axeArm.position.set(0.32, 0.62, 0.28);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.7, 8), clayMat('#8a5a32'));
  handle.position.set(0, 0.06, 0.26);
  handle.rotation.x = Math.PI / 2.4;
  axeArm.add(handle);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.2), clayMat('#b9c2cc', false, { metalness: 0.5, roughness: 0.3 }));
  head.position.set(0, 0.2, 0.56);
  axeArm.add(head);
  base.actor.add(axeArm);

  return { group: enableShadows(base.group), actor: base.actor, weaponArm: axeArm };
}

/** 水獺小桃：顧著果露大缸 */
export function createBrewerIslander(): { group: THREE.Group; actor: THREE.Group } {
  const base = createZhangFeiActor(1);
  clearChildren(base.actor);
  base.actor.add(islanderBody('otter', 0.95, 0.5));

  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.04), clayMat('#f2b5c4'));
  apron.position.set(0, 0.42, 0.46);
  base.actor.add(apron);

  const ladle = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), clayMat('#a86e3b'));
  stick.rotation.x = Math.PI / 3;
  ladle.add(stick);
  const cup = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), clayMat('#a86e3b'));
  cup.rotation.x = Math.PI;
  cup.position.set(0, -0.26, 0.15);
  ladle.add(cup);
  ladle.position.set(0.25, 0.7, 0.45);
  base.actor.add(ladle);

  return { group: enableShadows(base.group), actor: base.actor };
}

/** 雪猴雲伯：坐在坐墊上搖團扇品茶 */
export function createTeaIslander(): { group: THREE.Group; fanPivot: THREE.Group } {
  const g = new THREE.Group();

  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.08, 14), clayMat('#a6372b'));
  cushion.position.y = 0.04;
  g.add(cushion);

  g.add(islanderBody('snowmonkey', 0.85, 0.5));

  // 小茶几與茶杯
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.3), clayMat('#7c4b24'));
  table.position.set(0, 0.24, 0.62);
  g.add(table);
  [-0.12, 0.12].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), clayMat('#5c3a1c'));
    leg.position.set(x, 0.1, 0.62);
    g.add(leg);
  });
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), clayMat('#3e6d96'));
  pot.position.set(-0.08, 0.34, 0.62);
  g.add(pot);
  const teacup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.05, 10), clayMat('#f6f1e7'));
  teacup.position.set(0.1, 0.31, 0.62);
  g.add(teacup);

  // 團扇
  const fanPivot = new THREE.Group();
  fanPivot.position.set(0.36, 0.6, 0.2);
  const fanHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), clayMat('#8d582c'));
  fanHandle.position.set(0, 0.06, 0.1);
  fanPivot.add(fanHandle);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), clayMat('#fde3ec', false, { side: THREE.DoubleSide }));
  fan.position.set(0, 0.26, 0.1);
  fanPivot.add(fan);
  g.add(fanPivot);

  g.position.set(5.5, 1.6, 0.38);
  return { group: enableShadows(g), fanPivot };
}
