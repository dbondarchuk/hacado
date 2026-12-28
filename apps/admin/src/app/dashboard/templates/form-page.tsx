import { getServicesContainer, getWebsiteUrl } from "@/app/utils";
import { TemplateForm } from "@/components/admin/templates/form";
import { customTextTemplatesAllowed } from "@/lib/sms/custom-text-templates";
import { replaceUndefinedWithNull } from "@hacado/ai-builder-core";
import { getI18nAsync } from "@hacado/i18n/server";
import { DemoArguments, IDemoArgumentsProvider } from "@hacado/types/apps";
import { CommunicationChannel } from "@hacado/types/communication";
import { Template, TemplatesTemplate } from "@hacado/types/templates";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { demoAppointment, demoOtp } from "@hacado/utils/fixtures";
import { getTemplateArguments } from "@hacado/utils/template-arguments";
import { getAdminUrl } from "@hacado/utils/website";
import { notFound } from "next/navigation";
import React from "react";
import { getTemplate } from "./cached";
import { getAllTemplates } from "./utils";

export const TemplateFormPage: React.FC<
  | ({
      type: CommunicationChannel;
    } & (
      | {
          templateId: string;
        }
      | {
          cloneFromId: string;
        }
    ))
  | {
      id: string;
    }
> = async (props) => {
  const t = await getI18nAsync("admin");
  const servicesContainer = await getServicesContainer();
  const adminUrl = getAdminUrl();
  const websiteUrl = await getWebsiteUrl();

  const config = await servicesContainer.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  const demoEmailArgumentsArray =
    await servicesContainer.connectedAppsService.invokeAppsByScope<
      IDemoArgumentsProvider,
      DemoArguments
    >("demo-arguments-provider", async (app, service) => {
      return (await service.getDemoArguments?.(app)) ?? {};
    });

  const demoEmailArguments = demoEmailArgumentsArray
    .filter((val) => !!val)
    .reduce((acc, curr) => {
      return { ...acc, ...curr };
    }, {});

  const demoArguments = replaceUndefinedWithNull(
    (await getTemplateArguments(
      servicesContainer,
      {
        appointment: demoAppointment,
        config,
        adminUrl,
        websiteUrl,
        customer: demoAppointment.customer,
        locale: config.brand.language,
        additionalProperties: {
          otp: demoOtp,
          ...Object.fromEntries(
            Object.entries(demoEmailArguments).filter(
              ([key]) => key !== "bookingLink" && key !== "manageLink",
            ),
          ),
        },
      },
      { mode: "preview" },
    )) as Record<string, unknown>,
  );

  let initialData: Template | undefined;
  let type: CommunicationChannel;
  let template: TemplatesTemplate | undefined;
  if ("id" in props && props.id) {
    const data = await getTemplate(props.id);
    if (!data) {
      notFound();
    }

    initialData = data;
    type = data.type;
  } else if ("cloneFromId" in props && props.cloneFromId) {
    const data = await getTemplate(props.cloneFromId);
    if (!data) {
      notFound();
    }

    type = data.type;
    template = data;
  } else {
    type = "type" in props ? (props.type ?? "email") : "email";
    if ("templateId" in props && props.templateId) {
      const locale = config.brand.language;
      const allTemplates = await getAllTemplates(type, locale);

      const possibleTemplate = allTemplates.find(
        (template) => template.id === props.templateId,
      )?.template;

      if (!possibleTemplate) {
        notFound();
      }

      template = possibleTemplate;
    }
  }

  if (type === "text-message" && !(await customTextTemplatesAllowed())) {
    notFound();
  }

  const breadcrumbItems = [
    { title: t("navigation.dashboard"), link: "/dashboard" },
    {
      title: t("navigation.communications"),
      link: "/dashboard/communication-logs",
    },
    { title: t("navigation.templates"), link: "/dashboard/templates" },
    {
      title: t(`common.labels.channel.${type}`),
      link: `/dashboard/templates?type=${encodeURIComponent(type)}`,
    },
  ];

  if (initialData) {
    breadcrumbItems.push({
      title: t("templates.editPage.title"),
      link: `/dashboard/templates/${initialData._id}`,
    });
  } else {
    breadcrumbItems.push({
      title: t("templates.newPage.title", {
        type: t(`common.labels.channel.${type}`),
      }),
      link: `/dashboard/templates/${type}/new`,
    });
  }

  return (
    <>
      <Breadcrumbs items={breadcrumbItems} />
      {initialData ? (
        <TemplateForm args={demoArguments} initialData={initialData} />
      ) : (
        <TemplateForm args={demoArguments} type={type} template={template} />
      )}
    </>
  );
};
