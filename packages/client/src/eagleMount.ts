import * as THREE from 'three';

/**
 * 飞鹰坐骑的程序化低模外观：暖金棕羽毛、紫金鞍垫、皮鞍、缰绳与护符。
 * 所有实例共用一套几何体与材质，只复制节点，振翅与倾斜按帧更新。
 */

const EAGLE_SCALE = 0.62;
/** 悬停时鹰身离地高度（米）。 */
const HOVER = 0.92;
/** 骑手相对鹰身的抬升：鞍座顶面高度减去坐姿髋部高度。 */
const RIDER_SEAT = 0.855 * EAGLE_SCALE - 0.2;

const COLORS = {
  gold: 0xb97a34,
  goldLight: 0xd09a4e,
  brown: 0x8a5a2c,
  brownDark: 0x5f3a1c,
  brownDeep: 0x46301c,
  cream: 0xf2e4c8,
  beak: 0xf0a630,
  beakTip: 0xc97a1a,
  eye: 0xffd469,
  purple: 0x5b2f86,
  purpleLight: 0x7445a6,
  purpleDark: 0x42205f,
  goldTrim: 0xe0b04a,
  charm: 0x9b5de5,
  claw: 0xd9a13c,
} as const;

let template: THREE.Group | null = null;
function flat(color: number, extra?: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.04, flatShading: true, ...extra });
}

/** 羽毛：根部在原点，沿 -Z 伸出，纵向扁平；rotation.y 为负时向 +X 扇开。 */
function makeFeatherGeo(length: number, radius: number, flatten: number): THREE.ConeGeometry {
  const g = new THREE.ConeGeometry(radius, length, 4);
  g.rotateX(-Math.PI / 2);
  g.scale(1, flatten, 1);
  g.translate(0, 0, -length / 2);
  g.computeVertexNormals();
  return g;
}

function addMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildWing(side: 1 | -1, mats: Record<string, THREE.Material>): { wing: THREE.Group; tip: THREE.Group } {
  const wing = new THREE.Group();
  wing.name = side > 0 ? 'wingR' : 'wingL';
  wing.position.set(0.22 * side, 0.56, 0.1);
  wing.scale.x = side;
  wing.rotation.z = 0.12 * side;

  // 内翼面板与深色前缘骨
  addMesh(wing, new THREE.BoxGeometry(0.95, 0.075, 0.62), mats.brown, 0.475, 0, -0.02);
  const bone = addMesh(wing, new THREE.CylinderGeometry(0.05, 0.035, 0.95, 5), mats.brownDeep, 0.47, 0.05, 0.25);
  bone.rotation.z = Math.PI / 2;

  // 肩部覆羽
  const covertSpecs: [number, number, number, THREE.Material][] = [
    [0.24, -0.16, 0.52, mats.goldLight],
    [0.4, -0.2, 0.6, mats.gold],
    [0.58, -0.18, 0.56, mats.brownDark],
  ];
  for (const [x, z, len, mat] of covertSpecs) {
    const g = makeFeatherGeo(len, 0.11, 0.35);
    const f = addMesh(wing, g, mat, x, 0.025, z);
    f.rotation.y = -0.12;
  }

  // 内翼后缘飞羽
  const innerSpecs: [number, number, THREE.Material][] = [
    [0.3, 0.56, mats.brownDark],
    [0.5, 0.62, mats.gold],
    [0.7, 0.68, mats.brown],
    [0.88, 0.72, mats.brownDark],
  ];
  for (const [x, len, mat] of innerSpecs) {
    const f = addMesh(wing, makeFeatherGeo(len, 0.115, 0.3), mat, x, -0.012, -0.3);
    f.rotation.y = -0.06 - x * 0.1;
    f.rotation.x = 0.03;
  }

  // 肘部外翼段
  const tip = new THREE.Group();
  tip.name = side > 0 ? 'wingTipR' : 'wingTipL';
  tip.position.set(0.95, -0.01, -0.02);
  tip.rotation.z = 0.06 * side;
  wing.add(tip);

  addMesh(tip, new THREE.BoxGeometry(1.02, 0.055, 0.5), mats.brownDark, 0.51, 0, -0.04);
  const bone2 = addMesh(tip, new THREE.CylinderGeometry(0.04, 0.02, 1.02, 5), mats.brownDeep, 0.51, 0.04, 0.22);
  bone2.rotation.z = Math.PI / 2;

  // 外侧初级飞羽：越靠翼尖越长、越向外展开
  const outerSpecs: [number, number, number, THREE.Material][] = [
    [0.18, 0.66, -0.08, mats.brownDeep],
    [0.36, 0.76, -0.16, mats.brownDark],
    [0.54, 0.86, -0.26, mats.gold],
    [0.72, 0.94, -0.38, mats.brownDeep],
    [0.88, 1.0, -0.5, mats.brownDark],
    [1.0, 1.04, -0.64, mats.brownDeep],
  ];
  for (const [x, len, yaw, mat] of outerSpecs) {
    const f = addMesh(tip, makeFeatherGeo(len, 0.105, 0.26), mat, x, -0.01, -0.26);
    f.rotation.y = yaw;
  }
  // 翼尖小翼羽
  const alula = addMesh(tip, makeFeatherGeo(0.34, 0.07, 0.4), mats.goldLight, 0.1, 0.02, 0.2);
  alula.rotation.y = 0.22;
  return { wing, tip };
}

