"""
Render a spacious, grand, uncramped 16-bit pixel-art Singapore Cloud Data Center
(`canopy` & `canopy-mobile`) themed smoothly to match the `bay` starting background
(`#040e2b -> #132768 -> #624587 -> #eb698e -> #ffb76b`, Marina Bay Sands + Supertrees).

Uses UV-mapped high-detail 42U Cloud Server Rack hardware textures (`rack-front.png` +
`rack-emit.png`, Closest interpolation) on real 3D beveled cabinets, BOX pixel filter
(filter_width=0.01 -> zero blur), and camera-calibrated launch pad at exact 64.5%.
"""

import math
import os
import bpy
from mathutils import Euler, Vector
from bpy_extras.object_utils import world_to_camera_view


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples=28, exposure=-0.05):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 2
    scene.cycles.pixel_filter_type = "BOX"
    scene.cycles.filter_width = 0.01

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = exposure


def make_pbr(name, color, metallic=0.0, roughness=0.4, coat=0.0, bump=0.0, scale=10.0, emit=None, emit_s=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emit and emit_s > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_s
    if bump > 0:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 5.0
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = 0.02
        nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], b.inputs["Height"])
        nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_emissive(name, color, strength=5.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_rack_face_material():
    mat = bpy.data.materials.new("CloudRackFaceMat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.35
    bsdf.inputs["Roughness"].default_value = 0.36

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = bpy.data.images.load(os.path.abspath(".local/canopy-pixel/rack-front.png"))
    tex_alb.interpolation = "Closest"
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_em = nt.nodes.new("ShaderNodeTexImage")
    tex_em.image = bpy.data.images.load(os.path.abspath(".local/canopy-pixel/rack-emit.png"))
    tex_em.interpolation = "Closest"
    nt.links.new(tex_em.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 3.2
    return mat


def make_tiled_floor(name, base_col, rough=0.16, tile_scale=2.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.14
    bsdf.inputs["Roughness"].default_value = rough
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.42
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = tile_scale
    brick.inputs["Brick Width"].default_value = 0.5
    brick.inputs["Row Height"].default_value = 0.5
    brick.inputs["Mortar Size"].default_value = 0.018
    brick.inputs["Mortar Smooth"].default_value = 0.0
    brick.inputs["Color1"].default_value = (*base_col, 1.0)
    brick.inputs["Color2"].default_value = (base_col[0] * 1.28, base_col[1] * 1.28, base_col[2] * 1.35, 1.0)
    brick.inputs["Mortar"].default_value = (0.005, 0.008, 0.015, 1.0)
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.10
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    return obj


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def add_curve(name, pts, bevel_depth, mat, res=8):
    curve_data = bpy.data.curves.new(name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = bevel_depth
    curve_data.bevel_resolution = 3
    curve_data.resolution_u = res
    spline = curve_data.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    for i, (x, y, z) in enumerate(pts):
        spline.points[i].co = (x, y, z, 1.0)
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def add_rack_front_plane(name, x, y, z, width_y, height_z, side, mat):
    """Create a cleanly UV-mapped vertical plane facing the central aisle."""
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    # Rotate plane so its normal faces inward toward X=0 and UVs sit right-side up!
    if side < 0:
        obj.rotation_euler = Euler((math.radians(90), 0, math.radians(90)), "XYZ")
    else:
        obj.rotation_euler = Euler((math.radians(90), 0, math.radians(-90)), "XYZ")
    obj.scale = (width_y, height_z, 1.0)
    obj.data.materials.append(mat)
    return obj


def setup_sky():
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    # Deep Singapore `bay` twilight indigo ambient fill
    bg.inputs["Color"].default_value = (0.015, 0.028, 0.068, 1.0)
    bg.inputs["Strength"].default_value = 0.72
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def build_spacious_bay_dc(portrait: bool):
    clear_scene()
    setup_sky()

    # GRAND, SPACIOUS, UNCRAMPED PROPORTIONS!
    aisle_x = 2.65 if portrait else 4.05
    ceil_h = 6.25 if portrait else 6.15
    back_y = 16.5

    # Theme-matched materials harmonizing with `bay` (#040e2b -> #132768 -> #624587 -> #eb698e -> #ffb76b)
    floor_mat = make_tiled_floor("BayDCFloor", (0.014, 0.020, 0.036), rough=0.17, tile_scale=2.2)
    rack_body = make_pbr("RackBody", (0.036, 0.048, 0.078), metallic=0.72, roughness=0.30)
    rack_trim = make_pbr("RackTrim", (0.11, 0.145, 0.215), metallic=0.86, roughness=0.22)
    arch_steel = make_pbr("ArchSteel", (0.065, 0.095, 0.155), metallic=0.82, roughness=0.25)
    brass = make_pbr("WarmBrass", (0.72, 0.48, 0.22), metallic=0.90, roughness=0.22)
    wall_mat = make_pbr("BayWall", (0.030, 0.042, 0.072), metallic=0.48, roughness=0.42, bump=0.06)
    rack_face_mat = make_rack_face_material()

    cyan_em = make_emissive("CyanGlow", (0.16, 0.90, 0.96), strength=4.8)
    teal_em = make_emissive("TealGlow", (0.18, 0.86, 0.74), strength=3.6)
    orange_em = make_emissive("OrangeGlow", (1.0, 0.48, 0.14), strength=5.4)
    rose_em = make_emissive("RoseGlow", (0.94, 0.36, 0.62), strength=3.2)
    window_key = make_emissive("WindowChromaKey", (1.0, 0.0, 1.0), strength=1.0)

    # 1. Vast dark slate raised-tile floor & dark indigo industrial ceiling
    add_box("Floor", (0, 9.0, -0.05), (aisle_x * 2 + 6.0, 24.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 9.0, ceil_h + 0.25), (aisle_x * 2 + 6.0, 24.0, 0.2), rack_body)

    # 2. Clean wide-set glowing floor fiber conduits + curved feeders into the circular launch pad
    pad_y = 5.5
    for side in (-1, 1):
        add_box(f"CyanRail_{side}", (side * (aisle_x - 0.26), 8.6, 0.012), (0.065, 16.5, 0.015), cyan_em)
        add_box(f"OrangeRail_{side}", (side * (aisle_x - 0.46), 8.6, 0.012), (0.055, 16.5, 0.015), orange_em)
        # Sleek curved glowing fiber-optic channels flowing smoothly from the flanking server banks into the launch pad
        add_curve(
            f"PadFeedCyan_{side}",
            [
                (side * (aisle_x - 0.26), pad_y - 0.18, 0.025),
                (side * (aisle_x * 0.56), pad_y - 0.18, 0.025),
                (side * 1.48, pad_y - 0.02, 0.025),
                (side * 1.02, pad_y, 0.032),
            ],
            0.026,
            cyan_em,
        )
        add_curve(
            f"PadFeedOrange_{side}",
            [
                (side * (aisle_x - 0.46), pad_y - 0.38, 0.025),
                (side * (aisle_x * 0.50), pad_y - 0.38, 0.025),
                (side * 1.38, pad_y - 0.14, 0.025),
                (side * 0.96, pad_y - 0.10, 0.032),
            ],
            0.022,
            orange_em,
        )

    # 3. PROPER 42U CLOUD SERVER RACK CABINETS (UV-mapped detailed hardware faces in spacious bays!)
    # Two clean clusters of 3 server racks per side separated by airy architectural structural columns
    rack_ys = [2.6, 4.45, 6.3, 9.1, 10.95, 12.8, 14.65]
    rack_w = 1.62
    rack_h = 3.92

    for r_idx, ry in enumerate(rack_ys):
        for side in (-1, 1):
            rx = side * (aisle_x + 0.62)
            # 3D beveled steel cloud server cabinet housing + raised pedestal plinth
            add_box(f"RackPlinth_{side}_{r_idx}", (rx, ry, 0.10), (1.30, rack_w + 0.08, 0.20), rack_trim)
            add_box(f"RackBody_{side}_{r_idx}", (rx, ry, 0.20 + rack_h * 0.5), (1.20, rack_w, rack_h), rack_body, bevel=0.028)
            add_box(f"RackCrown_{side}_{r_idx}", (rx, ry, 0.20 + rack_h + 0.10), (1.28, rack_w + 0.06, 0.20), rack_trim)

            # High-detail UV-mapped 16-bit 42U Cloud Server Rack Front (NVMe sleds, fans, OLEDs, ToR switches, patch cables!)
            add_rack_front_plane(
                f"RackFront_{side}_{r_idx}",
                side * (aisle_x - 0.005),
                ry,
                0.20 + rack_h * 0.5,
                rack_w * 0.94,
                rack_h * 0.96,
                side,
                rack_face_mat,
            )

            # Real 3D vertical brushed-steel cabinet edge rails + top yellow/orange overhead fiber drop duct!
            for dy in (-rack_w * 0.49, rack_w * 0.49):
                add_box(f"RackEdge_{side}_{r_idx}_{dy:.2f}", (side * (aisle_x - 0.01), ry + dy, 0.20 + rack_h * 0.5), (0.06, 0.06, rack_h), rack_trim)
            # Vertical cable riser dropping from overhead fiber tray down into the top of each cloud rack
            add_cyl(f"RackDrop_{side}_{r_idx}", (side * (aisle_x + 0.25), ry, 0.20 + rack_h + 0.85), 0.075, 1.5, arch_steel, verts=16)

    # 4. SOARING, AIRY SINGAPORE MARINA BAY ARCHITECTURAL ARCHES & OVERHEAD FIBER CABLE TRAYS!
    arch_ys = [1.55, 7.70, 13.75]
    for a_idx, ay in enumerate(arch_ys):
        for side in (-1, 1):
            px = side * (aisle_x - 0.05)
            # Sleek monumental atrium column with warm brass collar & subtle cyan/rose vertical accent
            add_box(f"Column_{side}_{a_idx}", (px, ay, ceil_h * 0.46), (0.34, 0.42, ceil_h * 0.92), arch_steel, bevel=0.03)
            add_box(f"ColBrass_{side}_{a_idx}", (px, ay, 4.35), (0.42, 0.48, 0.14), brass)
            add_box(f"ColGlow_{side}_{a_idx}", (px - side * 0.18, ay, 2.35), (0.035, 0.07, 2.6), cyan_em if a_idx % 2 == 0 else orange_em)

        # Wide, soaring elliptical steel arch rib spanning gracefully overhead (plenty of breathing room!)
        arch_pts = []
        glow_pts = []
        for s in range(19):
            t = s / 18
            ang = math.pi * (1.0 - t)
            ax = math.cos(ang) * (aisle_x - 0.05)
            az = 4.45 + math.sin(ang) * (ceil_h - 4.35)
            arch_pts.append((ax, ay, az))
            glow_pts.append((ax * 0.97, ay, az - 0.09))
        add_curve(f"AtriumArch_{a_idx}", arch_pts, 0.13, arch_steel)
        add_curve(f"AtriumGlow_{a_idx}", glow_pts, 0.026, teal_em if a_idx != 1 else rose_em)

    # Wide overhead galvanized cloud cable-ladder raceways flanking the upper sides (leaving center clean!)
    for side in (-1, 1):
        tx = side * (aisle_x * 0.72)
        add_box(f"CableTray_{side}", (tx, 9.2, ceil_h - 0.45), (0.68, 16.0, 0.10), rack_trim)
        add_box(f"FiberRaceway_{side}", (tx - side * 0.14, 9.2, ceil_h - 0.36), (0.14, 16.0, 0.09), orange_em)
        add_box(f"CoolantPipe_{side}", (tx + side * 0.18, 9.2, ceil_h - 0.34), (0.11, 16.0, 0.11), arch_steel)

    # 5. GRAND, WIDE PANORAMIC MARINA BAY OBSERVATION CURTAIN WALL (matches `bay` background!)
    win_half_w = 2.05 if portrait else 3.25
    win_base_z = 0.75
    win_arch_z = 4.05
    arch_rise = win_half_w * 0.48
    arch_peak_z = win_arch_z + arch_rise

    # Dark architectural bulkhead wall framing the vast panoramic observation window
    add_box("BackWallL", (-win_half_w - 2.0, back_y, ceil_h * 0.5), (4.0, 0.45, ceil_h + 1.5), wall_mat)
    add_box("BackWallR", (win_half_w + 2.0, back_y, ceil_h * 0.5), (4.0, 0.45, ceil_h + 1.5), wall_mat)
    add_box("BackWallBot", (0, back_y, win_base_z * 0.5), (win_half_w * 2 + 0.6, 0.45, win_base_z), wall_mat)
    add_box("BackWallTop", (0, back_y, (arch_peak_z + ceil_h + 0.8) * 0.5), (win_half_w * 2 + 0.8, 0.45, ceil_h + 1.2 - arch_peak_z), wall_mat)
    # Corner spandrel blocks masking the upper corners cleanly above the broad arch
    for side in (-1, 1):
        for s_idx in range(8):
            t = (s_idx + 0.5) / 8
            ang = t * (math.pi * 0.5)
            wx = side * (math.cos(ang) * win_half_w + 0.75)
            wz = win_arch_z + math.sin(ang) * arch_rise + 0.58
            add_box(f"Spandrel_{side}_{s_idx}", (wx, back_y, wz), (1.5, 0.40, 1.15), wall_mat)

    # Sleek panoramic window arch frame + brass observation ledge
    frame_pts = [(-win_half_w, back_y - 0.14, win_base_z)]
    for s in range(19):
        t = s / 18
        ang = math.pi * (1.0 - t)
        frame_pts.append((math.cos(ang) * win_half_w, back_y - 0.14, win_arch_z + math.sin(ang) * arch_rise))
    frame_pts.append((win_half_w, back_y - 0.14, win_base_z))
    add_curve("WindowFrame", frame_pts, 0.13, arch_steel)
    add_box("WindowSill", (0, back_y - 0.18, win_base_z), (win_half_w * 2.06, 0.28, 0.16), brass)

    # Thin modern curtain-wall glass mullions (unobtrusive so the Marina Bay skyline breathes!)
    for mx in (-win_half_w * 0.55, 0.0, win_half_w * 0.55):
        add_box(f"MullionV_{mx:.2f}", (mx, back_y - 0.08, 3.2), (0.045, 0.06, 5.2), rack_body)
    for mz in (2.15, 3.65):
        add_box(f"MullionH_{mz:.2f}", (0, back_y - 0.08, mz), (win_half_w * 2.0, 0.06, 0.045), rack_body)

    # Camera-ONLY chromakey backdrop (zero magenta diffuse/glossy spill!)
    win_key_obj = add_box("WindowBackdropKey", (0, back_y + 0.40, 3.0), (win_half_w * 2.05, 0.05, 5.4), window_key)
    win_key_obj.visible_diffuse = False
    win_key_obj.visible_glossy = False
    win_key_obj.visible_transmission = False
    win_key_obj.visible_shadow = False

    # Warm rose-amber sunset glossy reflector (invisible to camera, casts genuine `bay` sunset glow onto floor!)
    sunset_ref = make_emissive("BaySunsetReflect", (0.98, 0.56, 0.42), strength=1.5)
    ref_obj = add_box("WindowSunsetGloss", (0, back_y + 0.35, 2.4), (win_half_w * 1.9, 0.04, 3.4), sunset_ref)
    ref_obj.visible_camera = False
    ref_obj.visible_diffuse = False
    ref_obj.visible_shadow = False

    # 6. SCULPTED GLOWING CIRCULAR LAUNCH PAD (dead-center at y=5.5 -> exact 64.5% from top!)
    pr = 0.92 if portrait else 1.06
    add_cyl("PadBase", (0, pad_y, 0.036), pr + 0.09, 0.072, rack_body, verts=56)
    add_cyl("PadBevel", (0, pad_y, 0.078), pr, 0.046, rack_trim, verts=56)
    add_cyl(
        "PadTop",
        (0, pad_y, 0.106),
        pr - 0.08,
        0.022,
        make_pbr("PadDeck", (0.04, 0.22, 0.28), metallic=0.25, roughness=0.22, emit=(0.08, 0.56, 0.64), emit_s=1.45),
        verts=56,
    )
    bpy.ops.mesh.primitive_torus_add(major_radius=pr - 0.02, minor_radius=0.026, major_segments=56, minor_segments=10, location=(0, pad_y, 0.114))
    bpy.context.active_object.data.materials.append(cyan_em)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr * 0.64, minor_radius=0.020, major_segments=56, minor_segments=10, location=(0, pad_y, 0.116))
    bpy.context.active_object.data.materials.append(orange_em)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr + 0.06, minor_radius=0.018, major_segments=56, minor_segments=8, location=(0, pad_y, 0.052))
    bpy.context.active_object.data.materials.append(orange_em)

    # 7. HARMONIOUS `bay` TWILIGHT STUDIO LIGHTING (cool royal-indigo/cyan atrium + warm rose-gold sunset spill!)
    bpy.ops.object.light_add(type="AREA", location=(0, back_y - 0.55, 2.8), rotation=(math.radians(82), 0, 0))
    win_l = bpy.context.active_object
    win_l.data.shape = "RECTANGLE"
    win_l.data.size = win_half_w * 1.85
    win_l.data.size_y = 3.2
    win_l.data.color = (1.0, 0.60, 0.48)  # warm `bay` rose-gold sunset light!
    win_l.data.energy = 2400.0
    win_l.visible_glossy = False

    # Soft overhead twilight-indigo/cyan pools illuminating the detailed cloud server racks clearly!
    for ly, en in ((3.6, 1200.0), (8.5, 1300.0), (13.2, 1100.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.25))
        al = bpy.context.active_object
        al.data.shape = "RECTANGLE"
        al.data.size = aisle_x * 1.35
        al.data.size_y = 2.0
        al.data.color = (0.48, 0.80, 1.0)
        al.data.energy = en
        al.data.spread = math.radians(88)
        al.visible_glossy = False

    # 8. CAMERA CALIBRATED SO LAUNCH PAD (0, 5.5, 0.116) PROJECTS TO EXACT 64.5% FROM TOP!
    scene = bpy.context.scene
    w, h = (300, 500) if portrait else (693, 346)
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100

    bpy.ops.object.camera_add(location=(0, -0.4, 1.56), rotation=Euler((math.radians(90), 0, 0), "XYZ"))
    cam = bpy.context.active_object
    cam.data.lens_unit = "FOV"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(56.0)
    cam.data.clip_start = 0.08
    cam.data.clip_end = 100.0
    scene.camera = cam

    pad_target = Vector((0.0, pad_y, 0.116))
    for _ in range(6):
        bpy.context.view_layer.update()
        co = world_to_camera_view(scene, cam, pad_target)
        err = co.y - 0.355
        if abs(err) < 0.0004:
            break
        cam.data.shift_y += err * (h / max(w, h))
    bpy.context.view_layer.update()
    co_after = world_to_camera_view(scene, cam, pad_target)
    print(f"[canopy-bay] {'mobile' if portrait else 'wide'} ({w}x{h}): pad at {100*(1-co_after.y):.2f}% from top", flush=True)


def main():
    out_dir = ".local/canopy-pixel"
    os.makedirs(out_dir, exist_ok=True)
    for portrait in (False, True):
        build_spacious_bay_dc(portrait)
        setup_cycles(samples=28, exposure=0.05)
        out_png = os.path.join(out_dir, "canopy-mobile.png" if portrait else "canopy.png")
        bpy.context.scene.render.image_settings.file_format = "PNG"
        bpy.context.scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        print(f"[canopy-bay] Saved {out_png}", flush=True)


if __name__ == "__main__":
    main()
