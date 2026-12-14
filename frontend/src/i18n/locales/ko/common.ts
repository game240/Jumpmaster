import type { CommonMessages } from '../../types';

export const koCommon: CommonMessages = {
  header: {
    subtitle: '지도 위를 드래그해 수송선 경로를 그리고, 희망 지점을 토글하세요.',
    languageAriaLabel: '언어 선택',
  },
  rotation: {
    sectionAriaLabel: '맵 및 로테이션 설정',
    loading: '로테이션 확인 중',
    live: '현재 로테이션',
    error: '로테이션 연결 실패',
    manual: '전술 맵 선택',
    retry: '다시 시도',
    unsupportedMap: '현재 로테이션({{mapName}}) 미지원',
  },
  mode: {
    ranked: '랭크',
    pubs: '일반',
  },
  mapSelect: {
    ariaLabel: '전술 맵 선택',
    placeholder: '로테이션 확인 중',
    comingSoonBadge: '준비중',
    comingSoonTooltip: '준비중입니다.',
  },
  glide: {
    sectionAriaLabel: '수송선 활공 반경 설정',
    sliderAriaLabel: '수송선 활공 반경',
    title: '수송선 활공 반경',
    titleWithPercent: '수송선 활공 반경 ({{percent}}%)',
    pathActive: '경로 활성',
    pathActiveAriaLabel: '경로 활성',
    clearPath: '수송선 경로 지우기',
    close: '닫기',
  },
  poi: {
    allOn: '전체 ON',
    allOff: '전체 OFF',
    pickedLabel: '추천',
    candidatesLabel: '후보 지점',
    clearPickAriaLabel: '추천 지점 초기화',
    clearPickTooltip: '추천 초기화',
    rollButton: 'DROP!',
  },
  canvas: {
    mapAlt: '{{mapLabel}} 전술 맵',
    loadingRotation: '현재 로테이션을 불러오는 중입니다...',
    loadingMap: '전술 맵을 불러오는 중입니다...',
    missingImagePrefix: '맵 이미지 없음:',
    missingImageMiddle: '추가 후',
    missingImageSuffix: '실행',
    tooltipDisable: '클릭하여 비활성화',
    tooltipEnable: '클릭하여 활성화',
  },
};
