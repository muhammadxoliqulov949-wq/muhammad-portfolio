"use client";

import { useEffect, useRef, useState } from "react";

export type SpherePhoto = { src: string; cap: string };

/**
 * Fotolar shari (Three.js): suratlar shar sirtiga yopishtirilgan, shar sekin
 * aylanadi, sichqoncha bilan sudrab buriladi. Kursor ostidagi surat va uning
 * qo'shnilari lupa kabi kattalashadi (yaqinroq — kattaroq). Bosilsa — katta
 * ko'rinishda ochiladi.
 */
export default function PhotoSphere({ photos, hint }: { photos: SpherePhoto[]; hint: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [cap, setCap] = useState<string>("");
  const [open, setOpen] = useState<SpherePhoto | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let dead = false;
    let cleanup = () => {};

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        void import("three").then((THREE) => {
          if (dead) return;
          try {
            cleanup = mount(THREE, box, photos, setCap, (i) => setOpen(photos[i] ?? null));
          } catch {
            setFailed(true);
          }
        });
      },
      { rootMargin: "900px" },
    );
    io.observe(box);
    return () => {
      dead = true;
      io.disconnect();
      cleanup();
    };
  }, [photos]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="psph">
      <div className="psph__stage" ref={boxRef} data-cursor="drag" data-failed={failed ? "1" : undefined}>
        <span className="psph__glow" aria-hidden="true" />
      </div>
      <p className="psph__cap" aria-live="polite">
        {cap || hint}
      </p>
      {/* Ekran o'quvchilar va qidiruv uchun oddiy ro'yxat */}
      <ul className="u-sr-only">
        {photos.map((p) => (
          <li key={p.src}>{p.cap}</li>
        ))}
      </ul>
      {open ? (
        <div className="psph__lb" role="dialog" aria-label={open.cap} onClick={() => setOpen(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.src} alt={open.cap} />
            <figcaption>{open.cap}</figcaption>
          </figure>
          <button type="button" className="psph__x" onClick={() => setOpen(null)} aria-label="Yopish">
            ✕
          </button>
        </div>
      ) : null}
    </div>
  );
}

type Three = typeof import("three");

