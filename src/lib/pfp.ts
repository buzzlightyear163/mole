import { config } from '../config';
import { fitAt } from './fits';
import { getImage, makeCanvas, seeded } from './util';

export const SIZE = 1024;
const CROP = config.pfp.crops;

export interface PfpState {
  fit: number;
  bg: string;
  glow: boolean;
  close: boolean;
}

/* ------------------------------------------------------------------ */
/*  Inbyggda bakgrunder (ritas i kod, inga bildfiler behövs)            */
/* ------------------------------------------------------------------ */
type Painter = (g: CanvasRenderingContext2D, S: number) => void;

const lin = (g: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][]) => {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
};
const heart = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  g.fill();
};
const star = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
};

const PAINTERS: Record<string, { paint: Painter; glow: string }> = {
  sunset: {
    glow: '#FFA265',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#2b1055'],
        [0.45, '#d4436a'],
        [0.7, '#ff9a4d'],
        [1, '#ffd27a'],
      ]);
      g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(255,240,200,.9)';
      g.beginPath();
      g.arc(S * 0.5, S * 0.68, S * 0.16, 0, 7);
      g.fill();
      g.fillStyle = '#2a1430';
      g.beginPath();
      g.moveTo(0, S * 0.78);
      for (let x = 0; x <= S; x += S / 16) g.lineTo(x, S * (0.76 + 0.04 * Math.sin(x * 0.012)));
      g.lineTo(S, S);
      g.lineTo(0, S);
      g.fill();
    },
  },
  ocean: {
    glow: '#73BAF1',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S * 0.6, [
        [0, '#3a7bd5'],
        [1, '#a8e0ff'],
      ]);
      g.fillRect(0, 0, S, S * 0.6);
      g.fillStyle = lin(g, S * 0.6, S, [
        [0, '#1c6ea4'],
        [1, '#0a2d52'],
      ]);
      g.fillRect(0, S * 0.6, S, S * 0.4);
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 3;
      for (let i = 0; i < 18; i++) {
        const y = S * 0.62 + i * i * 1.3;
        g.beginPath();
        g.moveTo(S * 0.3 + Math.sin(i) * 60, y);
        g.lineTo(S * 0.7 + Math.cos(i) * 60, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.85)';
      [
        [0.2, 0.18, 70],
        [0.75, 0.25, 90],
      ].forEach(([x, y, r]) => {
        g.beginPath();
        g.ellipse(S * x, S * y, r * 1.6, r * 0.5, 0, 0, 7);
        g.fill();
      });
    },
  },
  stars: {
    glow: '#C065FF',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#1a0b3d'],
        [1, '#6b2fa8'],
      ]);
      g.fillRect(0, 0, S, S);
      const r = seeded(11);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = i % 3 ? 'rgba(255,240,180,.9)' : 'rgba(255,140,200,.9)';
        if (i % 3) star(g, r() * S, r() * S, 6 + r() * 16);
        else heart(g, r() * S, r() * S, 14 + r() * 22);
      }
    },
  },
  hearts: {
    glow: '#67E1FD',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#5ec8ff'],
        [1, '#1b58d8'],
      ]);
      g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(255,255,255,.35)';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) heart(g, (x + (y % 2) * 0.5) * (S / 7), y * (S / 7) - 20, 52);
    },
  },
  halftone: {
    glow: '#FF7A1A',
    paint(g, S) {
      g.fillStyle = '#1a0a02';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#ff7a1a';
      const n = 26;
      const c = S / n;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const d = Math.hypot(x - n / 2, y - n / 2) / (n / 2);
          const r = c * 0.46 * Math.max(0, 1.1 - d);
          if (r < 0.6) continue;
          g.beginPath();
          g.arc((x + 0.5) * c, (y + 0.5) * c, r, 0, 7);
          g.fill();
        }
    },
  },
  rays: {
    glow: '#FE66BD',
    paint(g, S) {
      g.fillStyle = '#ff8a3a';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#ffd36b';
      for (let i = 0; i < 18; i++) {
        const a0 = (i / 18) * Math.PI * 2,
          a1 = a0 + Math.PI / 18;
        g.beginPath();
        g.moveTo(S / 2, S * 0.45);
        g.lineTo(S / 2 + Math.cos(a0) * S, S * 0.45 + Math.sin(a0) * S);
        g.lineTo(S / 2 + Math.cos(a1) * S, S * 0.45 + Math.sin(a1) * S);
        g.fill();
      }
      const rg = g.createRadialGradient(S / 2, S * 0.45, 0, S / 2, S * 0.45, S * 0.5);
      rg.addColorStop(0, 'rgba(255,255,255,.9)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);
    },
  },
  synth: {
    glow: '#FF4FA3',
    paint(g, S) {
      const hz = S * 0.62;
      g.fillStyle = lin(g, 0, hz, [
        [0, '#12021f'],
        [1, '#5a0e5e'],
      ]);
      g.fillRect(0, 0, S, hz);
      const sun = lin(g, hz - S * 0.36, hz, [
        [0, '#ffe25a'],
        [1, '#ff2f8a'],
      ]);
      g.fillStyle = sun;
      g.beginPath();
      g.arc(S / 2, hz - S * 0.02, S * 0.26, Math.PI, 0);
      g.fill();
      g.fillStyle = '#12021f';
      for (let i = 0; i < 6; i++) g.fillRect(0, hz - S * 0.03 - i * i * 6 - i * 10, S, 4 + i * 2);
      g.fillStyle = '#16021f';
      g.fillRect(0, hz, S, S - hz);
      g.strokeStyle = '#ff3fb4';
      g.lineWidth = 3;
      for (let i = -12; i <= 12; i++) {
        g.beginPath();
        g.moveTo(S / 2 + i * 20, hz);
        g.lineTo(S / 2 + i * 150, S);
        g.stroke();
      }
      for (let i = 1; i < 12; i++) {
        const y = hz + (S - hz) * Math.pow(i / 11, 2);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(S, y);
        g.stroke();
      }
    },
  },
  checker: {
    glow: '#68FE66',
    paint(g, S) {
      g.fillStyle = '#0d0d12';
      g.fillRect(0, 0, S, S);
      g.save();
      g.translate(S / 2, S / 2);
      g.rotate(0.35);
      g.fillStyle = '#5cff7a';
      const c = S / 7;
      for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) if ((x + y) % 2 === 0) g.fillRect(x * c, y * c, c, c);
      g.restore();
      const rg = g.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.75);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, 'rgba(0,0,0,.6)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);
    },
  },
  aurora: {
    glow: '#6BCFF9',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#030b1e'],
        [1, '#0b2a3d'],
      ]);
      g.fillRect(0, 0, S, S);
      g.filter = 'blur(40px)';
      [
        ['rgba(60,255,170,.55)', 0.3],
        ['rgba(80,140,255,.5)', 0.45],
        ['rgba(200,90,255,.45)', 0.58],
      ].forEach(([c, y], i) => {
        g.strokeStyle = c as string;
        g.lineWidth = 90;
        g.beginPath();
        for (let x = -50; x <= S + 50; x += 20) g.lineTo(x, S * (y as number) + Math.sin(x * 0.006 + i * 2) * 80);
        g.stroke();
      });
      g.filter = 'none';
      const r = seeded(5);
      g.fillStyle = 'rgba(255,255,255,.8)';
      for (let i = 0; i < 90; i++) g.fillRect(r() * S, r() * S * 0.7, 2, 2);
    },
  },
  blackhole: {
    glow: '#8E72F2',
    paint(g, S) {
      g.fillStyle = '#05030c';
      g.fillRect(0, 0, S, S);
      const r = seeded(9);
      g.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 160; i++) g.fillRect(r() * S, r() * S, 1.5, 1.5);
      g.save();
      g.translate(S / 2, S * 0.42);
      g.scale(1, 0.35);
      for (let i = 0; i < 6; i++) {
        g.strokeStyle = `rgba(${255 - i * 20},${150 - i * 15},${255},${0.5 - i * 0.06})`;
        g.lineWidth = 30 - i * 3;
        g.beginPath();
        g.arc(0, 0, S * (0.22 + i * 0.05), 0, 7);
        g.stroke();
      }
      g.restore();
      g.fillStyle = '#000';
      g.beginPath();
      g.arc(S / 2, S * 0.42, S * 0.13, 0, 7);
      g.fill();
    },
  },
  rainbow: {
    glow: '#6975FB',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#8ed1ff'],
        [1, '#e8f6ff'],
      ]);
      g.fillRect(0, 0, S, S);
      ['#ff4b4b', '#ff9f2e', '#ffe14b', '#55e07a', '#4ba3ff', '#8a5bff'].forEach((c, i) => {
        g.strokeStyle = c;
        g.lineWidth = 34;
        g.beginPath();
        g.arc(S / 2, S * 0.9, S * (0.62 - i * 0.034), Math.PI, 0);
        g.stroke();
      });
      g.fillStyle = '#5bbf5a';
      g.beginPath();
      g.ellipse(S * 0.25, S * 1.02, S * 0.45, S * 0.26, 0, 0, 7);
      g.ellipse(S * 0.8, S * 1.05, S * 0.45, S * 0.28, 0, 0, 7);
      g.fill();
    },
  },
  mint: {
    glow: '#7CF5C8',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#c8fff0'],
        [1, '#5fd6b0'],
      ]);
      g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(255,255,255,.35)';
      const r = seeded(3);
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.arc(r() * S, r() * S, 30 + r() * 90, 0, 7);
        g.fill();
      }
    },
  },
  prism: {
    glow: '#65A8FF',
    paint(g, S) {
      g.fillStyle = lin(g, 0, S, [
        [0, '#0b1230'],
        [1, '#1f3c88'],
      ]);
      g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = 'lighter';
      ['rgba(255,60,60,.35)', 'rgba(255,200,60,.35)', 'rgba(60,255,120,.35)', 'rgba(60,160,255,.35)', 'rgba(180,80,255,.35)'].forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(S * 0.1, S * 0.2);
        g.lineTo(S, S * (0.35 + i * 0.12));
        g.lineTo(S, S * (0.43 + i * 0.12));
        g.fill();
      });
      g.globalCompositeOperation = 'source-over';
    },
  },
};

