"""Render 6 genuinely distinct architectural regional halls in Blender 5.3 Cycles (Apple Metal GPU).

Each regional hall is a completely different architectural space (NOT a recolored corridor):
  1. canopy — Singapore Circular Botanical Glass Dome Conservatory (radial dome ribs, terraced garden ring, circular skylight oculus)
  2. bridge — San Francisco Open-Air Suspension Bridge Hangar (massive H-towers, diagonal stay cables, panoramic harbor sunset bay)
  3. grid   — Tokyo Multi-Level Neo-Japanese Cyber Courtyard (staggered floating cedar balconies, shoji walls, hanging lanterns, neon totems, torii portal)
  4. polar  — Svalbard Subterranean Glacial Ice Cavern (carved faceted ice & basalt cave, jagged aurora sky-rift, cylindrical cryo-server pods)
  5. dunes  — Middle East Open-Sky Sandstone Temple Pavilion (curved travertine colonnade, monumental pointed arches, brass mashrabiya screens, monolith obelisks)
  6. vault  — Virginia/Europe Cylindrical Brutalist Concrete Silo (360-degree ribbed circular concrete rotunda, radial copper busbars, circular concrete oculus)

Every camera calibrates mathematically so the launch pad at (0, 5.3, 0.118) projects to exact 65% vertical viewport height.
"""

import argparse
import math
import os
import random
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples: int, exposure: float = -0.3):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.cycles.volume_bounces = 0
    scene.cycles.sample_clamp_indirect = 5.0

    prefs = bpy.context.preferences.addons["cycles"].preferences
    for device_type in ("METAL", "CUDA", "OPTIX", "HIP"):
        try:
            prefs.compute_device_type = device_type
            prefs.get_devices()
            gpu_found = False
            for d in prefs.devices:
                if d.type == device_type:
                    d.use = True
                    gpu_found = True
                else:
                    d.use = False
            if gpu_found:
                scene.cycles.device = "GPU"
                break
        except Exception:
            continue

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = exposure


def make_pbr(name, color, metallic=0.0, roughness=0.45, bump=0.0, scale=10.0, coat=0.0, emit=None, emit_strength=0.0):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emit and emit_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    if bump > 0:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.65
        bn = nt.nodes.new("ShaderNodeBump")
        bn.inputs["Strength"].default_value = bump
        bn.inputs["Distance"].default_value = 0.03
        nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bn.inputs["Height"])
        nt.links.new(bn.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_emissive(name, color, strength=5.0):
    return make_pbr(name, color, emit=color, emit_strength=strength)


def make_tiled_floor(name, col1, rough=0.12, tile_scale=4.2):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = tile_scale
    brick.inputs["Brick Width"].default_value = 0.55
    brick.inputs["Row Height"].default_value = 0.55
    brick.inputs["Mortar Size"].default_value = 0.012
    brick.inputs["Color1"].default_value = (*col1, 1.0)
    c2 = tuple(min(1.0, c * 1.45 + 0.004) for c in col1)
    brick.inputs["Color2"].default_value = (*c2, 1.0)
    brick.inputs["Mortar"].default_value = (0.004, 0.005, 0.007, 1.0)
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 0.22
    bsdf.inputs["Roughness"].default_value = rough
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.45
        bsdf.inputs["Coat Roughness"].default_value = 0.09
    return mat


def setup_sky(top_col, hor_col, strength=0.8):
    world = bpy.data.worlds.new("Sky")
    bpy.context.scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = strength
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*hor_col, 1.0)
    ramp.color_ramp.elements[1].position = 0.48
    ramp.color_ramp.elements[1].color = (*top_col, 1.0)
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def add_box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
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


def add_curve(name, pts, thickness, mat, taper=False):
    cd = bpy.data.curves.new(name, type="CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = thickness
    cd.bevel_resolution = 3
    sp = cd.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, (x, y, z) in enumerate(pts):
        sp.points[i].co = (x, y, z, 1.0)
        if taper:
            sp.points[i].radius = max(0.15, 1.0 - (i / max(1, len(pts) - 1)) * 0.85)
    obj = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def add_launch_pad(portrait: bool, accent, accent2, metal_col=(0.20, 0.23, 0.27)):
    """Place the signature sculpted titanium launch pad dead-center at (0, 5.3, 0)."""
    pad_y = 5.3
    pad_r = 0.84 if portrait else 1.04
    base_mat = make_pbr("PadBase", (0.025, 0.03, 0.038), metallic=0.78, roughness=0.28)
    rim_mat = make_pbr("PadTrim", metal_col, metallic=0.9, roughness=0.2)
    em1 = make_emissive("PadEm1", accent, strength=5.5)
    em2 = make_emissive("PadEm2", accent2, strength=4.8)
    em_soft = make_emissive("PadEmSoft", accent, strength=2.4)

    add_cyl("PadBase", (0, pad_y, 0.032), pad_r * 1.06, 0.064, base_mat, verts=96)
    add_cyl("PadRimGlow", (0, pad_y, 0.070), pad_r * 1.01, 0.016, em1, verts=96)
    add_cyl("PadBevel", (0, pad_y, 0.094), pad_r * 0.97, 0.030, rim_mat, verts=96)
    add_cyl("PadCore", (0, pad_y, 0.112), pad_r * 0.86, 0.012, base_mat, verts=96)
    for rf, th, m in ((0.84, 0.020, em1), (0.62, 0.012, em2), (0.28, 0.010, em_soft)):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=pad_r * rf, minor_radius=th, major_segments=72, minor_segments=12, location=(0, pad_y, 0.120)
        )
        bpy.context.active_object.data.materials.append(m)

    bpy.ops.object.light_add(type="POINT", location=(0, pad_y, 0.42))
    pl = bpy.context.active_object
    pl.data.color = accent
    pl.data.energy = 68.0
    pl.data.shadow_soft_size = 0.5


