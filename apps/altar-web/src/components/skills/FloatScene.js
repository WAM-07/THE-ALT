"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// The project showcase's floating objects, in the look of ALTAR's 3D home scene (TokenScene): tokens, ALT's hexagon,
// rings, coins, speech bubbles and beads. One transparent canvas stands still behind the whole page and the objects
// pass through it as the page scrolls, each at its own depth. Decoration only: no numbers or names on the tokens, no
// clicks. Colours come from the page's own tokens. It pauses in hidden tabs, holds still for people who ask for
// reduced motion, and without WebGL the page simply goes without it.

/**
 * Where each object floats. `x`: -1 the left edge of the window, 1 the right. `y`: how far down, in window heights for
 * the first screen (`hero`) or as a share of the rest of the page. `size` in px. `deep` under 1 scrolls slower. The
 * ones near the edges keep to the margin beside the page's words, however narrow it is.
 */
const WIDE = [
  { kind: "hexagon", hero: true, x: 0.0, y: 0.3, size: 118, deep: 0.86 },
  { kind: "token", colour: "altar", hero: true, x: 0.9, y: 0.2, size: 118, deep: 1.12 },
  { kind: "ring", colour: "altera", hero: true, x: -0.93, y: 0.34, size: 84, deep: 0.9 },
  { kind: "bubble", colour: "altera", hero: true, x: 0.93, y: 0.66, size: 92, deep: 0.92 },
  { kind: "coin", colour: "alter", hero: true, x: 0.05, y: 0.76, size: 78, deep: 1.1 },
  { kind: "bead", colour: "altar", hero: true, x: -0.12, y: 0.16, size: 30, deep: 0.8 },
  { kind: "bead", colour: "altera", hero: true, x: 0.62, y: 0.13, size: 26, deep: 1.2 },
  { kind: "bead", colour: "alter", hero: true, x: -0.9, y: 0.82, size: 40, deep: 1.15 },
  { kind: "token", colour: "alter", x: -0.93, y: 0.12, size: 122, deep: 0.92 },
  { kind: "gem", colour: "altar", x: 0.94, y: 0.2, size: 84, deep: 1.1 },
  { kind: "coin", colour: "altar", x: 0.92, y: 0.42, size: 92, deep: 0.94 },
  { kind: "bubble", colour: "alter", x: -0.93, y: 0.44, size: 88, deep: 1.1 },
  { kind: "ring", colour: "altar", x: 0.55, y: 0.555, size: 70, deep: 1.05 },
  { kind: "token", colour: "altera", x: 0.94, y: 0.68, size: 116, deep: 1.08 },
  { kind: "hexagon", x: -0.94, y: 0.7, size: 96, deep: 0.9 },
  { kind: "bead", colour: "altera", x: 0.72, y: 0.74, size: 34, deep: 0.86 },
  { kind: "gem", colour: "altera", x: -0.92, y: 0.9, size: 74, deep: 1.05 },
  { kind: "ring", colour: "alter", x: 0.94, y: 0.92, size: 84, deep: 0.94 },
];
// On a phone the words fill the width, so a few small ones sit in the gaps the page leaves: `by` is the element marked
// data-float="...", `x` and `y` where in it (0 to 1), always inside the page's margins.
const NARROW = [
  { kind: "token", colour: "altar", by: "facts", x: 1, y: 0.4, size: 50, deep: 1 },
  { kind: "hexagon", by: "orbit", x: 0, y: 0.08, size: 46, deep: 1 },
  { kind: "bead", colour: "altera", by: "orbit", x: 1, y: 0.1, size: 16, deep: 1 },
  { kind: "bubble", colour: "altera", by: "orbit", x: 1, y: 0.95, size: 42, deep: 1 },
  { kind: "coin", colour: "alter", by: "film", x: 1, y: 0.5, size: 40, deep: 1 },
];

