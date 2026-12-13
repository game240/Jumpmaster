# APEX LEGENDS 점프마스터 (Drop Picker) 개발 계획 및 구현 가이드

Antigravity 환경에서 바로 프로젝트를 초기화하고 개발을 진행할 수 있도록 구성된 통합 마스터 플랜입니다.

---

## 1. 프로젝트 핵심 기능 명세 (MVP)

* **실시간 맵 로테이션 연동:** Apex Legends Status API를 통해 현재 활성화된 일반(Pubs) / 랭크(Ranked) 배틀로얄 맵을 자동으로 감지하고 선택합니다. (API 키 보호 및 CORS 해결을 위해 Cloudflare Pages Functions 프록시 사용)
* **자동 맵 전처리 파이프라인:** 웹에서 캡처한 맵 스크린샷 원본(`raw-maps/`)에서 외곽의 단색 여백과 UI 아이콘을 자동으로 제거하고 `1:1` 정사각형 WebP 이미지(`public/maps/`)로 변환합니다.
* **수송선(Dropship) 경로 시뮬레이터:**
  * 지도 위를 마우스/터치로 드래그하여 수송선의 이동 경로(시작점 → 끝점 화살표)를 그립니다.
  * 점과 선분 사이의 최단 거리 공식을 통해 설정된 활공 반경(`maxGlideRadius`) 내에 있는 도달 가능한 POI만 실시간으로 필터링합니다.
* **희망 지점 ON/OFF 토글:** 배수 계산 없이 각 POI 핀을 클릭하여 추첨 대상 포함(`ON`) / 제외(`OFF`) 상태를 직관적으로 전환합니다. (전체 켜기/끄기 일괄 제어 포함)
* **최종 낙하지점 추첨:** `[희망 지점 ON]` 상태이면서 동시에 `[수송선 도달 가능 범위 내]`에 있는 교집합 POI 중 1곳을 무작위로 추첨하여 하이라이트합니다.

---

## 2. 프로젝트 폴더 구조

```text
apex-jumpmaster/
├── raw-maps/                  # [입력] 캡처한 원본 스크린샷(.png, .jpg) 저장 폴더
├── public/
│   └── maps/                  # [출력] 전처리 스크립트가 생성한 1:1 WebP 맵 저장 폴더
├── scripts/
│   └── crop-maps.mjs          # 원본 이미지 여백 자동 제거 및 정사각형 크롭 스크립트
├── functions/
│   └── api/
│       └── rotation.ts        # Cloudflare Pages용 실시간 로테이션 API 프록시
├── src/
│   ├── data/
│   │   └── mapsData.ts        # 맵별 API 매핑 이름 및 POI (x%, y%) 좌표 데이터
│   ├── utils/
│   │   └── geometry.ts        # 수송선 경로와 POI 간 최단 거리 계산 유틸리티
│   ├── App.tsx                # 메인 UI (수송선 드래그, 핀 ON/OFF, 추첨기)
│   └── main.tsx               # React 엔트리 포인트
├── index.html
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── .dev.vars                  # 로컬 테스트용 환경 변수 (APEX_API_KEY=발급받은_키)
```

---

## 3. 단계별 개발 로드맵

1. **Phase 1: 프로젝트 초기화 및 맵 에셋 자동화**
   * Vite + React + TypeScript + Tailwind CSS 환경 구성
   * `raw-maps/` 폴더에 캡처한 맵 이미지 배치 후 `npm run crop-maps` 실행하여 `1:1` WebP 맵 생성
2. **Phase 2: 수송선 드래그 & 거리 계산 엔진 구현**
   * `<svg>` 오버레이를 통한 포인터 드래그 화살표 드로잉 구현
   * `getDistanceToFlightPath` 함수를 연동해 활공 반경 내 POI 필터링 적용
3. **Phase 3: 희망 지점 ON/OFF & 낙하지점 추첨 UI 완성**
   * 핀 클릭 토글, 전체 ON/OFF 버튼, 최종 추첨 핑(Ping) 애니메이션 구현
   * 개발자 좌표 확인 모드(Alt + 클릭 등)를 활용해 각 맵의 POI `(x%, y%)` 좌표 정밀 보정
4. **Phase 4: 실시간 맵 로테이션 연동 및 Cloudflare 배포**
   * `functions/api/rotation.ts` 작성 및 Cloudflare Pages 배포
   * 환경 변수(`APEX_API_KEY`) 등록 후 실사용 테스트

