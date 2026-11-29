import { getI18nAsync } from "@hacado/i18n/server";
import { IConnectedAppProps } from "@hacado/types/apps";
import { TabEmptyState } from "@hacado/ui-admin-kit/page";
import { Link } from "@hacado/ui/link";
import { DateTime } from "luxon";
import React, { cache, Suspense } from "react";
import { WaitlistEntry } from "../models";
import { WaitlistRepositoryService } from "../service/repository-service";
import { suggestSlotsForWaitlistEntries } from "../suggested-slot";
import {
  WaitlistAdminKeys,
  waitlistAdminNamespace,
  WaitlistAdminNamespace,
} from "../translations/types";
import {
  WaitlistOfferButtons,
  WaitlistOfferButtonsSkeleton,
} from "./components/waitlist-offer-buttons";
import { WaitlistTabRow } from "./components/waitlist-tab-row";

const loadSuggestedSlots = cache(
  async (
    organizationId: string,
    timeZone: string,
    entries: WaitlistEntry[],
    bookingService: IConnectedAppProps["services"]["bookingService"],
  ) =>
    suggestSlotsForWaitlistEntries(entries, bookingService, timeZone).then(
      (map) => {
        const serialized = new Map<string, string[]>();

        for (const [entryId, slots] of map) {
          serialized.set(
            entryId,
            slots.map((slot) => slot.toISOString()),
          );
        }

        return serialized;
      },
    ),
);

async function WaitlistEntryOfferActions({
  entryId,
  organizationId,
  timeZone,
  entries,
  bookingService,
}: {
  entryId: string;
  organizationId: string;
  timeZone: string;
  entries: WaitlistEntry[];
  bookingService: IConnectedAppProps["services"]["bookingService"];
}) {
  const suggestedSlots = await loadSuggestedSlots(
    organizationId,
    timeZone,
    entries,
    bookingService,
  );

  const slots = suggestedSlots.get(entryId) ?? [];

  if (slots.length === 0) {
    return null;
  }

  return <WaitlistOfferButtons entryId={entryId} slots={slots} />;
}

export const WaitlistTab: React.FC<{
  appId: string;
  props: IConnectedAppProps;
}> = async ({ appId, props }) => {
  const t = await getI18nAsync<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const beforeNow = DateTime.now().toJSDate();
  const repositoryService = new WaitlistRepositoryService(
    appId,
    props.organizationId,
    props.getDbConnection,
    props.services,
  );

  const [waitlistEntries, { timeZone }] = await Promise.all([
    repositoryService.getWaitlistEntries({
      limit: 24,
      sort: [{ id: "createdAt", desc: false }],
      range: {
        start: beforeNow,
      },
      status: ["active"],
    }),
    props.services.configurationService.getConfiguration("general"),
  ]);

  if (waitlistEntries.total === 0) {
    return (
      <TabEmptyState
        title={t("tab.allClear")}
        description={t("tab.allClearDescription")}
        action={
          <Link
            href="/dashboard"
            button
            variant="default"
            className="rounded-full px-5"
          >
            {t("tab.returnToOverview")}
          </Link>
        }
      />
    );
  }

  const entries = waitlistEntries.items;

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      {entries.map((entry, index) => (
        <WaitlistTabRow
          key={entry._id}
          appId={appId}
          entry={entry}
          className={index > 0 ? "border-t border-border/70" : undefined}
          offerActions={
            <Suspense fallback={<WaitlistOfferButtonsSkeleton />}>
              <WaitlistEntryOfferActions
                entryId={entry._id}
                organizationId={props.organizationId}
                timeZone={timeZone}
                entries={entries}
                bookingService={props.services.bookingService}
              />
            </Suspense>
          }
        />
      ))}
    </div>
  );
};
