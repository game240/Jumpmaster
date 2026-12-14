import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type Locale,
} from './config';

const BOT_USER_AGENT_PATTERN =
  /bot|crawl|spider|slurp|googlebot|bingbot|duckduckbot|yandex|baiduspider|facebookexternalhit|twitterbot|discordbot|slackbot/i;

export interface BrowserLocaleInput {
  languages?: readonly string[];
  language?: string;
  userAgent?: string;
  webdriver?: boolean;
}

/**
 * Detects a matching supported locale from browser settings while keeping crawlers and
 * non-matching languages on the English default (`DEFAULT_LOCALE`).
 */
export function detectBrowserLocale(input: BrowserLocaleInput): Locale {
  if (input.webdriver) {
    return DEFAULT_LOCALE;
  }

  if (input.userAgent && BOT_USER_AGENT_PATTERN.test(input.userAgent)) {
    return DEFAULT_LOCALE;
  }

  const candidates =
    input.languages && input.languages.length > 0
      ? input.languages
      : input.language
      ? [input.language]
      : [];

  for (const raw of candidates) {
    const base = raw.trim().toLowerCase().split(/[-_]/)[0];
    if ((SUPPORTED_LOCALES as readonly string[]).includes(base)) {
      return base as Locale;
    }
  }

  return DEFAULT_LOCALE;
}
