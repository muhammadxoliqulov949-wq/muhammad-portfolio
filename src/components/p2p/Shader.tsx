"use client";

import { useEffect, useRef } from "react";

/**
 * Shader — hero ortidagi jonli "suyuq" to'q sariq maydon (xom WebGL, kutubxonasiz).
 * Sichqonchaga ergashadi, `intensity` bilan yonadi (hero qurilish bosqichiga bog'langan).
 * Rang `--c-accent`dan o'qiladi — skin yoki tema almashsa nur ham rangini o'zgartiradi.
 * Shaffof chiqaradi — dark va light temada ham ishlaydi.
 * Ekrandan chiqqanda / tab yashirinida to'xtaydi; reduced-motion'da bitta kadr.
 */
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform float k;uniform vec3 ac;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;
  vec2 p=uv;p.x*=asp;vec2 mm=m;mm.x*=asp;
  vec2 q=vec2(fbm(p*1.4+t*.06),fbm(p*1.4-t*.05+4.3));
  float f=fbm(p*2.+q*2.2+t*.04);
  float d=length(p-mm);
  float blob=smoothstep(.85,.0,d+(f-.5)*.7);
  float veil=smoothstep(.5,1.,f)*.55;
  float field=clamp(blob*.95+veil,0.,.9);
  vec3 c1=ac;vec3 c2=mix(ac,vec3(1.),.32);vec3 c3=ac*.5;
  vec3 col=mix(c3,mix(c1,c2,smoothstep(.35,.85,q.y)),smoothstep(.05,.45,field));
  float a=field*k*(.9+.1*h(gl_FragCoord.xy+fract(t)));
  gl_FragColor=vec4(col*a,a);
}`;

export default function Shader({ intensity }: { intensity: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(intensity);
  useEffect(() => {
    target.current = intensity;
  }, [intensity]);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!canvas || !gl) return;

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "r");
    const uT = gl.getUniformLocation(prog, "t");
    const uM = gl.getUniformLocation(prog, "m");
    const uK = gl.getUniformLocation(prog, "k");
    const uA = gl.getUniformLocation(prog, "ac");

    // Urg'u rangi CSS'dan: #rrggbb yoki rgb(...) → 0..1
    const accent = [1, 0.35, 0.14];
    const tint = [...accent];
    const readAccent = () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--c-accent").trim();
      const hex = /^#([0-9a-f]{6})$/i.exec(v);
      const rgb = /rgba?\(([^)]+)\)/i.exec(v);
      const c = hex
        ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16) / 255)
        : rgb
          ? rgb[1].split(/[ ,/]+/).slice(0, 3).map((n) => Number(n) / 255)
          : null;
      if (c && c.every((n) => Number.isFinite(n))) accent.splice(0, 3, ...c);
      kick();
    };

    const SCALE = 0.5; // gradient — yarim o'lcham yetarli, GPU tejaladi
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * SCALE));
      canvas.height = Math.max(1, Math.round(height * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const mouse = { x: 0.72, y: 0.55 };
    const smooth = { x: 0.72, y: 0.55 };
    const onMove = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - b.left) / b.width;
      mouse.y = 1 - (e.clientY - b.top) / b.height;
    };
    window.addEventListener("pointermove", onMove);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let k = 0;
    let visible = true;
    let raf = 0;
    const t0 = performance.now();

    const frame = () => {
      raf = 0;
      // Sichqonchasiz qurilmada blob o'zi sekin aylanib yuradi.
      const t = (performance.now() - t0) / 1000;
      const idle = !window.matchMedia("(pointer: fine)").matches;
      const tx = idle ? 0.6 + Math.cos(t * 0.25) * 0.25 : mouse.x;
      const ty = idle ? 0.5 + Math.sin(t * 0.31) * 0.25 : mouse.y;
      smooth.x += (tx - smooth.x) * 0.06;
      smooth.y += (ty - smooth.y) * 0.06;
      k += (target.current - k) * 0.04;
      for (let i = 0; i < 3; i++) tint[i] += (accent[i] - tint[i]) * (reduce ? 1 : 0.05);
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uT, t);
      gl.uniform2f(uM, smooth.x, smooth.y);
      gl.uniform1f(uK, reduce ? target.current : k);
      gl.uniform3f(uA, tint[0], tint[1], tint[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", kick);
    window.addEventListener("p2p:skin", readAccent);
    window.addEventListener("themechange", readAccent);
    readAccent();
    kick();
    // reduced-motion: intensivlik o'zgarsa bitta kadr qayta chiziladi
    const poll = reduce ? window.setInterval(kick, 500) : 0;

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(poll);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", kick);
      window.removeEventListener("p2p:skin", readAccent);
      window.removeEventListener("themechange", readAccent);
    };
  }, []);

  return <canvas ref={ref} className="bh__shader" aria-hidden />;
}
