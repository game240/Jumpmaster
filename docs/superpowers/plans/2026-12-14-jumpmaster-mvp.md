# Apex Legends 점프마스터 (Drop Picker) 구현 계획

> 설계 문서: [`2026-12-14-jumpmaster-mvp-design.md`](file:///home/ubuntu/projects/jumpmaster/docs/superpowers/specs/2026-12-14-jumpmaster-mvp-design.md)
> 저장소 규칙: [`AGENTS.md`](file:///home/ubuntu/projects/jumpmaster/AGENTS.md)

## 확정된 결정 사항

1. **디렉터리 구조**: `AGENTS.md` 규칙에 따라 `frontend/src/components/pages/jumpmaster/drop-picker/` 구조로 구현합니다. (단일 도메인/단일 화면 MVP이므로 shared atomic 레이어로 사전 승격하지 않습니다.)
2. **초기 지원 맵**: `World's Edge` (`worlds_edge`, 16개 POI)를 1차 대상으로 구현합니다.
3. **API 키 및 맵 에셋 부재 대응**:
   - `APEX_API_KEY` 없이도 수동 모드 및 상태 배지로 정상 동작하며, 키 발급 시 `.dev.vars` 또는 Cloudflare Pages 환경 변수 등록만으로 즉시 활성화됩니다.
   - `raw-maps/` 이미지가 없는 초기 상태에서도 전술 그리드 fallback 캔버스로 모든 시뮬레이션/추첨 기능을 테스트할 수 있습니다.
4. **StyleSeed 안내**: 현재 실행 환경에 `styleseed` (`ss-*` skills) 패키지가 설치되어 있지 않으므로, 디자인 시스템을 직접 구현한 뒤 `vite build`, 단위 테스트, 실제 브라우저 렌더링 검증으로 품질을 확인합니다.

---

## 단계별 작업

1. **스캐폴딩 & 설정 구성**
   - `pnpm-workspace.yaml`, 루트 `package.json`, `frontend/package.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `tsconfig.json` (클라이언트/워커 분리), `.gitignore`, `.dev.vars.example` 작성
   - `pnpm install`로 `sharp`, `react`, `react-dom`, `lucide-react`, `tailwindcss`, `typescript`, `vite`, `vitest`, `@cloudflare/workers-types` 설치
2. **스크립트 및 백엔드 프록시 구현**
   - `scripts/crop-maps.mjs`: `raw-maps/` -> `frontend/public/maps/*.webp` (1500x1500) 변환 스크립트
   - `functions/api/rotation.ts`: Cloudflare Pages Functions 로테이션 프록시
3. **프론트엔드 코어 & UI 구현**
   - `frontend/src/utils/geometry.ts` + `geometry.test.ts`
   - `frontend/src/data/mapsData.ts` (`World's Edge` 16개 POI)
   - `frontend/src/components/pages/jumpmaster/drop-picker/{DropPickerPage,SidebarControls,TacticalMapCanvas}.tsx`
   - `frontend/src/App.tsx`, `main.tsx`, `index.css`
4. **검증**
   - Vitest 단위 테스트, TypeScript 타입 체크, Vite 프로덕션 빌드, 브라우저 인터랙션 및 반응형 UI 확인
