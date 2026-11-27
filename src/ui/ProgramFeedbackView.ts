import type { ProgramFeedback } from '../programming/ProgramFeedback';

/** In document flow: never covers the editor or its buttons. */
export class ProgramFeedbackView {
  readonly element = document.createElement('section');
  private readonly title = document.createElement('h3');
  private readonly cause = document.createElement('p');
  private readonly hint = document.createElement('p');
  private readonly location = document.createElement('button');
  private signature = '';
  constructor(id: string, showLocation: (line: number) => void) {
    this.element.id = id; this.element.className = 'program-feedback'; this.element.hidden = true;
    this.element.setAttribute('role', 'alert'); this.element.tabIndex = -1;
    this.location.type = 'button';
    this.element.append(this.title, this.cause, this.hint, this.location);
    this.location.addEventListener('click', () => showLocation(Number(this.location.dataset.line)));
  }
  clear(): void { this.element.hidden = true; this.signature = ''; }
  show(feedback: ProgramFeedback): void {
    const signature = JSON.stringify(feedback);
    if (signature === this.signature && !this.element.hidden) return;
    this.signature = signature;
    this.title.textContent = 'Noch nicht geschafft – prüfe diese Stelle';
    this.cause.textContent = `${feedback.line ? `Zeile ${feedback.line}: ` : ''}${feedback.cause}`;
    this.hint.textContent = `Nächster Schritt: ${feedback.hint}`;
    this.location.hidden = !feedback.line; this.location.dataset.line = String(feedback.line ?? 0);
    this.location.textContent = `Fehlerstelle zeigen · Zeile ${feedback.line ?? ''}`;
    this.element.hidden = false;
    this.element.focus({ preventScroll: true }); this.element.scrollIntoView?.({ block: 'nearest' });
  }
}

export function selectSourceLine(text: HTMLTextAreaElement, line: number): void {
  const lines = text.value.split('\n');
  const index = Math.max(0, Math.min(line - 1, lines.length - 1));
  const start = lines.slice(0, index).reduce((length, value) => length + value.length + 1, 0);
  text.focus(); text.setSelectionRange(start, start + lines[index].length);
  const height = Number.parseFloat(getComputedStyle(text).lineHeight) || 22;
  text.scrollTop = Math.max(0, (index - 1) * height);
  text.scrollIntoView?.({ block: 'nearest' });
}