export default function FloatScene({ className = "" }) {
  const host = useRef(null);

  useEffect(() => {
    const el = host.current;
    const page = el?.parentElement;
    if (!page) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;opacity:0;transition:opacity 1.2s ease-out";
    el.appendChild(canvas);

    const pal = colours(el);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.75;
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-300, 600, 900);
    scene.add(key);

    // One unit is one CSS pixel on the plane the objects float in.
    const camera = new THREE.PerspectiveCamera(24, 1, 100, 8000);
    const make = kit(pal);
    const wrap = 1120; // --wrap in project.module.css
    let items = [];
    let narrow = null;
    let W = 1;
    let H = 1;
    let tall = 1;

    const layout = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      tall = page.offsetHeight;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.position.z = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.updateProjectionMatrix();
      if (narrow !== W < 900) {
        narrow = W < 900;
        for (const it of items) scene.remove(it.group);
        items = (narrow ? NARROW : WIDE).map((spec, i) => {
          const group = make(spec.kind, spec.colour);
          group.scale.setScalar(spec.size);
          scene.add(group);
          return { ...spec, group, seed: i * 1.9 };
        });
      }
      const margin = Math.max(18, (W - wrap) / 2);
      for (const it of items) {
        it.cx = (it.x * W) / 2;
        const edge = W / 2 - margin + it.size * 0.65 + 8;
        if (Math.abs(it.x) > 0.8) it.cx = Math.sign(it.x) * Math.max(Math.abs(it.cx), edge);
        if (!it.by) continue;
        const r = page.querySelector(`[data-float="${it.by}"]`)?.getBoundingClientRect();
        it.at = r ? r.top + window.scrollY + r.height * it.y : null;
        it.cx = (it.x - 0.5) * (W - 2 * margin - it.size);
      }
    };

    let mx = 0;
    let my = 0;
    let lx = 0;
    let ly = 0;
    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      mx = (e.clientX / W) * 2 - 1;
      my = (e.clientY / H) * 2 - 1;
    };

    const clock = new THREE.Clock();
    let t = 0;
    const draw = () => {
      if (!reduce) t += Math.min(clock.getDelta(), 1 / 20);
      lx += (mx - lx) * 0.05;
      ly += (my - ly) * 0.05;
      const first = Math.min(H, 900);
      for (const { group, by, at: spot, cx, hero, y, size, deep, seed } of items) {
        const at = by ? (spot ?? -9999) : hero ? y * first : first + y * (tall - first);
        const sway = by ? 0.35 : 1;
        const sy = hero ? at - window.scrollY * deep : H / 2 + (at - window.scrollY - H / 2) * deep;
        group.visible = sy > -size * 1.5 && sy < H + size * 1.5;
        if (!group.visible) continue;
        const near = (deep - 1) * 90;
        group.position.set(cx + lx * near + Math.cos(t * 0.5 + seed) * 6 * sway, H / 2 - sy - ly * near + Math.sin(t * 0.8 + seed) * 12 * sway, 0);
        group.rotation.set(Math.sin(t * 0.55 + seed) * 0.35 + ly * 0.25, Math.sin(t * 0.42 + seed * 2) * 0.75 + lx * 0.35, Math.sin(t * 0.36 + seed) * 0.22);
      }
      renderer.render(scene, camera);
    };

    const run = () => {
      clock.getDelta();
      renderer.setAnimationLoop(!reduce && !document.hidden ? draw : null);
    };
    const still = () => reduce && draw();
    const ro = new ResizeObserver(() => {
      layout();
      still();
    });
    ro.observe(page);
    window.addEventListener("resize", layout);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", still, { passive: true });
    document.addEventListener("visibilitychange", run);
    const onLost = (e) => {
      e.preventDefault();
      canvas.style.opacity = "0";
    };
    canvas.addEventListener("webglcontextlost", onLost);
    layout();
    draw();
    run();
    canvas.style.opacity = "1";

    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      renderer.setAnimationLoop(null);
      ro.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", still);
      document.removeEventListener("visibilitychange", run);
      make.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={host} className={className} aria-hidden="true" />;
}

/** The page's colours, read from the element so the theme around it applies. */
function colours(el) {
  const css = getComputedStyle(el);
  const get = (name, fallback) => new THREE.Color(css.getPropertyValue(name).trim() || fallback);
  return { alter: get("--alter", "#2152d9"), altar: get("--altar", "#128a50"), altera: get("--altera", "#d9561a"), paper: new THREE.Color("#ffffff") };
}

