import { olenoides } from '../creature/olenoides.ts';
import { ISOTELUS_LENGTH, isotelusWidth } from '../creature/isotelus.ts';
import { halfWidth } from '../creature/shell.ts';

/** A flat outline of an animal, drawn from the numbers its model uses, for the size picture. Units are cm. */
const outline = (half: number, width: (z: number) => number, k: number): string => {
  const right: string[] = [], left: string[] = [];
  for (let i = 0; i <= 60; i++) { const z = half - (i / 60) * half * 2, w = Math.max(0.02, width(z)) * k; right.push(`${w.toFixed(2)},${(-z * k).toFixed(2)}`); left.unshift(`${(-w).toFixed(2)},${(-z * k).toFixed(2)}`); }
  return `<polygon points="${[...right, ...left].join(' ')}"/>`;
};
const SID: [number, number][] = [[6.5, 0], [6.2, 1.1], [5.6, 1.9], [4.9, 2.2], [4.4, 2.4], [2.5, 2.7], [0, 2.55], [-2, 1.95], [-3.4, 1.4], [-3.5, 0.75], [-5.2, 0.72], [-5.3, 0.6], [-6.3, 1.5], [-6.5, 1.1]];
const table = (z: number) => { for (let i = 1; i < SID.length; i++) if (z >= SID[i][0]) { const [a, w] = SID[i - 1], [b, v] = SID[i]; return w + ((v - w) * (a - z)) / (a - b); } return 0; };

