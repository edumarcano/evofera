#!/usr/bin/env python3
"""
Evofera Multi-Epoch Equal Earth (EPSG:8857) Paleomap Asset Builder

Generates pre-projected EPSG:8857 XYZ WebP tiles and GeoJSON vector overlays for
curated internally consistent PALEOMAP snapshots (CC BY 4.0):
  - maastrichtian-70ma: Map17 (70 Ma / ~69 Ma Maastrichtian) + 70Ma_CS_v7 / 70Ma_CM_v7
  - late-jurassic-150ma: Map33 (150 Ma Late Jurassic) + 150Ma_CS_v7 / 150Ma_CM_v7
  - late-triassic-230ma: Map46 (230 Ma Late Triassic Carnian) + 230Ma_CS_v7 / 230Ma_CM_v7
"""

from __future__ import annotations

import argparse
import contextlib
import io
import json
import math
import urllib.request
import zipfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pyproj
import shapefile
from PIL import Image, ImageDraw
from shapely.geometry import LineString, MultiPolygon, Polygon, box, mapping, shape
from shapely.ops import transform as shapely_transform

PALEODEM_URL = (
    "https://zenodo.org/api/records/5460860/files/"
    "Scotese_Wright_2018_Maps_1-88_6minX6min_PaleoDEMS_nc.zip/content"
)
COASTLINES_URL = (
    "https://zenodo.org/api/records/4017820/files/PaleoCoastlines_v7.zip/content"
)
EQEARTH_PROJ4 = "+proj=eqearth +lon_0=0 +x_0=0 +y_0=0 +R=6371008.7714 +units=m +no_defs +type=crs"


@dataclass(frozen=True)
class SnapshotSpec:
    snapshot_id: str
    age_ma: int
    dem_entry: str
    cs_prefix: str
    cm_prefix: str
    region_slug: str
    region_name: str
    corridor_pts: tuple[tuple[float, float], ...]
    corridor_buffer_deg: float
    marker_lonlat: tuple[float, float]


SNAPSHOT_SPECS: dict[str, SnapshotSpec] = {
    "maastrichtian-70ma": SnapshotSpec(
        snapshot_id="maastrichtian-70ma",
        age_ma=70,
        dem_entry="Scotese_Wright_2018_Maps_1-88_6minX6min_PaleoDEMS_nc/Map17_PALEOMAP_6min_Late_Cretaceous_70Ma.nc",
        cs_prefix="CS/70Ma_CS_v7",
        cm_prefix="CM/70Ma_CM_v7",
        region_slug="western-north-america",
        region_name="Western North America (Laramidia)",
        corridor_pts=((-86.0, 39.5), (-88.5, 45.0), (-91.5, 51.0), (-96.0, 56.5), (-102.0, 60.5)),
        corridor_buffer_deg=11.5,
        marker_lonlat=(-84.0, 51.0),
    ),
    "late-jurassic-150ma": SnapshotSpec(
        snapshot_id="late-jurassic-150ma",
        age_ma=150,
        dem_entry="Scotese_Wright_2018_Maps_1-88_6minX6min_PaleoDEMS_nc/Map33_PALEOMAP_6min_Late_Jurassic_150Ma.nc",
        cs_prefix="CS/150Ma_CS_v7",
        cm_prefix="CM/150Ma_CM_v7",
        region_slug="morrison-basin",
        region_name="Morrison Floodplains (North America)",
        corridor_pts=((-56.0, 31.5), (-53.5, 36.5), (-52.0, 41.0), (-55.0, 44.0)),
        corridor_buffer_deg=9.0,
        marker_lonlat=(-53.5, 37.5),
    ),
    "late-triassic-230ma": SnapshotSpec(
        snapshot_id="late-triassic-230ma",
        age_ma=230,
        dem_entry="Scotese_Wright_2018_Maps_1-88_6minX6min_PaleoDEMS_nc/Map46_PALEOMAP_6min_Late_Triassic_230Ma.nc",
        cs_prefix="CS/230Ma_CS_v7",
        cm_prefix="CM/230Ma_CM_v7",
        region_slug="ischigualasto-basin",
        region_name="Ischigualasto Rift Basin (SW Gondwana)",
        corridor_pts=((-39.0, -49.5), (-36.5, -46.5), (-34.5, -43.0)),
        corridor_buffer_deg=8.5,
        marker_lonlat=(-36.2, -46.5),
    ),
}


