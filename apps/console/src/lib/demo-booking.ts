import type {
  AppointmentChoice,
  PublicStaffMember,
} from "@hacado/types/booking";
import type {
  BookingCatalogGroup,
  BookingCatalogNode,
} from "@hacado/types/configuration/booking";
import type { DemoGenerationContext } from "./types";

const memberId = "demo-specialist";
export const demoMembers: PublicStaffMember[] = [
  { id: memberId, name: "Demo specialist", image: null },
];

export function demoServices(
  services: DemoGenerationContext["services"],
): AppointmentChoice[] {
  return services.map((service, index) => ({
    _id: `demo-service-${index}`,
    name: service.name,
    description: service.description ?? "",
    durationType: "fixed",
    duration: service.durationMinutes ?? 30,
    price: service.price,
    staff: [{ memberId }],
    addons: [],
    isAutoConfirm: "inherit",
    isOnline: false,
    requireDeposit: "inherit",
    organizationId: "demo",
    updatedAt: new Date(0),
    tips: { mode: "off", presets: [] },
  }));
}

export function demoBookingCatalog(
  services: DemoGenerationContext["services"],
): BookingCatalogNode[] | undefined {
  if (!services.some((service) => service.group?.trim())) return undefined;

  const nodes: BookingCatalogNode[] = [];
  const groups = new Map<string, BookingCatalogGroup>();
  services.forEach((service, index) => {
    const serviceId = `demo-service-${index}`;
    const node: BookingCatalogNode = {
      type: "service",
      id: serviceId,
      serviceId,
    };

    const name = service.group?.trim();
    if (!name) {
      nodes.push(node);
      return;
    }

    const key = name.toLowerCase();
    let group = groups.get(key);
    if (!group) {
      group = {
        type: "group",
        id: `demo-group-${groups.size}`,
        name,
        children: [],
      };

      groups.set(key, group);
      nodes.push(group);
    }

    group.children.push(node);
  });

  return nodes;
}
