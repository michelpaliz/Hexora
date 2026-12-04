export const viewports = {
  "small-mobile": { width: 360, height: 800 },
  mobile: { width: 390, height: 844 },
  "large-mobile": { width: 430, height: 932 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1366, height: 768 },
  desktop: { width: 1920, height: 1080 },
} as const;
export type Device = keyof typeof viewports;
