import type { OpenAir } from './air.ts';

/**
 * A still, warm morning at the hot springs of Rhynie, in millimetres. Steam lies low over the wet ground and turns the far stems milky. How thick it lay
 * and the colour of the light are our guess; dry, warm land and ground that never dried out are not (Wellman 2018).
 */
export const RHYNIE_AIR: OpenAir = {
  below: [0.2, 0.17, 0.12], level: [0.62, 0.66, 0.62], above: [0.4, 0.56, 0.74], haze: 0.001, sun: 0xffe3b8, sunlight: 4.4, sky: 0xc2d6e8, bounce: 0x7a6a48, skylight: 0.85, fill: 0.62,
  mirror: [[0.16, 0.13, 0.08], [0.72, 0.74, 0.68], [0.75, 0.95, 1.2]], exposure: 0.95, ripple: 0, shafts: 0, snow: [0.9, 0.88, 0.8], lamp: 0.3,
  air: { zenith: [0.2, 0.36, 0.6], horizon: [0.78, 0.76, 0.66], low: [0.42, 0.4, 0.33], sun: [0.62, 0.7, 0.55], glow: 1, cloud: 0.42, haze: 0.0009, mist: { thick: 0.0034, high: 46, color: [0.84, 0.8, 0.68] }, water: { fade: [0.016, 0.0095, 0.012], color: [0.05, 0.062, 0.04] }, shade: 95, tall: 380 },
};