def setup_camera(portrait: bool, label: str):
    w, h = (900, 1500) if portrait else (2080, 1040)
    scene = bpy.context.scene
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100

    bpy.ops.object.camera_add(location=(0, 0, 1.34), rotation=Euler((math.radians(90), 0, 0), "XYZ"))
    cam = bpy.context.active_object
    cam.data.lens_unit = "FOV"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(62.0)
    cam.data.clip_start = 0.08
    cam.data.clip_end = 120.0
    scene.camera = cam

    pad_target = Vector((0.0, 5.3, 0.118))
    for _ in range(5):
        bpy.context.view_layer.update()
        co = world_to_camera_view(scene, cam, pad_target)
        err = co.y - 0.35
        if abs(err) < 0.0005:
            break
        cam.data.shift_y += err * (h / max(w, h))
    bpy.context.view_layer.update()
    co_after = world_to_camera_view(scene, cam, pad_target)
    print(f"[blender-halls] {label} ({'mobile' if portrait else 'wide'}): pad at {100*(1-co_after.y):.2f}% from top", flush=True)


# ---------------------------------------------------------------------------
# 1. CANOPY (Singapore) — Circular Botanical Glass Dome Rotunda (Jewel Changi / Cloud Forest)
# ---------------------------------------------------------------------------
def build_canopy(portrait: bool):
    clear_scene()
    setup_sky((0.005, 0.024, 0.038), (0.025, 0.14, 0.16), strength=0.85)
    cx, cy = 0.0, 7.6
    R = 5.4 if portrait else 7.6
    dome_h = 8.4

    floor = make_tiled_floor("CanopyFloor", (0.012, 0.020, 0.024), rough=0.10, tile_scale=3.8)
    steel = make_pbr("DomeSteel", (0.14, 0.19, 0.22), metallic=0.84, roughness=0.22)
    stone = make_pbr("TerraceStone", (0.07, 0.09, 0.10), roughness=0.56, bump=0.18, scale=8.0)
    leaf = make_pbr("PalmLeaf", (0.04, 0.30, 0.15), roughness=0.34, coat=0.18, emit=(0.01, 0.06, 0.03), emit_strength=0.15)
    brass = make_pbr("Brass", (0.72, 0.50, 0.20), metallic=0.92, roughness=0.22)
    teal_em = make_emissive("TealEm", (0.12, 0.95, 0.82), strength=4.2)
    amber_em = make_emissive("AmberEm", (1.0, 0.48, 0.14), strength=4.6)
    pod_mat = make_pbr("Pod", (0.03, 0.04, 0.05), metallic=0.78, roughness=0.26)

    # Large circular terrazzo conservatory floor
    add_cyl("Floor", (cx, cy, -0.05), R + 5.0, 0.1, floor, verts=96)
    # Glowing circular perimeter ring around the pad terrace
    bpy.ops.mesh.primitive_torus_add(major_radius=2.35 if portrait else 2.85, minor_radius=0.024, major_segments=96, minor_segments=10, location=(0.0, 5.3, 0.016))
    bpy.context.active_object.data.materials.append(amber_em)

    # Stepped semi-circular architectural stone planter terraces wrapping the back 230° (clean blocks, no open pipe ends!)
    for tier_idx, (rad, z_base, h_wall) in enumerate(((R * 0.80, 0.32, 0.64), (R * 0.94, 1.38, 0.82))):
        segs = 28
        for s in range(segs):
            ang = math.radians(-28 + s * (236 / (segs - 1)))
            tx = cx + math.cos(ang) * rad
            ty = cy + math.sin(ang) * rad
            if ty < 0.6:
                continue
            seg_len = (2.0 * math.pi * rad * (236 / 360)) / segs + 0.14
            add_box(f"TerraceSeg_{tier_idx}_{s}", (tx, ty, z_base), (0.68, seg_len, h_wall), stone, rot=(0, 0, ang), bevel=0.025)
            add_box(f"TerraceTrim_{tier_idx}_{s}", (cx + math.cos(ang) * (rad - 0.36), cy + math.sin(ang) * (rad - 0.36), z_base + h_wall * 0.45), (0.045, seg_len, 0.045), brass, rot=(0, 0, ang))

        # Lush layered tropical palm fans sprouting in dense botanical clusters around the terrace!
        for k in range(36):
            ang = math.radians(-18 + k * (216 / 35))
            px = cx + math.cos(ang) * (rad - 0.08)
            py = cy + math.sin(ang) * (rad - 0.08)
            if py < 1.2:
                continue
            for fan in (-0.28, 0.0, 0.28):
                a_f = ang + fan
                pts = []
                reach = 0.72 + ((k + int(fan * 10)) % 3) * 0.24
                rise = 0.78 + (k % 4) * 0.22
                for s in range(6):
                    t = s / 5
                    pts.append((px - math.cos(a_f) * reach * t, py - math.sin(a_f) * reach * t, z_base + h_wall * 0.45 + rise * math.sin(t * math.pi * 0.68)))
                add_curve(f"Frond_{tier_idx}_{k}_{fan:.2f}", pts, 0.044, leaf, taper=True)

    # Radial soaring geodesic glass-dome ribs arching up to a glowing circular oculus skylight!
    oculus_r = R * 0.26
    for i in range(16):
        ang = (i / 16) * math.pi * 2
        if abs(math.cos(ang)) < 0.25 and math.sin(ang) < -0.5:
            continue
        pts = []
        for s in range(14):
            t = s / 13
            r = R * (1.0 - t) + oculus_r * t
            z = 0.0 + dome_h * math.sin(t * math.pi * 0.5)
            pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r, z))
        add_curve(f"DomeRib_{i}", pts, 0.095, steel)
        if i % 2 == 0:
            add_curve(f"DomeGlow_{i}", [(x, y, z - 0.08) for (x, y, z) in pts[2:]], 0.022, teal_em)

    # Horizontal latitude compression rings overhead (high above camera eye-line!)
    for frac in (0.46, 0.68, 0.86, 0.99):
        rr = R * (1.0 - frac) + oculus_r * frac
        zz = dome_h * math.sin(frac * math.pi * 0.5)
        bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.075, major_segments=72, minor_segments=12, location=(cx, cy, zz))
        bpy.context.active_object.data.materials.append(steel)

    # Glowing circular oculus skylight rim
    bpy.ops.mesh.primitive_torus_add(major_radius=oculus_r, minor_radius=0.055, major_segments=64, minor_segments=10, location=(cx, cy, dome_h - 0.05))
    bpy.context.active_object.data.materials.append(teal_em)

    # Sleek curved perimeter compute pods tucked cleanly along the botanical terrace
    for k in range(8):
        ang = math.radians(16 + k * (148 / 7))
        # Leave a clean central sightline framing the Rain-Vortex waterfall
        if abs(ang - math.pi / 2) < 0.14:
            continue
        px = cx + math.cos(ang) * (R * 0.64)
        py = cy + math.sin(ang) * (R * 0.64)
        add_box(f"Pod_{k}", (px, py, 0.85), (0.58, 0.96, 1.7), pod_mat, rot=(0, 0, ang), bevel=0.04)
        add_box(f"PodLed_{k}", (px - math.cos(ang) * 0.30, py - math.sin(ang) * 0.30, 1.15), (0.04, 0.42, 0.055), teal_em if k % 2 else amber_em, rot=(0, 0, ang))

    # Subtle sheer Jewel Changi Rain-Vortex waterfall column + concentric illuminated splash basin!
    vortex_y = cy + R * 0.46
    vortex_mat = make_pbr("VortexGlass", (0.08, 0.42, 0.48), metallic=0.1, roughness=0.14, coat=0.8, emit=(0.06, 0.34, 0.38), emit_strength=0.45)
    add_cyl("MistColumn", (cx, vortex_y, 4.1), 0.24, 8.2, vortex_mat, verts=36)
    for r_ring, z_ring in ((0.65, 0.04), (1.15, 0.025)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r_ring, minor_radius=0.028, major_segments=48, minor_segments=10, location=(cx, vortex_y, z_ring))
        bpy.context.active_object.data.materials.append(teal_em)

    # Natural cool conservatory daylight pouring through the circular dome oculus (disable raw glossy orb artifacts!)
    bpy.ops.object.light_add(type="AREA", location=(cx, cy, dome_h + 0.5))
    l = bpy.context.active_object
    l.data.shape = "DISK"
    l.data.size = oculus_r * 2.4
    l.data.color = (0.58, 0.96, 0.92)
    l.data.energy = 2800.0
    l.data.spread = math.radians(74)
    l.visible_glossy = False

    for ux in (-R * 0.56, R * 0.56):
        bpy.ops.object.light_add(type="POINT", location=(ux, cy + 1.8, 2.4))
        up = bpy.context.active_object
        up.data.color = (0.28, 0.95, 0.65)
        up.data.energy = 380.0
        up.data.shadow_soft_size = 0.6
        up.visible_glossy = False

    add_launch_pad(portrait, (0.10, 0.95, 0.80), (1.0, 0.45, 0.12))
    setup_camera(portrait, "canopy")


