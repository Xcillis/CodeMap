import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AUTOMATION_ART } from './AutomationArt';

describe('Originale Dorfauftrags-Assets', () => {
  it('liefert lokale RGBA-Atlanten mit vermessenen, getrennten Ausschnitten und nachprüfbarer Herkunft', () => {
    for (const sheet of Object.values(AUTOMATION_ART)) {
      const bytes = readFileSync(`public/assets/aetheria-automation-v1/${sheet.file}`);
      expect(bytes.readUInt32BE(16)).toBe(sheet.width); expect(bytes.readUInt32BE(20)).toBe(sheet.height); expect(bytes[25]).toBe(6);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(sheet.sha256);
      const frames = Object.values(sheet.frames);
      for (const frame of frames) {
        expect(frame.x + frame.width).toBeLessThanOrEqual(sheet.width); expect(frame.y + frame.height).toBeLessThanOrEqual(sheet.height);
        for (const other of frames) if (frame !== other) expect(frame.x + frame.width <= other.x || other.x + other.width <= frame.x || frame.y + frame.height <= other.y || other.y + other.height <= frame.y).toBe(true);
      }
    }
  });
});
