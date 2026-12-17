"""
Render ALL 5 remaining regional Cloud Data Center halls (`bridge`, `grid`, `polar`, `dunes`, `vault`)
at native full high resolution (`2080x1040` desktop & `900x1500` mobile) matching our flagship
Singapore `canopy` hall:
- Wide, spacious, uncramped cloud data center hall proportions
- Real UV-mapped 640x1536 42U Cloud Server Rack hardware per regional theme
- Distinct regional architecture, lighting, ceiling structure, and panoramic centerpiece/window
- Launch pad calibrated to exact 64.5% down from top on every wide & mobile render
"""

import argparse
import math
import os
import sys
import bpy
from mathutils import Euler, Vector
from bpy_extras.object_utils import world_to_camera_view


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples=36, exposure=0.05):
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
    scene.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
    scene.cycles.filter_width = 1.25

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


def make_rack_face_material(theme_name):
    mat = bpy.data.materials.new(f"RackFace_{theme_name}")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.35
    bsdf.inputs["Roughness"].default_value = 0.36

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = bpy.data.images.load(os.path.abspath(f".local/halls-hires/racks/{theme_name}-front.png"))
    tex_alb.interpolation = "Linear"
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_em = nt.nodes.new("ShaderNodeTexImage")
    tex_em.image = bpy.data.images.load(os.path.abspath(f".local/halls-hires/racks/{theme_name}-emit.png"))
    tex_em.interpolation = "Linear"
    nt.links.new(tex_em.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 3.2
    return mat


def make_tiled_floor(name, base_col, rough=0.22, tile_scale=2.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.14
    bsdf.inputs["Roughness"].default_value = rough
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.40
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
    brick.inputs["Color2"].default_value = (base_col[0] * 1.28, base_col[1] * 1.28, base_col[2] * 1.32, 1.0)
    brick.inputs["Mortar"].default_value = (0.005, 0.007, 0.011, 1.0)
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
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    if side < 0:
        obj.rotation_euler = Euler((math.radians(90), 0, math.radians(90)), "XYZ")
    else:
        obj.rotation_euler = Euler((math.radians(90), 0, math.radians(-90)), "XYZ")
    obj.scale = (width_y, height_z, 1.0)
    obj.data.materials.append(mat)
    return obj


def setup_world(col, strength=0.6):
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*col, 1.0)
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def add_standard_cloud_racks(aisle_x, rack_body, rack_trim, drop_mat, rack_face_mat):
    rack_ys = [2.6, 4.45, 6.3, 9.1, 10.95, 12.8, 14.65]
    rack_w = 1.62
    rack_h = 3.92
    for r_idx, ry in enumerate(rack_ys):
        for side in (-1, 1):
            rx = side * (aisle_x + 0.62)
            add_box(f"RackPlinth_{side}_{r_idx}", (rx, ry, 0.10), (1.30, rack_w + 0.08, 0.20), rack_trim)
            add_box(f"RackBody_{side}_{r_idx}", (rx, ry, 0.20 + rack_h * 0.5), (1.20, rack_w, rack_h), rack_body, bevel=0.028)
            add_box(f"RackCrown_{side}_{r_idx}", (rx, ry, 0.20 + rack_h + 0.10), (1.28, rack_w + 0.06, 0.20), rack_trim)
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
            for dy in (-rack_w * 0.49, rack_w * 0.49):
                add_box(f"RackEdge_{side}_{r_idx}_{dy:.2f}", (side * (aisle_x - 0.01), ry + dy, 0.20 + rack_h * 0.5), (0.06, 0.06, rack_h), rack_trim)
            add_cyl(f"RackDrop_{side}_{r_idx}", (side * (aisle_x + 0.25), ry, 0.20 + rack_h + 0.85), 0.075, 1.5, drop_mat, verts=16)


def add_floor_rails_and_pad(portrait, aisle_x, pad_y, rail_a, rail_b, rack_body, rack_trim, deck_col, deck_emit, ring_outer, ring_inner, ring_skirt):
    for side in (-1, 1):
        add_box(f"OuterRail_{side}", (side * (aisle_x - 0.26), 8.6, 0.012), (0.065, 16.5, 0.015), rail_a)
        add_box(f"InnerRail_{side}", (side * (aisle_x - 0.46), 8.6, 0.012), (0.055, 16.5, 0.015), rail_b)
        add_curve(
            f"PadFeedA_{side}",
            [
                (side * (aisle_x - 0.26), pad_y - 0.18, 0.025),
                (side * (aisle_x * 0.56), pad_y - 0.18, 0.025),
                (side * 1.48, pad_y - 0.02, 0.025),
                (side * 1.02, pad_y, 0.032),
            ],
            0.026,
            rail_a,
        )
        add_curve(
            f"PadFeedB_{side}",
            [
                (side * (aisle_x - 0.46), pad_y - 0.38, 0.025),
                (side * (aisle_x * 0.50), pad_y - 0.38, 0.025),
                (side * 1.38, pad_y - 0.14, 0.025),
                (side * 0.96, pad_y - 0.10, 0.032),
            ],
            0.022,
            rail_b,
        )

    pr = 0.92 if portrait else 1.06
    add_cyl("PadBase", (0, pad_y, 0.036), pr + 0.09, 0.072, rack_body, verts=56)
    add_cyl("PadBevel", (0, pad_y, 0.078), pr, 0.046, rack_trim, verts=56)
    add_cyl("PadTop", (0, pad_y, 0.106), pr - 0.08, 0.022, make_pbr("PadDeck", deck_col, metallic=0.30, roughness=0.24, emit=deck_emit, emit_s=1.3), verts=56)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr - 0.02, minor_radius=0.026, major_segments=56, minor_segments=10, location=(0, pad_y, 0.114))
    bpy.context.active_object.data.materials.append(ring_outer)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr * 0.64, minor_radius=0.020, major_segments=56, minor_segments=10, location=(0, pad_y, 0.116))
    bpy.context.active_object.data.materials.append(ring_inner)
    bpy.ops.mesh.primitive_torus_add(major_radius=pr + 0.06, minor_radius=0.018, major_segments=56, minor_segments=8, location=(0, pad_y, 0.052))
    bpy.context.active_object.data.materials.append(ring_skirt)


