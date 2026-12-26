// WebGL2 SmearCarousel (Vanilla ES Module, zero external 3D libraries).
// Renders a subdivided plane mesh bent with cubic outward push, quadratic
// horn flare, 16-tap jittered directional smear blur, SDF rounded corners,
// critically damped spring physics, and automatic CSS scroll-snap fallback.

const COLUMNS = 72;
const ROWS = 12;
const SPRING_K = 70;
const SPRING_C = 2 * Math.sqrt(SPRING_K);

const VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aUv;

uniform vec2 uViewport;
uniform vec2 uCardSize;
uniform float uOffsetPx;
uniform float uSpacing;
uniform float uPush;
uniform float uFlare;
uniform float uDepth;
uniform float uVel;

out vec2 vUv;
out float vStretch;
out vec2 vLocalPx;

void main() {
  float spanScale = max(uCardSize.x * uSpacing, 1.0);
  float cardDist = abs(uOffsetPx) / spanScale;
  float zScale = 1.0 / (1.0 + uDepth * min(cardDist, 2.5) * 0.42);

  float rawPx = uOffsetPx + aPos.x * uCardSize.x * zScale;
  float rawPy = aPos.y * uCardSize.y * zScale;

  float halfSpan = max(uViewport.x * 0.5, uCardSize.x * 0.75);
  float nx = rawPx / halfSpan;
  float t = min(abs(nx), 1.6);

  float sgn = nx < 0.0 ? -1.0 : (nx > 0.0 ? 1.0 : 0.0);
  float pushAmt = uPush * t * t * t * halfSpan * 0.65;
  float velClamped = clamp(uVel, -3.5, 3.5);
  float velAmt = velClamped * (t * t) * uCardSize.x * 0.08;

  float pushedX = rawPx + sgn * pushAmt + velAmt;
  float flaredY = rawPy * (1.0 + uFlare * t * t * 0.55);

  float dPush = 3.0 * uPush * t * t * 0.65;
  float edgeMask = smoothstep(0.08, 0.9, abs(nx));
  float velMask = smoothstep(0.02, 0.45, abs(velClamped));
  vStretch = clamp(dPush * edgeMask + abs(velClamped) * 0.24 * (0.35 + t) * velMask, 0.0, 1.5);
  vUv = aUv;
  vLocalPx = aPos * uCardSize;

  vec2 clip = vec2(pushedX / (uViewport.x * 0.5), flaredY / (uViewport.y * 0.5));
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
in float vStretch;
in vec2 vLocalPx;

uniform sampler2D uTex;
uniform vec2 uCardSize;
uniform vec2 uTexSize;
uniform float uRadius;
uniform float uSmearBlur;
uniform float uDim;
uniform float uLoaded;
uniform vec3 uBorderColor;
uniform vec3 uPlaceholderColor;

out vec4 outColor;

vec2 coverGLSL(vec2 uv, vec2 cardSize, vec2 texSize) {
  float cardAspect = cardSize.x / max(cardSize.y, 1.0);
  float texAspect = texSize.x / max(texSize.y, 1.0);
  vec2 scale = vec2(1.0);
  if (cardAspect > texAspect) {
    scale.y = texAspect / cardAspect;
  } else {
    scale.x = cardAspect / texAspect;
  }
  return (uv - 0.5) * scale + 0.5;
}

float sdRoundBox(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec2 halfSize = uCardSize * 0.5;
  float safeR = min(uRadius, min(halfSize.x, halfSize.y));
  float dist = sdRoundBox(vLocalPx, halfSize, safeR);
  float aa = max(fwidth(dist), 0.75);
  float mask = 1.0 - smoothstep(-aa * 0.5, aa * 0.5, dist);
  if (mask <= 0.002) {
    discard;
  }

  vec3 col;
  if (uLoaded < 0.5) {
    col = uPlaceholderColor;
  } else {
    vec2 baseUv = coverGLSL(vUv, uCardSize, uTexSize);
    float blurSpan = vStretch * uSmearBlur * 0.06;
    if (blurSpan <= 0.0015) {
      col = texture(uTex, clamp(baseUv, 0.001, 0.999)).rgb;
    } else {
      float jitter = (ign(gl_FragCoord.xy) - 0.5) / 16.0;
      float lod = clamp(blurSpan * 18.0, 0.0, 3.0);
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float t = (float(i) + 0.5) / 16.0 - 0.5 + jitter;
        vec2 sampleUv = clamp(baseUv + vec2(t * blurSpan, 0.0), 0.001, 0.999);
        acc += textureLod(uTex, sampleUv, lod).rgb;
      }
      col = acc * (1.0 / 16.0);
    }

    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, 1.0 + vStretch * 0.2);
    col *= mix(1.0, 0.68, clamp(uDim, 0.0, 1.0));
  }

  float borderBand = smoothstep(-1.6, -0.4, dist) * (1.0 - smoothstep(-0.2, 0.85, dist));
  col = mix(col, uBorderColor, borderBand * 0.85);
  outColor = vec4(col, mask);
}
`;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function parseCssColorToRgb(raw, fallback) {
  const s = String(raw || '').trim();
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return [
      parseInt(s[1] + s[1], 16) / 255,
      parseInt(s[2] + s[2], 16) / 255,
      parseInt(s[3] + s[3], 16) / 255
    ];
  }
  if (/^#[0-9a-f]{6}$/i.test(s)) {
    return [
      parseInt(s.slice(1, 3), 16) / 255,
      parseInt(s.slice(3, 5), 16) / 255,
      parseInt(s.slice(5, 7), 16) / 255
    ];
  }
  const rgbMatch = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return [
      clamp(Number(rgbMatch[1]) / 255, 0, 1),
      clamp(Number(rgbMatch[2]) / 255, 0, 1),
      clamp(Number(rgbMatch[3]) / 255, 0, 1)
    ];
  }
  return fallback;
}

function resolveUrl(src) {
  try {
    return new URL(String(src || ''), window.location.href).href;
  } catch {
    return String(src || '');
  }
}

function isReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const program = gl.createProgram();
  if (!vs || !fs || !program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (program) gl.deleteProgram(program);
    throw new Error('Unable to allocate WebGL2 shader program');
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Unknown program link error';
    gl.deleteProgram(program);
    throw new Error(info);
  }
  return program;
}

function buildPlaneGeometry() {
  const vertCount = (COLUMNS + 1) * (ROWS + 1);
  const data = new Float32Array(vertCount * 4);
  let p = 0;
  for (let r = 0; r <= ROWS; r += 1) {
    const v = r / ROWS;
    const y = v - 0.5;
    for (let c = 0; c <= COLUMNS; c += 1) {
      const u = c / COLUMNS;
      const x = u - 0.5;
      data[p++] = x;
      data[p++] = y;
      data[p++] = u;
      data[p++] = v;
    }
  }
  const indices = new Uint16Array(COLUMNS * ROWS * 6);
  let q = 0;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLUMNS; c += 1) {
      const i0 = r * (COLUMNS + 1) + c;
      const i1 = i0 + 1;
      const i2 = i0 + (COLUMNS + 1);
      const i3 = i2 + 1;
      indices[q++] = i0;
      indices[q++] = i1;
      indices[q++] = i2;
      indices[q++] = i1;
      indices[q++] = i3;
      indices[q++] = i2;
    }
  }
  return { data, indices };
}

function invertHorizontalBend(normY, pushFactor) {
  const k = Math.max(0, pushFactor) * 0.65;
  if (k <= 0.0001) return normY;
  let x = normY / (1 + k);
  for (let i = 0; i < 6; i += 1) {
    const fx = x + k * x * x * x - normY;
    const dfx = 1 + 3 * k * x * x;
    x -= fx / Math.max(dfx, 0.001);
  }
  return x;
}

function createChevronSvg(direction) {
  const d = direction === 'prev' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6';
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

export class SmearCarousel {
  constructor(container, options = {}) {
    if (!container) throw new Error('SmearCarousel requires a mount container element.');
    this.container = container;
    const autoplaySec = Number.isFinite(options.autoplay) && options.autoplay > 0 ? options.autoplay : 0;
    this.opts = {
      smear: Number.isFinite(options.smear) ? options.smear : 0.35,
      flare: Number.isFinite(options.flare) ? options.flare : 0.35,
      depth: Number.isFinite(options.depth) ? options.depth : 0.18,
      spacing: Number.isFinite(options.spacing) ? options.spacing : 1.08,
      radius: Number.isFinite(options.radius) ? options.radius : 14,
      autoplay: autoplaySec,
      autoplayCooldownMs:
        Number.isFinite(options.autoplayCooldownMs) && options.autoplayCooldownMs >= 0
          ? options.autoplayCooldownMs
          : 1200,
      loop: options.loop !== undefined ? Boolean(options.loop) : autoplaySec > 0,
      continuousSpeed:
        Number.isFinite(options.continuousSpeed) && options.continuousSpeed > 0
          ? options.continuousSpeed
          : 0,
      ariaLabel: options.ariaLabel || 'Showcase Katalog Perlengkapan Event',
      primaryLabel: options.primaryLabel || 'Lihat Spesifikasi',
      secondaryLabel:
        options.secondaryLabel !== undefined ? String(options.secondaryLabel || '') : '+ Daftar Kebutuhan',
      onPrimary:
        typeof options.onPrimary === 'function'
          ? options.onPrimary
          : typeof options.onViewSpec === 'function'
            ? options.onViewSpec
            : typeof options.onCardAction === 'function'
              ? options.onCardAction
              : null,
      onSecondary:
        typeof options.onSecondary === 'function'
          ? options.onSecondary
          : typeof options.onAddToList === 'function'
            ? options.onAddToList
            : null,
      onActiveChange: typeof options.onActiveChange === 'function' ? options.onActiveChange : null
    };

    this.items = Array.isArray(options.items) ? [...options.items] : [];
    this.active = 0;
    this.pos = 0;
    this.target = 0;
    this.vel = 0;
    this.lastTime = 0;
    this.rafId = 0;
    this.destroyed = false;
    this.inViewport = typeof IntersectionObserver !== 'function';
    this.pageVisible = !document.hidden;
    this.contextLost = false;
    this.useFallback = false;
    this.isHovered = false;
    this.isFocused = false;
    this.userPaused = false;
    this.hasAutoStepped = false;
    this.autoplayTimer = null;
    this.cooldownUntil = 0;
    this.stageInteractionsBound = false;
    this.reducedMotionMql = null;

    this.dragState = {
      active: false,
      locked: false,
      pointerId: null,
      pointerType: 'mouse',
      startX: 0,
      startY: 0,
      startPos: 0,
      lastX: 0,
      lastTime: 0,
      moved: false
    };
    this.wheelSnapTimer = null;
    this.wheelAccum = 0;

    this.stageWidth = 0;
    this.stageHeight = 0;
    this.cardW = 420;
    this.cardH = 280;
    this.dpr = 1;

    this.gl = null;
    this.program = null;
    this.vao = null;
    this.vbo = null;
    this.ebo = null;
    this.indexCount = 0;
    this.uniforms = {};
    this.placeholderTex = null;
    this.textures = new Map();
    this.borderColor = [0.17, 0.17, 0.17];
    this.placeholderColor = [0.08, 0.08, 0.08];

    this.resizeObserver = null;
    this.intersectionObserver = null;
    this.boundHandlers = [];

    this._buildDom();
    this.syncTheme();

    if (isReducedMotion() || !this._initWebGL2()) {
      this._activateFallbackMode();
    } else {
      this._bindStageInteractions();
      this._syncTextures();
      this._resizeStage();
      this._warmupFrame();
      this._wake();
    }

    this._renderMeta(false);
    if (typeof IntersectionObserver === 'function') {
      const r = this.rootEl.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      this.inViewport = r.bottom >= -120 && r.top <= vh + 120;
    } else {
      this.inViewport = true;
    }
    this._bindGlobalObservers();
    this._scheduleAutoplay();
  }

  _buildDom() {
    this.container.innerHTML = '';

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'smear-carousel-shell';
    this.rootEl.setAttribute('role', 'region');
    this.rootEl.setAttribute('aria-roledescription', 'carousel');
    this.rootEl.setAttribute('aria-label', this.opts.ariaLabel);
    this.rootEl.setAttribute('tabindex', '0');

    this.stageEl = document.createElement('div');
    this.stageEl.className = 'smear-stage';

    this.canvasEl = document.createElement('canvas');
    this.canvasEl.className = 'smear-canvas';
    this.canvasEl.setAttribute('aria-hidden', 'true');
    this.stageEl.appendChild(this.canvasEl);

    this.fallbackEl = document.createElement('div');
    this.fallbackEl.className = 'smear-fallback-track';
    this.fallbackEl.hidden = true;
    this.fallbackEl.setAttribute('aria-label', 'Daftar geser peralatan');
    this.stageEl.appendChild(this.fallbackEl);

    this.prevBtn = document.createElement('button');
    this.prevBtn.type = 'button';
    this.prevBtn.className = 'smear-nav-btn smear-nav-prev';
    this.prevBtn.setAttribute('aria-label', 'Produk sebelumnya');
    this.prevBtn.innerHTML = createChevronSvg('prev');

    this.nextBtn = document.createElement('button');
    this.nextBtn.type = 'button';
    this.nextBtn.className = 'smear-nav-btn smear-nav-next';
    this.nextBtn.setAttribute('aria-label', 'Produk berikutnya');
    this.nextBtn.innerHTML = createChevronSvg('next');

    this.stageEl.appendChild(this.prevBtn);
    this.stageEl.appendChild(this.nextBtn);

    this.metaEl = document.createElement('div');
    this.metaEl.className = 'smear-meta-panel';
    this.metaEl.setAttribute('aria-live', this.opts.autoplay > 0 ? 'off' : 'polite');

    this.progressTrackEl = document.createElement('div');
    this.progressTrackEl.className = 'smear-progress-track';
    this.progressTrackEl.setAttribute('aria-hidden', 'true');
    this.progressBarEl = document.createElement('span');
    this.progressBarEl.className = 'smear-progress-bar';
    this.progressTrackEl.appendChild(this.progressBarEl);

    const headRow = document.createElement('div');
    headRow.className = 'smear-meta-head';
    this.kickerEl = document.createElement('span');
    this.kickerEl.className = 'smear-meta-kicker mono';

    const metaRight = document.createElement('div');
    metaRight.className = 'smear-meta-right';

    this.autoplayBtn = document.createElement('button');
    this.autoplayBtn.type = 'button';
    this.autoplayBtn.className = 'smear-autoplay-btn';
    this.autoplayBtn.setAttribute('aria-pressed', 'false');
    this.autoplayBtn.setAttribute('aria-label', 'Jeda rotasi otomatis');
    this.autoplayBtn.textContent = 'Jeda';

    this.counterEl = document.createElement('span');
    this.counterEl.className = 'smear-counter mono';
    metaRight.appendChild(this.autoplayBtn);
    metaRight.appendChild(this.counterEl);
    headRow.appendChild(this.kickerEl);
    headRow.appendChild(metaRight);

    this.titleEl = document.createElement('h3');
    this.titleEl.className = 'smear-meta-title';
    this.captionEl = document.createElement('p');
    this.captionEl.className = 'smear-meta-caption';
    this.highlightsEl = document.createElement('ul');
    this.highlightsEl.className = 'smear-meta-highlights';
    this.highlightsEl.hidden = true;

    const footerRow = document.createElement('div');
    footerRow.className = 'smear-meta-footer';
    this.footerEl = footerRow;

    this.priceWrapEl = document.createElement('div');
    this.priceWrapEl.className = 'smear-meta-price';
    this.priceEl = document.createElement('span');
    this.priceEl.className = 'smear-price-val mono';
    this.unitEl = document.createElement('span');
    this.unitEl.className = 'smear-price-unit';
    this.priceWrapEl.appendChild(this.priceEl);
    this.priceWrapEl.appendChild(this.unitEl);

    const actionsEl = document.createElement('div');
    actionsEl.className = 'smear-meta-actions';
    this.metaActionsEl = actionsEl;

    this.specBtn = document.createElement('button');
    this.specBtn.type = 'button';
    this.specBtn.className = 'btn btn-primary smear-btn-spec';
    this.specBtn.textContent = this.opts.primaryLabel;
    this.specBtn.hidden = !this.opts.onPrimary;

    this.addBtn = document.createElement('button');
    this.addBtn.type = 'button';
    this.addBtn.className = 'btn btn-secondary smear-btn-add';
    this.addBtn.textContent = this.opts.secondaryLabel;
    this.addBtn.hidden = !this.opts.secondaryLabel || !this.opts.onSecondary;

    actionsEl.appendChild(this.specBtn);
    actionsEl.appendChild(this.addBtn);
    footerRow.appendChild(this.priceWrapEl);
    footerRow.appendChild(actionsEl);

    this.metaEl.appendChild(this.progressTrackEl);
    this.metaEl.appendChild(headRow);
    this.metaEl.appendChild(this.titleEl);
    this.metaEl.appendChild(this.captionEl);
    this.metaEl.appendChild(this.highlightsEl);
    this.metaEl.appendChild(footerRow);

    this.rootEl.appendChild(this.stageEl);
    this.rootEl.appendChild(this.metaEl);
    this.container.appendChild(this.rootEl);

    this._on(this.prevBtn, 'click', () => this.goTo(this._safeActive() - 1, { userTriggered: true }));
    this._on(this.nextBtn, 'click', () => this.goTo(this._safeActive() + 1, { userTriggered: true }));
    this._on(this.specBtn, 'click', () => {
      this._markUserInteraction();
      const item = this._currentItem();
      if (item && this.opts.onPrimary) this.opts.onPrimary(item);
    });
    this._on(this.addBtn, 'click', () => {
      this._markUserInteraction();
      const item = this._currentItem();
      if (item && this.opts.onSecondary) this.opts.onSecondary(item);
    });
    this._on(this.autoplayBtn, 'click', () => {
      this.userPaused = !this.userPaused;
      this._syncAutoplayBtn();
      if (this.userPaused) {
        this._stopAutoplay();
      } else {
        this.isHovered = false;
        this._scheduleAutoplay();
      }
    });
    const pauseOnControl = () => {
      this.isHovered = true;
      this._stopAutoplay();
    };
    const resumeFromControl = () => {
      this.isHovered = false;
      this._scheduleAutoplay();
    };
    [this.prevBtn, this.nextBtn, this.metaActionsEl, this.autoplayBtn].forEach((el) => {
      if (!el) return;
      this._on(el, 'mouseenter', pauseOnControl);
      this._on(el, 'mouseleave', resumeFromControl);
    });
    this._on(this.rootEl, 'focusin', () => {
      this.isFocused = true;
      this._stopAutoplay();
    });
    this._on(this.rootEl, 'focusout', (e) => {
      if (!this.rootEl.contains(e.relatedTarget)) {
        this.isFocused = false;
        this._scheduleAutoplay();
      }
    });
    this._on(this.rootEl, 'keydown', (e) => {
      if (!this.items.length) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.goTo(this._safeActive() - 1, { userTriggered: true });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.goTo(this._safeActive() + 1, { userTriggered: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.goTo(0, { userTriggered: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        this.goTo(this.items.length - 1, { userTriggered: true });
      }
    });
  }

  _on(target, eventName, handler, options) {
    target.addEventListener(eventName, handler, options);
    this.boundHandlers.push(() => target.removeEventListener(eventName, handler, options));
  }

  _safeActive() {
    if (!this.items.length) return 0;
    return this.active >= 0 && this.active < this.items.length ? this.active : 0;
  }

  _currentItem() {
    if (!this.items.length) return null;
    return this.items[this._safeActive()] || null;
  }

  _initWebGL2() {
    const gl = this.canvasEl.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });
    if (!gl) return false;

    try {
      const program = createProgram(gl, VERT_SRC, FRAG_SRC);
      const { data, indices } = buildPlaneGeometry();

      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      const ebo = gl.createBuffer();
      gl.bindVertexArray(vao);

      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
      gl.bindVertexArray(null);

      // 1x1 GPU texture warm-up so shaders & sampler bind cleanly before image decode completes.
      const phTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, phTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([24, 23, 21, 255])
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.gl = gl;
      this.program = program;
      this.vao = vao;
      this.vbo = vbo;
      this.ebo = ebo;
      this.indexCount = indices.length;
      this.placeholderTex = phTex;
      this.uniforms = {
        uViewport: gl.getUniformLocation(program, 'uViewport'),
        uCardSize: gl.getUniformLocation(program, 'uCardSize'),
        uOffsetPx: gl.getUniformLocation(program, 'uOffsetPx'),
        uSpacing: gl.getUniformLocation(program, 'uSpacing'),
        uPush: gl.getUniformLocation(program, 'uPush'),
        uFlare: gl.getUniformLocation(program, 'uFlare'),
        uDepth: gl.getUniformLocation(program, 'uDepth'),
        uVel: gl.getUniformLocation(program, 'uVel'),
        uTex: gl.getUniformLocation(program, 'uTex'),
        uTexSize: gl.getUniformLocation(program, 'uTexSize'),
        uRadius: gl.getUniformLocation(program, 'uRadius'),
        uSmearBlur: gl.getUniformLocation(program, 'uSmearBlur'),
        uDim: gl.getUniformLocation(program, 'uDim'),
        uLoaded: gl.getUniformLocation(program, 'uLoaded'),
        uBorderColor: gl.getUniformLocation(program, 'uBorderColor'),
        uPlaceholderColor: gl.getUniformLocation(program, 'uPlaceholderColor')
      };

      this._on(this.canvasEl, 'webglcontextlost', (e) => {
        if (this.destroyed) return;
        e.preventDefault();
        this.contextLost = true;
        this._sleep();
      });
      this._on(this.canvasEl, 'webglcontextrestored', () => {
        this.contextLost = false;
        this.textures.clear();
        if (!this._initWebGL2ResourcesAfterRestore()) {
          this._activateFallbackMode();
          return;
        }
        this._syncTextures();
        this._resizeStage();
        this._wake();
      });

      this.useFallback = false;
      this.canvasEl.hidden = false;
      this.fallbackEl.hidden = true;
      this.rootEl.classList.remove('is-fallback');
      return true;
    } catch {
      this._disposeGl();
      return false;
    }
  }

  _initWebGL2ResourcesAfterRestore() {
    this.gl = null;
    this.program = null;
    this.vao = null;
    this.vbo = null;
    this.ebo = null;
    this.placeholderTex = null;
    return this._initWebGL2();
  }

  _activateFallbackMode() {
    this.useFallback = true;
    this._sleep();
    this._disposeGl();
    this.canvasEl.hidden = true;
    this.fallbackEl.hidden = false;
    this.rootEl.classList.add('is-fallback');
    this._renderFallbackTrack();
  }

  _renderFallbackTrack() {
    this.fallbackEl.innerHTML = '';
    if (!this.items.length) return;
    this.items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'smear-fallback-card';
      btn.setAttribute('aria-current', idx === this._safeActive() ? 'true' : 'false');
      btn.setAttribute('aria-label', `${item.title || item.sku || `Produk ${idx + 1}`}`);

      const img = document.createElement('img');
      img.src = String(item.src || '');
      img.alt = String(item.alt || item.title || '');
      img.loading = idx === 0 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.className = 'smear-fallback-img';
      btn.appendChild(img);

      btn.addEventListener('click', () => this.goTo(idx));
      this.fallbackEl.appendChild(btn);
    });

    this.fallbackEl.onscroll = () => {
      const width = this.fallbackEl.clientWidth || 1;
      const children = this.fallbackEl.querySelectorAll('.smear-fallback-card');
      if (!children.length) return;
      const center = this.fallbackEl.scrollLeft + width * 0.5;
      let nearest = 0;
      let minDist = Infinity;
      children.forEach((card, i) => {
        const cardCenter = card.offsetLeft + card.offsetWidth * 0.5;
        const d = Math.abs(cardCenter - center);
        if (d < minDist) {
          minDist = d;
          nearest = i;
        }
      });
      if (nearest !== this.active) {
        this.active = nearest;
        this.pos = nearest;
        this.target = nearest;
        this._syncFallbackActiveAttr();
        this._renderMeta(false);
        if (this.opts.onActiveChange) this.opts.onActiveChange(this._currentItem(), this._safeActive());
      }
    };
  }

  _syncFallbackActiveAttr() {
    const safe = this._safeActive();
    this.fallbackEl.querySelectorAll('.smear-fallback-card').forEach((card, i) => {
      card.setAttribute('aria-current', i === safe ? 'true' : 'false');
    });
  }

  _scrollFallbackTo(index) {
    const card = this.fallbackEl.querySelectorAll('.smear-fallback-card')[index];
    if (!card) return;
    const left = card.offsetLeft - (this.fallbackEl.clientWidth - card.offsetWidth) * 0.5;
    this.fallbackEl.scrollTo({
      left: Math.max(0, left),
      behavior: isReducedMotion() ? 'auto' : 'smooth'
    });
  }

  _syncAutoplayBtn() {
    if (!this.autoplayBtn) return;
    this.autoplayBtn.setAttribute('aria-pressed', this.userPaused ? 'true' : 'false');
    this.autoplayBtn.setAttribute(
      'aria-label',
      this.userPaused ? 'Lanjutkan rotasi otomatis' : 'Jeda rotasi otomatis'
    );
    this.autoplayBtn.textContent = this.userPaused ? 'Lanjut' : 'Jeda';
  }

  _resetProgressBar() {
    if (!this.progressBarEl) return;
    this.progressBarEl.style.transition = 'none';
    this.progressBarEl.style.transform = 'scaleX(0)';
  }

  _startProgressBar(durationMs) {
    if (!this.progressBarEl || this.progressTrackEl?.hidden) return;
    this.progressBarEl.style.transition = 'none';
    this.progressBarEl.style.transform = 'scaleX(0)';
    void this.progressBarEl.offsetWidth;
    this.progressBarEl.style.transition = `transform ${Math.max(120, Math.round(durationMs))}ms linear`;
    this.progressBarEl.style.transform = 'scaleX(1)';
  }

  _canAutoplay() {
    return (
      !this.destroyed &&
      !this.useFallback &&
      !this.contextLost &&
      !isReducedMotion() &&
      this.opts.autoplay > 0 &&
      this.items.length > 1 &&
      this.inViewport &&
      this.pageVisible &&
      !this.userPaused &&
      !this.isHovered &&
      !this.isFocused &&
      !this.dragState.active
    );
  }

  _stopAutoplay() {
    if (this.autoplayTimer) {
      clearTimeout(this.autoplayTimer);
      this.autoplayTimer = null;
    }
    this._resetProgressBar();
    if (this.rootEl) {
      this.rootEl.dataset.autoplay =
        this.opts.autoplay > 0 && !isReducedMotion() && !this.useFallback ? 'paused' : 'off';
    }
  }

  _scheduleAutoplay() {
    if (this.autoplayTimer) {
      clearTimeout(this.autoplayTimer);
      this.autoplayTimer = null;
    }
    if (!this._canAutoplay()) {
      this._stopAutoplay();
      return;
    }
    const baseMs = Math.round(this.opts.autoplay * 1000);
    const stepBaseMs = !this.hasAutoStepped ? Math.min(1800, Math.round(baseMs * 0.45)) : baseMs;
    const cooldownRem = Math.max(0, this.cooldownUntil - performance.now());
    const waitMs = Math.round(stepBaseMs + cooldownRem);
    if (this.rootEl) this.rootEl.dataset.autoplay = 'running';
    this._startProgressBar(waitMs);
    this.autoplayTimer = window.setTimeout(() => {
      this.autoplayTimer = null;
      if (!this._canAutoplay()) {
        this._stopAutoplay();
        return;
      }
      this.hasAutoStepped = true;
      const next = (this._safeActive() + 1) % this.items.length;
      this.goTo(next, { fromAutoplay: true });
      this._scheduleAutoplay();
    }, waitMs);
  }

  _markUserInteraction() {
    this.cooldownUntil = performance.now() + this.opts.autoplayCooldownMs;
    this._scheduleAutoplay();
  }

  _bindStageInteractions() {
    if (this.stageInteractionsBound) return;
    this.stageInteractionsBound = true;
    const getStepPx = () => Math.max(this.cardW * this.opts.spacing, 1);

    this._on(this.canvasEl, 'pointerdown', (e) => {
      if (this.useFallback || !this.items.length) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this._stopAutoplay();
      this.dragState = {
        active: true,
        locked: e.pointerType === 'mouse',
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        startX: e.clientX,
        startY: e.clientY,
        startPos: this.pos,
        lastX: e.clientX,
        lastTime: performance.now(),
        moved: false
      };
      if (e.pointerType === 'mouse') {
        this.canvasEl.setPointerCapture?.(e.pointerId);
      }
    });

    this._on(this.canvasEl, 'pointermove', (e) => {
      const ds = this.dragState;
      if (!ds.active || e.pointerId !== ds.pointerId || this.useFallback) return;
      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;

      if (!ds.locked) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          ds.active = false;
          this._scheduleAutoplay();
          return;
        }
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
          ds.locked = true;
          this.canvasEl.setPointerCapture?.(e.pointerId);
        } else {
          return;
        }
      }

      if (Math.abs(dx) > 4) ds.moved = true;
      const now = performance.now();
      const dt = Math.max((now - ds.lastTime) / 1000, 0.008);
      const step = getStepPx();
      const nextPos = ds.startPos - dx / step;
      const maxIdx = Math.max(0, this.items.length - 1);
      const rubberPos =
        nextPos < 0 ? nextPos * 0.25 : nextPos > maxIdx ? maxIdx + (nextPos - maxIdx) * 0.25 : nextPos;

      this.vel = clamp(-(e.clientX - ds.lastX) / step / dt, -4.5, 4.5);
      this.pos = rubberPos;
      this.target = rubberPos;
      ds.lastX = e.clientX;
      ds.lastTime = now;
      this.canvasEl.classList.add('is-dragging');
      this._wake();
    });

    const endDrag = (e) => {
      const ds = this.dragState;
      if (!ds.active || (e.pointerId !== undefined && e.pointerId !== ds.pointerId)) return;
      const wasMoved = ds.moved;
      ds.active = false;
      ds.locked = false;
      this.canvasEl.classList.remove('is-dragging');

      if (!wasMoved) {
        this._handleCanvasClick(e.clientX);
        this._markUserInteraction();
        return;
      }

      const maxIdx = Math.max(0, this.items.length - 1);
      const projected = this.pos + clamp(this.vel * 0.18, -2, 2);
      const snap = clamp(Math.round(projected), 0, maxIdx);
      this.goTo(snap, { userTriggered: true });
    };

    this._on(this.canvasEl, 'pointerup', endDrag);
    this._on(this.canvasEl, 'pointercancel', endDrag);

    this._on(
      this.canvasEl,
      'wheel',
      (e) => {
        if (this.useFallback || this.items.length <= 1) return;
        const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
        const shiftVertical = e.shiftKey && Math.abs(e.deltaY) > 0;
        if (!horizontal && !shiftVertical) return;
        e.preventDefault();
        const delta = horizontal ? e.deltaX : e.deltaY;
        this.wheelAccum += delta;
        if (this.wheelSnapTimer) clearTimeout(this.wheelSnapTimer);
        if (Math.abs(this.wheelAccum) >= 48) {
          const dir = this.wheelAccum > 0 ? 1 : -1;
          this.wheelAccum = 0;
          this.goTo(this._safeActive() + dir, { userTriggered: true });
        }
        this.wheelSnapTimer = setTimeout(() => {
          this.wheelAccum = 0;
          this.wheelSnapTimer = null;
        }, 160);
      },
      { passive: false }
    );
  }

  _handleCanvasClick(clientX) {
    if (!this.items.length || this.stageWidth <= 0) return;
    const rect = this.canvasEl.getBoundingClientRect();
    const clickX = clientX - rect.left - rect.width * 0.5;
    const halfSpan = Math.max(this.stageWidth * 0.5, this.cardW * 0.75);
    const normY = clickX / halfSpan;
    const unbentNormX = invertHorizontalBend(normY, this.opts.smear);
    const unbentPx = unbentNormX * halfSpan;
    const stepPx = Math.max(this.cardW * this.opts.spacing, 1);
    const exactIndex = this.pos + unbentPx / stepPx;
    const hitIndex = Math.round(exactIndex);

    if (hitIndex >= 0 && hitIndex < this.items.length) {
      const distPx = Math.abs((hitIndex - this.pos) * stepPx - unbentPx);
      if (distPx <= this.cardW * 0.56) {
        if (hitIndex === this._safeActive()) {
          const item = this._currentItem();
          if (item && this.opts.onPrimary) this.opts.onPrimary(item);
        } else {
          this.goTo(hitIndex);
        }
      }
    }
  }

  _bindGlobalObservers() {
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.destroyed) this._resizeStage();
      });
      this.resizeObserver.observe(this.stageEl);
    }

    if (typeof IntersectionObserver === 'function') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((en) => en.isIntersecting);
          this.inViewport = visible;
          if (visible && this.pageVisible && !this.useFallback) {
            this._wake();
            this._scheduleAutoplay();
          } else {
            this._sleep();
            this._stopAutoplay();
          }
        },
        { threshold: 0.01, rootMargin: '120px' }
      );
      this.intersectionObserver.observe(this.rootEl);
    }

    if (typeof window.matchMedia === 'function') {
      this.reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onMotionChange = (e) => {
        if (this.destroyed) return;
        if (e.matches) {
          this._stopAutoplay();
          this._activateFallbackMode();
        } else if (this.useFallback && this._initWebGL2()) {
          this._bindStageInteractions();
          this._syncTextures();
          this._resizeStage();
          this._warmupFrame();
          this._wake();
          this._scheduleAutoplay();
        }
      };
      if (typeof this.reducedMotionMql.addEventListener === 'function') {
        this._on(this.reducedMotionMql, 'change', onMotionChange);
      }
    }

    this._on(document, 'visibilitychange', () => {
      this.pageVisible = !document.hidden;
      if (this.pageVisible && this.inViewport && !this.useFallback) {
        this.lastTime = performance.now();
        this._wake();
        this._scheduleAutoplay();
      } else {
        this._sleep();
        this._stopAutoplay();
      }
    });
  }

  _resizeStage() {
    const rect = this.stageEl.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || this.container.clientWidth || 320));
    const cssH = Math.max(240, Math.round(rect.height || 400));
    const isMobileViewport = cssW < 768 || (window.innerWidth || cssW) < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2);

    this.stageWidth = cssW;
    this.stageHeight = cssH;
    this.dpr = dpr;

    if (cssW < 640) {
      this.cardW = Math.round(Math.min(cssW * 0.74, 340));
    } else if (cssW < 1024) {
      this.cardW = Math.round(Math.min(cssW * 0.52, 480));
    } else {
      this.cardW = Math.round(Math.min(cssW * 0.44, 560));
    }
    const maxCardH = Math.max(180, cssH - 44);
    this.cardH = Math.round(Math.min(this.cardW / 1.5, maxCardH));
    this.cardW = Math.round(Math.min(this.cardW, this.cardH * 1.68));

    if (this.gl && !this.useFallback && !this.contextLost) {
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (this.canvasEl.width !== targetW || this.canvasEl.height !== targetH) {
        this.canvasEl.width = targetW;
        this.canvasEl.height = targetH;
      }
      this.gl.viewport(0, 0, this.canvasEl.width, this.canvasEl.height);
      this._drawFrame();
    }
  }

  _syncTextures() {
    if (!this.gl || this.useFallback) return;
    for (const item of this.items) {
      const url = resolveUrl(item.src);
      if (!url || this.textures.has(url)) continue;
      const entry = { tex: null, width: 1, height: 1, loaded: false };
      this.textures.set(url, entry);
      this._loadTexture(url, entry);
    }
  }

  _loadTexture(url, entry) {
    const img = new Image();
    let crossOrigin = false;
    try {
      crossOrigin = new URL(url).origin !== window.location.origin;
    } catch {
      crossOrigin = false;
    }
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const upload = () => {
      if (this.destroyed || this.useFallback || !this.gl || this.contextLost) return;
      const gl = this.gl;
      const tex = gl.createTexture();
      if (!tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      } catch {
        gl.deleteTexture(tex);
        return;
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);

      entry.tex = tex;
      entry.width = img.naturalWidth || img.width || 1;
      entry.height = img.naturalHeight || img.height || 1;
      entry.loaded = true;
      this._wake();
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(upload, upload);
      } else {
        upload();
      }
    };
    img.onerror = () => {
      entry.loaded = false;
    };
    img.src = url;
  }

  _warmupFrame() {
    if (!this.gl || this.useFallback || this.contextLost) return;
    this._drawFrame();
  }

  _wake() {
    if (this.destroyed || this.useFallback || this.contextLost || !this.inViewport || !this.pageVisible) return;
    if (this.rafId) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed || this.useFallback || this.contextLost || !this.inViewport || !this.pageVisible) {
        this.rafId = 0;
        return;
      }
      const dt = clamp((now - this.lastTime) / 1000, 0.001, 0.05);
      this.lastTime = now;

      const continuousActive =
        this.opts.continuousSpeed > 0 &&
        !this.dragState.active &&
        !this.isHovered &&
        !this.isFocused &&
        !isReducedMotion() &&
        this.items.length > 1 &&
        performance.now() >= this.cooldownUntil;

      if (continuousActive) {
        this.pos = (this.pos + this.opts.continuousSpeed * dt) % this.items.length;
        this.target = this.pos;
        this.vel = this.opts.continuousSpeed;
        const nearest = clamp(Math.round(this.pos) % this.items.length, 0, this.items.length - 1);
        if (nearest !== this.active) {
          this.active = nearest;
          this._renderMeta(false);
          if (this.opts.onActiveChange) this.opts.onActiveChange(this._currentItem(), this._safeActive());
        }
      } else if (!this.dragState.active) {
        const diff = this.target - this.pos;
        const accel = SPRING_K * diff - SPRING_C * this.vel;
        this.vel += accel * dt;
        this.pos += this.vel * dt;
      }

      this._drawFrame();

      const settled =
        !continuousActive &&
        !this.dragState.active &&
        Math.abs(this.pos - this.target) < 0.0005 &&
        Math.abs(this.vel) < 0.0005;
      if (settled) {
        this.pos = this.target;
        this.vel = 0;
        this._drawFrame();
        this.rafId = 0;
        return;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _sleep() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  _drawFrame() {
    const gl = this.gl;
    if (!gl || !this.program || this.contextLost || this.stageWidth <= 0) return;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.items.length) return;

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.uniform2f(this.uniforms.uViewport, this.stageWidth, this.stageHeight);
    gl.uniform2f(this.uniforms.uCardSize, this.cardW, this.cardH);
    gl.uniform1f(this.uniforms.uSpacing, this.opts.spacing);
    gl.uniform1f(this.uniforms.uPush, this.opts.smear);
    gl.uniform1f(this.uniforms.uFlare, this.opts.flare);
    gl.uniform1f(this.uniforms.uDepth, this.opts.depth);
    gl.uniform1f(this.uniforms.uVel, this.vel);
    gl.uniform1f(this.uniforms.uRadius, this.opts.radius);
    gl.uniform1f(this.uniforms.uSmearBlur, this.opts.smear);
    gl.uniform3f(this.uniforms.uBorderColor, this.borderColor[0], this.borderColor[1], this.borderColor[2]);
    gl.uniform3f(
      this.uniforms.uPlaceholderColor,
      this.placeholderColor[0],
      this.placeholderColor[1],
      this.placeholderColor[2]
    );
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.uniforms.uTex, 0);

    const stepPx = this.cardW * this.opts.spacing;
    const order = [];
    for (let i = 0; i < this.items.length; i += 1) {
      const dist = Math.abs(i - this.pos);
      if (dist <= 3.6) order.push({ i, dist });
    }
    order.sort((a, b) => b.dist - a.dist);

    for (const entry of order) {
      const item = this.items[entry.i];
      const url = resolveUrl(item.src);
      const texInfo = this.textures.get(url);
      const hasTex = Boolean(texInfo && texInfo.loaded && texInfo.tex);

      gl.bindTexture(gl.TEXTURE_2D, hasTex ? texInfo.tex : this.placeholderTex);
      gl.uniform2f(this.uniforms.uTexSize, hasTex ? texInfo.width : 1, hasTex ? texInfo.height : 1);
      gl.uniform1f(this.uniforms.uLoaded, hasTex ? 1.0 : 0.0);
      gl.uniform1f(this.uniforms.uOffsetPx, (entry.i - this.pos) * stepPx);
      gl.uniform1f(this.uniforms.uDim, clamp((entry.dist - 0.15) * 0.85, 0.0, 1.0));
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    gl.bindVertexArray(null);
  }

  _renderMeta(animate = true) {
    const count = this.items.length;
    const showNav = count > 1;
    const showAutoplayUi = this.opts.autoplay > 0 && count > 1 && !this.useFallback && !isReducedMotion();
    this.prevBtn.hidden = !showNav;
    this.nextBtn.hidden = !showNav;
    if (this.progressTrackEl) this.progressTrackEl.hidden = !showAutoplayUi;
    if (this.autoplayBtn) {
      this.autoplayBtn.hidden = !showAutoplayUi;
      this._syncAutoplayBtn();
    }

    if (!count) {
      this.kickerEl.textContent = '';
      this.counterEl.textContent = '00 / 00';
      this.titleEl.textContent = '';
      this.captionEl.textContent = '';
      this.highlightsEl.innerHTML = '';
      this.highlightsEl.hidden = true;
      this.priceEl.textContent = '';
      this.unitEl.textContent = '';
      this.priceWrapEl.hidden = true;
      this.footerEl.classList.add('is-actions-only');
      this.metaEl.hidden = true;
      return;
    }

    this.metaEl.hidden = false;
    const safe = this._safeActive();
    const item = this.items[safe];
    this.prevBtn.disabled = this.opts.loop && count > 1 ? false : safe <= 0;
    this.nextBtn.disabled = this.opts.loop && count > 1 ? false : safe >= count - 1;

    const kickerParts = [];
    if (item.sku) kickerParts.push(item.sku);
    if (item.badge) kickerParts.push(item.badge);
    if (item.category) kickerParts.push(item.category);
    this.kickerEl.textContent = kickerParts.join(' · ');
    this.counterEl.textContent = `${String(safe + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
    this.titleEl.textContent = item.title || '';
    this.captionEl.textContent = item.caption || '';
    this.specBtn.textContent = item.ctaLabel || this.opts.primaryLabel;

    const highlights = Array.isArray(item.highlights) ? item.highlights.filter(Boolean) : [];
    if (highlights.length > 0) {
      this.highlightsEl.innerHTML = '';
      highlights.forEach((line) => {
        const li = document.createElement('li');
        li.textContent = String(line);
        this.highlightsEl.appendChild(li);
      });
      this.highlightsEl.hidden = false;
    } else {
      this.highlightsEl.innerHTML = '';
      this.highlightsEl.hidden = true;
    }

    const hasPrice = Boolean(item.price || item.unit);
    this.priceEl.textContent = item.price || '';
    this.unitEl.textContent = item.unit || '';
    this.priceWrapEl.hidden = !hasPrice;
    this.footerEl.classList.toggle('is-actions-only', !hasPrice);

    if (animate && !isReducedMotion()) {
      this.metaEl.classList.remove('smear-meta-enter');
      void this.metaEl.offsetWidth;
      this.metaEl.classList.add('smear-meta-enter');
    }
  }

  goTo(index, meta = {}) {
    if (!this.items.length) return;
    const count = this.items.length;
    const safe = this.opts.loop && count > 1 ? ((index % count) + count) % count : clamp(index, 0, count - 1);
    const changed = safe !== this._safeActive();
    this.active = safe;
    this.target = safe;
    if (this.useFallback) {
      this.pos = safe;
      this._syncFallbackActiveAttr();
      this._scrollFallbackTo(safe);
    } else {
      this._wake();
    }
    this._renderMeta(changed);
    if (changed && this.opts.onActiveChange) {
      this.opts.onActiveChange(this._currentItem(), safe);
    }
    if (meta && meta.userTriggered) {
      this._markUserInteraction();
    }
  }

  updateItems(nextItems) {
    this.items = Array.isArray(nextItems) ? [...nextItems] : [];
    this.active = 0;
    this.pos = 0;
    this.target = 0;
    this.vel = 0;
    if (this.useFallback) {
      this._renderFallbackTrack();
      this.fallbackEl.scrollLeft = 0;
    } else {
      this._syncTextures();
      this._drawFrame();
      this._wake();
    }
    this._renderMeta(true);
    this._scheduleAutoplay();
  }

  syncTheme() {
    const cs = getComputedStyle(document.documentElement);
    this.borderColor = parseCssColorToRgb(cs.getPropertyValue('--color-border'), [0.17, 0.17, 0.17]);
    this.placeholderColor = parseCssColorToRgb(cs.getPropertyValue('--color-surface'), [0.08, 0.08, 0.08]);
    if (this.gl && !this.useFallback && !this.contextLost) {
      this._drawFrame();
    }
  }

  _disposeGl(releaseContext = false) {
    if (!this.gl) return;
    const gl = this.gl;
    for (const entry of this.textures.values()) {
      if (entry.tex) gl.deleteTexture(entry.tex);
    }
    this.textures.clear();
    if (this.placeholderTex) gl.deleteTexture(this.placeholderTex);
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.vbo) gl.deleteBuffer(this.vbo);
    if (this.ebo) gl.deleteBuffer(this.ebo);
    if (this.program) gl.deleteProgram(this.program);
    if (releaseContext) {
      const loseExt = gl.getExtension('WEBGL_lose_context');
      if (loseExt) loseExt.loseContext();
    }
    this.placeholderTex = null;
    this.vao = null;
    this.vbo = null;
    this.ebo = null;
    this.program = null;
    this.gl = null;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this._stopAutoplay();
    this._sleep();
    if (this.wheelSnapTimer) {
      clearTimeout(this.wheelSnapTimer);
      this.wheelSnapTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.boundHandlers.forEach((off) => off());
    this.boundHandlers = [];
    this._disposeGl(true);
    this.container.innerHTML = '';
  }
}

export function createSmearCarousel(container, options = {}) {
  return new SmearCarousel(container, options);
}
