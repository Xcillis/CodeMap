import type Phaser from 'phaser';
import type { WorldLight } from './VillageLighting';

/** One bounded screen mask, shared by every exterior map; at most 10 uploads/sec. */
export class WorldLighting {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly overlay: Phaser.GameObjects.Image;
  private readonly key = 'cm-world-light-mask';
  private darkness = 0;
  private clock = 100;
  private signature = '';
  constructor(private readonly scene: Phaser.Scene, initialDarkness = 0) {
    this.darkness = initialDarkness;
    if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
    const texture = scene.textures.createCanvas(this.key, 32, 32); if (!texture) throw new Error('Lichtmaske konnte nicht erstellt werden.');
    this.texture = texture; this.overlay = scene.add.image(0, 0, this.key).setOrigin(0).setScrollFactor(0).setDepth(9000);
  }
  update(delta: number, targetDarkness: number, lights: readonly WorldLight[]): void {
    this.clock += delta;
    this.darkness += Math.max(-delta / 4000, Math.min(delta / 4000, targetDarkness - this.darkness));
    const camera = this.scene.cameras.main;
    const scale = Math.min(.5, 1024 / camera.width, 768 / camera.height);
    const width = Math.max(1, Math.ceil(camera.width * scale)); const height = Math.max(1, Math.ceil(camera.height * scale));
    const signature = `${width}:${height}:${camera.zoom}:${Math.round(camera.worldView.x / 3)}:${Math.round(camera.worldView.y / 3)}:${Math.round(this.darkness * 100)}:${lights.map((l) => `${Math.round(l.x / 3)},${Math.round(l.y / 3)},${l.strength}`).join(';')}`;
    this.overlay.setPosition(camera.width / 2 * (1 - 1 / camera.zoom), camera.height / 2 * (1 - 1 / camera.zoom)).setDisplaySize(camera.width / camera.zoom, camera.height / camera.zoom);
    if (this.clock < 100 || signature === this.signature) return;
    this.clock = 0; this.signature = signature;
    if (this.texture.width !== width || this.texture.height !== height) this.texture.setSize(width, height);
    const context = this.texture.context; context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over'; context.fillStyle = `rgba(9,18,39,${this.darkness})`; context.fillRect(0, 0, width, height);
    for (const light of lights) {
      const x = (light.x - camera.worldView.x) * camera.zoom * scale; const y = (light.y - camera.worldView.y) * camera.zoom * scale; const r = light.radius * camera.zoom * scale;
      if (x + r < 0 || y + r < 0 || x - r > width || y - r > height) continue;
      const gradient = context.createRadialGradient(x, y, 0, x, y, r); gradient.addColorStop(0, `rgba(0,0,0,${light.strength})`); gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.globalCompositeOperation = 'destination-out'; context.fillStyle = gradient; context.fillRect(x - r, y - r, r * 2, r * 2);
      if (light.warm) {
        const warm = context.createRadialGradient(x, y, 0, x, y, r * .7); warm.addColorStop(0, `rgba(255,183,69,${this.darkness * .19})`); warm.addColorStop(1, 'rgba(255,183,69,0)');
        context.globalCompositeOperation = 'source-over'; context.fillStyle = warm; context.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    context.globalCompositeOperation = 'source-over'; this.texture.refresh();
  }
  destroy(): void { this.overlay.destroy(); this.scene.textures.remove(this.key); }
}