def add_arched_window_wall(portrait, back_y, ceil_h, win_half_w, win_base_z, win_arch_z, wall_mat, frame_mat, sill_mat, mullion_mat, gloss_col, gloss_strength=1.4):
    arch_rise = win_half_w * 0.48
    arch_peak_z = win_arch_z + arch_rise
    window_key = make_emissive("WindowChromaKey", (1.0, 0.0, 1.0), strength=1.0)

    add_box("BackWallL", (-win_half_w - 2.0, back_y, ceil_h * 0.5), (4.0, 0.45, ceil_h + 1.5), wall_mat)
    add_box("BackWallR", (win_half_w + 2.0, back_y, ceil_h * 0.5), (4.0, 0.45, ceil_h + 1.5), wall_mat)
    add_box("BackWallBot", (0, back_y, win_base_z * 0.5), (win_half_w * 2 + 0.6, 0.45, win_base_z), wall_mat)
    add_box("BackWallTop", (0, back_y, (arch_peak_z + ceil_h + 0.8) * 0.5), (win_half_w * 2 + 0.8, 0.45, ceil_h + 1.2 - arch_peak_z), wall_mat)
    for side in (-1, 1):
        for s_idx in range(8):
            t = (s_idx + 0.5) / 8
            ang = t * (math.pi * 0.5)
            wx = side * (math.cos(ang) * win_half_w + 0.75)
            wz = win_arch_z + math.sin(ang) * arch_rise + 0.58
            add_box(f"Spandrel_{side}_{s_idx}", (wx, back_y, wz), (1.5, 0.40, 1.15), wall_mat)

    frame_pts = [(-win_half_w, back_y - 0.14, win_base_z)]
    for s in range(19):
        t = s / 18
        ang = math.pi * (1.0 - t)
        frame_pts.append((math.cos(ang) * win_half_w, back_y - 0.14, win_arch_z + math.sin(ang) * arch_rise))
    frame_pts.append((win_half_w, back_y - 0.14, win_base_z))
    add_curve("WindowFrame", frame_pts, 0.13, frame_mat)
    add_box("WindowSill", (0, back_y - 0.18, win_base_z), (win_half_w * 2.06, 0.28, 0.16), sill_mat)

    for mx in (-win_half_w * 0.55, 0.0, win_half_w * 0.55):
        add_box(f"MullionV_{mx:.2f}", (mx, back_y - 0.08, 3.2), (0.045, 0.06, 5.2), mullion_mat)
    for mz in (2.15, 3.65):
        add_box(f"MullionH_{mz:.2f}", (0, back_y - 0.08, mz), (win_half_w * 2.0, 0.06, 0.045), mullion_mat)

    win_key_obj = add_box("WindowBackdropKey", (0, back_y + 0.40, 3.0), (win_half_w * 2.05, 0.05, 5.4), window_key)
    win_key_obj.visible_diffuse = False
    win_key_obj.visible_glossy = False
    win_key_obj.visible_transmission = False
    win_key_obj.visible_shadow = False

    ref_mat = make_emissive("WindowGlossRef", gloss_col, strength=gloss_strength)
    ref_obj = add_box("WindowGloss", (0, back_y + 0.35, 2.4), (win_half_w * 1.9, 0.04, 3.4), ref_mat)
    ref_obj.visible_camera = False
    ref_obj.visible_diffuse = False
    ref_obj.visible_shadow = False