function buildTemplate(): THREE.Group {
  const mats: Record<string, THREE.Material> = {
    gold: flat(COLORS.gold),
    goldLight: flat(COLORS.goldLight),
    brown: flat(COLORS.brown),
    brownDark: flat(COLORS.brownDark),
    brownDeep: flat(COLORS.brownDeep),
    cream: flat(COLORS.cream),
    beak: flat(COLORS.beak, { roughness: 0.55 }),
    beakTip: flat(COLORS.beakTip, { roughness: 0.55 }),
    eye: flat(COLORS.eye, { emissive: 0xffa62b, emissiveIntensity: 0.8, roughness: 0.3 }),
    purple: flat(COLORS.purple, { roughness: 0.75 }),
    purpleLight: flat(COLORS.purpleLight, { roughness: 0.7 }),
    purpleDark: flat(COLORS.purpleDark, { roughness: 0.8 }),
    goldTrim: flat(COLORS.goldTrim, { roughness: 0.42, metalness: 0.55 }),
    charm: flat(COLORS.charm, { emissive: 0x6b2fd0, emissiveIntensity: 0.55, roughness: 0.4 }),
    claw: flat(COLORS.claw, { roughness: 0.6 }),
    leather: flat(0x6b4526, { roughness: 0.8 }),
    rein: flat(0x8f6234, { roughness: 0.7 }),
    gem: flat(0xffd27a, { emissive: 0xd99a2b, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.4 }),
  };

  const root = new THREE.Group();
  root.name = 'eagleTemplate';
  const body = new THREE.Group();
  body.name = 'eagleBody';
  root.add(body);

  // 躯干与胸口
  const torso = addMesh(body, new THREE.SphereGeometry(0.45, 8, 6), mats.gold, 0, 0.42, 0);
  torso.scale.set(0.78, 0.78, 1.5);
  const crop = addMesh(body, new THREE.SphereGeometry(0.3, 7, 5), mats.goldLight, 0, 0.34, 0.42);
  crop.scale.set(0.98, 0.88, 1.05);
  const belly = addMesh(body, new THREE.SphereGeometry(0.3, 6, 5), mats.cream, 0, 0.24, 0.18);
  belly.scale.set(0.82, 0.55, 1.35);

  // 颈与头
  const neck = addMesh(body, new THREE.CylinderGeometry(0.15, 0.25, 0.44, 6), mats.gold, 0, 0.62, 0.56);
  neck.rotation.x = 0.88;
  const head = addMesh(body, new THREE.SphereGeometry(0.25, 8, 6), mats.goldLight, 0, 0.85, 0.82);
  head.scale.set(0.92, 0.92, 1.06);
  const cheek = addMesh(body, new THREE.SphereGeometry(0.16, 6, 4), mats.cream, 0, 0.79, 0.9);
  cheek.scale.set(1.15, 0.72, 0.9);
  const brow = addMesh(body, new THREE.BoxGeometry(0.36, 0.07, 0.2), mats.brownDeep, 0, 0.955, 0.9);
  brow.rotation.x = -0.28;
  for (const sx of [-1, 1]) {
    const eye = addMesh(body, new THREE.SphereGeometry(0.052, 6, 4), mats.eye, 0.165 * sx, 0.875, 0.985);
    eye.scale.set(1, 0.82, 0.8);
  }
  const upperBeak = addMesh(body, new THREE.ConeGeometry(0.115, 0.36, 4), mats.beak, 0, 0.795, 1.13);
  upperBeak.rotation.x = Math.PI / 2;
  const hook = addMesh(body, new THREE.ConeGeometry(0.055, 0.16, 4), mats.beakTip, 0, 0.715, 1.255);
  hook.rotation.x = Math.PI;
  hook.rotation.z = Math.PI / 4;

  // 冠羽
  const crestSpecs: [number, number, number, THREE.Material][] = [
    [-0.075, 0.34, -0.34, mats.gold],
    [0, 0.44, -0.5, mats.goldLight],
    [0.075, 0.34, -0.34, mats.gold],
  ];
  for (const [x, len, yaw, mat] of crestSpecs) {
    const g = new THREE.ConeGeometry(0.055, len, 4);
    const f = addMesh(body, g, mat, x, 1.02, 0.72);
    f.rotation.order = 'YXZ';
    f.rotation.set(-2.25, yaw, 0);
  }

  // 双翼
  const right = buildWing(1, mats);
  const left = buildWing(-1, mats);
  body.add(right.wing, left.wing);

  // 尾羽
  const tail = new THREE.Group();
  tail.name = 'eagleTail';
  tail.position.set(0, 0.32, -0.64);
  tail.rotation.x = 0.12;
  body.add(tail);
  const tailSpecs: [number, number, THREE.Material][] = [
    [-0.44, 0.62, mats.gold],
    [-0.22, 0.74, mats.brown],
    [0, 0.8, mats.brownDark],
    [0.22, 0.74, mats.brown],
    [0.44, 0.62, mats.gold],
  ];
  for (const [yaw, len, mat] of tailSpecs) {
    const g = new THREE.ConeGeometry(0.115, len, 4);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 0.3, 1);
    g.translate(0, 0, -len / 2);
    const f = addMesh(tail, g, mat, 0, 0, 0);
    f.rotation.y = yaw;
  }

  // 收拢的鹰爪
  for (const sx of [-1, 1]) {
    const leg = addMesh(body, new THREE.CylinderGeometry(0.045, 0.055, 0.2, 5), mats.claw, 0.17 * sx, 0.1, 0.02);
    leg.rotation.x = 0.5;
    for (const toe of [-0.06, 0, 0.06]) {
      const claw = addMesh(body, new THREE.ConeGeometry(0.032, 0.13, 4), mats.brownDeep, 0.17 * sx + toe * 0.5, 0.02, -0.06 - Math.abs(toe) * 0.2);
      claw.rotation.set(-2.4, toe * 4, 0);
    }
  }

  // 鞍具：紫色鞍垫、金色滚边、皮鞍与前后鞍桥
  addMesh(body, new THREE.BoxGeometry(0.58, 0.05, 0.66), mats.purple, 0, 0.755, -0.02);
  addMesh(body, new THREE.BoxGeometry(0.46, 0.1, 0.52), mats.purpleLight, 0, 0.812, -0.02);
  addMesh(body, new THREE.BoxGeometry(0.62, 0.045, 0.07), mats.goldTrim, 0, 0.762, 0.3);
  addMesh(body, new THREE.BoxGeometry(0.62, 0.045, 0.07), mats.goldTrim, 0, 0.762, -0.34);
  addMesh(body, new THREE.BoxGeometry(0.07, 0.045, 0.68), mats.goldTrim, 0.3, 0.762, -0.02);
  addMesh(body, new THREE.BoxGeometry(0.07, 0.045, 0.68), mats.goldTrim, -0.3, 0.762, -0.02);

  // 皮革鞍座与后桥
  addMesh(body, new THREE.BoxGeometry(0.44, 0.08, 0.46), mats.leather, 0, 0.875, -0.02);
  const cantle = addMesh(body, new THREE.BoxGeometry(0.38, 0.2, 0.08), mats.purpleDark, 0, 0.94, -0.27);
  cantle.rotation.x = -0.22;
  const cantleTrim = addMesh(body, new THREE.BoxGeometry(0.42, 0.045, 0.09), mats.goldTrim, 0, 1.04, -0.3);
  cantleTrim.rotation.x = -0.22;
  const pommel = addMesh(body, new THREE.ConeGeometry(0.075, 0.24, 5), mats.goldTrim, 0, 0.96, 0.24);
  pommel.rotation.x = 0.18;
  const charm = addMesh(body, new THREE.SphereGeometry(0.06, 6, 4), mats.charm, 0, 0.86, 0.29);
  charm.scale.set(0.9, 1.25, 0.75);

  // 肚带与胸带
  const girth = addMesh(body, new THREE.TorusGeometry(0.405, 0.032, 4, 10), mats.leather, 0, 0.42, 0.02);
  girth.scale.set(1, 0.9, 1);

  // 缰绳：从鹰喙两侧连到前鞍桥
  const strap = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const geo = new THREE.CylinderGeometry(r, r, dir.length(), 4);
    const m = addMesh(body, geo, mats.rein, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  };
  strap(new THREE.Vector3(0.19, 0.79, 1.02), new THREE.Vector3(0.13, 0.95, 0.27), 0.016);
  strap(new THREE.Vector3(-0.19, 0.79, 1.02), new THREE.Vector3(-0.13, 0.95, 0.27), 0.016);

  // 鞍垫下的小护符
  for (const sx of [-1, 1]) {
    addMesh(body, new THREE.SphereGeometry(0.04, 5, 4), mats.gem, 0.3 * sx, 0.72, 0.27);
  }

  template = root;
  return root;
}

