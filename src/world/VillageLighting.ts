import type Phaser from 'phaser';
import { LANTERNS } from '../gameplay/VillageJobs';
import { VILLAGE_BUILDINGS, type MapPoint } from '../gameplay/VillagePlaces';

export interface WorldLight extends MapPoint { radius: number; strength: number; warm: boolean }
export function villageLights(lit: readonly boolean[], player: MapPoint): WorldLight[] {
  return [
    ...VILLAGE_BUILDINGS.map((house) => ({ x: house.x, y: house.y - 85, radius: 100, strength: .65, warm: true })),
    ...LANTERNS.flatMap((point, index) => lit[index] ? [{ x: point.x + 12, y: point.y - 68, radius: 185, strength: .95, warm: true }] : []),
    { ...player, radius: 95, strength: .5, warm: false },
  ];
}
/** Future darkness interactions can query this field without introducing a type/combat system. */
export function illuminationAt(point: MapPoint, lights: readonly WorldLight[]): number {
  return Math.min(1, lights.reduce((sum, light) => sum + Math.max(0, 1 - Math.hypot(point.x - light.x, point.y - light.y) / light.radius) * light.strength, 0));
}

/** One half-resolution screen mask, at most 10 updates/sec; no normal-map requirement. */
export class VillageLighting {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly overlay: Phaser.GameObjects.Image;
  private readonly key = 'cm-village-light-mask';
  private darkness = 0;
  private elapsed = 0;
  private clock = 0;
  private signature = '';
  constructor(private readonly scene: Phaser.Scene) {
    if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
    const texture = scene.textures.createCanvas(this.key, 32, 32); if (!texture) throw new Error('Lichtmaske konnte nicht erstellt werden.');
    this.texture = texture; this.overlay = scene.add.image(0, 0, this.key).setOrigin(0).setScrollFactor(0).setDepth(9000);
  }
  update(delta: number, lit: readonly boolean[], player: MapPoint, forceEvening: boolean): void {
    this.elapsed += delta; this.clock += delta;
    const target = forceEvening || this.elapsed > 90000 ? .72 : 0;
    this.darkness += Math.max(-delta / 6000, Math.min(delta / 6000, target - this.darkness));
    const camera = this.scene.cameras.main; const width = Math.max(1, Math.min(1024, Math.ceil(camera.width / 2))); const height = Math.max(1, Math.min(768, Math.ceil(camera.height / 2)));
    const signature = `${width}:${height}:${Math.round(camera.worldView.x / 3)}:${Math.round(camera.worldView.y / 3)}:${Math.round(player.x / 3)}:${Math.round(player.y / 3)}:${Math.round(this.darkness * 80)}:${lit.join('')}`;
    if (this.clock < 100 || signature === this.signature) return;
    this.clock = 0; this.signature = signature;
    if (this.texture.width !== width || this.texture.height !== height) this.texture.setSize(width, height);
    const context = this.texture.context; context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over'; context.fillStyle = `rgba(9,18,39,${this.darkness})`; context.fillRect(0, 0, width, height);
    const scale = width / camera.width;
    for (const light of villageLights(lit, player)) {
      const x = (light.x - camera.worldView.x) * camera.zoom * scale; const y = (light.y - camera.worldView.y) * camera.zoom * (height / camera.height); const r = light.radius * camera.zoom * scale;
      if (x + r < 0 || y + r < 0 || x - r > width || y - r > height) continue;
      const gradient = context.createRadialGradient(x, y, 0, x, y, r); gradient.addColorStop(0, `rgba(0,0,0,${light.strength})`); gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.globalCompositeOperation = 'destination-out'; context.fillStyle = gradient; context.fillRect(x - r, y - r, r * 2, r * 2);
      if (light.warm) {
        const warm = context.createRadialGradient(x, y, 0, x, y, r * .7); warm.addColorStop(0, `rgba(255,183,69,${this.darkness * .19})`); warm.addColorStop(1, 'rgba(255,183,69,0)');
        context.globalCompositeOperation = 'source-over'; context.fillStyle = warm; context.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    context.globalCompositeOperation = 'source-over'; this.texture.refresh();
    this.overlay.setPosition(camera.width / 2 * (1 - 1 / camera.zoom), camera.height / 2 * (1 - 1 / camera.zoom)).setDisplaySize(camera.width / camera.zoom, camera.height / camera.zoom);
  }
  destroy(): void { this.overlay.destroy(); this.scene.textures.remove(this.key); }
}