const twice = (d: string) => `${d}<g transform="scale(-1 1)">${d}</g>`, stroke = (w: number, d: string) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/>`;
/** Seen from above and one unit long, except Hallucigenia, Wiwaxia, Haplophrentis, Burgessomedusa, Treptoceras and the endocerid, which read better from the side. */
const SHAPES: Record<string, string> = {
  marrella: `<ellipse cy="-.38" rx=".07" ry=".12"/>${twice(`<path d="M0 -.32H.045L.2 -.2Q.2 .1 .03 .49H0z"/>${stroke(0.035, 'M.04 -.42C.2 -.42 .27 -.2 .25 .1')}${stroke(0.03, 'M.03 -.36C.12 -.28 .13 .05 .07 .36')}${stroke(0.014, 'M.02 -.48Q.12 -.8 .3 -1.1')}`)}`,
  waptia: `${twice(`<path d="M0 -.44C.09 -.4 .09 -.1 .035 -.03L.022 .4L.08 .49L0 .46z"/><circle cx=".045" cy="-.45" r=".02"/>${stroke(0.012, 'M.012 -.43Q.08 -.6 .18 -.77')}`)}`,
  metaspriggina: '<path d="M0 -.5C.055 -.47 .06 -.1 .02 .3L0 .5L-.02 .3C-.06 -.1 -.055 -.47 0 -.5z"/><circle cx=".03" cy="-.45" r=".018"/><circle cx="-.03" cy="-.45" r=".018"/>',
  opabinia: `${twice(`<path d="M0 -.48C.09 -.46 .1 -.36 .1 -.3L.2 -.2L.19 0L.13 .25L.03 .4L.13 .43L.08 .5L0 .42z"/><circle cx=".07" cy="-.43" r=".022"/><circle cx=".03" cy="-.485" r=".016"/>`)}${stroke(0.035, 'M0 -.48Q.05 -.66 0 -.84')}`,
  hallucigenia: `${stroke(0.06, 'M-.46 -.02Q-.36 -.06 -.24 0L.5 .02')}${Array.from({ length: 7 }, (_, i) => stroke(0.022, `M${-0.2 + i * 0.095} 0l.03 -.34`) + stroke(0.026, `M${-0.15 + i * 0.095} .02l.02 .2`)).join('')}${[0, 1, 2].map((i) => stroke(0.014, `M${-0.34 + i * 0.06} 0q-.04 .1 -.07 .15`)).join('')}`,
  wiwaxia: `<path d="M-.5 .12C-.46 -.12 -.2 -.14 0 -.14S.46 -.1 .5 .12z"/>${Array.from({ length: 8 }, (_, i) => stroke(0.03, `M${-0.32 + i * 0.09} -.1q.02 ${-0.2 - 0.14 * Math.sin(((i + 1) / 9) * Math.PI)} .16 ${-0.26 - 0.26 * Math.sin(((i + 1) / 9) * Math.PI)}`)).join('')}`,
  haplophrentis: `<path d="M-.3 -.12L.5 .04L-.3 .1z"/><path d="M-.32 -.12L-.4 .02L-.31 .06z"/>${stroke(0.03, 'M-.3 .06Q-.44 .14 -.2 .2')}${stroke(0.01, 'M-.32 .05L-.46 .06M-.32 .03L-.47 .01')}`,
  canadaspis: `${twice(`<path d="M0 -.45C.05 -.45 .1 -.25 .09 -.1Q.08 .04 .03 .05L.045 .1L.02 .44L.04 .54L0 .47z"/><circle cx=".035" cy="-.47" r=".016"/>${stroke(0.018, 'M.02 -.44Q.06 -.5 .09 -.56')}`)}`,
  cambroraster: twice(`<path d="M0 -.5C.22 -.5 .34 -.32 .36 -.06L.3 .19L.2 .06Q.13 -.08 .09 .05L.085 .090L.200 .135L.079 .133L.186 .178L.073 .176L.173 .221L.066 .219L.160 .264L.060 .262L.146 .307L.054 .305L.133 .350L.048 .348L.119 .393L.042 .391L.106 .436L.03 .445L.07 .5L0 .46z"/><circle cx=".125" cy="-.04" r=".032"/>`),
  burgessomedusa: `<path d="M-.165 .37C-.2 .1 -.19 -.5 0 -.5S.2 .1 .165 .37z" opacity=".75"/>${Array.from({ length: 15 }, (_, i) => stroke(0.009, `M${(-0.155 + i * 0.0221).toFixed(3)} .37l${((i - 7) * 0.002).toFixed(3)} .13`)).join('')}`,
  megalograptus: twice(`<path d="M0 -.5H.09Q.135 -.49 .135 -.42L.13 -.345L.155 -.29Q.175 -.2 .15 -.08L.11 .05L.07 .055L.05 .27L.02 .28L0 .5z"/><path d="M.02 .27Q.12 .28 .13 .42Q.05 .42 .02 .3z"/>${stroke(0.034, 'M.05 -.46Q.2 -.55 .24 -.72Q.25 -.86 .13 -.96')}${stroke(0.012, 'M.2 -.6l-.07 0M.235 -.69l-.09 0M.24 -.78l-.09 -.01M.21 -.87l-.07 -.03')}${stroke(0.02, 'M.12 -.42L.25 -.4L.31 -.3M.12 -.38L.26 -.31L.31 -.18')}${stroke(0.026, 'M.12 -.36L.24 -.22')}<path d="M.22 -.24Q.32 -.17 .28 -.04Q.21 -.09 .21 -.22z"/>`),
  treptoceras: `<path d="M-.004 -.5H.004L.06 .5H-.06z"/><path d="M-.05 .5H.05L.045 .54H-.045z"/>${[-0.045, -0.025, 0, 0.025, 0.045].map((x) => stroke(0.013, `M${x * 0.7} .53q${x} .1 ${x * 0.9} .2`)).join('')}<circle cx=".055" cy=".52" r=".014"/><circle cx="-.055" cy=".52" r=".014"/>`,
  endocerid: `<path d="M-.004 -.5H.004L.06 .5H-.06z"/><path d="M-.05 .5H.05L.045 .54H-.045z"/>${[-0.045, -0.025, 0, 0.025, 0.045].map((x) => stroke(0.013, `M${x * 0.7} .53q${x} .1 ${x * 0.9} .2`)).join('')}<circle cx=".055" cy=".52" r=".014"/><circle cx="-.055" cy=".52" r=".014"/>`,
  flexicalymene: twice(`<path d="M0 -.5C.2 -.5 .31 -.36 .315 -.21L.3 -.19L.2 .315Q.19 .48 0 .5z"/>${stroke(0.012, 'M.035 -.45Q.17 -.6 .21 -.78')}`),
  promopalaeaster: '<path d="M0.100 0.000L0.075 -0.250Q0.050 -0.500 0.000 -0.500Q-0.050 -0.500 -0.075 -0.250L-0.100 -0.000zM0.031 0.095L0.261 -0.006Q0.491 -0.107 0.476 -0.155Q0.460 -0.202 0.215 -0.149L-0.031 -0.095zM-0.081 0.059L0.086 0.246Q0.253 0.434 0.294 0.405Q0.334 0.375 0.208 0.158L0.081 -0.059zM-0.081 -0.059L-0.208 0.158Q-0.334 0.375 -0.294 0.405Q-0.253 0.434 -0.086 0.246L0.081 0.059zM0.031 -0.095L-0.215 -0.149Q-0.460 -0.202 -0.476 -0.155Q-0.491 -0.107 -0.261 -0.006L-0.031 0.095z"/><circle r=".11"/>',
  cyclonema: '<path d="M.05 -.5Q.17 -.36 .22 -.25Q.36 -.18 .38 -.02Q.55 .1 .5 .3Q.42 .5 .1 .5H-.2Q-.5 .42 -.5 .17Q-.48 -.02 -.36 -.08Q-.32 -.24 -.18 -.28Q-.1 -.42 .05 -.5z"/>',
  rafinesquina: '<path d="M-.5 -.38H.5Q.5 .02 .34 .2Q.18 .38 0 .38T-.34 .2Q-.5 .02 -.5 -.38z"/>',
  oenonites: `${stroke(0.055, 'M0 -.46Q.06 -.25 0 0T0 .46')}${Array.from({ length: 17 }, (_, i) => { const y = -0.42 + i * 0.053, x = 0.03 * Math.sin((y + 0.46) * 6.8); return stroke(0.008, `M${(x - 0.065).toFixed(3)} ${(y + 0.02).toFixed(3)}L${(x + 0.065).toFixed(3)} ${(y + 0.02).toFixed(3)}`); }).join('')}${stroke(0.01, 'M.01 -.47L.04 -.54M-.01 -.47L-.04 -.54')}`,
  liangshanella: '<path d="M-.13 -.44Q0 -.52 .13 -.44Q.38 -.3 .4 .02Q.38 .36 .13 .46Q0 .52 -.13 .46Q-.38 .36 -.4 .02Q-.38 -.3 -.13 -.44z"/><path d="M0 -.4V.42" stroke="#000" stroke-opacity=".5" stroke-width=".03"/>',
  elrathina: `${twice(`<path d="M0 -.5C.17 -.5 .262 -.32 .262 -.17L.246 -.14${Array.from({ length: 18 }, (_, i) => { const w = 0.246 - 0.174 * ((i + 1) / 18) ** 1.35, y = -0.17 + (i + 1) * 0.0347; return `L${(w - 0.012).toFixed(3)} ${(y - 0.012).toFixed(3)}L${w.toFixed(3)} ${y.toFixed(3)}`; }).join('')}Q.06 .5 0 .5z"/>${stroke(0.012, 'M.03 -.47Q.08 -.66 .22 -.78')}`)}`,
  henningsmoenicaris: twice(`<path d="M0 -.3C.2 -.3 .33 -.16 .33 .02S.2 .32 0 .32z"/>${stroke(0.045, 'M.06 -.26Q.14 -.36 .15 -.42')}<circle cx=".155" cy="-.44" r=".07"/>${stroke(0.02, 'M.2 .1Q.4 .1 .45 .2M.22 -.05Q.42 -.1 .47 -.02M.16 .22Q.34 .28 .37 .38')}<path d="M0 .3H.05L.03 .42L.09 .5L0 .46z"/>`),
  rehbachiella: twice(`<path d="M0 -.42C.1 -.42 .13 -.32 .12 -.2Q.11 -.12 .07 -.1L.045 .3L.06 .5L.02 .36L0 .36z"/><circle cx=".04" cy="-.43" r=".03"/>${stroke(0.022, 'M.08 -.38Q.2 -.44 .24 -.56M.11 -.3Q.26 -.32 .32 -.24')}${Array.from({ length: 11 }, (_, i) => stroke(0.014, `M.06 ${(-0.12 + i * 0.034).toFixed(3)}Q${(0.2 - i * 0.012).toFixed(3)} ${(-0.12 + i * 0.036).toFixed(3)} ${(0.24 - i * 0.015).toFixed(3)} ${(-0.03 + i * 0.038).toFixed(3)}`)).join('')}`),
  agnostus: '<path d="M0 -.5C.2 -.5 .3 -.38 .3 -.24Q.3 -.1 .27 -.075H-.27Q-.3 -.1 -.3 -.24C-.3 -.38 -.2 -.5 0 -.5zM-.25 -.055H.25V-.005H-.25zM-.25 .015H.25V.06H-.25zM-.27 .08H.27Q.31 .12 .3 .26C.29 .4 .2 .5 0 .5S-.29 .4 -.3 .26Q-.31 .12 -.27 .08z"/>',
  cambropachycope: twice(`<path d="M0 -.52C.13 -.52 .15 -.42 .14 -.36Q.12 -.28 .08 -.26L.085 -.1L.04 .25L.03 .38L0 .5z"/>${stroke(0.02, 'M.07 -.2L.2 -.26M.07 -.15L.22 -.17')}<path d="M.07 -.07L.34 -.06L.3 .07L.07 -.03zM.07 .02L.28 .05L.24 .16L.06 .06z"/>`),
  skara: twice(`<path d="M0 -.44C.1 -.42 .12 -.3 .1 -.16L.055 -.14L.03 .4L.045 .5L.01 .44L0 .44z"/>${stroke(0.018, 'M.08 -.38Q.18 -.44 .2 -.52M.1 -.3Q.22 -.32 .26 -.24M.1 -.24Q.2 -.22 .22 -.14M.05 -.1Q.13 -.06 .14 .02')}`),
  oelandocaris: twice(`<path d="M0 -.3C.12 -.3 .17 -.16 .15 0L.13 .1L.05 .16L.02 .34L0 .5z"/>${stroke(0.016, 'M.05 -.26Q.14 -.42 .32 -.52M.12 -.36Q.18 -.48 .2 -.6M.13 -.37Q.26 -.38 .38 -.36M.14 -.1Q.24 -.08 .27 0M.14 .02Q.22 .06 .24 .14M.11 .1Q.17 .15 .17 .23')}`),
  martinssonia: twice(`<path d="M0 -.42C.08 -.42 .11 -.34 .1 -.2Q.09 -.12 .07 -.1L.04 .2L.03 .32L.012 .5L0 .5z"/>${stroke(0.018, 'M.05 -.4Q.14 -.48 .15 -.58M.1 -.3Q.2 -.3 .24 -.2M.09 -.2Q.18 -.18 .2 -.08M.07 -.08Q.14 -.04 .15 .04')}`),
  hesslandona: `${twice('<path d="M.012 -.42Q.2 -.46 .33 -.4Q.4 -.1 .32 .18Q.2 .42 .012 .44z"/>')}${twice(stroke(0.02, 'M.05 -.4Q.12 -.52 .2 -.56M.03 .4L.05 .52'))}`,
  shadow: twice('<path d="M0 -.5Q.05 -.5 .05 -.4L.05 -.05L.1 .02L.1 .08L.045 .12L.04 .2L.1 .26L.085 .33L.02 .36L.1 .48L0 .46z"/>'),
  sanctacaris: twice(`<path d="M0 -.5C.12 -.5 .2 -.36 .17 -.2L.15 -.1Q.13 .2 .06 .34L.1 .44Q.06 .5 0 .5z"/>${stroke(0.016, 'M.04 -.46L.07 -.58M.08 -.44L.14 -.55')}`),
};

function animal(id: string, length: number): string {
  if (id === 'olenoides') return `${outline(olenoides.half, halfWidth, length / (olenoides.half * 2))}<g fill="none" stroke="currentColor" stroke-width=".12"><path d="M.5 -${length / 2 - 0.5}q1.6 -1.6 1.4 -4.2M-.5 -${length / 2 - 0.5}q-1.6 -1.6 -1.4 -4.2"/></g>`;
  if (id === 'isotelus') { const k = length / ISOTELUS_LENGTH; return `${outline(ISOTELUS_LENGTH / 2, isotelusWidth, k)}<g fill="none" stroke="currentColor" stroke-width="${0.14 * k}"><path d="${[1, -1].map((s) => `M${s * 0.8 * k} ${-3.3 * k}q${s * 1.2 * k} ${-0.8 * k} ${s * 1.7 * k} ${-1.9 * k}`).join('')}"/></g>`; }
  if (id === 'sidneyia') return `${outline(6.5, table, length / 13)}<g fill="none" stroke="currentColor" stroke-width=".18"><path d="M.7 -${length / 2 - 0.4}q2.6 -1.2 3 -4.4M-.7 -${length / 2 - 0.4}q-2.6 -1.2 -3 -4.4"/></g>`;
  if (id === 'pikaia') return `<path d="M0 ${-length / 2}q.55 .5 .5 ${length * 0.35}q-.1 ${length * 0.35} -.5 ${length * 0.65}q-.4 -${length * 0.3} -.5 -${length * 0.65}q-.05 -${length * 0.3} .5 -${length * 0.35}z"/><path d="M.1 ${-length / 2 + 0.2}l.35 -.6M-.1 ${-length / 2 + 0.2}l-.35 -.6" stroke="currentColor" stroke-width=".1"/>`;
  if (id === 'anomalocaris') {
    // Length counts the head and trunk; the limbs in front and the tail fan come on top.
    const h = length / 2, flaps = Array.from({ length: 13 }, (_, i) => { const y = -h * 0.55 + i * h * 0.107, w = (i < 4 ? 4.7 + i * 0.35 : 5.9 - ((i - 3) / 9) * 4) + 3.2 - (i / 12) * 2; return [1, -1].map((s) => `<path d="M0 ${y - 1}Q${s * w * 0.7} ${y - 1} ${s * w} ${y + 2.4}Q${s * w * 0.6} ${y + 2.6} 0 ${y + 1.6}z"/>`).join(''); }).join('');
    const pair = [1, -1].map((s) => `<path d="M${s * 1.1} ${-h + 1}q${s * 1.2} -4.4 ${s * 0.5} -8.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="${s * 3.7}" cy="${-h + 3.4}" r="1.5"/><path d="M0 ${h * 0.82}L${s * 4.6} ${h + 1.6}L${s * 1.6} ${h}zM0 ${h * 0.74}L${s * 5.6} ${h - 1.4}L${s * 2} ${h - 1.4}z"/>`).join('');
    return `<path d="M0 ${-h}C3.4 ${-h} 3.4 ${-h * 0.6} 3.3 ${-h * 0.3}C3.4 ${h * 0.2} 1.4 ${h * 0.7} .8 ${h}H-.8C-1.4 ${h * 0.7} -3.4 ${h * 0.2} -3.3 ${-h * 0.3}C-3.4 ${-h * 0.6} -3.4 ${-h} 0 ${-h}z"/>${flaps}${pair}`;
  }
  if (SHAPES[id]) return `<g transform="scale(${length})" stroke="currentColor" stroke-width=".006">${SHAPES[id]}</g>`;
  const r = length / 4.4; return `<path d="M${-r} ${-r * 0.7}v${r * 0.6}a${r} ${r} 0 0 0 ${r * 2} 0v${-r * 0.9}" fill="none" stroke="currentColor" stroke-width="${length * 0.1}" stroke-linecap="round"/>`;
}

