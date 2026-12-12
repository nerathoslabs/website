/**
 * The plate: deep space computed in the browser and printed as a halftone. A plate may carry one cloud.
 *
 * Up to three passes. Gas and dust are marched through a noise volume at quarter resolution. The cloud,
 * where there is one, is marched on its own, also at quarter resolution. The print pass turns both into
 * the dots of a single screen at 45 degrees, at full resolution; a star is one dot of that screen.
 */

type Pair = readonly [number, number];
type Triple = readonly [number, number, number];

/**
 * Positions are fractions of the plate, measured from its top-left corner.
 * Sizes are measured against the plate's mean side, the square root of its width times its height,
 * so the gas and the cloud keep their share of the plate whatever its proportions.
 */
export type PlateSettings = {
  /** Offsets the noise. Two plates with different seeds never show the same space. */
  seed: number;
  /** What the gas forms: a nebula of two lobes around a hot core, or a band that crosses the whole plate. */
  kind: "nebula" | "band";
  /** Centre of the gas. */
  core: Pair;
  /** Used instead of `core` on a portrait plate. */
  coreTall?: Pair;
  /** Rotation of the gas, in radians, anticlockwise. */
  angle: number;
  /** Reach of the gas along and across its axis. */
  extent: Pair;
  /** Brightness of the gas. */
  gain: number;
  /** Strength of the dark dust lane, from 0 to 1. */
  dust: number;
  /** Star density: a floor, and how much the gas adds to it. */
  stars: Pair;
  /** Seconds of drift already behind the gas when the plate starts: it picks the moment the plate opens on. */
  lead?: number;
  /** The cloud, if the plate has one: its centre x, the y of its base, and its size. A short, wide plate caps the size by its height. */
  cloud?: Triple;
  /** Used instead of `cloud` on a portrait plate. */
  cloudTall?: Triple;
};

/** A box in CSS pixels, measured from the top-left corner of the plate: left, top, right, bottom. */
export type Box = readonly [number, number, number, number];

export type Plate = {
  /**
   * Call when the canvas, or anything set in front of it, changes size or place.
   * `quiet` lists up to two boxes holding text: the largest stars keep out of them,
   * so that none can sit beside a word like a stray full stop.
   */
  layout(quiet?: readonly Box[]): void;
  setPaused(paused: boolean): void;
  /** A plate that is off screen stops drawing. */
  setVisible(visible: boolean): void;
  destroy(): void;
};

/** The entrance: space prints over 2.4 s, and a cloud arrives between 1.6 s and 2.5 s. */
const ENTRANCE = { reveal: 2.4, cloudFrom: 1.6, cloudFor: 0.9 };
/** Side of the two noise volumes, in voxels. The shaders assume the same number. */
const N = 64;
/** A plate whose shorter side is under `below` prints with a finer screen. */
const CELLS = [
  { below: 420, cell: 3 },
  { below: 760, cell: 4 },
] as const;
const CELL = 5;

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const NOISE = `
vec3 hash33(vec3 p) {
  uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u);
  q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u);
  return -1.0 + 2.0 * vec3(q) * (1.0 / 4294967295.0);
}
float gnoise(vec3 x, float freq) {
  vec3 p = floor(x), w = fract(x);
  vec3 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  float va = dot(hash33(mod(p, freq)), w);
  float vb = dot(hash33(mod(p + vec3(1, 0, 0), freq)), w - vec3(1, 0, 0));
  float vc = dot(hash33(mod(p + vec3(0, 1, 0), freq)), w - vec3(0, 1, 0));
  float vd = dot(hash33(mod(p + vec3(1, 1, 0), freq)), w - vec3(1, 1, 0));
  float ve = dot(hash33(mod(p + vec3(0, 0, 1), freq)), w - vec3(0, 0, 1));
  float vf = dot(hash33(mod(p + vec3(1, 0, 1), freq)), w - vec3(1, 0, 1));
  float vg = dot(hash33(mod(p + vec3(0, 1, 1), freq)), w - vec3(0, 1, 1));
  float vh = dot(hash33(mod(p + vec3(1, 1, 1), freq)), w - vec3(1, 1, 1));
  return mix(mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y), mix(mix(ve, vf, u.x), mix(vg, vh, u.x), u.y), u.z);
}
float worley(vec3 uv, float freq) {
  vec3 id = floor(uv), p = fract(uv);
  float md = 1e4;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 off = vec3(float(x), float(y), float(z));
    vec3 h = hash33(mod(id + off, vec3(freq))) * 0.5 + 0.5;
    vec3 d = p - (h + off);
    md = min(md, dot(d, d));
  }
  return 1.0 - md;
}`;

