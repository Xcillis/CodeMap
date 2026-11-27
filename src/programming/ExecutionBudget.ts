export const MAX_PROGRAM_ACTIONS = 64;
export const MAX_CONTROL_STEPS = 512;

/** Shared limits apply to combat and world programs, including empty loops. */
export class ExecutionBudget {
  private actions = 0;
  private controls = 0;
  control(): string | undefined {
    if (++this.controls > MAX_CONTROL_STEPS) return 'Ausführung angehalten: Die Bedingung wird zu oft ohne Fortschritt geprüft (512 Kontrollschritte). Prüfe den Schleifenrumpf und die Abbruchbedingung.';
  }
  action(): string | undefined {
    if (++this.actions > MAX_PROGRAM_ACTIONS) return 'Ausführung angehalten: 64 Aktionen erreicht. Prüfe, ob die Bedingung der solange-Schleife falsch werden kann.';
  }
}