def ensure_file(path: Path, url: str) -> Path:
    if path.exists() and path.stat().st_size > 0:
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {url} -> {path} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "Evofera-Paleomap-Builder/0.1"})
    with urllib.request.urlopen(req, timeout=300) as resp, open(path, "wb") as out:
        while chunk := resp.read(1024 * 1024):
            out.write(chunk)
    return path


def load_shapefile_geoms(zip_path: Path, prefix: str) -> list[Polygon | MultiPolygon]:
    with zipfile.ZipFile(zip_path) as zf:
        sf = shapefile.Reader(
            shp=io.BytesIO(zf.read(f"{prefix}.shp")),
            shx=io.BytesIO(zf.read(f"{prefix}.shx")),
            dbf=io.BytesIO(zf.read(f"{prefix}.dbf")),
        )
        geoms: list[Polygon | MultiPolygon] = []
        for sr in sf.iterShapeRecords():
            g = shape(sr.shape.__geo_interface__)
            if not g.is_valid:
                g = g.buffer(0)
            if not g.is_empty:
                geoms.append(g)
        return geoms


def split_antimeridian_ring(coords: list[tuple[float, float]]) -> list[list[tuple[float, float]]]:
    """Break a coordinate ring into contiguous segments that do not jump across +-180 lon or pole edges."""
    segments: list[list[tuple[float, float]]] = []
    current: list[tuple[float, float]] = []
    for i in range(len(coords) - 1):
        lon0, lat0 = coords[i]
        lon1, lat1 = coords[i + 1]
        on_antimeridian_edge = abs(lon0) >= 179.75 and abs(lon1) >= 179.75
        on_pole_edge = abs(lat0) >= 89.4 and abs(lat1) >= 89.4
        jumps_wrap = abs(lon1 - lon0) > 120.0
        if on_antimeridian_edge or on_pole_edge or jumps_wrap:
            if len(current) >= 2:
                segments.append(current)
            current = []
            continue
        if not current:
            current.append((lon0, lat0))
        current.append((lon1, lat1))
    if len(current) >= 2:
        segments.append(current)
    return segments


def densify_segment(coords: list[tuple[float, float]], max_step_deg: float = 1.0) -> list[tuple[float, float]]:
    if len(coords) < 2:
        return coords
    out = [coords[0]]
    for lon1, lat1 in coords[1:]:
        lon0, lat0 = out[-1]
        dist = math.hypot(lon1 - lon0, lat1 - lat0)
        if dist > max_step_deg:
            steps = int(math.ceil(dist / max_step_deg))
            for k in range(1, steps):
                t = k / steps
                out.append((lon0 + (lon1 - lon0) * t, lat0 + (lat1 - lat0) * t))
        out.append((lon1, lat1))
    return out


def project_ring_to_px(
    coords: list[tuple[float, float]],
    tr_fwd: pyproj.Transformer,
    x_max: float,
    half_h_m: float,
    width: int,
    height: int,
) -> list[tuple[float, float]]:
    pts: list[tuple[float, float]] = []
    for lo, la in coords:
        lo_c = max(-179.92, min(179.92, lo))
        la_c = max(-89.85, min(89.85, la))
        x, y = tr_fwd.transform(lo_c, la_c)
        px = (x + x_max) / (2.0 * x_max) * (width - 1)
        py = (half_h_m - y) / (2.0 * half_h_m) * (height - 1)
        pts.append((px, py))
    return pts


