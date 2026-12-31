"""Imágenes 3D del Laboratorio: material de vidrio modelado y calculado con Blender (Cycles).
Uso: <entorno con bpy>/bin/python laboratorio.py <escena|todas> <salida> [muestras] [escala %]
Escenas: mezclas, gases, titulacion, flama, densidad, calor, cabecera."""
import bpy, sys, math, random
from mathutils import Vector
import os
esc, sal = sys.argv[1], sys.argv[2]
MUESTRAS = int(sys.argv[3]) if len(sys.argv) > 3 else 96
ESCALA = int(sys.argv[4]) if len(sys.argv) > 4 else 100
def rgb(h, a=1):
    h = h.lstrip("#"); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)
AZUL, NARANJA, CREMA, TINTA, OLIVA = "#1d3fcf", "#f2683a", "#eeebe5", "#16203f", "#7c8450"

def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = MUESTRAS
    s.cycles.use_denoising = True; s.cycles.max_bounces = 14; s.cycles.transmission_bounces = 14; s.cycles.transparent_max_bounces = 14
    s.cycles.caustics_refractive = False; s.cycles.caustics_reflective = False
    s.render.threads_mode = "FIXED"; s.render.threads = int(os.environ.get("HILOS", "9"))
    s.view_settings.view_transform = "Standard"; s.render.image_settings.file_format = "PNG"
    w = bpy.data.worlds.new("m"); s.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#f1eee8"); w.node_tree.nodes["Background"].inputs[1].default_value = .42
    return s

def mat(n, color, rug=.5, **k):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color); b.inputs["Roughness"].default_value = rug
    for c, v in k.items(): b.inputs[c.replace("_", " ")].default_value = v
    return m
def deja_luz(m):
    """El vidrio y los líquidos no tapan la luz: así lo que está dentro se ve de su color."""
    t = m.node_tree; o = t.nodes["Material Output"]; b = o.inputs["Surface"].links[0].from_socket
    x = t.nodes.new("ShaderNodeMixShader"); q = t.nodes.new("ShaderNodeBsdfTransparent"); l = t.nodes.new("ShaderNodeLightPath")
    t.links.new(l.outputs["Is Shadow Ray"], x.inputs[0]); t.links.new(b, x.inputs[1]); t.links.new(q.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs["Surface"]); return m
def vidrio(): return deja_luz(mat("vidrio", "#fbfdff", .0, Transmission_Weight=1, IOR=1.45))
def liquido(color, dens=2.2):
    m = mat("liq", "#ffffff", .0, Transmission_Weight=1, IOR=1.33); t = m.node_tree
    v = t.nodes.new("ShaderNodeVolumeAbsorption"); v.inputs[0].default_value = rgb(color); v.inputs[1].default_value = dens * 2.6
    t.links.new(v.outputs[0], t.nodes["Material Output"].inputs["Volume"]); return deja_luz(m)
def luz_mat(color, f):
    m = bpy.data.materials.new("e"); m.use_nodes = True; n = m.node_tree; e = n.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = rgb(color); e.inputs[1].default_value = f; n.links.new(e.outputs[0], n.nodes["Material Output"].inputs["Surface"]); return m

def torno(perfil, m, loc=(0, 0, 0), seg=96, nombre="t"):
    """Gira un perfil [(radio, altura)] alrededor del eje vertical."""
    v, f = [], []; n = len(perfil)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in perfil]
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1): f.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    me = bpy.data.meshes.new(nombre); me.from_pydata(v, [], f); o = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=.0005); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    o.data.materials.append(m); o.location = loc; o.select_set(False); return o
def curva(ps, pasos=8):
    """Perfil suave (Catmull-Rom) por los puntos dados."""
    P = [ps[0]] + ps + [ps[-1]]; r = []
    for i in range(1, len(P) - 2):
        a, b, c, d = map(Vector, P[i - 1:i + 3])
        for k in range(pasos):
            t = k / pasos; r.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return [(max(0, x), y) for x, y in r + [ps[-1]]]
def grosor(ext, g=.035):
    """Recipiente abierto: perfil exterior de abajo hacia arriba y de regreso por dentro, con grosor parejo."""
    d = []
    for i, (r, z) in enumerate(ext):
        a, b = Vector(ext[max(0, i - 1)]), Vector(ext[min(len(ext) - 1, i + 1)]); n = (b - a).normalized(); q = (r - n.y * g, z + n.x * g)
        if q[0] > .004 and q[1] >= ext[0][1] + g * .9: d.append(q)
    return [(0, ext[0][1])] + ext + d[::-1] + [(0, ext[0][1] + g)]
