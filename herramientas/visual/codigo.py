"""Imágenes hechas con código para Raíces y Alas (no usan IA).
  raices : raíces que crecen con el algoritmo de colonización del espacio (Runions y otros, 2007): cada punta busca el agua más cercana.
  relieve: relieve de Zacatecas con datos reales de altitud (Terrain Tiles: SRTM, NED y otros) y límite estatal de geoBoundaries (CC BY 4.0).
Uso: <entorno con numpy, scipy, matplotlib y pillow>/bin/python codigo.py raices|relieve <carpeta de salida>"""
import io, json, math, os, sys, urllib.request
import numpy as np
from scipy.spatial import cKDTree

def raices(sal, W=2000, H=620, semilla=7):
    g = np.random.default_rng(semilla)
    # el agua está repartida sin orden y es más abundante abajo
    n = 5200; agua = np.c_[g.uniform(0, W, n), H * (g.random(n) ** .8) * .98 + 14]
    huecos = [(g.uniform(0, W), g.uniform(120, H), g.uniform(26, 62)) for _ in range(17)]      # piedras que hay que rodear
    for x, y, r in huecos: agua = agua[((agua[:, 0] - x) / 1.5) ** 2 + (agua[:, 1] - y) ** 2 > r * r]
    P = [(x, 0.) for x in (150, 520, 860, 1240, 1610, 1880)]; padre = [-1] * len(P); D, alcance, mata = 7., 95., 13.
    for _ in range(420):
        d, i = cKDTree(P).query(agua); ok = d < alcance
        if not ok.any(): break
        N = np.array(P); jala = {}
        for a, j in zip(agua[ok], i[ok]): v = a - N[j]; jala.setdefault(int(j), []).append(v / (np.hypot(*v) + 1e-9))
        nuevos = 0
        for j, vs in jala.items():
            v = np.sum(vs, 0) + (0, .35) + g.normal(0, .28, 2); L = np.hypot(*v)
            if L < 1e-6: continue
            q = tuple(N[j] + v / L * D)
            if q[1] < 1: continue
            P.append(q); padre.append(j); nuevos += 1
        d, _i = cKDTree(P).query(agua); agua = agua[d > mata]
        if not nuevos or not len(agua): break
    # regla de Leonardo: el grosor de una raíz al cuadrado es la suma de los de sus ramas
    gr = np.zeros(len(P)); hijos = np.bincount([p for p in padre if p >= 0], minlength=len(P)); gr[hijos == 0] = 1
    for j in range(len(P) - 1, -1, -1):
        if padre[j] >= 0: gr[padre[j]] += gr[j]
    ancho = .62 * gr ** .43; clases = [.7, 1.1, 1.7, 2.6, 4, 6, 9, 13]; rutas = {c: [] for c in clases}
    # une segmentos seguidos de la misma clase para que el archivo pese poco
    clase = [min(clases, key=lambda c: abs(c - a)) for a in ancho]; mayor = {}
    for j, p in enumerate(padre):
        if p >= 0 and (p not in mayor or gr[j] > gr[mayor[p]]): mayor[p] = j
    for j, p in enumerate(padre):
        if p < 0 or (mayor.get(p) == j and padre[p] >= 0 and clase[p] == clase[j]): continue
        cad = [P[p], P[j]]; k = j
        while k in mayor and clase[mayor[k]] == clase[j]: k = mayor[k]; cad.append(P[k])
        cad = cad[:1] + cad[1:-1:2] + cad[-1:]; a = [(round(x), round(y)) for x, y in cad]
        rutas[clase[j]].append(f"M{a[0][0]} {a[0][1]}l" + " ".join(f"{q[0] - p_[0]} {q[1] - p_[1]}" for p_, q in zip(a, a[1:])))
    s = "".join(f'<path stroke-width="{c}" opacity="{.45 + .07 * i:.2f}" d="{"".join(rutas[c])}"/>' for i, c in enumerate(clases) if rutas[c])
    open(os.path.join(sal, "raices.svg"), "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" fill="none" stroke="#f3e3cf" stroke-linecap="round" stroke-linejoin="round">{s}</svg>'); print("raíces:", len(P), "puntos")

def relieve(sal, z=9):
    from PIL import Image
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
    from matplotlib.path import Path; from matplotlib.patches import PathPatch; from matplotlib.colors import LinearSegmentedColormap, LightSource
    from scipy.ndimage import gaussian_filter, zoom
    ua = {"User-Agent": "raices-visual/1.0"}; baja = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=60).read()
    meta = json.loads(baja("https://www.geoboundaries.org/api/current/gbOpen/MEX/ADM1/")); geo = json.loads(baja(meta["simplifiedGeometryGeoJSON"]))
    est = next(f for f in geo["features"] if "acatecas" in f["properties"]["shapeName"])["geometry"]; pol = est["coordinates"] if est["type"] == "MultiPolygon" else [est["coordinates"]]
    tx = lambda lon: (lon + 180) / 360 * 2 ** z; ty = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 2 ** z
    x0, x1, y0, y1 = int(tx(-104.7)), int(tx(-100.4)), int(ty(25.4)), int(ty(20.8))
    from concurrent.futures import ThreadPoolExecutor
    def losa(c): im = np.asarray(Image.open(io.BytesIO(baja(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{c[0]}/{c[1]}.png"))).convert("RGB")).astype(float); return c, im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    A = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    with ThreadPoolExecutor(6) as e:
        for (x, y), a in e.map(losa, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]): A[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
    A = gaussian_filter(A, 1.6); h, w = A.shape; print("altitud:", int(A.min()), "a", int(A.max()), "m")
    v, c = [], []
    for poly in pol:
        for anillo in poly: q = [((tx(a) - x0) * 256, (ty(b) - y0) * 256) for a, b in anillo]; v += q; c += [Path.MOVETO] + [Path.LINETO] * (len(q) - 2) + [Path.CLOSEPOLY]
    ruta = Path(v, c); V = np.array(v); m = 40; lim = (V[:, 0].min() - m, V[:, 0].max() + m, V[:, 1].max() + m, V[:, 1].min() - m)
    fig = plt.figure(figsize=((lim[1] - lim[0]) / 100, (lim[2] - lim[3]) / 100), dpi=145); ax = fig.add_axes((0, 0, 1, 1)); ax.axis("off")
    cm = LinearSegmentedColormap.from_list("r", ["#1d3fcf", "#8fa0dc", "#e4dccb", "#eeb48f", "#f2683a", "#a83c16"]); luz = LightSource(315, 42).hillshade(A, vert_exag=.045, dx=1, dy=1)
    X, Y = np.arange(w), np.arange(h)
    ax.contour(X[::3], Y[::3], A[::3, ::3], levels=range(200, 3300, 200), colors="#16203f", linewidths=.35, alpha=.3)
    rgb = cm(np.clip((A - 1100) / (2950 - 1100), 0, 1))[..., :3] * (.52 + .62 * luz[..., None]); im = ax.imshow(np.clip(rgb, 0, 1), interpolation="bilinear"); clip = PathPatch(ruta, transform=ax.transData, fc="none", ec="#16203f", lw=1.1); ax.add_patch(clip); im.set_clip_path(clip)
    k = ax.contour(X[::2], Y[::2], A[::2, ::2], levels=range(1000, 3200, 100), colors="#16203f", linewidths=.4, alpha=.55); k.set_clip_path(clip)
    ax.set_xlim(lim[0], lim[1]); ax.set_ylim(lim[2], lim[3]); fig.savefig(os.path.join(sal, "relieve-zacatecas.png"), transparent=True); print("relieve listo")
globals()[sys.argv[1]](sys.argv[2])
