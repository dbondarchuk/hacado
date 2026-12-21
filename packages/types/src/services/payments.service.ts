import {
  AppointmentRequest,
  Payment,
  PaymentExportRow,
  PaymentIntent,
  PaymentIntentUpdateModel,
  PaymentMethod,
  PaymentStatus,
  PaymentSummary,
  PaymentType,
  PaymentUpdateModel,
} from "../booking";
import { Query, WithTotal } from "../database";
import type { EventSource } from "../events/envelope";
import type {
  BookingTrackingOverview,
  FinancialOverview,
  TimeGrouping,
} from "../financials";
import { DateRange } from "../general";

export interface IPaymentsService {
  createIntent(
    intent: Omit<PaymentIntentUpdateModel, "status">,
  ): Promise<PaymentIntent>;

  getIntent(id: string): Promise<PaymentIntent | null>;
  getIntentByExternalId(externalId: string): Promise<PaymentIntent | null>;
  findReusablePaidIntentForAppointmentRequest(args: {
    appId: string;
    amount: number;
    type: Exclude<PaymentType, "rescheduleFee" | "cancellationFee">;
    request: AppointmentRequest;
  }): Promise<PaymentIntent | null>;

  matchesAppointmentRequestPaidIntent(
    intent: PaymentIntent,
    args: {
      appId: string;
      amount: number;
      type: Exclude<PaymentType, "rescheduleFee" | "cancellationFee">;
      request: AppointmentRequest;
    },
  ): boolean;

  updateIntent(
    id: string,
    update: Partial<PaymentIntentUpdateModel>,
  ): Promise<PaymentIntent>;

  createPayment(
    payment: PaymentUpdateModel,
    source: EventSource,
  ): Promise<Payment>;

  list(
    query: Query & {
      range?: DateRange;
      customerId?: string;
      appointmentId?: string;
      type?: PaymentType[];
      method?: PaymentMethod[];
      status?: PaymentStatus[];
    },
  ): Promise<WithTotal<PaymentSummary>>;

  listForExport(
    query: Omit<Query, "offset" | "limit"> & {
      range?: DateRange;
      customerId?: string;
      appointmentId?: string;
      type?: PaymentType[];
      method?: PaymentMethod[];
      status?: PaymentStatus[];
    },
  ): Promise<PaymentExportRow[]>;

  getPayment(id: string): Promise<Payment | null>;
  getPaymentByExternalId(externalId: string): Promise<Payment | null>;
  getPaymentByIntentId(intentId: string): Promise<Payment | null>;
  getAppointmentPayments(appointmentId: string): Promise<Payment[]>;

  updatePayment(
    id: string,
    update: Partial<PaymentUpdateModel>,
    source: EventSource,
  ): Promise<Payment>;

  deletePayment(id: string, source: EventSource): Promise<Payment | null>;

  refundPayment(
    id: string,
    amount: number,
    source: EventSource,
    options?: { idempotencyKey?: string },
  ): Promise<
    | { success: false; error: string; status: number; idempotencyKey?: string }
    | {
        success: true;
        updatedPayment: Payment;
        replayed?: boolean;
        operationId?: string;
      }
  >;

  /** Revenue, customers, and service mix for an already-resolved date window. */
  getFinancialOverview(input?: {
    range?: DateRange;
    compareRange?: DateRange;
    timeGrouping?: TimeGrouping;
  }): Promise<FinancialOverview>;

  /** Booking-flow funnel for an already-resolved date window. */
  getBookingTrackingOverview(input?: {
    range?: DateRange;
    timeGrouping?: TimeGrouping;
  }): Promise<BookingTrackingOverview>;
}
