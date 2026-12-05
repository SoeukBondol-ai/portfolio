// Ashima / Stefan Gustavson 3D simplex noise (MIT).
const simplex = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

export const coreVertex = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vObjNormal;
${simplex}

vec3 displace(vec3 p) {
  vec3 n = normalize(p);
  float t = uTime * 0.16;
  float d = snoise(n * 0.7 + vec3(t, t * 0.7, -t * 0.5)) * 0.85
          + snoise(n * 1.4 - vec3(t * 0.6)) * 0.15;
  float breathe = 1.0 + 0.025 * sin(uTime * 0.9);
  return n * (breathe + d * uAmp);
}

vec3 orthogonal(vec3 v) {
  return normalize(abs(v.x) > abs(v.z) ? vec3(-v.y, v.x, 0.0) : vec3(0.0, -v.z, v.y));
}

void main() {
  vec3 t = orthogonal(normal);
  vec3 b = normalize(cross(normal, t));
  float e = 0.004;
  vec3 p0 = displace(position);
  vec3 p1 = displace(position + t * e);
  vec3 p2 = displace(position + b * e);
  vec3 n = normalize(cross(p1 - p0, p2 - p0));
  vObjNormal = n;
  vNormal = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

// Colors are sRGB and written straight to the sRGB canvas.
export const coreFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vObjNormal;

vec3 palette(float x) {
  x = fract(x) * 4.0;
  vec3 c = mix(uC0, uC1, smoothstep(0.0, 1.0, x));
  c = mix(c, uC2, smoothstep(1.0, 2.0, x));
  c = mix(c, uC3, smoothstep(2.0, 3.0, x));
  return mix(c, uC0, smoothstep(3.0, 4.0, x));
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.2);

  vec3 o = vObjNormal;
  float sweep = atan(o.z, o.x) / 6.28318 + o.y * 0.35 + uTime * 0.035 + fresnel * 0.45;
  vec3 tint = palette(sweep);

  vec3 base = mix(vec3(0.985, 0.985, 1.0), tint, 0.1);
  vec3 col = mix(base, tint, smoothstep(0.0, 1.0, 0.12 + 0.8 * fresnel));

  vec3 L = normalize(vec3(-0.45, 0.8, 0.65));
  float diffuse = dot(N, L) * 0.5 + 0.5;
  col *= mix(0.9, 1.0, diffuse);

  vec3 H = normalize(L + V);
  col += pow(max(dot(N, H), 0.0), 28.0) * 0.22;
  col += fresnel * fresnel * 0.1;

  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}
`;

// Soft round points with per-point color, size (world units) and alpha.
// Alpha fades toward the canvas edge so nothing is cut off by the square.
export const glowVertex = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / -mv.z;
  float edge = length(gl_Position.xy / gl_Position.w);
  vColor = aColor;
  vAlpha = aAlpha * smoothstep(1.0, 0.75, edge);
}
`;

export const glowFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float halo = smoothstep(1.0, 0.0, d);
  float core = smoothstep(0.42, 0.28, d);
  float a = max(core, halo * halo * 0.55) * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor, a);
}
`;
