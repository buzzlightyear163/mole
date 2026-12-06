import { config } from '../../config';
import { atlas, fitAt } from '../fits';
import type { Frame } from './frame';
import { COMP, DOWN, PRE, SCENE, UP, VERT } from './shaders';
import { wordCanvas } from './text';

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
type FitTex = { tex: WebGLTexture | null; used: number; loading: boolean };

/** WebGL2-renderare för edit-bakgrunden */
export class Renderer {
  gl!: WebGL2RenderingContext;
  ok = false;
  private progs: Record<'scene' | 'pre' | 'down' | 'up' | 'comp', Prog> = {} as never;
  private half: 'f16' | 'u8' = 'u8';
  private w = 0;
  private h = 0;
  dpr = 1;
  private scene: Target | null = null;
  private chain: Target[] = [];
  private blank!: WebGLTexture;
  private room!: WebGLTexture;
  private wordF!: WebGLTexture;
  private wordO!: WebGLTexture;
  private atlasTex!: WebGLTexture;
  private atlasVer = -1;
  private ovTex!: WebGLTexture;
  private fits = new Map<number, FitTex>();
  private maxFits = innerWidth < 700 ? 14 : 22;
  private prevM: { k0: number; m0: Float32Array | null; k1: number; m1: Float32Array | null } = { k0: -1, m0: null, k1: -1, m1: null };
  private lastGood: { a: number; b: number } = { a: -1, b: -1 };

  constructor(private canvas: HTMLCanvasElement) {}

