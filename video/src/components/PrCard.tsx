import React from 'react';
import { c, mono, sans, display } from '../theme';

/** A pull request, on paper: the human side of the story. */
export const PrCard: React.FC<{
  claim: string;
  showCursor?: boolean;
  aside?: React.ReactNode;
  files?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ claim, showCursor, aside, files, footer, children }) => (
  <div
    style={{
      width: 1160,
      background: c.paper,
      borderRadius: 28,
      padding: '52px 64px 48px',
      color: c.inkOnPaper,
      boxShadow: `0 60px 120px rgba(0,0,0,.55), 0 0 0 1px ${c.paperEdge}`,
      position: 'relative',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontFamily: sans, fontSize: 28 }}>
      <span
        style={{
          background: c.okInk,
          color: c.paper,
          borderRadius: 999,
          padding: '6px 20px',
          fontWeight: 600,
          fontSize: 24,
        }}
      >
        Open
      </span>
      <span style={{ fontWeight: 600, fontSize: 34 }}>Update checkout button copy</span>
      <span style={{ fontFamily: mono, color: '#8a8577', fontSize: 26 }}>#482</span>
    </div>
    <div
      style={{
        marginTop: 40,
        fontFamily: display,
        fontWeight: 700,
        letterSpacing: -2.6,
        fontSize: 80,
        lineHeight: 1.1,
        minHeight: 112,
      }}
    >
      {claim}
      {showCursor ? (
        <span
          style={{
            display: 'inline-block',
            width: 5,
            height: 70,
            background: c.inkOnPaper,
            marginLeft: 6,
            verticalAlign: '-8px',
          }}
        />
      ) : null}
    </div>
    <div style={{ minHeight: 56, marginTop: 6 }}>{aside}</div>
    <div style={{ marginTop: 26, borderTop: `2px solid ${c.paperEdge}`, paddingTop: 26, minHeight: 124 }}>{files}</div>
    {footer}
    {children}
  </div>
);

export const FileRow: React.FC<{ path: string; plus: number; minus: number; style?: React.CSSProperties }> = ({
  path,
  plus,
  minus,
  style,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      fontFamily: mono,
      fontSize: 28,
      padding: '8px 14px',
      borderRadius: 10,
      ...style,
    }}
  >
    <span>{path}</span>
    <span>
      <span style={{ color: c.okInk }}>+{plus}</span> <span style={{ color: '#c0392b' }}>−{minus}</span>
    </span>
  </div>
);
