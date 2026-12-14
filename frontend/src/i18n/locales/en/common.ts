import type { CommonMessages } from '../../types';

export const enCommon: CommonMessages = {
  header: {
    subtitle: 'Drag across the map to draw the dropship path, and toggle preferred POIs.',
    languageAriaLabel: 'Select language',
  },
  rotation: {
    sectionAriaLabel: 'Map and rotation settings',
    loading: 'Checking rotation',
    live: 'Live Rotation',
    error: 'Rotation unavailable',
    manual: 'Select Tactical Map',
    retry: 'Retry',
    unsupportedMap: 'Current rotation ({{mapName}}) not supported',
  },
  mode: {
    ranked: 'Ranked',
    pubs: 'Pubs',
  },
  mapSelect: {
    ariaLabel: 'Select tactical map',
    placeholder: 'Checking rotation',
    comingSoonBadge: 'Soon',
    comingSoonTooltip: 'Coming soon.',
  },
  glide: {
    sectionAriaLabel: 'Dropship glide radius settings',
    sliderAriaLabel: 'Dropship glide radius',
    title: 'Glide Radius',
    titleWithPercent: 'Glide Radius ({{percent}}%)',
    pathActive: 'Path active',
    pathActiveAriaLabel: 'Path active',
    clearPath: 'Clear flight path',
    close: 'Close',
  },
  poi: {
    allOn: 'All ON',
    allOff: 'All OFF',
    pickedLabel: 'Pick',
    candidatesLabel: 'Candidates',
    clearPickAriaLabel: 'Clear picked POI',
    clearPickTooltip: 'Clear pick',
    rollButton: 'DROP!',
  },
  canvas: {
    mapAlt: '{{mapLabel}} tactical map',
    loadingRotation: 'Loading current rotation...',
    loadingMap: 'Loading tactical map...',
    missingImagePrefix: 'Missing map image: add',
    missingImageMiddle: 'and run',
    missingImageSuffix: '',
    tooltipDisable: 'Click to disable',
    tooltipEnable: 'Click to enable',
  },
};