def nivel(ext, h, g=.032, base=.034):
    """Líquido que llena un recipiente hasta la altura h (entra un poco en el vidrio para que no quede aire)."""
    z0 = ext[0][1] + base; p = [(0, z0)] + [(max(0, r - g), max(z, z0)) for r, z in ext if z < h and r > g]
    r = p[-1][0]
    for (r1, z1), (r2, z2) in zip(ext, ext[1:]):
        if z1 <= h <= z2 and z2 > z1: r = r1 + (r2 - r1) * (h - z1) / (z2 - z1) - g
    return p + [(r, h), (r - .02, h - .008), (0, h - .012)]
VASO = [(.02, 0), (.6, 0), (.66, .02), (.68, .08), (.68, 1.55), (.7, 1.6), (.74, 1.63)]
MATRAZ = curva([(.02, 0), (.7, 0), (.82, .06), (.8, .18), (.3, 1.25), (.2, 1.5), (.2, 1.95), (.26, 2.02)])
BOLA = curva([(.02, 0), (.3, .03), (.62, .25), (.75, .62), (.62, 1.0), (.3, 1.24), (.18, 1.42), (.17, 2.0), (.23, 2.06)])
def tubo(alto, r=.2): return curva([(.01, 0), (r * .7, .05), (r, r), (r, alto * .5), (r, alto), (r + .03, alto + .03)])
def probeta(alto=2.6, r=.36): return [(.02, 0), (r, 0), (r, .1), (r, alto), (r + .05, alto + .05)]
def barra(a, b, r, m):
    a, b = Vector(a), Vector(b); d = b - a; bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=48, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y"); bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o
def esfera(p, r, m, sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=sub, location=p); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o
def caja(p, t, m, bisel=.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p); o = bpy.context.object; o.scale = t; bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new("b", "BEVEL"); b.width = bisel; b.segments = 3; o.data.materials.append(m); return o
def recipiente(perfil, color, h, loc, dens=2.2):
    torno(grosor(perfil), vidrio(), loc); torno(nivel(perfil, h), liquido(color, dens), loc)