/** The animal at its greatest size beside an adult hand about 18 cm long, both to the same scale. */
export function sizePicture(id: string, length: number): string {
  // Smaller than a few grains of sand: beside one of those instead, half a millimetre wide. Eight units are a millimetre.
  if (length < 0.35) return `<svg viewBox="-20 -14 40 28" role="img" aria-label="${Math.round(length * 1000) / 100} millimetres long, beside a grain of sand half a millimetre wide"><g transform="translate(-8 0)">${animal(id, length * 80)}</g><path class="hand" stroke-linejoin="round" d="M8 -1.4L10 -2.2L11.9 -1L12 .8L10.6 2L8.6 1.7L7.9 .3z"/><path class="rule" d="M6 11h8M6 10.5v1M14 10.5v1"/><text x="10" y="10" text-anchor="middle">1 mm</text><text x="10" y="5" text-anchor="middle">sand</text></svg>`;
  const finger = (x: number, y: number, x2: number, y2: number, w: number) => `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke-width="${w}"/>`;
  const hand = `<g class="hand" stroke-linecap="round"><rect x="-4.1" y="-1" width="8.2" height="9.6" rx="3"/>${finger(-3.2, 1, -4, -5.4, 1.65)}${finger(-1.15, 0, -1.4, -7.8, 1.75)}${finger(1, 0, 1.1, -8.6, 1.75)}${finger(3.1, 1, 3.7, -7.2, 1.7)}${finger(-2.6, 6.2, -6.6, 1.6, 2)}</g>`;
  // The largest are drawn against a smaller hand.
  if (length > 80) { const k = length / 95; return `<svg viewBox="-54 -50 108 118" role="img" aria-label="About ${length} centimetres long, beside an adult hand about 18 centimetres long"><g transform="translate(-10 -2)">${animal(id, length / k)}</g><g transform="translate(20 40) scale(${1 / k})">${hand}</g><path class="rule" style="stroke-width:.4" d="M${20 - 25 / k} 60h${50 / k}M${20 - 25 / k} 58.5v3M${20 + 25 / k} 58.5v3"/><text x="20" y="57" text-anchor="middle" style="font-size:4px">50 cm</text></svg>`; }
  if (length > 20) return `<svg viewBox="${length > 45 ? '-54 -50 108 88' : '-46 -29 92 58'}" role="img" aria-label="${length} centimetres long, beside an adult hand about 18 centimetres long"><g transform="translate(-16 2)">${animal(id, length)}</g><g transform="translate(17 1)">${hand}</g><path class="rule" style="stroke-width:.28" d="M12 23h10M12 22v2M22 22v2"/><text x="17" y="21" text-anchor="middle" style="font-size:2.6px">10 cm</text></svg>`;
  // Too small to make out beside a hand: the same animal again, ten times bigger.
  const close = length < 1 ? `<g transform="translate(-9 -5.6)">${animal(id, length * 10)}</g><text x="-9" y="-.9" text-anchor="middle">10 times bigger</text><text x="-9" y="4.6" text-anchor="middle">real size</text><g transform="translate(0 1.8)">` : '<g>';
  return `<svg viewBox="-20 -12.5 40 25" role="img" aria-label="${length < 1 ? `${Math.round(length * 100) / 10} millimetres` : `${length} centimetres`} long, beside an adult hand about 18 centimetres long">${close}<g transform="translate(-9 .4)">${animal(id, length)}</g></g><g transform="translate(9 .6)">${hand}</g><path class="rule" d="M-14 11.2h10M-14 10.7v1M-4 10.7v1"/><text x="-9" y="10.4" text-anchor="middle">10 cm</text></svg>`;
}
