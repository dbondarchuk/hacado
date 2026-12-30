import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { GoogleBusinessProfileConfiguration } from "../models";

/** Apply only fields for the location that produced them, without replacing other data. */
export async function updateLocationData(
  props: IConnectedAppProps,
  app: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  patch: Partial<GoogleBusinessProfileConfiguration>,
): Promise<boolean> {
  const locationName = app.data?.locationName;
  if (!locationName) return false;

  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) unset[`data.${key}`] = "";
    else set[`data.${key}`] = value;
  }

  const db = await props.getDbConnection();
  const result = await db.collection("connected-apps").updateOne(
    {
      _id: app._id as any,
      organizationId: props.organizationId,
      "data.locationName": locationName,
    },
    {
      ...(Object.keys(set).length ? { $set: set } : {}),
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    },
  );

  return result.matchedCount > 0;
}