/** Volume for clouds and dust. R: Perlin-Worley (bodies). G, B, A: Worley at rising frequency (billows). */
const GEN_CLOUD = `#version 300 es
precision highp float;
uniform float uZ;
out vec4 o;
${NOISE}
void main() {
  vec3 p = vec3(gl_FragCoord.xy / ${N}.0, uZ);
  float pf = 0.0, amp = 1.0, fr = 4.0;
  for (int i = 0; i < 4; i++) { pf += amp * gnoise(p * fr, fr); fr *= 2.0; amp *= 0.555; }
  float billow = clamp(abs(pf), 0.0, 1.0);
  float g = worley(p * 4.0, 4.0) * 0.625 + worley(p * 8.0, 8.0) * 0.25 + worley(p * 16.0, 16.0) * 0.125;
  float b = worley(p * 8.0, 8.0) * 0.625 + worley(p * 16.0, 16.0) * 0.25 + worley(p * 32.0, 32.0) * 0.125;
  float a = worley(p * 16.0, 16.0) * 0.625 + worley(p * 32.0, 32.0) * 0.375;
  o = vec4(g + billow * (1.0 - g), g, b, a);
}`;

/**
 * Volume for gas. R: smooth turbulence. G: ridges (filaments). B: cells (cavities). A: finer turbulence.
 * LO and HI are the 1st and 99th percentiles of each channel, measured once: stretching every channel
 * to the full range lets the thresholds in the space shader read as fractions.
 */
const GEN_GAS = `#version 300 es
precision highp float;
uniform float uZ;
out vec4 o;
const vec4 LO = vec4(26.0, 27.0, 36.0, 20.0) / 255.0;
const vec4 HI = vec4(233.0, 217.0, 250.0, 233.0) / 255.0;
${NOISE}
vec2 fbm(vec3 p, float fr, int oct) {
  float pf = 0.0, rf = 0.0, amp = 1.0, norm = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= oct) break;
    float g = gnoise(p * fr, fr);
    pf += amp * g;
    float r = 1.0 - abs(g) * 2.4;
    rf += amp * r * r;
    norm += amp; fr *= 2.0; amp *= 0.5;
  }
  return vec2(pf, rf) / norm;
}
void main() {
  vec3 p = vec3(gl_FragCoord.xy / ${N}.0, uZ);
  vec2 a = fbm(p, 4.0, 4);
  vec2 b = fbm(p + vec3(0.5, 0.25, 0.75), 8.0, 3);
  vec4 v = vec4(0.5 + a.x * 1.4, a.y, worley(p * 4.0, 4.0), 0.5 + b.x * 1.4);
  o = (v - LO) / (HI - LO);
}`;

