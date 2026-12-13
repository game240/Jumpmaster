# Apex Legends Drop Picker (점프마스터) MVP Design Spec

> Reference: [`jumpmaster-plan.md`](file:///home/ubuntu/projects/jumpmaster/jumpmaster-plan.md)
> Rules: [`AGENTS.md`](file:///home/ubuntu/projects/jumpmaster/AGENTS.md)

## 1. Goal & Scope

Build a tactical web application for Apex Legends players to filter reachable drop POIs along a drawn dropship flight path, toggle preferred drop spots (`ON`/`OFF`), and randomly pick one candidate drop location.

### Phase-1 MVP Scope
- **Supported Map**: `World's Edge` (`worlds_edge`, `세상의 끝`) with 16 POIs from `jumpmaster-plan.md`.
- **Map Asset Pipeline**: `scripts/crop-maps.mjs` transforms screenshots in `raw-maps/` into `1500x1500` `1:1` WebP images in `frontend/public/maps/`.
- **Flight Path & Glide Radius Simulation**: Pointer drag on a `1:1` map viewport draws a dropship segment (`start -> end`) and visualizes the `maxGlideRadius` capsule (`10%–40%`) via SVG overlay. Reachability uses exact point-to-segment distance in `[0..100]`% coordinates.
- **POI Filtering & Random Drop Picker**: Click individual POI pins or use bulk `ALL ON` / `ALL OFF` controls. Clicking `DROP!` picks a random POI from `isDesired && isReachable`.
- **Developer Coordinate Helper**: `Alt + Click` on the map logs and copies `{ x, y }` percentage coordinates with visible toast feedback.
- **Live Map Rotation Proxy**: `functions/api/rotation.ts` proxies `api.apexlegendsstatus.com/maprotation?auth=...&version=2` using `APEX_API_KEY`. When the API key is missing or `/api/rotation` is unavailable, the UI falls back gracefully to manual map selection with a clear status indicator.

---

## 2. Directory Architecture (`AGENTS.md` Compliant)

```text
jumpmaster/
├── docs/
│   └── superpowers/
│       ├── specs/2026-12-14-jumpmaster-mvp-design.md
│       └── plans/2026-12-14-jumpmaster-mvp.md
├── raw-maps/                          # Raw map screenshots (input)
├── scripts/
│   └── crop-maps.mjs                  # Sharp-based 1:1 WebP converter -> frontend/public/maps
├── functions/
│   ├── tsconfig.json                  # Cloudflare Workers types config
│   └── api/
│       └── rotation.ts                # Cloudflare Pages Function proxy
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── public/
│   │   └── maps/                      # Generated 1:1 WebP map assets
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── index.css
│       ├── data/
│       │   └── mapsData.ts
│       ├── utils/
│       │   ├── geometry.ts
│       │   └── geometry.test.ts
│       └── components/
│           └── pages/
│               └── jumpmaster/
│                   └── drop-picker/
│                       ├── DropPickerPage.tsx
│                       ├── SidebarControls.tsx
│                       └── TacticalMapCanvas.tsx
├── .dev.vars.example
├── .gitignore
└── package.json                       # Root orchestration scripts
```

### Component Hierarchy Rules
- Only a single domain (`jumpmaster`) and single screen (`drop-picker`) exist in MVP; per `AGENTS.md`, domain components stay inside `frontend/src/components/pages/jumpmaster/drop-picker/` rather than being pre-emptively lifted into `atoms/` / `molecules/` / `organisms/`.

---

## 3. Edge Cases & Resilience

1. **Missing Map WebP Asset**: Because `raw-maps/` starts empty, `/maps/worlds_edge.webp` may return 404 initially. `TacticalMapCanvas` renders a clean tactical grid fallback with coordinate axes and an instruction banner (`raw-maps/worlds_edge.jpg` + `pnpm crop-maps`) so the flight-path simulator, POI pins, and `DROP!` picker remain 100% testable even before map screenshots are added.
2. **Pointer Capture on Drag**: Using `setPointerCapture` / `releasePointerCapture` ensures dragging outside the map border never leaves `isDrawing` stuck.
3. **Local State Persistence**: Persist per-map `desiredPois` and `maxGlideRadius` in `localStorage`.
4. **API Key Missing / Offline Rotation**: Handle missing `APEX_API_KEY` or non-200 responses cleanly without breaking manual map selection or flooding console errors.