export const ROOM_GLOW = '#9CCBFF';

export interface BgDef {
  key: string;
  name: string;
  glow: string;
  img?: string;
}

export const BGS: BgDef[] = [
  { key: 'room', name: config.pfp.roomName, glow: ROOM_GLOW },
  ...config.pfp.backgrounds
    .filter((b) => b.img || b.key === 'blur' || PAINTERS[b.key])
    .map((b) => ({ key: b.key, name: b.name, img: b.img, glow: b.glow || PAINTERS[b.key]?.glow || '#9CCBFF' })),
];

const bgCache = new Map<string, Promise<HTMLCanvasElement>>();

/** bakgrund som 1024-canvas (cachad) */
export function bgCanvas(key: string): Promise<HTMLCanvasElement> {
  let p = bgCache.get(key);
  if (p) return p;
  p = (async () => {
    const c = makeCanvas(SIZE, SIZE);
    const g = c.getContext('2d')!;
    const def = BGS.find((b) => b.key === key);
    if (def?.img) {
      const im = await getImage(def.img);
      const s = Math.max(SIZE / im.naturalWidth, SIZE / im.naturalHeight);
      g.drawImage(im, (SIZE - im.naturalWidth * s) / 2, (SIZE - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
    } else if (key === 'blur' || key === 'room') {
      const room = await getImage(config.room);
      if (key === 'room') g.drawImage(room, 0, 0, SIZE, SIZE);
      else {
        const t = makeCanvas(40, 40);
        t.getContext('2d')!.drawImage(room, 0, 0, 40, 40);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(t, -SIZE * 0.08, -SIZE * 0.08, SIZE * 1.16, SIZE * 1.16);
        g.fillStyle = 'rgba(8,4,2,.38)';
        g.fillRect(0, 0, SIZE, SIZE);
      }
    } else PAINTERS[key]?.paint(g, SIZE);
    return c;
  })();
  p.catch(() => bgCache.delete(key));
  bgCache.set(key, p);
  return p;
}

/** liten miniatyr till bakgrundsknapparna */
export async function bgThumb(key: string, c: HTMLCanvasElement) {
  const src = await bgCanvas(key);
  const g = c.getContext('2d')!;
  if (key === 'room') g.drawImage(src, 240, 260, 600, 600, 0, 0, c.width, c.height);
  else g.drawImage(src, 0, 0, c.width, c.height);
}

/** komponera en pfp på canvasen */
export async function renderPfp(canvas: HTMLCanvasElement, st: PfpState, isCurrent: () => boolean) {
  const [fit, bg] = await Promise.all([getImage(fitAt(st.fit).src), bgCanvas(st.bg)]);
  if (!isCurrent()) return;
  const g = canvas.getContext('2d')!;
  const crop = st.close ? CROP.close : CROP.body;
  const draw = (im: CanvasImageSource, w: number) => {
    const k = w / 1024;
    g.drawImage(im, crop.x * k, crop.y * k, crop.s * k, crop.s * k, 0, 0, SIZE, SIZE);
  };
  g.save();
  g.clearRect(0, 0, SIZE, SIZE);
  if (st.bg === 'room') draw(bg, SIZE);
  else {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bg, 0, 0, SIZE, SIZE);
  }
  // golvskugga
  const k = SIZE / crop.s;
  const sx = (505 - crop.x) * k,
    sy = (852 - crop.y) * k,
    rx = 170 * k,
    ry = 26 * k;
  if (sy - ry < SIZE) {
    g.save();
    g.translate(sx, sy);
    g.scale(1, ry / rx);
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    sh.addColorStop(0, 'rgba(0,0,0,.38)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const w = fit.naturalWidth;
  if (st.glow) {
    g.save();
    g.shadowColor = BGS.find((b) => b.key === st.bg)?.glow || ROOM_GLOW;
    g.shadowBlur = 61.44;
    g.globalAlpha = 0.9;
    draw(fit, w);
    g.shadowBlur = 20.48;
    draw(fit, w);
    g.restore();
  }
  draw(fit, w);
  const vg = g.createRadialGradient(512, 512, 430, 512, 512, 778);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = vg;
  g.fillRect(0, 0, SIZE, SIZE);
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  "random"-rullningens effekter (WebGL ovanpå bilden)                 */
/* ------------------------------------------------------------------ */
const FX_FRAG = `precision mediump float;varying vec2 v;uniform sampler2D tx;uniform float t,zb,rgb,fl,gli,iv,bl;uniform vec2 sk;
float h(float x){return fract(sin(x*127.1)*43758.5453);}
void main(){vec2 uv=vec2(v.x,1.-v.y)+sk;
if(gli>.001){float b=floor(uv.y*24.);if(h(b+floor(t*30.)*7.13)>1.-gli*.6)uv.x+=(h(b*3.1+floor(t*30.))-.5)*.16*gli;}
vec2 d=uv-.5;vec3 c=vec3(0.);
for(int k=0;k<8;k++){float s=1.-zb*float(k)/7.*.2;vec2 u=.5+d*s;vec2 o=d*rgb*.045;c.r+=texture2D(tx,u+o).r;c.g+=texture2D(tx,u).g;c.b+=texture2D(tx,u-o).b;}
c/=8.;vec3 g2=texture2D(tx,uv,4.5).rgb;c+=max(g2-.42,0.)*bl*1.8;
c=mix(c,1.-c,iv);c=mix(c,vec3(1.,.97,.92),fl);
c*=1.-.35*smoothstep(.35,.75,length(d))*bl;gl_FragColor=vec4(c,1.);}`;

export class RollFx {
  private c: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private tex: WebGLTexture | null = null;
  private raf = 0;
  private on = false;
  private at = -1e9;
  private final = false;
  private inv = false;
  private idle = 0;
  private okState: boolean | null = null;

  constructor(private frame: HTMLElement, private src: HTMLCanvasElement) {}

  private setup() {
    if (this.okState !== null) return this.okState;
    this.okState = false;
    try {
      const c = document.createElement('canvas');
      c.className = 'fx';
      this.frame.appendChild(c);
      const gl = c.getContext('webgl', { antialias: false, premultipliedAlpha: false });
      if (!gl) return false;
      const sh = (type: number, s: string) => {
        const x = gl.createShader(type)!;
        gl.shaderSource(x, s);
        gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'sh');
        return x;
      };
      const p = gl.createProgram()!;
      gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FX_FRAG));
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(p);
      ['tx', 't', 'zb', 'rgb', 'fl', 'gli', 'iv', 'bl', 'sk'].forEach((n) => (this.u[n] = gl.getUniformLocation(p, n)));
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.u.tx, 0);
      this.c = c;
      this.gl = gl;
      this.okState = true;
    } catch (e) {
      console.warn('roll fx off', e);
    }
    return this.okState;
  }

  private loop = (now: number) => {
    if (!this.on) {
      this.raf = 0;
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
    const gl = this.gl!,
      c = this.c!,
      u = this.u;
    const px = Math.round((c.clientWidth || 300) * Math.min(devicePixelRatio || 1, 1.5));
    if (c.width !== px) c.width = c.height = px;
    gl.viewport(0, 0, px, px);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.src);
    gl.generateMipmap(gl.TEXTURE_2D);
    const dt = Math.max(0, (now - this.at) / 1000);
    const e = (v: number, k: number) => v * Math.exp(-dt * k);
    const h = this.idle;
    let zb, rgb, fl, gli, bl, sk;
    if (this.final) {
      zb = e(0.95, 4);
      rgb = 0.12 + e(2, 3.5);
      fl = e(0.92, 5);
      gli = e(0.45, 6);
      bl = 0.25 + e(1.7, 2.6);
      sk = e(24, 6);
    } else {
      zb = 0.18 * h + e(0.6, 8);
      rgb = 0.25 + 0.4 * h + e(1.4, 6);
      fl = e(0.34, 12);
      gli = 0.3 * h + e(0.55, 5);
      bl = 0.4 + e(0.6, 6);
      sk = e(9, 10) + 2 * h;
    }
    const a = Math.random() * 6.283,
      s = sk / Math.max(1, c.clientWidth);
    gl.uniform1f(u.t, now / 1000);
    gl.uniform1f(u.zb, zb);
    gl.uniform1f(u.rgb, rgb);
    gl.uniform1f(u.fl, fl);
    gl.uniform1f(u.gli, gli);
    gl.uniform1f(u.iv, this.inv && dt < 0.07 ? 0.9 : 0);
    gl.uniform1f(u.bl, bl);
    gl.uniform2f(u.sk, Math.cos(a) * s, Math.sin(a) * s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  start() {
    if (!this.setup()) return false;
    this.on = true;
    this.idle = 1;
    this.final = false;
    this.at = -1e9;
    this.c!.classList.add('on');
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
    return true;
  }

  cut(final: boolean, invert: boolean) {
    this.idle = 0;
    this.final = final;
    this.inv = invert;
    this.at = performance.now();
  }

  stop() {
    if (!this.c) return;
    this.c.classList.remove('on');
    setTimeout(() => {
      if (!this.c!.classList.contains('on')) this.on = false;
    }, 420);
  }
}
