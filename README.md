# Bubble Shooter — hostable build

## Folder layout

```
bubble-shooter/
├── index.html          # Entry page
├── css/
│   └── style.css       # Page layout styles
├── js/
│   └── game.js         # Phaser game (all scenes & logic)
├── assets/
│   └── images/         # Put all PNG assets here (see below)
└── README.md
```

## Deploy

1. Copy **all image files** listed in `assets/images/README.md` into `assets/images/` (same filenames as before).
2. Upload the whole **`bubble-shooter`** folder to any static host:
   - **Netlify / Vercel**: drag-drop the `bubble-shooter` folder or connect the repo with root = `bubble-shooter`.
   - **GitHub Pages**: publish the `bubble-shooter` directory as site root (or use a subpath and set `base` if needed).
   - **Any web server**: point document root at `bubble-shooter` so `index.html` is served at `/`.

Phaser is loaded from the jsDelivr CDN; the game needs **HTTPS or localhost** for some browsers’ audio policies.

## Local preview

From this folder:

```bash
npx serve .
```

Or open `index.html` directly (some features work best over `http://localhost`).

## Original single-file version

The monolithic file remains at the project root: `bubble_shooter_v1_fixed_aim.html` (paths there are relative to that file’s location).
