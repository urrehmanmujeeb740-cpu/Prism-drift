export const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  varying vec2 v_uv;

  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

export const FRAGMENT_SHADER_SOURCE = `
  precision highp float;

  varying vec2 v_uv;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_mouseActive;
  uniform float u_pulse;
  uniform int u_mode;
  uniform float u_intensity;
  uniform float u_complexity;
  uniform float u_quality;
  uniform float u_luminanceCap;
  uniform vec3 u_col0;
  uniform vec3 u_col1;
  uniform vec3 u_col2;

  #define PI 3.14159265359
  #define TAU 6.28318530718

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p, float quality) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      float weight = smoothstep(float(i) * 0.22, float(i) * 0.22 + 0.15, quality + 0.15);
      v += a * noise2(p) * weight;
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  vec3 paletteMix(float t) {
    float x = clamp(t, 0.0, 1.0);
    vec3 mid = mix(u_col0, u_col1, smoothstep(0.0, 0.55, x));
    return mix(mid, u_col2, smoothstep(0.45, 1.0, x));
  }

  vec3 iridescent(float t) {
    vec3 base = paletteMix(0.5 + 0.5 * sin(TAU * t));
    vec3 prism = 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.33, 0.67)));
    return mix(base, prism * (u_col1 * 0.55 + u_col2 * 0.65), 0.35);
  }

  vec2 aspectUV(vec2 uv) {
    vec2 p = uv - 0.5;
    p.x *= u_resolution.x / max(u_resolution.y, 1.0);
    return p;
  }

  // 0: Signal Tear (Glitch Art)
  vec3 renderGlitchTear(vec2 uv, vec2 p, vec2 m) {
    float t = u_time;
    float burst = pow(sin(t * 2.3) * 0.5 + 0.5, 4.0) * 0.8 + u_pulse * 0.9;
    float stepT = floor(t * (6.0 + 6.0 * u_complexity));

    float sliceY = floor(uv.y * (18.0 + 36.0 * u_complexity));
    float sliceRand = hash21(vec2(sliceY, stepT));
    float tearMask = step(0.76 - 0.22 * u_intensity * (0.4 + burst), sliceRand);
    float tearShift = (hash21(vec2(sliceY + 13.0, stepT)) - 0.5) * 0.22 * u_intensity * tearMask;

    // Fine jitter + cursor magnet
    float distM = length(p - m);
    float cursorTear = exp(-distM * 3.5) * u_mouseActive * 0.14 * u_intensity;
    float fineJitter = (hash11(floor(uv.y * 160.0) + stepT * 3.1) - 0.5) * 0.018 * (0.5 + burst);

    vec2 gUv = vec2(uv.x + tearShift + fineJitter + cursorTear * sin(uv.y * 40.0 + t * 12.0), uv.y);

    // Underlying plasma waves sampled across RGB offset
    float chroma = (0.012 + 0.035 * burst + cursorTear * 0.4) * u_intensity;
    vec2 pR = aspectUV(gUv + vec2(chroma, 0.003));
    vec2 pG = aspectUV(gUv);
    vec2 pB = aspectUV(gUv - vec2(chroma, 0.003));

    float fR = sin(pR.x * 7.0 + t * 1.4 + fbm(pR * 3.0 + t * 0.3, u_quality) * 5.0);
    float fG = sin(pG.x * 7.0 + t * 1.4 + fbm(pG * 3.0 + t * 0.3, u_quality) * 5.0);
    float fB = sin(pB.x * 7.0 + t * 1.4 + fbm(pB * 3.0 + t * 0.3, u_quality) * 5.0);

    vec3 cR = paletteMix(fR * 0.5 + 0.5);
    vec3 cG = paletteMix(fG * 0.5 + 0.5);
    vec3 cB = paletteMix(fB * 0.5 + 0.5);
    vec3 col = vec3(cR.r, cG.g, cB.b);

    // Block corruption flashes
    vec2 block = floor(gUv * vec2(12.0, 22.0) * u_complexity);
    float blk = step(0.92 - 0.08 * burst, hash21(block + stepT * 0.37));
    col = mix(col, u_col2 * 1.15, blk * 0.65);

    // CRT scanlines
    float scan = 0.86 + 0.14 * sin(uv.y * u_resolution.y * 0.75 + t * 6.0);
    col *= scan;
    return col;
  }

  // 1: Pixel Rift (Glitch Art)
  vec3 renderPixelRift(vec2 uv, vec2 p, vec2 m) {
    float t = u_time;
    float qTime = floor(t * 7.0);
    // Diagonal shear coordinate
    vec2 shear = vec2(p.x + p.y * 0.45, p.y - p.x * 0.25);

    float bandId = floor((shear.y + 0.5) * (10.0 + 14.0 * u_complexity));
    float bandHash = hash21(vec2(bandId, qTime));
    float activeBand = step(0.68 - 0.18 * u_intensity, bandHash);

    float pixelScale = mix(85.0, 22.0, activeBand) * (0.7 + 0.5 * u_complexity);
    vec2 pixUv = floor(uv * pixelScale) / pixelScale;
    float offsetX = (hash21(vec2(bandId, qTime + 7.0)) - 0.5) * 0.16 * activeBand * u_intensity;

    float dMouse = length(p - m);
    float mouseShock = exp(-dMouse * 4.0) * u_mouseActive;

    vec2 q = aspectUV(pixUv + vec2(offsetX + mouseShock * 0.06 * sin(t * 14.0), 0.0));
    float ridge = abs(sin(q.x * 9.0 + cos(q.y * 7.0 - t * 1.8) * 2.2 + t));
    float edge = smoothstep(0.08, 0.0, abs(fract(ridge * 3.0) - 0.5) - 0.42);

    vec3 base = paletteMix(clamp(ridge * 0.85, 0.0, 1.0));
    // Subpixel phosphor grid
    vec2 sub = fract(uv * u_resolution * 0.25);
    float subMask = smoothstep(0.05, 0.2, sub.x) * smoothstep(0.95, 0.8, sub.x);
    vec3 col = mix(base, u_col2 * 1.25, edge * 0.8 + activeBand * 0.22);
    col *= mix(0.84, 1.08, subMask);
    return col;
  }

  // 2: Hyper Static (Glitch Art)
  vec3 renderHyperStatic(vec2 uv, vec2 p, vec2 m) {
    float t = u_time;
    float tick = floor(t * 9.0);
    vec2 dp = p - m * 0.35 * u_mouseActive;
    float r = length(dp);
    float a = atan(dp.y, dp.x);

    // Concentric digital echo rings
    float ring = sin(r * (18.0 + 14.0 * u_complexity) - t * 3.2 + sin(a * 6.0) * 1.2);
    float stripe = hash21(vec2(floor(uv.y * 42.0), tick));
    float glitchZone = step(0.82 - 0.2 * u_intensity, stripe);

    vec2 displaced = uv + vec2((stripe - 0.5) * 0.2 * glitchZone * u_intensity, 0.0);
    float grain = hash21(floor(displaced * vec2(180.0, 120.0)) + tick);

    float waveR = sin(length(aspectUV(displaced + vec2(0.012 * u_intensity, 0.0))) * 22.0 - t * 3.0);
    float waveB = sin(length(aspectUV(displaced - vec2(0.012 * u_intensity, 0.0))) * 22.0 - t * 3.0);

    vec3 col = paletteMix(ring * 0.5 + 0.5);
    col.r = mix(col.r, paletteMix(waveR * 0.5 + 0.5).r, 0.75);
    col.b = mix(col.b, paletteMix(waveB * 0.5 + 0.5).b, 0.75);

    // High-contrast inverted flash slices
    float invertSlice = step(0.93 - 0.07 * u_pulse, hash21(vec2(floor(uv.y * 14.0), tick + 5.0)));
    col = mix(col, 1.0 - col, invertSlice * 0.85);
    col += (grain - 0.5) * 0.14 * u_intensity;
    return col;
  }

  // 3: Liquid Kaleidoscope (Psychedelic)
  vec3 renderLiquidKaleidoscope(vec2 p, vec2 m) {
    float t = u_time * 0.55;
    vec2 center = m * 0.25 * u_mouseActive;
    vec2 q = p - center;

    float r = length(q);
    float a = atan(q.y, q.x);
    float folds = floor(6.0 + 6.0 * u_complexity);
    float sector = TAU / folds;
    a = mod(a + t * 0.15, sector);
    a = abs(a - sector * 0.5);

    vec2 kp = vec2(cos(a), sin(a)) * r;
    vec2 warp = vec2(
      fbm(kp * (2.6 + u_complexity) + vec2(t * 0.4, -t * 0.3), u_quality),
      fbm(kp * (2.6 + u_complexity) + vec2(-t * 0.35, t * 0.45) + 4.2, u_quality)
    );
    float val = fbm(kp * 3.4 + warp * (2.2 * u_intensity) - t * 0.25, u_quality);
    float bands = sin(val * 10.0 + r * 4.0 - t * 1.4) * 0.5 + 0.5;

    vec3 col = iridescent(val * 1.2 + bands * 0.35 + t * 0.1);
    col = mix(col, u_col2, smoothstep(0.75, 0.98, bands) * 0.45);
    col *= smoothstep(1.35, 0.08, r) * 0.35 + 0.72;
    return col;
  }

  // 4: Fractal Mandala (Psychedelic)
  vec3 renderFractalMandala(vec2 p, vec2 m) {
    float t = u_time * 0.4;
    vec2 z = p * (1.55 + 0.65 * u_complexity) - m * 0.25 * u_mouseActive;

    float rotA = t * 0.25;
    mat2 rot = mat2(cos(rotA), -sin(rotA), sin(rotA), cos(rotA));
    z = rot * z;

    float orbit = 1e5;
    float accum = 0.0;
    vec2 c = vec2(0.76 + 0.14 * sin(t * 0.7), 0.72 + 0.14 * cos(t * 0.5));

    for (int i = 0; i < 6; i++) {
      float active = smoothstep(float(i) * 0.16, float(i) * 0.16 + 0.12, u_quality + 0.15);
      vec2 nextZ = abs(z) / max(dot(z, z), 0.08) - c * (0.85 + 0.22 * u_intensity);
      z = mix(z, nextZ, active);
      float d = length(z);
      orbit = min(orbit, d);
      accum += exp(-d * 1.8) * active;
    }

    float glow = clamp(accum * 0.32, 0.0, 1.0);
    float ring = sin(orbit * 12.0 - t * 2.5) * 0.5 + 0.5;
    vec3 col = mix(u_col0, iridescent(glow + ring * 0.25 + t * 0.15), smoothstep(0.05, 0.95, glow));
    col += u_col2 * pow(clamp(1.0 - orbit, 0.0, 1.0), 3.0) * 0.55;
    return col;
  }

  // 5: Acid Ripple (Psychedelic)
  vec3 renderAcidRipple(vec2 p, vec2 m) {
    float t = u_time * 0.7;
    vec2 q = p * (2.6 + 2.2 * u_complexity);
    vec2 mp = m * (2.6 + 2.2 * u_complexity) * u_mouseActive;

    float dMouse = length(q - mp);
    q += normalize(q - mp + 0.0001) * sin(dMouse * 5.0 - t * 4.0) * exp(-dMouse * 0.55) * 0.65 * u_mouseActive;

    for (int i = 0; i < 4; i++) {
      float w = smoothstep(float(i) * 0.22, float(i) * 0.22 + 0.15, u_quality + 0.2);
      float k = float(i + 1);
      vec2 nextQ = q + vec2(
        sin(q.y * k * 1.2 + t * 1.1 + float(i)) / k,
        cos(q.x * k * 1.2 - t * 0.95 + float(i)) / k
      ) * (0.75 * u_intensity);
      q = mix(q, nextQ, w);
    }

    float wave = sin(q.x + sin(q.y + t)) * 0.5 + 0.5;
    float sheen = cos(q.x * 1.4 - q.y * 1.3 + t * 0.8) * 0.5 + 0.5;
    vec3 col = iridescent(wave * 0.7 + sheen * 0.4 + t * 0.08);
    col = mix(col, u_col0, smoothstep(0.75, 1.0, 1.0 - abs(wave - 0.5) * 2.0) * 0.45);
    return col;
  }

  // 6: Hypnotic Vortex (Animated Illusion)
  vec3 renderHypnoticVortex(vec2 p, vec2 m) {
    float t = u_time;
    vec2 q = p - m * 0.28 * u_mouseActive;
    float r = length(q);
    float a = atan(q.y, q.x);

    float logR = log(max(r, 0.002));
    float arms = floor(8.0 + 8.0 * u_complexity);
    float twist = 6.0 * u_intensity;

    float spiralA = sin(a * arms + logR * twist - t * 3.4);
    float spiralB = sin(a * arms - logR * (twist * 0.85) + t * 2.6);

    // Alternating concentric Op-Art shells for counter-rotation illusion
    float shell = step(0.0, sin(logR * (8.0 + 6.0 * u_complexity) - t * 1.8));
    float pattern = mix(spiralA, spiralB, shell);

    float aa = clamp(0.035 + 0.12 * (1.0 - smoothstep(0.0, 0.35, r)), 0.035, 0.18);
    float crisp = smoothstep(-aa, aa, pattern);

    vec3 darkTone = u_col0;
    vec3 lightTone = mix(u_col2, u_col1, 0.35 + 0.35 * sin(logR * 2.0 - t));
    vec3 col = mix(darkTone, lightTone, crisp);

    // Subtle tunnel vignette depth
    col *= smoothstep(0.0, 0.08, r) * 0.85 + 0.15;
    return col;
  }

  // 7: Moire Lattice (Animated Illusion)
  vec3 renderMoireLattice(vec2 p, vec2 m) {
    float t = u_time * 0.5;
    float freq = 34.0 + 36.0 * u_complexity;

    float a1 = t * 0.22;
    float a2 = -t * 0.19 + 0.18 * sin(t * 0.6) + (m.x * 0.25) * u_mouseActive;

    mat2 r1 = mat2(cos(a1), -sin(a1), sin(a1), cos(a1));
    mat2 r2 = mat2(cos(a2), -sin(a2), sin(a2), cos(a2));

    vec2 p1 = r1 * p;
    vec2 p2 = r2 * (p - m * 0.18 * u_mouseActive);

    // Curved concentric + linear gratings
    float g1 = sin(p1.x * freq + sin(p1.y * 4.0 * u_intensity) * 2.0);
    float g2 = sin(length(p2) * freq * 0.85 - t * 2.4);
    float g3 = sin(p2.y * freq * 0.95 + cos(p2.x * 3.5 * u_intensity) * 1.8);

    float moire = (g1 * g2 + g2 * g3) * 0.5;
    float interference = smoothstep(-0.25, 0.25, moire);

    vec3 col = mix(u_col0, u_col1, smoothstep(-0.7, 0.3, moire));
    col = mix(col, u_col2, interference * (0.65 + 0.25 * sin(t + length(p) * 4.0)));
    return col;
  }

  // 8: Kinetic Checkers (Animated Illusion)
  vec3 renderKineticCheckers(vec2 p, vec2 m) {
    float t = u_time * 0.9;
    float scale = 8.0 + 10.0 * u_complexity;

    vec2 dp = p - m * 0.22 * u_mouseActive;
    float r = length(dp);

    // Hyperbolic wave warp creating apparent bending of straight checkerboard lines
    vec2 warped = p * scale;
    warped.x += sin(p.y * 6.0 + t * 1.7) * 0.85 * u_intensity + cos(r * 8.0 - t * 2.2) * 0.45 * u_intensity;
    warped.y += cos(p.x * 6.0 - t * 1.5) * 0.85 * u_intensity + sin(r * 8.0 - t * 2.2) * 0.45 * u_intensity;

    float cx = sin(warped.x * PI);
    float cy = sin(warped.y * PI);
    float checker = cx * cy;

    // Subtle Op-Art phase offset between R/G/B edges for optical vibration
    float edgeSoft = 0.06 + 0.04 * (1.0 - u_quality);
    float cR = smoothstep(-edgeSoft, edgeSoft, sin((warped.x + 0.03 * u_intensity) * PI) * cy);
    float cG = smoothstep(-edgeSoft, edgeSoft, checker);
    float cB = smoothstep(-edgeSoft, edgeSoft, sin((warped.x - 0.03 * u_intensity) * PI) * cy);

    vec3 darkC = u_col0;
    vec3 brightC = mix(u_col2, u_col1, 0.4 * (0.5 + 0.5 * sin(r * 4.0 - t)));
    vec3 col = vec3(
      mix(darkC.r, brightC.r, cR),
      mix(darkC.g, brightC.g, cG),
      mix(darkC.b, brightC.b, cB)
    );
    return col;
  }

  void main() {
    vec2 uv = v_uv;
    vec2 p = aspectUV(uv);
    vec2 m = aspectUV(u_mouse);

    vec3 col = vec3(0.0);

    if (u_mode == 0) {
      col = renderGlitchTear(uv, p, m);
    } else if (u_mode == 1) {
      col = renderPixelRift(uv, p, m);
    } else if (u_mode == 2) {
      col = renderHyperStatic(uv, p, m);
    } else if (u_mode == 3) {
      col = renderLiquidKaleidoscope(p, m);
    } else if (u_mode == 4) {
      col = renderFractalMandala(p, m);
    } else if (u_mode == 5) {
      col = renderAcidRipple(p, m);
    } else if (u_mode == 6) {
      col = renderHypnoticVortex(p, m);
    } else if (u_mode == 7) {
      col = renderMoireLattice(p, m);
    } else {
      col = renderKineticCheckers(p, m);
    }

    // Apply subtle OLED-safe luminance cap in Battery Saver mode
    col = clamp(col, 0.0, 1.0) * u_luminanceCap;

    // Very soft edge vignette so floating HUD stays effortless to read
    float vig = smoothstep(1.38, 0.25, length(uv - 0.5));
    col *= mix(0.84, 1.0, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;