def setup_camera(portrait: bool, pad_y: float, label: str):
    scene = bpy.context.scene
    w, h = (900, 1500) if portrait else (2080, 1040)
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
    print(f"[hires] {label} ({'mobile' if portrait else 'wide'} {w}x{h}): pad at {100*(1-co_after.y):.2f}% from top", flush=True)


# ---------------------------------------------------------------------------
# 1. BRIDGE (San Francisco / US West) — Golden-Gate Truss Cloud Data Center
# ---------------------------------------------------------------------------
def build_bridge(portrait: bool):
    clear_scene()
    setup_world((0.014, 0.022, 0.044), 0.62)
    aisle_x = 2.65 if portrait else 4.05
    ceil_h = 6.25 if portrait else 6.15
    back_y, pad_y = 16.5, 5.5

    floor_mat = make_tiled_floor("BridgeFloor", (0.015, 0.019, 0.028), rough=0.22)
    rack_body = make_pbr("BridgeRackBody", (0.028, 0.036, 0.052), metallic=0.72, roughness=0.32)
    rack_trim = make_pbr("BridgeRackTrim", (0.10, 0.125, 0.165), metallic=0.84, roughness=0.24)
    gg_orange = make_pbr("GoldenGateSteel", (0.50, 0.13, 0.06), metallic=0.76, roughness=0.28)
    wall_mat = make_pbr("BridgeWall", (0.024, 0.032, 0.048), metallic=0.45, roughness=0.44)
    cyan_em = make_emissive("BridgeCyan", (0.18, 0.88, 0.98), strength=5.0)
    orange_em = make_emissive("BridgeOrange", (1.0, 0.44, 0.14), strength=5.2)

    add_box("Floor", (0, 9.0, -0.05), (aisle_x * 2 + 6.0, 24.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 9.0, ceil_h + 0.25), (aisle_x * 2 + 6.0, 24.0, 0.2), rack_body)
    add_standard_cloud_racks(aisle_x, rack_body, rack_trim, gg_orange, make_rack_face_material("bridge"))
    add_floor_rails_and_pad(portrait, aisle_x, pad_y, cyan_em, orange_em, rack_body, rack_trim, (0.04, 0.14, 0.20), (0.06, 0.42, 0.56), cyan_em, orange_em, orange_em)

    # Monumental Golden-Gate-orange Art-Deco riveted steel truss arches & overhead steel catwalk!
    for a_idx, ay in enumerate((1.55, 7.70, 13.75)):
        for side in (-1, 1):
            px = side * (aisle_x - 0.05)
            add_box(f"SteelCol_{side}_{a_idx}", (px, ay, ceil_h * 0.46), (0.38, 0.44, ceil_h * 0.92), gg_orange, bevel=0.03)
            # Diagonal riveted truss braces linking tower columns to overhead bridge girder
            add_curve(f"Brace_{side}_{a_idx}", [(px, ay, 3.8), (side * (aisle_x * 0.48), ay, ceil_h - 0.35)], 0.11, gg_orange)
        add_box(f"Girder_{a_idx}", (0, ay, ceil_h - 0.35), (aisle_x * 2.02, 0.38, 0.42), gg_orange, bevel=0.02)
        if a_idx == 1:
            # High-bay steel inspection catwalk spanning across the aisle!
            add_box("CatwalkDeck", (0, ay, 4.75), (aisle_x * 1.98, 0.72, 0.10), rack_trim)
            add_box("CatwalkRail", (0, ay - 0.34, 5.15), (aisle_x * 1.98, 0.05, 0.06), gg_orange)
            add_box("CatwalkStrip", (0, ay - 0.34, 4.72), (aisle_x * 1.65, 0.04, 0.04), orange_em)

    # Longitudinal steel truss beams & sweeping interior suspension stay cables
    for side in (-1, 1):
        add_box(f"LongGirder_{side}", (side * (aisle_x - 0.10), 9.2, 4.65), (0.34, 16.0, 0.36), gg_orange)

    add_arched_window_wall(portrait, back_y, ceil_h, 2.05 if portrait else 3.20, 0.75, 4.05, wall_mat, gg_orange, gg_orange, rack_body, (1.0, 0.56, 0.28), 1.5)

    bpy.ops.object.light_add(type="AREA", location=(0, back_y - 0.55, 2.8), rotation=(math.radians(82), 0, 0))
    wl = bpy.context.active_object
    wl.data.shape, wl.data.size, wl.data.size_y = "RECTANGLE", 5.8, 3.2
    wl.data.color, wl.data.energy, wl.visible_glossy = (1.0, 0.58, 0.28), 2200.0, False
    for ly, en in ((3.6, 1100.0), (8.5, 1150.0), (13.2, 1000.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.25))
        al = bpy.context.active_object
        al.data.shape, al.data.size, al.data.size_y = "RECTANGLE", aisle_x * 1.3, 2.0
        al.data.color, al.data.energy, al.visible_glossy = (0.62, 0.84, 1.0), en, False
    setup_camera(portrait, pad_y, "bridge")