# ---------------------------------------------------------------------------
# 2. BRIDGE (San Francisco / US West) — Open-Air Suspension Bridge Hangar
# ---------------------------------------------------------------------------
def build_bridge(portrait: bool):
    clear_scene()
    setup_sky((0.008, 0.018, 0.048), (0.48, 0.16, 0.06), strength=1.0)
    span = 3.2 if portrait else 5.2

    floor = make_tiled_floor("BridgeDeck", (0.018, 0.020, 0.026), rough=0.14, tile_scale=3.2)
    orange_steel = make_pbr("BridgeOrange", (0.46, 0.11, 0.05), metallic=0.72, roughness=0.30, bump=0.1, scale=14.0)
    dark_steel = make_pbr("DarkSteel", (0.042, 0.048, 0.060), metallic=0.82, roughness=0.32)
    cable_mat = make_pbr("StayCable", (0.58, 0.22, 0.10), metallic=0.88, roughness=0.22)
    cyan_em = make_emissive("CyanStrip", (0.24, 0.82, 1.0), strength=4.8)
    warm_em = make_emissive("WarmBay", (1.0, 0.55, 0.20), strength=5.0)
    water_mat = make_pbr("BayWater", (0.008, 0.022, 0.048), metallic=0.1, roughness=0.06, bump=0.06, scale=18.0)

    # Industrial bridge-deck concrete apron extending out over reflective Pacific bay water!
    add_box("Apron", (0, 6.8, -0.06), (span * 2.2, 14.0, 0.12), floor)
    add_box("PacificBay", (0, 34.0, -0.35), (80.0, 50.0, 0.1), water_mat)
    # Recessed cyan runway deck guides
    for side in (-1, 1):
        add_box(f"Runway_{side}", (side * (span * 0.42), 6.5, 0.012), (0.055, 13.0, 0.014), cyan_em)
        # Low concrete harbor parapet + warning beacons
        add_box(f"Parapet_{side}", (side * (span * 0.96), 6.8, 0.35), (0.35, 13.8, 0.7), dark_steel, bevel=0.03)

    # Two pairs of monumental Art-Deco Golden-Gate-style H-Towers rising on left & right!
    for ty in (4.5, 11.5):
        for side in (-1, 1):
            tx = side * span
            add_box(f"TowerLegA_{side}_{ty}", (tx, ty - 0.5, 5.2), (0.55, 0.48, 10.4), orange_steel, bevel=0.04)
            add_box(f"TowerLegB_{side}_{ty}", (tx, ty + 0.5, 5.2), (0.55, 0.48, 10.4), orange_steel, bevel=0.04)
            # Horizontal tower cross-struts
            for cz in (2.2, 4.4, 6.6, 8.8):
                add_box(f"TowerCross_{side}_{ty}_{cz}", (tx, ty, cz), (0.48, 1.4, 0.36), orange_steel)
        # Soaring high-bay overhead bridge girder connecting left & right towers
        add_box(f"TopGirder_{ty}", (0, ty, 6.8), (span * 2.15, 0.52, 0.58), orange_steel, bevel=0.03)
        add_box(f"Catwalk_{ty}", (0, ty, 4.6), (span * 2.0, 0.68, 0.14), dark_steel)
        add_box(f"CatwalkLight_{ty}", (0, ty - 0.32, 4.55), (span * 1.6, 0.04, 0.04), warm_em)

        # Real fanned diagonal suspension stay cables sweeping from tower tops down to the deck!
        for k in range(5):
            dy = (k - 2) * 1.6
            for side in (-1, 1):
                add_curve(
                    f"Cable_{side}_{ty}_{k}",
                    [(side * (span - 0.25), ty, 8.2 - k * 0.4), (side * (span * 0.88), ty + dy + 1.8, 0.7)],
                    0.032,
                    cable_mat,
                )

    # Clean catenary main suspension cables spanning smoothly between the two tower tops (y=4.5 to y=11.5)
    for side in (-1, 1):
        pts = []
        for s in range(15):
            t = s / 14
            y = 4.5 + t * 7.0
            sag = 5.4 + 3.0 * ((t - 0.5) * 2.0) ** 2
            pts.append((side * (span - 0.15), y, sag))
        add_curve(f"MainCable_{side}", pts, 0.11, orange_steel)
        # Front backstay sweeping cleanly past the foreground
        add_curve(f"BackstayFront_{side}", [(side * (span - 0.15), 4.5, 8.4), (side * (span - 0.15), 0.2, 5.2)], 0.11, orange_steel)

    # Heavy modular shipping-container compute blocks flanking the deck
    for side in (-1, 1):
        for cy_pos in (3.2, 7.8, 11.8):
            add_box(f"Container_{side}_{cy_pos}", (side * (span + 1.1), cy_pos, 1.35), (1.8, 3.2, 2.5), dark_steel, bevel=0.04)
            add_box(f"ContLight_{side}_{cy_pos}", (side * (span + 0.18), cy_pos, 1.9), (0.04, 1.8, 0.06), warm_em)

    # Distant suspension bridge tower silhouette + parabolic suspension cable across the glowing sunset harbor!
    add_box("FarBridgeDeck", (0, 42.0, 2.2), (56.0, 0.8, 0.35), dark_steel)
    for fx in (-11.0, 11.0):
        add_box(f"FarTower_{fx}", (fx, 42.0, 6.2), (0.9, 0.9, 12.0), orange_steel)
        add_box(f"FarTowerBeam_{fx}", (fx, 42.0, 8.8), (1.6, 0.9, 0.4), orange_steel)
    far_cable_pts = []
    for s in range(19):
        t = s / 18
        fx = -11.0 + t * 22.0
        fz = 3.0 + 7.2 * ((t - 0.5) * 2.0) ** 2
        far_cable_pts.append((fx, 42.0, fz))
    add_curve("FarBridgeCable", far_cable_pts, 0.16, orange_steel)

    # Golden-hour Pacific sunset directional key light + cool sky fill
    bpy.ops.object.light_add(type="AREA", location=(0, 22.0, 7.5), rotation=(math.radians(72), 0, 0))
    sun = bpy.context.active_object
    sun.data.shape = "RECTANGLE"
    sun.data.size = 14.0
    sun.data.size_y = 5.0
    sun.data.color = (1.0, 0.56, 0.24)
    sun.data.energy = 3800.0

    bpy.ops.object.light_add(type="AREA", location=(0, 5.3, 8.5))
    top_l = bpy.context.active_object
    top_l.data.size = 7.0
    top_l.data.color = (0.45, 0.72, 1.0)
    top_l.data.energy = 1100.0

    add_launch_pad(portrait, (1.0, 0.42, 0.14), (0.28, 0.82, 1.0))
    setup_camera(portrait, "bridge")


