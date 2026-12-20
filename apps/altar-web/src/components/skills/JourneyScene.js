"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// The /project page's opening scene: ALT's hexagon at the centre, ALTER, ALTAR and ALTERA orbiting it as glass
// worlds with their logos, and streams of light running between the core and each world (one account, one AI
// identity, everywhere). It leans toward the pointer, and as the page scrolls (`progress`, 0 to 1) the camera
// rises through it. Clicking a world calls onSelect(kind). Without WebGL, onFail() is called and the page shows
// its still backdrop instead.

const WORLDS = [
  { kind: "alter", name: "ALTER", colour: "#2152D9", glow: "#5B86F0", r: 3.1, speed: 0.16, tilt: 0.38, phase: 0.4, size: 0.62 },
  { kind: "altar", name: "ALTAR", colour: "#128A50", glow: "#3DDC84", r: 4.3, speed: 0.11, tilt: -0.22, phase: 2.5, size: 0.7 },
  { kind: "altera", name: "ALTERA", colour: "#E8601A", glow: "#FF8A4C", r: 5.4, speed: 0.085, tilt: 0.16, phase: 4.4, size: 0.66 },
];

const A = `<path d="M32 71 L50 31 L68 71" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
const LOGOS = {
  alter: `<rect x="11" y="11" width="78" height="78" rx="24" fill="none" stroke="#7FA2FF" stroke-width="7"/>${A}<path d="M50 54.5 Q51.1 59.9 56.5 61 Q51.1 62.1 50 67.5 Q48.9 62.1 43.5 61 Q48.9 59.9 50 54.5 Z" fill="#fff"/>`,
  altar: `<circle cx="50" cy="50" r="42" fill="none" stroke="#3DDC84" stroke-width="7"/><circle cx="50" cy="50" r="35" fill="none" stroke="#3DDC84" stroke-width="2"/>${A}<path d="M50 55 L56 62 L50 69 L44 62 Z" fill="#fff"/>`,
  altera: `<path d="M20.56 34 A34 34 0 0 0 20.56 68 M79.44 34 A34 34 0 0 1 79.44 68" fill="none" stroke="#FF8A4C" stroke-width="7" stroke-linecap="round"/><path d="M13.96 25.75 A44 44 0 0 0 13.96 76.25 M86.04 25.75 A44 44 0 0 1 86.04 76.25" fill="none" stroke="#FF8A4C" stroke-width="5.5" stroke-linecap="round"/>${A}<circle cx="44.5" cy="64" r="2.6" fill="#fff"/><circle cx="50" cy="64" r="2.6" fill="#fff"/><circle cx="55.5" cy="64" r="2.6" fill="#fff"/>`,
};

export default function JourneyScene({ progress, onSelect, onFail, className = "" }) {
  const host = useRef(null);
  const handlers = useRef({ onSelect, onFail });
  useEffect(() => {
    handlers.current = { onSelect, onFail };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const narrow = window.matchMedia("(max-width: 700px)").matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      handlers.current.onFail?.();
      return;
    }
    let disposed = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.2s cubic-bezier(.23,1,.32,1);touch-action:pan-y";
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.5;
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(5, 8, 10);
    scene.add(key);
    const coreLight = new THREE.PointLight(0x5b86f0, 30, 18, 1.6);
    scene.add(coreLight);

    const stage = new THREE.Group();
    stage.rotation.x = 0.42;
    scene.add(stage);

    // The core: ALT's hexagon in polished metal, a glass lens inside and its sapphire dot glowing at the centre.
    const core = new THREE.Group();
    stage.add(core);
    const frameShape = hexagon(1.25);
    frameShape.holes.push(hexagon(0.98));
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 });
    frameGeo.center();
    const frame = new THREE.Mesh(frameGeo, new THREE.MeshPhysicalMaterial({ color: 0xe9ecf5, metalness: 1, roughness: 0.18, clearcoat: 1, iridescence: 0.5, iridescenceIOR: 1.6 }));
    core.add(frame);
    const lens = new THREE.Mesh(
      new THREE.ShapeGeometry(hexagon(0.98)),
      new THREE.MeshPhysicalMaterial({ color: 0x0e1525, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.55, iridescence: 1, iridescenceIOR: 2, side: THREE.DoubleSide }),
    );
    core.add(lens);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 32), new THREE.MeshBasicMaterial({ color: 0x8fb0ff }));
    core.add(dot);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial("#5B86F0"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
    halo.scale.setScalar(5.5);
    stage.add(halo);

    // The worlds: glass spheres on tilted orbits, each with its logo and a soft light of its own colour.
    const pickable = [];
    const worlds = WORLDS.map((w, i) => {
      const orbit = new THREE.Group();
      orbit.rotation.z = w.tilt;
      stage.add(orbit);
      const ringPts = [];
      for (let k = 0; k <= 160; k++) ringPts.push(new THREE.Vector3(Math.cos((k / 160) * Math.PI * 2) * w.r, 0, Math.sin((k / 160) * Math.PI * 2) * w.r));
      const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: w.glow, transparent: true, opacity: 0.22 }));
      orbit.add(ring);
      const body = new THREE.Group();
      orbit.add(body);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(w.size, 48, 48),
        new THREE.MeshPhysicalMaterial({ color: w.colour, metalness: 0.1, roughness: 0.12, clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.7, emissive: w.colour, emissiveIntensity: 0.35 }),
      );
      sphere.userData.world = i;
      body.add(sphere);
      pickable.push(sphere);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial(w.glow), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
      glow.scale.setScalar(w.size * 5);
      body.add(glow);
      const logo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
      logo.scale.setScalar(w.size * 1.25);
      logo.renderOrder = 2;
      body.add(logo);
      const light = new THREE.PointLight(w.glow, 6, 6, 1.8);
      body.add(light);
      return { ...w, orbit, body, sphere, logo, glow, scale: 1 };
    });

    // Streams: sparks running from the core to each world and back (the one account and one AI identity).
    const STREAM = narrow ? 26 : 44;
    const streamGeo = new THREE.BufferGeometry();
    const streamPos = new Float32Array(WORLDS.length * STREAM * 3);
    const streamCol = new Float32Array(WORLDS.length * STREAM * 3);
    WORLDS.forEach((w, i) => {
      const c = new THREE.Color(w.glow);
      for (let k = 0; k < STREAM; k++) streamCol.set([c.r, c.g, c.b], (i * STREAM + k) * 3);
    });
    streamGeo.setAttribute("position", new THREE.BufferAttribute(streamPos, 3));
    streamGeo.setAttribute("color", new THREE.BufferAttribute(streamCol, 3));
    const streams = new THREE.Points(streamGeo, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, map: radial("#ffffff"), alphaTest: 0.01 }));
    scene.add(streams);

    // Dust: a slow field of points in the four colours of the ecosystem.
    const DUST = narrow ? 600 : 1400;
    const dustPos = new Float32Array(DUST * 3);
    const dustCol = new Float32Array(DUST * 3);
    const tints = ["#5B86F0", "#3DDC84", "#FF8A4C", "#E9ECF5", "#E9ECF5"].map((h) => new THREE.Color(h));
    for (let k = 0; k < DUST; k++) {
      const rr = 3 + Math.random() * 22;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      dustPos.set([rr * Math.sin(ph) * Math.cos(th), rr * Math.cos(ph) * 0.55, rr * Math.sin(ph) * Math.sin(th)], k * 3);
      const c = tints[k % tints.length];
      dustCol.set([c.r, c.g, c.b], k * 3);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, map: radial("#ffffff"), alphaTest: 0.01 }));
    scene.add(dust);

    // Pointer: the scene leans toward it; a world under it grows; a click picks it.
    const pointer = new THREE.Vector2(0, 0);
    const lean = new THREE.Vector2(0, 0);
    const ray = new THREE.Raycaster();
    let hovered = -1;
    let inside = false;
    const toNdc = (e) => {
      const r = canvas.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      inside = e.clientY >= r.top && e.clientY <= r.bottom;
    };
    const pick = () => {
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(pickable, false)[0];
      return hit ? hit.object.userData.world : -1;
    };
    const onWindowMove = (e) => toNdc(e);
    const onClick = (e) => {
      toNdc(e);
      const i = pick();
      if (i >= 0) handlers.current.onSelect?.(WORLDS[i].kind);
    };
    window.addEventListener("pointermove", onWindowMove, { passive: true });
    canvas.addEventListener("click", onClick);

    let lift = 0;
    let width = 1;
    let height = 1;
    const layout = () => {
      width = el.clientWidth || 1;
      height = el.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Keep the outer orbit in view on a phone held upright.
      camera.fov = camera.aspect < 0.8 ? 58 : camera.aspect < 1.2 ? 46 : 36;
      // On a phone the words sit in the lower half: the scene rises into the upper half.
      lift = camera.aspect < 0.8 ? 3.2 : camera.aspect < 1.2 ? 1.2 : 0;
      camera.updateProjectionMatrix();
    };

    const curve = new THREE.QuadraticBezierCurve3();
    const tmp = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const clock = new THREE.Clock();
    const draw = () => {
      const t = reduce ? 6 : clock.getElapsedTime();
      const p = progress?.current ?? 0;
      lean.lerp(pointer, 0.05);
      stage.rotation.y = t * 0.05 + lean.x * 0.35 + p * 1.4;
      stage.rotation.x = 0.42 + lean.y * -0.12 + p * 0.5;
      core.rotation.z = t * 0.25;
      core.rotation.y = Math.sin(t * 0.6) * 0.5;
      dot.scale.setScalar(1 + Math.sin(t * 2.2) * 0.12);
      halo.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.15;

      if (inside && !reduce) {
        const i = pick();
        if (i !== hovered) {
          hovered = i;
          canvas.style.cursor = i >= 0 ? "pointer" : "";
        }
      }
      stage.updateMatrixWorld();
      worlds.forEach((w, i) => {
        const a = w.phase + t * w.speed;
        w.body.position.set(Math.cos(a) * w.r, Math.sin(t * 0.9 + i) * 0.08, Math.sin(a) * w.r);
        w.sphere.rotation.y = t * 0.4;
        // The logo floats just in front of the sphere, on the side facing the camera.
        w.logo.position.copy(w.body.worldToLocal(toCam.copy(camera.position))).normalize().multiplyScalar(w.size * 1.08);
        w.scale += ((hovered === i ? 1.25 : 1) - w.scale) * 0.1;
        w.body.scale.setScalar(w.scale);
        // A stream from the core to the world, bowed upward, its sparks running out and back.
        w.body.getWorldPosition(tmp);
        curve.v0.set(0, 0, 0).applyMatrix4(stage.matrixWorld);
        curve.v2.copy(tmp);
        curve.v1.copy(curve.v0).add(curve.v2).multiplyScalar(0.5).add(new THREE.Vector3(0, 1.4 + i * 0.3, 0));
        for (let k = 0; k < STREAM; k++) {
          const u = (k / STREAM + t * (0.12 + i * 0.03)) % 1;
          const s = k % 2 ? u : 1 - u;
          curve.getPoint(s, tmp);
          streamPos.set([tmp.x, tmp.y, tmp.z], (i * STREAM + k) * 3);
        }
      });
      streamGeo.attributes.position.needsUpdate = true;
      dust.rotation.y = t * 0.012;
      camera.position.set(0, 2.2 + p * 7, 13.5 - p * 4);
      camera.lookAt(0, p * 1.5 - lift, 0);
      renderer.render(scene, camera);
    };

    let visible = true;
    const run = () => renderer.setAnimationLoop(!disposed && !reduce && visible && !document.hidden ? draw : null);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", run);
    const ro = new ResizeObserver(() => {
      layout();
      if (reduce) draw();
    });
    ro.observe(el);
    layout();
    run();
    const onLost = (e) => {
      e.preventDefault();
      if (!disposed) handlers.current.onFail?.();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    // The logos, drawn once from their SVGs.
    (async () => {
      await Promise.all(
        worlds.map(async (w) => {
          const img = await svgImage(LOGOS[w.kind]);
          if (!img || disposed) return;
          const c = document.createElement("canvas");
          c.width = c.height = 256;
          c.getContext("2d").drawImage(img, 0, 0, 256, 256);
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          w.logo.material.map = tex;
          w.logo.material.opacity = 1;
          w.logo.material.needsUpdate = true;
        }),
      );
      if (disposed) return;
      canvas.style.opacity = "1";
      if (reduce) draw();
    })();

    return () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onWindowMove);
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", run);
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          m.map?.dispose();
          m.dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [progress]);

  return <div ref={host} className={className} aria-hidden="true" />;
}

function hexagon(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function radial(colour) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, colour);
  grad.addColorStop(0.35, colour + "88");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function svgImage(markup) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">${markup}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}