# ---------------------------------------------------------------------------
# 2. GRID (Tokyo / East Asia) — Neo-Tokyo Cyber Cloud Data Center + Torii Core
# ---------------------------------------------------------------------------
def build_grid(portrait: bool):
    clear_scene()
    setup_world((0.018, 0.008, 0.036), 0.60)
    aisle_x = 2.65 if portrait else 4.05
    ceil_h = 6.25 if portrait else 6.15
    back_y, pad_y = 16.5, 5.5

    floor_mat = make_tiled_floor("GridFloor", (0.012, 0.010, 0.022), rough=0.16)
    rack_body = make_pbr("GridRackBody", (0.022, 0.019, 0.036), metallic=0.74, roughness=0.30)
    rack_trim = make_pbr("GridRackTrim", (0.08, 0.068, 0.12), metallic=0.84, roughness=0.22)
    crimson = make_pbr("ToriiCrimson", (0.42, 0.045, 0.065), roughness=0.30, coat=0.45)
    cedar = make_pbr("DarkCedar", (0.08, 0.036, 0.030), roughness=0.44)
    pink_em = make_emissive("NeonPink", (1.0, 0.18, 0.58), strength=6.2)
    cyan_em = make_emissive("NeonCyan", (0.14, 0.92, 1.0), strength=5.6)
    lantern_em = make_emissive("LanternGlow", (1.0, 0.42, 0.16), strength=5.0)
    gold_em = make_emissive("NeonGold", (1.0, 0.72, 0.24), strength=4.6)

    add_box("Floor", (0, 9.0, -0.05), (aisle_x * 2 + 6.0, 24.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 9.0, ceil_h + 0.25), (aisle_x * 2 + 6.0, 24.0, 0.2), rack_body)
    add_standard_cloud_racks(aisle_x, rack_body, rack_trim, rack_trim, make_rack_face_material("grid"))
    add_floor_rails_and_pad(portrait, aisle_x, pad_y, pink_em, gold_em, rack_body, rack_trim, (0.08, 0.03, 0.12), (0.36, 0.10, 0.34), pink_em, cyan_em, pink_em)

    # Crisp square neon portal gantry frames + glowing red hanging paper lanterns!
    for a_idx, ay in enumerate((1.55, 7.70, 13.75)):
        frame_em = pink_em if a_idx != 1 else gold_em
        for side in (-1, 1):
            px = side * (aisle_x - 0.08)
            add_box(f"PortalLeg_{side}_{a_idx}", (px, ay, ceil_h * 0.46), (0.24, 0.28, ceil_h * 0.92), cedar, bevel=0.02)
            add_box(f"PortalNeonV_{side}_{a_idx}", (px - side * 0.13, ay, ceil_h * 0.46), (0.04, 0.05, ceil_h * 0.88), frame_em)
            # Hanging glowing Japanese lantern on bracket
            if a_idx > 0:
                lx = px - side * 0.46
                add_box(f"Bracket_{side}_{a_idx}", (px - side * 0.28, ay, 4.15), (0.48, 0.06, 0.06), cedar)
                add_cyl(f"Lantern_{side}_{a_idx}", (lx, ay, 3.72), 0.20, 0.56, lantern_em, verts=20)
                add_cyl(f"LanternCapT_{side}_{a_idx}", (lx, ay, 4.02), 0.18, 0.06, rack_body, verts=20)
                add_cyl(f"LanternCapB_{side}_{a_idx}", (lx, ay, 3.42), 0.18, 0.06, rack_body, verts=20)
        add_box(f"PortalBeam_{a_idx}", (0, ay, ceil_h - 0.42), (aisle_x * 2.0, 0.28, 0.28), cedar)
        add_box(f"PortalNeonH_{a_idx}", (0, ay - 0.15, ceil_h - 0.54), (aisle_x * 1.94, 0.05, 0.05), frame_em)

    # Monumental glowing crimson Torii Server-Core Portal at the far end of the aisle!
    add_box("BackBulkhead", (0, back_y + 0.2, ceil_h * 0.5), (aisle_x * 2 + 5.0, 0.4, ceil_h + 1.5), rack_body)
    tw = 1.65 if portrait else 2.25
    ty = back_y - 0.65
    for side in (-1, 1):
        add_cyl(f"ToriiPillar_{side}", (side * tw, ty, 2.3), 0.22, 4.6, crimson, verts=24)
        add_box(f"ToriiNeonPillar_{side}", (side * (tw - 0.23), ty - 0.10, 2.3), (0.04, 0.05, 4.2), pink_em)
    add_box("ToriiKasagi", (0, ty, 4.65), (tw * 2.75, 0.44, 0.34), crimson, bevel=0.04)
    add_box("ToriiKasagiNeon", (0, ty - 0.23, 4.80), (tw * 2.65, 0.05, 0.05), pink_em)
    add_box("ToriiNuki", (0, ty, 3.85), (tw * 2.35, 0.28, 0.22), crimson)
    # Recessed glowing cyber core doorway behind the Torii
    add_box("CoreDoorFrame", (0, back_y - 0.05, 1.85), (tw * 1.35, 0.16, 3.7), rack_trim)
    add_box("CoreDoorGlow", (0, back_y - 0.10, 1.85), (tw * 1.15, 0.06, 3.4), make_emissive("CoreGlow", (0.72, 0.14, 0.46), strength=1.2))
    for gz in (0.9, 1.7, 2.5, 3.2):
        add_box(f"CoreBar_{gz}", (0, back_y - 0.14, gz), (tw * 1.16, 0.04, 0.05), cyan_em)

    for ly, col, en in ((3.6, (0.88, 0.42, 0.96), 1150.0), (8.5, (0.36, 0.84, 1.0), 1150.0), (13.6, (1.0, 0.38, 0.62), 1300.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.25))
        al = bpy.context.active_object
        al.data.shape, al.data.size, al.data.size_y = "RECTANGLE", aisle_x * 1.3, 2.0
        al.data.color, al.data.energy, al.visible_glossy = col, en, False
    setup_camera(portrait, pad_y, "grid")


