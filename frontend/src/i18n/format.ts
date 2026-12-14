export type TemplateParams = Record<string, string | number>;

/**
 * Replaces `{{key}}` placeholders in a message template with provided parameter values.
 */
export function interpolate(template: string, params?: TemplateParams): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return match;
  });
}

/**
 * Formats a localized map name together with its official API name unless both match.
 */
export function formatMapLabel(localizedName: string, apiName: string): string {
  if (localizedName.trim().toLowerCase() === apiName.trim().toLowerCase()) {
    return localizedName;
  }
  return `${localizedName} (${apiName})`;
}
