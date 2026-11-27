import type Phaser from 'phaser';
import manifest from '../../public/assets/aetheria-automation-v1/frames.json';

export const AUTOMATION_ART = manifest;
const keys = { props: 'cm-automation-props-v1', people: 'cm-automation-people-v1' };
export function preloadAutomationArt(scene: Phaser.Scene): void {
  for (const sheet of ['props', 'people'] as const) if (!scene.textures.exists(keys[sheet])) scene.load.image(keys[sheet], `assets/aetheria-automation-v1/${manifest[sheet].file}`);
}
export function registerAutomationArt(scene: Phaser.Scene): void {
  for (const sheet of ['props', 'people'] as const) {
    if (!scene.textures.exists(keys[sheet])) continue;
    const texture = scene.textures.get(keys[sheet]);
    for (const [name, frame] of Object.entries(manifest[sheet].frames)) if (!texture.has(name)) texture.add(name, 0, frame.x, frame.y, frame.width, frame.height);
  }
}
export function automationImage(scene: Phaser.Scene, sheet: 'props' | 'people', frame: string, x: number, y: number, height: number): Phaser.GameObjects.Image | undefined {
  if (!scene.textures.exists(keys[sheet]) || !scene.textures.get(keys[sheet]).has(frame)) return;
  const size = scene.textures.getFrame(keys[sheet], frame);
  return scene.add.image(x, y, keys[sheet], frame).setOrigin(.5, 1).setDisplaySize(height * size.width / size.height, height);
}
export const automationTexture = keys.props;
