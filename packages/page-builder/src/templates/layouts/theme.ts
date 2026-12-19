import type { StylingConfiguration } from "@hacado/types/configuration/styling";
import type { WebsitePackId } from "./types";

/** Suggested brand tokens from Series A-D HTML mockups. */
export type PackTheme = {
  /** City / location eyebrow for galleryFirst heroes. */
  city?: string;
  colors: {
    primary: string;
    accent?: string;
    muted?: string;
    dark?: string;
    surface?: string;
    ink?: string;
  };
  /** Google fonts present in `fonts.json` - body → primary, display → secondary. */
  fonts: {
    primary: string;
    secondary: string;
  };
  dark?: boolean;
};

export const PACK_THEMES: Record<WebsitePackId, PackTheme> = {
  // Series A - brand hex from HTML; fonts suggested (HTML used system stacks)
  salon: {
    colors: {
      primary: "#4a2b22",
      muted: "#ffffff",
      dark: "#281d19",
      surface: "#fffaf3",
      ink: "#281d19",
    },
    fonts: { primary: "DM Sans", secondary: "Cormorant Garamond" },
  },
  tattoo: {
    colors: {
      primary: "#553c32",
      muted: "#ffffff",
      dark: "#1f1c19",
      surface: "#fffaf3",
      ink: "#1f1c19",
    },
    fonts: { primary: "IBM Plex Sans", secondary: "Oswald" },
  },
  spa: {
    colors: {
      primary: "#41564a",
      muted: "#edf2e9",
      dark: "#1e3026",
      surface: "#f8faf6",
      ink: "#1e3026",
    },
    fonts: { primary: "Source Sans 3", secondary: "Cormorant Garamond" },
  },
  coach: {
    colors: {
      primary: "#59553c",
      muted: "#f5eddd",
      dark: "#29251e",
      surface: "#fcf8ee",
      ink: "#29251e",
    },
    fonts: { primary: "Manrope", secondary: "Newsreader" },
  },
  fitness: {
    colors: {
      primary: "#9b3d1e",
      muted: "#ffffff",
      dark: "#1a1d19",
      surface: "#faf8f2",
      ink: "#1a1d19",
    },
    fonts: { primary: "Barlow", secondary: "Syne" },
  },
  photography: {
    city: "Studio",
    colors: {
      primary: "#344853",
      muted: "#ffffff",
      dark: "#202627",
      surface: "#fffdfa",
      ink: "#202627",
    },
    fonts: { primary: "Karla", secondary: "Libre Baskerville" },
  },
  clinic: {
    colors: {
      primary: "#3e5b50",
      muted: "#ffffff",
      dark: "#21352e",
      surface: "#f7faf7",
      ink: "#21352e",
    },
    fonts: { primary: "Nunito Sans", secondary: "Lora" },
  },
  pet: {
    colors: {
      primary: "#765027",
      muted: "#f6efd8",
      dark: "#302518",
      surface: "#fffaf0",
      ink: "#302518",
    },
    fonts: { primary: "Nunito", secondary: "Fraunces" },
  },
  home_services: {
    colors: {
      primary: "#364d35",
      muted: "#ffffff",
      dark: "#20281d",
      surface: "#fcfaf4",
      ink: "#20281d",
    },
    fonts: { primary: "Work Sans", secondary: "Sora" },
  },
  professional: {
    colors: {
      primary: "#263d36",
      muted: "#ffffff",
      dark: "#182722",
      surface: "#fffdf7",
      ink: "#182722",
    },
    fonts: { primary: "IBM Plex Sans", secondary: "Newsreader" },
  },
  nails: {
    city: "Studio",
    colors: {
      primary: "#35242d",
      muted: "#ffffff",
      dark: "#241c20",
      surface: "#fffaf4",
      ink: "#241c20",
    },
    fonts: { primary: "Manrope", secondary: "Bodoni Moda" },
  },
  lash: {
    colors: {
      primary: "#6b493f",
      muted: "#f0eae4",
      dark: "#302522",
      surface: "#fcf8f3",
      ink: "#302522",
    },
    fonts: { primary: "Manrope", secondary: "Cormorant Garamond" },
  },

  // Series B - packs-v2 colors; fonts suggested
  salon_b: {
    colors: {
      primary: "#75513a",
      muted: "#f4ecdc",
      dark: "#2f261e",
      surface: "#fbf7ef",
      ink: "#2f261e",
    },
    fonts: { primary: "Karla", secondary: "Fraunces" },
  },
  tattoo_b: {
    colors: {
      primary: "#4c5b48",
      muted: "#ffffff",
      dark: "#252520",
      surface: "#faf8f2",
      ink: "#252520",
    },
    fonts: { primary: "Figtree", secondary: "Cormorant Garamond" },
  },
  spa_b: {
    colors: {
      primary: "#52654b",
      muted: "#eef2e7",
      dark: "#223125",
      surface: "#f8faf5",
      ink: "#223125",
    },
    fonts: { primary: "DM Sans", secondary: "Fraunces" },
  },
  coach_b: {
    colors: {
      primary: "#6b5140",
      muted: "#f5efe4",
      dark: "#2c231e",
      surface: "#fffaf5",
      ink: "#2c231e",
    },
    fonts: { primary: "Work Sans", secondary: "Lora" },
  },
  fitness_b: {
    colors: {
      primary: "#455340",
      muted: "#ffffff",
      dark: "#1f2a20",
      surface: "#fffef8",
      ink: "#1f2a20",
    },
    fonts: { primary: "Figtree", secondary: "Lora" },
  },
  photography_b: {
    colors: {
      primary: "#695848",
      muted: "#f4ece0",
      dark: "#2b2420",
      surface: "#fffdf8",
      ink: "#2b2420",
    },
    fonts: { primary: "Karla", secondary: "Cormorant Garamond" },
  },
  clinic_b: {
    colors: {
      primary: "#3e6652",
      muted: "#ffffff",
      dark: "#1c3028",
      surface: "#f8fbf8",
      ink: "#1c3028",
    },
    fonts: { primary: "Karla", secondary: "Lora" },
  },
  pet_b: {
    city: "Trail",
    colors: {
      primary: "#66563e",
      muted: "#f4efe2",
      dark: "#2b251b",
      surface: "#fffaf2",
      ink: "#2b251b",
    },
    fonts: { primary: "Figtree", secondary: "Fraunces" },
  },
  home_services_b: {
    colors: {
      primary: "#54604b",
      muted: "#ffffff",
      dark: "#273122",
      surface: "#fbfcf6",
      ink: "#273122",
    },
    fonts: { primary: "Figtree", secondary: "Libre Baskerville" },
  },
  professional_b: {
    colors: {
      primary: "#435c4b",
      muted: "#edf0e8",
      dark: "#1d3023",
      surface: "#fafcf8",
      ink: "#1d3023",
    },
    fonts: { primary: "Work Sans", secondary: "Newsreader" },
  },
  nails_b: {
    colors: {
      primary: "#70523f",
      muted: "#ffffff",
      dark: "#30261e",
      surface: "#fcf8f3",
      ink: "#30261e",
    },
    fonts: { primary: "Nunito Sans", secondary: "Fraunces" },
  },
  lash_b: {
    colors: {
      primary: "#725046",
      muted: "#f9f8f7",
      dark: "#2f2422",
      surface: "#fcf8f3",
      ink: "#2f2422",
    },
    fonts: { primary: "DM Sans", secondary: "Libre Baskerville" },
  },

  // Series C - packs-v3 colors; fonts suggested
  salon_c: {
    dark: true,
    colors: {
      primary: "#d4a49b",
      muted: "#342424",
      dark: "#241717",
      surface: "#342424",
      ink: "#f8eeee",
    },
    fonts: { primary: "Barlow", secondary: "Sora" },
  },
  tattoo_c: {
    dark: true,
    colors: {
      primary: "#c09f6e",
      muted: "#24211d",
      dark: "#161412",
      surface: "#24211d",
      ink: "#f5eddb",
    },
    fonts: { primary: "Barlow", secondary: "Oswald" },
  },
  spa_c: {
    colors: {
      primary: "#563f32",
      muted: "#f4ede2",
      dark: "#2d201a",
      surface: "#fcf8f2",
      ink: "#2d201a",
    },
    fonts: { primary: "Inter", secondary: "Cormorant Garamond" },
  },
  coach_c: {
    dark: true,
    colors: {
      primary: "#e6bd99",
      muted: "#3c2620",
      dark: "#2b1712",
      surface: "#3c2620",
      ink: "#fbf2e6",
    },
    fonts: { primary: "Figtree", secondary: "Oswald" },
  },
  fitness_c: {
    dark: true,
    colors: {
      primary: "#dba959",
      muted: "#282019",
      dark: "#17130f",
      surface: "#282019",
      ink: "#f6f0e6",
    },
    fonts: { primary: "Barlow Condensed", secondary: "Oswald" },
  },
  photography_c: {
    dark: true,
    city: "Field",
    colors: {
      primary: "#c4a769",
      muted: "#28282e",
      dark: "#16161c",
      surface: "#28282e",
      ink: "#f4f1ea",
    },
    fonts: { primary: "Barlow", secondary: "Archivo Black" },
  },
  clinic_c: {
    dark: true,
    colors: {
      primary: "#92c8b2",
      muted: "#263e3f",
      dark: "#162b2c",
      surface: "#263e3f",
      ink: "#f1f7f3",
    },
    fonts: { primary: "Manrope", secondary: "Barlow" },
  },
  pet_c: {
    dark: true,
    colors: {
      primary: "#d5b78d",
      muted: "#302921",
      dark: "#1d1914",
      surface: "#302921",
      ink: "#f5eee3",
    },
    fonts: { primary: "Inter", secondary: "Oswald" },
  },
  home_services_c: {
    dark: true,
    colors: {
      primary: "#dfc499",
      muted: "#2d2924",
      dark: "#1b1713",
      surface: "#2d2924",
      ink: "#f4ede1",
    },
    fonts: { primary: "Manrope", secondary: "Oswald" },
  },
  professional_c: {
    dark: true,
    colors: {
      primary: "#e0c594",
      muted: "#282019",
      dark: "#17130f",
      surface: "#282019",
      ink: "#f3eadb",
    },
    fonts: { primary: "Manrope", secondary: "Sora" },
  },
  nails_c: {
    dark: true,
    colors: {
      primary: "#dac7ae",
      muted: "#302525",
      dark: "#1d1717",
      surface: "#302525",
      ink: "#f6eee5",
    },
    fonts: { primary: "DM Sans", secondary: "Oswald" },
  },
  lash_c: {
    dark: true,
    colors: {
      primary: "#c9aa98",
      muted: "#35292a",
      dark: "#241b1c",
      surface: "#35292a",
      ink: "#f9f1ec",
    },
    fonts: { primary: "Manrope", secondary: "Syne" },
  },

  // Series D - packs-v4.mjs (colors + fonts from HTML)
  salon_d: {
    city: "Nashville",
    colors: {
      primary: "#7a4d35",
      muted: "#ffffff",
      dark: "#29221d",
      surface: "#fdfaf6",
      ink: "#29221d",
    },
    fonts: { primary: "Work Sans", secondary: "Prata" },
  },
  tattoo_d: {
    city: "Portland",
    colors: {
      primary: "#514534",
      muted: "#f0eee7",
      dark: "#20201e",
      surface: "#fcfbf7",
      ink: "#20201e",
    },
    fonts: { primary: "Inter", secondary: "Archivo Black" },
  },
  spa_d: {
    city: "Seattle",
    colors: {
      primary: "#425951",
      muted: "#f6faf9",
      dark: "#192d26",
      surface: "#f9fbf8",
      ink: "#192d26",
    },
    fonts: { primary: "Source Sans 3", secondary: "Lora" },
  },
  coach_d: {
    city: "Chicago",
    colors: {
      primary: "#425442",
      muted: "#f5f8f7",
      dark: "#1d2b20",
      surface: "#fafcf7",
      ink: "#1d2b20",
    },
    fonts: { primary: "Karla", secondary: "Literata" },
  },
  fitness_d: {
    colors: {
      primary: "#314a54",
      muted: "#f4f8fa",
      dark: "#1a2023",
      surface: "#fafcfc",
      ink: "#1a2023",
    },
    fonts: { primary: "DM Sans", secondary: "Sora" },
  },
  photography_d: {
    city: "Denver",
    colors: {
      primary: "#514038",
      muted: "#ffffff",
      dark: "#29231f",
      surface: "#fffdf9",
      ink: "#29231f",
    },
    fonts: { primary: "Inter", secondary: "Newsreader" },
  },
  clinic_d: {
    colors: {
      primary: "#4a5e55",
      muted: "#eff0ea",
      dark: "#202b27",
      surface: "#fafbf7",
      ink: "#202b27",
    },
    fonts: { primary: "DM Sans", secondary: "Newsreader" },
  },
  pet_d: {
    city: "Boulder",
    colors: {
      primary: "#3d5d52",
      muted: "#f5faf7",
      dark: "#1d3028",
      surface: "#f8fbf7",
      ink: "#1d3028",
    },
    fonts: { primary: "Nunito", secondary: "Newsreader" },
  },
  home_services_d: {
    city: "Philadelphia",
    colors: {
      primary: "#3e5850",
      muted: "#e9efeb",
      dark: "#1e3029",
      surface: "#f8fbf8",
      ink: "#1e3029",
    },
    fonts: { primary: "Karla", secondary: "Newsreader" },
  },
  professional_d: {
    city: "Ledger Lane",
    colors: {
      primary: "#6a4e3e",
      muted: "#ffffff",
      dark: "#2e241f",
      surface: "#fcf9f4",
      ink: "#2e241f",
    },
    fonts: { primary: "Work Sans", secondary: "Cormorant Garamond" },
  },
  nails_d: {
    city: "Austin",
    colors: {
      primary: "#414d48",
      muted: "#ebefeb",
      dark: "#1e2924",
      surface: "#f9fbf8",
      ink: "#1e2924",
    },
    fonts: { primary: "Figtree", secondary: "Newsreader" },
  },
  lash_d: {
    city: "Chicago",
    colors: {
      primary: "#675045",
      muted: "#f5f0e8",
      dark: "#2a2220",
      surface: "#fffbf5",
      ink: "#2a2220",
    },
    fonts: { primary: "Nunito Sans", secondary: "Cormorant Garamond" },
  },
};

