"""Makes the maps for the opening of each level (public/earth/*.png) and prints where each level's spot lay.

Needs: pip install numpy scipy pillow netCDF4 pygplates. Usage: python3 tools/earth.py <folder> [levels...], with these in the folder, unpacked:
- paleoDEM_0.2Deg_grids: height maps of Scotese and Wright 2018, CC BY 4.0, doi.org/10.5281/zenodo.5460860
  https://www.earthbyte.org/webdav/ftp/Data_Collections/Scotese_Wright_2018_PaleoDEM/paleoDEM_0.2Deg_grids.zip
- Rotations, Coastlines and StaticPolygons: the plate model that belongs to them, doi.org/10.5281/zenodo.10596610
  https://repo.gplates.org/webdav/pmm/paleomap/Rotations.zip, Coastlines.zip and StaticPolygons.zip

tools/timeline.py makes the smaller maps for the timeline on the title page, with the help of this file.

Red: height, 128 at sea level, and 127 steps up or down to 10 km on a square-root scale, so that shallow water keeps its detail.
Green: distance to the coast of today's North America, or of northern Europe, Britain, eastern Asia, north-west or southern Africa, Greenland, Madagascar, Australia or South America, moved back in one piece with one old block, 128 on the coast and 127 steps to 640 km; 0 further out.
Blue: how much grows on the land, for maps younger than the Devonian: taken from the timeline's map of the same age, where the rule for it is, so tools/timeline.py has to have run. It is 0 in the older ones, whose ground is drawn bare.
"""
import glob, os, sys
import netCDF4, numpy as np, pygplates as pg
from PIL import Image, ImageDraw
from scipy.ndimage import binary_closing, binary_erosion, label, map_coordinates
from scipy.spatial import cKDTree

SRC, W, H, FAR = sys.argv[1], 2048, 1024, 640
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'earth')
LEVELS = {'southchina': (253, 'Jiantianba', 30.457, 109.077, 'asia'), 'cambrian': (505, 'Burgess Shale', 51.44, -116.48, 'america'), 'ordovician': (445, 'Caesar Creek', 39.49, -84.06, 'america'), 'orsten': (500, 'Kinnekulle', 58.6, 13.4, 'europe'), 'chengjiang': (520, 'Haikou', 24.78, 102.57, 'asia'), 'fezouata': (480, 'Bni Zoli', 30.4, -6.0, 'africa'), 'qujing': (425, 'Qujing', 25.49, 103.8, 'asia'), 'bertie': (420, 'Passage Gulf', 42.95, -75.1, 'america'), 'iowa': (465, 'Decorah', 43.3, -91.79, 'america'), 'herefordshire': (430, 'Herefordshire', 52.2, -2.9, 'britain'), 'cairo': (385, 'Cairo', 42.32, -74.04, 'america'), 'greenland': (360, 'Paralleldal', 73.4, -23.5, 'greenland'), 'gogo': (380, 'Gogo Station', -18.6, 125.9, 'australia'), 'rhynie': (405, 'Rhynie', 57.34, -2.83, 'scotland'), 'beargulch': (326, 'Bear Gulch', 46.95, -109.0, 'america'), 'joggins': (318, 'Joggins', 45.69, -64.45, 'america'), 'garnett': (304, 'Garnett', 38.28, -95.24, 'america'), 'texas': (280, 'Craddock', 33.72, -99.2, 'america'), 'madagascar': (256, 'Sakamena', -22.9, 45.3, 'madagascar'), 'cleveland': (361, 'Cleveland', 41.45, -81.82, 'america'), 'karoo': (252, 'Nooitgedacht', -30.35, 25.95, 'cape'), 'nilpena': (540, 'Nilpena', -30.9, 138.3, 'australia'), 'zapla': (470, 'Sierra de Zapla', -24.2, -65.1, 'andes')}
# The height maps and the plate model stop at 540 million years ago, so Nilpena, about 555, is shown on the oldest map there is.
# The block that each of today's coasts is moved with: the old cores of North America and northern Europe, South China, north-west Africa, England with Wales, Greenland, western Australia, Madagascar, and southern Africa. For Scotland it is all of Britain again, moved with the block that Rhynie stands on.
# The map of 250 million years ago shows South China as dry land, after the sea had gone. Its last reefs grew just before that, so that level uses the map of 255.
BLOCK = {'america': 101, 'europe': 301, 'asia': 611, 'africa': 701, 'britain': 315, 'greenland': 102, 'australia': 801, 'scotland': 313, 'madagascar': 702, 'cape': 701, 'andes': 201}
rot = pg.RotationModel(f'{SRC}/Rotations/PALEOMAP_PlateModel.rot'); coasts = pg.FeatureCollection(f'{SRC}/Coastlines/PALEOMAP_coastlines.gpmlz')
parts = pg.PlatePartitioner(glob.glob(f'{SRC}/StaticPolygons/*')[0], rot)

