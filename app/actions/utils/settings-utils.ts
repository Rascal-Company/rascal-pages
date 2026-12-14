type SiteSettings = {
  googleTagManagerId?: string;
  googleAnalyticsId?: string;
  metaPixelId?: string;
  privacyPolicyUrl?: string;
};

/**
 * Merge new analytics settings with existing settings
 * Preserves existing keys not in the new settings
 */
export function mergeSettings(
  currentSettings: Record<string, unknown>,
  newSettings: SiteSettings,
): Record<string, unknown> {
  return {
    ...currentSettings,
    ...newSettings,
  };
}