def estudio(s, w, h, mira, dist, alto, lente=60, giro=0):
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, ESCALA
    # ciclorama: piso y fondo del color del papel del sitio
    p = [(-9, 0)] + [(3 + 2.2 * math.sin(a), 2.2 - 2.2 * math.cos(a)) for a in [math.pi / 2 * i / 14 for i in range(15)]] + [(5.2, 12)]
    v = [(x, y, z) for y, z in p for x in (-16, 16)]; f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(p) - 1)]
    me = bpy.data.meshes.new("fondo"); me.from_pydata(v, [], f); o = bpy.data.objects.new("fondo", me); bpy.context.collection.objects.link(o)
    for q in me.polygons: q.use_smooth = True
    me.materials.append(mat("papel", CREMA, .9, Specular_IOR_Level=.1))
    def area(loc, t, e, col="#ffffff", hacia=(0, 0, .8)):
        l = bpy.data.lights.new("a", "AREA"); l.energy = e; l.size = t; l.color = rgb(col)[:3]; ob = bpy.data.objects.new("a", l); ob.location = loc
        ob.rotation_euler = (Vector(hacia) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(ob)
    area((-4.5, -3, 6), 3, 330, "#fffaf2"); area((4.8, -.5, 4), 3, 130, "#eef2ff"); area((0, 3.2, 5.5), 5, 110, "#ffffff", (0, 6, 2)); area((.8, -8, 3.2), 4, 210, "#ffffff", (0, 0, 1.2))
    c = bpy.data.cameras.new("c"); c.lens = lente; oc = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(oc); s.camera = oc
    oc.location = (dist * math.sin(giro), -dist * math.cos(giro), alto); oc.rotation_euler = (Vector(mira) - oc.location).to_track_quat("-Z", "Y").to_euler()

def mezclas():
    random.seed(4); recipiente(VASO, "#ff8a4a", .72, (0, 0, 0), .8)
    e = mat("espuma", "#ffe9da", .45, Subsurface_Weight=.25)
    for i in range(900):   # espuma que rebosa
        a, r = random.uniform(0, 6.283), .62 * math.sqrt(random.random()); q = random.uniform(.025, .085)
        esfera((r * math.cos(a), r * math.sin(a), .74 + random.random() ** 1.1 * (1.12 - .55 * r * r)), q, e, 2)
    for i in range(120):
        a = random.gauss(4.0, .16); z = 1.66 - abs(random.gauss(0, .55)); q = random.uniform(.025, .07)
        if z > .05: esfera(((.7 + q * .7) * math.cos(a), (.7 + q * .7) * math.sin(a), z), q, e, 2)
    recipiente(tubo(1.3, .17), AZUL, .8, (1.12, .15, .0), 3)
def gases():
    random.seed(9); P = probeta(2.3, .62); torno(grosor(P, .05), vidrio())
    m = mat("metal", "#c9ccd2", .22, Metallic=1); torno([(0, 1.42), (.565, 1.42), (.565, 1.62), (0, 1.62)], mat("embolo", TINTA, .4)); barra((0, 0, 1.6), (0, 0, 2.75), .06, m)
    torno([(0, 2.72), (.4, 2.72), (.42, 2.76), (.4, 2.8), (0, 2.8)], m)
    for i, (r, z) in enumerate(((.34, 2.8), (.28, 3.02))): torno([(0, z), (r, z), (r, z + .2), (r - .03, z + .22), (0, z + .22)], mat("pesa", NARANJA, .35))
    a, b = mat("ga", AZUL, .25), mat("gb", NARANJA, .3); ps = []
    while len(ps) < 46:
        t, r = random.uniform(0, 6.283), .47 * math.sqrt(random.random()); p = Vector((r * math.cos(t), r * math.sin(t), random.uniform(.13, 1.34)))
        if all((p - q).length > .135 for q in ps): ps.append(p); esfera(p, .062, a if len(ps) % 4 else b)
def titulacion():
    m = mat("metal", "#c9ccd2", .25, Metallic=1); caja((.1, .42, .04), (1.9, 1.0, .08), mat("base", TINTA, .45), .03); barra((.86, .42, 0), (.86, .42, 4.3), .035, m); barra((.86, .42, 3.0), (.0, 0, 3.0), .03, m); torno([(.13, 2.92), (.17, 2.92), (.17, 3.08), (.13, 3.08), (.13, 2.92)], m)
    M = [(r * .92, z * .82) for r, z in MATRAZ]; recipiente(M, "#ff5fae", .48, (0, 0, .09), .5)
    B = [(.02, 2.0), (.03, 2.0), (.035, 2.25), (.115, 2.42), (.115, 4.3), (.13, 4.33)]; torno([(.018, 2.0)] + B[1:] + [(.09, 4.3), (.09, 2.45), (.018, 2.27), (.018, 2.0)], vidrio()); torno([(0, 2.28), (.018, 2.28), (.09, 2.46), (.09, 3.75), (0, 3.74)], liquido("#bcd2ff", 1.2))
    barra((-.13, 0, 2.3), (.13, 0, 2.3), .035, mat("llave", AZUL, .35)); barra((.13, -.07, 2.3), (.13, .07, 2.3), .03, mat("llave2", AZUL, .35)); esfera((0, 0, 1.93), .028, liquido("#bcd2ff", 1))
def flama():
    # colores de la prueba a la flama: Na, Li, Sr, Cu, K
    for i, (c, n) in enumerate((("#ffb21e", "Na"), ("#e8203c", "Li"), ("#ff4a1f", "Sr"), ("#15b89a", "Cu"), ("#9a6bff", "K"))):
        x = (i - 2) * .82; m = mat("mech", "#b9bdc6", .28, Metallic=1)
        torno([(0, 0), (.3, 0), (.3, .06), (.1, .12), (.1, .85), (.12, .87), (.12, .95), (.075, .95), (.075, .6), (0, .6)], m, (x, 0, 0)); barra((x, 0, .22), (x + .24, -.1, .22), .035, m)
        f = curva([(.01, .93), (.1, 1.0), (.15, 1.22), (.1, 1.62), (.03, 1.98), (0, 2.12)]); g = curva([(.01, .94), (.055, .98), (.07, 1.1), (.03, 1.3), (0, 1.38)])
        mm = bpy.data.materials.new("f"); mm.use_nodes = True; t = mm.node_tree; mix = t.nodes.new("ShaderNodeMixShader"); em = t.nodes.new("ShaderNodeEmission"); tr = t.nodes.new("ShaderNodeBsdfTransparent"); lw = t.nodes.new("ShaderNodeLayerWeight")
        lw.inputs[0].default_value = .55; em.inputs[0].default_value = rgb(c); em.inputs[1].default_value = 1.7; t.links.new(lw.outputs["Facing"], mix.inputs[0]); t.links.new(em.outputs[0], mix.inputs[1]); t.links.new(tr.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs["Surface"])
        torno(f, mm, (x, 0, 0)); torno(g, luz_mat("#6fa3ff", 1.5), (x, 0, 0))
        l = bpy.data.lights.new("p", "POINT"); l.energy = 9; l.color = rgb(c)[:3]; l.shadow_soft_size = .12; o = bpy.data.objects.new("p", l); o.location = (x, -.3, 1.4); bpy.context.collection.objects.link(o)
def densidad():
    P = probeta(2.9, .5); torno(grosor(P, .04), vidrio()); torno([(0, -.02), (.72, -.02), (.72, .05), (.5, .09), (0, .09)], mat("pie", TINTA, .4))
    capas = [("#d98a3a", .75, 1.0), ("#5fd090", 1.25, .8), ("#4f74ff", 1.8, .8), ("#ffd45a", 2.3, .8), ("#ff8a5a", 2.65, .7)]; z = .1
    for i, (c, h, d) in enumerate(capas): torno([(0, z), (.468, z), (.468, h - .004), (0, h - .004)], liquido(c, d)); z = h
    esfera((.12, -.12, .75), .13, mat("canica", "#d7dade", .15, Metallic=1)); caja((-.14, -.16, 1.8), (.24, .24, .24), mat("hielo", "#ffffff", .3, Transmission_Weight=.5), .03); esfera((.13, -.1, 2.69), .12, mat("corcho", "#c79a63", .8))
def calor():
    m = mat("metal", "#b9bdc6", .28, Metallic=1); recipiente([(r, z + 1.15) for r, z in BOLA], "#cfe2ff", 1.78, (0, 0, 0), .5)
    torno([(.5, 1.1), (.55, 1.1), (.55, 1.14), (.5, 1.14), (.5, 1.1)], m)
    for a in (.5, 2.6, 4.7): barra((.52 * math.cos(a), .52 * math.sin(a), 1.12), (.78 * math.cos(a), .78 * math.sin(a), 0), .025, m)
    torno([(0, 0), (.3, 0), (.3, .06), (.1, .12), (.1, .5), (.12, .56), (.07, .56), (0, .4)], m); torno(curva([(.01, .56), (.09, .6), (.12, .74), (.06, .93), (0, 1.04)]), luz_mat("#3f6bff", 2.2)); torno(curva([(.01, .57), (.04, .6), (.05, .68), (0, .8)]), luz_mat("#cfe0ff", 3))
    random.seed(2)
    for i in range(26): a, r = random.uniform(0, 6.283), .45 * random.random(); esfera((r * math.cos(a), r * math.sin(a), random.uniform(1.32, 1.74)), random.uniform(.015, .05), vidrio(), 2)
    caja((.12, -.1, 1.8), (.26, .24, .22), mat("hielo", "#ffffff", .12, Transmission_Weight=.85, IOR=1.31), .04); caja((-.2, .08, 1.78), (.24, .24, .24), mat("hielo", "#ffffff", .12, Transmission_Weight=.85, IOR=1.31), .04)
    barra((.02, .1, 1.5), (.14, .12, 3.75), .035, vidrio()); barra((.02, .1, 1.5), (.11, .115, 3.05), .016, mat("term", NARANJA, .4))
def cabecera():
    recipiente(MATRAZ, "#2b55ff", .62, (1.2, 0, 0), .75); recipiente(BOLA, "#ff8a4a", .72, (2.75, .5, 0), .7); recipiente(VASO, "#ffd45a", .62, (4.15, -.15, 0), .6)
    m = mat("mad", "#b98a5c", .6); caja((-.55, .5, .12), (1.7, .5, .1), m, .02); caja((-.55, .5, .82), (1.7, .5, .08), m, .02); caja((-1.36, .5, .45), (.09, .5, .86), m, .02); caja((.26, .5, .45), (.09, .5, .86), m, .02)
    for x, c, h in ((-1.05, NARANJA, .5), (-.55, "#f0b429", .72), (-.05, AZUL, .6)): recipiente(tubo(1.45, .15), c, h, (x, .5, .18), 3)
    esfera((.35, -.75, .16), .16, mat("bola", TINTA, .3)); barra((3.2, -.95, .035), (4.9, -.7, .035), .033, vidrio())
def juegos():
    """Mesa de juego: fichas hexagonales (Palabra secreta), dados, cartas de memorama y peones."""
    random.seed(11); A, N, C, T, O = (mat("j%d" % i, c, .38, Coat_Weight=.35, Coat_Roughness=.12) for i, c in enumerate((AZUL, NARANJA, "#fbf7ee", TINTA, "#f0b429")))
    def hexa(x, y, m, z=0, alto=.16):
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.42, depth=alto, location=(x, y, z + alto / 2), rotation=(0, 0, math.radians(30))); o = bpy.context.object
        b = o.modifiers.new("b", "BEVEL"); b.width = .035; b.segments = 4; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); o.data.materials.append(m); return o
    d = .755
    for f, c, m in ((0, 0, A), (0, 1, C), (0, 2, N), (1, 0, C), (1, 1, A), (1, 2, C), (2, 0, O), (2, 1, C), (-1, 1, C), (-1, 2, T), (-1, 3, A)): hexa(-.6 + c * d + (f % 2) * d / 2, -.35 + f * d * .866, m)
    hexa(-.6 + d, -.35, N, .17)
    def dado(x, y, z, n, giro):
        bpy.ops.mesh.primitive_cube_add(size=.62, location=(0, 0, 0)); o = bpy.context.object; b = o.modifiers.new("b", "BEVEL"); b.width = .07; b.segments = 5; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); o.data.materials.append(n[0]); L = [o]; q = .17
        P = {1: [(0, 0)], 2: [(-q, -q), (q, q)], 3: [(-q, -q), (0, 0), (q, q)], 5: [(-q, -q), (q, q), (0, 0), (-q, q), (q, -q)]}
        for eje, k in (("z", 5), ("y", 3), ("x", 2)):
            for u, v in P[k]: L.append(esfera({"z": (u, v, .3), "y": (u, -.3, v), "x": (.3, u, v)}[eje], .055, n[1], 3))
        e = bpy.data.objects.new("e", None); bpy.context.collection.objects.link(e)
        for k in L: k.parent = e
        e.location = (x, y, z); e.rotation_euler = (0, 0, giro)
    dado(2.3, -.95, .31, (A, C), .5); dado(2.95, -.2, .31, (C, T), -.35)
    PEON = curva([(.01, 0), (.27, 0), (.29, .06), (.24, .14), (.13, .3), (.095, .55), (.15, .62), (.09, .68)]) ; 
    for x, y, m in ((3.75, .35, N), (4.45, -.25, A), (4.3, .95, O)): torno([(0, 0)] + PEON + [(0, .7)], m, (x, y, 0)); esfera((x, y, .83), .19, m, 4)
    for i, (x, y, g, m) in enumerate(((2.3, 1.35, .28, N), (2.75, 1.45, -.05, C), (3.2, 1.3, -.33, A))):
        o = caja((0, 0, 0), (.95, 1.35, .025), m, .012); o.location = (x, y, .03 + i * .03); o.rotation_euler = (0, 0, g)
CAM = dict(juegos=((1.05, .15, .42), 14), mezclas=((.25, 0, .92), 7.6), gases=((0, 0, 1.55), 9.8), titulacion=((.1, 0, 2.1), 12.6), flama=((0, 0, 1.02), 10.4), densidad=((0, 0, 1.4), 9.2), calor=((0, 0, 1.75), 11), cabecera=((.75, 0, 1.3), 14.5))
for e in (list(CAM) if esc == "todas" else esc.split(",")):
    s = limpia(); globals()[e](); mira, d = CAM[e]
    if e == "cabecera": estudio(s, 1920, 800, mira, d, 2.3, 62)
    elif e == "juegos": estudio(s, 1920, 800, mira, d, 6.2, 66)
    else: estudio(s, 1200, 900, mira, d, mira[2] + 1.0, 70)
    s.render.filepath = os.path.join(sal, "lab-" + e + ".png"); bpy.ops.render.render(write_still=True); print("hecha", e, flush=True)
