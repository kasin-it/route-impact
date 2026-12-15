import React from 'react';
import { useCurrentFrame } from 'remotion';
import { ease } from '../motion';
import { COLS, ROWS, SESSION } from './script';
import { visibleRows, type Role } from './session';

export type TermTheme = {
  font: string;
  fontSize: number;
  lineHeight: number;
  roles: Record<Role, React.CSSProperties>;
  prompt: string;
  promptStyle: React.CSSProperties;
  spinner: string[];
  cursor: React.CSSProperties;
  /** Style of the highlight drawn behind a marked line; `p` runs 0→1 once the mark starts. */
  mark: (role: 'bad' | 'ok', p: number, frame: number) => React.CSSProperties;
  /** Text style override for a marked line (e.g. inverse video). */
  markText?: (role: 'bad' | 'ok', p: number, frame: number) => React.CSSProperties | undefined;
};

/** The terminal's text area: 94 columns by 18 rows in the theme's font. */
export const Lines: React.FC<{ theme: TermTheme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const rows = visibleRows(SESSION, frame).slice(-ROWS);
  const lastCmd = [...rows].reverse().find((r) => r.kind === 'cmd');
  const lastRow = rows[rows.length - 1];
  return (
    <div
      style={{
        fontFamily: theme.font,
        fontSize: theme.fontSize,
        lineHeight: `${theme.lineHeight}px`,
        width: `${COLS}ch`,
        height: ROWS * theme.lineHeight,
        whiteSpace: 'pre',
        fontVariantLigatures: 'none',
        ...theme.roles.fg,
      }}
    >
      {rows.map((row, i) => {
        if (row.kind === 'cmd') {
          const shown = row.text.slice(0, Math.max(0, Math.floor((frame - row.typeStart) * row.cps)));
          const typing = frame >= row.typeStart && shown.length < row.text.length;
          const showCursor = row === lastCmd && row === lastRow && (typing || Math.floor(frame / 14) % 2 === 0);
          return (
            <div key={i} style={{ height: theme.lineHeight }}>
              <span style={theme.promptStyle}>{theme.prompt}</span>
              <span style={row.comment ? theme.roles.comment : undefined}>{shown}</span>
              {showCursor ? (
                <span
                  style={{
                    display: 'inline-block',
                    width: '1ch',
                    height: '1.15em',
                    verticalAlign: 'text-bottom',
                    ...theme.cursor,
                  }}
                />
              ) : null}
            </div>
          );
        }
        if (row.kind === 'spin') {
          if (frame >= row.until) {
            return (
              <div key={i} style={{ height: theme.lineHeight }}>
                {row.done.map(([text, role], j) => (
                  <span key={j} style={role ? theme.roles[role] : undefined}>
                    {text}
                  </span>
                ))}
              </div>
            );
          }
          const tick = theme.spinner[Math.floor((frame - row.at) / 3) % theme.spinner.length];
          const dots = '.'.repeat(1 + (Math.floor((frame - row.at) / 8) % 3));
          return (
            <div key={i} style={{ height: theme.lineHeight }}>
              <span style={theme.promptStyle}>{tick} </span>
              <span style={theme.roles.muted}>
                {row.label}
                {dots}
              </span>
            </div>
          );
        }
        const marked = row.mark && frame >= row.mark.at ? row.mark : undefined;
        const p = marked ? ease(frame, marked.at, marked.at + 14) : 0;
        const override = marked ? theme.markText?.(marked.role, p, frame) : undefined;
        return (
          <div key={i} style={{ height: theme.lineHeight, position: 'relative' }}>
            {marked ? (
              <span
                style={{ position: 'absolute', left: 0, top: 0, bottom: 0, ...theme.mark(marked.role, p, frame) }}
              />
            ) : null}
            {row.segs.map(([text, role], j) => (
              <span key={j} style={{ position: 'relative', ...(role ? theme.roles[role] : undefined), ...override }}>
                {text}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
};