---

## 4. 전체 소스 코드 구현

### 4.1. `package.json`
```json
{
  "name": "apex-jumpmaster",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "crop-maps": "node scripts/crop-maps.mjs"
  },
  "dependencies": {
    "lucide-react": "^0.450.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.20241106.0",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "sharp": "^0.33.5",
    "tailwindcss": "^3.4.15",
    "typescript": "^5.6.3",
    "vite": "^6.0.0"
  }
}
```

### 4.2. `scripts/crop-maps.mjs` (자동 맵 크롭 & WebP 변환기)
```javascript
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RAW_DIR = path.resolve('raw-maps');
const OUT_DIR = path.resolve('public/maps');

if (!fs.existsSync(RAW_DIR)) fs.mkdirSync(RAW_DIR, { recursive: true });
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

async function processImage(fileName) {
  const inputPath = path.join(RAW_DIR, fileName);
  const baseName = path.parse(fileName).name;
  const outputPath = path.join(OUT_DIR, `${baseName}.webp`);

  const image = sharp(inputPath).removeAlpha();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  // 화면 상단 중앙(y=10)의 배경색(회색) 샘플링
  const bgIdx = (10 * width + Math.floor(width / 2)) * channels;
  const bgR = data[bgIdx];
  const bgG = data[bgIdx + 1];
  const bgB = data[bgIdx + 2];

  // 외곽 UI 아이콘(상하좌우 12% 영역)을 제외한 중앙 영역에서 맵 경계 탐색
  const marginX = Math.floor(width * 0.12);
  const marginY = Math.floor(height * 0.12);
  const threshold = 18;

  let minX = width, minY = height, maxX = 0, maxY = 0;

  for (let y = marginY; y < height - marginY; y++) {
    for (let x = marginX; x < width - marginX; x++) {
      const idx = (y * width + x) * channels;
      const diff =
        Math.abs(data[idx] - bgR) +
        Math.abs(data[idx + 1] - bgG) +
        Math.abs(data[idx + 2] - bgB);

      if (diff > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    console.warn(`[건너뜀] ${fileName}: 맵 영역을 감지하지 못했습니다.`);
    return;
  }

  // 정사각형(1:1) 비율 보정
  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const side = Math.max(boxW, boxH);
  const cx = Math.floor((minX + maxX) / 2);
  const cy = Math.floor((minY + maxY) / 2);

  const left = Math.max(0, cx - Math.floor(side / 2));
  const top = Math.max(0, cy - Math.floor(side / 2));
  const finalSize = Math.min(side, width - left, height - top);

  await sharp(inputPath)
    .extract({ left, top, width: finalSize, height: finalSize })
    .resize(1500, 1500)
    .webp({ quality: 90 })
    .toFile(outputPath);

  console.log(`[완료] ${fileName} -> public/maps/${baseName}.webp (${finalSize}x${finalSize} -> 1500x1500)`);
}

async function run() {
  const files = fs.readdirSync(RAW_DIR).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  if (files.length === 0) {
    console.log('raw-maps 폴더에 캡처 이미지를 먼저 넣어주세요. (예: worlds_edge.jpg)');
    return;
  }
  for (const file of files) {
    await processImage(file);
  }
}

run();
```

### 4.3. `functions/api/rotation.ts` (Cloudflare Pages 프록시)
```typescript
interface Env {
  APEX_API_KEY: string;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const apiKey = context.env.APEX_API_KEY;

  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API 키가 설정되지 않았습니다.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const response = await fetch(
      `https://api.apexlegendsstatus.com/maprotation?auth=${apiKey}&version=2`
    );

    if (!response.ok) {
      throw new Error(`외부 API 오류: ${response.status}`);
    }

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: '맵 로테이션 정보를 가져오는데 실패했습니다.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
```

### 4.4. `src/utils/geometry.ts` (수송선 경로 최단 거리 계산)
```typescript
export interface Point {
  x: number; // 0 ~ 100 (%)
  y: number; // 0 ~ 100 (%)
}

export function getDistanceToFlightPath(p: Point, a: Point, b: Point): number {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);

  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));

  const projection = {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
  };

  return Math.hypot(p.x - projection.x, p.y - projection.y);
}
```

### 4.5. `src/data/mapsData.ts` (맵 및 POI 데이터)
```typescript
import { Point } from '../utils/geometry';

export interface POI {
  id: string;
  name: string;
  coords: Point;
}

