import { INSTAGRAM_APP_NAME } from "../const";
import type {
  PrefixedKeys as InstagramAdminAllKeys,
  Keys as InstagramAdminKeys,
} from "./en/admin.keys";

export type { InstagramAdminAllKeys, InstagramAdminKeys };

export const instagramAdminNamespace =
  `app_${INSTAGRAM_APP_NAME}_admin` as const;

export type InstagramAdminNamespace = typeof instagramAdminNamespace;
