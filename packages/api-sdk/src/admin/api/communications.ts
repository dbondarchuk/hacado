import {
  SendCommunicationRequest,
  type TemplateResourceDefinition,
  type TemplateResourceReference,
} from "@hacado/types/communication";
import { okStatus } from "@hacado/types/general";
import { fetchAdminApi } from "./utils";

export type CommunicationResourceTarget =
  | { customerId: string }
  | { appointmentId: string };

export async function getCommunicationResourceDefinitions(
  target: CommunicationResourceTarget,
) {
  const result = await fetchAdminApi("/communications/resources", {
    method: "POST",
    body: JSON.stringify(target),
  });

  return result.json<{ definitions: TemplateResourceDefinition[] }>({
    parseDates: false,
  });
}

export async function listCommunicationResourceOptions(
  target: CommunicationResourceTarget,
  provider: string,
  asset: string,
  page: number,
  search?: string,
) {
  const result = await fetchAdminApi("/communications/resources", {
    method: "POST",
    body: JSON.stringify({ ...target, provider, asset, page, search }),
  });

  return result.json<{
    items: Array<{
      value: string;
      label: string;
      binding: TemplateResourceReference;
      arguments: Record<string, unknown>;
    }>;
    hasMore: boolean;
  }>({ parseDates: false });
}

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
