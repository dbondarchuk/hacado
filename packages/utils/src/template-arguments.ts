import type {
  ITemplateArgumentsProvider,
  TemplateArgumentsContext,
} from "@hacado/types/apps";
import type { Appointment } from "@hacado/types/booking";
import type { IServicesContainer } from "@hacado/types/services";
import {
  getArguments,
  type GetArgumentsResult,
  type Props,
} from "./get-arguments";

/** Resolve common and app arguments before formatting a template's event data. */
export async function getTemplateArguments<
  TAppointment extends Appointment | null | undefined,
  TAdditional extends Record<string | number, any> | undefined,
>(
  services: Pick<IServicesContainer, "pagesService" | "connectedAppsService">,
  props: Props<TAppointment, TAdditional>,
  options?: { mode?: "send" | "preview"; event?: string },
): Promise<
  GetArgumentsResult<TAppointment, TAdditional> & {
    bookingLink?: string;
    manageLink?: string;
    reviewLink?: string;
    apps: Record<string, Record<string, unknown>>;
  }
> {
  const context: TemplateArgumentsContext = {
    mode: options?.mode ?? "send",
    websiteUrl: props.websiteUrl,
    customerId: props.customer?._id,
    appointmentId: props.appointment?._id,
    event: options?.event,
  };

  const [bookingLink, manageLink, appResults] = await Promise.all([
    services.pagesService.findBookingUrl(props.websiteUrl),
    services.pagesService.findManageAppointmentUrl(props.websiteUrl),
    services.connectedAppsService.invokeAppsByScope<
      ITemplateArgumentsProvider,
      { id: string; arguments: Record<string, unknown> } | undefined
    >("template-arguments-provider", async (app, provider) => {
      if (app.status !== "connected") return undefined;

      return {
        id: app._id,
        arguments: await provider.getTemplateArguments(app, context),
      };
    }),
  ]);

  const apps = Object.fromEntries(
    appResults
      .filter((result) => result != null)
      .map((result) => [result.id, result.arguments]),
  );

  if (
    props.additionalProperties &&
    Object.hasOwn(props.additionalProperties, "apps")
  ) {
    throw new Error("The apps template argument is reserved for app providers");
  }

  return getArguments({
    ...props,
    additionalProperties: {
      bookingLink,
      manageLink,
      reviewLink: firstAppStringArg(apps, "reviewLink"),
      apps,
      ...props.additionalProperties,
    },
  }) as GetArgumentsResult<TAppointment, TAdditional> & {
    bookingLink?: string;
    manageLink?: string;
    reviewLink?: string;
    apps: Record<string, Record<string, unknown>>;
  };
}

function firstAppStringArg(
  apps: Record<string, Record<string, unknown>>,
  key: string,
): string | undefined {
  for (const value of Object.values(apps)) {
    const candidate = value?.[key];
    if (typeof candidate === "string" && candidate) return candidate;
  }
}
