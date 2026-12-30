const editorApps: Readonly<Record<string, string>> = {
  blog: "blog",
  forms: "forms",
  "appointment-reminders": "appointment-reminders",
  "gift-card-design": "gift-card-studio",
  "google-business-profile": "google-business-profile",
  "google-business-review": "google-business-profile",
};

export const appAvoEditorSurfaces = Object.keys(editorApps);

export function isAvoEditorForApp(surface: string, appName: string): boolean {
  return Object.hasOwn(editorApps, surface) && editorApps[surface] === appName;
}
