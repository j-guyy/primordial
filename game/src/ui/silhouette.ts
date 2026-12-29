import { olenoides } from '../creature/olenoides.ts';
import { halfWidth } from '../creature/shell.ts';

/** A flat outline of an animal, drawn from the numbers its model uses, for the size picture. Units are cm. */
const outline = (half: number, width: (z: number) => number, k: number): string => {
  const right: string[] = [], left: string[] = [];
  for (let i = 0; i <= 60; i++) { const z = half - (i / 60) * half * 2, w = Math.max(0.02, width(z)) * k; right.push(`${w.toFixed(2)},${(-z * k).toFixed(2)}`); left.unshift(`${(-w).toFixed(2)},${(-z * k).toFixed(2)}`); }
  return `<polygon points="${[...right, ...left].join(' ')}"/>`;
};
const SID: [number, number][] = [[6.5, 0], [6.2, 1.1], [5.6, 1.9], [4.9, 2.2], [4.4, 2.4], [2.5, 2.7], [0, 2.55], [-2, 1.95], [-3.4, 1.4], [-3.5, 0.75], [-5.2, 0.72], [-5.3, 0.6], [-6.3, 1.5], [-6.5, 1.1]];
const table = (z: number) => { for (let i = 1; i < SID.length; i++) if (z >= SID[i][0]) { const [a, w] = SID[i - 1], [b, v] = SID[i]; return w + ((v - w) * (a - z)) / (a - b); } return 0; };

function animal(id: string, length: number): string {
  if (id === 'olenoides') return `${outline(olenoides.half, halfWidth, length / (olenoides.half * 2))}<g fill="none" stroke="currentColor" stroke-width=".12"><path d="M.5 -${length / 2 - 0.5}q1.6 -1.6 1.4 -4.2M-.5 -${length / 2 - 0.5}q-1.6 -1.6 -1.4 -4.2"/></g>`;
  if (id === 'sidneyia') return `${outline(6.5, table, length / 13)}<g fill="none" stroke="currentColor" stroke-width=".18"><path d="M.7 -${length / 2 - 0.4}q2.6 -1.2 3 -4.4M-.7 -${length / 2 - 0.4}q-2.6 -1.2 -3 -4.4"/></g>`;
  const r = length / 4.4; return `<path d="M${-r} ${-r * 0.7}v${r * 0.6}a${r} ${r} 0 0 0 ${r * 2} 0v${-r * 0.9}" fill="none" stroke="currentColor" stroke-width="${length * 0.1}" stroke-linecap="round"/>`;
}

/** The animal at its greatest size beside an adult hand about 18 cm long, both to the same scale. */
export function sizePicture(id: string, length: number): string {
  const finger = (x: number, y: number, x2: number, y2: number, w: number) => `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke-width="${w}"/>`;
  const hand = `<g class="hand" stroke-linecap="round"><rect x="-4.1" y="-1" width="8.2" height="9.6" rx="3"/>${finger(-3.2, 1, -4, -5.4, 1.65)}${finger(-1.15, 0, -1.4, -7.8, 1.75)}${finger(1, 0, 1.1, -8.6, 1.75)}${finger(3.1, 1, 3.7, -7.2, 1.7)}${finger(-2.6, 6.2, -6.6, 1.6, 2)}</g>`;
  return `<svg viewBox="-20 -12.5 40 25" role="img" aria-label="${length} centimetres long, beside an adult hand about 18 centimetres long"><g transform="translate(-9 .4)">${animal(id, length)}</g><g transform="translate(9 .6)">${hand}</g><path class="rule" d="M-14 11.2h10M-14 10.7v1M-4 10.7v1"/><text x="-9" y="10.4" text-anchor="middle">10 cm</text></svg>`;
}