def ball(lat, lon):
    a, o = np.radians(lat), np.radians(lon); return np.stack([np.cos(a) * np.cos(o), np.cos(a) * np.sin(o), np.sin(a)], -1)

def shape(wanted):
    """The coastline file as one unbroken shape, and where its edges are."""
    big = Image.new('1', (W * 4, H * 4)); draw = ImageDraw.Draw(big)
    for f in coasts:
        for g in f.get_geometries():
            p = np.array([q.to_lat_lon() for q in g.get_points()])
            if len(p) > 2 and wanted(f.get_reconstruction_plate_id(), p): draw.polygon([((b + 180) / 360 * W * 4, (90 - a) / 180 * H * 4) for a, b in p], fill=1)
    land = binary_closing(np.asarray(big), iterations=5); ids, _ = label(land); land = np.isin(ids, np.flatnonzero(np.bincount(ids.ravel()) > 300)[1:])
    iy, ix = np.nonzero(land & ~binary_erosion(land)); return land, 90 - (iy + 0.5) * 45 / H, -180 + (ix + 0.5) * 90 / W

def america(plate, p):
    """Today's North America, without Greenland and the islands of the Caribbean."""
    y, x = p.mean(0); return plate != 102 and plate <= 299 and 14 < y < 84 and -170 < x < -52 and (y > 23.6 or x < -86) and np.ptp(p[:, 1]) < 90

HOMES = {}
def home(name):
    """Today's coast of one part of the world: its land, and a tree of the points on its edge."""
    if name == 'scotland': name = 'britain'
    if name not in HOMES:
        if name == 'america': land, y, x = shape(america)
        elif name == 'greenland': land, y, x = shape(lambda plate, p: plate == 102)
        elif name == 'australia': land, y, x = shape(lambda plate, p: 112 < p[:, 1].mean() < 154 and -44 < p[:, 0].mean() < -10.5)
        elif name == 'madagascar': land, y, x = shape(lambda plate, p: 42 < p[:, 1].mean() < 52 and -27 < p[:, 0].mean() < -11)
        else:  # only this stretch of coast is drawn; the land behind it goes on
            land, y, x = shape(lambda plate, p: np.ptp(p[:, 1]) < 170); south, north, west, east = {'europe': (54, 71.5, 4.5, 31), 'asia': (18, 41.5, 105, 129), 'africa': (12, 37.4, -19, 11), 'cape': (-36, -15, 10, 42), 'andes': (-54, 12, -81.5, -34.5), 'britain': (49.9, 58.8, -5.75, 1.78)}[name]; k = (y > south) & (y < north) & ((x > west) | (name == 'britain') & (y > 55.4) & (x > -7.8)) & (x < east); y, x = y[k], x[k]
            if name == 'britain':  # an island: nothing goes on behind it, and Ireland is left out
                a, b = np.mgrid[0:land.shape[0], 0:land.shape[1]]; a, b = 90 - (a + 0.5) * 45 / H, -180 + (b + 0.5) * 90 / W; land = land & (a > south) & (a < north) & (b < east) & ((b > west) | (a > 55.4) & (b > -7.8))
        HOMES[name] = land, cKDTree(ball(y, x))
    return HOMES[name]

