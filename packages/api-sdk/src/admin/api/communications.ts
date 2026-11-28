import { SendCommunicationRequest } from "@hacado/types/communication";
import { okStatus } from "@hacado/types/general";
import { fetchAdminApi } from "./utils";

export const sendCustomerMessage = async (
  request: SendCommunicationRequest,
) => {
  console.debug("Sending customer message", {
    request,
  });

  const result = await fetchAdminApi("/communications", {
    method: "POST",
    body: JSON.stringify(request),
  });

  const data = await result.json<typeof okStatus>();
  return data;
};

export const previewCustomerMessage = async (
  request: SendCommunicationRequest | Record<string, unknown>,
) => {
  console.debug("Previewing customer message", {
    request,
  });

  const result = await fetchAdminApi("/communications/preview", {
    method: "POST",
    body: JSON.stringify(request),
  });

  const data = await result.json<{
    subject: string;
    html: string;
    args: Record<string, unknown>;
  }>();

  return data;
};
