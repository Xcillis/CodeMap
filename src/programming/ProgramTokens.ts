export interface ProgramTokens { tokens: string[]; positions: number[] }

/** Two deliberately bounded dialects share token boundaries, never JavaScript evaluation. */
export function tokenizeProgram(source: string, dialect: 'arkana' | 'hero'): ProgramTokens {
  if (source.length > 8000) throw new Error('Das Programm ist zu lang (maximal 8000 Zeichen).');
  const pattern = dialect === 'arkana' ? /\s*(=>|[a-zA-Z_]\w*|\d+|[().,;{}])/gy
    : /\s*(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"[^"\n\\]*"|'[^'\n\\]*'|===|!==|<=|>=|==|!=|\+\+|--|\+=|-=|&&|\|\||=>|[a-zA-Z_]\w*|\d+|[+\-!<>=().,;{}])/gy;
  const tokens: string[] = []; const positions: number[] = []; let end = 0;
  while (end < source.length && source.slice(end).trim()) {
    pattern.lastIndex = end; const match = pattern.exec(source);
    if (!match) throw new Error(`Unbekanntes Zeichen in Zeile ${source.slice(0, end).split('\n').length}. Nutze nur Befehle aus der Bibliothek.`);
    end = pattern.lastIndex;
    if (match[1].startsWith('//') || match[1].startsWith('/*')) continue;
    tokens.push(match[1]); positions.push(end - match[1].length);
  }
  return { tokens, positions };
}
