import * as THREE from "three";
import { coreFragment, coreVertex, glowFragment, glowVertex } from "./agent-core-shaders";

// Apple Intelligence-style pastels, as sRGB hex.
const PALETTE = [0x5ac8fa, 0x7d7aff, 0xff6ec7, 0xffb86b] as const;

// One row per tool the agent calls. Tilt is the orbit plane's Euler rotation.
const SATELLITES = [
  { label: "ocr()", radius: 1.55, size: 0.085, speed: 0.34, phase: 0.4, tilt: [0.42, 0, 0.18], color: 0 },
  { label: "retrieve()", radius: 1.8, size: 0.075, speed: -0.26, phase: 2.1, tilt: [-0.55, 0, 0.62], color: 1 },
  { label: "predict()", radius: 1.48, size: 0.07, speed: 0.42, phase: 3.6, tilt: [1.15, 0, -0.32], color: 2 },
  { label: "sql()", radius: 1.95, size: 0.095, speed: 0.21, phase: 5.0, tilt: [0.12, 0, -0.9], color: 3 },
  { label: "stream()", radius: 1.7, size: 0.08, speed: -0.31, phase: 1.2, tilt: [-1.05, 0, -0.12], color: 1 },
] as const;

// A message cycle: token travels core -> tool, the tool works, the reply travels back.
const CYCLE_SECONDS = 4.2;
const OUT_END = 0.3;
const WORK_END = 0.42;
const BACK_END = 0.72;
const TRAIL = 3;
const TRAIL_GAP = 0.016;

const FIELD_POINTS = 300;
const FOV = 30;
const MAX_TILT = 0.35;
const STILL_TIME = 2.0;

const srgb = (hex: number): [number, number, number] => [
  ((hex >> 16) & 255) / 255,
  ((hex >> 8) & 255) / 255,
  (hex & 255) / 255,
];
const easeInOut = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// Where a message is on its line: 0 at the core, 1 at the tool, null when idle.
function messageProgress(u: number): number | null {
  if (u < 0 || u >= BACK_END) return null;
  if (u < OUT_END) return easeInOut(u / OUT_END);
  if (u < WORK_END) return null;
  return 1 - easeInOut((u - WORK_END) / (BACK_END - WORK_END));
}

