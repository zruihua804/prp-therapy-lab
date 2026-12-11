#!/usr/bin/env python3
"""
Build real human CT-derived BodyParts3D GLB (`public/models/prp-anatomy.glb`)
and surface-anchored anatomical landmarks (`src/anatomy/prpLandmarks.ts`)
for PRP Therapy Lab.

Parts included (Three.js Y-up meters, +X subject left, -X subject right, +Y superior, +Z anterior):
- pelvis_r, pelvis_l, sacrum
- lumbar_l4, lumbar_l5
- femur_r, patella_r, tibia_r, fibula_r, talus_r, calcaneus_r
- cartilage_femur_r, cartilage_tibia_r (surface shells)
"""

from __future__ import annotations
import json
import struct
import subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
LOCAL_CACHE = Path(__file__).resolve().parent / "_cache" / "bodyparts3d"
SIBLING_CACHE = ROOT.parent / "acl-rehab-lab" / "scripts" / "_cache" / "bodyparts3d"
MODELS_DIR = ROOT / "public" / "models"
LANDMARKS_TS = ROOT / "src" / "anatomy" / "prpLandmarks.ts"

BASE_URL = (
    "https://raw.githubusercontent.com/Kevin-Mattheus-Moerman/BodyParts3D/"
    "main/assets/BodyParts3D_data/stl/"
)

PARTS = [
    {"fma": "FMA16586", "name": "pelvis_r", "label": "Right Hip Bone", "target_tris": 2200},
    {"fma": "FMA16587", "name": "pelvis_l", "label": "Left Hip Bone", "target_tris": 2200},
    {"fma": "FMA16202", "name": "sacrum", "label": "Sacrum", "target_tris": 1600},
    {"fma": "FMA13075", "name": "lumbar_l4", "label": "Lumbar Vertebra L4", "target_tris": 1800},
    {"fma": "FMA13076", "name": "lumbar_l5", "label": "Lumbar Vertebra L5", "target_tris": 1800},
    {"fma": "FMA13395", "name": "scapula_r", "label": "Right Scapula", "target_tris": 2400},
    {"fma": "FMA13322", "name": "clavicle_r", "label": "Right Clavicle", "target_tris": 900},
    {"fma": "FMA23130", "name": "humerus_r", "label": "Right Humerus", "target_tris": 2600},
    {"fma": "FMA32544", "name": "supraspinatus_r", "label": "Right Supraspinatus", "target_tris": 3600},
    {"fma": "FMA24474", "name": "femur_r", "label": "Right Femur", "target_tris": 4200},
    {"fma": "FMA24486", "name": "patella_r", "label": "Right Patella", "target_tris": 900},
    {"fma": "FMA24477", "name": "tibia_r", "label": "Right Tibia", "target_tris": 3400},
    {"fma": "FMA24480", "name": "fibula_r", "label": "Right Fibula", "target_tris": 1400},
    {"fma": "FMA24482", "name": "talus_r", "label": "Right Talus", "target_tris": 1100},
    {"fma": "FMA24497", "name": "calcaneus_r", "label": "Right Calcaneus", "target_tris": 1200},
]

# Right midfoot + forefoot (each decimated individually before grouping into foot_distal_r)
FOOT_DISTAL_PARTS = [
    {"fma": "FMA24500", "name": "navicular_r", "target_tris": 300},
    {"fma": "FMA24528", "name": "cuboid_r", "target_tris": 260},
    {"fma": "FMA24521", "name": "cuneiform_med_r", "target_tris": 180},
    {"fma": "FMA24523", "name": "cuneiform_int_r", "target_tris": 150},
    {"fma": "FMA24525", "name": "cuneiform_lat_r", "target_tris": 160},
    {"fma": "FMA24507", "name": "mt1_r", "target_tris": 280},
    {"fma": "FMA24509", "name": "mt2_r", "target_tris": 240},
    {"fma": "FMA24511", "name": "mt3_r", "target_tris": 240},
    {"fma": "FMA24513", "name": "mt4_r", "target_tris": 240},
    {"fma": "FMA24515", "name": "mt5_r", "target_tris": 240},
    {"fma": "FMA43253", "name": "toe1_prox_r", "target_tris": 120},
    {"fma": "FMA32650", "name": "toe1_dist_r", "target_tris": 120},
    {"fma": "FMA32634", "name": "toe2_prox_r", "target_tris": 100},
    {"fma": "FMA32642", "name": "toe2_mid_r", "target_tris": 90},
    {"fma": "FMA32652", "name": "toe2_dist_r", "target_tris": 90},
    {"fma": "FMA32636", "name": "toe3_prox_r", "target_tris": 100},
    {"fma": "FMA32644", "name": "toe3_mid_r", "target_tris": 90},
    {"fma": "FMA32654", "name": "toe3_dist_r", "target_tris": 90},
    {"fma": "FMA32638", "name": "toe4_prox_r", "target_tris": 100},
    {"fma": "FMA32646", "name": "toe4_mid_r", "target_tris": 90},
    {"fma": "FMA32656", "name": "toe4_dist_r", "target_tris": 90},
    {"fma": "FMA32640", "name": "toe5_prox_r", "target_tris": 100},
    {"fma": "FMA230986", "name": "toe5_mid_r", "target_tris": 90},
    {"fma": "FMA32658", "name": "toe5_dist_r", "target_tris": 90},
]

# Right distal forearm + carpals + metacarpals (each decimated independently before grouping into wrist_hand_r)
WRIST_HAND_PARTS = [
    {"fma": "FMA23464", "name": "radius_r", "target_tris": 700},
    {"fma": "FMA23467", "name": "ulna_r", "target_tris": 500},
    {"fma": "FMA24435", "name": "scaphoid_r", "target_tris": 95},
    {"fma": "FMA24437", "name": "lunate_r", "target_tris": 90},
    {"fma": "FMA24441", "name": "pisiform_r", "target_tris": 70},
    {"fma": "FMA24443", "name": "trapezium_r", "target_tris": 90},
    {"fma": "FMA23725", "name": "trapezoid_r", "target_tris": 90},
    {"fma": "FMA24446", "name": "capitate_r", "target_tris": 100},
    {"fma": "FMA24448", "name": "hamate_r", "target_tris": 95},
    {"fma": "FMA24464", "name": "mc1_r", "target_tris": 150},
    {"fma": "FMA24466", "name": "mc2_r", "target_tris": 150},
    {"fma": "FMA24468", "name": "mc3_r", "target_tris": 150},
    {"fma": "FMA24470", "name": "mc4_r", "target_tris": 150},
    {"fma": "FMA24472", "name": "mc5_r", "target_tris": 150},
]


