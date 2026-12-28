import { TemplateDefinition } from "@hacado/builder/types";
import { BlogTemplates } from "../apps/blog/blocks/templates";
import { BLOG_APP_NAME } from "../apps/blog/const";
import { GoogleBusinessProfileTemplates } from "../apps/google-business-profile/blocks/templates";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "../apps/google-business-profile/const";
import { InstagramTemplates } from "../apps/instagram/blocks/templates";
import { INSTAGRAM_APP_NAME } from "../apps/instagram/const";

export const AppsBlocksTemplates: Record<
  string,
  (
    appName: string,
    appId: string,
  ) => {
    [name: string]: {
      configuration: TemplateDefinition;
      allowedInFooter: boolean;
    };
  }
> = {
  [BLOG_APP_NAME]: (appName: string, appId: string) =>
    Object.fromEntries(
      Object.entries(BlogTemplates(appName, appId)).map(([name, template]) => [
        name,
        {
          configuration: template,
          allowedInFooter: false,
        },
      ]),
    ),
  [INSTAGRAM_APP_NAME]: (appName: string, appId: string) =>
    Object.fromEntries(
      Object.entries(InstagramTemplates(appName, appId)).map(
        ([name, template]) => [
          name,
          {
            configuration: template,
            allowedInFooter: false,
          },
        ],
      ),
    ),
  [GOOGLE_BUSINESS_PROFILE_APP_NAME]: (appName: string, appId: string) =>
    Object.fromEntries(
      Object.entries(GoogleBusinessProfileTemplates(appName, appId)).map(
        ([name, template]) => [
          name,
          {
            configuration: template,
            allowedInFooter: false,
          },
        ],
      ),
    ),
};