def grid(w):
    """Longitude and latitude of every pixel of a map this wide."""
    return np.meshgrid(-180 + (np.arange(w) + 0.5) * 360 / w, 90 - (np.arange(w // 2) + 0.5) * 360 / w)

def heights(age):
    """The height map nearest to this age, and its spacing in degrees."""
    name = min(glob.glob(f'{SRC}/**/*Ma.nc', recursive=True), key=lambda f: abs(float(f.rsplit('_', 1)[1][:-5]) - age))
    d = netCDF4.Dataset(name); z = np.asarray(d['z'][:], float); assert d['lat'][0] == -90 and d['lon'][0] == -180
    return z, 180 / (z.shape[0] - 1)

def sample(z, step, lon, lat): return map_coordinates(z, [(lat + 90) / step, (lon + 180) / step], order=1, mode='nearest')
def red(high): return np.clip(np.round(128 + 127 * np.sign(high) * np.sqrt(np.abs(high) / 10000)), 0, 255)

def coast(age, lon, lat, far=FAR, name='america'):
    """The green of the maps: every pixel looked up on today's globe, by turning it forward with one old block."""
    land, edge = home(name)
    turn = np.array([(rot.get_rotation(float(age), BLOCK[name]).get_inverse() * pg.PointOnSphere(*p)).to_xyz() for p in [(1., 0., 0.), (0., 1., 0.), (0., 0., 1.)]])
    now = ball(lat, lon) @ turn; away, _ = edge.query(now, distance_upper_bound=0.15); km = 2 * np.arcsin(np.minimum(away, 1) / 2) * 6371
    row = np.clip(((90 - np.degrees(np.arcsin(now[..., 2]))) / 180 * H * 4).astype(int), 0, H * 4 - 1); col = ((np.degrees(np.arctan2(now[..., 1], now[..., 0])) + 180) / 360 * W * 4).astype(int) % (W * 4)
    km *= np.where(land[row, col], 1, -1); return np.where(km < -far, 0, np.clip(np.round(128 + 127 * np.minimum(km, far if far < FAR else 1e9) / FAR), 1, 255))

def then(age, la, lo):
    """Where a point of today lay, moved with its own block, and the number of that block."""
    plate = parts.partition_point(pg.PointOnSphere(la, lo)).get_feature().get_reconstruction_plate_id(); return (*(rot.get_rotation(float(age), plate) * pg.PointOnSphere(la, lo)).to_lat_lon(), plate)

if __name__ == '__main__':
    lon, lat = grid(W); os.makedirs(OUT, exist_ok=True)
    for name, (age, spot, la, lo, near) in LEVELS.items():
        if sys.argv[2:] and name not in sys.argv[2:]: continue
        z, step = heights(age); r = red(sample(z, step, lon, lat))
        plants = np.asarray(Image.open(f'{OUT}/time/{round(age / 5) * 5}.webp').convert('RGB').split()[2].resize((W, H), Image.BICUBIC), float) if age < 358 else np.zeros_like(r)
        Image.fromarray(np.dstack([r, coast(age, lon, lat, FAR, near), plants]).astype('u1')).save(f'{OUT}/{name}.png', optimize=True)
        # The rocks of the Burgess Shale were pushed towards the middle of the continent when the Rockies rose, so the spot's own block is used.
        y, x, plate = then(age, la, lo)
        print(f'{spot} (block {plate}), {age} million years ago: latitude {y:.2f}, longitude {x:.2f}; the map gives {sample(z, step, np.array([x]), np.array([y]))[0]:.0f} m there')