def ensure_stl(fma: str) -> bytes:
    LOCAL_CACHE.mkdir(parents=True, exist_ok=True)
    local_p = LOCAL_CACHE / f"{fma}.stl"
    if local_p.exists() and local_p.stat().st_size > 1000:
        return local_p.read_bytes()
    sib_p = SIBLING_CACHE / f"{fma}.stl"
    if sib_p.exists() and sib_p.stat().st_size > 1000:
        data = sib_p.read_bytes()
        local_p.write_bytes(data)
        return data
    url = f"{BASE_URL}{fma}.stl"
    print(f"Downloading {fma}.stl from BodyParts3D...")
    data = subprocess.check_output(["curl", "-sfL", url])
    local_p.write_bytes(data)
    return data


def parse_binary_stl(raw: bytes) -> np.ndarray:
    ntri = struct.unpack("<I", raw[80:84])[0]
    dt = np.dtype([("n", "<3f4"), ("v", "<(3,3)f4"), ("attr", "<u2")])
    arr = np.frombuffer(raw[84 : 84 + ntri * 50], dtype=dt)
    v = arr["v"].astype(np.float64) * 0.001
    out = np.empty_like(v)
    out[:, :, 0] = v[:, :, 0]
    out[:, :, 1] = v[:, :, 2]
    out[:, :, 2] = -v[:, :, 1]
    return out


def weld_and_decimate(tris: np.ndarray, target_tris: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    flat = tris.reshape(-1, 3)

    def cluster_at(cell_m: float) -> tuple[np.ndarray, np.ndarray]:
        q = np.round(flat / cell_m).astype(np.int64)
        _, inv, counts = np.unique(q, axis=0, return_inverse=True, return_counts=True)
        n_verts = len(counts)
        sums = np.zeros((n_verts, 3), dtype=np.float64)
        np.add.at(sums, inv, flat)
        verts = sums / counts[:, None]
        idx = inv.reshape(-1, 3)
        keep = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])
        return verts, idx[keep]

    cell = 0.00022
    verts, idx = cluster_at(cell)
    while len(idx) > target_tris * 1.12 and cell < 0.015:
        cell *= 1.24
        verts, idx = cluster_at(cell)

    used, new_inv = np.unique(idx.reshape(-1), return_inverse=True)
    verts = verts[used]
    idx = new_inv.reshape(-1, 3)

    v0, v1, v2 = verts[idx[:, 0]], verts[idx[:, 1]], verts[idx[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    valid = np.linalg.norm(fn, axis=1) > 1e-12
    idx, fn = idx[valid], fn[valid]
    normals = np.zeros_like(verts)
    for k in range(3):
        np.add.at(normals, idx[:, k], fn)
    n_len = np.linalg.norm(normals, axis=1, keepdims=True)
    n_len[n_len < 1e-12] = 1.0
    normals = normals / n_len
    return verts.astype(np.float32), normals.astype(np.float32), idx.astype(np.uint16)


def extract_cartilage_shell(
    verts: np.ndarray,
    normals: np.ndarray,
    indices: np.ndarray,
    face_mask: np.ndarray,
    offset_m: float,
) -> tuple[np.ndarray, np.ndarray, np.ndarray] | None:
    sub_tris = indices[face_mask]
    if len(sub_tris) == 0:
        return None
    uniq, inv = np.unique(sub_tris.ravel(), return_inverse=True)
    sub_verts = (verts[uniq] + normals[uniq] * offset_m).astype(np.float32)
    sub_indices = inv.reshape(-1, 3).astype(np.uint16)

    v0 = sub_verts[sub_indices[:, 0]]
    v1 = sub_verts[sub_indices[:, 1]]
    v2 = sub_verts[sub_indices[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    v_nrm = np.zeros_like(sub_verts, dtype=np.float64)
    np.add.at(v_nrm, sub_indices[:, 0], fn)
    np.add.at(v_nrm, sub_indices[:, 1], fn)
    np.add.at(v_nrm, sub_indices[:, 2], fn)
    lens = np.linalg.norm(v_nrm, axis=1, keepdims=True)
    lens[lens == 0] = 1.0
    sub_normals = (v_nrm / lens).astype(np.float32)
    return sub_verts, sub_normals, sub_indices


def build_glb(mesh_entries: list[dict], out_path: Path) -> None:
    bin_chunks: list[bytes] = []
    buffer_views: list[dict] = []
    accessors: list[dict] = []
    meshes: list[dict] = []
    nodes: list[dict] = []
    offset = 0

    def append_bytes(data: bytes) -> tuple[int, int]:
        nonlocal offset
        pad = (-len(data)) % 4
        chunk = data + (b"\x00" * pad)
        start = offset
        bin_chunks.append(chunk)
        offset += len(chunk)
        return start, len(data)

    for idx, m in enumerate(mesh_entries):
        pos, nrm, tri = m["verts"], m["normals"], m["indices"]
        pos_off, pos_len = append_bytes(pos.tobytes())
        bv_pos = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": pos_off, "byteLength": pos_len, "target": 34962})

        nrm_off, nrm_len = append_bytes(nrm.tobytes())
        bv_nrm = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": nrm_off, "byteLength": nrm_len, "target": 34962})

        tri_off, tri_len = append_bytes(tri.tobytes())
        bv_tri = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": tri_off, "byteLength": tri_len, "target": 34963})

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": int(len(pos)),
            "type": "VEC3",
            "min": [float(x) for x in pos.min(axis=0)],
            "max": [float(x) for x in pos.max(axis=0)],
        })
        acc_nrm = len(accessors)
        accessors.append({"bufferView": bv_nrm, "componentType": 5126, "count": int(len(nrm)), "type": "VEC3"})

        attrs: dict[str, int] = {"POSITION": acc_pos, "NORMAL": acc_nrm}
        if m.get("uvs") is not None:
            uv = m["uvs"]
            uv_off, uv_len = append_bytes(uv.tobytes())
            bv_uv = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": uv_off, "byteLength": uv_len, "target": 34962})
            acc_uv = len(accessors)
            accessors.append({"bufferView": bv_uv, "componentType": 5126, "count": int(len(uv)), "type": "VEC2"})
            attrs["TEXCOORD_0"] = acc_uv

        acc_tri = len(accessors)
        accessors.append({"bufferView": bv_tri, "componentType": 5123, "count": int(tri.size), "type": "SCALAR"})

        meshes.append({
            "name": m["name"],
            "primitives": [{"attributes": attrs, "indices": acc_tri, "mode": 4}],
        })
        nodes.append({"name": m["name"], "mesh": idx})

    bin_blob = b"".join(bin_chunks)
    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "PRP Therapy Lab build_prp_anatomy_glb.py (BodyParts3D CC BY-SA 2.1 JP)",
            "copyright": "BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan",
        },
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * ((-len(json_bytes)) % 4)
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
    bin_hdr = struct.pack("<II", len(bin_blob), 0x004E4942)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + json_hdr + json_bytes + bin_hdr + bin_blob)