# ---------------------------------------------------------------------------
# 3. POLAR (Nordic / Canada / Oregon) — Cryo-Cooled Arctic Cloud Data Center
# ---------------------------------------------------------------------------
def build_polar(portrait: bool):
    clear_scene()
    setup_world((0.008, 0.026, 0.052), 0.68)
    aisle_x = 2.65 if portrait else 4.05
    ceil_h = 6.25 if portrait else 6.15
    back_y, pad_y = 16.5, 5.5

    floor_mat = make_tiled_floor("PolarFloor", (0.014, 0.026, 0.040), rough=0.14)
    rack_body = make_pbr("PolarRackBody", (0.032, 0.054, 0.078), metallic=0.72, roughness=0.28)
    rack_trim = make_pbr("PolarRackTrim", (0.24, 0.34, 0.42), metallic=0.84, roughness=0.20)
    frost_steel = make_pbr("FrostSteel", (0.32, 0.50, 0.60), metallic=0.45, roughness=0.22, coat=0.5)
    wall_mat = make_pbr("PolarWall", (0.022, 0.038, 0.058), metallic=0.50, roughness=0.38)
    ice_em = make_emissive("IceCyan", (0.30, 0.90, 1.0), strength=5.0)
    aurora_em = make_emissive("AuroraMint", (0.18, 0.98, 0.78), strength=4.6)

    add_box("Floor", (0, 9.0, -0.05), (aisle_x * 2 + 6.0, 24.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 9.0, ceil_h + 0.25), (aisle_x * 2 + 6.0, 24.0, 0.2), rack_body)
    add_standard_cloud_racks(aisle_x, rack_body, rack_trim, frost_steel, make_rack_face_material("polar"))
    add_floor_rails_and_pad(portrait, aisle_x, pad_y, ice_em, aurora_em, rack_body, rack_trim, (0.05, 0.20, 0.28), (0.12, 0.56, 0.68), ice_em, aurora_em, ice_em)

    # Angular hexagonal cryo-bulkhead ribs + thick frosted liquid-coolant manifold pipes overhead!
    for a_idx, ay in enumerate((1.55, 7.70, 13.75)):
        pts = [
            (-(aisle_x - 0.05), ay, 0.0),
            (-(aisle_x - 0.05), ay, 3.6),
            (-(aisle_x * 0.62), ay, ceil_h - 0.35),
            ((aisle_x * 0.62), ay, ceil_h - 0.35),
            ((aisle_x - 0.05), ay, 3.6),
            ((aisle_x - 0.05), ay, 0.0),
        ]
        add_curve(f"CryoRib_{a_idx}", pts, 0.16, frost_steel)
        add_curve(f"CryoGlow_{a_idx}", [(x * 0.95, y, max(0.2, z - 0.08)) for (x, y, z) in pts], 0.028, ice_em if a_idx % 2 == 0 else aurora_em)
    for side in (-1, 1):
        for off in (-0.20, 0.20):
            add_cyl(f"CryoPipe_{side}_{off}", (side * (aisle_x * 0.68 + off), 9.2, ceil_h - 0.55), 0.11, 16.0, frost_steel, rot=(math.radians(90), 0, 0), verts=20)

    add_arched_window_wall(portrait, back_y, ceil_h, 2.05 if portrait else 3.20, 0.75, 4.05, wall_mat, frost_steel, rack_trim, rack_body, (0.28, 0.92, 0.88), 1.4)

    bpy.ops.object.light_add(type="AREA", location=(0, back_y - 0.55, 2.8), rotation=(math.radians(82), 0, 0))
    wl = bpy.context.active_object
    wl.data.shape, wl.data.size, wl.data.size_y = "RECTANGLE", 5.8, 3.2
    wl.data.color, wl.data.energy, wl.visible_glossy = (0.36, 0.96, 0.92), 2000.0, False
    for ly, en in ((3.6, 1150.0), (8.5, 1200.0), (13.2, 1050.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.25))
        al = bpy.context.active_object
        al.data.shape, al.data.size, al.data.size_y = "RECTANGLE", aisle_x * 1.3, 2.0
        al.data.color, al.data.energy, al.visible_glossy = (0.58, 0.92, 1.0), en, False
    setup_camera(portrait, pad_y, "polar")


