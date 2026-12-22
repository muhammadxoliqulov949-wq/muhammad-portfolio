import * as THREE from "three";
import type { Mood } from "./avatar-script";

/**
 * Mini Muhammad — haqiqiy 3D o'yinchoq (Three.js).
 *
 * Butun ekran bo'ylab shaffof <canvas>: figura ekran piksellarida yashaydi,
 * shuning uchun istalgan joyga yurib boradi, kattalashadi/kichrayadi.
 * Figura oddiy shakllardan yig'ilgan "skelet": bosh, bo'yin, qo'l-oyoq
 * bo'g'imlari alohida aylanadi — yurish, qo'l silkitish, sakrash, raqs va
 * mimika (qosh, ko'z, og'iz) kod bilan boshqariladi. AI ham shu API orqali
 * kayfiyat va harakatni tanlaydi.
 */

export type Act = "idle" | "walk" | "wave" | "jump" | "dance" | "think" | "point" | "work" | "sleep" | "laugh" | "spin";
export const ACTS: Act[] = ["wave", "jump", "dance", "think", "point", "work", "sleep", "laugh", "spin"];

export type Rect = { x: number; y: number; w: number; h: number; size: number; visible: boolean };
type Target = { x: number; y: number; size: number };

type Face = {
  mouth: "smile" | "grin" | "o" | "flat" | "frown" | "open" | "smirk";
  eyeL: number;
  eyeR: number;
  brow: number; // + qovoq solingan (jahl), - hayron/ma'yus
  browY: number;
  blush: number;
  look: number; // ko'z qorachig'i yuqoriga
};

const FACES: Record<Mood, Face> = {
  idle: { mouth: "smile", eyeL: 1, eyeR: 1, brow: 0, browY: 0, blush: 0.2, look: 0 },
  happy: { mouth: "grin", eyeL: 1, eyeR: 1, brow: -0.1, browY: 0.01, blush: 0.6, look: 0 },
  think: { mouth: "flat", eyeL: 0.85, eyeR: 0.85, brow: 0.15, browY: 0.012, blush: 0, look: 0.6 },
  wow: { mouth: "o", eyeL: 1.25, eyeR: 1.25, brow: -0.35, browY: 0.03, blush: 0.2, look: 0 },
  wink: { mouth: "grin", eyeL: 1, eyeR: 0.08, brow: -0.1, browY: 0.01, blush: 0.5, look: 0 },
  sad: { mouth: "frown", eyeL: 0.9, eyeR: 0.9, brow: 0.45, browY: -0.008, blush: 0, look: -0.2 },
  laugh: { mouth: "open", eyeL: 0.22, eyeR: 0.22, brow: -0.2, browY: 0.02, blush: 0.8, look: 0 },
  wave: { mouth: "grin", eyeL: 1, eyeR: 1, brow: -0.1, browY: 0.012, blush: 0.5, look: 0 },
  point: { mouth: "smirk", eyeL: 1, eyeR: 0.9, brow: 0.05, browY: 0.005, blush: 0.2, look: 0 },
  listen: { mouth: "smile", eyeL: 1.1, eyeR: 1.1, brow: -0.2, browY: 0.015, blush: 0.2, look: 0.1 },
  cool: { mouth: "smirk", eyeL: 0.55, eyeR: 0.55, brow: 0.12, browY: -0.004, blush: 0, look: 0 },
  sleepy: { mouth: "o", eyeL: 0.06, eyeR: 0.06, brow: -0.1, browY: -0.01, blush: 0.3, look: 0 },
  determined: { mouth: "flat", eyeL: 0.8, eyeR: 0.8, brow: 0.5, browY: -0.006, blush: 0, look: 0 },
};

/** Kayfiyat — tana tili ham. */
const MOOD_ACT: Partial<Record<Mood, Act>> = {
  wave: "wave",
  laugh: "laugh",
  think: "think",
  point: "point",
  sleepy: "sleep",
  wow: "jump",
};

