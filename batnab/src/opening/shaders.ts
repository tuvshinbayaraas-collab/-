// The opening's light and colours (GLSL ES 3.0): the sky with its northern lights, snow, ice, trees, and what glows.

const NOISE = `
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
`;
/** `low`: the colour the far country melts into. */
const AIR = `${NOISE}
uniform float uT, uAur, uDawn;
vec3 low(float side){
  return mix(vec3(.115, .175, .42), mix(vec3(.50, .30, .56), vec3(.98, .53, .42), smoothstep(-.2, 1., side)), uDawn);
}
vec3 veil(vec3 c, vec3 p, vec3 eye, float fog){
  vec3 d = p - eye; float l = length(d);
  float f = 1. - exp(-pow(l * fog, 1.5));
  f = max(f, .0);
  return mix(c, low(d.z / l * .8 + .2) + uAur * vec3(.0, .05, .045), f);
}
`;
/** The sky as a picture, half around (the camera never looks back): across, which way; up, how high. */
const DOME = `
uniform sampler2D uDome;
vec3 dome(vec3 d){
  float e = asin(clamp(d.y, -1., 1.));
  return texture(uDome, vec2(atan(d.x, max(d.z, .001)) / 3.4 + .5, sqrt(max(e, 0.) / 1.5708))).rgb;
}
`;
export const DOME_V = `layout(location = 0) in vec2 q; out vec2 v; void main(){ v = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`;
export const DOME_F = `${AIR}
uniform vec3 uMoon; in vec2 v; out vec4 o;
vec3 sky(vec3 d){
  float e = max(d.y, 0.);
  float side = d.z * .8 + .2;
  vec3 c = mix(low(side), mix(vec3(.040, .070, .235), vec3(.155, .115, .36), uDawn), smoothstep(0., mix(.34, .42, uDawn), e));
  c = mix(c, mix(vec3(.010, .017, .075), vec3(.035, .035, .16), uDawn), smoothstep(.26, .95, e));
  float m = max(dot(d, uMoon), 0.);
  c += vec3(.42, .55, .95) * (pow(m, 40.) * .16 + pow(m, 420.) * .38) * (1. - .6 * uDawn);
  float a = atan(d.x, d.z), el = asin(clamp(d.y, -1., 1.));
  for (float k = 0.; k < 3.; k++) {
    float fold = n1(a * 2.1 + k * 7.3 + uT * .06) + .42 * n1(a * 6.3 - uT * .1 + k * 3.1);
    float y = el - (.10 + .15 * k + .22 * (fold - .7));
    float ray = .42 + .58 * n1(a * 34. + fold * 10. + uT * .3 + k * 11.);
    ray *= .62 + .38 * n1(a * 85. - uT * .5);
    float I = smoothstep(-.03, .02, y) * exp(-max(y, 0.) * (5.6 - k)) * ray * smoothstep(.2, .62, n1(a * 1.5 + k * 5.7 - uT * .05 + 2.));
    vec3 hue = mix(vec3(.10, 1., .55), mix(vec3(.12, .72, 1.), vec3(.80, .28, 1.), smoothstep(.16, .5, y)), smoothstep(.02, .24, y));
    c += hue * I * uAur * (1.05 - .22 * k);
  }
  return c;
}
void main(){
  float a = (v.x - .5) * 3.4, e = v.y * v.y * 1.5708;
  o = vec4(sky(vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e))) + (h2(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

/** The light everything stands in: the moon's, the lights' above, the dawn's, the road's and the spark's. */
const LIGHT = `
uniform vec3 uEye, uSpark; uniform float uZ, uGlow, uFog;
const vec3 SUN = normalize(vec3(-.62, .60, .28));
vec3 lit(vec3 base, vec3 N, vec3 p, float roadx){
  float m = max(dot(N, SUN), 0.);
  vec3 l = mix(vec3(.085, .130, .385), vec3(.33, .25, .47), uDawn) * (.62 + .38 * N.y);
  l += mix(vec3(.40, .54, .95), vec3(.85, .62, .78), uDawn) * m * .80;
  l += uAur * vec3(.02, .30, .22) * (N.y * .5 + .5);
  l += uDawn * vec3(1.0, .42, .26) * max(dot(N, vec3(0., .20, .98)), 0.) * .55;
  float d = p.x - roadx;
  float on = smoothstep(uZ + 3., uZ - 12., p.z) * smoothstep(-5., 8., p.z);
  l += vec3(1.5, .72, .20) * on * (exp(-d * d * .16) * .34 + exp(-abs(d) * .20) * .22) * (.35 + .65 * max(dot(N, normalize(vec3(-d, 3., 0.))), 0.));
  vec3 L = uSpark - p; float r = dot(L, L);
  l += vec3(1.5, .82, .32) * uGlow * (.25 + .75 * max(dot(N, normalize(L)), 0.)) * 26. / (22. + r);
  return base * l / (1. + .30 * max(l.r, max(l.g, l.b)));
}
`;

export const LAND_V = `
layout(location = 0) in vec3 at; layout(location = 1) in float road;
uniform mat4 uVP; out vec3 p; out float rx; flat out float seed;
void main(){ p = at; rx = road; seed = fract(sin(dot(at.xz, vec2(12.99, 78.23))) * 43758.5); gl_Position = uVP * vec4(at, 1.); }`;
export const LAND_F = `${AIR}${LIGHT}
in vec3 p; in float rx; flat in float seed; out vec4 o;
void main(){
  vec3 N = normalize(cross(dFdx(p), dFdy(p))); if (N.y < 0.) N = -N;
  float f = seed;
  vec3 base = mix(vec3(.86, .92, 1.0), vec3(.20, .22, .38), smoothstep(.60, .36, N.y + (f - .5) * .26));
  base *= .90 + .17 * f;
  vec3 c = lit(base, N, p, rx);
  c += base * uDawn * smoothstep(46., 150., p.y) * (vec3(1.05, .50, .34) * max(dot(N, normalize(vec3(.62, .35, -.62))), 0.) * 1.15 + vec3(.16, .05, .10));
  o = vec4(veil(c, p, uEye, uFog), 1.);
}`;

export const TREE_V = `
layout(location = 0) in vec3 at; layout(location = 1) in float snow; layout(location = 2) in vec4 where;
uniform mat4 uVP; out vec3 p; out float s; flat out float seed, side;
void main(){
  seed = fract(where.x * 7.31 + where.z * 3.17); side = fract(seed * 7. + float(gl_VertexID / 3) * .618);
  float a = seed * 6.28; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 v = at * where.w; v.xz = R * v.xz * (.85 + .4 * seed);
  p = v + where.xyz; s = snow; gl_Position = uVP * vec4(p, 1.);
}`;
export const TREE_F = `${AIR}${LIGHT}
in vec3 p; in float s; flat in float seed, side; out vec4 o;
void main(){
  vec3 N = normalize(cross(dFdx(p), dFdy(p))); if (N.y < 0.) N = -N;
  vec3 base = mix(vec3(.06, .16, .22), vec3(.07, .24, .24), seed);
  base = mix(base, vec3(.80, .89, 1.), smoothstep(.36, .58, s + (side - .5) * .34) * .92);
  vec3 c = lit(base, normalize(N + vec3(0., .25, 0.)), p, p.x + 30.);
  // (A tree by the road has its light on the side towards it.)
  o = vec4(veil(c, p, uEye, uFog), 1.);
}`;

export const GER_V = `
layout(location = 0) in vec3 at; layout(location = 1) in float part;
uniform mat4 uVP; uniform vec3 uAt; out vec3 p; flat out float k;
void main(){ p = at + uAt; k = part; gl_Position = uVP * vec4(p, 1.); }`;
export const GER_F = `${AIR}${LIGHT}
in vec3 p; flat in float k; out vec4 o;
void main(){
  vec3 N = normalize(cross(dFdx(p), dFdy(p))); if (dot(N, uEye - p) < 0.) N = -N;
  vec3 base = k < .5 ? vec3(.93, .93, .98) : k < 1.5 ? vec3(.86, .52, .20) : vec3(.90, .36, .12);
  vec3 c = lit(base, N, p, p.x + 30.);
  if (k > 1.5) c = k < 2.5 ? vec3(1.0, .50, .16) * 1.05 : vec3(1.0, .80, .42) * 1.25;
  o = vec4(veil(c, p, uEye, uFog), 1.);
}`;

/** The lake: clear ice with the sky in it, its cracks, and the squares of a sheet of maths paper spreading from the road. */
export const ICE_V = `
layout(location = 0) in vec2 q; uniform mat4 uVP; uniform vec4 uBox; out vec3 p;
void main(){ p = vec3(mix(uBox.x, uBox.y, q.x * .5 + .5), 0., mix(uBox.z, uBox.w, q.y * .5 + .5)); gl_Position = uVP * vec4(p, 1.); }`;
export const ICE_F = `${AIR}${DOME}${LIGHT}
uniform float uGrid; in vec3 p; out vec4 o;
float line(float x, float w){ float d = abs(fract(x + .5) - .5); float a = fwidth(x) * 1.1; return smoothstep(w + a, w, d) * min(1., w * 2.6 / max(a, .0001) + .25); }
void main(){
  vec3 d = normalize(p - uEye); float l = length(p - uEye);
  float w = n2(p.xz * .16);
  vec2 bend = (vec2(w, n2(p.xz * .16 + 40.)) - .5) * .05 * exp(-l * .01);
  vec3 r = normalize(vec3(d.x + bend.x, -d.y, d.z + bend.y));
  float graze = pow(1. - max(-d.y, 0.), 4.);
  vec3 c = mix(vec3(.016, .070, .15), vec3(.03, .15, .25), w);
  c = mix(c, dome(r) * .92, .34 + .60 * graze);
  float k1 = abs(n2(p.xz * .045 + 9.) - .5), k2 = abs(n2(p.xz * .11 + 71.) - .5);
  float crack = smoothstep(.013, .0, k1) * .75 + smoothstep(.012, .0, k2) * .4;
  c += vec3(.30, .58, .72) * crack * exp(-l * .016) * .8;
  float snow = smoothstep(.62, .80, n2(p.xz * .032 + 21.) * .7 + n2(p.xz * .2) * .3);
  c = mix(c, vec3(.42, .55, .86) + uAur * vec3(0., .10, .08), snow * .34);
  float from = length(p.xz - vec2(0., 228.));
  float seen = smoothstep(0., 26., uGrid - from) * exp(-l * .0085);
  float g = max(line(p.x / 12., .012), line(p.z / 12., .012)) * .5 + max(line(p.x / 60., .004) , 0.) * .0;
  float axis = smoothstep(.34 + fwidth(p.x), .16, abs(p.x));
  c += vec3(.20, .85, 1.) * seen * (g + axis * .95);
  c += vec3(.35, .95, 1.) * smoothstep(10., 0., abs(uGrid - from)) * .30 * step(1., uGrid) * exp(-l * .010);
  float rx = 19. * sin((p.z - 228.) * .0487), off = p.x - rx;
  float on = smoothstep(uZ + 3., uZ - 12., p.z);
  c += vec3(1.35, .72, .24) * on * (exp(-off * off * .05) * .42 + exp(-abs(off) * .16) * .10);
  vec3 L = uSpark - p; c += vec3(1.4, .85, .4) * uGlow * 12. / (12. + dot(L, L));
  o = vec4(veil(c, p, uEye, uFog * .8), 1.);
}`;

export const BACK_V = `
layout(location = 0) in vec2 q; uniform vec3 uR, uU, uF; uniform vec2 uTan; out vec3 d;
void main(){ d = uF + uR * q.x * uTan.x + uU * q.y * uTan.y; gl_Position = vec4(q, 1., 1.); }`;
export const BACK_F = `${AIR}${DOME}
uniform vec3 uMoon; in vec3 d; out vec4 o;
void main(){
  vec3 n = normalize(d), c = dome(n);
  float m = dot(n, uMoon);
  c = mix(c, vec3(1., .99, .95) * (.86 + .16 * n2(n.xy * 95.) + .06 * n2(n.xy * 260.)), smoothstep(.99918, .99934, m) * (1. - .45 * uDawn));
  float a = atan(n.x, n.z), side = n.z * .8 + .2;
  for (float k = 0.; k < 3.; k++) {
    float w = 9. + k * 5.;
    float r = (.115 - .034 * k) * (.35 + .65 * n1(a * w * .5 + k * 9.)) + .026 * (1. - abs(2. * n1(a * w * 2.3 + k * 4.) - 1.)) + .008 * n1(a * w * 9.);
    float in_ = smoothstep(r + .0016, r - .0016, n.y + .012 * k);
    vec3 rock = mix(mix(vec3(.050, .085, .26), vec3(.34, .24, .52), uDawn), low(side), .84 - .14 * k + .3 * smoothstep(r, r - .07, n.y));
    c = mix(c, rock, in_);
  }
  c = mix(c, low(side) * (1. + .25 * uDawn), smoothstep(.02, -.06, n.y) * .85);
  o = vec4(c + (h2(gl_FragCoord.xy + fract(uT) * 61.) - .5) / 160., 1.);
}`;

export const STAR_V = `
layout(location = 0) in vec4 at; uniform mat4 uVP; uniform vec3 uEye; uniform float uT, uPx, uDawn; out float a;
void main(){
  gl_Position = uVP * vec4(uEye + at.xyz * 900., 1.);
  a = (.45 + .55 * sin(uT * (1. + at.w * 3.) + at.w * 90.)) * smoothstep(.02, .22, at.y) * (1. - .7 * uDawn) * (.45 + .55 * at.w);
  gl_PointSize = uPx * (2.2 + 3.6 * at.w * at.w);
}`;
export const STAR_F = `in float a; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(vec3(.86, .92, 1.) * a * smoothstep(1., .1, d), 0.); }`;

/** The road: a ribbon that never gets too thin to see. */
export const ROAD_V = `
layout(location = 0) in vec4 at; layout(location = 1) in vec2 across; uniform mat4 uVP; uniform vec3 uEye; out float s, z, l;
void main(){
  l = length(at.xyz - uEye);
  float w = max(.85, l * .0075);
  vec3 p = at.xyz + vec3(across.x, 0., across.y) * at.w * w; p.y += .12 + l * .004;
  s = at.w; z = at.z; gl_Position = uVP * vec4(p, 1.);
}`;
export const ROAD_F = `
uniform float uZ, uT, uAll; in float s, z, l; out vec4 o;
void main(){
  float on = smoothstep(uZ + .5, uZ - 5., z);
  float d = abs(s);
  float core = smoothstep(.42, .10, d), soft = pow(1. - d, 2.2);
  float run = .72 + .28 * sin(z * .55 - uT * 9.);
  vec3 gold = vec3(1., .66, .22) * soft * .95 + vec3(1., .90, .62) * core * (run + .25);
  float dots = step(.5, fract(z * .25)) * core * .22 * exp(-l * .012);
  o = vec4(mix(vec3(.55, .75, 1.) * dots, gold, on) * exp(-l * .0011), 0.);
}`;

/** Glows of every kind, drawn over everything: 0 soft, 1 a ring lying on the ground, 2 a beam upwards, 3 a star, 4 rays. */
export const GLOW_V = `
layout(location = 0) in vec2 q; layout(location = 1) in vec4 at; layout(location = 2) in vec4 tint; layout(location = 3) in vec2 how;
uniform mat4 uVP; uniform vec3 uR, uU, uEye; out vec2 v; out vec4 c; flat out float k; flat out float x;
void main(){
  vec3 r = uR, u = uU; vec2 w = q;
  if (how.x == 1.) { r = vec3(1, 0, 0); u = vec3(0, 0, 1); }
  if (how.x == 2.) { r = normalize(vec3(uR.x, 0., uR.z)); u = vec3(0., how.y, 0.); w.y = q.y * .5 + .5; }
  v = q; c = tint; k = how.x; x = how.y;
  gl_Position = uVP * vec4(at.xyz + (r * w.x + u * w.y) * at.w, 1.);
  if (how.x != 1.) {
    // (As deep as a point nearer to the eye, so the ground doesn't cut it; a soft one may say how near, 0–1.)
    vec3 e = uEye - at.xyz; float l = length(e);
    vec4 n = uVP * vec4(at.xyz + e / l * (how.x == 0. && how.y > 0. ? l * how.y : min(at.w * 1.3, l * .6)), 1.);
    gl_Position.z = n.z / n.w * gl_Position.w;
  }
}`;
export const GLOW_F = `${NOISE}
uniform float uT; in vec2 v; in vec4 c; flat in float k; flat in float x; out vec4 o;
void main(){
  float d = length(v), a;
  if (k == 0.) a = max(exp(-d * d * 4.5) - .0111, 0.);
  else if (k == 1.) a = smoothstep(.07, .0, abs(d - .78)) + .5 * exp(-pow((d - .78) * 7., 2.)) + .14 * smoothstep(.8, .0, d);
  else if (k == 2.) { float y = v.y * .5 + .5; a = pow(1. - abs(v.x), 2.5) * pow(1. - y, 1.7) * smoothstep(0., .03, y); }
  else if (k == 3.) a = exp(-d * d * 42.) * 1.3 + .55 * exp(-abs(v.x) * 34.) * exp(-abs(v.y) * 4.) * (1. - d) + .55 * exp(-abs(v.y) * 34.) * exp(-abs(v.x) * 4.) * (1. - d) ;
  else { float g = atan(v.y, v.x) * 4. ; a = pow(n1(g * 2.5 + 40. + uT * .35) * .6 + n1(g * 6. + 90. - uT * .5) * .4, 2.6) * 1.9 * exp(-d * 2.4) * smoothstep(1., .5, d); }
  o = vec4(c.rgb * max(a, 0.) * c.a, 0.);
}`;

/** Snow: each flake a short streak, by how fast the camera goes past it. */
export const SNOW_V = `
layout(location = 0) in vec2 q; layout(location = 1) in vec4 at;
uniform mat4 uVP; uniform vec3 uEye, uGone, uWind; uniform vec2 uView; uniform float uThick; out vec2 v; out float a, k;
void main(){
  vec3 B = vec3(46., 30., 46.);
  vec3 p = mod(at.xyz * B + uWind * (.6 + .8 * at.w) - uEye, B) - B * .5; float l = length(p);
  vec4 m = uVP * vec4(p + uEye, 1.), n = uVP * vec4(p + uEye + uGone, 1.);
  a = smoothstep(23., 12., l) * smoothstep(1.2, 4., l) * (.35 + .65 * at.w);
  if (m.w < .6 || n.w < .6) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 A = m.xy / m.w * uView, C = n.xy / n.w * uView, t = C - A; float len = length(t);
  t = len > .01 ? t / len : vec2(1., 0.);
  float w = uThick * (.5 + at.w) * 26. / m.w;
  vec2 s = mix(A - t * w, C + t * w, q.x * .5 + .5) + vec2(-t.y, t.x) * q.y * w;
  a *= w / (w + len * .32); k = 1. + .5 * len / w; v = q; gl_Position = vec4(s / uView, 0., 1.);
}`;
// (Round at both ends, however long its streak: `k` is how many times longer than wide.)
export const SNOW_F = `in vec2 v; in float a, k; out vec4 o; void main(){ o = vec4(vec3(.86, .92, 1.) * a * smoothstep(1., .15, length(vec2(max(abs(v.x) * k - k + 1., 0.), v.y))), 0.); }`;

/** The animals of stars: lines a few points wide that draw themselves, and the facets between them. */
export const LINE_V = `
layout(location = 0) in vec2 q; layout(location = 1) in vec4 ab; layout(location = 2) in float from;
uniform mat4 uVP; uniform vec3 uMid, uX, uY; uniform vec2 uView; uniform float uWide, uDone; out vec2 v; out float a;
void main(){
  float t = clamp((uDone - from) * 3.2, 0., 1.);
  vec2 e = mix(ab.xy, ab.zw, t);
  vec4 m = uVP * vec4(uMid + uX * ab.x + uY * ab.y, 1.), n = uVP * vec4(uMid + uX * e.x + uY * e.y, 1.);
  vec2 A = m.xy / m.w * uView, B = n.xy / n.w * uView, d = B - A; float len = length(d); d = len > .001 ? d / len : vec2(1., 0.);
  vec2 s = mix(A - d * uWide, B + d * uWide, q.x * .5 + .5) + vec2(-d.y, d.x) * q.y * uWide;
  v = vec2(q.x, q.y); a = step(.001, t); gl_Position = vec4(s / uView, m.z / m.w, 1.);
}`;
export const LINE_F = `uniform vec4 uTint; in vec2 v; in float a; out vec4 o;
void main(){ float d = abs(v.y); o = vec4(mix(uTint.rgb, vec3(1.), smoothstep(.22, .0, d)) * (exp(-d * d * 60.) + .30 * pow(1. - d, 3.)) * a * uTint.a, 0.); }`;
export const FACET_V = `
layout(location = 0) in vec2 at; layout(location = 1) in vec2 how; uniform mat4 uVP; uniform vec3 uMid, uX, uY; out vec2 p; flat out vec2 h;
void main(){ p = at; h = how; gl_Position = uVP * vec4(uMid + uX * at.x + uY * at.y, 1.); }`;
export const FACET_F = `uniform vec4 uTint; uniform float uDone; in vec2 p; flat in vec2 h; out vec4 o;
void main(){ float on = smoothstep(h.y, h.y + .35, uDone - .35); o = vec4(mix(vec3(.16, .42, .95), uTint.rgb, .25) * (.07 + .36 * h.x * h.x) * on * uTint.a, 0.); }`;

/** A round picture or a level's number, always facing the camera. */
export const COIN_V = `
layout(location = 0) in vec2 q; layout(location = 1) in vec4 at; layout(location = 2) in vec4 cell;
uniform mat4 uVP; uniform vec3 uR, uU; out vec2 v; out float a;
void main(){ v = cell.xy + (vec2(q.x, -q.y) * .5 + .5) * cell.z; a = cell.w; gl_Position = uVP * vec4(at.xyz + (uR * q.x + uU * q.y) * at.w, 1.); }`;
export const COIN_F = `uniform sampler2D uPic; in vec2 v; in float a; out vec4 o; void main(){ o = texture(uPic, v) * a; }`;

export const CROWN_V = `
layout(location = 0) in vec3 at; layout(location = 1) in float high; uniform mat4 uVP; uniform vec3 uAt; uniform vec4 uSpin; out vec3 p; out float h;
void main(){ vec3 v = at * uSpin.z; v.xz = mat2(uSpin.x, uSpin.y, -uSpin.y, uSpin.x) * v.xz; p = v + uAt; h = high; gl_Position = uVP * vec4(p, 1.); }`;
export const CROWN_F = `uniform vec3 uEye; uniform float uGlow, uT; in vec3 p; in float h; out vec4 o;
void main(){
  vec3 N = normalize(cross(dFdx(p), dFdy(p))), V = normalize(uEye - p); if (dot(N, V) < 0.) N = -N;
  float rim = pow(1. - max(dot(N, V), 0.), 2.), s = pow(max(dot(reflect(-V, N), normalize(vec3(-.4, .8, .3))), 0.), 14.);
  float f = max(dot(N, normalize(vec3(-.55, .62, -.55))), 0.);
  vec3 c = mix(vec3(.02, .20, .62), vec3(.42, .84, 1.), clamp(f * .95 + h * .30, 0., 1.));
  c += vec3(.65, .97, 1.) * pow(f, 5.) * .55 + vec3(.40, .85, 1.) * rim * .55 + vec3(1.) * s * .95;
  c += vec3(1., .66, .30) * uGlow * (1. - h) * (1. - h) * .42;
  o = vec4(c, 1.);
}`;

/** The name's letters, cut from the same ice; they stand before the camera. `uSweep`: a light passing over them. */
export const NAME_V = `
layout(location = 0) in vec3 at; layout(location = 1) in float high; uniform mat4 uVP; uniform vec3 uMid, uX, uY, uZ_; uniform vec2 uPivot; uniform vec4 uTurn;
out vec3 n; out float h;
void main(){
  vec3 v = vec3(at.xy - uPivot, at.z) * uTurn.z;
  v = vec3(v.x * uTurn.x + v.z * uTurn.y, v.y, -v.x * uTurn.y + v.z * uTurn.x);
  n = v; h = high;
  gl_Position = uVP * vec4(uMid + uX * v.x + uY * v.y + uZ_ * v.z, 1.);
}`;
export const NAME_F = `uniform float uSweep, uShow; uniform vec3 uFrom; in vec3 n; in float h; out vec4 o;
void main(){
  vec3 N = normalize(cross(dFdx(n), dFdy(n))); if (dot(N, uFrom - n) < 0.) N = -N;
  float f = max(dot(N, normalize(vec3(-.35, .75, .62))), 0.), side = max(dot(N, normalize(vec3(.8, -.1, .5))), 0.);
  vec3 c = mix(vec3(.03, .20, .72), vec3(.80, .96, 1.), clamp(f * 1.12 + h * .42 - .16, 0., 1.));
  c += vec3(1., .66, .42) * pow(side, 3.) * .45 * (1. - h);
  c += vec3(.9, .98, 1.) * pow(max(dot(N, normalize(vec3(-.45, .62, .75))), 0.), 14.) * .55;
  float s = (n.x * .7 + n.y * .5) * .012 + N.x * .22 + N.y * .16 - uSweep;
  c += vec3(1., .97, .9) * exp(-s * s * 26.) * 1.1;
  o = vec4(mix(vec3(1.), c, clamp(uShow * 1.6 - .25, 0., 1.)), 1.) * uShow;
}`;

export const WASH_V = `layout(location = 0) in vec2 q; out vec2 v; void main(){ v = q; gl_Position = vec4(q, 0., 1.); }`;
export const WASH_F = `uniform vec4 uTint; uniform float uEdge; in vec2 v; out vec4 o;
void main(){ float e = uEdge * smoothstep(.55, 1.55, length(v * vec2(.92, 1.))) * (1. - uTint.a); o = vec4(uTint.rgb, uTint.a + e); }`;
