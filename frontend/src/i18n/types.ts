export type MapId =
  | 'worlds_edge'
  | 'storm_point'
  | 'broken_moon'
  | 'olympus'
  | 'kings_canyon'
  | 'e_district';

export interface CommonMessages {
  header: {
    subtitle: string;
    languageAriaLabel: string;
  };
  rotation: {
    sectionAriaLabel: string;
    loading: string;
    live: string;
    error: string;
    manual: string;
    retry: string;
    unsupportedMap: string;
  };
  mode: {
    ranked: string;
    pubs: string;
  };
  mapSelect: {
    ariaLabel: string;
    placeholder: string;
    comingSoonBadge: string;
    comingSoonTooltip: string;
  };
  glide: {
    sectionAriaLabel: string;
    sliderAriaLabel: string;
    title: string;
    titleWithPercent: string;
    pathActive: string;
    pathActiveAriaLabel: string;
    clearPath: string;
    close: string;
  };
  poi: {
    allOn: string;
    allOff: string;
    pickedLabel: string;
    candidatesLabel: string;
    clearPickAriaLabel: string;
    clearPickTooltip: string;
    rollButton: string;
  };
  canvas: {
    mapAlt: string;
    loadingRotation: string;
    loadingMap: string;
    missingImagePrefix: string;
    missingImageMiddle: string;
    missingImageSuffix: string;
    tooltipDisable: string;
    tooltipEnable: string;
  };
}

export interface MapTranslation {
  name: string;
  pois: Record<string, string>;
}

export type MapMessages = Record<MapId, MapTranslation>;

export interface SeoMessages {
  defaultTitle: string;
  defaultDescription: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  ogImageAlt: string;
  twitterTitle: string;
  twitterDescription: string;
  mapTitleTemplate: string;
  mapDescriptionTemplate: string;
  rotationTitleTemplate: string;
  jsonLdDescription: string;
  noscriptTitle: string;
  noscriptDescription: string;
}

export interface LocaleBundle {
  common: CommonMessages;
  maps: MapMessages;
  seo: SeoMessages;
}
