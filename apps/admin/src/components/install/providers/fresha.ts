import { createProvider } from "./provider";
import { array, baseData, finishData, record, text } from "./shared";
import type { BusinessImportProvider } from "./types";

function parse(html: string) {
  const state = baseData(html);
  const { meta, next } = state;
  const queries = array(next.props?.pageProps?.dehydratedState?.queries);
  const location = record(
    queries.map((q) => q?.state?.data?.result?.location).find(Boolean),
  );

  state.name = text(location.name || state.name, 128);
  state.about = text(location.description || state.about, 1024);
  state.currency = text(location.currency || state.currency, 3);
  state.country = text(location.countryCode || state.country, 2);
  const businessType = text(location.primaryBusinessType?.name).toLowerCase();
  if (/lash|brow|beauty|esthetic/.test(businessType)) {
    state.industry = "beauty-salon";
  } else if (/barber|hair/.test(businessType)) state.industry = "hair-salon";
  else if (/nail/.test(businessType)) state.industry = "nail-salon";
  else if (/tattoo/.test(businessType)) state.industry = "tattoo-parlor";
  else if (/spa/.test(businessType)) state.industry = "day-spa";

  state.images = array(location.galleryDesktopLargeImages).map((i) =>
    text(i.url, 2048),
  );

  // Featured repeats services in their real categories.
  for (const category of array(location.services).filter(
    (c) => c.name !== "Featured",
  )) {
    for (const s of array(category.items)) {
      if (s.__typename === "Service") {
        state.rows.push({
          name: s.name,
          description: s.description,
          group: category.name,
          duration: Number(s.minInSeconds) / 60,
          price: s.priceType === "FIXED" ? s.retailPrice?.value : undefined,
        });
      }
    }
  }

  return finishData(state);
}

export const freshaProvider: BusinessImportProvider = createProvider({
  id: "fresha",
  listing: {
    hosts: ["fresha.com", "www.fresha.com"],
    path: /^\/a\/[a-z0-9-]+\/?$/i,
  },
  imageHosts: ["images.fresha.com"],
  parse,
});