# ---------------------------------------------------------------------------
# 3. GRID (Tokyo / Seoul) — Multi-Level Neo-Japanese Cyber Courtyard
# ---------------------------------------------------------------------------
def build_grid(portrait: bool):
    clear_scene()
    setup_sky((0.006, 0.004, 0.022), (0.14, 0.025, 0.12), strength=0.82)
    w_court = 2.6 if portrait else 4.2

    floor = make_tiled_floor("RainBasalt", (0.010, 0.009, 0.016), rough=0.06, tile_scale=3.0)
    cedar = make_pbr("DarkCedar", (0.075, 0.038, 0.030), roughness=0.42, bump=0.14, scale=16.0)
    facade_wall = make_pbr("TokyoFacade", (0.024, 0.020, 0.035), roughness=0.52, bump=0.12, scale=10.0)
    crimson = make_pbr("ToriiCrimson", (0.40, 0.05, 0.07), roughness=0.32, coat=0.40)
    dark_metal = make_pbr("CyberSteel", (0.028, 0.026, 0.042), metallic=0.82, roughness=0.26)
    shoji = make_emissive("ShojiGlow", (1.0, 0.72, 0.42), strength=2.6)
    pink_em = make_emissive("NeonPink", (1.0, 0.18, 0.58), strength=8.5)
    cyan_em = make_emissive("NeonCyan", (0.14, 0.90, 1.0), strength=7.5)

    # Rain-slicked dark basalt courtyard floor
    add_box("CourtFloor", (0, 10.0, -0.05), (16.0, 26.0, 0.1), floor)

    # Dark architectural building facades enclosing left & right of the Neo-Japanese courtyard
    for side in (-1, 1):
        add_box(f"SideFacade_{side}", (side * (w_court + 1.35), 9.0, 4.5), (0.4, 20.0, 9.5), facade_wall)

    # Multi-story STAGGERED floating cedar balconies + glowing shoji screens + neon trim!
    for level in range(3):
        z_lvl = 0.9 + level * 2.15
        for side in (-1, 1):
            inward = (level % 2) * 0.42
            bx = side * (w_court + 0.6 - inward)
            add_box(f"BalconySlab_{side}_{level}", (bx, 8.8, z_lvl), (2.2, 16.0, 0.18), cedar, bevel=0.02)
            add_box(f"BalconyRail_{side}_{level}", (bx - side * 1.02, 8.8, z_lvl + 0.35), (0.08, 16.0, 0.55), dark_metal)
            # Sleek glowing neon accent tube running along the balcony underside!
            add_box(f"BalconyNeon_{side}_{level}", (bx - side * 1.06, 8.8, z_lvl - 0.06), (0.04, 15.6, 0.045), cyan_em if level % 2 else pink_em)
            # Backlit shoji grid wall panels recessed cleanly into the dark facade
            for sy in (2.8, 6.2, 9.6, 13.0):
                add_box(f"Shoji_{side}_{level}_{sy}", (bx + side * 0.45, sy, z_lvl + 1.05), (0.08, 2.3, 1.7), shoji)
                for dy in (-0.75, 0.0, 0.75):
                    add_box(f"LatticeV_{side}_{level}_{sy}_{dy}", (bx + side * 0.38, sy + dy, z_lvl + 1.05), (0.06, 0.06, 1.75), cedar)
                add_box(f"LatticeH_{side}_{level}_{sy}", (bx + side * 0.38, sy, z_lvl + 1.05), (0.06, 2.35, 0.06), cedar)

    # Suspended vertical holographic neon blade signs with CAMERA-FACING glowing neon panels!
    for idx, (sx, sy, sz, sh, mat) in enumerate((
        (-w_court + 0.55, 4.0, 3.2, 2.0, pink_em),
        (w_court - 0.55, 5.4, 3.7, 2.3, cyan_em),
        (-w_court + 0.50, 8.8, 3.5, 2.1, cyan_em),
        (w_court - 0.50, 10.4, 3.1, 1.9, pink_em),
    )):
        add_box(f"SignFrame_{idx}", (sx, sy, sz), (0.42, 0.14, sh + 0.18), dark_metal)
        add_box(f"SignCore_{idx}", (sx, sy - 0.06, sz), (0.30, 0.06, sh), mat)

    # Hanging modern paper lantern globes along the courtyard eaves
    for side in (-1, 1):
        for ly in (3.0, 6.8, 10.6):
            lx = side * (w_court - 0.95)
            add_cyl(f"Cord_{side}_{ly}", (lx, ly, 4.9), 0.015, 1.4, dark_metal, verts=8)
            add_cyl(f"Lantern_{side}_{ly}", (lx, ly, 4.1), 0.18, 0.46, shoji, verts=16)

    # Monumental dark-crimson Torii Portal Gate at the far end of the courtyard!
    ty = 15.5
    for side in (-1, 1):
        add_cyl(f"ToriiPillar_{side}", (side * (w_court * 0.58), ty, 2.8), 0.24, 5.6, crimson, verts=24)
    add_box("ToriiKasagi", (0, ty, 5.55), (w_court * 1.72, 0.48, 0.36), crimson, bevel=0.04)
    add_box("ToriiNuki", (0, ty, 4.65), (w_court * 1.45, 0.30, 0.24), crimson)
    add_box("ToriiPlaque", (0, ty - 0.16, 5.08), (0.65, 0.10, 0.72), dark_metal)
    add_box("ToriiGlow", (0, ty - 0.22, 5.08), (0.45, 0.04, 0.50), pink_em)

    bpy.ops.object.light_add(type="AREA", location=(0, 7.0, 8.2))
    l = bpy.context.active_object
    l.data.size = 7.5
    l.data.color = (0.75, 0.38, 0.92)
    l.data.energy = 1200.0

    add_launch_pad(portrait, (1.0, 0.22, 0.55), (0.18, 0.90, 1.0))
    setup_camera(portrait, "grid")