  init(): boolean {
    try {
      const gl = this.canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        powerPreference: 'high-performance',
      });
      if (!gl) return false;
      this.gl = gl;
      this.half = gl.getExtension('EXT_color_buffer_float') ? 'f16' : 'u8';
      gl.getExtension('OES_texture_float_linear');
      this.progs.scene = this.program(SCENE);
      this.progs.pre = this.program(PRE);
      this.progs.down = this.program(DOWN);
      this.progs.up = this.program(UP);
      this.progs.comp = this.program(COMP);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const px = document.createElement('canvas');
      px.width = px.height = 4;
      this.blank = this.texture(px, true, true);
      this.room = this.blank;
      this.wordF = this.wordO = this.atlasTex = this.blank;
      this.ovTex = this.texture(px, false, true);
      this.buildWords();
      const im = new Image();
      im.onload = () => {
        this.room = this.texture(im, true, false);
      };
      im.src = config.room;
      this.ok = true;
      return true;
    } catch (e) {
      console.warn('edit off', e);
      return false;
    }
  }

  private shader(type: number, src: string) {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  }

  private program(frag: string): Prog {
    const gl = this.gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, this.shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, this.shader(gl.FRAGMENT_SHADER, frag));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    const u: Prog['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i)!;
      u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  private texture(src: TexImageSource, mip: boolean, premul: boolean) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (this.half === 'f16') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }

  private drop(t: Target | null) {
    if (!t) return;
    this.gl.deleteTexture(t.t);
    this.gl.deleteFramebuffer(t.f);
  }

  buildWords() {
    if (!this.ok && !this.gl) return;
    const f = this.texture(wordCanvas(false), true, true);
    const o = this.texture(wordCanvas(true), true, true);
    if (this.wordF && this.wordF !== this.blank) this.gl.deleteTexture(this.wordF);
    if (this.wordO && this.wordO !== this.blank) this.gl.deleteTexture(this.wordO);
    this.wordF = f;
    this.wordO = o;
  }

  /** CSS-storlek */
  get size() {
    return [this.w / this.dpr, this.h / this.dpr] as const;
  }

  resize() {
    const mob = innerWidth < 700;
    this.dpr = Math.min(window.devicePixelRatio || 1, mob ? 1.3 : 1.5);
    const w = Math.max(2, Math.round(innerWidth * this.dpr));
    const h = Math.max(2, Math.round(innerHeight * this.dpr));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.drop(this.scene);
    this.chain.forEach((t) => this.drop(t));
    this.chain = [];
    this.scene = this.target(w, h);
    let a = w >> 1,
      b = h >> 1;
    for (let i = 0; i < 6 && a > 8 && b > 8; i++) {
      this.chain.push(this.target(a, b));
      a >>= 1;
      b >>= 1;
    }
  }

  /** se till att en fit-textur laddas (returnerar textur om klar) */
  want(i: number): WebGLTexture | null {
    const idx = fitAt(i).i;
    let e = this.fits.get(idx);
    if (e) {
      e.used = performance.now();
      return e.tex;
    }
    e = { tex: null, used: performance.now(), loading: true };
    this.fits.set(idx, e);
    const entry = e;
    (async () => {
      const size = innerWidth < 700 ? 768 : 1024;
      let src: TexImageSource;
      try {
        const blob = await (await fetch(fitAt(idx).src)).blob();
        src = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', premultiplyAlpha: 'premultiply' });
        entry.tex = this.texture(src, true, false);
        (src as ImageBitmap).close?.();
      } catch {
        const im = await new Promise<HTMLImageElement>((res, rej) => {
          const x = new Image();
          x.onload = () => res(x);
          x.onerror = rej;
          x.src = fitAt(idx).src;
        });
        entry.tex = this.texture(im, true, true);
      }
      entry.loading = false;
      this.evict();
    })().catch(() => this.fits.delete(idx));
    return null;
  }

  private evict() {
    if (this.fits.size <= this.maxFits) return;
    const keep = new Set([this.lastGood.a, this.lastGood.b]);
    const list = [...this.fits.entries()].filter(([k, v]) => v.tex && !keep.has(k)).sort((a, b) => a[1].used - b[1].used);
    while (this.fits.size > this.maxFits && list.length) {
      const [k, v] = list.shift()!;
      if (v.tex) this.gl.deleteTexture(v.tex);
      this.fits.delete(k);
    }
  }

  ready(i: number) {
    return !!this.fits.get(fitAt(i).i)?.tex;
  }

  private matrix(tx: number, ty: number, s: number, rot: number) {
    const a = Math.cos(-rot) / s,
      b = Math.sin(-rot) / s;
    return new Float32Array([a, b, 0, -b, a, 0, 0.51 - (a * tx - b * ty), 0.56 - (b * tx + a * ty), 1]);
  }

  /** rita en bildruta. overlay = canvas med texter (null = oförändrad) */
  draw(F: Frame, t: number, calm: number, overlay: HTMLCanvasElement | null) {
    const gl = this.gl;
    const P = this.progs;
    const k = 1 - 0.8 * calm;

    if (overlay) {
      gl.bindTexture(gl.TEXTURE_2D, this.ovTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, overlay);
    }
    if (atlas.canvas && atlas.version !== this.atlasVer) {
      this.atlasVer = atlas.version;
      if (this.atlasTex !== this.blank) gl.deleteTexture(this.atlasTex);
      this.atlasTex = this.texture(atlas.canvas, true, true);
    }

    // texturer för maskoten (fall tillbaka till senaste bra om nästa inte laddats)
    let i0 = fitAt(F.s0.fit).i;
    let t0 = this.want(i0);
    if (!t0 && this.lastGood.a >= 0) {
      i0 = this.lastGood.a;
      t0 = this.fits.get(i0)?.tex ?? null;
    }
    const i1 = F.s1 ? fitAt(F.s1.fit).i : -1;
    const t1 = F.s1 ? this.want(i1) : null;
    const hasSprite = !!t0;
    if (t0) this.lastGood = { a: i0, b: i1 };

    const M0 = this.matrix(F.s0.tx, F.s0.ty, F.s0.s, F.s0.rot);
    const M0p: Float32Array = this.prevM.k0 === i0 && this.prevM.m0 ? this.prevM.m0 : M0;
    let M1: Float32Array = M0,
      M1p: Float32Array = M0;
    if (F.s1 && t1) {
      M1 = this.matrix(F.s1.tx, F.s1.ty, F.s1.s, F.s1.rot);
      M1p = this.prevM.k1 === i1 && this.prevM.m1 ? this.prevM.m1 : M1;
    }
    this.prevM = { k0: i0, m0: M0, k1: t1 ? i1 : -1, m1: t1 ? M1 : null };

    const [W, H] = this.size;
    const sc = this.scene!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sc.f);
    gl.viewport(0, 0, this.w, this.h);
    gl.disable(gl.BLEND);
    const S = P.scene;
    gl.useProgram(S.p);
    const binds: [WebGLTexture, string][] = [
      [this.room, 'uRoom'],
      [t0 || this.blank, 'uFit0'],
      [t1 || t0 || this.blank, 'uFit1'],
      [this.wordF, 'uWordF'],
      [this.wordO, 'uWordO'],
      [this.atlasTex, 'uAtlas'],
      [this.ovTex, 'uOv'],
    ];
    binds.forEach(([tex, name], n) => {
      gl.activeTexture(gl.TEXTURE0 + n);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(S.u[name], n);
    });
    const u = S.u;
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniformMatrix3fv(u.uM0, false, M0);
    gl.uniformMatrix3fv(u.uM0p, false, M0p);
    gl.uniformMatrix3fv(u.uM1, false, M1);
    gl.uniformMatrix3fv(u.uM1p, false, M1p);
    gl.uniform2f(u.uYaw, F.s0.yaw || 0, (F.s1 && F.s1.yaw) || 0);
    gl.uniform2f(u.uA, hasSprite ? F.s0.a : 0, F.s1 && t1 ? F.s1.a : 0);
    gl.uniform4f(u.uTxt, F.txtX + F.shake[0] * W * 0.6, F.txtY + F.shake[1] * H * 0.6, F.txtW, F.txtW / 3.2);
    gl.uniform3f(u.uTxtP, F.txt, F.txtO, F.txtFront);
    gl.uniform3fv(u.uTint, F.tint);
    gl.uniform3f(u.uGlowC, 0.5 * (0.45 + F.tint[0]), 0.5 * (0.72 + F.tint[1]), 0.5 * (1 + F.tint[2]));
    gl.uniform1f(u.uBgDark, F.bgDark);
    gl.uniform1f(u.uBgFlash, F.bgFlash * k);
    gl.uniform1f(u.uGlow, F.glow);
    gl.uniform1f(u.uEcho, F.echo);
    gl.uniform1f(u.uT, t);
    gl.uniform1f(u.uBgMix, F.s1 && t1 ? F.bgMix : 0);
    gl.uniform1i(u.uBg, F.bg);
    gl.uniform3fv(u.uBgA, F.bgA);
    gl.uniform3fv(u.uBgB, F.bgB);
    gl.uniform4fv(u.uBgP, F.bgP);
    gl.uniform4f(u.uWall, F.wallRows, F.wallH, F.wallGap, F.wall);
    gl.uniform4f(u.uWallO, F.wallOff[0], F.wallOff[1], F.wallY, F.wallMode);
    gl.uniform3fv(u.uWallC, F.wallC);
    const cell = W / F.gridN;
    gl.uniform4f(u.uGrid, F.gridN, F.gridRev, F.gridSeed, F.grid);
    gl.uniform3f(u.uGridP, Math.max(0, Math.log2(256 / (cell * this.dpr))), F.gridInv, 0.025);
    // golvskugga under fötterna
    const c = Math.cos(F.s0.rot),
      s = Math.sin(F.s0.rot);
    const fx = (0.495 - 0.51) * F.s0.s,
      fy = (0.835 - 0.56) * F.s0.s;
    gl.uniform4f(u.uShad, F.s0.tx + c * fx - s * fy, F.s0.ty + s * fx + c * fy, 0.2 * F.s0.s, F.shad * F.s0.a);
    gl.uniform3f(u.uDrop, 0.018 * F.s0.s, 0.022 * F.s0.s, F.drop);
    gl.uniform1f(u.uOvA, F.ovA);
    gl.uniform3fv(u.uSweep, F.sweep);
    gl.uniform1f(u.uAtN, atlas.N);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // bloom
    const ch = this.chain;
    gl.useProgram(P.pre.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ch[0].f);
    gl.viewport(0, 0, ch[0].w, ch[0].h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sc.t);
    gl.uniform1i(P.pre.u.uS, 0);
    gl.uniform2f(P.pre.u.uTx, 0.5 / this.w, 0.5 / this.h);
    gl.uniform1f(P.pre.u.uTh, 0.8);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(P.down.p);
    for (let n = 1; n < ch.length; n++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ch[n].f);
      gl.viewport(0, 0, ch[n].w, ch[n].h);
      gl.bindTexture(gl.TEXTURE_2D, ch[n - 1].t);
      gl.uniform1i(P.down.u.uS, 0);
      gl.uniform2f(P.down.u.uTx, 1 / ch[n - 1].w, 1 / ch[n - 1].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.useProgram(P.up.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let n = ch.length - 1; n > 0; n--) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ch[n - 1].f);
      gl.viewport(0, 0, ch[n - 1].w, ch[n - 1].h);
      gl.bindTexture(gl.TEXTURE_2D, ch[n].t);
      gl.uniform1i(P.up.u.uS, 0);
      gl.uniform2f(P.up.u.uTx, 0.5 / ch[n].w, 0.5 / ch[n].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);

    // komposit till skärm
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    const C = P.comp;
    gl.useProgram(C.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sc.t);
    gl.uniform1i(C.u.uS, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, ch[0].t);
    gl.uniform1i(C.u.uBl, 1);
    gl.uniform2f(C.u.uRes, W, H);
    gl.uniform2f(C.u.uShake, F.shake[0] * k, F.shake[1] * k);
    gl.uniform1f(C.u.uT, t);
    gl.uniform1f(C.u.uBloom, F.bloom * (0.6 + 0.4 * k) * 0.34);
    gl.uniform1f(C.u.uFlash, F.flash * k * 0.8);
    gl.uniform1f(C.u.uInv, F.inv * k);
    gl.uniform1f(C.u.uRGB, F.rgb * k);
    gl.uniform1f(C.u.uZB, F.zb * k);
    gl.uniform1f(C.u.uGlitch, F.glitch * k);
    gl.uniform1f(C.u.uSat, F.sat);
    gl.uniform3f(C.u.uLeak, F.leak[0] * k, F.leak[1], F.leak[2]);
    gl.uniform1f(C.u.uBars, F.bars);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
