import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "../const";
import type {
  PrefixedKeys as GoogleBusinessProfileAdminAllKeys,
  Keys as GoogleBusinessProfileAdminKeys,
} from "./en/admin.keys";

export type {
  GoogleBusinessProfileAdminAllKeys,
  GoogleBusinessProfileAdminKeys,
};

export const googleBusinessProfileAdminNamespace =
  `app_${GOOGLE_BUSINESS_PROFILE_APP_NAME}_admin` as const;

export type GoogleBusinessProfileAdminNamespace =
  typeof googleBusinessProfileAdminNamespace;
