import { getConfig } from "@hacado/i18n/request";

export default getConfig(async () => ({
  locale: "en",
  includeAdmin: true,
  includeInstall: true,
}));
