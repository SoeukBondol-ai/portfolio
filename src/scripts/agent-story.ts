import * as THREE from "three";
import { SHAPES } from "./agent-story-shapes";

const FOV = 34;
const BASE_SIZE = 0.034;
// Per-stage resting rotation, so each shape is seen from its best angle.
const YAW = [-0.5, 0.2, 0.35, -0.42, 0];
const PITCH = [0.1, 0.18, 0.05, 0.16, 0.2];

const vertex = /* glsl */ `
attribute vec3 aP0; attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aP3; attribute vec3 aP4;
attribute vec3 aC0; attribute vec3 aC1; attribute vec3 aC2; attribute vec3 aC3; attribute vec3 aC4;
attribute vec3 aSeed;
uniform float uStage;
uniform float uTime;
uniform float uScale;
uniform float uSize;
varying vec3 vColor;

vec3 pickP(int i) { if (i == 0) return aP0; if (i == 1) return aP1; if (i == 2) return aP2; if (i == 3) return aP3; return aP4; }
vec3 pickC(int i) { if (i == 0) return aC0; if (i == 1) return aC1; if (i == 2) return aC2; if (i == 3) return aC3; return aC4; }

void main() {
  float s = clamp(uStage, 0.0, 4.0);
  int i = int(min(floor(s), 3.0));
  float local = s - float(i);
  // Staggered per point, so a morph ripples through the cloud instead of snapping.
  float t = smoothstep(0.0, 1.0, clamp((local - 0.18 - aSeed.x * 0.28) / 0.36, 0.0, 1.0));

  vec3 p = mix(pickP(i), pickP(i + 1), t);
  vec3 dir = normalize(vec3(sin(aSeed.z * 6.283), cos(aSeed.z * 12.1), sin(aSeed.x * 9.7)) + 0.0001);
  p += dir * sin(t * 3.14159) * (0.3 + aSeed.x * 0.45);
  p += 0.022 * vec3(
    sin(uTime * 0.9 + aSeed.z * 20.0),
    cos(uTime * 0.7 + aSeed.x * 17.0),
    sin(uTime * 0.8 + aSeed.y * 13.0));

  vColor = mix(pickC(i), pickC(i + 1), t);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.85 + 0.15 * sin(uTime * 2.2 + aSeed.z * 40.0);
  gl_PointSize = uSize * aSeed.y * twinkle * uScale / -mv.z;
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vColor, smoothstep(0.5, 0.3, d) * 0.92);
}
`;

export type StoryScene = {
  /** Draw one frame. stage runs 0..4; pointer is -1..1 on each axis. */
  frame(stage: number, time: number, pointer: { x: number; y: number }): void;
  resize(width: number, height: number): void;
};

export function mountStory(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, count: number): StoryScene {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = 7;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  SHAPES.forEach((make, k) => {
    const { pos, col } = make(count);
    geometry.setAttribute(`aP${k}`, new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute(`aC${k}`, new THREE.BufferAttribute(col, 3));
  });
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) seed.set([Math.random(), 0.65 + Math.random() * 0.7, Math.random()], i * 3);
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));

  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uStage: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1 },
      uSize: { value: BASE_SIZE },
    },
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  const lerpAt = (table: number[], s: number) => {
    const i = Math.min(Math.floor(s), table.length - 2);
    const t = THREE.MathUtils.smoothstep(s - i, 0.2, 0.8);
    return table[i] + (table[i + 1] - table[i]) * t;
  };

  return {
    frame(stage, time, pointer) {
      material.uniforms.uStage.value = stage;
      material.uniforms.uTime.value = time;
      group.rotation.y = lerpAt(YAW, stage) + Math.sin(time * 0.18) * 0.22 + pointer.x * 0.25;
      group.rotation.x = lerpAt(PITCH, stage) + pointer.y * 0.18;
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Keep the whole cloud in frame on tall, narrow cards.
      camera.position.z = width < height ? 7 * Math.min(1.8, 0.2 + height / width) : 7;
      camera.updateProjectionMatrix();
      material.uniforms.uScale.value =
        (height * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    },
  };
}
