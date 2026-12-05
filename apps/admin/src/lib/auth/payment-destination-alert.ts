import { getMemberLanguageForUser } from "@/lib/auth/member-language";
import { sendEmail } from "@/utils/email/send-email";
import { getLoggerFactory } from "@hacado/logger";
import { MEMBERS_COLLECTION_NAME } from "@hacado/services/collections";
import { getDbConnection } from "@hacado/services/database";
import type { OrganizationMember } from "@hacado/types/users";
import { getAdminUrl } from "@hacado/utils/website";

const ACTION_LABELS: Record<string, string> = {
  "payment-credentials-change": "Payment credentials updated",
  "payment-reconnect": "Payment app reconnected",
  "app-disconnect": "Payment app disconnected",
  "payment-default-change": "Default payment app changed",
};

export async function notifyOwnersAdminsPaymentDestinationChange(input: {
  organizationId: string;
  organizationName: string;
  action: keyof typeof ACTION_LABELS | string;
  appName: string;
  actorName: string;
  actorEmail: string;
  ip: string | null;
}) {
  const logger = getLoggerFactory("PaymentDestinationAlert")("notify");
  const db = await getDbConnection();
  const recipients = await db
    .collection<OrganizationMember>(MEMBERS_COLLECTION_NAME)
    .find({
      organizationId: input.organizationId,
      status: "active",
      role: { $in: ["owner", "admin"] },
    })
    .project({ email: 1, name: 1, userId: 1, role: 1, language: 1 })
    .toArray();

  const owners = recipients.filter((m) => m.role === "owner");
  const admins = recipients.filter((m) => m.role === "admin");
  // Always include owners; admins are additional (owners win on email collision).
  const unique = new Map<string, (typeof recipients)[number]>();

  for (const member of [...owners, ...admins]) {
    if (!member.email) continue;

    const key = member.email.toLowerCase();

    if (!unique.has(key)) {
      unique.set(key, member);
    }
  }

  const activityUrl = `${getAdminUrl()}/dashboard/activity`;
  const attemptedAt = new Date().toISOString();
  const actionLabel = ACTION_LABELS[input.action] || String(input.action);

  await Promise.all(
    [...unique.values()].map(async (member) => {
      try {
        const language = member.userId
          ? await getMemberLanguageForUser(
              String(member.userId),
              input.organizationId,
            )
          : member.language || "en";

        await sendEmail("paymentDestinationAlert", member.email, language, {
          name: member.name || member.email,
          organizationName: input.organizationName,
          actionLabel,
          appName: input.appName,
          actorName: input.actorName,
          actorEmail: input.actorEmail,
          attemptedAt,
          ip: input.ip || "unknown",
          activityUrl,
        });
      } catch (error) {
        logger.error(
          { err: error, email: member.email },
          "Failed to send payment destination alert",
        );
      }
    }),
  );
}