# ---------------------------------------------------------------------------
# 4. DUNES (Middle East / India / Mediterranean) — Solar Sandstone Cloud Hall
# ---------------------------------------------------------------------------
def build_dunes(portrait: bool):
    clear_scene()
    setup_world((0.026, 0.014, 0.012), 0.58)
    aisle_x = 2.65 if portrait else 4.05
    ceil_h = 6.25 if portrait else 6.15
    back_y, pad_y = 16.5, 5.5

    floor_mat = make_tiled_floor("DunesFloor", (0.026, 0.018, 0.014), rough=0.22)
    rack_body = make_pbr("DunesRackBody", (0.042, 0.028, 0.022), metallic=0.66, roughness=0.32)
    rack_trim = make_pbr("DunesBrassTrim", (0.64, 0.44, 0.18), metallic=0.90, roughness=0.22)
    sandstone = make_pbr("Travertine", (0.32, 0.21, 0.13), roughness=0.56, bump=0.18, scale=8.0)
    wall_mat = make_pbr("SandWall", (0.16, 0.10, 0.068), roughness=0.58, bump=0.14)
    gold_em = make_emissive("GoldEm", (1.0, 0.68, 0.20), strength=5.0)
    amber_em = make_emissive("AmberEm", (1.0, 0.42, 0.14), strength=4.6)

    add_box("Floor", (0, 9.0, -0.05), (aisle_x * 2 + 6.0, 24.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 9.0, ceil_h + 0.25), (aisle_x * 2 + 6.0, 24.0, 0.2), wall_mat)
    add_standard_cloud_racks(aisle_x, rack_body, rack_trim, rack_trim, make_rack_face_material("dunes"))
    add_floor_rails_and_pad(portrait, aisle_x, pad_y, gold_em, amber_em, rack_body, rack_trim, (0.14, 0.08, 0.04), (0.48, 0.26, 0.08), gold_em, amber_em, gold_em)

    # Monumental tapered sandstone colonnade columns + pointed desert archways overhead!
    for a_idx, ay in enumerate((1.55, 7.70, 13.75)):
        for side in (-1, 1):
            px = side * (aisle_x - 0.08)
            add_cyl(f"SandCol_{side}_{a_idx}", (px, ay, 2.2), 0.26, 4.4, sandstone, verts=16)
            add_box(f"SandCap_{side}_{a_idx}", (px, ay, 4.45), (0.66, 0.66, 0.24), rack_trim, bevel=0.02)
            add_box(f"SandBase_{side}_{a_idx}", (px, ay, 0.18), (0.68, 0.68, 0.36), wall_mat, bevel=0.02)
        # Pointed Islamic/Gothic desert arch spanning across the wide cloud hall!
        pts = []
        for s in range(15):
            t = s / 14
            ax = (-(aisle_x - 0.08)) + (2 * (aisle_x - 0.08)) * t
            rise = (ceil_h - 4.55) * (1.0 - abs(2.0 * t - 1.0) ** 1.35)
            pts.append((ax, ay, 4.50 + rise))
        add_curve(f"PointedArch_{a_idx}", pts, 0.16, sandstone)
        add_curve(f"ArchGold_{a_idx}", [(x, y, z - 0.14) for (x, y, z) in pts], 0.030, gold_em)

    add_arched_window_wall(portrait, back_y, ceil_h, 2.05 if portrait else 3.20, 0.75, 4.05, wall_mat, sandstone, rack_trim, rack_body, (1.0, 0.62, 0.24), 1.5)

    bpy.ops.object.light_add(type="AREA", location=(0, back_y - 0.55, 2.8), rotation=(math.radians(82), 0, 0))
    wl = bpy.context.active_object
    wl.data.shape, wl.data.size, wl.data.size_y = "RECTANGLE", 5.8, 3.2
    wl.data.color, wl.data.energy, wl.visible_glossy = (1.0, 0.68, 0.32), 2300.0, False
    for ly, en in ((3.6, 1050.0), (8.5, 1150.0), (13.2, 1000.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.25))
        al = bpy.context.active_object
        al.data.shape, al.data.size, al.data.size_y = "RECTANGLE", aisle_x * 1.3, 2.0
        al.data.color, al.data.energy, al.visible_glossy = (1.0, 0.84, 0.62), en, False
    setup_camera(portrait, pad_y, "dunes")


