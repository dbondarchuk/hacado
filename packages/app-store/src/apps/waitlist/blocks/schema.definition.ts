import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import type { BuilderKeys } from "@hacado/i18n/keys";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
} from "../translations/types";
import { BookingWithWaitlistPropsDefaults as ModernBookingWithWaitlistPropsDefaults } from "./modern/booking-with-waitlist/schema";
import { WaitlistPropsDefaults as ModernWaitlistPropsDefaults } from "./modern/waitlist/schema";
import { BookingWithWaitlistPropsDefaults as SimpleBookingWithWaitlistPropsDefaults } from "./simple/booking-with-waitlist/schema";
import { WaitlistPropsDefaults as SimpleWaitlistPropsDefaults } from "./simple/waitlist/schema";

export const WaitlistEditorsDefinition = {
  WaitlistModern: {
    displayName:
      "app_waitlist_admin.block.modern.waitlist.displayName" satisfies AllKeys<
        WaitlistAdminNamespace,
        WaitlistAdminKeys
      >,
    defaultValue: ModernWaitlistPropsDefaults,
    category: "builder.pageBuilder.blocks.categories.booking" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["booking", "waitlist", "block"],
    tags: ["booking", "waitlist"],
    allowedBuilderTypes: ["page"],
  },
  BookingModern: {
    displayName:
      "app_waitlist_admin.block.modern.bookingWithWaitlist.displayName" satisfies AllKeys<
        WaitlistAdminNamespace,
        WaitlistAdminKeys
      >,
    defaultValue: ModernBookingWithWaitlistPropsDefaults,
    category: "builder.pageBuilder.blocks.categories.booking" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["booking", "waitlist", "block"],
    tags: ["booking", "waitlist"],
    allowedBuilderTypes: ["page"],
  },
  WaitlistSimple: {
    displayName:
      "app_waitlist_admin.block.simple.waitlist.displayName" satisfies AllKeys<
        WaitlistAdminNamespace,
        WaitlistAdminKeys
      >,
    defaultValue: SimpleWaitlistPropsDefaults,
    category: "builder.pageBuilder.blocks.categories.booking" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["booking", "waitlist", "block"],
    tags: ["booking", "waitlist"],
    allowedBuilderTypes: ["page"],
  },
  BookingSimple: {
    displayName:
      "app_waitlist_admin.block.simple.bookingWithWaitlist.displayName" satisfies AllKeys<
        WaitlistAdminNamespace,
        WaitlistAdminKeys
      >,
    defaultValue: SimpleBookingWithWaitlistPropsDefaults,
    category: "builder.pageBuilder.blocks.categories.booking" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["booking", "waitlist", "block"],
    tags: ["booking", "waitlist"],
    allowedBuilderTypes: ["page"],
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;

export const WaitlistBlocksDefaultMetadata = (
  appName: string,
  appId: string,
) => ({
  waitlistAppId: appId,
});
