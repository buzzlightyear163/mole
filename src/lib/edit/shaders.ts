export const VERT = `#version 300 es
in vec2 p; out vec2 vUv;
void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

/* Scen: bakgrund → grid → textvägg → skugga → maskot (motion blur, glow, eko) → overlay-text */
export const SCENE = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uRoom, uFit0, uFit1, uWordF, uWordO, uAtlas, uOv;
uniform vec2 uRes; uniform float uDpr;
uniform mat3 uM0, uM0p, uM1, uM1p;
uniform vec2 uYaw, uA;
uniform vec4 uTxt; uniform vec3 uTxtP;
uniform vec3 uTint, uGlowC;
uniform float uBgDark, uBgFlash, uGlow, uEcho, uT, uBgMix;
uniform int uBg; uniform vec3 uBgA, uBgB; uniform vec4 uBgP;
uniform vec4 uWall, uWallO; uniform vec3 uWallC;
uniform vec4 uGrid; uniform vec3 uGridP;
uniform vec4 uShad; uniform vec3 uDrop;
uniform float uOvA; uniform vec3 uSweep; uniform float uAtN;

const float TA = 3.2;
const vec3 PAL[7] = vec3[7](vec3(1.,.48,.1), vec3(.11,.25,.84), vec3(1.,.31,.64), vec3(.71,1.,.23), vec3(1.,.18,.18), vec3(.48,.23,1.), vec3(.96,.91,.85));

float hash(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }

vec2 yawP(vec2 P, float a){
  if(abs(a) < 1e-4) return P;
  float f = uRes.y * 1.6; float x = P.x * f / (f * cos(a) - P.x * sin(a)); float y = P.y * (f + x * sin(a)) / f; return vec2(x, y);
}
vec4 tex0(sampler2D s, vec2 uv){ return (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) ? vec4(0) : texture(s, uv); }

vec4 sprite(sampler2D C, mat3 M, mat3 Mp, float yaw, vec2 P, out vec2 uv){
  vec3 Q = vec3(yawP(P, yaw), 1.); vec2 a = (Mp * Q).xy, b = (M * Q).xy; uv = b;
  vec4 acc = vec4(0); for(int k = 0; k < 7; k++) acc += tex0(C, mix(a, b, float(k) / 6.)); return acc / 7.;
}
vec3 roomAt(mat3 M, vec2 P){ vec2 uv = (M * vec3(P, 1.)).xy; uv = .5 + (uv - .5) * .62; return textureLod(uRoom, clamp(uv, 0., 1.), 4.2).rgb; }

vec3 background(vec2 P){
  vec2 q = P / uRes.y; float r = length(q);
  if(uBg == 0){ vec3 bg = mix(roomAt(uM0, P), roomAt(uM1, P), uBgMix); return bg * uBgDark * mix(vec3(1.), uTint * 1.35, .42) + uTint * .025; }
  vec3 c = uBgB;
  if(uBg == 1){ c = mix(uBgA, uBgB, smoothstep(0., 1.2, r)); }
  else if(uBg == 2){ // strålar
    vec2 d = q - vec2(0., uBgP.y); float a = atan(d.y, d.x) + uT * uBgP.x; float s = sin(a * uBgP.z);
    float k = clamp(s / max(fwidth(s), 1e-4) * .5 + .5, 0., 1.);
    c = mix(uBgB, uBgA, k); c = mix(c, uBgB * .5, smoothstep(.1, 1.3, length(d))); c += uBgA * .35 * exp(-length(d) * 3.);
  }
  else if(uBg == 3){ // halftone
    vec2 g = q * uBgP.x + vec2(uT * uBgP.y, 0.); vec2 f = fract(g) - .5;
    float lum = clamp(1.2 - r * 1.05 + .07 * sin(uT * 1.3 + q.x * 3.), 0., 1.); float rad = .5 * sqrt(lum);
    c = mix(uBgB, uBgA, smoothstep(rad + .07, rad - .07, length(f)));
  }
  else if(uBg == 4){ // speedlines
    float a = atan(q.y, q.x); vec2 cs = vec2(cos(a), sin(a));
    float n = vnoise(cs * uBgP.x + floor(uT * 12.) * vec2(.37, .71));
    c = mix(uBgB, uBgA, smoothstep(.56, .9, n) * smoothstep(.1, .7, r)); c += uBgA * .12 * exp(-r * 2.5);
  }
  else if(uBg == 5){ // synth-grid + sol
    float hz = uBgP.x; float dy = max(q.y - hz, .003); float d = 1. / dy;
    vec2 g = vec2(q.x * d * .9, d * .6 + uT * uBgP.y); vec2 gw = max(fwidth(g), vec2(1e-4));
    vec2 gd = abs(fract(g - .5) - .5) / gw; float ln = 1. - clamp(min(gd.x, gd.y) - .5, 0., 1.);
    if(q.y > hz){ c = uBgB * .6 + uBgA * ln * clamp(1.25 - d * .05, 0., 1.) * 1.3 + uBgA * .4 * exp(-(q.y - hz) * 7.); }
    else {
      c = mix(uBgA * .42, uBgB * .22, clamp((hz - q.y) * 1.3, 0., 1.));
      vec2 sp = q - vec2(0., hz - .2); float sr = length(sp);
      float sun = smoothstep(.255, .245, sr); float y0 = (q.y - (hz - .2)) / .25;
      sun *= 1. - step(.6, fract(q.y * 26. + uT * .5)) * smoothstep(-.1, .4, y0);
      vec3 sc = mix(vec3(1., .9, .35), vec3(1., .22, .55), clamp(y0 * .5 + .5, 0., 1.));
      c = mix(c, sc, sun); c += sc * .25 * exp(-sr * 3.5);
    }
  }
  else if(uBg == 6){ // rök
    vec2 p = q * 1.4; float n = fbm(p * 1.3 + vec2(uT * .04, -uT * .03));
    float m = fbm(p * 2.1 + vec2(n * 1.6, -uT * .05));
    c = uBgB * (.35 + 1.1 * m * m);
    vec2 lp = mix(vec2(.55 * sin(uT * .11), .2 * cos(uT * .15)) + uBgP.xy, uBgP.xy, uBgP.w);
    c += uBgA * exp(-dot(q - lp, q - lp) * uBgP.z) * (.35 + .9 * m);
  }
  else if(uBg == 7){ // schack
    float a = uBgP.z; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); vec2 g = R * q * uBgP.x + vec2(uT * uBgP.y, uT * uBgP.y * .6);
    float s = sin(g.x * 3.14159) * sin(g.y * 3.14159); float k = clamp(s / max(fwidth(s), 1e-4) * .5 + .5, 0., 1.);
    c = mix(uBgB, uBgA, k); c = mix(c, uBgB * .7, smoothstep(.1, 1.3, r) * .6);
  }
  return c * uBgDark;
}

vec3 wall(vec3 col, vec2 P){
  if(uWall.w < .002) return col;
  float pitch = uWall.y + uWall.z;
  float yy = P.y + uRes.y * .5 - uWallO.z;
  float rf = yy / pitch; float r = floor(rf); float fy = (rf - r) * pitch / uWall.y;
  if(fy > 1.) return col;
  float odd = mod(r, 2.);
  float tw = uWall.y * TA * 1.16;
  float off = odd < .5 ? uWallO.x : -uWallO.y;
  float u = fract((P.x + off + r * tw * .37) / tw) * 1.16;
  if(u > 1.) return col;
  float om = uWallO.w > 1.5 ? odd : uWallO.w;
  vec2 gx = vec2(1.16 / tw / uDpr, 0.), gy = vec2(0., 1. / uWall.y / uDpr);
  vec4 t = mix(textureGrad(uWordF, vec2(u, fy), gx, gy), textureGrad(uWordO, vec2(u, fy), gx, gy), om);
  return col * (1. - t.a * uWall.w) + t.rgb * uWallC * uWall.w;
}

vec3 word(vec3 col, vec2 P){
  if(uTxtP.x < .002) return col;
  vec2 tq = (P - uTxt.xy) / uTxt.zw + .5;
  if(tq.x > 0. && tq.y > 0. && tq.x < 1. && tq.y < 1.){ vec4 tf = mix(texture(uWordF, tq), texture(uWordO, tq), uTxtP.y); col = col * (1. - tf.a * uTxtP.x) + tf.rgb * uTxtP.x; }
  return col;
}

vec3 grid(vec3 col, vec2 P){
  if(uGrid.w < .002) return col;
  float cw = uRes.x / uGrid.x; vec2 S = P + uRes * .5;
  float rows = ceil(uRes.y / cw); S.y += (rows * cw - uRes.y) * .5;
  vec2 cell = floor(S / cw); vec2 f = S / cw - cell;
  float hs = hash(cell + uGrid.z);
  if(hs > uGrid.y) return col;
  float pop = clamp((uGrid.y - hs) / .09, 0., 1.);
  float id = floor(hash(cell * 1.73 + uGrid.z + 3.1) * (uAtN - .001));
  vec3 bc = PAL[int(floor(hash(cell * 2.31 + uGrid.z) * 6.999))] * .82;
  vec2 cu = (f - .5) / (1. + .4 * (1. - pop)) + vec2(.5, .47);
  vec4 b = vec4(0);
  if(cu.x > 0. && cu.y > 0. && cu.x < 1. && cu.y < 1.){ vec2 au = (vec2(mod(id, 10.), floor(id / 10.)) + clamp(cu, .02, .98)) / vec2(10., 8.); b = textureLod(uAtlas, au, uGridP.x); }
  vec3 cc = bc * (1. - b.a) + b.rgb;
  cc += (1. - pop) * .75;
  cc = mix(cc, 1. - cc, uGridP.y * step(.55, hash(cell + floor(uT * 7.) + uGrid.z)));
  vec2 e = min(f, 1. - f); cc *= smoothstep(0., uGridP.z, min(e.x, e.y)) * .85 + .15;
  return mix(col, cc, uGrid.w);
}

void main(){
  vec2 P = (vUv - .5) * uRes; P.y = -P.y;
  vec3 col = background(P);
  float vg = length((vUv - .5) * vec2(uRes.x / uRes.y, 1.));
  col *= 1. - .55 * smoothstep(.2, 1., vg);
  col = mix(col, vec3(1., .97, .92), uBgFlash);
  col = grid(col, P);
  col = wall(col, P);
  if(uTxtP.z < .5) col = word(col, P);
  if(uShad.w > .001){ vec2 d = (P - uShad.xy) / vec2(uShad.z, uShad.z * .2); col *= 1. - uShad.w * exp(-dot(d, d) * 1.5); }
  if(uDrop.z > .001 && uA.x > .002){
    vec2 uv = (uM0 * vec3(yawP(P - uDrop.xy, uYaw.x), 1.)).xy;
    float a = (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) ? 0. : textureLod(uFit0, uv, 3.5).a;
    col *= 1. - uDrop.z * a * uA.x;
  }
  for(int s = 0; s < 2; s++){
    float al = s == 0 ? uA.x : uA.y; if(al < .002) continue;
    vec2 uvC; vec4 d;
    if(s == 0) d = sprite(uFit0, uM0, uM0p, uYaw.x, P, uvC); else d = sprite(uFit1, uM1, uM1p, uYaw.y, P, uvC);
    float ga = s == 0 ? textureLod(uFit0, clamp(uvC, 0., 1.), 4.).a : textureLod(uFit1, clamp(uvC, 0., 1.), 4.).a;
    if(uvC.x < -.05 || uvC.y < -.05 || uvC.x > 1.05 || uvC.y > 1.05) ga = 0.;
    col += uGlowC * clamp(ga * 1.5 - d.a, 0., 1.) * uGlow * al;
    if(uEcho > .001){
      vec2 c = vec2(.51, .56);
      for(int k = 1; k < 4; k++){
        vec2 ue = c + (uvC - c) / (1. + float(k) * .075);
        float ea = s == 0 ? textureLod(uFit0, clamp(ue, 0., 1.), 1.5).a : textureLod(uFit1, clamp(ue, 0., 1.), 1.5).a;
        if(ue.x < 0. || ue.y < 0. || ue.x > 1. || ue.y > 1.) ea = 0.;
        col += uTint * ea * uEcho * (.3 / float(k)) * al * (1. - d.a);
      }
    }
    col = col * (1. - d.a * al) + d.rgb * al;
  }
  if(uTxtP.z > .5) col = word(col, P);
  if(uOvA > .002){
    vec4 ov = texture(uOv, vec2(vUv.x, 1. - vUv.y));
    if(uSweep.z > .001){ float sx = vUv.x + (1. - vUv.y) * .3; ov.rgb += ov.a * exp(-pow((sx - uSweep.x) / uSweep.y, 2.)) * uSweep.z * vec3(1., .93, .82); }
    col = col * (1. - ov.a * uOvA) + ov.rgb * uOvA;
  }
  o = vec4(col, 1.);
}`;