def rasterize_geoms_eqearth(
    geoms: list[Polygon | MultiPolygon],
    tr_fwd: pyproj.Transformer,
    x_max: float,
    half_h_m: float,
    width: int,
    height: int,
) -> np.ndarray:
    img = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(img)

    def draw_poly(poly: Polygon) -> None:
        ext = project_ring_to_px(
            densify_segment(list(poly.exterior.coords), 1.5),
            tr_fwd,
            x_max,
            half_h_m,
            width,
            height,
        )
        if len(ext) >= 3:
            draw.polygon(ext, fill=255)
        for interior in poly.interiors:
            hole = project_ring_to_px(
                densify_segment(list(interior.coords), 1.5),
                tr_fwd,
                x_max,
                half_h_m,
                width,
                height,
            )
            if len(hole) >= 3:
                draw.polygon(hole, fill=0)

    clip_box = box(-179.9, -89.85, 179.9, 89.85)
    for g in geoms:
        clipped = g.intersection(clip_box)
        if clipped.is_empty:
            continue
        if clipped.geom_type == "Polygon":
            draw_poly(clipped)
        elif clipped.geom_type in ("MultiPolygon", "GeometryCollection"):
            for sub in clipped.geoms:
                if sub.geom_type == "Polygon":
                    draw_poly(sub)

    return np.array(img, dtype=np.uint8) > 127


def build_overlay_geojson(
    spec: SnapshotSpec,
    cs_geoms: list[Polygon | MultiPolygon],
    cm_geoms: list[Polygon | MultiPolygon],
    tr_fwd: pyproj.Transformer,
    x_max: float,
    half_h_m: float,
) -> dict:
    features: list[dict] = []

    def add_line_layer(geoms: list[Polygon | MultiPolygon], layer_name: str, tol_deg: float) -> None:
        lines_eq: list[list[list[float]]] = []
        for g in geoms:
            gs = g.simplify(tol_deg, preserve_topology=True)
            polys = [gs] if gs.geom_type == "Polygon" else list(getattr(gs, "geoms", []))
            for poly in polys:
                if poly.geom_type != "Polygon":
                    continue
                rings = [list(poly.exterior.coords)] + [list(r.coords) for r in poly.interiors]
                for ring in rings:
                    for seg in split_antimeridian_ring(ring):
                        seg_d = densify_segment(seg, 1.5)
                        proj_pts = []
                        for lo, la in seg_d:
                            x, y = tr_fwd.transform(max(-179.9, min(179.9, lo)), max(-89.8, min(89.8, la)))
                            proj_pts.append([round(x, 1), round(y, 1)])
                        if len(proj_pts) >= 2:
                            lines_eq.append(proj_pts)
        features.append(
            {
                "type": "Feature",
                "properties": {"layer": layer_name},
                "geometry": {"type": "MultiLineString", "coordinates": lines_eq},
            }
        )

    add_line_layer(cs_geoms, "coastline", 0.08)
    add_line_layer(cm_geoms, "continental_margin", 0.14)

    grat_lines: list[list[list[float]]] = []
    for lon in range(-150, 180, 30):
        pts = [list(map(lambda v: round(v, 1), tr_fwd.transform(lon, lat))) for lat in range(-88, 90, 2)]
        grat_lines.append(pts)
    for lat in range(-60, 90, 30):
        pts = [list(map(lambda v: round(v, 1), tr_fwd.transform(lon, lat))) for lon in range(-179, 180, 2)]
        grat_lines.append(pts)
    features.append(
        {
            "type": "Feature",
            "properties": {"layer": "graticule"},
            "geometry": {"type": "MultiLineString", "coordinates": grat_lines},
        }
    )

    rim_pts: list[list[float]] = []
    for lat in range(-89, 90, 1):
        x, y = tr_fwd.transform(179.95, lat)
        rim_pts.append([round(x, 1), round(y, 1)])
    for lon in range(179, -180, -2):
        x, y = tr_fwd.transform(lon, 89.9)
        rim_pts.append([round(x, 1), round(y, 1)])
    for lat in range(89, -90, -1):
        x, y = tr_fwd.transform(-179.95, lat)
        rim_pts.append([round(x, 1), round(y, 1)])
    for lon in range(-179, 180, 2):
        x, y = tr_fwd.transform(lon, -89.9)
        rim_pts.append([round(x, 1), round(y, 1)])
    rim_pts.append(rim_pts[0])
    features.append(
        {
            "type": "Feature",
            "properties": {"layer": "sphere_rim"},
            "geometry": {"type": "Polygon", "coordinates": [rim_pts]},
        }
    )

    corridor_spine = LineString(list(spec.corridor_pts))
    region_env = corridor_spine.buffer(spec.corridor_buffer_deg, quad_segs=16).simplify(0.4, preserve_topology=True)
    parts = []
    for g in cs_geoms:
        inter = g.intersection(region_env)
        if not inter.is_empty and inter.area > 5.0:
            parts.append(inter)
    if parts:
        region_ll = parts[0]
        for p in parts[1:]:
            region_ll = region_ll.union(p)
        if region_ll.geom_type == "MultiPolygon":
            region_ll = max(region_ll.geoms, key=lambda p: p.area)
        region_ll = region_ll.buffer(0.6, quad_segs=8).buffer(-0.6, quad_segs=8)
        region_ll = region_ll.simplify(0.22, preserve_topology=True).segmentize(1.5)
        region_eq = shapely_transform(lambda x, y: tr_fwd.transform(x, y), region_ll)
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "layer": "region_highlight",
                    "slug": spec.region_slug,
                    "name": spec.region_name,
                },
                "geometry": mapping(region_eq),
            }
        )

    return {
        "type": "FeatureCollection",
        "name": f"evofera-{spec.snapshot_id}-overlays",
        "crs_note": "Pre-projected in EPSG:8857 (Equal Earth Greenwich, spherical R=6371008.7714m)",
        "bounds_eqearth": [-round(x_max, 3), -round(half_h_m, 3), round(x_max, 3), round(half_h_m, 3)],
        "features": features,
    }


