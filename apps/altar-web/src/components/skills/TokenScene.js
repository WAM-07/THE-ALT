"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import AitArt from "../AitArt";

// The Skills design's home scene: the newest AI Identity Tokens as glossy cards on a ring around ALT's hexagon, with
// two orbits and a field of coloured dust. Real tokens only (each card is its AitArt, the AI's picture, name and token
// number); clicking one opens that AI. It follows the mouse, can be dragged round, spins on as the page scrolls
// (`progress`, 0 to 1), takes every colour from the theme's tokens, and pauses whenever it is off screen.

const CARD_W = 1.5;
const CARD_H = CARD_W * 1.25;
const RADIUS = 3.2;
const TEX_W = 512;
const TEX_H = 640;

const PLACEHOLDERS = ["altar", "alt:2", "alt:3", "alt:4", "alt:5", "alt:6"].map((seed, i) => ({
  key: `p${i}`,
  seed,
  name: i === 0 ? "Your AI here" : "A verified AI",
  sub: "Built in ALTER",
  tag: "AIT",
  number: null,
  image: null,
  handle: null,
}));

export default function TokenScene({ models, theme, progress, onSelect, onFail, className = "" }) {
  const host = useRef(null);
  const arts = useRef(null);
  const handlers = useRef({ onSelect, onFail });
  useEffect(() => {
    handlers.current = { onSelect, onFail };
  });

  const cards = useMemo(() => {
    if (!models?.length) return PLACEHOLDERS;
    const list = models.slice(0, 8).map((m) => ({
      key: m.id,
      seed: m.artSeed,
      name: m.name,
      sub: `by ${m.creatorName}`,
      tag: m.token ? `AIT #${m.token.tokenId}` : "AIT",
      number: m.token?.tokenId ?? null,
      image: m.image || null,
      handle: m.handle,
    }));
    // A ring needs a few tokens to read as one; with only a handful, the newest come round again.
    const out = [...list];
    for (let i = 0; out.length < 6; i++) out.push({ ...list[i % list.length], key: `${list[i % list.length].key}:${i}` });
    return out;
  }, [models]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      handlers.current.onFail?.();
      return;
    }
    let disposed = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1s cubic-bezier(.23,1,.32,1);touch-action:pan-y";
    el.appendChild(canvas);

    const pal = readColours();
    const dark = luminance(pal.canvas) < 0.35;
    const fonts = { display: cssVar("--font-bricolage") || "sans-serif", body: cssVar("--font-figtree") || "sans-serif" };

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = dark ? 0.55 : 0.4;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    scene.add(new THREE.AmbientLight(0xffffff, dark ? 0.7 : 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(4, 6, 9);
    scene.add(key);
    const glowLight = new THREE.PointLight(new THREE.Color(pal.accent), 2.4, 0, 0);
    glowLight.position.set(-4, -2, 4);
    scene.add(glowLight);

    const stage = new THREE.Group();
    scene.add(stage);
    const ring = new THREE.Group();
    ring.rotation.set(0.3, 0, -0.07);
    stage.add(ring);

    // The cards: an iridescent slab, the token's face in front and its number on the back.
    const outline = roundedRect(CARD_W, CARD_H, 0.13);
    const slabGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3, curveSegments: 10 });
    slabGeo.translate(0, 0, -0.02);
    const faceGeo = new THREE.ShapeGeometry(outline, 12);
    fitUVs(faceGeo, CARD_W, CARD_H);
    const slabMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(pal.surface), metalness: 0.7, roughness: 0.24, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [160, 640], clearcoat: 1, clearcoatRoughness: 0.2 });
    const pickable = [];
    const tokens = cards.map((card, i) => {
      const group = new THREE.Group();
      const angle = (i / cards.length) * Math.PI * 2;
      group.rotation.y = angle;
      const slab = new THREE.Mesh(slabGeo, slabMat);
      const frontMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(pal.surface), roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.15, emissive: 0xffffff, emissiveIntensity: 0 });
      const front = new THREE.Mesh(faceGeo, frontMat);
      front.position.z = 0.0345;
      const backMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(pal.accent), roughness: 0.3, metalness: 0.2, clearcoat: 1, iridescence: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
      const back = new THREE.Mesh(faceGeo, backMat);
      back.position.z = -0.0345;
      back.rotation.y = Math.PI;
      for (const mesh of [slab, front, back]) {
        mesh.userData.card = i;
        pickable.push(mesh);
      }
      group.add(slab, front, back);
      ring.add(group);
      return { group, frontMat, backMat, angle, scale: 1 };
    });

    // ALT's hexagon at the centre: a polished frame in the accent colour around an iridescent lens, with a soft halo.
    const frameShape = hexagon(1.02);
    frameShape.holes.push(hexagon(0.8));
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4 });
    frameGeo.center();
    const hex = new THREE.Group();
    hex.add(new THREE.Mesh(frameGeo, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(pal.accent), metalness: 1, roughness: 0.2, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: 0.08 })));
    const lens = new THREE.Mesh(
      new THREE.ShapeGeometry(hexagon(0.8)),
      new THREE.MeshPhysicalMaterial({ color: new THREE.Color(pal.surface), metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.55, side: THREE.DoubleSide, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 800], envMapIntensity: 1.5, depthWrite: false }),
    );
    hex.add(lens);
    const hexWrap = new THREE.Group();
    hexWrap.add(hex);
    stage.add(hexWrap);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial(pal.accent, dark ? 0.7 : 0.5), transparent: true, depthWrite: false, blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending }));
    halo.scale.set(6.5, 6.5, 1);
    halo.position.z = -1.2;
    stage.add(halo);

    // Two orbits, each with a bead running round it.
    const orbitMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.ink), transparent: true, opacity: dark ? 0.28 : 0.2 });
    const orbits = [
      [1.45, 1.05, 0.35, pal.b2, 0.9],
      [1.95, -0.6, 1.1, pal.b3, -0.6],
    ].map(([r, rx, rz, colour, speed]) => {
      const o = new THREE.Group();
      o.rotation.set(rx, 0, rz);
      o.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 200), orbitMat));
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colour), roughness: 0.2, clearcoat: 1 }));
      o.add(bead);
      stage.add(o);
      return { r, bead, speed };
    });

    // Dust in the theme's bright colours.
    const count = window.innerWidth < 700 ? 420 : 900;
    const positions = new Float32Array(count * 3);
    const colours = new Float32Array(count * 3);
    const choices = [pal.accent, pal.b1, pal.b2, pal.b3, pal.b4].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      const r = 3.8 + Math.random() * 7;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.55, r * Math.sin(phi) * Math.sin(theta)], i * 3);
      const c = choices[i % choices.length];
      colours.set([c.r, c.g, c.b], i * 3);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    dustGeo.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.07, map: radial("#ffffff", 1), vertexColors: true, transparent: true, depthWrite: false, opacity: 0.9 }));
    stage.add(dust);

    // Layout: the ring sits right of the words on wide screens (cropped a little by the edge, so it feels bigger
    // than the page), and centred on phones.
    let dist = 14;
    let restX = 0;
    const layout = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const reach = RADIUS + CARD_W / 2;
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const wide = w >= 1024;
      const halfW = wide ? reach * 1.95 : reach * 1.02;
      dist = Math.max(10, halfW / (tan * camera.aspect));
      restX = wide ? halfW - reach - 0.35 : 0;
      camera.updateProjectionMatrix();
      if (reduce) draw();
    };

    // Pointer: the whole scene leans towards the mouse; a card under it grows and the ring slows; drag to spin.
    let mx = 0;
    let my = 0;
    let hovered = -1;
    let dragging = false;
    let dragFrom = 0;
    let moved = 0;
    let spinBy = 0;
    let fling = 0;
    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pick = (e) => {
      const r = canvas.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(pickable, false)[0];
      return hit ? hit.object.userData.card : -1;
    };
    const onWindowMove = (e) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onMove = (e) => {
      if (dragging) {
        const dx = e.clientX - dragFrom;
        dragFrom = e.clientX;
        moved += Math.abs(dx);
        fling = dx * 0.006;
        spinBy += fling;
      }
      if (e.pointerType === "mouse") {
        hovered = pick(e);
        canvas.style.cursor = dragging ? "grabbing" : hovered >= 0 && cards[hovered].handle ? "pointer" : "grab";
      }
    };
    const onDown = (e) => {
      dragging = true;
      dragFrom = e.clientX;
      moved = 0;
      fling = 0;
    };
    const onUp = () => {
      dragging = false;
    };
    const onClick = (e) => {
      if (moved > 6) return;
      const i = pick(e);
      if (i >= 0 && cards[i].handle) handlers.current.onSelect?.(cards[i]);
    };
    const onLeave = () => {
      hovered = -1;
      dragging = false;
    };
    window.addEventListener("pointermove", onWindowMove, { passive: true });
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    const clock = new THREE.Clock();
    let t = 0;
    let spin = 0;
    const draw = () => {
      const dt = Math.min(clock.getDelta(), 1 / 20);
      const p = reduce ? 0 : (progress?.current ?? 0);
      if (!reduce) {
        t += dt;
        if (!dragging) {
          spinBy += fling;
          fling *= 0.94;
        }
        spin += dt * (hovered >= 0 ? 0.035 : 0.16);
      }
      ring.rotation.y = spin + spinBy + p * Math.PI * 1.2;
      stage.rotation.y += (mx * 0.2 - stage.rotation.y) * 0.05;
      stage.rotation.x += (my * 0.1 - stage.rotation.x) * 0.05;
      // As the words leave (wide screens), the ring glides to the middle and comes closer.
      stage.position.x = restX * (1 - p * 0.9);
      stage.position.y = p * 0.9;
      const r = RADIUS * (1 + p * 0.4);
      tokens.forEach((tok, i) => {
        tok.group.position.set(Math.sin(tok.angle) * r, Math.sin(t * 0.8 + i * 1.7) * 0.12, Math.cos(tok.angle) * r);
        tok.scale += ((hovered === i ? 1.08 : 1) - tok.scale) * 0.12;
        tok.group.scale.setScalar(tok.scale);
      });
      hex.rotation.z = t * 0.35;
      hexWrap.rotation.y = Math.sin(t * 0.5) * 0.55;
      hexWrap.rotation.x = Math.cos(t * 0.4) * 0.25;
      for (const o of orbits) o.bead.position.set(Math.cos(t * o.speed) * o.r, Math.sin(t * o.speed) * o.r, 0);
      dust.rotation.y = t * 0.02;
      camera.position.set(0, 1.6 + p * 0.6, dist - p * 2);
      camera.lookAt(0, p * 0.5, 0);
      renderer.render(scene, camera);
    };

    // Only run while the scene is on screen and the tab is visible.
    let visible = true;
    const run = () => renderer.setAnimationLoop(!disposed && !reduce && visible && !document.hidden ? draw : null);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", run);
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    layout();
    run();
    // A lost GPU context (not our own clean-up below) falls back to the plain hero.
    const onLost = (e) => {
      e.preventDefault();
      if (!disposed) handlers.current.onFail?.();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    // The faces: drawn once on a 2D canvas from the token's own art, picture and name.
    const svgs = arts.current ? [...arts.current.querySelectorAll("svg")] : [];
    const show = () => {
      if (!disposed) canvas.style.opacity = "1";
    };
    const fallback = setTimeout(show, 2500);
    (async () => {
      await Promise.all([document.fonts.load(`800 40px ${fonts.display}`), document.fonts.load(`500 24px ${fonts.body}`)]).catch(() => {});
      await Promise.all(
        cards.map(async (card, i) => {
          const [art, picture] = await Promise.all([svgImage(svgs[i]), card.image ? loadImage(card.image).catch(() => null) : null]);
          if (disposed) return;
          const tok = tokens[i];
          const face = texture(drawFront(card, art, picture, pal, fonts), renderer);
          Object.assign(tok.frontMat, { map: face, emissiveMap: face, emissiveIntensity: dark ? 0.4 : 0.22 });
          tok.frontMat.color.set(0xffffff);
          tok.frontMat.needsUpdate = true;
          const back = texture(drawBack(card, i, pal, fonts), renderer);
          Object.assign(tok.backMat, { map: back, emissiveMap: back, emissiveIntensity: 0.25 });
          tok.backMat.color.set(0xffffff);
          tok.backMat.needsUpdate = true;
        }),
      );
      show();
      if (reduce) draw();
    })();

    return () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      clearTimeout(fallback);
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("pointermove", onWindowMove);
      window.removeEventListener("pointerup", onUp);
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          m.map?.dispose();
          m.emissiveMap?.dispose();
          m.dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [cards, theme, progress]);

  return (
    <div ref={host} className={className} aria-hidden="true">
      {/* The same artwork as everywhere else on ALTAR, rendered off screen and copied onto the cards. */}
      <div ref={arts} className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
        {cards.map((c) => (
          <AitArt key={c.key} seed={c.seed} grain={false} motion="none" className="h-24 w-24" />
        ))}
      </div>
    </div>
  );
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** The theme's colours as rgb() strings (a 1px canvas turns any CSS colour into one). */
function readColours() {
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  probe.canvas.width = probe.canvas.height = 1;
  const get = (name, fallback) => {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = fallback;
    probe.fillStyle = cssVar(name) || fallback;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };
  return {
    canvas: get("--canvas", "#f3f1ec"),
    surface: get("--surface", "#ffffff"),
    ink: get("--ink", "#131613"),
    ink3: get("--ink-3", "#8a8e86"),
    accent: get("--accent", "#3ddc84"),
    accentInk: get("--accent-ink", "#06210f"),
    b1: get("--b1", "#4ae68e"),
    b2: get("--b2", "#ffb5ea"),
    b3: get("--b3", "#7aa9ff"),
    b4: get("--b4", "#ffd04a"),
  };
}

