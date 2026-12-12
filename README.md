# Kaunas – Urban and industrial form and surface heat, 2005–2025 (3D WebGIS)

Interactive platform of the Master 2 GMS project (Aix-Marseille Université) on Kaunas, Lithuania:
twenty summers of Landsat land surface temperature, a 0.5 m Pléiades classification, urban-form
typology, deep learning (SAM) and 3D views of 63,596 buildings.

**Authors:** ARHAB Ahmed · BEN AATA Saad Eddine · BOUKHARI Moundir

<sub>Sébastien Gadal, Aix-Marseille Université, CNRS UMR 7300 ESPACE, 2026-2027</sub>

## What is inside
| Folder / file | Content |
|---|---|
| `index.html`, `style.css`, `app.js` | the site (plain HTML / CSS / JavaScript, no build step) |
| `lib/` | deck.gl 9, MapLibre GL 4, Chart.js 4 (local copies, no CDN needed) |
| `data/` | LST, trend, seasons, classification, NDVI, NO₂ overlays (PNG, WGS 84), buildings and 240 m grid (GeoJSON), `stats.json` |
| `img/` | 3D renders, SAM results, pansharpening comparison, QGIS close-ups |

Sections: 3D city · LST analysis (thermal classes, profiles, gradient, trends, UTFVI, buildings) (buildings coloured by LST) · 3D thermal skyline · time machine 2005–2025 with swipe ·
seasons · Pléiades classification / NDVI · urban-form typology · charts · deep learning · climate, air and people · method.

## Publish on GitHub Pages
1. Create a new public repository on GitHub (e.g. `kaunas-webgis`).
2. Upload **everything in this folder** to the root of the repository (keep `.nojekyll`). With git:
   ```bash
   git init && git add . && git commit -m "Kaunas in 3D"
   git branch -M main
   git remote add origin https://github.com/<username>/kaunas-webgis.git
   git push -u origin main
   ```
   (`data/buildings.geojson` is about 21 MB, under GitHub's 100 MB limit.)
3. *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.*
4. After a minute the site is at `https://<username>.github.io/kaunas-webgis/`.

## Run locally
Browsers block `fetch` on `file://`, so start a small server in this folder:
```bash
python -m http.server 8000
```
then open http://localhost:8000. The dark basemap tiles need internet; everything else is local.

## Presentation mode
Click **▶ Present**: full screen, arrow keys move between sections, Esc leaves.

## Data
USGS Landsat Collection 2 Level-2 · Airbus Pléiades 1A · ESA WorldCover 2021 · OpenStreetMap contributors ·
Copernicus ERA5-Land and Sentinel-5P · JRC GHSL. Processing in Google Earth Engine, Python (Colab) and QGIS.
