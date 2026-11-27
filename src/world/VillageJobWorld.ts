import type Phaser from 'phaser';
import { automationImage, automationTexture } from '../art/AutomationArt';
import { groundDepth } from '../art/ArtCatalog';
import { jobReady, LANTERNS, VILLAGE_JOBS, type VillageProgress } from '../gameplay/VillageJobs';
import type { VillageJobSession } from '../gameplay/VillageJobSession';
import type { MapPoint } from '../gameplay/VillagePlaces';
import { deliveredFlourCount, deliveryObstacles, DELIVERED_SACKS, JOB_GARDEN, LANTERN_HEIGHT, WORKSITE_STORAGE } from './VillageWorksiteLayout';

export class VillageJobWorld {
  private readonly markers: Phaser.GameObjects.Text[] = [];
  private readonly lamps: (Phaser.GameObjects.Image | undefined)[] = [];
  private readonly carry?: Phaser.GameObjects.Image;
  private readonly deliveredSacks: (Phaser.GameObjects.Image | undefined)[];
  private readonly deliveryBodies: Phaser.Physics.Arcade.StaticBody[];
  private readonly flour: Phaser.GameObjects.Text;
  private readonly water: Phaser.GameObjects.Text;
  private readonly market: Phaser.GameObjects.Text;
  private readonly garden: Phaser.GameObjects.Graphics;
  private gardenCount = -1;
  constructor(private readonly scene: Phaser.Scene, player: Phaser.GameObjects.Arc) {
    const style = { fontFamily: 'Georgia, serif', fontSize: '15px', color: '#fff1c6', stroke: '#20382c', strokeThickness: 4 };
    for (const job of VILLAGE_JOBS) {
      if (job.person !== 'pia') {
        automationImage(scene, 'people', job.person, job.point.x, job.point.y + 18, 70)?.setDepth(groundDepth(job.point.y + 18));
        scene.add.text(job.point.x, job.point.y - 64, job.giver, style).setOrigin(.5).setDepth(10000);
      }
      this.markers.push(scene.add.text(job.point.x, job.point.y - 104, '!', { ...style, fontFamily: 'Arial', fontSize: '36px', fontStyle: 'bold', color: '#ffdb62', strokeThickness: 6 }).setOrigin(.5).setDepth(10001));
    }
    for (const prop of WORKSITE_STORAGE) {
      automationImage(scene, 'props', prop.frame, prop.x, prop.y, prop.height)?.setDepth(groundDepth(prop.y));
      scene.add.text(prop.x, prop.y - 62, prop.label, style).setOrigin(.5).setDepth(10000);
    }
    this.lamps = LANTERNS.map((point) => automationImage(scene, 'props', 'lampOff', point.x, point.y, LANTERN_HEIGHT)?.setDepth(groundDepth(point.y)));
    this.carry = automationImage(scene, 'props', 'flour', 0, 0, 25)?.setVisible(false);
    this.deliveredSacks = DELIVERED_SACKS.map((prop) => automationImage(scene, 'props', prop.frame, prop.x, prop.y, prop.height)?.setDepth(groundDepth(prop.y)).setVisible(false));
    const deliveries = scene.physics.add.staticGroup();
    this.deliveryBodies = deliveryObstacles(DELIVERED_SACKS.length).map((footprint) => {
      const rectangle = scene.add.rectangle(footprint.x, footprint.y, footprint.width, footprint.height, 0x000000, 0);
      scene.physics.add.existing(rectangle, true); deliveries.add(rectangle);
      const body = rectangle.body as Phaser.Physics.Arcade.StaticBody; body.enable = false; return body;
    });
    scene.physics.add.collider(player, deliveries);
    this.flour = scene.add.text(470, 1355, '', style).setDepth(10000);
    this.water = scene.add.text(1830, 1350, '', style).setDepth(10000);
    this.market = scene.add.text(1240, 1140, '', style).setDepth(10000);
    this.garden = scene.add.graphics().setDepth(.3);
  }
  update(delta: number, progress: VillageProgress, session: VillageJobSession | undefined, player: MapPoint): void {
    for (const [index, job] of VILLAGE_JOBS.entries()) this.markers[index].setVisible(jobReady(job.id, progress) && !progress.completed.includes(job.id));
    const lit = session?.id === 'v04-lanterns' ? session.lit : LANTERNS.map(() => progress.nightLights);
    for (const [index, image] of this.lamps.entries()) if (image && image.frame.name !== (lit[index] ? 'lampOn' : 'lampOff')) image.setTexture(automationTexture, lit[index] ? 'lampOn' : 'lampOff');
    this.carry?.setVisible(Boolean(session?.carried));
    if (session?.carried && this.carry) {
      const frame = { flour: 'flour', water: 'bucket', apple: 'apples', book: 'books' }[session.carried];
      this.carry.setTexture(automationTexture, frame).setPosition(player.x + 22, player.y + 15).setDepth(groundDepth(player.y + 20)).setDisplaySize(23, 25);
    }
    const flour = deliveredFlourCount(progress, session);
    this.deliveredSacks.forEach((sack, index) => sack?.setVisible(index < flour));
    this.deliveryBodies.forEach((body, index) => { body.enable = index < flour; });
    const water = session?.id === 'v02-garden' ? session.delivered : progress.completed.includes('v02-garden') ? 5 : 0;
    this.setText(this.flour, flour ? `Mehl geliefert: ${flour}` : '');
    this.setText(this.water, session?.id === 'v02-garden' ? `Bewässert: ${water}/${session.required}` : progress.completed.includes('v02-garden') ? 'Garten bewässert ✓' : 'Gemüsegarten');
    this.setText(this.market, session?.id === 'v03-market' ? `Äpfel: ${session.sorted.apple} · Bücher: ${session.sorted.book}` : progress.completed.includes('v03-market') ? 'Waren richtig sortiert ✓' : '');
    if (water !== this.gardenCount) {
      this.gardenCount = water; this.garden.clear();
      this.garden.fillStyle(water ? 0x74563b : 0x8c7048).fillRoundedRect(JOB_GARDEN.x, JOB_GARDEN.y, JOB_GARDEN.width, JOB_GARDEN.height, 10);
      for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {
        this.garden.fillStyle(water ? 0x68a546 : 0x9d9955).fillEllipse(JOB_GARDEN.x + 15 + col * 22, JOB_GARDEN.y + 15 + row * 20, 14 + Math.min(water, 5), 9 + Math.min(water, 5));
      }
    }
  }
  private setText(text: Phaser.GameObjects.Text, value: string): void { if (text.text !== value) text.setText(value); }
}