def render_master_raster(
    spec: SnapshotSpec,
    z_grid: np.ndarray,
    cs_geoms: list[Polygon | MultiPolygon],
    cm_geoms: list[Polygon | MultiPolygon],
    tr_fwd: pyproj.Transformer,
    tr_inv: pyproj.Transformer,
    x_max: float,
    half_h_m: float,
    width: int = 8192,
    height: int = 4096,
) -> Image.Image:
    from scipy.ndimage import binary_dilation, gaussian_filter, map_coordinates

    print(f"Rendering {width}x{height} Equal Earth relief for {spec.snapshot_id} ({spec.age_ma} Ma)...")
    z_deep_smooth = gaussian_filter(z_grid, sigma=5.5)
    deep_weight = np.clip((-2100.0 - z_grid) / 1600.0, 0.0, 1.0)
    z_clean = z_grid * (1.0 - deep_weight) + z_deep_smooth * deep_weight

    land_eq = rasterize_geoms_eqearth(cs_geoms, tr_fwd, x_max, half_h_m, width, height)
    shelf_eq = rasterize_geoms_eqearth(cm_geoms, tr_fwd, x_max, half_h_m, width, height)

    out_rgba = np.zeros((height, width, 4), dtype=np.uint8)
    xs = np.linspace(-x_max, x_max, width, dtype=np.float64)

    ocean_stops = np.array([-7500, -4500, -2600, -1400, -400, -120, -10], dtype=np.float32)
    ocean_cols = np.array(
        [
            [6, 23, 25],
            [10, 33, 36],
            [15, 48, 51],
            [22, 71, 73],
            [32, 98, 97],
            [45, 126, 121],
            [60, 147, 137],
        ],
        dtype=np.float32,
    )
    land_stops = np.array([0, 110, 420, 1050, 2100, 3600, 5800], dtype=np.float32)
    land_cols = np.array(
        [
            [50, 94, 67],
            [67, 109, 72],
            [93, 118, 76],
            [130, 116, 78],
            [157, 134, 95],
            [184, 163, 131],
            [214, 203, 182],
        ],
        dtype=np.float32,
    )

    band_h = 512
    pad = 2
    az, alt = np.radians(315.0), np.radians(40.0)
    pixel_m = (2.0 * x_max) / width

    for y0 in range(0, height, band_h):
        y1 = min(height, y0 + band_h)
        yp0 = max(0, y0 - pad)
        yp1 = min(height, y1 + pad)
        ys = np.linspace(half_h_m - yp0 * pixel_m, half_h_m - (yp1 - 1) * pixel_m, yp1 - yp0, dtype=np.float64)
        X, Y = np.meshgrid(xs, ys)

        lon, lat = tr_inv.transform(X, Y)
        X_rt, Y_rt = tr_fwd.transform(lon, lat)
        inside = np.isfinite(lon) & np.isfinite(lat) & (np.abs(X - X_rt) < 2500.0) & (np.abs(Y - Y_rt) < 2500.0)

        rows = (90.0 - np.clip(lat, -90.0, 90.0)) * 10.0
        cols = (np.clip(lon, -180.0, 180.0) + 180.0) * 10.0
        z_b = map_coordinates(z_clean, [rows, cols], order=3, mode="nearest").astype(np.float32)

        land_b = land_eq[yp0:yp1, :]
        shelf_b = shelf_eq[yp0:yp1, :]
        z_adj = np.where(land_b, np.maximum(z_b, 18.0), np.where(z_b >= -40.0, -75.0, z_b))

        gy, gx = np.gradient(z_adj, pixel_m * 2.2, pixel_m * 2.2)
        slope = np.arctan(np.hypot(gx, gy) * 1.45)
        aspect = np.arctan2(-gx, gy)
        shade = np.clip(
            np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect),
            0.30,
            1.15,
        )

        s0 = y0 - yp0
        s1 = s0 + (y1 - y0)
        z_core = z_adj[s0:s1, :]
        land_core = land_b[s0:s1, :]
        shelf_core = shelf_b[s0:s1, :]
        shade_core = shade[s0:s1, :]
        inside_core = inside[s0:s1, :]

        ocean_rgb = np.stack([np.interp(z_core, ocean_stops, ocean_cols[:, c]) for c in range(3)], axis=-1)
        land_rgb = np.stack([np.interp(z_core, land_stops, land_cols[:, c]) for c in range(3)], axis=-1)

        shallow_boost = np.where((~land_core) & shelf_core & (z_core < -120.0), 1.12, 1.0)
        ocean_rgb = np.clip(ocean_rgb * shallow_boost[..., None] * (0.89 + 0.14 * shade_core[..., None]), 0, 255)
        land_rgb = np.clip(land_rgb * (0.64 + 0.48 * shade_core[..., None]), 0, 255)

        rgb = np.where(land_core[..., None], land_rgb, ocean_rgb).astype(np.uint8)
        edge = binary_dilation(land_core, iterations=1) & (~land_core)
        rgb[edge] = np.clip(rgb[edge].astype(np.float32) * 0.65 + np.array([204, 182, 130]) * 0.35, 0, 255).astype(
            np.uint8
        )

        out_rgba[y0:y1, :, :3] = rgb
        out_rgba[y0:y1, :, 3] = np.where(inside_core, 255, 0).astype(np.uint8)

    return Image.fromarray(out_rgba, "RGBA")


