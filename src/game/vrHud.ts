import * as THREE from 'three';
import { GameTelemetry, STAGE_SPECS } from './types';

export class VRDiegeticHud {
  public group: THREE.Group;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private lastDrawTime = 0;

  constructor(renderer: THREE.WebGLRenderer) {
    this.group = new THREE.Group();
    this.canvas = document.createElement('canvas');
    this.canvas.width = 960;
    this.canvas.height = 360;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // Gently curved cockpit hologram display
    const geo = new THREE.PlaneGeometry(1.15, 0.43, 12, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, -Math.pow(x, 2) * 0.18);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    this.group.add(mesh);
    // Positioned in the upper cockpit dome at comfortable seated VR / 360° gaze angle
    this.group.position.set(0, 1.62, -1.26);
    this.group.rotation.x = 0.2;
  }

  public update(telemetry: GameTelemetry, elapsed: number) {
    if (elapsed - this.lastDrawTime < 0.12) return; // ~8fps redraw keeps Quest 2 at locked 72fps
    this.lastDrawTime = elapsed;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const spec = STAGE_SPECS[telemetry.stage - 1];

    ctx.clearRect(0, 0, w, h);

    // Translucent dark obsidian HUD backing
    ctx.fillStyle = 'rgba(5, 16, 28, 0.86)';
    ctx.beginPath();
    ctx.roundRect(10, 10, w - 20, h - 20, 22);
    ctx.fill();

    ctx.strokeStyle = telemetry.waterLevel > 0.72 ? 'rgba(248, 113, 113, 0.8)' : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // RTL Persian text drawing
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';

    // Stage Title
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px Vazirmatn, sans-serif';
    ctx.fillText(spec.title, w - 42, 62);

    // Therapeutic goal
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 22px Vazirmatn, sans-serif';
    ctx.fillText(`هدف حرکتی: ${spec.therapeuticGoal}`, w - 42, 102);

    // Main Objective
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 32px Vazirmatn, sans-serif';
    ctx.fillText(telemetry.objectiveText, w - 42, 172);

    // Sub hint
    ctx.fillStyle = '#fcd34d';
    ctx.font = '500 24px Vazirmatn, sans-serif';
    ctx.fillText(telemetry.subHintText, w - 42, 222);

    // Posture hint
    if (telemetry.postureHint) {
      ctx.fillStyle = '#34d399';
      ctx.font = '600 22px Vazirmatn, sans-serif';
      ctx.fillText(telemetry.postureHint, w - 42, 266);
    }

    // Bottom progress & telemetry bars
    ctx.direction = 'rtl';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px Vazirmatn, sans-serif';
    const secs = Math.max(0, Math.ceil(telemetry.timeLeft));
    ctx.fillText(`زمان ${secs}ث   |   بدنه ${Math.round(telemetry.hullIntegrity)}%   |   امتیاز ${telemetry.score}`, 44, 62);

    // Progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(42, 298, w - 84, 24);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(42, 298, (w - 84) * Math.max(0, Math.min(1, telemetry.progress)), 24);

    // Water/Oxygen warning indicator
    ctx.fillStyle = telemetry.waterLevel > 0.7 ? '#ef4444' : '#0ea5e9';
    ctx.fillRect(42, 330, (w - 84) * Math.max(0, Math.min(1, telemetry.waterLevel)), 8);

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}
