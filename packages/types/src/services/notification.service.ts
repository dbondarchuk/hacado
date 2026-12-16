import { AllKeys, I18nNamespaces } from "@hacado/i18n";
import { Email } from "../apps/mail";
import { DashboardNotification } from "../apps/notifications/dashboard";
import { PushNotificationRequest } from "../apps/notifications/push";
import { TextMessageData } from "../apps/text-message";
import {
  TextMessage,
  TextMessageResponse,
} from "../apps/text-message/text-message-sender";
import { CommunicationParticipantType } from "../communication";

export type EmailNotificationRequest<
  T extends I18nNamespaces = I18nNamespaces,
  CustomKeys extends string | undefined = undefined,
> = {
  email: Email;
  /** Stable action key for explicitly approved proactive email. */
  idempotencyKey?: string;
  retryPolicy?: "no-automatic-retry";
  handledBy:
    | AllKeys<T, CustomKeys>
    | {
        key: AllKeys<T, CustomKeys>;
        args: Record<string, string>;
      };
  appointmentId?: string;
  customerId?: string;
  /** Set by the queue when the log row already exists. */
  communicationLogId?: string;
  /** Attempt counters from the queue worker. */
  deliveryAttempt?: {
    made: number;
    max: number;
  };
} & (
  | {
      participantType: Extract<CommunicationParticipantType, "customer">;
      /** Optional assigned member (e.g. staff on the appointment). */
      memberId?: string;
    }
  | {
      participantType: Extract<CommunicationParticipantType, "member">;
      memberId: string;
    }
);

export type TextMessageNotificationRequest<
  T extends I18nNamespaces = I18nNamespaces,
  CustomKeys extends string | undefined = undefined,
> = {
  phone: string;
  body: string;
  sender?: string;
  handledBy:
    | AllKeys<T, CustomKeys>
    | {
        key: AllKeys<T, CustomKeys>;
        args: Record<string, string>;
      };
  webhookData?: TextMessageData;
  appointmentId?: string;
  customerId?: string;
  /** Customer SMS requires phone consent unless this is set. */
  dontRequireConsent?: boolean;
  idempotencyKey?: string;
  /** Set by the queue when the log row already exists. */
  communicationLogId?: string;
  /** Attempt counters from the queue worker. */
  deliveryAttempt?: {
    made: number;
    max: number;
  };
} & (
  | {
      participantType: Extract<CommunicationParticipantType, "customer">;
      /** Optional assigned member (e.g. staff on the appointment). */
      memberId?: string;
    }
  | {
      participantType: Extract<CommunicationParticipantType, "member">;
      memberId: string;
    }
);

export interface INotificationService {
  sendEmail(props: EmailNotificationRequest): Promise<void>;

  sendTextMessage(
    props: TextMessageNotificationRequest,
  ): Promise<TextMessageResponse>;

  sendPush(props: PushNotificationRequest): Promise<void>;
}

export interface ISystemNotificationService {
  sendSystemEmail(email: Email): Promise<void>;
  sendSystemTextMessage(text: TextMessage): Promise<void>;
}

export interface IDashboardNotificationsService {
  publishNotification(notification: DashboardNotification): Promise<void>;
}