# ---------------------------------------------------------------------------
# 4. POLAR (Nordic / Oregon / Canada) — Subterranean Carved Glacial Ice Cavern
# ---------------------------------------------------------------------------
def build_polar(portrait: bool):
    clear_scene()
    setup_sky((0.008, 0.032, 0.068), (0.10, 0.52, 0.52), strength=0.95)
    rng = random.Random(404)
    span = 3.2 if portrait else 4.8

    floor = make_tiled_floor("IceSlate", (0.018, 0.030, 0.044), rough=0.09, tile_scale=3.6)
    glacier = make_pbr("GlacierIce", (0.28, 0.62, 0.78), metallic=0.08, roughness=0.16, bump=0.28, scale=3.5, coat=0.5, emit=(0.06, 0.22, 0.32), emit_strength=0.35)
    basalt = make_pbr("ArcticBasalt", (0.035, 0.052, 0.070), roughness=0.68, bump=0.45, scale=4.0)
    cryo_metal = make_pbr("CryoTitanium", (0.42, 0.48, 0.54), metallic=0.86, roughness=0.22)
    aurora_em = make_emissive("Aurora", (0.16, 0.98, 0.78), strength=5.0)
    ice_em = make_emissive("IceGlow", (0.45, 0.90, 1.0), strength=4.8)

    add_cyl("CavernFloor", (0, 8.0, -0.05), 14.0, 0.1, floor, verts=72)

    # Sculpted organic faceted glacier ice & dark basalt cavern walls (NO rectangular walls!)
    for i in range(18):
        ang = math.radians(-10 + i * (200 / 17))
        rad = span + rng.uniform(1.4, 2.8)
        cx = math.cos(ang) * rad
        cy = 7.2 + math.sin(ang) * rad * 1.25
        if cy < 1.2:
            continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(cx, cy, rng.uniform(2.2, 4.6)))
        wall = bpy.context.active_object
        wall.scale = (rng.uniform(1.8, 3.0), rng.uniform(1.8, 3.2), rng.uniform(3.4, 6.2))
        wall.rotation_euler = (rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), rng.uniform(0, 6.28))
        wall.data.materials.append(glacier if i % 2 == 0 else basalt)

    # Dramatic hanging faceted glacier stalactites framing the overhead aurora sky-rift!
    for i in range(12):
        side = -1 if i % 2 == 0 else 1
        sx = side * rng.uniform(1.2, span + 0.8)
        sy = rng.uniform(2.5, 13.5)
        sh = rng.uniform(2.0, 3.8)
        bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=rng.uniform(0.65, 1.35), radius2=0.08, depth=sh, location=(sx, sy, 7.6 - sh / 2), rotation=(math.pi, rng.uniform(-0.15, 0.15), rng.uniform(0, 6.28)))
        bpy.context.active_object.data.materials.append(glacier)

    # Horseshoe ring of futuristic vertical cylindrical cryo-server pods glowing pale cyan!
    for k in range(8):
        ang = math.radians(15 + k * (150 / 7))
        r_pod = (2.8 if portrait else 4.1)
        px = math.cos(ang) * r_pod
        py = 6.2 + math.sin(ang) * r_pod * 1.15
        add_cyl(f"CryoBase_{k}", (px, py, 0.25), 0.56, 0.5, cryo_metal, verts=24)
        add_cyl(f"CryoCore_{k}", (px, py, 1.55), 0.44, 2.2, make_pbr(f"CryoBody_{k}", (0.04, 0.08, 0.12), metallic=0.72, roughness=0.22), verts=24)
        add_cyl(f"CryoCap_{k}", (px, py, 2.75), 0.54, 0.28, cryo_metal, verts=24)
        # Glowing vertical cryo-coolant gauge strip facing the pad
        add_box(f"CryoStrip_{k}", (px - math.cos(ang) * 0.45, py - math.sin(ang) * 0.45, 1.55), (0.04, 0.12, 1.8), ice_em if k % 2 else aurora_em, rot=(0, 0, ang))

    # Shimmering emerald Aurora ribbon glowing high above the open ice rift!
    add_curve(
        "AuroraRibbon",
        [(-5.5, 11.5, 7.8), (-2.0, 12.2, 8.4), (1.8, 11.8, 7.9), (5.5, 12.5, 8.5)],
        0.28,
        aurora_em,
    )

    bpy.ops.object.light_add(type="AREA", location=(0, 6.5, 9.2))
    l = bpy.context.active_object
    l.data.shape = "RECTANGLE"
    l.data.size = 4.2
    l.data.size_y = 10.0
    l.data.color = (0.48, 0.96, 1.0)
    l.data.energy = 2600.0
    l.data.spread = math.radians(68)

    add_launch_pad(portrait, (0.32, 0.88, 1.0), (0.18, 0.98, 0.80), metal_col=(0.48, 0.56, 0.64))
    setup_camera(portrait, "polar")


