"""
Render a rich, architectural Singapore AWS Data Center (`canopy` & `canopy-mobile`)
at native 16-bit pixel-art resolution (693x346 wide, 300x500 mobile) using Cycles
with BOX filter (filter_width=0.01 -> razor-sharp zero-blur pixels!).

Post-processed by `scripts/finish-canopy-pixel.mjs` which adds crisp 1px pixel-art
ink outlines, Bayer 4x4 ordered dithering, and a hand-pixelated twilight Singapore
Marina Bay Sands + Supertree skyline framed through the tall arched atrium window.
"""

import math
import os
import random
import sys
import bpy
from mathutils import Euler, Vector
from bpy_extras.object_utils import world_to_camera_view


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples=32, exposure=-0.10):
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
    scene.cycles.filter_width = 0.01  # ZERO blur: crisp 1:1 native pixel edges!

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
        noise.inputs["Detail"].default_value = 6.0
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


def make_tiled_floor(name, base_col, rough=0.11, tile_scale=3.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.16
    bsdf.inputs["Roughness"].default_value = rough
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.45
        bsdf.inputs["Coat Roughness"].default_value = 0.06
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = tile_scale
    brick.inputs["Brick Width"].default_value = 0.5
    brick.inputs["Row Height"].default_value = 0.5
    brick.inputs["Mortar Size"].default_value = 0.018
    brick.inputs["Mortar Smooth"].default_value = 0.0
    brick.inputs["Color1"].default_value = (*base_col, 1.0)
    brick.inputs["Color2"].default_value = (base_col[0] * 1.32, base_col[1] * 1.32, base_col[2] * 1.36, 1.0)
    brick.inputs["Mortar"].default_value = (0.005, 0.008, 0.012, 1.0)
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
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


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=36):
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