const LIB = `
float sat(float x) { return clamp(x, 0.0, 1.0); }
float remap(float x, float a, float b, float c, float d) { return c + (x - a) / (b - a) * (d - c); }
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec4 sm(sampler3D t, vec3 p) {
  vec3 u = p * ${N}.0 + 0.5;
  vec3 i = floor(u), f = fract(u);
  f = f * f * (3.0 - 2.0 * f);
  return texture(t, (i + f - 0.5) / ${N}.0);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

/** Output: R gas light, G light of the hot core, B what the dust lets through, A star density. */
const SPACE = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise, uGas;
uniform vec2 uRes, uSpan, uCore, uExt;
uniform float uTime, uSeed, uKind, uGain, uDust, uAngle;
out vec4 o;
${LIB}
void main() {
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  /* Centred coordinates, y up, in mean sides of the plate. */
  vec2 xy = vec2(uv.x - 0.5, 0.5 - uv.y) * uSpan;
  vec2 c = vec2(uCore.x - 0.5, 0.5 - uCore.y) * uSpan;
  /* Along and across the axis of the gas. */
  vec2 al = rot(xy - c, -uAngle);
  vec2 u = al / uExt;
  bool band = uKind > 0.5;
  float env, core, laneD;
  if (band) {
    /* A band that never ends along its axis, brighter around its core, with a wavering lane of dust along it. */
    env = exp(-u.y * u.y) * (0.34 + 0.66 * exp(-u.x * u.x));
    core = exp(-u.y * u.y * 3.5) * exp(-u.x * u.x * 1.6);
    laneD = (u.y - 0.05 + 0.26 * sin(u.x * 2.6 + uSeed) + 0.12 * sin(u.x * 6.1 + uSeed * 2.0)) / 0.26;
  } else {
    /* Two lobes of gas, a hot core in the larger one, and a lane of dust across it. */
    vec2 u2 = u - vec2(-0.95, 0.45);
    env = max(exp(-dot(u, u)), 0.72 * exp(-dot(u2, u2) * 3.2));
    core = exp(-dot(u, u) * 4.5);
    laneD = (u.y + 0.30 + 0.22 * sin(u.x * 2.2 + uSeed)) / 0.22;
  }
  float lane = exp(-laneD * laneD);
  vec3 so = vec3(uSeed * 0.173, uSeed * 0.291, uSeed * 0.117);
  vec2 drift = vec2(uTime * 0.0040, uTime * 0.0015);
  float L = 0.0, H = 0.0, T = 1.0, TD = 1.0, G = 0.0;
  float jit = ign(gl_FragCoord.xy);
  const int STEPS = 24;
  float dz = 1.0 / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float z = (float(i) + jit) * dz;
    float par = 1.0 + 0.22 * z;
    /* The band stretches its gas and its dust along its own axis. */
    vec2 gxy = band ? al * par * vec2(0.5055, 0.8425) : xy * par * 0.728;
    vec2 dxy = band ? al * par * vec2(0.3415, 1.0045) : xy * par * 0.42;
    vec3 q = vec3(gxy, z * 0.26) + so;
    q.xy += drift * (1.25 - 0.7 * z);
    float zc = exp(-(z - 0.56) * (z - 0.56) / 0.085);
    vec4 wn = texture(uGas, q * 0.46 + vec3(0.31, 0.72, 0.13));
    vec3 qw = q + (vec3(wn.r, wn.a, wn.g) - 0.5) * (band ? 0.22 : 0.44);
    vec4 n1 = sm(uGas, qw);
    vec4 n2 = texture(uGas, qw * 2.7 + vec3(0.5, 0.2, 0.8));
    float body = n1.r * 0.66 + n2.r * 0.34;
    float fil = n1.g * 0.6 + n2.g * 0.4;
    float inFront = 1.0 - smoothstep(0.22, 0.56, z);

    vec3 dq = vec3(dxy, z * 0.5) + so.zxy + vec3(drift * 0.8, 0.0);
    vec4 dn = sm(uNoise, dq);
    vec4 dn2 = texture(uNoise, dq * 2.9 + vec3(0.37, 0.11, 0.59));
    float pw = remap(dn.r, dn.g * 0.625 + dn.b * 0.25 + dn.a * 0.125 - 1.0, 1.0, 0.0, 1.0) * 0.72
             + remap(dn2.r, dn2.g * 0.625 + dn2.b * 0.25 + dn2.a * 0.125 - 1.0, 1.0, 0.0, 1.0) * 0.28;

    float g, glow, hot, dust;
    if (band) {
      g = sat((body + env * 0.42 - 0.70) / 0.26) * mix(0.45, 1.0, smoothstep(0.22, 0.62, fil));
      glow = 0.12 + 0.55 * core;
      hot = core * 0.5 * smoothstep(0.30, 0.75, fil);
      dust = sat((pw - mix(0.95, 0.85, lane * uDust)) / 0.04) * inFront;
    } else {
      g = sat((body + env * zc * 0.46 - 0.74) / 0.20) * mix(0.16, 1.0, smoothstep(0.25, 0.70, fil));
      g *= 1.0 - 0.75 * smoothstep(0.80, 0.94, n1.b) * (1.0 - core);
      glow = 0.14 + 1.45 * core * zc;
      hot = core * (0.25 + 0.75 * smoothstep(0.25, 0.70, fil));
      dust = sat((pw - mix(0.955, 0.865, lane * inFront * uDust)) / 0.04);
    }

    L += T * g * glow * uGain * dz * 3.4;
    H += T * g * hot * uGain * dz * 3.4;
    G += g * dz;
    float ab = exp(-dust * 34.0 * dz);
    T *= ab * exp(-g * 0.9 * dz);
    TD *= ab;
  }
  o = vec4(1.0 - exp(-L * 1.5), 1.0 - exp(-H * 1.7), TD, band ? sat(env * (0.45 + 1.5 * G)) : sat(env * 0.60 + G * 0.8));
}`;