def write_xyz_tiles(master: Image.Image, out_dir: Path, max_zoom: int = 4, tile_size: int = 256) -> dict:
    total_tiles = 0
    total_bytes = 0
    current = master
    for z in range(max_zoom, -1, -1):
        nx = 2 * (2 ** z)
        ny = 2 ** z
        expected_w, expected_h = nx * tile_size, ny * tile_size
        if current.size != (expected_w, expected_h):
            current = current.resize((expected_w, expected_h), Image.Resampling.LANCZOS)
        z_dir = out_dir / str(z)
        for tx in range(nx):
            x_dir = z_dir / str(tx)
            x_dir.mkdir(parents=True, exist_ok=True)
            for ty in range(ny):
                box_px = (tx * tile_size, ty * tile_size, (tx + 1) * tile_size, (ty + 1) * tile_size)
                tile = current.crop(box_px)
                out_file = x_dir / f"{ty}.webp"
                tile.save(out_file, "WEBP", quality=86, method=4)
                total_tiles += 1
                total_bytes += out_file.stat().st_size
        print(f"  Zoom {z}: {nx}x{ny} tiles ({expected_w}x{expected_h}px)")
    return {"maxZoom": max_zoom, "tileSize": tile_size, "totalTiles": total_tiles, "totalBytes": total_bytes}