export interface MapConfig {
  id: string;
  apiName: string;
  displayName: string;
  imageUrl: string;
  pois: POI[];
}

export const MAPS_DATA: Record<string, MapConfig> = {
  worlds_edge: {
    id: 'worlds_edge',
    apiName: "World's Edge",
    displayName: '세상의 끝',
    imageUrl: '/maps/worlds_edge.webp',
    pois: [
      { id: 'skyhook', name: '스카이훅', coords: { x: 31.5, y: 23.0 } },
      { id: 'countdown', name: '카운트다운', coords: { x: 24.0, y: 40.5 } },
      { id: 'lava_fissure', name: '용암 균열', coords: { x: 22.5, y: 55.0 } },
      { id: 'monument', name: '모뉴먼트', coords: { x: 52.0, y: 45.0 } },
      { id: 'fragment', name: '파편 동부', coords: { x: 58.5, y: 44.0 } },
      { id: 'epicenter', name: '진원지', coords: { x: 56.0, y: 28.5 } },
      { id: 'overlook', name: '전망대', coords: { x: 75.5, y: 36.0 } },
      { id: 'harvester', name: '하베스터', coords: { x: 46.5, y: 63.0 } },
      { id: 'thermal', name: '온천', coords: { x: 26.5, y: 74.0 } },
      { id: 'staging', name: '집결지', coords: { x: 34.5, y: 58.0 } },
      { id: 'launch_site', name: '발사 기지', coords: { x: 49.0, y: 81.5 } },
      { id: 'dome', name: '돔', coords: { x: 67.5, y: 81.0 } },
      { id: 'stacks', name: '스택', coords: { x: 71.5, y: 67.0 } },
      { id: 'big_maude', name: '빅 모드', coords: { x: 77.5, y: 69.5 } },
      { id: 'geyser', name: '간헐천', coords: { x: 71.0, y: 52.5 } },
      { id: 'tree', name: '나무', coords: { x: 37.5, y: 78.5 } },
    ],
  },
};
```

### 4.6. `src/App.tsx` (메인 UI 및 인터랙션)
*(개발 편의성을 위해 지도 위에서 `Alt + 클릭` 시 해당 위치의 `{ x, y }` 퍼센트 좌표를 브라우저 콘솔과 알림으로 복사할 수 있는 좌표 추출 헬퍼도 포함되어 있습니다.)*

```tsx
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Plane, RotateCcw, Crosshair, CheckCircle2, CircleOff, Radio } from 'lucide-react';
import { MAPS_DATA, POI } from './data/mapsData';
import { getDistanceToFlightPath, Point } from './utils/geometry';