/** One cumulus, marched inside its own bounds. Output: R opacity, G brightness. */
const CLOUD = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec2 uRes;
uniform vec3 uCloud;
uniform float uAspect, uTime, uSeed;
out vec4 o;
const vec3 SUN = vec3(-0.4993, 0.7789, 0.3795);
${LIB}
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
/* A wide body on a flat base under a broad top of five domes, the tallest near the middle. */
float body(vec3 p) {
  float d = length(p - vec3(-0.10, 0.10, 0.0)) - 0.82;
  d = smin(d, length(p - vec3(-0.95, -0.05, 0.08)) - 0.62, 0.28);
  d = smin(d, length(p - vec3(-1.62, -0.22, 0.0)) - 0.34, 0.24);
  d = smin(d, length(p - vec3(0.90, 0.00, -0.06)) - 0.70, 0.28);
  d = smin(d, length(p - vec3(1.62, -0.20, 0.05)) - 0.36, 0.24);
  d = smin(d, length(p - vec3(-0.60, 0.85, 0.05)) - 0.58, 0.18);
  d = smin(d, length(p - vec3(0.22, 1.00, -0.05)) - 0.62, 0.18);
  d = smin(d, length(p - vec3(1.00, 0.80, 0.05)) - 0.52, 0.18);
  d = smin(d, length(p - vec3(-1.25, 0.42, 0.10)) - 0.44, 0.18);
  d = smin(d, length(p - vec3(1.52, 0.38, 0.0)) - 0.40, 0.18);
  return d;
}
/* The surface is pushed out by round cells, which is what gives a cumulus its cauliflower top. */
float density(vec3 p, bool fine) {
  float sd = body(p);
  if (sd > 0.45 || p.y < -0.50) return 0.0;
  float low = smoothstep(-0.50, -0.10, p.y);
  vec3 q = p * 0.36 + vec3(uSeed * 0.173, uSeed * 0.291, uSeed * 0.117) + vec3(uTime * 0.0060, uTime * 0.0020, 0.0);
  vec4 n = sm(uNoise, q);
  sd -= (sat((n.g - 0.55) / 0.37) - 0.35) * 0.42 * mix(0.2, 1.0, low);
  if (fine) sd -= (n.b - 0.70) * 0.08 * low;
  return sat(-sd / 0.08) * smoothstep(-0.47, -0.39, p.y);
}
void main() {
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  vec2 l = vec2((uv.x - uCloud.x) * uAspect, uCloud.y - uv.y) / uCloud.z;
  vec3 rd = normalize(vec3(0.0, 0.30, -1.0));
  vec3 ro = vec3(l, 0.0) - rd * 4.0;
  vec3 oc = ro - vec3(0.0, 0.45, 0.0);
  float b = dot(oc, rd), cc = dot(oc, oc) - 2.45 * 2.45, disc = b * b - cc;
  if (disc < 0.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float sq = sqrt(disc), t = -b - sq, tEnd = -b + sq;
  const float dt = 0.055;
  t += ign(gl_FragCoord.xy) * dt;
  float T = 1.0, L = 0.0;
  for (int i = 0; i < 92; i++) {
    if (t > tEnd || T < 0.02) break;
    vec3 p = ro + rd * t;
    float d = density(p, true);
    if (d > 0.0) {
      float od = density(p + SUN * 0.06, true) * 0.16;
      od += density(p + SUN * 0.16, false) * 0.19;
      od += density(p + SUN * 0.34, false) * 0.23;
      od += density(p + SUN * 0.62, false) * 0.29;
      od += density(p + SUN * 1.05, false) * 0.42;
      float sun = max(exp(-od * 1.9), 0.36 * exp(-od * 0.40));
      float amb = mix(0.10, 0.24, sat((p.y + 0.45) / 2.0));
      float lum = (amb + (1.0 - amb) * sun) * mix(0.50, 1.0, smoothstep(-0.46, 0.75, p.y));
      float a = 1.0 - exp(-d * 11.0 * dt);
      L += T * a * lum;
      T *= 1.0 - a;
    }
    t += dt;
  }
  float alpha = 1.0 - T;
  o = vec4(alpha, alpha > 0.002 ? L / alpha : 0.0, 0.0, 1.0);
}`;

/** The print. Indigo for faint gas and faint stars, lavender for hot gas and bright stars, lime for the cloud. */
const PRINT = `#version 300 es
precision highp float;
uniform sampler2D uSpace, uObj;
uniform vec2 uSize, uDev, uStar;
uniform vec4 uQuiet[2];
uniform float uDpr, uCell, uReveal, uObjA, uTime, uSeed;
out vec4 o;
const vec3 CARBON = vec3(0.051, 0.055, 0.071);
const vec3 INDIGO = vec3(0.204, 0.235, 0.529);
const vec3 LAVENDER = vec3(0.647, 0.686, 0.910);
const vec3 LIME = vec3(0.851, 0.898, 0.553);
const float ANG = 0.7853982;
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n) * (1.0 / 4294967295.0);
}
vec2 at(vec2 p) { return vec2(p.x / uSize.x, 1.0 - p.y / uSize.y); }
float gasTone(float l) { return 0.97 * pow(smoothstep(0.02, 0.60, l), 0.9); }
float hotTone(float h) { return 0.95 * pow(smoothstep(0.22, 0.92, h), 1.15); }
float limeTone(float lum) { return 0.34 + 0.66 * smoothstep(0.05, 0.85, lum); }
/* One dot: its area is the tone. Past half coverage it swells so that neighbours join. */
float ink(float area, float dist, float aa) {
  if (area <= 0.003) return 0.0;
  float a = sat(area);
  float r = uCell * sqrt(a / 3.14159265) * (1.0 + 0.32 * smoothstep(0.55, 1.0, a));
  return 1.0 - smoothstep(r - aa, r + aa, dist);
}
/* The entrance: the print spreads diagonally from the top, and every dot grows from nothing. */
float reveal(vec2 c) {
  if (uReveal >= 1.0) return 1.0;
  float d = dot(c / uSize, vec2(0.22, 0.78));
  float x = sat((uReveal * 1.42 - d) / 0.42);
  return 1.0 - pow(1.0 - x, 3.0);
}
/* 0 inside a quiet box or within a few cells of it, 1 elsewhere. The margin is wider at the sides, where a star would read as a bullet or a full stop. */
float clearOf(vec2 p) {
  float k = 1.0;
  for (int i = 0; i < 2; i++) {
    vec2 d = max(uQuiet[i].xy - p, p - uQuiet[i].zw) / (uCell * vec2(6.0, 2.5));
    k *= step(1.0, max(d.x, d.y));
  }
  return k;
}
void main() {
  float aa = 0.7 / uDpr;
  vec2 px = vec2(gl_FragCoord.x, uDev.y - gl_FragCoord.y) / uDpr;
  vec2 q = rot(px, ANG) / uCell;
  vec2 id = floor(q);
  vec2 ctr = rot((id + 0.5) * uCell, -ANG);
  float dist = length(q - id - 0.5) * uCell;
  float rv = reveal(ctr);

  vec4 s = texture(uSpace, at(ctr));
  float indigoA = gasTone(s.r);
  float lavA = hotTone(s.g);

  /* Stars: some cells light up, more of them where there is gas and none behind the dust. A few twinkle. */
  vec2 so = floor(vec2(uSeed * 97.0, uSeed * 61.0));
  vec2 sid = id + so;
  float h1 = hash21(sid), h2 = hash21(sid + vec2(37.0, 11.0)), h3 = hash21(sid + vec2(5.0, 83.0));
  float on = smoothstep(0.0, 0.035, uStar.x + uStar.y * s.a - h1) * smoothstep(0.2, 0.75, s.b);
  float tw = h3 > 0.62 ? 1.0 + 0.6 * sin(uTime * (0.6 + 2.0 * h1) + h2 * 60.0) : 1.0;
  float starI = on * step(h2, 0.5) * mix(0.04, 0.16, h2 * 2.0);
  float starL = on * step(0.5, h2) * (0.012 + 0.40 * pow((h2 - 0.5) * 2.0, 3.0)) * tw;
  indigoA = max(indigoA, starI);
  lavA = max(lavA, starL);

  /* A few bright stars, larger than one cell. */
  float big = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 nid = id + vec2(float(i), float(j));
    float hb = hash21(nid + so + vec2(91.0, 53.0));
    if (hb < 0.0006) {
      vec2 nc = rot((nid + 0.5) * uCell, -ANG);
      vec4 ns = texture(uSpace, at(nc));
      float r = uCell * mix(0.62, 1.12, fract(hb * 16661.0));
      big = max(big, (1.0 - smoothstep(r - aa, r + aa, length(px - nc))) * smoothstep(0.3, 0.8, ns.b) * reveal(nc) * clearOf(nc));
    }
  }

  /* The cloud hides the space behind it. */
  vec4 ob = texture(uObj, at(ctr));
  float a = smoothstep(0.02, 0.70, ob.r) * uObjA;
  float limeA = a * limeTone(ob.g);
  indigoA *= 1.0 - a;
  lavA *= 1.0 - a;
  big *= 1.0 - smoothstep(0.05, 0.4, a);

  vec3 col = CARBON;
  col = mix(col, INDIGO, ink(indigoA * rv, dist, aa));
  col = mix(col, LAVENDER, max(ink(lavA * rv, dist, aa), big));
  col = mix(col, LIME, ink(limeA * rv, dist, aa));
  o = vec4(col, 1.0);
}`;

type Uniforms<Name extends string> = Record<Name, WebGLUniformLocation | null>;
type Target = { texture: WebGLTexture; framebuffer: WebGLFramebuffer };

/** Compiles and links without waiting for the result, so the page never stalls on it. */
function build(gl: WebGL2RenderingContext, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

/** Resolves once every program has finished linking: true if all of them linked. */
async function linked(gl: WebGL2RenderingContext, programs: WebGLProgram[]): Promise<boolean> {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel) {
    const pending = () => programs.some((p) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR));
    while (!gl.isContextLost() && pending()) await new Promise((next) => setTimeout(next, 16));
  }
  if (gl.isContextLost()) return false;
  const failed = programs.filter((p) => !gl.getProgramParameter(p, gl.LINK_STATUS));
  if (process.env.NODE_ENV !== "production") for (const p of failed) console.error(gl.getProgramInfoLog(p));
  return failed.length === 0;
}

function locate<Name extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly Name[]) {
  const out = {} as Uniforms<Name>;
  for (const name of names) out[name] = gl.getUniformLocation(program, name);
  return out;
}

/** Fills a tileable noise volume by drawing it one slice at a time. */
function volume(gl: WebGL2RenderingContext, generator: WebGLProgram): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, N, N, N);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
  const framebuffer = gl.createFramebuffer();
  const slice = gl.getUniformLocation(generator, "uZ");
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.viewport(0, 0, N, N);
  gl.useProgram(generator);
  for (let z = 0; z < N; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, z);
    gl.uniform1f(slice, (z + 0.5) / N);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(framebuffer);
  return texture;
}

function target(gl: WebGL2RenderingContext): Target {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  return { texture, framebuffer: gl.createFramebuffer() };
}

const expoOut = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-9 * x));

/**
 * Starts the plate on a canvas. Resolves with null where the browser cannot draw it well enough:
 * no WebGL2, or WebGL2 only through a software renderer, which would turn the drift into a slideshow.
 */
export async function createPlate(
  canvas: HTMLCanvasElement,
  settings: PlateSettings,
  options: { entrance: boolean },
): Promise<Plate | null> {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!context || context.isContextLost()) return null;
  const gl: WebGL2RenderingContext = context;
  /* Until the first frame the canvas shows the bare ground, not the black of an empty buffer. */
  gl.clearColor(0.051, 0.055, 0.071, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  const programs = {
    genCloud: build(gl, GEN_CLOUD),
    genGas: build(gl, GEN_GAS),
    space: build(gl, SPACE),
    /* A plate without a cloud never compiles the cloud's shader. */
    cloud: settings.cloud ? build(gl, CLOUD) : null,
    print: build(gl, PRINT),
  };
  const built = Object.values(programs).filter((program) => program !== null);
  if (!(await linked(gl, built))) {
    for (const program of built) gl.deleteProgram(program);
    return null;
  }

  const vertexArray = gl.createVertexArray();
  gl.bindVertexArray(vertexArray);
  const noise = volume(gl, programs.genCloud);
  const gas = volume(gl, programs.genGas);
  gl.deleteProgram(programs.genCloud);
  gl.deleteProgram(programs.genGas);

  const us = locate(gl, programs.space, ["uNoise", "uGas", "uRes", "uSpan", "uCore", "uExt", "uTime", "uSeed", "uKind", "uGain", "uDust", "uAngle"]);
  const uc = programs.cloud && locate(gl, programs.cloud, ["uNoise", "uRes", "uCloud", "uAspect", "uTime", "uSeed"]);
  const up = locate(gl, programs.print, ["uSpace", "uObj", "uSize", "uDev", "uStar", "uQuiet", "uDpr", "uCell", "uReveal", "uObjA", "uTime", "uSeed"]);
  const spaceTarget = target(gl);
  const cloudTarget = target(gl);

  /** Size of the plate in CSS pixels, and of the two quarter-resolution fields. */
  let width = 1;
  let height = 1;
  let fieldWidth = 0;
  let fieldHeight = 0;
  /** Two boxes for the print pass. An unused one is turned inside out, so that nothing falls in it. */
  const quietBoxes = new Float32Array([1e6, 1e6, -1e6, -1e6, 1e6, 1e6, -1e6, -1e6]);
  /** Plate time of the last space and cloud passes; negative forces a new one. */
  let spaceAt = -1;
  let cloudAt = -1;

  let paused = false;
  let visible = true;
  let destroyed = false;
  let arriving = options.entrance;
  let frame = 0;
  let clock = 0;
  let last = 0;
  let drawnAt = -Infinity;
  /** Smoothed time between frames. A device that cannot keep up gets a slower cloud. */
  let frameMs = 16;

  function layout(quiet: readonly Box[] = []) {
    for (let i = 0; i < 2; i++) quietBoxes.set(quiet[i] ?? [1e6, 1e6, -1e6, -1e6], i * 4);
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.max(1, Math.round(height * density));
    const fw = Math.max(2, Math.ceil(width / 4));
    const fh = Math.max(2, Math.ceil(height / 4));
    if (fw !== fieldWidth || fh !== fieldHeight) {
      fieldWidth = fw;
      fieldHeight = fh;
      for (const field of [spaceTarget, cloudTarget]) {
        gl.bindTexture(gl.TEXTURE_2D, field.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, field.framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, field.texture, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    spaceAt = cloudAt = -1;
    /* Drawn at once: a resized canvas is blank, and waiting a frame would make the plate blink. */
    paint();
  }

  function draw(reveal: number, cloudIn: number) {
    const g = gl;
    const time = clock + settings.seed * 13 + (settings.lead ?? 0);
    const aspect = width / height;
    const tall = aspect < 0.9;
    g.bindVertexArray(vertexArray);

    if (spaceAt < 0 || Math.abs(time - spaceAt) >= 1 / 20) {
      spaceAt = time;
      g.bindFramebuffer(g.FRAMEBUFFER, spaceTarget.framebuffer);
      g.viewport(0, 0, fieldWidth, fieldHeight);
      g.useProgram(programs.space);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_3D, noise);
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_3D, gas);
      g.uniform1i(us.uNoise, 0);
      g.uniform1i(us.uGas, 1);
      g.uniform2f(us.uRes, fieldWidth, fieldHeight);
      g.uniform2f(us.uSpan, Math.sqrt(aspect), 1 / Math.sqrt(aspect));
      g.uniform2fv(us.uCore, (tall && settings.coreTall) || settings.core);
      g.uniform2fv(us.uExt, settings.extent);
      g.uniform1f(us.uTime, time);
      g.uniform1f(us.uSeed, settings.seed);
      g.uniform1f(us.uKind, settings.kind === "band" ? 1 : 0);
      g.uniform1f(us.uGain, settings.gain);
      g.uniform1f(us.uDust, settings.dust);
      g.uniform1f(us.uAngle, settings.angle);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }

    const cloud = (tall && settings.cloudTall) || settings.cloud;
    if (uc && cloud && (cloudAt < 0 || Math.abs(time - cloudAt) >= (frameMs > 26 ? 1 / 15 : 1 / 30))) {
      cloudAt = time;
      const [x, y, size] = cloud;
      /* One unit of the cloud's own space, in plate heights. */
      const unit = size * Math.min(Math.sqrt(aspect), 1.1);
      /* The whole cloud stays inside the plate, whatever its proportions, and floats: a slow sway. */
      const half = (2.1 * unit) / aspect + 0.03;
      const cx = Math.min(1 - half, Math.max(half, x)) + 0.014 * Math.sin(time * 0.09);
      const cy = Math.min(1 - 0.75 * unit - 0.03, Math.max(2.05 * unit + 0.03, y)) + 0.01 * Math.sin(time * 0.13 + 1.3);
      g.bindFramebuffer(g.FRAMEBUFFER, cloudTarget.framebuffer);
      g.viewport(0, 0, fieldWidth, fieldHeight);
      g.useProgram(programs.cloud);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_3D, noise);
      g.uniform1i(uc.uNoise, 0);
      g.uniform2f(uc.uRes, fieldWidth, fieldHeight);
      g.uniform3f(uc.uCloud, cx, cy, unit);
      g.uniform1f(uc.uAspect, aspect);
      g.uniform1f(uc.uTime, time);
      g.uniform1f(uc.uSeed, settings.seed);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }

    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, canvas.width, canvas.height);
    g.useProgram(programs.print);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, spaceTarget.texture);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, cloudTarget.texture);
    g.uniform1i(up.uSpace, 0);
    g.uniform1i(up.uObj, 1);
    g.uniform2f(up.uSize, width, height);
    g.uniform2f(up.uDev, canvas.width, canvas.height);
    g.uniform2fv(up.uStar, settings.stars);
    g.uniform4fv(up.uQuiet, quietBoxes);
    g.uniform1f(up.uDpr, canvas.width / width);
    g.uniform1f(up.uCell, CELLS.find((step) => Math.min(width, height) < step.below)?.cell ?? CELL);
    g.uniform1f(up.uReveal, reveal);
    g.uniform1f(up.uObjA, uc ? cloudIn : 0);
    g.uniform1f(up.uTime, time);
    g.uniform1f(up.uSeed, settings.seed);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }

  /** Draws the plate as it stands at the current plate time. Returns whether the entrance is still running. */
  function paint() {
    if (destroyed || gl.isContextLost()) return false;
    const x = options.entrance ? Math.min(1, clock / ENTRANCE.reveal) : 1;
    const reveal = 1 - (1 - x) * (1 - x);
    const cloudIn = options.entrance
      ? expoOut(Math.min(1, Math.max(0, (clock - ENTRANCE.cloudFrom) / ENTRANCE.cloudFor)))
      : 1;
    draw(reveal, cloudIn);
    return reveal < 1 || (uc !== null && cloudIn < 1);
  }

  function tick(now: number) {
    frame = 0;
    if (destroyed || gl.isContextLost()) return;
    const elapsed = Math.min(100, now - last);
    last = now;
    clock += elapsed / 1000;
    frameMs += (elapsed - frameMs) * 0.05;
    /* The entrance draws every frame. The drift after it is slow enough for half as many. */
    if (arriving || now - drawnAt >= 32) {
      arriving = paint();
      drawnAt = now;
    }
    schedule();
  }

  function schedule() {
    if (frame || destroyed || paused || !visible) return;
    frame = requestAnimationFrame((now) => {
      /* After a stop the first frame must not count the time spent stopped. */
      if (!last) last = now;
      tick(now);
    });
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  layout();
  schedule();

  return {
    layout,
    setPaused(next) {
      if (paused === next) return;
      paused = next;
      if (next) stop();
      else schedule();
    },
    setVisible(next) {
      if (visible === next) return;
      visible = next;
      if (next) schedule();
      else stop();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      for (const program of [programs.space, programs.cloud, programs.print]) if (program) gl.deleteProgram(program);
      for (const texture of [noise, gas, spaceTarget.texture, cloudTarget.texture]) gl.deleteTexture(texture);
      for (const field of [spaceTarget, cloudTarget]) gl.deleteFramebuffer(field.framebuffer);
      gl.deleteVertexArray(vertexArray);
    },
  };
}
