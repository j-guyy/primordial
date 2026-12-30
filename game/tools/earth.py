"""Makes the maps for the opening of each level (public/earth/*.png) and prints where each level's spot lay.

Needs: pip install numpy scipy pillow netCDF4 pygplates. Usage: python3 tools/earth.py <folder>, with these in the folder, unpacked:
- paleoDEM_0.2Deg_grids: height maps of Scotese and Wright 2018, CC BY 4.0, doi.org/10.5281/zenodo.5460860
  https://www.earthbyte.org/webdav/ftp/Data_Collections/Scotese_Wright_2018_PaleoDEM/paleoDEM_0.2Deg_grids.zip
- Rotations, Coastlines and StaticPolygons: the plate model that belongs to them, doi.org/10.5281/zenodo.10596610
  https://repo.gplates.org/webdav/pmm/paleomap/Rotations.zip, Coastlines.zip and StaticPolygons.zip

Red: height, 128 at sea level, and 127 steps up or down to 10 km on a square-root scale, so that shallow water keeps its detail.
Green: distance to the coast of today's North America, moved back in one piece with its old core, 128 on the coast and 127 steps to 640 km; 0 further out.
"""
import glob, os, sys
import netCDF4, numpy as np, pygplates as pg
from PIL import Image, ImageDraw
from scipy.ndimage import binary_closing, binary_erosion, label, map_coordinates
from scipy.spatial import cKDTree

SRC, W, H, FAR = sys.argv[1], 2048, 1024, 640
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'earth')
LEVELS = {'cambrian': (505, 'Burgess Shale', 51.44, -116.48), 'ordovician': (445, 'Caesar Creek', 39.49, -84.06)}
rot = pg.RotationModel(f'{SRC}/Rotations/PALEOMAP_PlateModel.rot'); coasts = pg.FeatureCollection(f'{SRC}/Coastlines/PALEOMAP_coastlines.gpmlz')
parts = pg.PlatePartitioner(glob.glob(f'{SRC}/StaticPolygons/*')[0], rot)

def ball(lat, lon):
    a, o = np.radians(lat), np.radians(lon); return np.stack([np.cos(a) * np.cos(o), np.cos(a) * np.sin(o), np.sin(a)], -1)

# Today's North America from the coastline file, without Greenland and the islands of the Caribbean, as one unbroken shape.
big = Image.new('1', (W * 4, H * 4)); draw = ImageDraw.Draw(big)
for f in coasts:
    if f.get_reconstruction_plate_id() == 102 or f.get_reconstruction_plate_id() > 299: continue
    for g in f.get_geometries():
        p = np.array([q.to_lat_lon() for q in g.get_points()]); y, x = p.mean(0)
        if len(p) > 2 and 14 < y < 84 and -170 < x < -52 and (y > 23.6 or x < -86) and np.ptp(p[:, 1]) < 90: draw.polygon([((b + 180) / 360 * W * 4, (90 - a) / 180 * H * 4) for a, b in p], fill=1)
land = binary_closing(np.asarray(big), iterations=5); ids, _ = label(land); land = np.isin(ids, np.flatnonzero(np.bincount(ids.ravel()) > 300)[1:])
iy, ix = np.nonzero(land & ~binary_erosion(land)); edge = cKDTree(ball(90 - (iy + 0.5) * 45 / H, -180 + (ix + 0.5) * 90 / W))

lon, lat = np.meshgrid(-180 + (np.arange(W) + 0.5) * 360 / W, 90 - (np.arange(H) + 0.5) * 180 / H); os.makedirs(OUT, exist_ok=True)
for name, (age, spot, la, lo) in LEVELS.items():
    d = netCDF4.Dataset(glob.glob(f'{SRC}/**/*_{age}Ma.nc', recursive=True)[0]); z = np.asarray(d['z'][:], float); assert d['lat'][0] == -90 and d['lon'][0] == -180
    step = 180 / (z.shape[0] - 1); high = map_coordinates(z, [(lat + 90) / step, (lon + 180) / step], order=1, mode='nearest')
    red = np.clip(np.round(128 + 127 * np.sign(high) * np.sqrt(np.abs(high) / 10000)), 0, 255)

    # Look up every pixel on today's globe, by turning it forward with the old core of the continent, block 101.
    turn = np.array([(rot.get_rotation(float(age), 101).get_inverse() * pg.PointOnSphere(*p)).to_xyz() for p in [(1., 0., 0.), (0., 1., 0.), (0., 0., 1.)]])
    now = ball(lat, lon) @ turn; away, _ = edge.query(now, distance_upper_bound=0.15, workers=-1); km = 2 * np.arcsin(np.minimum(away, 1) / 2) * 6371
    row = np.clip(((90 - np.degrees(np.arcsin(now[..., 2]))) / 180 * H * 4).astype(int), 0, H * 4 - 1); col = ((np.degrees(np.arctan2(now[..., 1], now[..., 0])) + 180) / 360 * W * 4).astype(int) % (W * 4)
    km *= np.where(land[row, col], 1, -1); green = np.where(km < -FAR, 0, np.clip(np.round(128 + 127 * km / FAR), 1, 255))
    Image.fromarray(np.dstack([red, green, np.zeros_like(red)]).astype('u1')).save(f'{OUT}/{name}.png', optimize=True)

    # The rocks of the Burgess Shale were pushed towards the middle of the continent when the Rockies rose, so the spot's own block is used.
    plate = parts.partition_point(pg.PointOnSphere(la, lo)).get_feature().get_reconstruction_plate_id(); at = rot.get_rotation(float(age), plate) * pg.PointOnSphere(la, lo); y, x = at.to_lat_lon()
    print(f'{spot} (block {plate}), {age} million years ago: latitude {y:.2f}, longitude {x:.2f}; the map gives {map_coordinates(z, [[(y + 90) / step], [(x + 180) / step]], order=1)[0]:.0f} m there')