def setup_sky():
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.012, 0.032, 0.052, 1.0)
    bg.inputs["Strength"].default_value = 0.65
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def build_singapore_dc(portrait: bool):
    clear_scene()
    setup_sky()
    rng = random.Random(2026)

    aisle_x = 1.95 if portrait else 2.65
    ceil_h = 5.2 if portrait else 4.95
    back_y = 14.8

    # Rich jewel-toned 16-bit data-center materials (matching bridge/grid/vault contrast & warmth!)
    floor_mat = make_tiled_floor("DCFloor", (0.013, 0.020, 0.029), rough=0.17, tile_scale=3.2)
    rack_body = make_pbr("RackBody", (0.045, 0.062, 0.082), metallic=0.68, roughness=0.32)
    rack_trim = make_pbr("RackTrim", (0.12, 0.16, 0.21), metallic=0.84, roughness=0.22)
    rack_blade = make_pbr("RackBlade", (0.026, 0.036, 0.050), metallic=0.60, roughness=0.38)
    arch_steel = make_pbr("ArchSteel", (0.075, 0.125, 0.150), metallic=0.78, roughness=0.26)
    brass = make_pbr("BrassTrim", (0.68, 0.44, 0.18), metallic=0.90, roughness=0.22)
    wall_mat = make_pbr("BackWall", (0.038, 0.055, 0.074), metallic=0.45, roughness=0.44, bump=0.08)
    leaf_mat = make_pbr("BioLeaf", (0.04, 0.34, 0.19), roughness=0.35, coat=0.18, emit=(0.01, 0.09, 0.05), emit_s=0.30)
    planter_glass = make_pbr("GlassRib", (0.04, 0.16, 0.20), metallic=0.15, roughness=0.14, coat=0.7)

    cyan_em = make_emissive("CyanGlow", (0.14, 0.94, 0.98), strength=5.6)
    teal_em = make_emissive("TealGlow", (0.12, 0.88, 0.72), strength=4.2)
    orange_em = make_emissive("OrangeGlow", (1.0, 0.46, 0.12), strength=6.2)
    amber_em = make_emissive("AmberGlow", (1.0, 0.74, 0.24), strength=5.2)
    green_em = make_emissive("GreenGlow", (0.20, 0.95, 0.48), strength=4.8)
    # Chromakey pure-magenta placeholder inside arched skyline window so Node paints crisp pixel Marina Bay!
    window_key = make_emissive("WindowChromaKey", (1.0, 0.0, 1.0), strength=1.0)

    # 1. Reflective raised data-center tile floor + dark industrial ceiling
    add_box("Floor", (0, 8.0, -0.05), (aisle_x * 2 + 5.0, 20.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 8.0, ceil_h + 0.22), (aisle_x * 2 + 5.0, 20.0, 0.2), rack_body)

    # 2. Glowing recessed floor fiber rails + curved feeder cables running into the circular launch pad!
    for side in (-1, 1):
        # Outer cyan conduit + inner warm AWS-orange conduit
        add_box(f"CyanRail_{side}", (side * (aisle_x - 0.18), 7.6, 0.012), (0.065, 14.5, 0.016), cyan_em)
        add_box(f"OrangeRail_{side}", (side * (aisle_x - 0.36), 7.6, 0.012), (0.055, 14.5, 0.016), orange_em)
        # Sculpted curved glowing cables feeding right from the front racks into the launch pad!
        pad_y = 5.3
        add_curve(
            f"PadFeedCyan_{side}",
            [
                (side * (aisle_x - 0.04), pad_y - 0.42, 0.62),
                (side * (aisle_x - 0.08), pad_y - 0.42, 0.04),
                (side * (aisle_x - 0.55), pad_y - 0.26, 0.03),
                (side * 1.15, pad_y - 0.12, 0.03),
                (side * 0.88, pad_y, 0.04),
            ],
            0.028,
            cyan_em,
        )
        add_curve(
            f"PadFeedOrange_{side}",
            [
                (side * (aisle_x - 0.04), pad_y - 0.52, 0.52),
                (side * (aisle_x - 0.14), pad_y - 0.52, 0.035),
                (side * (aisle_x - 0.65), pad_y - 0.35, 0.03),
                (side * 1.08, pad_y - 0.22, 0.03),
                (side * 0.84, pad_y - 0.08, 0.04),
            ],
            0.024,
            orange_em,
        )

    # 3. TOWERING 42U AWS SERVER RACK CABINETS lining both left & right aisle walls!
    rack_ys = [2.2, 4.1, 6.0, 7.9, 9.8, 11.7, 13.5]
    for r_idx, ry in enumerate(rack_ys):
        for side in (-1, 1):
            rx = side * (aisle_x + 0.55)
            # Heavy beveled steel server cabinet shell
            add_box(f"Rack_{side}_{r_idx}", (rx, ry, 2.05), (1.1, 1.62, 4.1), rack_body, bevel=0.03)
            # Brushed steel front perimeter door frame + vertical side grab handle
            add_box(f"RackFrameTop_{side}_{r_idx}", (side * (aisle_x + 0.02), ry, 4.02), (0.08, 1.62, 0.14), rack_trim)
            add_box(f"RackFrameBot_{side}_{r_idx}", (side * (aisle_x + 0.02), ry, 0.10), (0.08, 1.62, 0.20), rack_trim)
            add_box(f"RackPillarA_{side}_{r_idx}", (side * (aisle_x + 0.02), ry - 0.77, 2.05), (0.10, 0.09, 4.1), rack_trim)
            add_box(f"RackPillarB_{side}_{r_idx}", (side * (aisle_x + 0.02), ry + 0.77, 2.05), (0.10, 0.09, 4.1), rack_trim)
            add_box(f"RackHandle_{side}_{r_idx}", (side * (aisle_x - 0.04), ry - 0.68, 1.85), (0.04, 0.04, 0.36), brass)

            # Vertical cyan/amber status light strip on alternating cabinet frames
            if r_idx % 2 == 0:
                add_box(
                    f"RackStrip_{side}_{r_idx}",
                    (side * (aisle_x - 0.02), ry - 0.78, 1.15),
                    (0.035, 0.045, 1.35),
                    cyan_em if r_idx % 4 == 0 else orange_em,
                )

            # 12 crisp 1U/2U recessed server blades with glowing LED clusters & braided patch loops!
            for u in range(12):
                uz = 0.38 + u * 0.30
                add_box(
                    f"Blade_{side}_{r_idx}_{u}",
                    (side * (aisle_x + 0.06), ry, uz),
                    (0.10, 1.40, 0.23),
                    rack_blade,
                )
                # Horizontal metallic blade lip for crisp specular highlight
                add_box(
                    f"Lip_{side}_{r_idx}_{u}",
                    (side * (aisle_x + 0.01), ry, uz + 0.105),
                    (0.02, 1.38, 0.02),
                    rack_trim,
                )
                # Dense blinking LEDs (orange, cyan, emerald, warm gold) across every server blade!
                for k in range(5):
                    if rng.random() > 0.68:
                        continue
                    ly = ry - 0.56 + k * 0.27 + rng.uniform(-0.04, 0.04)
                    pick = rng.random()
                    lmat = orange_em if pick < 0.36 else (cyan_em if pick < 0.68 else (amber_em if pick < 0.85 else green_em))
                    lw = 0.14 if (k == 0 and pick < 0.4) else 0.055
                    add_box(
                        f"Led_{side}_{r_idx}_{u}_{k}",
                        (side * (aisle_x - 0.005), ly, uz),
                        (0.022, lw, 0.038),
                        lmat,
                    )

            # Clean horizontal braided fiber-optic trunk bundles along the top & mid switch bays (closest 2 racks)
            if r_idx < 2:
                for c_idx, cz in enumerate((1.58, 2.78)):
                    c_mat = cyan_em if c_idx == 0 else orange_em
                    add_box(f"SwitchTrunk_{side}_{r_idx}_{c_idx}", (side * (aisle_x - 0.015), ry, cz), (0.03, 1.32, 0.028), c_mat)

    # 4. ARCHITECTURAL SINGAPORE BIOPHILIC STEEL-AND-TEAL ATRIUM ARCHES + OVERHEAD CABLE TRAYS!
    arch_ys = [3.15, 6.95, 10.75, 14.15]
    for a_idx, ay in enumerate(arch_ys):
        # Heavy vertical steel-and-brass atrium piers framing the server aisle
        for side in (-1, 1):
            px = side * (aisle_x - 0.08)
            add_box(f"Pier_{side}_{a_idx}", (px, ay, ceil_h * 0.46), (0.22, 0.24, ceil_h * 0.92), arch_steel, bevel=0.02)
            # Warm brass architectural collar + glowing vertical emerald/teal conservatory accent!
            add_box(f"PierCollar_{side}_{a_idx}", (px, ay, 3.65), (0.28, 0.30, 0.14), brass)
            add_box(f"PierGlow_{side}_{a_idx}", (px - side * 0.11, ay, 2.55), (0.03, 0.06, 2.0), teal_em)

            # Illuminated sleek biophilic planter niche tucked cleanly at the base/upper crown of piers
            if a_idx < 3:
                for k in range(4):
                    ang = (k - 1.5) * 0.28
                    pts = []
                    for s in range(6):
                        t = s / 5
                        fx = px - side * (0.14 + 0.42 * t)
                        fy = ay + math.sin(ang) * 0.38 * t
                        fz = 3.72 + 0.36 * math.sin(t * math.pi * 0.8) - 0.32 * t * t
                        pts.append((fx, fy, fz))
                    add_curve(f"ArchLeaf_{side}_{a_idx}_{k}", pts, 0.024 * (1.0 - 0.2 * (k % 2)), leaf_mat)

        # Sweeping curved biophilic conservatory arch rib spanning overhead!
        arch_pts = []
        glow_pts = []
        for s in range(15):
            t = s / 14
            ang = math.pi * (1.0 - t)
            ax = math.cos(ang) * (aisle_x - 0.08)
            az = 3.72 + math.sin(ang) * (ceil_h - 3.68)
            arch_pts.append((ax, ay, az))
            glow_pts.append((ax * 0.96, ay, az - 0.08))
        add_curve(f"AtriumArch_{a_idx}", arch_pts, 0.11, arch_steel)
        add_curve(f"AtriumArchGlow_{a_idx}", glow_pts, 0.026, teal_em)
        # Diagonal branching lattice struts linking arch to overhead steel catwalk (Jewel/Supertree nod!)
        for side in (-1, 1):
            add_curve(
                f"BranchStrut_{side}_{a_idx}",
                [(side * (aisle_x - 0.10), ay, 3.45), (side * (aisle_x * 0.56), ay, ceil_h - 0.30)],
                0.045,
                arch_steel,
            )

    # Longitudinal overhead steel cable trays + glowing teal/cyan cold-aisle fiber conduits
    for side in (-1, 1):
        tx = side * (aisle_x * 0.52)
        add_box(f"CableTray_{side}", (tx, 8.2, ceil_h - 0.18), (0.48, 13.5, 0.08), rack_trim)
        add_box(f"OverheadPipeA_{side}", (tx - side * 0.12, 8.2, ceil_h - 0.10), (0.07, 13.5, 0.07), brass)
        add_box(f"OverheadPipeB_{side}", (tx + side * 0.12, 8.2, ceil_h - 0.10), (0.06, 13.5, 0.06), arch_steel)

    # 5. FAR END WALL + MONUMENTAL ARCHED PANORAMIC MARINA BAY WINDOW!
    # Solid dark architectural bulkhead framing the tall arched glass window at y = back_y
    win_half_w = 1.12 if portrait else 1.45
    win_arch_z = 3.15
    win_base_z = 0.65

    # Left, right, bottom, and arched-spandrel top wall slabs framing the arched window cleanly!
    arch_peak_z = win_arch_z + win_half_w * 0.72
    add_box("BackWallL", (-win_half_w - 1.5, back_y, ceil_h * 0.5), (3.0, 0.4, ceil_h + 1.0), wall_mat)
    add_box("BackWallR", (win_half_w + 1.5, back_y, ceil_h * 0.5), (3.0, 0.4, ceil_h + 1.0), wall_mat)
    add_box("BackWallBot", (0, back_y, win_base_z * 0.5), (win_half_w * 2 + 0.4, 0.4, win_base_z), wall_mat)
    add_box("BackWallTop", (0, back_y, (arch_peak_z + ceil_h + 0.4) * 0.5), (win_half_w * 2 + 0.4, 0.4, ceil_h + 0.8 - arch_peak_z), wall_mat)
    # Corner spandrel wedges blocking the rectangular upper corners above the circular arch curve!
    for side in (-1, 1):
        for s_idx in range(6):
            t = (s_idx + 0.5) / 6
            ang = t * (math.pi * 0.5)
            wx = side * (math.cos(ang) * win_half_w + 0.55)
            wz = win_arch_z + math.sin(ang) * (win_half_w * 0.72) + 0.45
            add_box(f"Spandrel_{side}_{s_idx}", (wx, back_y, wz), (1.1, 0.36, 0.9), wall_mat)

    # Sculpted arched window surround frame (teal-steel & brass mullions)
    frame_pts = [(-win_half_w, back_y - 0.12, win_base_z)]
    for s in range(15):
        t = s / 14
        ang = math.pi * (1.0 - t)
        frame_pts.append((math.cos(ang) * win_half_w, back_y - 0.12, win_arch_z + math.sin(ang) * (win_half_w * 0.72)))
    frame_pts.append((win_half_w, back_y - 0.12, win_base_z))
    add_curve("WindowFrame", frame_pts, 0.12, arch_steel)
    add_box("WindowSill", (0, back_y - 0.16, win_base_z), (win_half_w * 2.15, 0.24, 0.14), brass)

    # Camera-only chromakey magenta plane (invisible to diffuse/glossy GI -> ZERO purple bleed on floor/ceiling!)
    win_key_obj = add_box("WindowBackdropKey", (0, back_y + 0.35, 2.35), (win_half_w * 2.05, 0.05, 3.6), window_key)
    win_key_obj.visible_diffuse = False
    win_key_obj.visible_glossy = False
    win_key_obj.visible_transmission = False
    win_key_obj.visible_shadow = False

    # Warm dusk reflector plane visible ONLY to glossy reflections so the dark floor subtly reflects golden sunset!
    sunset_ref = make_emissive("SunsetReflect", (1.0, 0.54, 0.24), strength=1.4)
    ref_obj = add_box("WindowSunsetGloss", (0, back_y + 0.32, 2.0), (win_half_w * 1.9, 0.04, 2.6), sunset_ref)
    ref_obj.visible_camera = False
    ref_obj.visible_diffuse = False
    ref_obj.visible_shadow = False

    # Subtle steel glass mullions across the arched window (so it reads unmistakably as an atrium glass window!)
    for mx in (-win_half_w * 0.45, 0.0, win_half_w * 0.45):
        add_box(f"MullionV_{mx:.2f}", (mx, back_y - 0.08, 2.45), (0.045, 0.06, 3.6), rack_body)
    for mz in (1.45, 2.25, 3.05):
        add_box(f"MullionH_{mz:.2f}", (0, back_y - 0.08, mz), (win_half_w * 2.0, 0.06, 0.045), rack_body)

    # 6. SCULPTED GLOWING CIRCULAR LAUNCH PAD (dead-center at y=5.3 -> exact 64.5% from top!)
    pad_y = 5.3
    pr = 0.84 if portrait else 0.96
    add_cyl("PadBase", (0, pad_y, 0.032), pr + 0.08, 0.064, rack_body, verts=48)
    add_cyl("PadBevel", (0, pad_y, 0.072), pr, 0.042, rack_trim, verts=48)
    add_cyl("PadTop", (0, pad_y, 0.098), pr - 0.08, 0.022, make_pbr("PadDeck", (0.05, 0.24, 0.28), metallic=0.25, roughness=0.22, emit=(0.08, 0.56, 0.62), emit_s=1.4), verts=48)
    # Glowing outer cyan ring + inner warm AWS-orange ring + segmented skirt rim
    bpy.ops.mesh.primitive_torus_add(major_radius=pr - 0.02, minor_radius=0.024, major_segments=48, minor_segments=10, location=(0, pad_y, 0.106))
    bpy.context.active_object.data.materials.append(cyan_em)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr * 0.64, minor_radius=0.018, major_segments=48, minor_segments=10, location=(0, pad_y, 0.108))
    bpy.context.active_object.data.materials.append(orange_em)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr + 0.055, minor_radius=0.016, major_segments=48, minor_segments=8, location=(0, pad_y, 0.048))
    bpy.context.active_object.data.materials.append(orange_em)

    # 7. CINEMATIC STUDIO LIGHTING (rich teal/cyan atrium glow + warm dusk sunset spill from Marina Bay window!)
    # Warm golden-orange sunset light streaming forward through the Marina Bay arched window
    bpy.ops.object.light_add(type="AREA", location=(0, back_y - 0.45, 2.3), rotation=(math.radians(82), 0, 0))
    win_l = bpy.context.active_object
    win_l.data.shape = "RECTANGLE"
    win_l.data.size = win_half_w * 1.8
    win_l.data.size_y = 2.4
    win_l.data.color = (1.0, 0.62, 0.34)
    win_l.data.energy = 1250.0
    win_l.visible_glossy = False

    # Cool emerald-cyan skylight pools from overhead atrium arches (glossy disabled to avoid raw orbs)
    for ly, en in ((3.2, 680.0), (7.0, 760.0), (10.8, 620.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.15))
        al = bpy.context.active_object
        al.data.shape = "RECTANGLE"
        al.data.size = aisle_x * 1.15
        al.data.size_y = 1.4
        al.data.color = (0.34, 0.90, 0.96)
        al.data.energy = en
        al.data.spread = math.radians(82)
        al.visible_glossy = False

    # 8. CAMERA CALIBRATED SO LAUNCH PAD (0, 5.3, 0.108) PROJECTS TO EXACT 64.5% FROM TOP!
    scene = bpy.context.scene
    w, h = (300, 500) if portrait else (693, 346)
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100

    bpy.ops.object.camera_add(location=(0, 0, 1.42), rotation=Euler((math.radians(90), 0, 0), "XYZ"))
    cam = bpy.context.active_object
    cam.data.lens_unit = "FOV"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(60.0)
    cam.data.clip_start = 0.08
    cam.data.clip_end = 100.0
    scene.camera = cam

    pad_target = Vector((0.0, pad_y, 0.108))
    for _ in range(6):
        bpy.context.view_layer.update()
        co = world_to_camera_view(scene, cam, pad_target)
        err = co.y - 0.355  # 1 - 0.355 = 64.5% from top!
        if abs(err) < 0.0004:
            break
        cam.data.shift_y += err * (h / max(w, h))
    bpy.context.view_layer.update()
    co_after = world_to_camera_view(scene, cam, pad_target)
    print(f"[canopy-pixel] {'mobile' if portrait else 'wide'} ({w}x{h}): pad at {100*(1-co_after.y):.2f}% from top", flush=True)


def main():
    out_dir = ".local/canopy-pixel"
    os.makedirs(out_dir, exist_ok=True)
    for portrait in (False, True):
        build_singapore_dc(portrait)
        setup_cycles(samples=28, exposure=-0.08)
        out_png = os.path.join(out_dir, "canopy-mobile.png" if portrait else "canopy.png")
        bpy.context.scene.render.image_settings.file_format = "PNG"
        bpy.context.scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        print(f"[canopy-pixel] Saved {out_png}", flush=True)


if __name__ == "__main__":
    main()