# ---------------------------------------------------------------------------
# 5. DUNES (Middle East / India / Ohio) — Open-Sky Sandstone Temple Pavilion
# ---------------------------------------------------------------------------
def build_dunes(portrait: bool):
    clear_scene()
    setup_sky((0.018, 0.010, 0.032), (0.50, 0.20, 0.07), strength=0.95)
    R = 4.6 if portrait else 6.8

    floor = make_tiled_floor("LimestoneFloor", (0.040, 0.028, 0.020), rough=0.22, tile_scale=3.0)
    sandstone = make_pbr("Travertine", (0.34, 0.22, 0.13), roughness=0.58, bump=0.25, scale=7.0)
    sand_dark = make_pbr("SandstoneDark", (0.18, 0.11, 0.07), roughness=0.65, bump=0.22, scale=9.0)
    dune_mat = make_pbr("FarDune", (0.24, 0.13, 0.07), roughness=0.82, bump=0.15, scale=4.0)
    obsidian = make_pbr("Obsidian", (0.022, 0.020, 0.024), metallic=0.65, roughness=0.14, coat=0.5)
    brass = make_pbr("DesertBrass", (0.76, 0.52, 0.20), metallic=0.94, roughness=0.20)
    gold_em = make_emissive("GoldEm", (1.0, 0.64, 0.18), strength=5.0)

    # Sculpted distant desert sand dune ridges on the horizon!
    for dx, dy, sx, sy, sz in ((-10.0, 32.0, 18.0, 8.0, 3.6), (11.0, 38.0, 22.0, 10.0, 4.4)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0, location=(dx, dy, -0.8))
        d = bpy.context.active_object
        d.scale = (sx, sy, sz)
        bpy.ops.object.shade_smooth()
        d.data.materials.append(dune_mat)

    # Stepped circular travertine courtyard platform!
    add_cyl("CourtMain", (0, 7.2, -0.05), R + 6.0, 0.1, floor, verts=96)
    add_cyl("StepRing", (0, 5.3, 0.015), (2.2 if portrait else 2.8), 0.03, sand_dark, verts=72)
    bpy.ops.mesh.primitive_torus_add(major_radius=(2.2 if portrait else 2.8), minor_radius=0.025, major_segments=72, minor_segments=10, location=(0, 5.3, 0.035))
    bpy.context.active_object.data.materials.append(brass)

    # Grand semi-circular colonnade of monumental tapered travertine columns + pointed arches!
    col_count = 9
    col_pos = []
    for i in range(col_count):
        ang = math.radians(6 + i * (168 / (col_count - 1)))
        cx = math.cos(ang) * R
        cy = 6.2 + math.sin(ang) * R * 1.15
        col_pos.append((cx, cy, ang))
        # Tapered fluted sandstone column + brass capital
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.44, radius2=0.34, depth=5.4, location=(cx, cy, 2.7))
        bpy.context.active_object.data.materials.append(sandstone)
        add_box(f"ColBase_{i}", (cx, cy, 0.24), (1.05, 1.05, 0.48), sand_dark, rot=(0, 0, ang), bevel=0.03)
        add_box(f"ColCap_{i}", (cx, cy, 5.45), (0.98, 0.98, 0.26), brass, rot=(0, 0, ang), bevel=0.02)

    # Monumental pointed desert archways spanning between every adjacent pair of columns!
    for i in range(col_count - 1):
        x1, y1, _ = col_pos[i]
        x2, y2, _ = col_pos[i + 1]
        pts = []
        for s in range(11):
            t = s / 10
            px = x1 + (x2 - x1) * t
            py = y1 + (y2 - y1) * t
            # Pointed Gothic/Islamic arch rise
            rise = 1.45 * (1.0 - abs(2.0 * t - 1.0) ** 1.35)
            pts.append((px, py, 5.35 + rise))
        add_curve(f"PointedArch_{i}", pts, 0.22, sandstone)
        add_curve(f"ArchBrass_{i}", [(x, y, z - 0.16) for (x, y, z) in pts], 0.04, brass)

    # Open-sky curved brass & sandstone crown ring framing the sunset desert sky!
    bpy.ops.mesh.primitive_torus_add(major_radius=R * 0.92, minor_radius=0.16, major_segments=64, minor_segments=12, location=(0, 6.2, 6.95))
    bpy.context.active_object.data.materials.append(sandstone)

    # Sleek dark-obsidian compute obelisk monoliths standing between the columns with vertical gold light slits!
    for i in range(col_count - 1):
        if i % 2 != 0:
            continue
        x1, y1, a1 = col_pos[i]
        x2, y2, a2 = col_pos[i + 1]
        mx, my, ma = (x1 + x2) / 2, (y1 + y2) / 2, (a1 + a2) / 2
        add_box(f"Obelisk_{i}", (mx, my, 1.55), (0.62, 0.88, 3.1), obsidian, rot=(0, 0, ma), bevel=0.03)
        add_box(f"ObeliskSlit_{i}", (mx - math.cos(ma) * 0.32, my - math.sin(ma) * 0.32, 1.6), (0.04, 0.08, 2.4), gold_em, rot=(0, 0, ma))

    # Dramatic low-angle golden-hour sun pouring across the sandstone colonnade!
    bpy.ops.object.light_add(type="AREA", location=(-9.0, 12.0, 7.5), rotation=(math.radians(52), math.radians(-38), 0))
    sun = bpy.context.active_object
    sun.data.shape = "RECTANGLE"
    sun.data.size = 6.0
    sun.data.size_y = 6.0
    sun.data.color = (1.0, 0.72, 0.36)
    sun.data.energy = 6800.0
    sun.data.spread = math.radians(55)

    bpy.ops.object.light_add(type="AREA", location=(0, 6.0, 9.5))
    sky_fill = bpy.context.active_object
    sky_fill.data.size = 8.0
    sky_fill.data.color = (0.72, 0.56, 0.85)
    sky_fill.data.energy = 850.0

    add_launch_pad(portrait, (1.0, 0.64, 0.16), (1.0, 0.38, 0.16), metal_col=(0.76, 0.54, 0.22))
    setup_camera(portrait, "dunes")


