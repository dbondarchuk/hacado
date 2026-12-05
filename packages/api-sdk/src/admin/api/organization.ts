import { okStatus } from "@hacado/types/general";
import { OrganizationDomainInput } from "../schemas";
import { throwIfNeedsReauth } from "./apps";
import { fetchAdminApi } from "./utils";

export const setCustomDomain = async (payload: OrganizationDomainInput) => {
  try {
    const response = await fetchAdminApi("/organization/domain", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    return response.json<typeof okStatus>();
  } catch (error) {
    return throwIfNeedsReauth(error, payload.domain);
  }
};

export const deleteCustomDomain = async () => {
  try {
    const response = await fetchAdminApi("/organization/domain", {
      method: "DELETE",
    });

    return response.json<typeof okStatus>();
  } catch (error) {
    return throwIfNeedsReauth(error);
  }
};
