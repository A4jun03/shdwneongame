// Webcam capture and MediaPipe Hand Landmarker. Browser-only (camera, DOM, WebAssembly).
// The gesture rules live in gestures.js and are unit-tested without this file.
//
// Lifecycle: start() asks for the camera, then loads the model, then tracks every frame.
// stop() ends tracking and turns the camera off. Failures never throw into the game:
// they set a status the HUD can explain.

export const MODEL_PATH = '/models/hand_landmarker.task';   // placed by scripts/fetch-model.mjs
export const WASM_PATH = '/mediapipe/wasm';                  // copied by scripts/copy-mediapipe.mjs

// MediaPipe's 21-point hand skeleton, used to draw the preview.
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11],
  [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];

let styled = false;
function injectStyle() {
  if (styled) return;
  styled = true;
  const css = document.createElement('style');
  css.textContent = `
    #webcam-preview { position: fixed; left: 16px; top: 56px; width: 176px; height: 132px;
      border: 1px solid #334; border-radius: 6px; overflow: hidden; background: #000;
      z-index: 500; pointer-events: none; }
    #webcam-preview video, #webcam-preview canvas { position: absolute; inset: 0; width: 100%; height: 100%;
      transform: scaleX(-1); object-fit: cover; }
    #webcam-preview.hidden { opacity: 0; }`;
  document.head.appendChild(css);
}

export default class WebcamTracker {
  constructor(onStatus = () => {}, { preview = true } = {}) {
    this.onStatus = onStatus;
    this.wantPreview = preview;
    this.status = 'off';
    this.detail = '';
    this.stream = null;
    this.video = null;
    this.landmarker = null;
    this.result = null;
    this.running = false;
    this.starting = false;
    this.raf = 0;
    this.lastVideoTime = -1;
    this.injected = null;     // test hook: synthetic hands, never set by the game itself
  }

  setStatus(status, detail = '') {
    this.status = status;
    this.detail = detail;
    this.onStatus(status, detail);
  }

  async start() {
    if (this.running || this.starting) return;
    this.starting = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        return this._fail('unsupported', 'this browser has no camera access');
      }
      this.setStatus('camera');
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (e) {
        return this._fail(e?.name === 'NotAllowedError' ? 'denied' : 'camera_error', e?.message ?? '');
      }

      this.video = document.createElement('video');
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = this.stream;
      await this.video.play();
      this._buildPreview();

      this.setStatus('model');
      this.landmarker = await this._loadLandmarker();
      if (!this.landmarker) return this._fail('model_error', 'the hand model is missing; see README');

      this.running = true;
      this.setStatus('tracking');
      this._loop();
    } finally {
      this.starting = false;
    }
  }

  // Tries the GPU first, then the CPU. Returns null if neither works.
  async _loadLandmarker() {
    try {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
      for (const delegate of ['GPU', 'CPU']) {
        try {
          return await HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate },
            runningMode: 'VIDEO',
            numHands: 1,
          });
        } catch { /* try the next delegate */ }
      }
    } catch { /* library failed to load */ }
    return null;
  }

  _loop() {
    if (!this.running) return;
    const v = this.video;
    if (v && v.readyState >= 2 && v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      try {
        this.result = this.landmarker.detectForVideo(v, performance.now());
        this._drawPreview();
      } catch {
        this.result = null;
      }
    }
    this.raf = requestAnimationFrame(() => this._loop());
  }

  // Hands in the shape gestures.js expects: [{ landmarks, score }].
  hands() {
    if (this.injected) return this.injected;
    const r = this.result;
    if (!r?.landmarks?.length) return [];
    return r.landmarks.map((lm, i) => ({
      landmarks: lm,
      score: r.handedness?.[i]?.[0]?.score ?? 0,
    }));
  }

  injectHands(hands) { this.injected = hands; }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    try { this.landmarker?.close(); } catch { /* already closed */ }
    this.landmarker = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.video = null;
    this.result = null;
    this.preview?.remove();
    this.preview = null;
    this.setStatus('off');
  }

  _fail(status, detail) {
    this.running = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.preview?.remove();
    this.preview = null;
    this.setStatus(status, detail);
  }

  // Preview: the mirrored camera image with the detected skeleton drawn on top.
  _buildPreview() {
    if (!this.wantPreview) return;
    injectStyle();
    this.preview = document.createElement('div');
    this.preview.id = 'webcam-preview';
    this.canvas = document.createElement('canvas');
    this.preview.append(this.video, this.canvas);
    document.body.appendChild(this.preview);
  }

  setPreviewVisible(on) {
    this.wantPreview = on;
    if (this.preview) this.preview.classList.toggle('hidden', !on);
  }

  _drawPreview() {
    if (!this.preview || !this.canvas) return;
    const w = this.video.videoWidth || 640;
    const h = this.video.videoHeight || 480;
    if (this.canvas.width !== w) { this.canvas.width = w; this.canvas.height = h; }
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    const hands = this.hands();
    for (const hand of hands) {
      const lm = hand.landmarks;
      ctx.strokeStyle = 'rgba(230,237,245,0.7)';
      ctx.lineWidth = 2;
      for (const [a, b] of BONES) {
        ctx.beginPath();
        ctx.moveTo(lm[a].x * w, lm[a].y * h);
        ctx.lineTo(lm[b].x * w, lm[b].y * h);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd27a';
      for (const p of lm) { ctx.beginPath(); ctx.arc(p.x * w, p.y * h, 3, 0, Math.PI * 2); ctx.fill(); }
    }
  }
}
