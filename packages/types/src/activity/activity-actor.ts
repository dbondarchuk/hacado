/** Aggregated on the server for list / feed (no i18n here - labels are applied in UI). */
export type ActivityActorDisplay =
  | { kind: "system" }
  | {
      kind: "member";
      memberId: string;
      name: string;
      apiKey?: {
        id: string;
        name: string | null;
        preview: string | null;
      } | null;
    }
  | { kind: "visitor"; name: string }
  | { kind: "customer"; customerId: string; name: string; isDeleted?: boolean };