/** Makes the objects, about one unit across, sharing geometry between them. */
function kit(pal) {
  const trash = [];
  const keep = (x) => {
    trash.push(x);
    return x;
  };
  const once = {};
  const geo = (name, build) => (once[name] ??= keep(build()));
  const gloss = (color, more) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12, ...more }));
  const extrude = (shape, depth) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 4, curveSegments: 14 });
    g.center();
    return g;
  };
  const pearl = { metalness: 0.35, roughness: 0.2, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [180, 620] };
  const mesh = (g, m) => new THREE.Mesh(g, m);

  const KINDS = {
    // An identity token: a pearl slab with its art, and ALT's hexagon on the art.
    token(c) {
      const g = new THREE.Group();
      g.add(mesh(geo("slab", () => extrude(rounded(0.8, 1, 0.1), 0.03)), gloss(pal.paper, pearl)));
      const map = keep(art(c));
      const faceMat = gloss(pal.paper, { map, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
      const plate = geo("plate", () => flat(rounded(0.72, 0.92, 0.07), 0.72, 0.92));
      const front = mesh(plate, faceMat);
      front.position.z = 0.043;
      const back = mesh(plate, faceMat);
      back.position.z = -0.043;
      back.rotation.y = Math.PI;
      g.add(front, back);
      return g;
    },
    hexagon() {
      const g = new THREE.Group();
      const frame = geo("frame", () => {
        const s = hexagon(0.5);
        s.holes.push(hexagon(0.37));
        return extrude(s, 0.09);
      });
      g.add(mesh(frame, gloss(pal.alter, { metalness: 0.55, roughness: 0.18, iridescence: 0.5 })));
      const lens = keep(new THREE.MeshPhysicalMaterial({ color: pal.paper, transparent: true, opacity: 0.45, side: THREE.DoubleSide, roughness: 0.1, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 800], depthWrite: false }));
      g.add(mesh(geo("lens", () => new THREE.ShapeGeometry(hexagon(0.38))), lens));
      const bead = mesh(geo("ball", () => new THREE.SphereGeometry(0.5, 40, 28)), gloss(pal.alter));
      bead.scale.setScalar(0.2);
      g.add(bead);
      return g;
    },
    ring: (c) => mesh(geo("ring", () => new THREE.TorusGeometry(0.36, 0.13, 28, 72)), gloss(c, { iridescence: 0.4 })),
    bead: (c) => mesh(geo("ball", () => new THREE.SphereGeometry(0.5, 40, 28)), gloss(c)),
    gem: (c) => mesh(geo("gem", () => new THREE.IcosahedronGeometry(0.5, 0)), gloss(c, { flatShading: true, roughness: 0.12, metalness: 0.25 })),
    coin(c) {
      const g = new THREE.Group();
      const disc = mesh(geo("disc", () => new THREE.CylinderGeometry(0.5, 0.5, 0.1, 64)), gloss(c, { metalness: 0.4 }));
      disc.rotation.x = Math.PI / 2;
      const rim = geo("rim", () => new THREE.TorusGeometry(0.46, 0.035, 14, 72));
      const mark = geo("mark", () => {
        const s = hexagon(0.24);
        s.holes.push(hexagon(0.16));
        return extrude(s, 0.02);
      });
      const white = gloss(pal.paper, { metalness: 0.3 });
      g.add(disc);
      for (const side of [1, -1]) {
        const r = mesh(rim, white);
        r.position.z = 0.045 * side;
        const m = mesh(mark, white);
        m.position.z = 0.06 * side;
        g.add(r, m);
      }
      return g;
    },
    bubble(c) {
      const g = new THREE.Group();
      g.add(mesh(geo("bubble", () => extrude(speech(), 0.12)), gloss(c)));
      const white = gloss(pal.paper);
      for (const x of [-0.2, 0, 0.2]) {
        const dot = mesh(geo("ball", () => new THREE.SphereGeometry(0.5, 40, 28)), white);
        dot.scale.setScalar(0.11);
        dot.position.set(x, 0.07, 0.09);
        g.add(dot);
      }
      return g;
    },
  };
  const make = (kind, colour) => {
    const g = new THREE.Group();
    g.add(KINDS[kind](pal[colour] ?? pal.alter));
    return g;
  };
  make.dispose = () => trash.forEach((x) => x.dispose());
  return make;
}

function rounded(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function speech() {
  const s = new THREE.Shape();
  s.moveTo(-0.3, -0.22);
  s.lineTo(-0.34, -0.42);
  s.lineTo(-0.1, -0.24);
  s.lineTo(0.3, -0.24);
  s.quadraticCurveTo(0.48, -0.24, 0.48, -0.06);
  s.lineTo(0.48, 0.2);
  s.quadraticCurveTo(0.48, 0.38, 0.3, 0.38);
  s.lineTo(-0.3, 0.38);
  s.quadraticCurveTo(-0.48, 0.38, -0.48, 0.2);
  s.lineTo(-0.48, -0.04);
  s.quadraticCurveTo(-0.48, -0.2, -0.3, -0.22);
  return s;
}

function hexagon(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

/** A flat shape whose texture covers it from edge to edge. */
function flat(shape, w, h) {
  const g = new THREE.ShapeGeometry(shape, 10);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  return g;
}

/** Soft shapes in one colour, like the art ALTAR gives each token, with ALT's hexagon on top. */
function art(colour) {
  const c = document.createElement("canvas");
  c.width = 288;
  c.height = 368;
  const g = c.getContext("2d");
  const shade = (l) => `#${colour.clone().lerp(new THREE.Color(l > 0 ? "#ffffff" : "#000000"), Math.abs(l)).getHexString()}`;
  const grad = g.createLinearGradient(0, 0, 288, 368);
  grad.addColorStop(0, shade(0.75));
  grad.addColorStop(1, shade(0.25));
  g.fillStyle = grad;
  g.fillRect(0, 0, 288, 368);
  for (const [x, y, r, l] of [
    [70, 280, 130, 0],
    [230, 90, 84, 0.5],
    [210, 300, 64, -0.35],
  ]) {
    g.fillStyle = shade(l);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "#ffffff";
  g.lineWidth = 15;
  g.lineJoin = "round";
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    g[i ? "lineTo" : "moveTo"](144 + Math.cos(a) * 62, 184 + Math.sin(a) * 62);
  }
  g.closePath();
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