# ---------------------------------------------------------------------------
# 6. VAULT (Virginia / Europe) — Circular Brutalist Concrete Silo Rotunda
# ---------------------------------------------------------------------------
def build_vault(portrait: bool):
    clear_scene()
    setup_sky((0.008, 0.014, 0.035), (0.10, 0.18, 0.35), strength=0.75)
    R = 5.8 if portrait else 6.4
    cy = 5.3 if portrait else 6.2

    floor = make_tiled_floor("VaultConcreteFloor", (0.016, 0.019, 0.025), rough=0.13, tile_scale=3.4)
    concrete = make_pbr("RawConcrete", (0.14, 0.15, 0.17), roughness=0.62, bump=0.28, scale=8.0)
    dark_conc = make_pbr("DarkConcrete", (0.06, 0.068, 0.082), roughness=0.55, bump=0.2, scale=10.0)
    copper = make_pbr("BusbarCopper", (0.68, 0.32, 0.16), metallic=0.94, roughness=0.22)
    steel = make_pbr("VaultSteel", (0.04, 0.048, 0.06), metallic=0.80, roughness=0.28)
    blue_em = make_emissive("VaultBlue", (0.30, 0.64, 1.0), strength=5.0)
    amber_em = make_emissive("VaultAmber", (1.0, 0.50, 0.16), strength=4.2)

    # Circular concrete silo floor
    add_cyl("SiloFloor", (0, cy, -0.05), R + 2.0, 0.1, floor, verts=96)

    # Concentric HORIZONTAL brutalist concrete silo rings stacking high vertically!
    for z_ring in (0.6, 1.9, 3.2, 4.5, 5.8, 7.1):
        bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=0.34, major_segments=64, minor_segments=12, location=(0, cy, z_ring))
        ring = bpy.context.active_object
        ring.scale = (1.0, 1.0, 1.25)
        ring.data.materials.append(concrete)

    # Outer cylindrical concrete silo shell closing the chamber
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=R + 0.35, depth=10.5, location=(0, cy, 5.0), end_fill_type="NOTHING")
    bpy.context.active_object.data.materials.append(dark_conc)

    # Vertical brutalist structural ribs + heavy copper power busbars converging straight to the pad!
    for i in range(12):
        ang = (i / 12) * math.pi * 2
        wx = math.cos(ang) * (R - 0.18)
        wy = cy + math.sin(ang) * (R - 0.18)
        if wy < 0.8:
            continue
        add_box(f"SiloRib_{i}", (wx, wy, 4.4), (0.42, 0.38, 8.8), concrete, rot=(0, 0, ang), bevel=0.02)
        # Vertical copper busbar running down the concrete rib
        add_box(f"CopperVert_{i}", (math.cos(ang) * (R - 0.42), cy + math.sin(ang) * (R - 0.42), 4.2), (0.08, 0.12, 8.4), copper, rot=(0, 0, ang))
        # Radial copper floor busbar running from silo wall straight to the central launch pad!
        add_curve(
            f"CopperFloor_{i}",
            [(math.cos(ang) * (R - 0.45), cy + math.sin(ang) * (R - 0.45), 0.03), (math.cos(ang) * 1.15, 5.3 + math.sin(ang) * 1.15, 0.03)],
            0.032,
            copper,
        )
        # Recessed monolithic server alcoves carved between ribs
        ang_mid = ang + math.pi / 12
        ax = math.cos(ang_mid) * (R - 0.05)
        ay = cy + math.sin(ang_mid) * (R - 0.05)
        if ay > 1.8:
            add_box(f"AlcoveRack_{i}", (ax, ay, 1.9), (0.55, 1.35, 3.2), steel, rot=(0, 0, ang_mid))
            add_box(f"AlcoveLed_{i}", (math.cos(ang_mid) * (R - 0.35), cy + math.sin(ang_mid) * (R - 0.35), 2.55), (0.04, 0.85, 0.05), blue_em if i % 2 else amber_em, rot=(0, 0, ang_mid))

    # Dramatic circular overhead concrete oculus slab + glowing ring!
    bpy.ops.mesh.primitive_torus_add(major_radius=R * 0.42, minor_radius=0.38, major_segments=64, minor_segments=16, location=(0, cy, 8.2))
    bpy.context.active_object.data.materials.append(concrete)
    bpy.ops.mesh.primitive_torus_add(major_radius=R * 0.40, minor_radius=0.045, major_segments=64, minor_segments=10, location=(0, cy, 7.82))
    bpy.context.active_object.data.materials.append(blue_em)

    # Focused dramatic cool spotlight pouring straight down through the concrete oculus!
    bpy.ops.object.light_add(type="AREA", location=(0, 5.6, 8.8))
    oc_l = bpy.context.active_object
    oc_l.data.shape = "DISK"
    oc_l.data.size = R * 0.65
    oc_l.data.color = (0.70, 0.84, 1.0)
    oc_l.data.energy = 3200.0
    oc_l.data.spread = math.radians(52)

    add_launch_pad(portrait, (0.34, 0.64, 1.0), (1.0, 0.50, 0.16))
    setup_camera(portrait, "vault")


