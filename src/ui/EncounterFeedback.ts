import type { EncounterState } from '../combat/types';
import { programFeedback, type ProgramFeedback } from '../programming/ProgramFeedback';

/** Do not diagnose ordinary step messages or successful trials as errors. */
export function encounterFeedback(state: EncounterState, message: string, hint?: string): ProgramFeedback | undefined {
  const ended = /Programm beendet|Aktionspläne beendet|Ausführung angehalten|Lernziel noch offen/.test(message);
  const invalid = /Zeile\s+\d+:|Programme? (?:sind |ist )?leer|nicht (?:freigeschaltet|freigegeben|erlaubt)|Syntaxfehler/.test(message);
  if (state.outcome === 'victory' || !(ended || invalid || state.outcome === 'incomplete' || state.outcome === 'defeat')) return;
  const observed = [...state.log].reverse().find((entry) => /Bewegung blockiert|außer Reichweite/.test(entry));
  if (observed && !invalid) {
    const result = programFeedback(observed);
    return { ...result, cause: `${message} Letzte beobachtete Schwierigkeit: ${observed}` };
  }
  return programFeedback(message, undefined, hint
    ? `Vergleiche dein Programm mit dem Aufgabenziel. Hinweis: ${hint}`
    : undefined);
}
