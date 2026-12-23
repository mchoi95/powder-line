"""Finds open ground (pistes, bowls, lift lines) in GSI aerial photos.
Forest always has dark gaps between crowns, cleared ground does not. So: take the darkest spot
within about 6 m, and call it open when that is much brighter than in the forest around it.
Usage: clearings.py <photo.png> <photo.json> <out.npy> [preview.jpg]   (photo at zoom 17, output at zoom 16)"""
import json, sys, numpy as np
from PIL import Image
from scipy import ndimage as N
Image.MAX_IMAGE_PIXELS = None
def openness(path):
    a = np.asarray(Image.open(path)).astype(np.float32); L = a @ np.array([.30, .59, .11], np.float32)
    lo = N.minimum_filter(N.uniform_filter(L, 3), 9)[::2, ::2]
    # what forest looks like around here: a low percentile over about 700 m (photos were taken in different seasons)
    s = lo[::12, ::12]; ref = N.percentile_filter(s, 30, size=33); ref = N.gaussian_filter(ref, 2)
    ref = N.zoom(ref, 12, order=1); ref = np.pad(ref, ((0, max(0, lo.shape[0] - ref.shape[0])), (0, max(0, lo.shape[1] - ref.shape[1]))), 'edge')[:lo.shape[0], :lo.shape[1]]
    thr = np.clip(ref + 30, 58, 96)
    return N.gaussian_filter(np.clip((lo - thr) / 14 + .5, 0, 1), 1.0)
if __name__ == '__main__':
    o = openness(sys.argv[1]); np.save(sys.argv[3], (o * 255).astype(np.uint8))
    if len(sys.argv) > 4:
        a = Image.open(sys.argv[1]).resize((o.shape[1], o.shape[0])); m = Image.fromarray((o * 150).astype(np.uint8)); a.paste((255, 0, 220), (0, 0), m); w = 1500; a.resize((w, a.height * w // a.width)).save(sys.argv[4], quality=85)