export default function App() {
  const [selectedMapKey, setSelectedMapKey] = useState<string>('worlds_edge');
  const [mode, setMode] = useState<'pubs' | 'ranked'>('ranked');
  const [rotationInfo, setRotationInfo] = useState<{ pubs?: string; ranked?: string }>({});

  const [desiredPois, setDesiredPois] = useState<Record<string, boolean>>({});
  const [flightPath, setFlightPath] = useState<{ start: Point; end: Point } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [maxGlideRadius, setMaxGlideRadius] = useState<number>(22);
  const [pickedPoi, setPickedPoi] = useState<POI | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const currentMap = MAPS_DATA[selectedMapKey];

  useEffect(() => {
    const initialDesired: Record<string, boolean> = {};
    currentMap.pois.forEach((p) => {
      initialDesired[p.id] = true;
    });
    setDesiredPois(initialDesired);
    setFlightPath(null);
    setPickedPoi(null);
  }, [selectedMapKey, currentMap]);

  useEffect(() => {
    fetch('/api/rotation')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const pubsMap = data.battle_royale?.current?.map;
        const rankedMap = data.ranked?.current?.map;
        setRotationInfo({ pubs: pubsMap, ranked: rankedMap });

        const targetName = mode === 'ranked' ? rankedMap : pubsMap;
        const matchedKey = Object.keys(MAPS_DATA).find(
          (k) => MAPS_DATA[k].apiName.toLowerCase() === targetName?.toLowerCase()
        );
        if (matchedKey) setSelectedMapKey(matchedKey);
      })
      .catch(() => {});
  }, [mode]);

  const getRelativeCoords = (e: React.PointerEvent): Point | null => {
    if (!mapContainerRef.current) return null;
    const rect = mapContainerRef.current.getBoundingClientRect();
    const x = Number(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1));
    const y = Number(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const pt = getRelativeCoords(e);
    if (!pt) return;

    // 개발용 좌표 추출 도우미 (Alt + 클릭 시 콘솔에 좌표 출력)
    if (e.altKey) {
      const coordStr = `{ x: ${pt.x}, y: ${pt.y} }`;
      console.log('추출된 POI 좌표:', coordStr);
      navigator.clipboard?.writeText(coordStr);
      return;
    }

    setIsDrawing(true);
    setFlightPath({ start: pt, end: pt });
    setPickedPoi(null);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawing || !flightPath) return;
    const pt = getRelativeCoords(e);
    if (!pt) return;
    setFlightPath({ ...flightPath, end: pt });
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const evaluatedPois = useMemo(() => {
    return currentMap.pois.map((poi) => {
      const isDesired = !!desiredPois[poi.id];
      const isReachable = flightPath
        ? getDistanceToFlightPath(poi.coords, flightPath.start, flightPath.end) <= maxGlideRadius
        : true;
      return {
        ...poi,
        isDesired,
        isReachable,
        isCandidate: isDesired && isReachable,
      };
    });
  }, [currentMap, desiredPois, flightPath, maxGlideRadius]);

  const candidates = evaluatedPois.filter((p) => p.isCandidate);

  const handleRollDrop = () => {
    if (candidates.length === 0) return;
    const randomIdx = Math.floor(Math.random() * candidates.length);
    setPickedPoi(candidates[randomIdx]);
  };

  const toggleAllPois = (state: boolean) => {
    const next: Record<string, boolean> = {};
    currentMap.pois.forEach((p) => (next[p.id] = state));
    setDesiredPois(next);
    setPickedPoi(null);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col lg:flex-row">
      <aside className="w-full lg:w-96 p-6 bg-neutral-900 border-b lg:border-b-0 lg:border-r border-neutral-800 flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-red-500 flex items-center gap-2">
            <Crosshair className="w-6 h-6" /> APEX DROP PICKER
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            지도 위를 드래그해 수송선 경로를 그리고, 희망 지점을 토글하세요.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span className="flex items-center gap-1 text-emerald-400 font-medium">
              <Radio className="w-3.5 h-3.5 animate-pulse" /> 로테이션 모드
            </span>
            <div className="flex gap-1 bg-neutral-950 p-1 rounded">
              <button
                onClick={() => setMode('ranked')}
                className={`px-2 py-0.5 rounded text-xs ${mode === 'ranked' ? 'bg-red-600 text-white' : 'text-neutral-400'}`}
              >
                랭크 {rotationInfo.ranked ? `(${rotationInfo.ranked})` : ''}
              </button>
              <button
                onClick={() => setMode('pubs')}
                className={`px-2 py-0.5 rounded text-xs ${mode === 'pubs' ? 'bg-red-600 text-white' : 'text-neutral-400'}`}
              >
                일반 {rotationInfo.pubs ? `(${rotationInfo.pubs})` : ''}
              </button>
            </div>
          </div>

          <select
            value={selectedMapKey}
            onChange={(e) => setSelectedMapKey(e.target.value)}
            className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm font-medium focus:outline-none focus:border-red-500"
          >
            {Object.values(MAPS_DATA).map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} ({m.apiName})
              </option>
            ))}
          </select>
        </div>

        <div className="p-4 bg-neutral-950 rounded-xl border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold flex items-center gap-1.5">
              <Plane className="w-4 h-4 text-amber-400" /> 수송선 활공 반경
            </span>
            <span className="text-xs font-mono text-amber-400">{maxGlideRadius}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={40}
            value={maxGlideRadius}
            onChange={(e) => setMaxGlideRadius(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
          <button
            onClick={() => {
              setFlightPath(null);
              setPickedPoi(null);
            }}
            className="w-full py-1.5 text-xs bg-neutral-800 hover:bg-neutral-700 rounded-lg flex items-center justify-center gap-1 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> 수송선 경로 지우기
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => toggleAllPois(true)}
            className="flex-1 py-2 text-xs bg-neutral-800 hover:bg-neutral-700 rounded-lg flex items-center justify-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> 전체 ON
          </button>
          <button
            onClick={() => toggleAllPois(false)}
            className="flex-1 py-2 text-xs bg-neutral-800 hover:bg-neutral-700 rounded-lg flex items-center justify-center gap-1"
          >
            <CircleOff className="w-3.5 h-3.5 text-neutral-400" /> 전체 OFF
          </button>
        </div>

        <div className="mt-auto space-y-3">
          <div className="text-xs text-neutral-400 text-center">
            현재 조건에 맞는 후보 지점: <strong className="text-white">{candidates.length}곳</strong>
          </div>
          <button
            onClick={handleRollDrop}
            disabled={candidates.length === 0}
            className="w-full py-4 bg-red-600 hover:bg-red-500 disabled:bg-neutral-800 disabled:text-neutral-500 font-black text-lg rounded-xl shadow-lg shadow-red-900/20 transition cursor-pointer"
          >
            DROP! 낙하지점 추천
          </button>

          {pickedPoi && (
            <div className="p-4 bg-red-950/50 border border-red-500 rounded-xl text-center animate-bounce">
              <div className="text-xs text-red-300 font-semibold">추천 강하 지점</div>
              <div className="text-2xl font-black text-white mt-0.5">{pickedPoi.name}</div>
            </div>
          )}
        </div>
      </aside>

      <main className="flex-1 flex items-center justify-center p-4 lg:p-8 select-none">
        <div
          ref={mapContainerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative w-full max-w-[820px] aspect-square bg-neutral-900 rounded-2xl overflow-hidden shadow-2xl border border-neutral-800 cursor-crosshair touch-none"
        >
          <img
            src={currentMap.imageUrl}
            alt={currentMap.displayName}
            draggable={false}
            className="w-full h-full object-cover pointer-events-none"
          />

          {flightPath && (
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <defs>
                <marker
                  id="arrowhead"
                  markerWidth="4"
                  markerHeight="4"
                  refX="2"
                  refY="2"
                  orient="auto"
                >
                  <polygon points="0 0, 4 2, 0 4" fill="#fbbf24" />
                </marker>
              </defs>
              <line
                x1={flightPath.start.x}
                y1={flightPath.start.y}
                x2={flightPath.end.x}
                y2={flightPath.end.y}
                stroke="rgba(251, 191, 36, 0.14)"
                strokeWidth={maxGlideRadius * 2}
                strokeLinecap="round"
              />
              <line
                x1={flightPath.start.x}
                y1={flightPath.start.y}
                x2={flightPath.end.x}
                y2={flightPath.end.y}
                stroke="#fbbf24"
                strokeWidth="0.6"
                strokeDasharray="1.5 1"
                markerEnd="url(#arrowhead)"
              />
              <circle cx={flightPath.start.x} cy={flightPath.start.y} r="1" fill="#fbbf24" />
            </svg>
          )}

          {evaluatedPois.map((poi) => {
            const isPicked = pickedPoi?.id === poi.id;
            return (
              <button
                key={poi.id}
                onClick={() => {
                  setDesiredPois((prev) => ({ ...prev, [poi.id]: !prev[poi.id] }));
                  if (pickedPoi?.id === poi.id) setPickedPoi(null);
                }}
                style={{ left: `${poi.coords.x}%`, top: `${poi.coords.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border
                  ${
                    isPicked
                      ? 'bg-red-600 text-white border-white scale-125 z-30 ring-4 ring-red-500/50'
                      : poi.isCandidate
                      ? 'bg-neutral-900/90 text-emerald-300 border-emerald-400/80 hover:scale-110 z-20'
                      : poi.isDesired && !poi.isReachable
                      ? 'bg-neutral-900/60 text-neutral-400 border-neutral-700 opacity-45 z-10'
                      : 'bg-neutral-950/70 text-neutral-500 border-neutral-800 line-through opacity-50 z-10'
                  }`}
              >
                {poi.name}
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
```

---

## 5. 실행 및 배포 체크리스트

1. **초기 설치:** `npm install` 실행
2. **맵 이미지 변환:**
   * 원본 스크린샷을 `raw-maps/worlds_edge.jpg`로 저장
   * `npm run crop-maps` 실행 → `public/maps/worlds_edge.webp` 생성 확인
3. **좌표 미세 조정:** `npm run dev` 실행 후 지도 위에서 `Alt + 클릭`하면 해당 지점의 `{ x, y }` 좌표가 클립보드와 콘솔에 자동 복사되므로 `src/data/mapsData.ts`에 붙여넣어 보정
4. **Cloudflare Pages 배포:**
   * GitHub 연동 배포 시 빌드 명령어 `npm run build`, 출력 디렉터리 `dist` 지정
   * Cloudflare 대시보드 `Settings > Environment variables`에 `APEX_API_KEY` 등록 후 재배포