// A tiny terminal-session engine: a script of steps compiles to rows with frame
// times, so every visual variant plays exactly the same session.

export type Role = 'fg' | 'dim' | 'muted' | 'changed' | 'bad' | 'ok' | 'comment';
export type Seg = [text: string, role?: Role];
export type Line = Seg[] | { segs: Seg[]; mark: 'bad' | 'ok' };

export type Step =
  | { t: 'cmd'; text: string; cps?: number; think?: number; hold?: number; comment?: boolean; id?: string }
  | { t: 'out'; lines: Line[]; gap?: number; hold?: number; id?: string }
  | { t: 'spin'; label: string; frames: number; done: Seg[] }
  | { t: 'clear' }
  | { t: 'wait'; frames: number };

export type Row =
  | { screen: number; at: number; kind: 'cmd'; text: string; typeStart: number; cps: number; comment: boolean }
  | { screen: number; at: number; kind: 'out'; segs: Seg[]; mark?: { role: 'bad' | 'ok'; at: number } }
  | { screen: number; at: number; kind: 'spin'; label: string; until: number; done: Seg[] };

export type Session = { rows: Row[]; clears: number[]; marks: Record<string, number>; total: number };

export function compile(steps: Step[]): Session {
  const rows: Row[] = [];
  const clears: number[] = [];
  const marks: Record<string, number> = {};
  let t = 0;
  let screen = 0;
  for (const step of steps) {
    if (step.t === 'cmd') {
      if (step.id) marks[step.id] = t;
      const cps = step.cps ?? 1.5;
      const typeStart = t + (step.think ?? 12);
      rows.push({ screen, at: t, kind: 'cmd', text: step.text, typeStart, cps, comment: step.comment ?? false });
      t = Math.ceil(typeStart + step.text.length / cps) + (step.hold ?? 9);
    } else if (step.t === 'out') {
      const gap = step.gap ?? 3;
      if (step.id) marks[step.id] = t;
      step.lines.forEach((line, i) => {
        const at = t + i * gap;
        if (Array.isArray(line)) rows.push({ screen, at, kind: 'out', segs: line });
        else rows.push({ screen, at, kind: 'out', segs: line.segs, mark: { role: line.mark, at: at + 8 } });
      });
      t += step.lines.length * gap + (step.hold ?? 12);
    } else if (step.t === 'spin') {
      rows.push({ screen, at: t, kind: 'spin', label: step.label, until: t + step.frames, done: step.done });
      t += step.frames + 8;
    } else if (step.t === 'clear') {
      clears.push(t);
      screen++;
    } else {
      t += step.frames;
    }
  }
  return { rows, clears, marks, total: t };
}

/** Rows on screen at `frame`: the current screen only, already started. */
export function visibleRows(session: Session, frame: number): Row[] {
  const screen = session.clears.filter((at) => at <= frame).length;
  return session.rows.filter((r) => r.screen === screen && r.at <= frame);
}