def v3(arr: np.ndarray) -> list[float]:
    return [round(float(x), 5) for x in arr]


def recompute_vertex_normals(verts: np.ndarray, indices: np.ndarray) -> np.ndarray:
    v0, v1, v2 = verts[indices[:, 0]], verts[indices[:, 1]], verts[indices[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    v_nrm = np.zeros_like(verts, dtype=np.float64)
    np.add.at(v_nrm, indices[:, 0], fn)
    np.add.at(v_nrm, indices[:, 1], fn)
    np.add.at(v_nrm, indices[:, 2], fn)
    lens = np.linalg.norm(v_nrm, axis=1, keepdims=True)
    lens[lens < 1e-12] = 1.0
    return (v_nrm / lens).astype(np.float32)


def build_supraspinatus_tear_variants(
    verts: np.ndarray,
    normals: np.ndarray,
    indices: np.ndarray,
) -> tuple[list[dict], list[float], list[float]]:
    """
    Assign anatomical UVs (u=0 medial fossa -> u=1 greater tuberosity insertion),
    carve a realistic recessed partial-thickness bursal-side rotator cuff tear crater,
    and extract aligned tear-bed + conformal healing-patch meshes.
    """
    x_min, x_max = float(verts[:, 0].min()), float(verts[:, 0].max())
    z_min, z_max = float(verts[:, 2].min()), float(verts[:, 2].max())
    u_coord = (x_max - verts[:, 0]) / max(1e-6, x_max - x_min)
    v_coord = (verts[:, 2] - z_min) / max(1e-6, z_max - z_min)
    uvs = np.stack([u_coord, v_coord], axis=1).astype(np.float32)

    # Locate superior-lateral critical zone bursal surface (just lateral to acromion tip, near greater tuberosity)
    cand_mask = (u_coord >= 0.78) & (u_coord <= 0.91) & (normals[:, 1] > 0.25)
    cand_pts = verts[cand_mask]
    cand_nrms = normals[cand_mask]
    if len(cand_pts) > 0:
        # Bias slightly toward central-anterior critical zone
        z_med = float(np.median(cand_pts[:, 2]))
        core_mask = np.abs(cand_pts[:, 2] - z_med) < 0.008
        tear_center = cand_pts[core_mask].mean(axis=0) if core_mask.any() else cand_pts.mean(axis=0)
        tear_normal = cand_nrms[core_mask].mean(axis=0) if core_mask.any() else cand_nrms.mean(axis=0)
    else:
        tear_center = np.array([-0.173, 1.340, 0.068], dtype=np.float64)
        tear_normal = np.array([-0.25, 0.94, 0.22], dtype=np.float64)

    tear_normal = tear_normal / (np.linalg.norm(tear_normal) + 1e-12)
    # Tangent axes along tendon (medial->lateral) and anteroposterior
    t_u = np.array([-1.0, 0.0, 0.0], dtype=np.float64)
    t_u = t_u - np.dot(t_u, tear_normal) * tear_normal
    t_u = t_u / (np.linalg.norm(t_u) + 1e-12)
    t_v = np.cross(tear_normal, t_u)
    t_v = t_v / (np.linalg.norm(t_v) + 1e-12)

    delta = verts.astype(np.float64) - tear_center[None, :]
    du = delta @ t_u
    dv = delta @ t_v
    dn = delta @ tear_normal
    r_ell = np.sqrt((du / 0.0085) ** 2 + (dv / 0.0058) ** 2)

    bursal_side = (dn > -0.0035) & ((normals.astype(np.float64) @ tear_normal) > 0.08)
    indent_mask = bursal_side & (r_ell < 1.0)

    torn_verts = verts.copy().astype(np.float64)
    depth = 0.0038 * np.power(0.5 * (1.0 + np.cos(np.pi * np.clip(r_ell[indent_mask], 0.0, 1.0))), 0.72)
    torn_verts[indent_mask] -= tear_normal[None, :] * depth[:, None]
    torn_verts_f32 = torn_verts.astype(np.float32)
    torn_normals = recompute_vertex_normals(torn_verts_f32, indices)

    # Extract crater triangles for tear bed & conformal healing patch
    tri_r = r_ell[indices].max(axis=1)
    tri_side = bursal_side[indices].all(axis=1)
    crater_face_mask = tri_side & (tri_r < 1.02)
    crater_tris = indices[crater_face_mask]

    entries: list[dict] = [
        {"name": "supraspinatus_r_torn", "verts": torn_verts_f32, "normals": torn_normals, "uvs": uvs, "indices": indices}
    ]

    if len(crater_tris) > 0:
        uniq, inv = np.unique(crater_tris.ravel(), return_inverse=True)
        sub_idx = inv.reshape(-1, 3).astype(np.uint16)
        sub_uv = uvs[uniq]

        bed_verts = (torn_verts[uniq] + tear_normal[None, :] * 0.00025).astype(np.float32)
        bed_nrms = recompute_vertex_normals(bed_verts, sub_idx)
        entries.append({"name": "supraspinatus_r_tear_bed", "verts": bed_verts, "normals": bed_nrms, "uvs": sub_uv, "indices": sub_idx})

        patch_verts = (verts[uniq].astype(np.float64) + normals[uniq].astype(np.float64) * 0.00022).astype(np.float32)
        patch_nrms = recompute_vertex_normals(patch_verts, sub_idx)
        entries.append({"name": "supraspinatus_r_heal_patch", "verts": patch_verts, "normals": patch_nrms, "uvs": sub_uv, "indices": sub_idx})

    print(f"  supraspinatus tear crater: {int(indent_mask.sum())} verts indented, {len(crater_tris)} bed tris, center={v3(tear_center)}")
    return entries, v3(tear_center), v3(tear_normal)


def compute_landmarks(raw: dict[str, np.ndarray], tear_center: list[float], tear_normal: list[float]) -> dict:
    scap = raw["scapula_r"].reshape(-1, 3)
    hum = raw["humerus_r"].reshape(-1, 3)
    pel_r = raw["pelvis_r"].reshape(-1, 3)
    pel_l = raw["pelvis_l"].reshape(-1, 3)
    sac = raw["sacrum"].reshape(-1, 3)
    l4 = raw["lumbar_l4"].reshape(-1, 3)
    l5 = raw["lumbar_l5"].reshape(-1, 3)
    fem = raw["femur_r"].reshape(-1, 3)
    pat = raw["patella_r"].reshape(-1, 3)
    tib = raw["tibia_r"].reshape(-1, 3)
    fib = raw["fibula_r"].reshape(-1, 3)
    tal = raw["talus_r"].reshape(-1, 3)
    calc = raw["calcaneus_r"].reshape(-1, 3)

    # 1. Ankle (ligament ATFL/CFL & tendon Achilles)
    # Distal fibula lateral malleolus & tibia plafond
    fib_bot = float(fib[:, 1].min())
    dist_fib = fib[fib[:, 1] < fib_bot + 0.032]
    lat_mal_tip = dist_fib[dist_fib[:, 1].argmin()].copy()
    # Anterior border of lateral malleolus (ATFL origin)
    mal_ant_cand = dist_fib[(dist_fib[:, 1] > fib_bot + 0.006) & (dist_fib[:, 1] < fib_bot + 0.018)]
    atfl_fib_origin = mal_ant_cand[mal_ant_cand[:, 2].argmax()].copy() if len(mal_ant_cand) else lat_mal_tip.copy()
    atfl_fib_origin[0] = min(float(atfl_fib_origin[0]), -0.104)

    # Talar neck lateral attachment (ATFL insertion, anterior to fibula Z ~ 0.078)
    tal_mid_y = 0.5 * (float(tal[:, 1].min()) + float(tal[:, 1].max()))
    tal_z_min, tal_z_max = float(tal[:, 2].min()), float(tal[:, 2].max())
    tal_neck_cand = tal[
        (tal[:, 1] > tal_mid_y - 0.005)
        & (tal[:, 1] < tal_mid_y + 0.009)
        & (tal[:, 2] > tal_z_min + 0.65 * (tal_z_max - tal_z_min))
        & (tal[:, 2] < tal_z_min + 0.85 * (tal_z_max - tal_z_min))
    ]
    atfl_tal_insert = tal_neck_cand[tal_neck_cand[:, 0].argmin()].copy() if len(tal_neck_cand) else tal[tal[:, 0].argmin()].copy()

    # Lateral calcaneal tubercle (CFL insertion, posterior-inferior to malleolus tip)
    calc_mid_y = 0.5 * (float(calc[:, 1].min()) + float(calc[:, 1].max()))
    calc_z_mid = float(np.median(calc[:, 2]))
    calc_lat_cand = calc[(calc[:, 1] > calc_mid_y - 0.005) & (calc[:, 1] < calc_mid_y + 0.012) & (calc[:, 2] < calc_z_mid - 0.006)]
    cfl_calc_insert = calc_lat_cand[calc_lat_cand[:, 0].argmin()].copy() if len(calc_lat_cand) else calc[calc[:, 0].argmin()].copy()

    # Achilles tendon insertion: posterior calcaneal tuberosity middle facet
    calc_post_z = float(calc[:, 2].min())
    calc_post_pts = calc[(calc[:, 2] < calc_post_z + 0.010) & (calc[:, 1] > calc_mid_y - 0.002)]
    achilles_insert = calc_post_pts.mean(axis=0)
    achilles_insert[1] = float(np.clip(achilles_insert[1], calc_mid_y + 0.002, float(calc[:, 1].max()) - 0.012))
    achilles_insert[2] = calc_post_z + 0.002

    # Achilles myotendinous junction (~18.5 cm superior to calcaneal insertion) & gastrocnemius origins
    tib_mtj_y = float(achilles_insert[1]) + 0.185
    tib_shaft = tib[(tib[:, 1] > tib_mtj_y - 0.02) & (tib[:, 1] < tib_mtj_y + 0.02)]
    achilles_prox = np.array([
        float(tib_shaft[:, 0].mean()),
        tib_mtj_y,
        float(tib_shaft[:, 2].min() - 0.024),
    ])

    fem_dist = fem[fem[:, 1] < float(fem[:, 1].min()) + 0.07]
    fem_dist_mid_x = float(fem_dist[:, 0].mean())
    fem_med_post = fem_dist[fem_dist[:, 0] > fem_dist_mid_x]
    fem_lat_post = fem_dist[fem_dist[:, 0] < fem_dist_mid_x]
    gastroc_med = fem_med_post[fem_med_post[:, 2].argmin()].copy()
    gastroc_lat = fem_lat_post[fem_lat_post[:, 2].argmin()].copy()

    # Plantar fascia calcaneal medial tubercle origin & forefoot arch targets
    calc_min_y = float(calc[:, 1].min())
    calc_plantar_cand = calc[(calc[:, 1] < calc_min_y + 0.008) & (calc[:, 2] < float(np.median(calc[:, 2])))]
    plantar_origin = calc_plantar_cand.mean(axis=0) if len(calc_plantar_cand) else calc[calc[:, 1].argmin()].copy()
    plantar_origin[1] = calc_min_y + 0.002
    plantar_origin[0] += 0.005  # medial tubercle bias
    plantar_distal_med = plantar_origin + np.array([0.014, 0.004, 0.115])
    plantar_distal_mid = plantar_origin + np.array([-0.004, 0.002, 0.118])
    plantar_distal_lat = plantar_origin + np.array([-0.020, 0.001, 0.110])

    ankle_center = np.array([
        float(np.median(tal[:, 0])),
        float(tal[:, 1].max() - 0.012),
        float(np.median(tal[:, 2])),
    ])

    # Complete Foot & Posterior Tibial / Morton's Neuroma Landmarks
    nav = raw["navicular_r"].reshape(-1, 3)
    mt1 = raw["mt1_r"].reshape(-1, 3)
    mt2 = raw["mt2_r"].reshape(-1, 3)
    mt3 = raw["mt3_r"].reshape(-1, 3)
    mt4 = raw["mt4_r"].reshape(-1, 3)
    mt5 = raw["mt5_r"].reshape(-1, 3)
    mt_all = np.vstack([mt1, mt2, mt3, mt4, mt5])

    foot_center = 0.5 * (calc.mean(axis=0) + mt_all.mean(axis=0))
    foot_center[1] = float(calc[:, 1].min() + 0.045)

    navicular_tuberosity = nav[nav[:, 0].argmax()].copy()
    tib_bot = float(tib[:, 1].min())
    dist_tib_med = tib[(tib[:, 1] < tib_bot + 0.025)]
    medial_mal_post = dist_tib_med[dist_tib_med[:, 0].argmax()].copy()
    medial_mal_post[2] -= 0.005

    ptt_mid = medial_mal_post.copy()
    ptt_mid[0] += 0.003
    ptt_mid[1] -= 0.008
    ptt_mid[2] -= 0.002

    tib_ptt_band = tib[(tib[:, 1] > tib_bot + 0.088) & (tib[:, 1] < tib_bot + 0.104)]
    ptt_prox = (
        tib_ptt_band[tib_ptt_band[:, 0].argmax()].copy()
        if len(tib_ptt_band)
        else medial_mal_post + np.array([0.0, 0.095, 0.0])
    )
    ptt_prox[0] += 0.002
    ptt_prox[2] -= 0.006

    mt3_head = mt3[mt3[:, 2] > float(mt3[:, 2].max()) - 0.009].mean(axis=0)
    mt4_head = mt4[mt4[:, 2] > float(mt4[:, 2].max()) - 0.009].mean(axis=0)
    morton_web_34 = 0.5 * (mt3_head + mt4_head)
    morton_web_34[1] -= 0.003
    forefoot_center = mt_all.mean(axis=0)

    # Wrist / Hand (De Quervain's Radial Styloid Tenosynovitis)
    rad = raw["radius_r"].reshape(-1, 3)
    uln = raw["ulna_r"].reshape(-1, 3)
    scaph = raw["scaphoid_r"].reshape(-1, 3)
    mc1 = raw["mc1_r"].reshape(-1, 3)

    distal_is_lower = float(mc1[:, 1].mean()) < float(rad[:, 1].mean())
    if distal_is_lower:
        rad_dist = rad[rad[:, 1] < float(rad[:, 1].min()) + 0.018]
        uln_dist = uln[uln[:, 1] < float(uln[:, 1].min()) + 0.018]
        prox_sign = 1.0
    else:
        rad_dist = rad[rad[:, 1] > float(rad[:, 1].max()) - 0.018]
        uln_dist = uln[uln[:, 1] > float(uln[:, 1].max()) - 0.018]
        prox_sign = -1.0

    rad_dist_center = rad_dist.mean(axis=0)
    uln_dist_center = uln_dist.mean(axis=0)
    radial_dir = rad_dist_center - uln_dist_center
    radial_dir[1] = 0.0
    radial_dir = radial_dir / (np.linalg.norm(radial_dir) + 1e-12)

    radial_styloid = rad_dist[(rad_dist @ radial_dir).argmax()].copy()
    mc1_base_idx = np.linalg.norm(mc1 - scaph.mean(axis=0), axis=1).argsort()[: max(6, len(mc1) // 6)]
    mc1_base = mc1[mc1_base_idx].mean(axis=0)
    apl_epb_dist = mc1_base + radial_dir * 0.0025

    styloid_y = float(radial_styloid[1])
    prox_band = rad[np.abs(rad[:, 1] - (styloid_y + prox_sign * 0.045)) < 0.008]
    apl_epb_prox = (
        prox_band[(prox_band @ radial_dir).argmax()].copy()
        if len(prox_band)
        else radial_styloid + np.array([0.0, prox_sign * 0.045, 0.0])
    )
    apl_epb_prox = apl_epb_prox + radial_dir * 0.0025

    wrist_center = 0.5 * (rad_dist_center + scaph.mean(axis=0))
    wrist_center[1] = 0.5 * (float(radial_styloid[1]) + float(mc1_base[1]))

    # 2. Knee (cartilage)
    fem_bot = float(np.percentile(fem[:, 1], 0.5))
    dist_fem = fem[fem[:, 1] < fem_bot + 0.035]
    tib_top = float(tib[:, 1].max())
    prox_tib = tib[tib[:, 1] > tib_top - 0.018]
    plat_mid_x = 0.5 * (float(prox_tib[:, 0].min()) + float(prox_tib[:, 0].max()))
    med_plat = prox_tib[prox_tib[:, 0] > plat_mid_x + 0.004]
    lat_plat = prox_tib[prox_tib[:, 0] < plat_mid_x - 0.004]

    knee_center = np.array([
        plat_mid_x,
        0.5 * (fem_bot + tib_top),
        float(np.median(prox_tib[:, 2])),
    ])
    med_plat_top_y = float(np.percentile(med_plat[:, 1], 82))
    lat_plat_top_y = float(np.percentile(lat_plat[:, 1], 82))
    med_plat_center = np.array([
        float(med_plat[:, 0].mean()),
        med_plat_top_y,
        float(np.median(med_plat[:, 2])),
    ])
    lat_plat_center = np.array([
        float(lat_plat[:, 0].mean()),
        lat_plat_top_y,
        float(np.median(lat_plat[:, 2])),
    ])
    med_rx = max(0.013, 0.48 * float(med_plat[:, 0].max() - med_plat[:, 0].min()))
    med_rz = max(0.017, 0.48 * float(med_plat[:, 2].max() - med_plat[:, 2].min()))
    lat_rx = max(0.013, 0.48 * float(lat_plat[:, 0].max() - lat_plat[:, 0].min()))
    lat_rz = max(0.016, 0.48 * float(lat_plat[:, 2].max() - lat_plat[:, 2].min()))

    pat_inf_pole = pat[pat[:, 1].argmin()].copy()
    tib_tub_cand = tib[(tib[:, 1] > tib_top - 0.07) & (tib[:, 1] < tib_top - 0.018)]
    tib_tuberosity = tib_tub_cand[tib_tub_cand[:, 2].argmax()].copy() if len(tib_tub_cand) else np.array([plat_mid_x, tib_top - 0.036, float(prox_tib[:, 2].max())])
    med_cond_pts = dist_fem[(dist_fem[:, 0] > plat_mid_x + 0.006) & (dist_fem[:, 1] < fem_bot + 0.012)]
    med_cond_lesion = np.array([
        float(med_cond_pts[:, 0].mean()),
        fem_bot + 0.002,
        float(np.median(med_cond_pts[:, 2]) + 0.004),
    ])

    # 3. Thigh / Rectus Femoris (muscle)
    # Right AIIS (anterior inferior iliac spine) on right hip bone: anterior edge below iliac crest
    pel_r_ant = pel_r[(pel_r[:, 2] > float(np.percentile(pel_r[:, 2], 78))) & (pel_r[:, 1] < float(np.percentile(pel_r[:, 1], 65))) & (pel_r[:, 1] > float(np.percentile(pel_r[:, 1], 32)))]
    aiis_pt = pel_r_ant[pel_r_ant[:, 2].argmax()].copy() if len(pel_r_ant) else pel_r[pel_r[:, 2].argmax()].copy()
    pat_top_pt = pat[pat[:, 1].argmax()].copy()
    pat_top_pt[2] -= 0.002
    thigh_center = 0.5 * (aiis_pt + pat_top_pt)

    # 4. Lumbar L4-L5-S1 (facet)
    # Compute vertebral body centers (anterior half of each vertebra)
    def body_center(pts: np.ndarray) -> np.ndarray:
        z_cut = float(np.percentile(pts[:, 2], 55))
        ant = pts[pts[:, 2] >= z_cut]
        return np.array([float(ant[:, 0].mean()), float(ant[:, 1].mean()), float(ant[:, 2].mean())])

    l4_body = body_center(l4)
    l5_body = body_center(l5)
    # Sacrum S1 upper endplate anterior body center
    sac_top_y = float(np.percentile(sac[:, 1], 92))
    sac_s1 = sac[(sac[:, 1] > sac_top_y - 0.025) & (sac[:, 2] > float(np.percentile(sac[:, 2], 55)))]
    s1_top = np.array([float(sac_s1[:, 0].mean()), float(sac_s1[:, 1].mean()), float(sac_s1[:, 2].mean())])

    disc_l4_l5 = 0.5 * (l4_body + l5_body)
    disc_l5_s1 = 0.5 * (l5_body + s1_top)

    # Right facet joint L4-L5 (Subject right is -X, posterior is -Z)
    l4_inf_r = l4[(l4[:, 0] < l4_body[0] - 0.012) & (l4[:, 2] < l4_body[2] - 0.016) & (l4[:, 1] < l4_body[1])]
    l5_sup_r = l5[(l5[:, 0] < l5_body[0] - 0.012) & (l5[:, 2] < l5_body[2] - 0.016) & (l5[:, 1] > l5_body[1] - 0.005)]
    if len(l4_inf_r) and len(l5_sup_r):
        facet_l4_l5_r = 0.5 * (l4_inf_r.mean(axis=0) + l5_sup_r.mean(axis=0))
    else:
        facet_l4_l5_r = np.array([l4_body[0] - 0.022, disc_l4_l5[1], disc_l4_l5[2] - 0.036])

    lumbar_center = np.array([l5_body[0], disc_l4_l5[1] - 0.012, l5_body[2] - 0.015])

    # 5. Pelvis & SI Joint (si_joint) — posterior right SI cleft between sacrum and right ilium PSIS
    pelvis_center = np.array([
        float(sac[:, 0].mean()),
        float(np.median(sac[:, 1])) + 0.015,
        float(np.median(sac[:, 2])),
    ])
    s_lat = sac[(sac[:, 0] < -0.032) & (sac[:, 2] < 0.045) & (sac[:, 1] > 0.83) & (sac[:, 1] < 0.91)]
    si_joint_cleft_r = np.array([
        float(s_lat[:, 0].min()) - 0.002,
        0.866,
        float(s_lat[:, 2].min()) + 0.004,
    ])
    p_psis = pel_r[(pel_r[:, 2] < 0.030) & (pel_r[:, 1] > 0.875) & (pel_r[:, 0] < -0.042)]
    psis_r = p_psis.mean(axis=0) if len(p_psis) else si_joint_cleft_r + np.array([-0.014, 0.022, -0.006])
    sac_crest_r = np.array([
        float(sac[:, 0].mean()) - 0.028,
        0.878,
        float(s_lat[:, 2].min()) + 0.002,
    ])

    # 6. Right Shoulder / Supraspinatus Rotator Cuff (MechanismScene)
    # Remember: Subject Right is -X, Medial is +X, Superior is +Y, Anterior is +Z
    scap_top_y = float(np.percentile(scap[:, 1], 92))
    scap_med_cand = scap[(scap[:, 0] > float(np.percentile(scap[:, 0], 72))) & (scap[:, 1] > float(np.percentile(scap[:, 1], 68)))]
    supraspinous_medial = np.array([
        float(scap_med_cand[:, 0].mean()),
        float(np.percentile(scap_med_cand[:, 1], 60)),
        float(np.median(scap_med_cand[:, 2])) + 0.005,
    ])
    hum_top_y = float(hum[:, 1].max())
    hum_head_pts = hum[hum[:, 1] > hum_top_y - 0.042]
    humeral_head_apex = np.array([
        float(np.median(hum_head_pts[:, 0])),
        hum_top_y + 0.002,
        float(np.median(hum_head_pts[:, 2])),
    ])
    # Greater tuberosity superior facet: lateral (-X) aspect of proximal humerus just below apex
    gt_cand = hum_head_pts[(hum_head_pts[:, 0] < float(np.percentile(hum_head_pts[:, 0], 22))) & (hum_head_pts[:, 1] < hum_top_y - 0.004)]
    greater_tuberosity = gt_cand.mean(axis=0) if len(gt_cand) else humeral_head_apex + np.array([-0.022, -0.012, 0.004])
    greater_tuberosity[0] = min(float(greater_tuberosity[0]), float(humeral_head_apex[0]) - 0.018)

    # Supraspinatus MTJ: just medial to humeral head & inferior to acromion
    supraspinous_mtj = np.array([
        float(humeral_head_apex[0]) + 0.032,
        float(humeral_head_apex[1]) + 0.006,
        float(humeral_head_apex[2]) - 0.002,
    ])
    shoulder_center = np.array([
        float(humeral_head_apex[0]) + 0.015,
        float(humeral_head_apex[1]) - 0.012,
        float(humeral_head_apex[2]),
    ])

    print("\n--- Anatomical Alignment Sanity Check (meters, Three.js Y-up) ---")
    print(f"Shoulder center: {v3(shoulder_center)} | Med: {v3(supraspinous_medial)} -> MTJ: {v3(supraspinous_mtj)} -> GT: {v3(greater_tuberosity)}")
    print(f"Knee plateau true Y: med={med_plat_top_y:.5f}, lat={lat_plat_top_y:.5f}")
    print(f"L4 body: {v3(l4_body)} | L5 body: {v3(l5_body)} | S1 top: {v3(s1_top)}")
    print(f"Right L4-L5 facet capsule: {v3(facet_l4_l5_r)}")
    print(f"ATFL: fib={v3(atfl_fib_origin)} -> tal={v3(atfl_tal_insert)} (len={np.linalg.norm(atfl_tal_insert-atfl_fib_origin)*1000:.1f}mm)")
    print(f"Achilles: prox={v3(achilles_prox)} -> calc={v3(achilles_insert)}")
    print(f"Rectus Femoris: AIIS={v3(aiis_pt)} -> Patella={v3(pat_top_pt)}")
    print(f"SI Joint Right cleft={v3(si_joint_cleft_r)} | PSIS_R={v3(psis_r)}")
    print(f"Foot center={v3(foot_center)} | Navicular={v3(navicular_tuberosity)} | Morton 3-4={v3(morton_web_34)}")
    print(f"Wrist center={v3(wrist_center)} | Radial styloid={v3(radial_styloid)} | Radial dir={v3(radial_dir)}")

    return {
        "ankle": {
            "center": v3(ankle_center),
            "atflOrigin": v3(atfl_fib_origin),
            "atflInsert": v3(atfl_tal_insert),
            "cflOrigin": v3(lat_mal_tip),
            "cflInsert": v3(cfl_calc_insert),
            "achillesProx": v3(achilles_prox),
            "achillesInsert": v3(achilles_insert),
            "gastrocMedOrigin": v3(gastroc_med),
            "gastrocLatOrigin": v3(gastroc_lat),
            "calcaneusPlantarOrigin": v3(plantar_origin),
            "plantarDistalMed": v3(plantar_distal_med),
            "plantarDistalMid": v3(plantar_distal_mid),
            "plantarDistalLat": v3(plantar_distal_lat),
            "footCenter": v3(foot_center),
            "navicularTuberosity": v3(navicular_tuberosity),
            "medialMalleolusPost": v3(medial_mal_post),
            "pttProx": v3(ptt_prox),
            "pttMid": v3(ptt_mid),
            "metatarsal3Head": v3(mt3_head),
            "metatarsal4Head": v3(mt4_head),
            "mortonWeb34": v3(morton_web_34),
            "forefootCenter": v3(forefoot_center),
        },
        "wrist": {
            "center": v3(wrist_center),
            "radialStyloid": v3(radial_styloid),
            "aplEpbProx": v3(apl_epb_prox),
            "aplEpbDist": v3(apl_epb_dist),
            "radialDir": v3(radial_dir),
        },
        "knee": {
            "center": v3(knee_center),
            "medPlateauCenter": v3(med_plat_center),
            "latPlateauCenter": v3(lat_plat_center),
            "medRx": round(med_rx, 5),
            "medRz": round(med_rz, 5),
            "latRx": round(lat_rx, 5),
            "latRz": round(lat_rz, 5),
            "medCondyleLesion": v3(med_cond_lesion),
            "patellaInferiorPole": v3(pat_inf_pole),
            "tibialTuberosity": v3(tib_tuberosity),
        },
        "thigh": {
            "center": v3(thigh_center),
            "aiisOrigin": v3(aiis_pt),
            "patellaInsert": v3(pat_top_pt),
        },
        "lumbar": {
            "center": v3(lumbar_center),
            "l4Body": v3(l4_body),
            "l5Body": v3(l5_body),
            "s1Top": v3(s1_top),
            "discL4L5": v3(disc_l4_l5),
            "discL5S1": v3(disc_l5_s1),
            "facetRightL4L5": v3(facet_l4_l5_r),
        },
        "sacroiliac": {
            "center": v3(pelvis_center),
            "cleftRight": v3(si_joint_cleft_r),
            "psisRight": v3(psis_r),
            "sacralCrestRight": v3(sac_crest_r),
        },
        "shoulder": {
            "center": v3(shoulder_center),
            "supraspinousMedial": v3(supraspinous_medial),
            "supraspinousMtj": v3(supraspinous_mtj),
            "humeralHeadApex": v3(humeral_head_apex),
            "greaterTuberosity": v3(greater_tuberosity),
            "tearCenter": tear_center,
            "tearNormal": tear_normal,
        },
    }


def build_grouped_mesh(
    group_name: str,
    subparts: list[dict],
    raw_meshes: dict[str, np.ndarray],
) -> dict:
    all_verts: list[np.ndarray] = []
    all_nrms: list[np.ndarray] = []
    all_idx: list[np.ndarray] = []
    vert_offset = 0

    for sub in subparts:
        raw_bytes = ensure_stl(sub["fma"])
        tris = parse_binary_stl(raw_bytes)
        raw_meshes[sub["name"]] = tris
        verts, normals, indices = weld_and_decimate(tris, sub["target_tris"])
        all_verts.append(verts)
        all_nrms.append(normals)
        all_idx.append(indices.astype(np.uint32) + vert_offset)
        vert_offset += len(verts)

    assert vert_offset < 65535, f"{group_name} vertex count {vert_offset} exceeds uint16 limit"
    merged_verts = np.vstack(all_verts).astype(np.float32)
    merged_nrms = np.vstack(all_nrms).astype(np.float32)
    merged_idx = np.vstack(all_idx).astype(np.uint16)
    print(f"  {group_name:14s}: {len(merged_idx):5d} tris ({vert_offset} verts across {len(subparts)} bones)")
    return {"name": group_name, "verts": merged_verts, "normals": merged_nrms, "indices": merged_idx}


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    LANDMARKS_TS.parent.mkdir(parents=True, exist_ok=True)

    raw_meshes: dict[str, np.ndarray] = {}
    built_meshes: dict[str, tuple[np.ndarray, np.ndarray, np.ndarray]] = {}
    mesh_entries: list[dict] = []
    total_tris = 0

    tear_center_out = [0.0, 0.0, 0.0]
    tear_normal_out = [0.0, 1.0, 0.0]

    for part in PARTS:
        raw_bytes = ensure_stl(part["fma"])
        tris = parse_binary_stl(raw_bytes)
        raw_meshes[part["name"]] = tris
        verts, normals, indices = weld_and_decimate(tris, part["target_tris"])
        built_meshes[part["name"]] = (verts, normals, indices)
        print(f"  {part['name']:14s}: {len(indices):5d} tris")
        if part["name"] == "supraspinatus_r":
            supra_entries, tear_center_out, tear_normal_out = build_supraspinatus_tear_variants(verts, normals, indices)
            for se in supra_entries:
                total_tris += len(se["indices"])
                mesh_entries.append(se)
        else:
            total_tris += len(indices)
            mesh_entries.append({"name": part["name"], "verts": verts, "normals": normals, "indices": indices})

    foot_group = build_grouped_mesh("foot_distal_r", FOOT_DISTAL_PARTS, raw_meshes)
    total_tris += len(foot_group["indices"])
    mesh_entries.append(foot_group)

    wrist_group = build_grouped_mesh("wrist_hand_r", WRIST_HAND_PARTS, raw_meshes)
    total_tris += len(wrist_group["indices"])
    mesh_entries.append(wrist_group)

    # Extract hyaline cartilage shells on right femur condyles and tibial plateau
    fv, fn_v, fi = built_meshes["femur_r"]
    v0, v1, v2 = fv[fi[:, 0]], fv[fi[:, 1]], fv[fi[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    fn = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12)
    fc = (v0 + v1 + v2) / 3.0
    fem_bot = float(np.percentile(fv[:, 1], 0.5))
    dist = fv[fv[:, 1] < fem_bot + 0.036]
    x_mid = 0.5 * (float(dist[:, 0].min()) + float(dist[:, 0].max()))
    z_mid = float(np.median(dist[:, 2]))
    condyle_mask = (
        (fc[:, 1] < fem_bot + 0.021)
        & (fn[:, 1] < 0.12)
        & (np.abs(fn[:, 0]) < 0.58)
        & ~((np.abs(fc[:, 0] - x_mid) < 0.009) & (fc[:, 2] < z_mid + 0.004))
    )
    fem_shell = extract_cartilage_shell(fv, fn_v, fi, condyle_mask, 0.0028)
    if fem_shell is not None:
        sv, sn, si = fem_shell
        total_tris += len(si)
        print(f"  cartilage_femur_r : {len(si):5d} tris (shell)")
        mesh_entries.append({"name": "cartilage_femur_r", "verts": sv, "normals": sn, "indices": si})

    tv, tn_v, ti = built_meshes["tibia_r"]
    tv0, tv1, tv2 = tv[ti[:, 0]], tv[ti[:, 1]], tv[ti[:, 2]]
    tfn = np.cross(tv1 - tv0, tv2 - tv0)
    tfn = tfn / (np.linalg.norm(tfn, axis=1, keepdims=True) + 1e-12)
    tfc = (tv0 + tv1 + tv2) / 3.0
    tib_top = float(tv[:, 1].max())
    prox = tv[tv[:, 1] > tib_top - 0.014]
    plat_mid_x = 0.5 * (float(prox[:, 0].min()) + float(prox[:, 0].max()))
    tib_mask = (tfc[:, 1] > tib_top - 0.010) & (tfn[:, 1] > 0.68) & (np.abs(tfc[:, 0] - plat_mid_x) > 0.005)
    tib_shell = extract_cartilage_shell(tv, tn_v, ti, tib_mask, 0.0022)
    if tib_shell is not None:
        sv, sn, si = tib_shell
        total_tris += len(si)
        print(f"  cartilage_tibia_r : {len(si):5d} tris (shell)")
        mesh_entries.append({"name": "cartilage_tibia_r", "verts": sv, "normals": sn, "indices": si})

    glb_path = MODELS_DIR / "prp-anatomy.glb"
    build_glb(mesh_entries, glb_path)
    print(f"\nWrote {glb_path} ({glb_path.stat().st_size / 1024:.1f} KB, {total_tris} total tris)")

    landmarks = compute_landmarks(raw_meshes, tear_center_out, tear_normal_out)
    ts_content = (
        "// Auto-generated by scripts/build_prp_anatomy_glb.py from BodyParts3D CT meshes.\n"
        "// Three.js Y-up meters (+X subject left, -X subject right, +Y superior, +Z anterior).\n\n"
        "export type Vec3Tuple = [number, number, number];\n\n"
        f"export const PRP_ANATOMY_LANDMARKS = {json.dumps(landmarks, indent=2)} as const;\n"
    )
    LANDMARKS_TS.write_text(ts_content, encoding="utf-8")
    print(f"Wrote {LANDMARKS_TS}")

    attr_md = """# Anatomical 3D Bone Model Attribution

`prp-anatomy.glb` (pelvis, sacrum, lumbar L4–L5, right shoulder, right wrist/hand bones, right lower limb & complete right foot/ankle bones) is derived from **BodyParts3D** (© The Database Center for Life Science, licensed under **CC Attribution-Share Alike 2.1 Japan**).

- Original dataset: [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html), release 3.0.
- Citation: Mitsuhashi N et al., *Nucleic Acids Res.* 2009;37:D782–D785. DOI: `10.1093/nar/gkn613`.
"""
    (MODELS_DIR / "ATTRIBUTION.md").write_text(attr_md, encoding="utf-8")


if __name__ == "__main__":
    main()