def build_snapshot(spec: SnapshotSpec, cache_dir: Path, tiles_root: Path, out_data: Path, overlays_only: bool) -> None:
    import netCDF4

    dem_zip = ensure_file(cache_dir / "paleodem_6min.zip", PALEODEM_URL)
    cs_zip = ensure_file(cache_dir / "paleocoastlines_v7.zip", COASTLINES_URL)

    proj_eq = pyproj.Proj(EQEARTH_PROJ4)
    tr_fwd = pyproj.Transformer.from_crs("EPSG:4326", proj_eq.crs, always_xy=True)
    tr_inv = pyproj.Transformer.from_crs(proj_eq.crs, "EPSG:4326", always_xy=True)
    x_max, _ = tr_fwd.transform(180.0, 0.0)
    _, y_max = tr_fwd.transform(0.0, 90.0)
    half_h_m = x_max / 2.0

    cs_geoms = load_shapefile_geoms(cs_zip, spec.cs_prefix)
    cm_geoms = load_shapefile_geoms(cs_zip, spec.cm_prefix)
    out_tiles = tiles_root / spec.snapshot_id
    manifest_path = out_data / f"{spec.snapshot_id}-manifest.json"

    if not overlays_only:
        with zipfile.ZipFile(dem_zip) as zf:
            raw_nc = zf.read(spec.dem_entry)
        with contextlib.closing(netCDF4.Dataset(f"{spec.snapshot_id}.nc", memory=raw_nc)) as ds:
            z_grid = np.array(ds.variables["z"][:], dtype=np.float32)
        master = render_master_raster(spec, z_grid, cs_geoms, cm_geoms, tr_fwd, tr_inv, x_max, half_h_m, 8192, 4096)
        tile_stats = write_xyz_tiles(master, out_tiles, max_zoom=4, tile_size=256)
    else:
        existing = json.loads(manifest_path.read_text(encoding="utf-8"))
        tile_stats = existing["tiles"]

    out_data.mkdir(parents=True, exist_ok=True)
    overlays = build_overlay_geojson(spec, cs_geoms, cm_geoms, tr_fwd, x_max, half_h_m)
    overlays_path = out_data / f"{spec.snapshot_id}-overlays.json"
    overlays_path.write_text(json.dumps(overlays, separators=(",", ":")), encoding="utf-8")

    wx, wy = tr_fwd.transform(spec.marker_lonlat[0], spec.marker_lonlat[1])
    manifest = {
        "snapshotId": spec.snapshot_id,
        "projection": {
            "code": "EPSG:8857",
            "proj4": EQEARTH_PROJ4,
            "xMax": round(x_max, 3),
            "yMax": round(y_max, 3),
            "tileExtent": [-round(x_max, 3), -round(half_h_m, 3), round(x_max, 3), round(half_h_m, 3)],
        },
        "tiles": tile_stats,
        "overlaysBytes": overlays_path.stat().st_size,
        "sampleMarkerEqEarth": [round(wx, 1), round(wy, 1)],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Completed {spec.snapshot_id}:", json.dumps(manifest, indent=2))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Build Evofera Equal Earth paleomap assets.")
    parser.add_argument(
        "--snapshot",
        choices=[*SNAPSHOT_SPECS.keys(), "all"],
        default="maastrichtian-70ma",
        help="Target snapshot id or 'all'.",
    )
    parser.add_argument("--cache-dir", type=Path, default=Path(".cache/paleomap"))
    parser.add_argument("--tiles-root", type=Path, default=Path("public/tiles"))
    parser.add_argument("--out-data", type=Path, default=Path("public/data/paleomap"))
    parser.add_argument("--overlays-only", action="store_true")
    args = parser.parse_args(argv)

    targets = list(SNAPSHOT_SPECS.values()) if args.snapshot == "all" else [SNAPSHOT_SPECS[args.snapshot]]
    for spec in targets:
        build_snapshot(spec, args.cache_dir, args.tiles_root, args.out_data, args.overlays_only)


if __name__ == "__main__":
    main()
