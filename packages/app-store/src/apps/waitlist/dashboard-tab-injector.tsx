import { DashboardTabInjectorApp } from "@hacado/types/apps";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
} from "./translations/types";
import { WaitlistTab } from "./views/waitlist-tab";
import { WaitlistTabSkeleton } from "./views/waitlist-tab-skeleton";

export const WaitlistNotificationDashboardTabInjector: DashboardTabInjectorApp<
  WaitlistAdminNamespace,
  WaitlistAdminKeys
> = {
  items: [
    {
      order: 100,
      href: "waitlist",
      label: "app_waitlist_admin.tab.title",
      subtitleKey: "app_waitlist_admin.tab.subtitle",
      notificationsCountKey: "waitlist_entries",
      skeleton: () => <WaitlistTabSkeleton />,
      view: (props) => <WaitlistTab {...props} />,
    },
  ],
};