export class EagleMount {
  /** 挂在角色根节点下的飞鹰节点。 */
  readonly root = new THREE.Group();
  private readonly body: THREE.Object3D;
  private readonly wingL: THREE.Object3D;
  private readonly wingR: THREE.Object3D;
  private readonly tipL: THREE.Object3D;
  private readonly tipR: THREE.Object3D;
  private readonly tail: THREE.Object3D;
  private progress = 0;
  private target = 0;
  private phase = 0;
  private moveBlend = 0;
  private bank = 0;
  private pitch = 0;
  private height = 0;

  constructor() {
    const tpl = template ?? buildTemplate();
    const clone = tpl.clone(true);
    const body = clone.getObjectByName('eagleBody');
    const wingL = clone.getObjectByName('wingL');
    const wingR = clone.getObjectByName('wingR');
    const tipL = clone.getObjectByName('wingTipL');
    const tipR = clone.getObjectByName('wingTipR');
    const tail = clone.getObjectByName('eagleTail');
    if (!body || !wingL || !wingR || !tipL || !tipR || !tail) throw new Error('飞鹰模型缺少部件');
    this.body = body;
    this.wingL = wingL;
    this.wingR = wingR;
    this.tipL = tipL;
    this.tipR = tipR;
    this.tail = tail;
    this.root.name = 'eagleMount';
    this.root.visible = false;
    this.root.add(clone);
    this.root.scale.setScalar(EAGLE_SCALE * 0.55);
  }