export const PRE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx; uniform float uTh;
void main(){
  vec3 c = texture(uS, vUv + uTx * vec2(-1,-1)).rgb + texture(uS, vUv + uTx * vec2(1,-1)).rgb + texture(uS, vUv + uTx * vec2(-1,1)).rgb + texture(uS, vUv + uTx).rgb;
  c *= .25; float br = max(dot(c, vec3(.299, .587, .114)), max(c.r, max(c.g, c.b)) * .7);
  o = vec4(c * smoothstep(uTh - .18, uTh + .2, br), 1.);
}`;

export const DOWN = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx;
void main(){
  vec3 c = texture(uS, vUv).rgb * 4.;
  c += texture(uS, vUv - uTx).rgb + texture(uS, vUv + uTx).rgb + texture(uS, vUv + vec2(uTx.x, -uTx.y)).rgb + texture(uS, vUv - vec2(uTx.x, -uTx.y)).rgb;
  o = vec4(c / 8., 1.);
}`;

export const UP = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx;
void main(){
  vec3 c = texture(uS, vUv + vec2(-uTx.x * 2., 0)).rgb + texture(uS, vUv + vec2(uTx.x * 2., 0)).rgb + texture(uS, vUv + vec2(0, -uTx.y * 2.)).rgb + texture(uS, vUv + vec2(0, uTx.y * 2.)).rgb;
  c += (texture(uS, vUv + uTx).rgb + texture(uS, vUv - uTx).rgb + texture(uS, vUv + vec2(uTx.x, -uTx.y)).rgb + texture(uS, vUv - vec2(uTx.x, -uTx.y)).rgb) * 2.;
  o = vec4(c / 12., 1.);
}`;

export const COMP = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uS, uBl; uniform vec2 uRes, uShake; uniform float uT, uBloom, uFlash, uInv, uRGB, uZB, uGlitch, uSat, uBars; uniform vec3 uLeak;
float h11(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float hash(vec2 p){ p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
void main(){
  vec2 uv = vUv + uShake;
  if(uGlitch > .001){
    float band = floor(uv.y * 26.); float r = h11(band + floor(uT * 24.) * 7.13);
    if(r > 1. - uGlitch * .55) uv.x += (h11(band * 3.1 + floor(uT * 24.)) - .5) * .12 * uGlitch;
  }
  vec2 d = uv - .5; vec3 c = vec3(0);
  for(int k = 0; k < 8; k++){
    vec2 u = .5 + d * (1. - uZB * float(k) / 7. * .16); vec2 off = d * uRGB * .035;
    c.r += texture(uS, u + off).r; c.g += texture(uS, u).g; c.b += texture(uS, u - off).b;
  }
  c /= 8.;
  c += texture(uBl, uv).rgb * uBloom;
  c = c / (1. + c * .12) * 1.08;
  c = mix(vec3(dot(c, vec3(.299, .587, .114))), c, uSat);
  if(uLeak.x > .001){
    vec2 lp = vUv - .5; float a = uLeak.y;
    vec2 c1 = vec2(cos(a) * .75, sin(a * 1.3) * .55), c2 = vec2(cos(a * .7 + 2.) * .8, sin(a * .9 + 1.) * .6);
    float l = exp(-dot(lp - c1, lp - c1) * 4.) + .7 * exp(-dot(lp - c2, lp - c2) * 6.);
    c += mix(vec3(.35, .6, 1.), vec3(1., .45, .8), uLeak.z) * l * uLeak.x;
  }
  c = mix(c, 1. - c, uInv);
  c = mix(c, vec3(1., .98, .95), uFlash);
  c *= 1. - .35 * smoothstep(.35, 1.05, length(d * vec2(uRes.x / uRes.y, 1.)));
  c += (hash(vUv * uRes + fract(uT * 13.) * 71.) - .5) * .045;
  if(uBars > .001){ float b = uBars * .11; c *= smoothstep(b, b + .002, vUv.y) * smoothstep(b, b + .002, 1. - vUv.y); }
  o = vec4(c, 1.);
}`;