const C = {
  skin: 0xf2c3a0,
  skinDark: 0xd99f7c,
  hair: 0x221813,
  jacket: 0x8b9098,
  jacketDark: 0x6c7179,
  shirt: 0xf4f1ea,
  pants: 0x283041,
  shoe: 0xf6f6f4,
  sole: 0xd7d7d2,
  bag: 0x3b2b22,
  eye: 0x1e130e,
  mouth: 0x7a2730,
  tongue: 0xe46a72,
  blush: 0xff8d8d,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

type Limb = { root: THREE.Group; mid: THREE.Group };

export class AvatarWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private clock = new THREE.Clock();
  private raf = 0;
  private W = 1;
  private H = 1;

  private rig = new THREE.Group(); // ekrandagi joy (oyoq ostida)
  private body = new THREE.Group(); // sakrash/aylanish
  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private armL!: Limb;
  private armR!: Limb;
  private legL!: Limb;
  private legR!: Limb;
  private shadow!: THREE.Mesh;
  private eyeL = new THREE.Group();
  private eyeR = new THREE.Group();
  private pupils: THREE.Group[] = [];
  private browL!: THREE.Mesh;
  private browR!: THREE.Mesh;
  private mouths: Record<Face["mouth"], THREE.Object3D> = {} as Record<Face["mouth"], THREE.Object3D>;
  private blushMat!: THREE.MeshBasicMaterial;

  private pos = { x: 0, y: 0, size: 160 };
  private target: Target = { x: 0, y: 0, size: 160 };
  private anchor: (() => Target | null) | null = null;
  private facing = 0;
  private faceTarget = 0;
  private face: Face = { ...FACES.idle };
  private mood: Mood = "idle";
  private act: Act = "idle";
  private actUntil = 0;
  private actT = 0;
  private talking = false;
  private walking = false;
  private lookX = 0;
  private lookY = 0;
  private blinkAt = 2;
  private wanderOn = false;
  private wanderAt = 0;
  private reduced = false;
  private frameCb: ((r: Rect) => void) | null = null;
  private visible = true;
  private started = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -4000, 4000);
    this.camera.position.set(0, 0, 1000);
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x5b5670, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(-0.6, 0.9, 1);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb27a, 1.4);
    rim.position.set(1, 0.4, -0.8);
    this.scene.add(rim);

    this.build();
    this.scene.add(this.rig);
    this.resize();
  }

  /* ------------------------------------------------------------------ */
  /* Figura                                                              */
  /* ------------------------------------------------------------------ */
  private mat(color: number, rough = 0.55) {
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
  }
  private mesh(geo: THREE.BufferGeometry, color: number | THREE.Material, parent: THREE.Object3D) {
    const m = new THREE.Mesh(geo, typeof color === "number" ? this.mat(color) : color);
    parent.add(m);
    return m;
  }
  private capsule(r: number, len: number) {
    return new THREE.CapsuleGeometry(r, len, 6, 14);
  }

  private limb(parent: THREE.Object3D, x: number, y: number, r1: number, l1: number, r2: number, l2: number, color1: number, color2: number): Limb {
    const root = new THREE.Group();
    root.position.set(x, y, 0);
    parent.add(root);
    const upper = this.mesh(this.capsule(r1, l1), color1, root);
    upper.position.y = -l1 / 2;
    const mid = new THREE.Group();
    mid.position.y = -l1 - r1 * 0.4;
    root.add(mid);
    const lower = this.mesh(this.capsule(r2, l2), color2, mid);
    lower.position.y = -l2 / 2;
    return { root, mid };
  }

  private build() {
    this.rig.add(this.body);

    // Yerdagi soya
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.scale.set(1, 0.45, 1);
    this.shadow = sh;
    this.rig.add(sh);

    this.hips.position.y = 0.3;
    this.body.add(this.hips);
    const pelvis = this.mesh(new THREE.SphereGeometry(0.1, 20, 14), C.pants, this.hips);
    pelvis.scale.set(1.15, 0.6, 0.85);

    // Oyoqlar + krossovkalar
    const leg = (x: number) => {
      const l = this.limb(this.hips, x, -0.01, 0.048, 0.1, 0.044, 0.09, C.pants, C.pants);
      const shoe = new THREE.Group();
      shoe.position.y = -0.14;
      l.mid.add(shoe);
      const top = this.mesh(new THREE.SphereGeometry(0.055, 18, 12), C.shoe, shoe);
      top.scale.set(0.95, 0.62, 1.45);
      top.position.z = 0.03;
      const sole = this.mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.018, 18), C.sole, shoe);
      sole.scale.set(1, 1, 1.5);
      sole.position.set(0, -0.026, 0.03);
      return l;
    };
    this.legL = leg(-0.06);
    this.legR = leg(0.06);

    // Tana: kurtka, oq futbolka, zamok
    this.torso.position.y = 0.02;
    this.hips.add(this.torso);
    const jacket = this.mesh(this.capsule(0.11, 0.1), C.jacket, this.torso);
    jacket.position.y = 0.12;
    jacket.scale.set(1.08, 1, 0.82);
    const shirt = this.mesh(new THREE.SphereGeometry(0.06, 16, 12), C.shirt, this.torso);
    shirt.scale.set(0.7, 1.55, 0.35);
    shirt.position.set(0, 0.15, 0.078);
    const zipL = this.mesh(new THREE.BoxGeometry(0.008, 0.17, 0.01), C.jacketDark, this.torso);
    zipL.position.set(-0.045, 0.12, 0.088);
    const zipR = zipL.clone();
    zipR.position.x = 0.045;
    this.torso.add(zipR);
    const hood = this.mesh(new THREE.TorusGeometry(0.075, 0.03, 10, 24), C.jacketDark, this.torso);
    hood.rotation.x = Math.PI / 2.4;
    hood.position.set(0, 0.235, -0.015);

    // Ryukzak
    const bag = this.mesh(new THREE.BoxGeometry(0.17, 0.19, 0.08), C.bag, this.torso);
    bag.position.set(0, 0.13, -0.11);
    const pocket = this.mesh(new THREE.BoxGeometry(0.12, 0.08, 0.03), 0x4a382d, this.torso);
    pocket.position.set(0, 0.08, -0.155);
    for (const x of [-0.065, 0.065]) {
      const strap = this.mesh(new THREE.BoxGeometry(0.022, 0.2, 0.012), C.bag, this.torso);
      strap.position.set(x, 0.13, 0.085);
    }

    // Qo'llar
    const arm = (x: number) => {
      const a = this.limb(this.torso, x, 0.205, 0.04, 0.085, 0.036, 0.075, C.jacket, C.jacket);
      a.root.rotation.z = x > 0 ? 0.12 : -0.12;
      const hand = this.mesh(new THREE.SphereGeometry(0.036, 16, 12), C.skin, a.mid);
      hand.position.y = -0.12;
      return a;
    };
    this.armL = arm(-0.135);
    this.armR = arm(0.135);

    // Bo'yin + bosh
    const neck = this.mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 12), C.skin, this.torso);
    neck.position.y = 0.25;
    this.head.position.y = 0.26;
    this.torso.add(this.head);
    const skull = this.mesh(new THREE.SphereGeometry(0.2, 40, 30), C.skin, this.head);
    skull.position.y = 0.17;
    skull.scale.set(1, 0.97, 0.93);
    for (const x of [-0.195, 0.195]) {
      const ear = this.mesh(new THREE.SphereGeometry(0.04, 14, 10), C.skin, this.head);
      ear.position.set(x, 0.16, 0);
      ear.scale.set(0.55, 1, 0.8);
    }
    const nose = this.mesh(new THREE.SphereGeometry(0.018, 12, 10), C.skinDark, this.head);
    nose.position.set(0, 0.135, 0.186);

    // Soch: ustki qalpoq + peshonaga tushgan to'lqinlar
    const hairMat = this.mat(C.hair, 0.7);
    const cap = this.mesh(new THREE.SphereGeometry(0.212, 40, 24, 0, Math.PI * 2, 0, 1.72), hairMat, this.head);
    cap.position.set(0, 0.185, -0.012);
    cap.rotation.x = -0.42;
    cap.scale.set(1.03, 1, 0.98);
    const tufts: [number, number, number, number, number, number][] = [
      [-0.11, 0.31, 0.12, 0.09, 0.5, 0.35],
      [-0.03, 0.335, 0.14, 0.1, 0.2, 0.15],
      [0.06, 0.33, 0.135, 0.095, -0.2, -0.1],
      [0.13, 0.29, 0.11, 0.08, -0.5, -0.3],
      [-0.17, 0.22, 0.07, 0.07, 0.9, 0.2],
      [0.175, 0.22, 0.06, 0.065, -0.9, -0.2],
      [0.0, 0.37, 0.02, 0.12, 0, 0],
    ];
    for (const [x, y, z, r, rz, ry] of tufts) {
      const t = this.mesh(new THREE.SphereGeometry(r, 18, 12), hairMat, this.head);
      t.position.set(x, y, z);
      t.scale.set(1.25, 0.62, 0.9);
      t.rotation.set(0.25, ry, rz);
    }
    // Yon tomonga taralgan "to'lqin" — portretdagidek
    const wave = this.mesh(new THREE.TorusGeometry(0.1, 0.038, 10, 20, Math.PI * 1.1), hairMat, this.head);
    wave.position.set(0.02, 0.3, 0.13);
    wave.rotation.set(0.5, 0, 0.4);

    // Ko'zlar
    const eye = (g: THREE.Group, x: number) => {
      g.position.set(x, 0.175, 0.172);
      this.head.add(g);
      const white = this.mesh(new THREE.SphereGeometry(0.042, 18, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }), g);
      white.scale.set(0.95, 1.12, 0.45);
      const p = new THREE.Group();
      g.add(p);
      const iris = this.mesh(new THREE.SphereGeometry(0.029, 16, 12), new THREE.MeshStandardMaterial({ color: C.eye, roughness: 0.15 }), p);
      iris.scale.set(1, 1.15, 0.5);
      iris.position.z = 0.014;
      const hi = this.mesh(new THREE.SphereGeometry(0.009, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), p);
      hi.position.set(0.01, 0.012, 0.03);
      this.pupils.push(p);
    };
    eye(this.eyeL, -0.072);
    eye(this.eyeR, 0.072);

    // Qoshlar
    const browGeo = new THREE.CapsuleGeometry(0.011, 0.05, 4, 8);
    this.browL = this.mesh(browGeo, C.hair, this.head);
    this.browL.rotation.z = Math.PI / 2;
    this.browL.position.set(-0.075, 0.245, 0.175);
    this.browR = this.mesh(browGeo, C.hair, this.head);
    this.browR.rotation.z = Math.PI / 2;
    this.browR.position.set(0.075, 0.245, 0.175);

    // Og'iz shakllari
    const mouthMat = new THREE.MeshStandardMaterial({ color: C.mouth, roughness: 0.4 });
    const mouthRoot = new THREE.Group();
    mouthRoot.position.set(0, 0.085, 0.178);
    mouthRoot.rotation.x = -0.25;
    this.head.add(mouthRoot);
    const arc = (r: number, tube: number, arcLen: number, flip: boolean) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 24, arcLen), mouthMat);
      m.rotation.z = flip ? Math.PI / 2 - arcLen / 2 + Math.PI : -Math.PI / 2 - arcLen / 2;
      if (flip) m.position.y = -0.03;
      else m.position.y = r * 0.65;
      mouthRoot.add(m);
      return m;
    };
    this.mouths.smile = arc(0.04, 0.008, 1.7, false);
    this.mouths.frown = arc(0.035, 0.008, 1.5, true);
    const grin = new THREE.Group();
    const grinShape = new THREE.Shape();
    grinShape.moveTo(-0.05, 0);
    grinShape.quadraticCurveTo(0, -0.06, 0.05, 0);
    grinShape.lineTo(-0.05, 0);
    const grinMesh = new THREE.Mesh(new THREE.ShapeGeometry(grinShape, 12), mouthMat);
    grin.add(grinMesh);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.004), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    teeth.position.set(0, -0.007, 0.002);
    grin.add(teeth);
    mouthRoot.add(grin);
    this.mouths.grin = grin;
    const open = new THREE.Group();
    const openShape = new THREE.Shape();
    openShape.moveTo(-0.055, 0.005);
    openShape.quadraticCurveTo(0, -0.1, 0.055, 0.005);
    openShape.lineTo(-0.055, 0.005);
    open.add(new THREE.Mesh(new THREE.ShapeGeometry(openShape, 14), mouthMat));
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), new THREE.MeshBasicMaterial({ color: C.tongue }));
    tongue.scale.set(1.2, 0.6, 1);
    tongue.position.set(0, -0.045, 0.002);
    open.add(tongue);
    mouthRoot.add(open);
    this.mouths.open = open;
    const o = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), mouthMat);
    o.scale.set(0.9, 1.25, 1);
    o.position.y = -0.008;
    mouthRoot.add(o);
    this.mouths.o = o;
    const flat = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.05, 4, 8), mouthMat);
    flat.rotation.z = Math.PI / 2;
    mouthRoot.add(flat);
    this.mouths.flat = flat;
    const smirk = arc(0.035, 0.008, 1.3, false);
    smirk.rotation.z += 0.35;
    smirk.position.x = 0.012;
    this.mouths.smirk = smirk;

    // Lunjlardagi qizillik
    this.blushMat = new THREE.MeshBasicMaterial({ color: C.blush, transparent: true, opacity: 0, depthWrite: false });
    for (const x of [-0.12, 0.12]) {
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), this.blushMat);
      b.position.set(x, 0.115, 0.17);
      b.rotation.y = x > 0 ? 0.55 : -0.55;
      b.scale.set(1.3, 0.75, 1);
      this.head.add(b);
    }

    // Biroz yuqoridan qaragandek
    this.body.rotation.x = 0.1;
  }

  /* ------------------------------------------------------------------ */
  /* Boshqaruv API                                                       */
  /* ------------------------------------------------------------------ */
  start() {
    if (this.started) return;
    this.started = true;
    this.clock.start();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      this.tick(Math.min(this.clock.getDelta(), 0.05));
    };
    loop();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.Material | THREE.Material[];
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      }
    });
    this.renderer.dispose();
  }

  resize() {
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.renderer.setSize(this.W, this.H, false);
    const c = this.camera;
    c.left = -this.W / 2;
    c.right = this.W / 2;
    c.top = this.H / 2;
    c.bottom = -this.H / 2;
    c.updateProjectionMatrix();
  }

  onFrame(cb: ((r: Rect) => void) | null) {
    this.frameCb = cb;
  }

  setVisible(v: boolean) {
    this.visible = v;
  }

  /** Doimiy "uy" — masalan, sahna yoki burchak. Har kadrda qayta o'qiladi. */
  setAnchor(fn: (() => Target | null) | null, jump = false) {
    this.anchor = fn;
    const t = fn?.();
    if (t) {
      this.target = { ...t };
      if (jump) this.pos = { ...t };
    }
  }

  /** Ekranning istalgan nuqtasiga (oyoq osti, px) yurib borish. */
  goTo(x: number, y: number, size?: number) {
    this.anchor = null;
    this.target = { x, y, size: size ?? this.target.size };
  }

  teleport(x: number, y: number, size: number) {
    this.pos = { x, y, size };
    this.target = { x, y, size };
  }

  wander(on: boolean) {
    this.wanderOn = on && !this.reduced;
    this.wanderAt = this.clock.elapsedTime + 4 + Math.random() * 4;
  }

  setMood(m: Mood) {
    this.mood = m;
    const a = MOOD_ACT[m];
    if (a && this.act !== "work") this.play(a, a === "sleep" ? 0 : 2200);
    else if (!a && this.act === "sleep") this.play("idle");
  }

  setTalking(v: boolean) {
    this.talking = v;
  }

  /** ms=0 — keyingi buyruqqacha davom etadi. */
  play(a: Act, ms = 2400) {
    this.act = a;
    this.actT = 0;
    this.actUntil = ms > 0 ? this.clock.elapsedTime + ms / 1000 : Infinity;
  }

  lookAt(x: number, y: number) {
    const dx = (x - this.pos.x) / Math.max(300, this.W / 3);
    const dy = (y - (this.pos.y - this.pos.size * 0.8)) / Math.max(260, this.H / 3);
    this.lookX = Math.max(-1, Math.min(1, dx));
    this.lookY = Math.max(-1, Math.min(1, dy));
  }

  get size() {
    return this.pos.size;
  }

  /* ------------------------------------------------------------------ */
  /* Kadr                                                                */
  /* ------------------------------------------------------------------ */
  private tick(dt: number) {
    const t = this.clock.elapsedTime;
    if (this.anchor) {
      const a = this.anchor();
      if (a) this.target = a;
    }
    if (this.wanderOn && t > this.wanderAt && this.act !== "sleep") this.pickWander(t);
    if (t > this.actUntil) this.play("idle");
    this.actT += dt;

    // Harakat: uzoq bo'lsa yuradi, yaqin bo'lsa sirpanadi
    const dx = this.target.x - this.pos.x;
    const dy = this.target.y - this.pos.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.max(140, this.pos.size * 1.6) * (this.reduced ? 6 : 1);
    if (dist > 2) {
      const step = Math.min(dist, speed * dt);
      this.pos.x += (dx / dist) * step;
      this.pos.y += (dy / dist) * step;
      this.walking = dist > 6;
      if (Math.abs(dx) > Math.abs(dy) * 0.4) this.faceTarget = dx > 0 ? 1.15 : -1.15;
      else this.faceTarget = dy < 0 ? Math.PI : 0;
    } else {
      this.walking = false;
      this.faceTarget = this.act === "work" ? Math.PI : this.lookX * 0.35;
    }
    this.pos.size = damp(this.pos.size, this.target.size, 3.2, dt);
    let df = this.faceTarget - this.facing;
    if (Math.abs(df) > Math.PI) df -= Math.sign(df) * Math.PI * 2;
    this.facing += df * (1 - Math.exp(-8 * dt));

    this.animate(t, dt);

    const s = this.pos.size;
    this.rig.position.set(this.pos.x - this.W / 2, this.H / 2 - this.pos.y, 0);
    this.rig.scale.setScalar(s);
    this.body.rotation.y = this.facing;
    this.rig.visible = this.visible;
    this.renderer.render(this.scene, this.camera);

    this.frameCb?.({
      x: this.pos.x,
      y: this.pos.y,
      w: s * 0.6,
      h: s * 1.02,
      size: s,
      visible: this.visible,
    });
  }

  private pickWander(t: number) {
    this.wanderAt = t + 7 + Math.random() * 9;
    const r = Math.random();
    const W = this.W;
    const H = this.H;
    const base = Math.min(200, Math.max(120, H * 0.2));
    if (r < 0.55) {
      // Pastki chiziq bo'ylab sayr
      this.goTo(60 + Math.random() * (W - 120), H - 14, base * (0.75 + Math.random() * 0.5));
    } else if (r < 0.7) {
      // Ekran o'rtasiga kichik bo'lib chiqib, qaytadi
      this.goTo(W * (0.2 + Math.random() * 0.6), H * (0.55 + Math.random() * 0.3), base * 0.55);
    } else if (r < 0.82) {
      this.play(Math.random() < 0.5 ? "dance" : "spin", 2600);
    } else if (r < 0.92) {
      this.play("jump", 1800);
    } else {
      this.play("wave", 2000);
    }
  }

  private animate(t: number, dt: number) {
    const k = 12;
    const a = this.act;
    const at = this.actT;
    const walk = this.walking;
    const ph = t * 9;

    // Nishon burchaklari
    let hipsY = 0.3;
    let bodyY = 0;
    let spin = 0;
    let torsoX = 0;
    let torsoZ = Math.sin(t * 1.3) * 0.02;
    let headX = -this.lookY * 0.25;
    let headY = this.lookX * 0.45;
    let headZ = 0;
    let lLeg = 0,
      rLeg = 0,
      lKnee = 0,
      rKnee = 0;
    let lArmX = 0,
      lArmZ = -0.12,
      lElb = -0.15;
    let rArmX = 0,
      rArmZ = 0.12,
      rElb = -0.15;
    const breathe = 1 + Math.sin(t * 2.2) * 0.012;

    if (walk) {
      const s = Math.sin(ph);
      lLeg = s * 0.7;
      rLeg = -s * 0.7;
      lKnee = Math.max(0, -s) * 0.9;
      rKnee = Math.max(0, s) * 0.9;
      lArmX = -s * 0.6;
      rArmX = s * 0.6;
      lElb = -0.45;
      rElb = -0.45;
      bodyY = Math.abs(Math.cos(ph)) * 0.025;
      torsoX = 0.08;
      headX = 0;
    }

    switch (a) {
      case "wave":
        rArmZ = 2.7;
        rArmX = -0.2;
        rElb = -0.4 + Math.sin(at * 12) * 0.45;
        headZ = -0.12;
        break;
      case "point":
        rArmX = -1.45;
        rArmZ = 0.35;
        rElb = -0.05;
        headY += 0.25;
        break;
      case "think":
        rArmX = -1.9;
        rArmZ = 0.55;
        rElb = -2.25;
        headZ = 0.18;
        headX = -0.12;
        break;
      case "jump":
      case "laugh": {
        const hop = Math.abs(Math.sin(at * (a === "laugh" ? 9 : 6)));
        bodyY = hop * (a === "laugh" ? 0.05 : 0.18);
        lArmZ = -1.2 - hop * 1.2;
        rArmZ = 1.2 + hop * 1.2;
        lKnee = rKnee = (1 - hop) * 0.6;
        lLeg = rLeg = -(1 - hop) * 0.3;
        headX = a === "laugh" ? -0.2 + Math.sin(at * 18) * 0.06 : headX;
        break;
      }
      case "dance": {
        const d = Math.sin(at * 7);
        hipsY = 0.3 + Math.abs(d) * 0.02;
        torsoZ = d * 0.18;
        headZ = -d * 0.2;
        lArmZ = -1.6 - d * 0.6;
        rArmZ = 1.6 - d * 0.6;
        lElb = rElb = -1.2;
        lLeg = d * 0.3;
        rLeg = -d * 0.3;
        spin = Math.sin(at * 3.5) * 0.5;
        break;
      }
      case "spin":
        spin = Math.min(1, at / 1.1) * Math.PI * 2;
        lArmZ = -1.3;
        rArmZ = 1.3;
        bodyY = Math.sin(Math.min(1, at / 1.1) * Math.PI) * 0.12;
        break;
      case "work": {
        // Orqa o'girib, saytni "quradi": navbatma-navbat bolg'a urish
        const w = Math.sin(at * 11);
        rArmX = -2.2 + w * 0.7;
        rElb = -0.9 + w * 0.4;
        lArmX = -1.6 - w * 0.5;
        lElb = -0.6;
        torsoX = 0.12;
        bodyY = Math.abs(w) * 0.01;
        break;
      }
      case "sleep":
        headX = 0.42;
        headZ = 0.15;
        torsoX = 0.12;
        lArmZ = -0.05;
        rArmZ = 0.05;
        break;
      default:
        break;
    }
    if (this.mood === "listen") headZ = 0.15;

    // Silliq o'tish
    const L = (obj: THREE.Object3D, key: "x" | "y" | "z", v: number, kk = k) => {
      obj.rotation[key] = damp(obj.rotation[key], v, kk, dt);
    };
    this.hips.position.y = damp(this.hips.position.y, hipsY, k, dt);
    this.body.position.y = damp(this.body.position.y, bodyY, a === "jump" || a === "laugh" || walk ? 30 : k, dt);
    this.body.rotation.y = this.facing;
    this.body.rotation.z = 0;
    // "spin" ni body'ga qo'shimcha aylanish sifatida
    this.hips.rotation.y = damp(this.hips.rotation.y, spin, a === "spin" ? 40 : 8, dt);
    L(this.torso, "x", torsoX);
    L(this.torso, "z", torsoZ);
    this.torso.scale.set(1, breathe, 1);
    L(this.head, "x", headX, 8);
    L(this.head, "y", headY, 8);
    L(this.head, "z", headZ, 8);
    L(this.legL.root, "x", -lLeg, 18);
    L(this.legR.root, "x", -rLeg, 18);
    L(this.legL.mid, "x", lKnee, 18);
    L(this.legR.mid, "x", rKnee, 18);
    L(this.armL.root, "x", lArmX, 14);
    L(this.armL.root, "z", lArmZ, 14);
    L(this.armL.mid, "x", lElb, 14);
    L(this.armR.root, "x", rArmX, 14);
    L(this.armR.root, "z", rArmZ, 14);
    L(this.armR.mid, "x", rElb, 14);

    // Soya: sakraganda kichrayadi
    const sc = 1 - Math.min(0.5, this.body.position.y * 2.5);
    this.shadow.scale.set(sc, 0.45 * sc, 1);

    this.animateFace(t, dt);
  }

  private animateFace(t: number, dt: number) {
    const f = FACES[this.mood] ?? FACES.idle;
    const cur = this.face;
    cur.eyeL = damp(cur.eyeL, f.eyeL, 14, dt);
    cur.eyeR = damp(cur.eyeR, f.eyeR, 14, dt);
    cur.brow = damp(cur.brow, f.brow, 10, dt);
    cur.browY = damp(cur.browY, f.browY, 10, dt);
    cur.blush = damp(cur.blush, f.blush, 4, dt);
    cur.look = damp(cur.look, f.look, 6, dt);

    // Ko'z qisish (blink)
    let blink = 1;
    if (t > this.blinkAt) {
      const p = (t - this.blinkAt) / 0.14;
      blink = p < 1 ? Math.abs(p * 2 - 1) : 1;
      if (p >= 1) this.blinkAt = t + 2 + Math.random() * 3.5;
    }
    const eyeMin = 0.06;
    this.eyeL.scale.y = Math.max(eyeMin, cur.eyeL * blink);
    this.eyeR.scale.y = Math.max(eyeMin, cur.eyeR * blink);
    const big = Math.max(cur.eyeL, cur.eyeR) > 1.1 ? 1.12 : 1;
    this.eyeL.scale.x = this.eyeR.scale.x = damp(this.eyeL.scale.x, big, 10, dt);
    for (const p of this.pupils) {
      p.position.x = damp(p.position.x, this.lookX * 0.01, 10, dt);
      p.position.y = damp(p.position.y, cur.look * 0.012 - this.lookY * 0.008, 10, dt);
    }

    this.browL.rotation.z = Math.PI / 2 - cur.brow * 0.9;
    this.browR.rotation.z = Math.PI / 2 + cur.brow * 0.9;
    this.browL.position.y = this.browR.position.y = 0.245 + cur.browY;
    this.blushMat.opacity = cur.blush * 0.55;

    // Og'iz: gapirganda ochilib-yopiladi
    let shape = f.mouth;
    if (this.talking) {
      const open = Math.sin(t * 22) + Math.sin(t * 13.7) > 0.2;
      shape = open ? (shape === "grin" || shape === "open" ? "open" : "o") : shape === "open" ? "grin" : shape;
    }
    for (const [name, obj] of Object.entries(this.mouths)) obj.visible = name === shape;
  }
}