  /** 起飞或降落动画是否仍在进行。 */
  get visible(): boolean {
    return this.progress > 0.001;
  }

  /** 骑手模型的抬升量（米），随起飞高度与振翅起伏变化。 */
  get riderLift(): number {
    return this.height + this.seatOffset;
  }

  private get seatOffset(): number {
    return RIDER_SEAT * this.ease(this.progress);
  }

  setMounted(mounted: boolean): void {
    this.target = mounted ? 1 : 0;
    if (mounted) {
      if (this.progress <= 0.001) {
        this.root.visible = true;
        this.height = 0;
      }
    }
  }

  /** 受击落地、死亡时立即收起，不再播放降落。 */
  hideImmediate(): void {
    this.target = 0;
    this.progress = 0;
    this.seatOffsetDirty();
    this.root.visible = false;
  }

  private seatOffsetDirty(): void {
    this.height = 0;
    this.body.position.y = 0;
  }

  private ease(t: number): number {
    return t * t * (3 - 2 * t);
  }

  /**
   * 每帧推进：dt 秒；moving 是否在移动；bankTarget 转向倾斜（弧度，右转为正）。
   */
  update(dt: number, moving: boolean, bankTarget: number): void {
    if (this.progress <= 0.001 && this.target === 0) {
      this.height = 0;
      if (this.root.visible) this.root.visible = false;
      return;
    }
    const step = dt / (this.target > this.progress ? 0.45 : 0.35);
    this.progress = this.target > this.progress ? Math.min(this.target, this.progress + step) : Math.max(this.target, this.progress - step);
    const e = this.ease(this.progress);
    this.root.visible = this.progress > 0.001;
    this.root.scale.setScalar(EAGLE_SCALE * (0.55 + 0.45 * e));

    const moveGoal = moving ? 1 : 0;
    this.moveBlend += (moveGoal - this.moveBlend) * Math.min(1, dt * 7);
    this.bank += (bankTarget - this.bank) * Math.min(1, dt * 6);
    this.pitch += ((moving ? 0.13 : -0.05) - this.pitch) * Math.min(1, dt * 5);
    const freq = 6.2 + this.moveBlend * 3.6;
    this.phase += dt * freq;
    const amp = 0.62 - this.moveBlend * 0.24;
    const flap = Math.sin(this.phase);
    const lag = Math.sin(this.phase - 0.85);
    const dihedral = 0.12 + this.moveBlend * 0.06;
    this.wingR.rotation.z = dihedral + flap * amp;
    this.wingL.rotation.z = -(dihedral + flap * amp);
    this.tipR.rotation.z = 0.06 + lag * amp * 0.62;
    this.tipL.rotation.z = -(0.06 + lag * amp * 0.62);
    this.tail.rotation.y = Math.sin(this.phase * 0.5) * 0.06;
    this.body.rotation.x = this.pitch * e;
    this.body.rotation.z = -this.bank * e;
    const bob = Math.sin(this.phase * 0.9) * 0.055 * e;
    const hover = e * HOVER;
    this.height = hover + bob;
    this.root.position.y = hover;
    this.body.position.y = bob / EAGLE_SCALE;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
  }
}