"""Render 6 architectural regional data-center halls in Blender Cycles (Apple Metal GPU).

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender-halls.py -- [--only canopy] [--samples 36]
"""

import argparse
import math
import os
import random
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector


STYLES = {
    "canopy": {
        "sky_top": (0.008, 0.032, 0.048),
        "sky_hor": (0.03, 0.16, 0.19),
        "key_col": (0.55, 0.96, 0.90),
        "key_energy": 680.0,
        "accent": (0.10, 0.95, 0.80),
        "accent2": (1.0, 0.44, 0.10),
        "wall_col": (0.045, 0.062, 0.072),
        "arch_col": (0.09, 0.13, 0.15),
        "arch_metal": 0.78,
        "arch_rough": 0.24,
        "floor_col": (0.015, 0.022, 0.026),
        "floor_rough": 0.12,
        "portal_col": (0.04, 0.24, 0.26),
        "arch_type": "canopy",
    },
    "bridge": {
        "sky_top": (0.015, 0.032, 0.068),
        "sky_hor": (0.38, 0.14, 0.06),
        "key_col": (1.0, 0.65, 0.38),
        "key_energy": 760.0,
        "accent": (1.0, 0.36, 0.12),
        "accent2": (0.28, 0.76, 1.0),
        "wall_col": (0.055, 0.06, 0.072),
        "arch_col": (0.36, 0.095, 0.055),
        "arch_metal": 0.68,
        "arch_rough": 0.32,
        "floor_col": (0.018, 0.019, 0.024),
        "floor_rough": 0.14,
        "portal_col": (0.38, 0.14, 0.06),
        "arch_type": "truss",
    },
    "grid": {
        "sky_top": (0.022, 0.010, 0.050),
        "sky_hor": (0.24, 0.06, 0.15),
        "key_col": (1.0, 0.68, 0.64),
        "key_energy": 640.0,
        "accent": (1.0, 0.22, 0.48),
        "accent2": (1.0, 0.66, 0.24),
        "wall_col": (0.042, 0.036, 0.052),
        "arch_col": (0.12, 0.065, 0.055),
        "arch_metal": 0.32,
        "arch_rough": 0.38,
        "floor_col": (0.015, 0.013, 0.020),
        "floor_rough": 0.11,
        "portal_col": (0.26, 0.07, 0.16),
        "arch_type": "torii",
    },
    "polar": {
        "sky_top": (0.010, 0.036, 0.075),
        "sky_hor": (0.09, 0.32, 0.40),
        "key_col": (0.68, 0.92, 1.0),
        "key_energy": 740.0,
        "accent": (0.30, 0.86, 1.0),
        "accent2": (0.22, 0.98, 0.78),
        "wall_col": (0.075, 0.095, 0.12),
        "arch_col": (0.20, 0.25, 0.30),
        "arch_metal": 0.55,
        "arch_rough": 0.28,
        "floor_col": (0.018, 0.028, 0.040),
        "floor_rough": 0.11,
        "portal_col": (0.10, 0.36, 0.44),
        "arch_type": "nordic",
    },
    "dunes": {
        "sky_top": (0.042, 0.020, 0.030),
        "sky_hor": (0.44, 0.21, 0.08),
        "key_col": (1.0, 0.78, 0.46),
        "key_energy": 800.0,
        "accent": (1.0, 0.60, 0.14),
        "accent2": (1.0, 0.36, 0.18),
        "wall_col": (0.14, 0.09, 0.065),
        "arch_col": (0.28, 0.18, 0.11),
        "arch_metal": 0.18,
        "arch_rough": 0.48,
        "floor_col": (0.028, 0.020, 0.016),
        "floor_rough": 0.15,
        "portal_col": (0.46, 0.22, 0.08),
        "arch_type": "arches",
    },
    "vault": {
        "sky_top": (0.012, 0.018, 0.045),
        "sky_hor": (0.09, 0.14, 0.26),
        "key_col": (0.72, 0.84, 1.0),
        "key_energy": 700.0,
        "accent": (0.34, 0.62, 1.0),
        "accent2": (0.95, 0.48, 0.18),
        "wall_col": (0.07, 0.075, 0.09),
        "arch_col": (0.14, 0.155, 0.18),
        "arch_metal": 0.28,
        "arch_rough": 0.45,
        "floor_col": (0.016, 0.018, 0.024),
        "floor_rough": 0.13,
        "portal_col": (0.10, 0.16, 0.30),
        "arch_type": "vault",
    },
}


