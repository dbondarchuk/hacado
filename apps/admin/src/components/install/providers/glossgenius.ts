import { createProvider } from "./provider";
import { array, baseData, finishData, record, text } from "./shared";
import type { BusinessImportProvider } from "./types";

function parse(html: string) {
  const state = baseData(html);
  const { meta, next } = state;
  const user = record(next.props?.serverContext?.publicUser);
  state.name = text(user.business_name || state.name, 128);
  state.about = text(user.about || state.about, 1024);
  state.logo = text(user.organization_brand_logo, 2048);
  state.images = [text(user.cover_image_original, 2048)];
  for (const member of array(user.users)) {
    for (const s of array(member.services)) {
      state.rows.push({
        name: s.name,
        description: s.description,
        group: s.category_name === "None" ? "" : s.category_name,
        duration: s.total_duration,
        price: s.price_varies || s.price_hidden ? undefined : Number(s.price),
      });
    }
  }

  return finishData(state);
}

export const glossgeniusProvider: BusinessImportProvider = createProvider({
  id: "glossgenius",
  listing: { subdomain: "glossgenius.com" },
  imageHosts: ["static.glossgenius.com"],
  parse,
});