function luminance(rgb) {
  const [r, g, b] = rgb.match(/\d+/g).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function roundedRect(w, h, r) {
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

function hexagon(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

/** ShapeGeometry's UVs are its coordinates; stretch them over 0..1 so a texture covers the card. */
function fitUVs(geo, w, h) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  uv.needsUpdate = true;
}

function radial(colour, alpha) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function texture(canvas, renderer) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function svgImage(svg) {
  if (!svg) return null;
  const copy = svg.cloneNode(true);
  copy.setAttribute("width", "512");
  copy.setAttribute("height", "512");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  try {
    return await loadImage(url);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function round(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function clip(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function drawFront(card, art, picture, pal, fonts) {
  const draw = (withPicture) => {
    const c = document.createElement("canvas");
    c.width = TEX_W;
    c.height = TEX_H;
    const g = c.getContext("2d");
    round(g, 0, 0, TEX_W, TEX_H, 40);
    g.fillStyle = pal.surface;
    g.fill();
    const pad = 20;
    const side = TEX_W - pad * 2;
    g.save();
    round(g, pad, pad, side, side, 28);
    g.clip();
    if (art) g.drawImage(art, pad, pad, side, side);
    else {
      g.fillStyle = pal.b1;
      g.fillRect(pad, pad, side, side);
    }
    const sheen = g.createLinearGradient(0, pad, 0, pad + side);
    sheen.addColorStop(0, "rgba(255,255,255,0.2)");
    sheen.addColorStop(0.45, "rgba(255,255,255,0)");
    g.fillStyle = sheen;
    g.fillRect(pad, pad, side, side);
    g.restore();
    if (card.tag) {
      g.font = `700 22px ${fonts.body}`;
      const w = g.measureText(card.tag).width + 28;
      round(g, pad + 16, pad + 16, w, 40, 12);
      g.fillStyle = "rgba(0,0,0,0.42)";
      g.fill();
      g.fillStyle = "#ffffff";
      g.textBaseline = "middle";
      g.fillText(card.tag, pad + 30, pad + 37);
    }
    if (withPicture && picture) {
      const r = 46;
      const cx = pad + 20 + r;
      const cy = pad + side - 20 - r;
      g.beginPath();
      g.arc(cx, cy, r + 5, 0, Math.PI * 2);
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.fill();
      g.save();
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.clip();
      const s = Math.min(picture.width, picture.height);
      g.drawImage(picture, (picture.width - s) / 2, (picture.height - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2);
      g.restore();
    }
    g.textBaseline = "alphabetic";
    g.fillStyle = pal.ink;
    g.font = `800 44px ${fonts.display}`;
    if ("fontStretch" in g) g.fontStretch = "condensed";
    g.fillText(clip(g, card.name, side - 12), pad + 6, pad + side + 58);
    if ("fontStretch" in g) g.fontStretch = "normal";
    g.fillStyle = pal.ink3;
    g.font = `500 25px ${fonts.body}`;
    g.fillText(clip(g, card.sub, side - 12), pad + 6, pad + side + 96);
    return c;
  };
  const c = draw(true);
  // A picture from another site without CORS would taint the canvas and break WebGL; draw the card without it.
  try {
    c.getContext("2d").getImageData(0, 0, 1, 1);
    return c;
  } catch {
    return draw(false);
  }
}

function drawBack(card, i, pal, fonts) {
  const c = document.createElement("canvas");
  c.width = TEX_W;
  c.height = TEX_H;
  const g = c.getContext("2d");
  round(g, 0, 0, TEX_W, TEX_H, 40);
  const grad = g.createLinearGradient(0, 0, TEX_W, TEX_H);
  grad.addColorStop(0, pal.accent);
  grad.addColorStop(1, [pal.b2, pal.b3, pal.b4, pal.b1][i % 4]);
  g.fillStyle = grad;
  g.fill();
  const cx = TEX_W / 2;
  const cy = TEX_H / 2 - 40;
  const hex = (r) => {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 2 + (k * Math.PI) / 3;
      g[k ? "lineTo" : "moveTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
  };
  g.strokeStyle = pal.accentInk;
  g.globalAlpha = 0.35;
  g.lineWidth = 6;
  hex(165);
  g.stroke();
  g.lineWidth = 2;
  hex(132);
  g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = pal.accentInk;
  g.textAlign = "center";
  g.font = `800 ${card.number != null && String(card.number).length > 3 ? 72 : 96}px ${fonts.display}`;
  g.fillText(card.number != null ? `#${card.number}` : "AIT", cx, cy + 34);
  g.font = `600 26px ${fonts.body}`;
  g.globalAlpha = 0.8;
  g.fillText("AI Identity Token", cx, TEX_H - 74);
  return c;
}