function glowPoints(count: number) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(count), 1));
  geometry.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(count), 1));
  const material = new THREE.ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    uniforms: { uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function mountAgentCore(root: HTMLElement, gl: WebGL2RenderingContext): void {
  const canvas = gl.canvas as HTMLCanvasElement;
  const hero = root.closest("section") ?? root;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = 8.6;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3f4, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-2, 3, 4);
  scene.add(sun);

  const tilt = new THREE.Group();
  const spin = new THREE.Group();
  tilt.add(spin);
  scene.add(tilt);

  const [c0, c1, c2, c3] = PALETTE.map((hex) => new THREE.Vector3(...srgb(hex)));
  const coreMaterial = new THREE.ShaderMaterial({
    vertexShader: coreVertex,
    fragmentShader: coreFragment,
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 0.12 },
      uC0: { value: c0 },
      uC1: { value: c1 },
      uC2: { value: c2 },
      uC3: { value: c3 },
    },
  });
  spin.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 64), coreMaterial));

  const ringMaterial = new THREE.LineBasicMaterial({
    color: 0x5c5f8f,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  const satelliteMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });
  const labels = document.createElement("div");
  labels.className = "tools";
  root.append(labels);
  const satelliteGeometry = new THREE.SphereGeometry(1, 32, 16);

  const satellites = SATELLITES.map((s, i) => {
    const orbit = new THREE.Quaternion().setFromEuler(new THREE.Euler(...s.tilt));
    const ringPoints = Array.from({ length: 129 }, (_, k) => {
      const a = (k / 128) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * s.radius, 0, Math.sin(a) * s.radius).applyQuaternion(orbit);
    });
    spin.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPoints), ringMaterial));

    const body = new THREE.Mesh(satelliteGeometry, satelliteMaterial);
    body.scale.setScalar(s.size);
    spin.add(body);

    const lineMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(PALETTE[s.color]),
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    });
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      lineMaterial,
    );
    line.frustumCulled = false;
    spin.add(line);

    const label = document.createElement("span");
    label.className = "tool";
    label.textContent = s.label;
    labels.append(label);

    return {
      ...s,
      orbit,
      body,
      line,
      lineMaterial,
      label,
      working: false,
      offset: (i / SATELLITES.length) * CYCLE_SECONDS,
    };
  });

  const tokens = glowPoints(SATELLITES.length * TRAIL);
  const tokenColor = tokens.geometry.getAttribute("aColor") as THREE.BufferAttribute;
  satellites.forEach((s, i) => {
    for (let k = 0; k < TRAIL; k++) tokenColor.setXYZ(i * TRAIL + k, ...srgb(PALETTE[s.color]));
  });
  spin.add(tokens);

  const field = glowPoints(FIELD_POINTS);
  {
    const pos = field.geometry.getAttribute("position") as THREE.BufferAttribute;
    const color = field.geometry.getAttribute("aColor") as THREE.BufferAttribute;
    const size = field.geometry.getAttribute("aSize") as THREE.BufferAttribute;
    const alpha = field.geometry.getAttribute("aAlpha") as THREE.BufferAttribute;
    const grey = new THREE.Vector3(...srgb(0x8e90b0));
    const v = new THREE.Vector3();
    for (let i = 0; i < FIELD_POINTS; i++) {
      v.randomDirection().multiplyScalar(2.05 + Math.random() * 0.7);
      pos.setXYZ(i, v.x, v.y, v.z);
      const tint = new THREE.Vector3(...srgb(PALETTE[i % PALETTE.length])).lerp(grey, 0.55);
      color.setXYZ(i, tint.x, tint.y, tint.z);
      size.setX(i, 0.03 + Math.random() * 0.03);
      alpha.setX(i, 0.18 + Math.random() * 0.3);
    }
  }
  spin.add(field);

  const pointer = { x: 0, y: 0 };
  const satPos = new THREE.Vector3();
  const start = new THREE.Vector3();
  const at = new THREE.Vector3();

  function update(time: number, dt: number) {
    coreMaterial.uniforms.uTime.value = time;

    const k = 1 - Math.pow(1 - 0.05, dt * 60);
    tilt.rotation.x += (pointer.y * MAX_TILT - tilt.rotation.x) * k;
    tilt.rotation.y += (pointer.x * MAX_TILT - tilt.rotation.y) * k;
    spin.rotation.y = time * 0.09;
    field.rotation.set(time * 0.012, time * 0.025, 0);

    const scroll = clamp01(-hero.getBoundingClientRect().top / Math.max(hero.clientHeight, 1));
    tilt.scale.setScalar(1 - 0.12 * scroll);
    root.style.opacity = String(1 - 0.55 * scroll);

    const tokenPos = tokens.geometry.getAttribute("position") as THREE.BufferAttribute;
    const tokenSize = tokens.geometry.getAttribute("aSize") as THREE.BufferAttribute;
    const tokenAlpha = tokens.geometry.getAttribute("aAlpha") as THREE.BufferAttribute;

    satellites.forEach((s, i) => {
      const angle = s.phase + time * s.speed;
      satPos.set(Math.cos(angle) * s.radius, 0, Math.sin(angle) * s.radius).applyQuaternion(s.orbit);
      start.copy(satPos).setLength(1.02);

      const u = ((time + s.offset) % CYCLE_SECONDS) / CYCLE_SECONDS;
      s.working = u >= OUT_END && u < WORK_END;
      const ping = s.working ? Math.sin((Math.PI * (u - OUT_END)) / (WORK_END - OUT_END)) : 0;
      s.body.position.copy(satPos);
      s.body.scale.setScalar(s.size * (1 + 0.35 * ping));

      const linePos = s.line.geometry.getAttribute("position") as THREE.BufferAttribute;
      linePos.setXYZ(0, start.x, start.y, start.z);
      linePos.setXYZ(1, satPos.x, satPos.y, satPos.z);
      linePos.needsUpdate = true;
      s.lineMaterial.opacity = u < BACK_END ? 0.26 : 0.1;

      for (let t = 0; t < TRAIL; t++) {
        const idx = i * TRAIL + t;
        const p = messageProgress(u - t * TRAIL_GAP);
        if (p === null) {
          tokenAlpha.setX(idx, 0);
          continue;
        }
        at.lerpVectors(start, satPos, p);
        tokenPos.setXYZ(idx, at.x, at.y, at.z);
        tokenSize.setX(idx, 0.26 * (1 - t * 0.3));
        tokenAlpha.setX(idx, 0.95 * (1 - t * 0.32));
      }
    });
    tokenPos.needsUpdate = true;
    tokenSize.needsUpdate = true;
    tokenAlpha.needsUpdate = true;
  }

  // Pins each tool's HTML label above its satellite; dims it while behind the core.
  const box = { width: 1, height: 1 };
  const projected = new THREE.Vector3();
  function placeLabels() {
    for (const s of satellites) {
      s.body.getWorldPosition(projected);
      const behind = projected.z < -0.3;
      projected.project(camera);
      const x = (projected.x * 0.5 + 0.5) * box.width;
      const y = (0.5 - projected.y * 0.5) * box.height;
      s.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, calc(-100% - 12px))`;
      s.label.classList.toggle("is-behind", behind);
      s.label.classList.toggle("is-active", s.working);
    }
  }

  function render() {
    renderer.render(scene, camera);
    placeLabels();
  }

  function resize(width: number, height: number) {
    box.width = width;
    box.height = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const scale = (height * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    (tokens.material as THREE.ShaderMaterial).uniforms.uScale.value = scale;
    (field.material as THREE.ShaderMaterial).uniforms.uScale.value = scale;
  }

  let time = STILL_TIME;
  let raf = 0;
  let last = 0;
  let onScreen = true;

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    time += dt;
    update(time, dt);
    render();
    raf = requestAnimationFrame(frame);
  };

  // Idempotent: runs the loop only while the canvas is on screen and the tab is visible.
  const sync = () => {
    const shouldRun = !reduced && onScreen && !document.hidden;
    if (shouldRun && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const drawStill = () => {
    update(time, 0);
    render();
  };

  new ResizeObserver(([entry]) => {
    resize(entry.contentRect.width, entry.contentRect.height);
    if (!raf) drawStill();
  }).observe(root);

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(root);

  document.addEventListener("visibilitychange", sync);

  if (!reduced) {
    addEventListener(
      "pointermove",
      (e) => {
        pointer.x = (e.clientX / innerWidth) * 2 - 1;
        pointer.y = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
  }

  resize(root.clientWidth, root.clientHeight);
  drawStill();
  requestAnimationFrame(() => root.classList.add("is-live"));
  sync();
}