# ---------------------------------------------------------------------------
# 5. VAULT (Virginia / Northern Europe) — Brutalist Concrete Bunker Cloud Hall
# ---------------------------------------------------------------------------
def build_vault(portrait: bool):
    clear_scene()
    setup_world((0.010, 0.016, 0.028), 0.58)
    aisle_x = 2.65 if portrait else 4.05
    ceil_h = 6.25 if portrait else 6.15
    back_y, pad_y = 16.5, 5.5

    floor_mat = make_tiled_floor("VaultFloor", (0.015, 0.018, 0.024), rough=0.20)
    rack_body = make_pbr("VaultRackBody", (0.028, 0.034, 0.044), metallic=0.76, roughness=0.30)
    rack_trim = make_pbr("VaultRackTrim", (0.11, 0.13, 0.16), metallic=0.86, roughness=0.24)
    concrete = make_pbr("BrutalistConcrete", (0.13, 0.14, 0.16), roughness=0.62, bump=0.22, scale=7.0)
    copper = make_pbr("CopperBusbar", (0.72, 0.34, 0.16), metallic=0.94, roughness=0.22)
    blue_em = make_emissive("VaultBlue", (0.26, 0.68, 1.0), strength=5.4)
    orange_em = make_emissive("VaultCopperEm", (1.0, 0.48, 0.16), strength=4.8)

    add_box("Floor", (0, 9.0, -0.05), (aisle_x * 2 + 6.0, 24.0, 0.1), floor_mat)
    add_box("Ceiling", (0, 9.0, ceil_h + 0.25), (aisle_x * 2 + 6.0, 24.0, 0.2), concrete)
    add_standard_cloud_racks(aisle_x, rack_body, rack_trim, copper, make_rack_face_material("vault"))
    add_floor_rails_and_pad(portrait, aisle_x, pad_y, blue_em, orange_em, rack_body, rack_trim, (0.04, 0.10, 0.18), (0.10, 0.34, 0.62), blue_em, orange_em, orange_em)

    # Heavy stepped brutalist concrete bunker bulkheads + thick overhead brushed-copper power busbars!
    for a_idx, ay in enumerate((1.55, 7.70, 13.75)):
        pts = [
            (-(aisle_x - 0.04), ay, 0.0),
            (-(aisle_x - 0.04), ay, 4.1),
            (-(aisle_x * 0.58), ay, ceil_h - 0.32),
            ((aisle_x * 0.58), ay, ceil_h - 0.32),
            ((aisle_x - 0.04), ay, 4.1),
            ((aisle_x - 0.04), ay, 0.0),
        ]
        add_curve(f"BunkerRib_{a_idx}", pts, 0.28, concrete)
        add_curve(f"BunkerEdge_{a_idx}", [(x * 0.94, y - 0.12, max(0.3, z - 0.14)) for (x, y, z) in pts], 0.025, blue_em)
    for side in (-1, 1):
        for off in (-0.28, 0.0, 0.28):
            add_cyl(f"CopperBus_{side}_{off}", (side * (aisle_x * 0.54 + off), 9.2, ceil_h - 0.52), 0.095, 16.0, copper, rot=(math.radians(90), 0, 0), verts=20)

    # Monumental circular armored Vault Blast Door at the far end of the bunker aisle!
    add_box("VaultBackWall", (0, back_y + 0.2, ceil_h * 0.5), (aisle_x * 2 + 5.0, 0.5, ceil_h + 1.5), concrete)
    door_r = 1.85 if portrait else 2.25
    door_z = 2.45
    add_cyl("BlastRingOuter", (0, back_y - 0.15, door_z), door_r + 0.25, 0.45, concrete, rot=(math.radians(90), 0, 0), verts=48)
    add_cyl("BlastDoorSlab", (0, back_y - 0.20, door_z), door_r, 0.36, rack_trim, rot=(math.radians(90), 0, 0), verts=48)
    add_cyl("BlastHub", (0, back_y - 0.38, door_z), 0.52, 0.26, copper, rot=(math.radians(90), 0, 0), verts=32)
    bpy.ops.mesh.primitive_torus_add(major_radius=door_r + 0.06, minor_radius=0.045, major_segments=48, minor_segments=10, location=(0, back_y - 0.32, door_z), rotation=(math.radians(90), 0, 0))
    bpy.context.active_object.data.materials.append(blue_em)
    # 6 heavy locking steel spokes radiating from the central copper vault wheel
    for k in range(6):
        ang = (k / 6) * math.pi * 2
        add_box(f"Spoke_{k}", (math.cos(ang) * door_r * 0.52, back_y - 0.34, door_z + math.sin(ang) * door_r * 0.52), (door_r * 0.85, 0.14, 0.16), rack_body, rot=(0, -ang, 0))

    for ly, en in ((3.6, 1250.0), (8.5, 1300.0), (13.6, 1450.0)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, ceil_h - 0.25))
        al = bpy.context.active_object
        al.data.shape, al.data.size, al.data.size_y = "RECTANGLE", aisle_x * 1.25, 2.0
        al.data.color, al.data.energy, al.visible_glossy = (0.70, 0.84, 1.0), en, False
    setup_camera(portrait, pad_y, "vault")


BUILDERS = {
    "bridge": (build_bridge, 0.05),
    "grid": (build_grid, 0.08),
    "polar": (build_polar, -0.02),
    "dunes": (build_dunes, 0.02),
    "vault": (build_vault, 0.06),
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--samples", type=int, default=36)
    args = parser.parse_args(argv)

    out_dir = ".local/halls-hires"
    os.makedirs(out_dir, exist_ok=True)
    targets = [s.strip() for s in args.only.split(",") if s.strip()] if args.only else list(BUILDERS.keys())
    for name in targets:
        fn, exp = BUILDERS[name]
        for portrait in (False, True):
            fn(portrait)
            setup_cycles(samples=args.samples, exposure=exp)
            suffix = "-mobile" if portrait else ""
            out_png = os.path.join(out_dir, f"{name}{suffix}.png")
            bpy.context.scene.render.image_settings.file_format = "PNG"
            bpy.context.scene.render.filepath = out_png
            bpy.ops.render.render(write_still=True)
            print(f"[hires] Saved {out_png}", flush=True)


if __name__ == "__main__":
    main()