function isLightHex(hex: string) {
  const raw = hex.replace("#", "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;

  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function contrastInk(hex: string, light = "#ffffff", dark = "#0f172a") {
  return isLightHex(hex) ? dark : light;
}

/** Build a full `StylingConfiguration` from pack HTML tokens (preview / install base). */
export function packThemeToStyling(theme: PackTheme): StylingConfiguration {
  const { colors, fonts, dark } = theme;
  const primary = colors.primary;
  const accent = colors.accent ?? colors.primary;
  const muted = colors.muted ?? (dark ? "#18181b" : "#f8fafc");
  const surface = colors.surface ?? (dark ? "#27272a" : "#ffffff");
  const ink = colors.ink ?? (dark ? "#fafafa" : "#0f172a");
  const darkBg = colors.dark ?? (dark ? "#09090b" : "#0f172a");
  const background = dark ? darkBg : muted;
  const foreground = ink;
  const primaryForeground = contrastInk(primary, "#ffffff", darkBg);
  const accentForeground = contrastInk(accent, "#ffffff", darkBg);

  const colorEntries: NonNullable<StylingConfiguration["colors"]> = [
    { type: "background", value: background },
    { type: "foreground", value: foreground },
    { type: "card", value: surface },
    { type: "card-foreground", value: foreground },
    { type: "popover", value: surface },
    { type: "popover-foreground", value: foreground },
    { type: "primary", value: primary },
    { type: "primary-foreground", value: primaryForeground },
    { type: "secondary", value: accent },
    { type: "secondary-foreground", value: accentForeground },
    { type: "muted", value: muted },
    {
      type: "muted-foreground",
      value: contrastInk(muted, "#e2e8f0", "#4b5563"),
    },
    { type: "accent", value: accent },
    { type: "accent-foreground", value: accentForeground },
    { type: "border", value: dark ? "#3f3f46" : "#e2e8f0" },
  ];

  return {
    colors: colorEntries,
    fonts: {
      primary: fonts.primary as NonNullable<
        StylingConfiguration["fonts"]
      >["primary"],
      secondary: fonts.secondary as NonNullable<
        StylingConfiguration["fonts"]
      >["secondary"],
    },
  };
}

export function getPackSuggestedStyling(
  packId: WebsitePackId,
): StylingConfiguration {
  return packThemeToStyling(PACK_THEMES[packId]);
}

/** Apply the selected pack's visual identity while preserving other settings. */
export function mergePackStylingForInstall(
  packId: WebsitePackId,
  existing?: StylingConfiguration | null,
): StylingConfiguration {
  const pack = getPackSuggestedStyling(packId);
  return {
    ...existing,
    colors: pack.colors,
    fonts: { ...existing?.fonts, ...pack.fonts },
  };
}

/** Org/user styling wins; pack suggested fills gaps (preview base). */
export function mergePackStylingBase(
  packId: WebsitePackId,
  override?: StylingConfiguration | null,
): StylingConfiguration {
  const base = getPackSuggestedStyling(packId);
  if (!override) return base;

  const colorTypes = new Set((override.colors ?? []).map((c) => c.type));
  const colors = [
    ...(base.colors ?? []).filter((c) => !colorTypes.has(c.type)),
    ...(override.colors ?? []),
  ];

  return {
    ...base,
    ...override,
    colors,
    fonts: {
      ...base.fonts,
      ...override.fonts,
    },
  };
}

/** Parse `Layout_salon_d_home` → pack id. */
export function packIdFromLayoutTemplateKey(
  templateKey: string,
): WebsitePackId | null {
  const match = /^Layout_(.+)_(home|booking|service|about|terms)$/.exec(
    templateKey,
  );

  if (!match) return null;

  const id = match[1] as WebsitePackId;
  return id in PACK_THEMES ? id : null;
}