BUILDERS = {
    "canopy": (build_canopy, -0.20),
    "bridge": (build_bridge, -0.35),
    "grid": (build_grid, -0.22),
    "polar": (build_polar, -0.42),
    "dunes": (build_dunes, -0.40),
    "vault": (build_vault, -0.20),
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--samples", type=int, default=24)
    parser.add_argument("--out", default=".local/blender-halls-v2")
    parser.add_argument("--wide-only", action="store_true")
    parser.add_argument("--mobile-only", action="store_true")
    args = parser.parse_args(argv)

    os.makedirs(args.out, exist_ok=True)
    targets = [s.strip() for s in args.only.split(",") if s.strip()] if args.only else list(BUILDERS.keys())
    modes = [False] if args.wide_only else ([True] if args.mobile_only else [False, True])
    for name in targets:
        fn, exp = BUILDERS[name]
        for portrait in modes:
            fn(portrait)
            setup_cycles(args.samples, exp)
            suffix = "-mobile" if portrait else ""
            out_png = os.path.join(args.out, f"{name}{suffix}.png")
            bpy.context.scene.render.image_settings.file_format = "PNG"
            bpy.context.scene.render.filepath = out_png
            bpy.ops.render.render(write_still=True)
            print(f"[blender-halls] Saved {out_png}", flush=True)


if __name__ == "__main__":
    main()
