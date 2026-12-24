import { runSiteLook as runSharedSiteLook } from "@hacado/avo-runtime/site-look";
import { getI18nAsync } from "@hacado/i18n/server";

type SiteLookInput = Omit<
  Parameters<typeof runSharedSiteLook>[0],
  "challengeText"
>;

export function runSiteLook(input: SiteLookInput) {
  return runSharedSiteLook({
    ...input,
    challengeText: async () => {
      const t = await getI18nAsync("admin");
      return {
        question: t("avo.siteLook.screenshotLinkQuestion"),
        reason: t("avo.siteLook.screenshotLinkReason"),
        label: t("avo.siteLook.screenshotLinkLabel"),
      };
    },
  });
}
