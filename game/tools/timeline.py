"""Makes the maps for the timeline on the title page (public/earth/time/*.webp), one every 5 million years, and the paths of the lands (src/data/lands.json).

Usage: python3 tools/timeline.py <folder>, with the same needs as tools/earth.py. Red and green are as there, but with the deep sea smoothed
and today's coast kept only close to its line, so that the files stay small.
Blue: how much grows on the land, 0 for bare ground. This is a rough guess and not a published map: a simple rule for how much rain a place gets
(belts of latitude, and wind that dries as it crosses land), times how far plants had spread by then.
"""
import json, os
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from earth import OUT, coast, grid, heights, red, sample, then

W, AGES = 1024, range(0, 541, 5)
# Spores of the first land plants are about 470 million years old, the first forests about 385.
SPREAD = ([0, 320, 360, 385, 420, 470], [1, 1, 0.85, 0.5, 0.12, 0])
# How cold the poles were, 0 to 1: today's ice age, and the long one of the Carboniferous and Permian.
COLD = ([0, 14, 34, 50, 255, 280, 310, 340, 360, 540], [1, 0.7, 0.4, 0, 0, 0.6, 1, 0.6, 0, 0])
# Each land by a point of today that moves with it, and the times it carries the name.
LANDS = [('', 48, -100, 540, 0),  # without a name: the view follows it
         ('Laurentia', 48, -100, 540, 430), ('Baltica', 58, 38, 540, 430), ('Laurussia', 72, -40, 430, 335), ('Siberia', 64, 105, 540, 300), ('North China', 39, 112, 540, 235), ('South China', 27, 111, 540, 235), ('Gondwana', 5, 22, 540, 335), ('Pangaea', 24, -4, 335, 175),
         ('Gondwana', -8, 26, 175, 132), ('North America', 48, -100, 175, 0), ('Europe', 50, 18, 175, 0), ('Asia', 60, 95, 175, 0), ('Africa', 5, 22, 132, 0), ('South America', -10, -55, 132, 0), ('India', 22, 78, 118, 0), ('Australia', -25, 134, 95, 0), ('Antarctica', -82, 70, 132, 0)]

def growth(high, lat, age):
    y, sea = np.abs(lat), high < 0; wet = np.zeros((2, *high.shape)); km = 40000 / W * np.cos(np.radians(lat[:, 0])).clip(0.1)
    calm = np.where(y[:, 0] < 13, 6500, 1900)  # near the equator the forest makes its own rain, and the wind stays wet for longer
    for k, way in enumerate((-1, 1)):  # blowing to the west, then to the east
        m = np.full(high.shape[0], 0.6)
        for i in range(2 * W):  # twice round, so that the start does not show
            x = way * i % W; climb = np.clip(high[:, x] - high[:, (x - way) % W], 0, 1500) * (~sea[:, x])
            m = np.where(sea[:, x], m + (1 - m) * (1 - np.exp(-km / 500)), m * np.exp(-km / calm - climb / 2500)); wet[k, :, x] = m
    west = np.clip((y - 26) / 9, 0, 1); m = wet[0] * (1 - west) + wet[1] * west; m = 0.62 * m + 0.38 * np.maximum(wet[0], wet[1])  # storms also come in against the wind
    belt = 0.95 * np.exp(-(y / 13) ** 2) + 0.85 * np.exp(-((y - 50) / 17) ** 2) + 0.42
    cold = np.interp(age, *COLD); chill = np.clip((90 - 16 * cold - y - np.clip(high, 0, None) / 260) / 14, 0, 1)
    g = np.clip(m * belt * 1.75 - 0.2, 0, 1) * chill * np.interp(age, *SPREAD); near = np.where(sea, 0, 1.0)
    return gaussian_filter(g * near, 2.5, mode=('nearest', 'wrap')) / np.maximum(gaussian_filter(near, 2.5, mode=('nearest', 'wrap')), 0.05) * (gaussian_filter(near, 2.5, mode=('nearest', 'wrap')) > 0.02)

def make(age):
    lon, lat = grid(W); z, step = heights(age); h = sample(z, step, lon, lat)
    soft = gaussian_filter(h, 2, mode=('nearest', 'wrap')); r = red(np.where((h < -600) & (soft < -600), soft, h)); r = np.where(r < 100, np.round(r / 5) * 5, np.where(r > 132, np.round(r / 2) * 2, r))
    b = np.clip(np.round(growth(h, lat, age) * 21) * 12, 0, 255)
    Image.fromarray(np.dstack([r, coast(age, lon, lat, 260), b]).astype('u1')).save(f'{OUT}/time/{age}.webp', lossless=True, quality=100, method=6)

if __name__ == '__main__':
    os.makedirs(f'{OUT}/time', exist_ok=True)
    with Pool(4) as p: p.map(make, AGES, 1)
    out = [{'name': n, 'from': a, 'to': b, 'path': [[round(v, 1) for v in then(t, la, lo)[:2]] for t in range(5 * (b // 5), a + 5, 5)]} for n, la, lo, a, b in LANDS]
    with open(os.path.join(OUT, '..', '..', 'src', 'data', 'lands.json'), 'w') as f: f.write('[\n' + ',\n'.join(json.dumps(o, separators=(',', ':')) for o in out) + '\n]\n')