function mount(
  THREE: Three,
  box: HTMLDivElement,
  photos: SpherePhoto[],
  setCap: (s: string) => void,
  onPick: (i: number) => void,
) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  box.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.set(0, 0, 8.2);
  const globe = new THREE.Group();
  scene.add(globe);

  const R = 2.4;
  const N = Math.max(36, Math.min(60, photos.length * 3));
  const TILE = 0.62;

  // Ichki nozik karkas — hajm hissi uchun
  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(R * 0.97, 3),
    new THREE.MeshBasicMaterial({ color: 0xff7a2f, wireframe: true, transparent: true, opacity: 0.07 }),
  );
  globe.add(wire);

  // Har bir surat — bir marta yuklanib, yumaloq burchakli polaroid tekstura
  const blank = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
  const mats: InstanceType<Three["MeshBasicMaterial"]>[] = photos.map(() => blank);
  // Teksturalar navbatda: har kadrda bittadan chiziladi — sahifa "qotmaydi"
  const queue: { img: HTMLImageElement; i: number }[] = [];
  let pump = 0;
  // Har bir surat o'z proporsiyasida (kesilmasdan) — to'liq ko'rinadi
  const aspects: [number, number][] = photos.map(() => [1, 1]);
  const build = ({ img, i }: { img: HTMLImageElement; i: number }) => {
    const L = 320; // uzun tomon
    const a = img.width / img.height || 1;
    const W = Math.round(a >= 1 ? L : L * a);
    const H = Math.round(a >= 1 ? L / a : L);
    aspects[i] = a >= 1 ? [1, 1 / a] : [a, 1];
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const b = 9; // oq hoshiya
    const r = 22;
    g.beginPath();
    g.roundRect(0, 0, W, H, r);
    g.fillStyle = "#fbf8f2";
    g.fill();
    g.save();
    g.beginPath();
    g.roundRect(b, b, W - b * 2, H - b * 2, r - 7);
    g.clip();
    g.drawImage(img, b, b, W - b * 2, H - b * 2);
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
    mats[i] = m;
    tiles.forEach((t) => {
      if (t.userData.photo === i) t.material = m;
    });
  };
  const drain = () => {
    pump = 0;
    const job = queue.shift();
    if (job) build(job);
    if (queue.length) pump = requestAnimationFrame(drain);
  };
  photos.forEach((p, i) => {
    const img = new Image();
    img.decoding = "async";
    img.src = p.src;
    // decode() — rasm fon oqimida ochiladi, chizishda kutilmaydi
    img
      .decode()
      .then(() => {
        queue.push({ img, i });
        if (!pump) pump = requestAnimationFrame(drain);
      })
      .catch(() => {});
  });

  // Fibonachchi taqsimoti — sirt bo'ylab teng
  type Tile = InstanceType<Three["Mesh"]> & { userData: { photo: number; n: InstanceType<Three["Vector3"]>; s: number } };
  const geo = new THREE.PlaneGeometry(TILE, TILE);
  const tiles: Tile[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = golden * i;
    const n = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr);
    const photo = (i * 7) % photos.length;
    const m = new THREE.Mesh(geo, mats[photo] ?? blank) as unknown as Tile;
    m.position.copy(n).multiplyScalar(R);
    m.lookAt(n.clone().multiplyScalar(R * 2));
    m.userData = { photo, n, s: 1 };
    globe.add(m);
    tiles.push(m);
  }

  // O'lcham
  const size = () => {
    const w = box.clientWidth;
    const h = box.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    // Shar (kattalashgan suratlar bilan) har doim to'liq sig'sin:
    // tor ekranda gorizontal ko'rish burchagi kichik — kamera uzoqlashadi
    const vf = (camera.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    const fitR = R * 1.32;
    camera.position.z = Math.max(8.2, fitR / Math.sin(Math.min(vf, hf) / 2));
    camera.updateProjectionMatrix();
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(box);

  // Boshqaruv
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2(9, 9);
  let hoverDir: InstanceType<Three["Vector3"]> | null = null;
  let hovered = -1;
  let rotX = 0.25;
  let rotY = 0;
  let vx = 0;
  let vy = reduce ? 0 : 0.0025;
  let drag: { x: number; y: number; moved: number } | null = null;

  // Telefonda sichqoncha yo'q: lupa doim ekran markazida — shar aylanganda
  // markazga kelgan suratlar o'zi kattalashadi
  const touch = window.matchMedia("(hover: none)").matches;
  if (touch) ptr.set(0, 0);
  const toPtr = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    toPtr(e);
  };
  const onMove = (e: PointerEvent) => {
    toPtr(e);
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    vy = dx * 0.0045;
    vx = dy * 0.0035;
    rotY += vy;
    rotX = Math.max(-1.1, Math.min(1.1, rotX + vx));
  };
  const onUp = () => {
    if (drag && drag.moved < 6 && hovered >= 0) onPick(tiles[hovered]!.userData.photo);
    drag = null;
    if (touch) ptr.set(0, 0);
  };
  const onLeave = () => {
    if (touch) ptr.set(0, 0);
    else ptr.set(9, 9);
    drag = null;
  };
  box.addEventListener("pointerdown", onDown);
  box.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  box.addEventListener("pointerleave", onLeave);

  let inView = true;
  const io = new IntersectionObserver(([e]) => {
    inView = Boolean(e?.isIntersecting);
  });
  io.observe(box);

  const tmp = new THREE.Vector3();
  let lastCap = "";
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!inView || document.hidden) return;

    if (!drag) {
      // Inersiya, so'ng sekin o'z-o'zidan aylanish
      vx *= 0.94;
      vy = vy * 0.96 + (reduce || (hovered >= 0 && !touch) ? 0 : 0.0025) * 0.04;
      rotY += vy;
      rotX = Math.max(-1.1, Math.min(1.1, rotX + vx));
    }
    globe.rotation.set(rotX, rotY, 0);
    globe.updateMatrixWorld();

    // Lupa: kursor ostidagi nuqtaga yaqin suratlar kattalashadi
    hovered = -1;
    hoverDir = null;
    if (ptr.x < 2) {
      ray.setFromCamera(ptr, camera);
      const hit = ray.intersectObjects(tiles, false)[0];
      if (hit) {
        hovered = tiles.indexOf(hit.object as Tile);
        hoverDir = hit.point.clone().normalize();
      } else {
        const s = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), R), tmp);
        if (s) hoverDir = s.clone().normalize();
      }
    }
    for (const t of tiles) {
      let target = 1;
      if (hoverDir) {
        const world = tmp.copy(t.userData.n).applyQuaternion(globe.quaternion);
        const ang = world.angleTo(hoverDir);
        target = 1 + 1.25 * Math.exp(-((ang / 0.42) ** 2));
      }
      t.userData.s += (target - t.userData.s) * 0.18;
      const s = t.userData.s;
      const [ax, ay] = aspects[t.userData.photo] ?? [1, 1];
      t.scale.set(s * ax, s * ay, 1);
      t.position.copy(t.userData.n).multiplyScalar(R + (s - 1) * 0.35);
      t.renderOrder = Math.round(s * 10);
    }
    const c = hovered >= 0 ? photos[tiles[hovered]!.userData.photo]!.cap : "";
    if (c !== lastCap) {
      lastCap = c;
      setCap(c);
    }
    box.style.cursor = hovered >= 0 ? "zoom-in" : "";
    renderer.render(scene, camera);
  };
  loop();
  box.dataset.ready = "1";

  return () => {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(pump);
    queue.length = 0;
    ro.disconnect();
    io.disconnect();
    box.removeEventListener("pointerdown", onDown);
    box.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    box.removeEventListener("pointerleave", onLeave);
    geo.dispose();
    wire.geometry.dispose();
    for (const m of new Set(mats)) {
      m.map?.dispose();
      m.dispose();
    }
    renderer.dispose();
    renderer.domElement.remove();
  };
}