def setup_cycles(samples: int):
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
    scene.view_settings.exposure = -0.35


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, color, metallic=0.0, roughness=0.45, bump_strength=0.0, bump_scale=12.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if bump_strength > 0:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.65
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.025
        nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_emissive_mat(name, color, strength=5.0):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def make_floor_mat(cfg):
    mat = bpy.data.materials.new("FloorTile")
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = 4.6
    brick.inputs["Brick Width"].default_value = 0.55
    brick.inputs["Row Height"].default_value = 0.55
    brick.inputs["Mortar Size"].default_value = 0.012
    brick.inputs["Mortar Smooth"].default_value = 0.15
    brick.inputs["Color1"].default_value = (*cfg["floor_col"], 1.0)
    c2 = tuple(min(1.0, c * 1.45 + 0.005) for c in cfg["floor_col"])
    brick.inputs["Color2"].default_value = (*c2, 1.0)
    brick.inputs["Mortar"].default_value = (0.005, 0.006, 0.008, 1.0)

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 5.0
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = max(0.05, cfg["floor_rough"] - 0.05)
    ramp.inputs["To Max"].default_value = cfg["floor_rough"] + 0.12

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.1
    bump.inputs["Distance"].default_value = 0.008

    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Value"])
    nt.links.new(ramp.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Metallic"].default_value = 0.22
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.45
        bsdf.inputs["Coat Roughness"].default_value = 0.09
    return mat


def make_portal_mat(cfg):
    mat = bpy.data.materials.new("PortalSky")
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.05
    ramp.color_ramp.elements[0].color = (*cfg["portal_col"], 1.0)
    ramp.color_ramp.elements[1].position = 0.88
    ramp.color_ramp.elements[1].color = (*cfg["sky_top"], 1.0)
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Base Color"].default_value = (0.01, 0.01, 0.015, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 1.65
    return mat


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


def add_arch_curve(name, y, span_half, wall_h, apex_h, thickness, mat):
    """Smooth continuous architectural parabolic arch rib spanning from left column across the roof to right column."""
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = thickness
    curve_data.bevel_resolution = 3
    spline = curve_data.splines.new("POLY")
    steps = 20
    spline.points.add(steps)
    for i in range(steps + 1):
        t = -1.0 + 2.0 * (i / steps)  # -1..+1
        x = t * span_half
        z = wall_h + (apex_h - wall_h) * (1.0 - t * t)
        spline.points[i].co = (x, y, z, 1.0)
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def add_palm_planter(side, y, aisle, wall_mat, foliage_mat, brass_mat, rng):
    """Sleek bronze-trimmed architectural planter with graceful curved organic fern fronds."""
    px = side * (aisle - 0.12)
    add_box(f"Planter_{side}_{y:.1f}", (px, y, 0.20), (0.36, 1.05, 0.32), wall_mat, bevel=0.02)
    add_box(f"PlanterTrim_{side}_{y:.1f}", (px - side * 0.18, y, 0.35), (0.025, 1.06, 0.025), brass_mat)
    for k in range(9):
        fy = y - 0.40 + k * 0.10
        curve = bpy.data.curves.new(f"Frond_{side}_{y:.1f}_{k}", type="CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = 0.028
        curve.bevel_resolution = 2
        sp = curve.splines.new("POLY")
        segs = 7
        sp.points.add(segs)
        reach = 0.38 + (k % 3) * 0.14 + rng.uniform(-0.04, 0.04)
        rise = 0.48 + (k % 2) * 0.18
        spread_y = ((k - 4) * 0.045)
        for s in range(segs + 1):
            t = s / segs
            x = px - side * (reach * t)
            yy = fy + spread_y * t
            z = 0.34 + rise * math.sin(t * math.pi * 0.68)
            sp.points[s].co = (x, yy, z, 1.0)
            sp.points[s].radius = max(0.15, 1.0 - t * 0.85)
        obj = bpy.data.objects.new(f"Frond_{side}_{y:.1f}_{k}", curve)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(foliage_mat)


def setup_world(cfg):
    world = bpy.data.worlds.new("HallWorld")
    bpy.context.scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.75
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*cfg["sky_hor"], 1.0)
    ramp.color_ramp.elements[1].position = 0.45
    ramp.color_ramp.elements[1].color = (*cfg["sky_top"], 1.0)
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def build_hall(style_name: str, portrait: bool):
    clear_scene()
    cfg = STYLES[style_name]
    setup_world(cfg)

    aisle = (1.68 if portrait else 2.52) * (1.10 if style_name == "vault" else 1.0)
    height = 5.3 if portrait else 5.0
    length = 25.0
    rng = random.Random(hash(style_name) & 0xFFFF)

    floor_mat = make_floor_mat(cfg)
    wall_mat = make_pbr_mat("Wall", cfg["wall_col"], metallic=0.18, roughness=0.52, bump_strength=0.16, bump_scale=9.0)
    arch_mat = make_pbr_mat(
        "Arch", cfg["arch_col"], metallic=cfg["arch_metal"], roughness=cfg["arch_rough"], bump_strength=0.08, bump_scale=12.0, coat=0.3
    )
    rack_body = make_pbr_mat("RackBody", (0.025, 0.030, 0.038), metallic=0.76, roughness=0.30, bump_strength=0.05, bump_scale=28.0)
    rack_slot = make_pbr_mat("RackSlot", (0.008, 0.010, 0.014), metallic=0.45, roughness=0.55)
    rack_trim = make_pbr_mat("RackTrim", (0.20, 0.23, 0.27), metallic=0.90, roughness=0.20)
    brass_mat = make_pbr_mat("Brass", (0.68, 0.46, 0.20), metallic=0.92, roughness=0.22)
    foliage_mat = make_pbr_mat("Foliage", (0.04, 0.24, 0.12), metallic=0.0, roughness=0.42, coat=0.15)
    portal_mat = make_portal_mat(cfg)

    accent_em = make_emissive_mat("Accent", cfg["accent"], strength=5.5)
    accent_soft = make_emissive_mat("AccentSoft", cfg["accent"], strength=2.2)
    accent2_em = make_emissive_mat("Accent2", cfg["accent2"], strength=5.2)
    warm_led = make_emissive_mat("WarmLED", (1.0, 0.58, 0.16), strength=4.2)

    # Tiled polished architectural floor
    add_box("Floor", (0, length / 2, -0.05), (aisle * 3.8, length + 8, 0.1), floor_mat)

    # Recessed floor fiber conduits flanking the central aisle
    for side in (-1, 1):
        rx = side * (aisle - 0.34)
        add_box(f"ConduitTrench_{side}", (rx, length / 2, 0.005), (0.12, length, 0.02), rack_body)
        add_box(f"ConduitGlow_{side}", (rx, length / 2, 0.015), (0.038, length - 1.2, 0.01), accent2_em)

    # Detailed Server Racks + Side Structural Walls + Overhead Cable Gantries
    for side in (-1, 1):
        wx = side * (aisle + 1.55)
        add_box(f"OuterWall_{side}", (wx, length / 2, height / 2), (0.4, length + 4, height + 2), wall_mat)
        add_box(f"Plinth_{side}", (side * (aisle + 0.52), length / 2, 0.12), (1.12, length, 0.24), wall_mat)

        for i in range(9):
            y = 1.5 + i * 2.5
            rx = side * (aisle + 0.55)
            # Server cabinet frame
            add_box(f"Rack_{side}_{i}", (rx, y, 1.98), (0.92, 2.08, 3.48), rack_body, bevel=0.015)
            # Recessed dark blade bay face
            add_box(f"RackFace_{side}_{i}", (side * (aisle + 0.08), y, 1.98), (0.04, 1.88, 3.24), rack_slot)
            # Brushed aluminum vertical posts
            for dy in (-0.98, 0.98):
                add_box(f"Post_{side}_{i}_{dy}", (side * (aisle + 0.04), y + dy, 1.98), (0.08, 0.09, 3.46), rack_trim)
            # Dense 12-unit horizontal blade server chassis + drive LEDs
            for b in range(11):
                bz = 0.52 + b * 0.285
                add_box(f"Blade_{side}_{i}_{b}", (side * (aisle + 0.05), y, bz), (0.05, 1.80, 0.055), rack_trim)
                # Subtle blinking server status pips
                for p_idx in range(3):
                    if rng.random() < 0.42:
                        led_mat = accent_soft if (b + p_idx) % 4 == 0 else warm_led
                        add_box(
                            f"LED_{side}_{i}_{b}_{p_idx}",
                            (side * (aisle + 0.015), y - 0.68 + p_idx * 0.66 + rng.uniform(-0.14, 0.14), bz + 0.05),
                            (0.02, 0.09, 0.022),
                            led_mat,
                        )
            # Overhead brushed-metal cable tray + cooling pipe
            add_box(f"Tray_{side}_{i}", (side * (aisle + 0.16), y, 3.92), (0.5, 2.42, 0.07), rack_trim)
            add_cyl(
                f"Pipe_{side}_{i}",
                (side * (aisle + 0.34), y, 4.18),
                0.065,
                2.5,
                arch_mat,
                rot=(math.radians(90), 0, 0),
                verts=16,
            )

    # Distinct Regional Architecture
    arch_type = cfg["arch_type"]
    for i in range(7):
        y = 2.1 + i * 3.1
        if arch_type == "canopy":
            # Singapore Conservatory: continuous sweeping parabolic steel-and-glass arches + biophilic palm planters!
            for side in (-1, 1):
                add_box(f"Col_{side}_{i}", (side * (aisle + 0.02), y, 1.4), (0.24, 0.30, 2.8), arch_mat, bevel=0.02)
                if i % 2 == 0 and i < 6:
                    add_palm_planter(side, y + 1.35, aisle, wall_mat, foliage_mat, brass_mat, rng)
            add_arch_curve(f"CanopyArch_{i}", y, aisle + 0.02, 2.75, height + 0.15, 0.09, arch_mat)
            add_arch_curve(f"CanopyGlow_{i}", y - 0.09, aisle - 0.06, 2.75, height + 0.04, 0.022, accent_soft)
        elif arch_type == "truss":
            # San Francisco Bridge: bold crimson-orange riveted steel trusses + diagonal struts
            for side in (-1, 1):
                add_box(f"Pier_{side}_{i}", (side * (aisle + 0.02), y, height / 2), (0.30, 0.34, height), arch_mat, bevel=0.02)
                add_box(
                    f"Brace_{side}_{i}",
                    (side * (aisle - 0.52), y, height - 0.88),
                    (0.18, 0.20, 1.55),
                    arch_mat,
                    rot=(0, side * math.radians(42), 0),
                )
            add_box(f"Beam_{i}", (0, y, height - 0.32), (aisle * 2.12, 0.28, 0.30), arch_mat, bevel=0.02)
            add_box(f"BeamStrip_{i}", (0, y, height - 0.49), (aisle * 1.55, 0.04, 0.03), accent_soft)
        elif arch_type == "torii":
            # Tokyo Neo-Zen Atrium: dark cedar portal frames + glowing shoji lantern columns
            for side in (-1, 1):
                add_box(f"Pillar_{side}_{i}", (side * (aisle + 0.02), y, height / 2), (0.28, 0.30, height), arch_mat, bevel=0.02)
                for lz in (1.35, 1.85, 2.35):
                    add_box(f"Lantern_{side}_{i}_{lz}", (side * (aisle - 0.14), y - 0.14, lz), (0.12, 0.12, 0.26), warm_led)
            add_box(f"Lintel1_{i}", (0, y, height - 0.38), (aisle * 2.3, 0.32, 0.24), arch_mat, bevel=0.02)
            add_box(f"Lintel2_{i}", (0, y, height - 0.90), (aisle * 2.08, 0.20, 0.15), arch_mat)
            add_box(f"NeonTrim_{i}", (0, y - 0.16, height - 0.38), (aisle * 1.9, 0.035, 0.05), accent_em)
        elif arch_type == "nordic":
            # Polar Glacial Vault: sleek angled Nordic concrete ribs + glowing glacial crest
            for side in (-1, 1):
                add_box(f"NordicCol_{side}_{i}", (side * (aisle + 0.04), y, 1.75), (0.28, 0.38, 3.5), arch_mat, bevel=0.03)
                add_box(
                    f"NordicSlope_{side}_{i}",
                    (side * (aisle - 0.72), y, 4.2),
                    (0.28, 0.38, 2.35),
                    arch_mat,
                    rot=(0, side * math.radians(48), 0),
                    bevel=0.03,
                )
            add_box(f"SkyTrim_{i}", (0, y, 4.98), (1.25, 0.08, 0.05), accent_soft)
        elif arch_type == "arches":
            # Solar Sandstone Sanctuary: stepped warm sandstone arches + brass vertical fins
            for side in (-1, 1):
                add_box(f"StonePier_{side}_{i}", (side * (aisle + 0.06), y, 1.7), (0.44, 0.48, 3.4), arch_mat, bevel=0.03)
                add_box(f"StoneStep1_{side}_{i}", (side * (aisle - 0.22), y, 3.72), (0.68, 0.44, 0.68), arch_mat, bevel=0.03)
                add_box(f"StoneStep2_{side}_{i}", (side * (aisle - 0.78), y, 4.38), (0.86, 0.42, 0.68), arch_mat, bevel=0.03)
                add_box(f"BrassFin_{side}_{i}", (side * (aisle - 0.14), y - 0.25, 1.95), (0.05, 0.05, 3.1), brass_mat)
            add_box(f"StoneKey_{i}", (0, y, 4.86), (aisle * 1.35, 0.42, 0.42), arch_mat, bevel=0.03)
        else:
            # Brutalist Cathedral Vault: heavy coffered concrete arches + brushed copper busbars
            for side in (-1, 1):
                add_box(f"VaultPier_{side}_{i}", (side * (aisle + 0.06), y, 2.05), (0.46, 0.50, 4.1), arch_mat, bevel=0.03)
                add_box(f"CopperBar_{side}_{i}", (side * (aisle - 0.18), y, 2.15), (0.045, 0.10, 3.7), brass_mat)
            add_box(f"VaultBeam_{i}", (0, y, 4.48), (aisle * 2.25, 0.48, 0.58), arch_mat, bevel=0.03)
            add_box(f"VaultSlot_{i}", (0, y - 0.25, 4.48), (aisle * 1.75, 0.035, 0.05), accent_soft)

    # Skylight roof framing
    for side in (-1, 1):
        add_box(f"CeilingSide_{side}", (side * (aisle + 0.48), length / 2, height + 0.35), (1.7, length + 4, 0.3), wall_mat)
    for my in range(2, 25, 3):
        add_box(f"SkylightMullion_{my}", (0, float(my), height + 0.30), (aisle * 1.95, 0.10, 0.12), arch_mat)

    # Far-end louvered architectural panoramic window (no blown-out white rectangle!)
    add_box("BackWallLeft", (-aisle * 1.35, length, height / 2), (aisle * 1.35, 0.5, height + 2), wall_mat)
    add_box("BackWallRight", (aisle * 1.35, length, height / 2), (aisle * 1.35, 0.5, height + 2), wall_mat)
    add_box("BackWallTop", (0, length, height + 0.25), (aisle * 3.2, 0.5, 1.6), wall_mat)
    add_box("PortalFrameL", (-aisle * 0.68, length - 0.12, height * 0.45), (0.20, 0.34, height * 0.86), arch_mat, bevel=0.02)
    add_box("PortalFrameR", (aisle * 0.68, length - 0.12, height * 0.45), (0.20, 0.34, height * 0.86), arch_mat, bevel=0.02)
    add_box("PortalFrameT", (0, length - 0.12, height * 0.86), (aisle * 1.56, 0.34, 0.22), arch_mat, bevel=0.02)
    add_box("PortalBackdrop", (0, length + 0.55, height * 0.46), (aisle * 1.7, 0.08, height * 0.92), portal_mat)
    # Sleek architectural horizontal window mullions across the far portal
    for mz in (1.1, 2.2, 3.3):
        add_box(f"PortalMullion_{mz}", (0, length - 0.05, mz), (aisle * 1.36, 0.08, 0.07), rack_body)

    # Sculpted 3D Brushed-Titanium Launch Pad at (0, 5.3, 0)
    pad_y = 5.3
    pad_r = 0.84 if portrait else 1.04
    add_cyl("PadBase", (0, pad_y, 0.032), pad_r * 1.06, 0.064, rack_body, verts=96)
    add_cyl("PadRimGlow", (0, pad_y, 0.070), pad_r * 1.01, 0.016, accent_em, verts=96)
    add_cyl("PadBevel", (0, pad_y, 0.094), pad_r * 0.97, 0.030, rack_trim, verts=96)
    add_cyl("PadCore", (0, pad_y, 0.112), pad_r * 0.86, 0.012, rack_body, verts=96)
    for r_frac, thickness, mat in (
        (0.84, 0.020, accent_em),
        (0.62, 0.012, accent2_em),
        (0.28, 0.010, accent_soft),
    ):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=pad_r * r_frac,
            minor_radius=thickness,
            major_segments=72,
            minor_segments=12,
            location=(0, pad_y, 0.120),
        )
        bpy.context.active_object.data.materials.append(mat)

    # Focused skylight Area Lights creating dramatic pools of architectural light & shadow
    for ly, energy_mult in ((5.3, 1.05), (12.0, 0.72), (18.8, 0.55)):
        bpy.ops.object.light_add(type="AREA", location=(0, ly, height + 0.08))
        lgt = bpy.context.active_object
        lgt.data.shape = "RECTANGLE"
        lgt.data.size = aisle * 1.15
        lgt.data.size_y = 2.6
        lgt.data.color = cfg["key_col"]
        lgt.data.energy = cfg["key_energy"] * energy_mult
        lgt.data.spread = math.radians(66)

    # Launch pad rim light
    bpy.ops.object.light_add(type="POINT", location=(0, pad_y, 0.38))
    pl = bpy.context.active_object
    pl.data.color = cfg["accent"]
    pl.data.energy = 65.0
    pl.data.shadow_soft_size = 0.5

    # Subtle far portal bounce light
    bpy.ops.object.light_add(type="AREA", location=(0, length - 0.8, 2.3), rotation=(math.radians(90), 0, 0))
    back_l = bpy.context.active_object
    back_l.data.shape = "RECTANGLE"
    back_l.data.size = aisle * 1.25
    back_l.data.size_y = 3.2
    back_l.data.color = cfg["portal_col"]
    back_l.data.energy = 320.0

    # Camera calibrated to exact 65.0% vertical projection for (0, 5.3, 0.118)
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
    cam.data.clip_end = 90.0
    scene.camera = cam

    pad_target = Vector((0.0, pad_y, 0.118))
    for _ in range(4):
        bpy.context.view_layer.update()
        co = world_to_camera_view(scene, cam, pad_target)
        err = co.y - 0.35
        if abs(err) < 0.0005:
            break
        cam.data.shift_y += err * (h / max(w, h))
    bpy.context.view_layer.update()
    co_after = world_to_camera_view(scene, cam, pad_target)
    print(
        f"[blender-halls] {style_name} ({'mobile' if portrait else 'wide'}): pad at {100*(1-co_after.y):.2f}% from top",
        flush=True,
    )


def render_one(style: str, portrait: bool, samples: int, out_dir: str):
    build_hall(style, portrait)
    setup_cycles(samples)
    suffix = "-mobile" if portrait else ""
    out_png = os.path.join(out_dir, f"{style}{suffix}.png")
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print(f"[blender-halls] Saved {out_png}", flush=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--out", default=".local/blender-halls")
    parser.add_argument("--wide-only", action="store_true")
    args = parser.parse_args(argv)

    os.makedirs(args.out, exist_ok=True)
    targets = [s.strip() for s in args.only.split(",") if s.strip()] if args.only else list(STYLES.keys())
    for style in targets:
        render_one(style, False, args.samples, args.out)
        if not args.wide_only:
            render_one(style, True, args.samples, args.out)


if __name__ == "__main__":
    main()
