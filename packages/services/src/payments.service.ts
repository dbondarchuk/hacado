import { IPaymentProcessor, type ConnectedAppData } from "@hacado/types/apps";
import {
  AppointmentRequest,
  getIntentBaseAmount,
  getPaymentProcessorRefundTarget,
  Payment,
  PaymentExportRow,
  PaymentIntent,
  PaymentIntentUpdateModel,
  PaymentMethod,
  PAYMENTS_EXPORT_MAX_ROWS,
  PaymentStatus,
  PaymentSummary,
  PaymentType,
  PaymentUpdateModel,
} from "@hacado/types/booking";
import { Query, WithTotal } from "@hacado/types/database";
import type {
  EventSource,
  PaymentCreatedPayload,
  PaymentDeletedPayload,
  PaymentIntentPaidPayload,
  PaymentRefundedPayload,
  PaymentUpdatedPayload,
} from "@hacado/types/events";
import {
  PAYMENT_CREATED_EVENT_TYPE,
  PAYMENT_DELETED_EVENT_TYPE,
  PAYMENT_INTENT_PAID_EVENT_TYPE,
  PAYMENT_REFUNDED_EVENT_TYPE,
  PAYMENT_UPDATED_EVENT_TYPE,
} from "@hacado/types/events";
import type {
  BookingTrackingOverview,
  FinancialOverview,
  TimeGrouping,
} from "@hacado/types/financials";
import type { DateRange } from "@hacado/types/general";
import {
  IConnectedAppsService,
  IEventService,
  IPaymentsService,
} from "@hacado/types/services";
import { escapeRegex } from "@hacado/utils/string";
import { Document, Filter, ObjectId, Sort } from "mongodb";
import { createHash, randomUUID } from "node:crypto";
import {
  APPOINTMENTS_COLLECTION_NAME,
  CUSTOMERS_COLLECTION_NAME,
  PAYMENT_INTENTS_COLLECTION_NAME,
  PAYMENTS_COLLECTION_NAME,
} from "./collections";
import { getDbConnection } from "./database";
import { createFinancialOverviewQueries } from "./financials";
import { BaseService } from "./services/base.service";

export class PaymentsExportLimitExceededError extends Error {
  public readonly name = "PaymentsExportLimitExceededError";

  public constructor(
    public readonly limit: number,
    public readonly count: number,
  ) {
    super(`Payments export limit exceeded: ${count} rows (max ${limit})`);
  }
}

type PaymentsListQuery = {
  range?: DateRange;
  customerId?: string;
  appointmentId?: string;
  type?: PaymentType[];
  method?: PaymentMethod[];
  status?: PaymentStatus[];
  search?: string;
  sort?: Query["sort"];
};

export class PaymentsService extends BaseService implements IPaymentsService {
  public constructor(
    organizationId: string,
    protected readonly connectedAppsService: IConnectedAppsService,
    protected readonly eventService: IEventService,
  ) {
    super("PaymentsService", organizationId);
  }

  public async createIntent(
    intent: Omit<PaymentIntentUpdateModel, "status">,
  ): Promise<PaymentIntent> {
    const logger = this.loggerFactory("createIntent");
    logger.debug(
      {
        intent: {
          amount: intent.amount,
          appId: intent.appId,
          appointmentId: intent.appointmentId,
          customerId: intent.customerId,
          appName: intent.appName,
          type: intent.type,
        },
      },
      "Creating payment intent",
    );

    const db = await getDbConnection();
    const intents = db.collection<PaymentIntent>(
      PAYMENT_INTENTS_COLLECTION_NAME,
    );

    const dbIntent = {
      ...intent,
      organizationId: this.organizationId,
      _id: new ObjectId().toString(),
      status: "created",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as PaymentIntent;

    await intents.insertOne(dbIntent);

    logger.debug(
      {
        intentId: dbIntent._id,
        amount: dbIntent.amount,
        appId: dbIntent.appId,
        appointmentId: dbIntent.appointmentId,
        customerId: dbIntent.customerId,
        appName: dbIntent.appName,
        type: dbIntent.type,
      },
      "Successfully created payment intent",
    );

    return dbIntent;
  }

  public async getIntent(id: string): Promise<PaymentIntent | null> {
    const logger = this.loggerFactory("getIntent");
    logger.debug({ intentId: id }, "Getting payment intent by id");

    const db = await getDbConnection();
    const intents = db.collection<PaymentIntent>(
      PAYMENT_INTENTS_COLLECTION_NAME,
    );

    const intent = await intents.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!intent) {
      logger.warn({ intentId: id }, "Payment intent not found");
    } else {
      logger.debug(
        {
          intentId: id,
          status: intent.status,
          amount: intent.amount,
          appId: intent.appId,
          appointmentId: intent.appointmentId,
          customerId: intent.customerId,
          appName: intent.appName,
        },
        "Payment intent found",
      );
    }

    return intent;
  }

  public async getIntentByExternalId(
    externalId: string,
  ): Promise<PaymentIntent | null> {
    const logger = this.loggerFactory("getIntentByExternalId");
    logger.debug({ externalId }, "Getting payment intent by external id");

    const db = await getDbConnection();
    const intents = db.collection<PaymentIntent>(
      PAYMENT_INTENTS_COLLECTION_NAME,
    );

    const intent = await intents.findOne({
      externalId,
      organizationId: this.organizationId,
    });

    if (!intent) {
      logger.warn({ externalId }, "Payment intent not found by external id");
    } else {
      logger.debug(
        {
          externalId,
          intentId: intent._id,
          status: intent.status,
          amount: intent.amount,
          appId: intent.appId,
          type: intent.type,
        },
        "Payment intent found by external id",
      );
    }

    return intent;
  }

  public matchesAppointmentRequestPaidIntent(
    intent: PaymentIntent,
    {
      appId,
      amount,
      type,
      request,
    }: {
      appId: string;
      amount: number;
      type: Exclude<PaymentType, "rescheduleFee" | "cancellationFee">;
      request: AppointmentRequest;
    },
  ): boolean {
    if (intent.status !== "paid") {
      return false;
    }

    if (
      getIntentBaseAmount(intent) !== amount ||
      intent.appId !== appId ||
      intent.type !== type
    ) {
      return false;
    }

    const intentType = intent.type as PaymentType;
    if (intentType === "rescheduleFee" || intentType === "cancellationFee") {
      return false;
    }

    return this.isSameAppointmentBookingRequest(intent.request, request);
  }

  public async findReusablePaidIntentForAppointmentRequest({
    appId,
    amount,
    type,
    request,
  }: {
    appId: string;
    amount: number;
    type: Exclude<PaymentType, "rescheduleFee" | "cancellationFee">;
    request: AppointmentRequest;
  }): Promise<PaymentIntent | null> {
    const logger = this.loggerFactory(
      "findReusablePaidIntentForAppointmentRequest",
    );

    logger.debug(
      {
        appId,
        amount,
        type,
        serviceId: request.serviceId,
        purchasePackageId: request.purchasePackageId,
        customerEmail: request.fields.email,
        customerPhone: request.fields.phone,
        dateTime: request.dateTime,
      },
      "Looking for reusable paid payment intent",
    );

    const db = await getDbConnection();
    const intents = db.collection<PaymentIntent>(
      PAYMENT_INTENTS_COLLECTION_NAME,
    );

    const payments = db.collection<Payment & { intentId?: string }>(
      PAYMENTS_COLLECTION_NAME,
    );

    const contactMatchers = [
      request.fields.email
        ? { "request.fields.email": request.fields.email }
        : undefined,
      request.fields.phone
        ? { "request.fields.phone": request.fields.phone }
        : undefined,
    ].filter(Boolean) as Filter<PaymentIntent>[];

    if (!contactMatchers.length) {
      logger.warn(
        { serviceId: request.serviceId },
        "Cannot look up reusable paid intent without email or phone",
      );

      return null;
    }

    const purchasePackageMatcher = request.purchasePackageId
      ? { "request.purchasePackageId": request.purchasePackageId }
      : { "request.purchasePackageId": { $exists: false } };

    const candidates = await intents
      .find({
        organizationId: this.organizationId,
        status: "paid",
        appId,
        type,
        appointmentId: { $exists: false },
        "request.serviceId": request.serviceId,
        "request.dateTime": request.dateTime,
        $or: contactMatchers,
        ...(purchasePackageMatcher ? { purchasePackageMatcher } : {}),
      })
      .sort({ updatedAt: -1 })
      .limit(20)
      .toArray();

    for (const candidate of candidates) {
      if (
        !this.matchesAppointmentRequestPaidIntent(candidate, {
          appId,
          amount,
          type,
          request,
        })
      ) {
        continue;
      }

      const existingPayment = await payments.findOne({
        organizationId: this.organizationId,
        intentId: candidate._id,
      });

      if (existingPayment) {
        logger.debug(
          { intentId: candidate._id, paymentId: existingPayment._id },
          "Skipping candidate intent because payment row already exists",
        );

        continue;
      }

      logger.info(
        { intentId: candidate._id, appId, amount, type },
        "Found reusable paid payment intent",
      );

      return candidate;
    }

    logger.debug(
      { candidateCount: candidates.length, appId, amount, type },
      "No reusable paid payment intent found",
    );

    return null;
  }

  private isSameAppointmentBookingRequest(
    intentRequest: AppointmentRequest,
    request: AppointmentRequest,
  ): boolean {
    // Contact: either email or phone is enough (customers often mistype one).
    // Do not require other form fields (name, custom fields, etc.) to match.
    const emailMatches =
      !!intentRequest.fields.email &&
      !!request.fields.email &&
      intentRequest.fields.email.trim().toLowerCase() ===
        request.fields.email.trim().toLowerCase();

    const phoneMatches =
      !!intentRequest.fields.phone &&
      !!request.fields.phone &&
      intentRequest.fields.phone === request.fields.phone;

    if (!emailMatches && !phoneMatches) {
      return false;
    }

    const sameDateTime =
      new Date(intentRequest.dateTime).getTime() ===
      new Date(request.dateTime).getTime();

    const samePurchasePackage =
      (intentRequest.purchasePackageId || undefined) ===
      (request.purchasePackageId || undefined);

    return (
      sameDateTime &&
      intentRequest.serviceId === request.serviceId &&
      samePurchasePackage
    );
  }

  public async updateIntent(
    id: string,
    update: Partial<PaymentIntentUpdateModel>,
  ): Promise<PaymentIntent> {
    const logger = this.loggerFactory("updateIntent");
    logger.debug({ intentId: id, update }, "Updating payment intent");

    const {
      _id: _,
      organizationId: __,
      paidAt,
      ...updateObj
    } = update as PaymentIntent; // Remove fields in case it slips here

    const db = await getDbConnection();
    const intents = db.collection<PaymentIntent>(
      PAYMENT_INTENTS_COLLECTION_NAME,
    );

    const previousIntent = await intents.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    const $set: Partial<PaymentIntent> = {
      ...updateObj,
      updatedAt: new Date(),
    };

    if (updateObj.status === "paid") {
      $set.paidAt = new Date();
    }

    await intents.updateOne(
      {
        _id: id,
        organizationId: this.organizationId,
      },
      {
        $set,
      },
    );

    const updatedIntent = await intents.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!updatedIntent) {
      logger.error({ intentId: id }, "Failed to fetch updated intent");
      throw new Error("Failed to fetch updated intent");
    }

    if (
      updateObj.status === "paid" &&
      previousIntent?.status !== "paid" &&
      updatedIntent.status === "paid"
    ) {
      await this.eventService.emit(
        PAYMENT_INTENT_PAID_EVENT_TYPE,
        { intent: updatedIntent } satisfies PaymentIntentPaidPayload,
        { actor: "system" },
      );
    }

    logger.debug(
      { intentId: id, status: updatedIntent.status },
      "Successfully updated payment intent",
    );

    return updatedIntent;
  }

  public async createPayment(
    payment: PaymentUpdateModel,
    source: EventSource,
  ): Promise<Payment> {
    const logger = this.loggerFactory("createPayment");
    logger.debug(
      {
        payment: {
          amount: payment.amount,
          method: payment.method,
          type: payment.type,
          appId: "appId" in payment ? payment.appId : undefined,
          appName: "appName" in payment ? payment.appName : undefined,
          appointmentId: payment.appointmentId,
          customerId: payment.customerId,
        },
      },
      "Creating payment",
    );

    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const dbPayment: Payment = {
      ...payment,
      organizationId: this.organizationId,
      _id: new ObjectId().toString(),
      createdAt: payment.createdAt ?? new Date(),
      updatedAt: new Date(),
    };

    await payments.insertOne(dbPayment);

    logger.debug(
      { paymentId: dbPayment._id, amount: dbPayment.amount },
      "Successfully created payment, executing hooks",
    );

    await this.eventService.emit(
      PAYMENT_CREATED_EVENT_TYPE,
      {
        payment: dbPayment,
      } satisfies PaymentCreatedPayload,
      source,
    );

    return dbPayment;
  }

  public async list(
    query: Query & {
      range?: DateRange;
      customerId?: string;
      appointmentId?: string;
      type?: PaymentType[];
      method?: PaymentMethod[];
      status?: PaymentStatus[];
    },
  ): Promise<WithTotal<PaymentSummary>> {
    const logger = this.loggerFactory("list");
    logger.debug({ query }, "Listing payments");

    const db = await getDbConnection();
    const collection = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);
    const { pipeline, sort } = this.buildPaymentsListPipeline(query, "summary");

    const [result] = await collection
      .aggregate<{
        items: PaymentSummary[];
        total: { count: number }[];
      }>([
        ...pipeline,
        {
          $facet: {
            items: [
              { $sort: sort },
              { $skip: query.offset || 0 },
              { $limit: query.limit || 50 },
            ],
            total: [{ $count: "count" }],
          },
        },
      ])
      .toArray();

    const items = result?.items ?? [];
    const total = result?.total?.[0]?.count ?? 0;

    logger.debug(
      { total, count: items.length, offset: query.offset, limit: query.limit },
      "Listed payments",
    );

    return { items, total };
  }

  public async listForExport(
    query: Omit<Query, "offset" | "limit"> & PaymentsListQuery,
  ): Promise<PaymentExportRow[]> {
    const logger = this.loggerFactory("listForExport");
    logger.debug({ query }, "Listing payments for export");

    const db = await getDbConnection();
    const collection = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);
    const { pipeline, sort } = this.buildPaymentsListPipeline(query, "export");

    const [countResult] = await collection
      .aggregate<{ count: number }>([...pipeline, { $count: "count" }])
      .toArray();

    const count = countResult?.count ?? 0;
    if (count > PAYMENTS_EXPORT_MAX_ROWS) {
      throw new PaymentsExportLimitExceededError(
        PAYMENTS_EXPORT_MAX_ROWS,
        count,
      );
    }

    const items = await collection
      .aggregate<PaymentExportRow>([...pipeline, { $sort: sort }])
      .toArray();

    logger.debug({ count: items.length }, "Listed payments for export");

    return items;
  }

  private buildPaymentsListPipeline(
    query: PaymentsListQuery,
    mode: "summary" | "export",
  ): { pipeline: Document[]; sort: Sort } {
    const match: Filter<Payment> = {
      organizationId: this.organizationId,
    };

    if (query.customerId) {
      match.customerId = query.customerId;
    }

    if (query.appointmentId) {
      match.appointmentId = query.appointmentId;
    }

    if (query.type?.length) {
      match.type = { $in: query.type };
    }

    if (query.method?.length) {
      match.method = { $in: query.method };
    }

    if (query.status?.length) {
      match.status = { $in: query.status };
    }

    if (query.range?.start || query.range?.end) {
      const paidAt: Record<string, Date> = {};
      if (query.range.start) {
        paidAt.$gte = query.range.start;
      }

      if (query.range.end) {
        paidAt.$lte = query.range.end;
      }

      match.paidAt = paidAt;
    }

    const sortFromQuery =
      query.sort?.reduce<Record<string, 1 | -1>>(
        (prev, curr) => ({
          ...prev,
          // Match the UI date cell, which falls back to createdAt when unpaid.
          [curr.id === "paidAt" ? "effectiveDate" : curr.id]: curr.desc
            ? -1
            : 1,
        }),
        {},
      ) ?? {};

    const sort: Sort =
      Object.keys(sortFromQuery).length > 0
        ? sortFromQuery
        : { effectiveDate: -1 };

    const effectiveDate = { $ifNull: ["$paidAt", "$createdAt"] };

    const addFields =
      mode === "export"
        ? {
            effectiveDate,
            customerName: { $arrayElemAt: ["$customer.name", 0] },
            customerEmail: { $arrayElemAt: ["$customer.email", 0] },
            customerPhone: { $arrayElemAt: ["$customer.phone", 0] },
            serviceName: { $arrayElemAt: ["$appointment.service.name", 0] },
            appointmentDateTime: {
              $arrayElemAt: ["$appointment.dateTime", 0],
            },
            appointmentStatus: { $arrayElemAt: ["$appointment.status", 0] },
            appointmentTotalPrice: {
              $arrayElemAt: ["$appointment.totalPrice", 0],
            },
            addonNames: {
              $let: {
                vars: {
                  appointmentDoc: { $arrayElemAt: ["$appointment", 0] },
                },
                in: {
                  $map: {
                    input: { $ifNull: ["$$appointmentDoc.addons", []] },
                    as: "addon",
                    in: "$$addon.name",
                  },
                },
              },
            },
          }
        : {
            effectiveDate,
            customerName: { $arrayElemAt: ["$customer.name", 0] },
            serviceName: { $arrayElemAt: ["$appointment.service.name", 0] },
          };

    const pipeline: Document[] = [
      { $match: match },
      {
        $lookup: {
          from: CUSTOMERS_COLLECTION_NAME,
          localField: "customerId",
          foreignField: "_id",
          as: "customer",
        },
      },
      {
        $lookup: {
          from: APPOINTMENTS_COLLECTION_NAME,
          localField: "appointmentId",
          foreignField: "_id",
          as: "appointment",
        },
      },
      { $addFields: addFields },
      { $project: { customer: 0, appointment: 0 } },
    ];

    if (query.search) {
      const $regex = new RegExp(escapeRegex(query.search), "i");
      pipeline.push({
        $match: {
          $or: [
            { customerName: $regex },
            { serviceName: $regex },
            { description: $regex },
            { externalId: $regex },
            { appName: $regex },
          ],
        },
      });
    }

    return { pipeline, sort };
  }

  public async getPayment(id: string): Promise<Payment | null> {
    const logger = this.loggerFactory("getPayment");
    logger.debug({ paymentId: id }, "Getting payment by id");

    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const payment = await payments.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!payment) {
      logger.warn({ paymentId: id }, "Payment not found");
    } else {
      logger.debug(
        {
          paymentId: id,
          status: payment.status,
          amount: payment.amount,
          method: payment.method,
          type: payment.type,
          appId: "appId" in payment ? payment.appId : undefined,
          appName: "appName" in payment ? payment.appName : undefined,
          appointmentId: payment.appointmentId,
          customerId: payment.customerId,
        },
        "Payment found",
      );
    }

    return payment;
  }

  public async getPaymentByExternalId(
    externalId: string,
  ): Promise<Payment | null> {
    const logger = this.loggerFactory("getPaymentByExternalId");
    logger.debug({ externalId }, "Getting payment by external id");

    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const payment = await payments.findOne({
      externalId,
      organizationId: this.organizationId,
    });

    if (!payment) {
      logger.warn({ externalId }, "Payment not found by external id");
    } else {
      logger.debug(
        {
          externalId,
          paymentId: payment._id,
        },
        "Payment found by external id",
      );
    }

    return payment;
  }

  public async getPaymentByIntentId(intentId: string): Promise<Payment | null> {
    const logger = this.loggerFactory("getPaymentByIntentId");
    logger.debug({ intentId }, "Getting payment by intent id");

    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const payment = await payments.findOne({
      intentId,
      organizationId: this.organizationId,
    });

    if (!payment) {
      logger.warn({ intentId }, "Payment not found by intent id");
    } else {
      logger.debug(
        {
          intentId,
          paymentId: payment._id,
        },
        "Payment found by intent id",
      );
    }

    return payment;
  }

  public async getAppointmentPayments(
    appointmentId: string,
  ): Promise<Payment[]> {
    const logger = this.loggerFactory("getAppointmentPayments");
    logger.debug({ appointmentId }, "Getting appointment payments");

    const db = await getDbConnection();

    const paymentsCollection = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);
    const payments = await paymentsCollection
      .find({ appointmentId, organizationId: this.organizationId })
      .toArray();

    if (payments.length === 0) {
      logger.warn({ appointmentId }, "No payments found for appointment");
    } else {
      logger.debug(
        { appointmentId, count: payments.length },
        "Successfully retrieved appointment payments",
      );
    }

    return payments;
  }

  public async updatePayment(
    id: string,
    update: Partial<PaymentUpdateModel>,
    source: EventSource,
  ): Promise<Payment> {
    const logger = this.loggerFactory("updatePayment");
    logger.debug({ paymentId: id, update }, "Updating payment");

    const { _id: _, organizationId: __, ...updateObj } = update as Payment; // Remove fields in case it slips here
    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const $set: Partial<Payment> = {
      ...updateObj,
      updatedAt: new Date(),
    };

    await payments.updateOne(
      {
        _id: id,
        organizationId: this.organizationId,
      },
      {
        $set,
      },
    );

    const updatedPayment = await payments.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!updatedPayment) {
      logger.error({ paymentId: id }, "Failed to fetch updated payment");
      throw new Error("Failed to fetch updated intent");
    }

    logger.debug(
      { paymentId: id, status: updatedPayment.status },
      "Successfully updated payment, executing hooks",
    );

    await this.eventService.emit(
      PAYMENT_UPDATED_EVENT_TYPE,
      {
        payment: updatedPayment,
        update,
      } satisfies PaymentUpdatedPayload,
      source,
    );

    return updatedPayment;
  }

  public async deletePayment(
    id: string,
    source: EventSource,
  ): Promise<Payment | null> {
    const logger = this.loggerFactory("deletePayment");
    logger.debug({ paymentId: id }, "Deleting payment");

    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const payment = await payments.findOneAndDelete({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!payment) {
      logger.warn({ paymentId: id }, "Payment not found");
      return null;
    }

    logger.debug(
      { paymentId: id },
      "Successfully deleted payment, executing hooks",
    );

    await this.eventService.emit(
      PAYMENT_DELETED_EVENT_TYPE,
      {
        payment,
      } satisfies PaymentDeletedPayload,
      source,
    );

    return payment;
  }

  public async refundPayment(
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
  > {
    const idempotencyKey = options?.idempotencyKey ?? randomUUID();
    const result = await this.refundPaymentIdempotently(
      id,
      amount,
      source,
      idempotencyKey,
    );

    return result.success ? result : { ...result, idempotencyKey };
  }

  /** Store a request before contacting a processor so retries retain the same identity. */
  private async refundPaymentIdempotently(
    id: string,
    amount: number,
    source: EventSource,
    key: string,
  ): Promise<
    | { success: false; error: string; status: number }
    | {
        success: true;
        updatedPayment: Payment;
        replayed?: boolean;
        operationId?: string;
      }
  > {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { success: false, error: "invalid_refund_amount", status: 400 };
    }

    const fingerprint = createHash("sha256")
      .update(JSON.stringify([this.organizationId, id, key]))
      .digest("hex")
      .slice(0, 32);

    const db = await getDbConnection();
    const payments = db.collection<
      Payment & {
        refundRequests?: Array<{
          key: string;
          amount: number;
          startedAt: Date;
        }>;
      }
    >(PAYMENTS_COLLECTION_NAME);

    const identity = { _id: id, organizationId: this.organizationId };
    const now = new Date();
    const existing = await payments.findOne(identity);
    if (!existing) {
      return { success: false, error: "payment_not_found", status: 404 };
    }

    const recorded = (existing.refunds as Payment["refunds"])?.find(
      (refund) => refund.idempotencyKey === fingerprint,
    );

    if (recorded) {
      if (recorded.amount !== amount) {
        return {
          success: false,
          error: "refund_idempotency_conflict",
          status: 409,
        };
      }

      return {
        success: true,
        updatedPayment: existing as Payment,
        replayed: true,
        operationId: fingerprint,
      };
    }

    const payment = existing as Payment;
    const processor = getPaymentProcessorRefundTarget(payment);
    if (payment.method !== "gift-card" && !processor) {
      return {
        success: false,
        error: "only_online_and_gift_card_payments_supported",
        status: 405,
      };
    }

    const total = (payment.refunds ?? []).reduce(
      (sum, refund) => sum + refund.amount,
      0,
    );

    if (total + amount > payment.amount) {
      return {
        success: false,
        error: "refund_amount_exceeds_payment_amount",
        status: 405,
      };
    }

    let paymentProcessor:
      | { app: ConnectedAppData; service: IPaymentProcessor }
      | undefined;

    if (processor) {
      try {
        paymentProcessor =
          await this.connectedAppsService.getAppService<IPaymentProcessor>(
            processor.appId,
          );
      } catch (error) {
        this.loggerFactory("refundPayment").error(
          { paymentId: id, error },
          "Failed to load payment processor",
        );

        return { success: false, error: "refund_failed", status: 502 };
      }

      if (
        !paymentProcessor.service.refundPayment ||
        !paymentProcessor.service.supportsRefundIdempotency
      ) {
        return {
          success: false,
          error: "idempotent_refund_not_supported",
          status: 405,
        };
      }
    }

    await payments.updateOne(
      {
        ...identity,
        "refundRequests.key": { $ne: fingerprint },
        $expr: {
          $lte: [
            {
              $add: [
                amount,
                {
                  $sum: {
                    $map: {
                      input: { $ifNull: ["$refunds", []] },
                      as: "refund",
                      in: "$$refund.amount",
                    },
                  },
                },
                {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: { $ifNull: ["$refundRequests", []] },
                          as: "request",
                          cond: {
                            $not: [
                              {
                                $in: [
                                  "$$request.key",
                                  {
                                    $map: {
                                      input: { $ifNull: ["$refunds", []] },
                                      as: "refund",
                                      in: {
                                        $ifNull: [
                                          "$$refund.idempotencyKey",
                                          null,
                                        ],
                                      },
                                    },
                                  },
                                ],
                              },
                            ],
                          },
                        },
                      },
                      as: "pending",
                      in: "$$pending.amount",
                    },
                  },
                },
              ],
            },
            "$amount",
          ],
        },
      },
      {
        $push: { refundRequests: { key: fingerprint, amount, startedAt: now } },
      } as Document,
    );

    const registered = await payments.findOne(identity);
    if (!registered) {
      return { success: false, error: "payment_not_found", status: 404 };
    }

    const operation = (
      registered.refundRequests as
        | Array<{ key: string; amount: number; startedAt: Date }>
        | undefined
    )?.find((entry) => entry.key === fingerprint);

    if (!operation) {
      return {
        success: false,
        error: "refund_amount_reserved_or_exceeds_payment_amount",
        status: 409,
      };
    }

    if (operation.amount !== amount) {
      return {
        success: false,
        error: "refund_idempotency_conflict",
        status: 409,
      };
    }

    const finished = (registered.refunds as Payment["refunds"])?.find(
      (entry) => entry.idempotencyKey === fingerprint,
    );

    if (finished) {
      return {
        success: true,
        updatedPayment: registered as Payment,
        replayed: true,
        operationId: fingerprint,
      };
    }

    // Provider deduplication is time-limited. Do not retry an uncertain old request automatically.
    if (
      Date.now() - new Date(operation.startedAt).getTime() >
      12 * 60 * 60 * 1000
    ) {
      return {
        success: false,
        error: "refund_idempotency_expired",
        status: 409,
      };
    }

    const current = registered as Payment;
    const refunded = (current.refunds ?? []).reduce(
      (sum, refund) => sum + refund.amount,
      0,
    );

    if (refunded + amount > current.amount) {
      return {
        success: false,
        error: "refund_amount_exceeds_payment_amount",
        status: 405,
      };
    }

    if (paymentProcessor) {
      try {
        const result = await paymentProcessor.service.refundPayment!(
          paymentProcessor.app,
          current,
          amount,
          { idempotencyKey: fingerprint },
        );

        if (!result.success) {
          return {
            success: false,
            error: result.error || "app_does_not_support_refund",
            status: 400,
          };
        }
      } catch (error) {
        this.loggerFactory("refundPayment").error(
          { paymentId: id, error },
          "Payment refund failed",
        );

        return { success: false, error: "refund_failed", status: 502 };
      }
    }

    const updated = await payments.findOneAndUpdate(
      { ...identity, "refunds.idempotencyKey": { $ne: fingerprint } },
      {
        $set: { status: "refunded", updatedAt: new Date() },
        $push: {
          refunds: {
            amount,
            refundedAt: new Date(),
            idempotencyKey: fingerprint,
          },
        },
      } as Document,
      { returnDocument: "after" },
    );

    if (!updated) {
      const replay = await payments.findOne(identity);
      const saved = (replay?.refunds as Payment["refunds"])?.find(
        (entry) => entry.idempotencyKey === fingerprint,
      );

      if (replay && saved?.amount === amount) {
        return {
          success: true,
          updatedPayment: replay as Payment,
          replayed: true,
          operationId: fingerprint,
        };
      }

      return { success: false, error: "refund_record_failed", status: 409 };
    }

    const updatedPayment = updated as Payment;
    await this.eventService.emit(
      PAYMENT_UPDATED_EVENT_TYPE,
      {
        payment: updatedPayment,
        update: { status: "refunded", refunds: updatedPayment.refunds },
      } satisfies PaymentUpdatedPayload,
      source,
    );

    await this.eventService.emit(
      PAYMENT_REFUNDED_EVENT_TYPE,
      { payment: updatedPayment, amount } satisfies PaymentRefundedPayload,
      source,
    );

    return { success: true, updatedPayment, operationId: fingerprint };
  }

  public async getFinancialOverview(input?: {
    range?: DateRange;
    compareRange?: DateRange;
    timeGrouping?: TimeGrouping;
  }): Promise<FinancialOverview> {
    const queries = createFinancialOverviewQueries(this.organizationId);
    const timeGrouping = input?.timeGrouping ?? "day";
    const [
      metrics,
      priorMetrics,
      revenueOverTime,
      serviceDistribution,
      customerData,
    ] = await Promise.all([
      queries.getFinancialMetrics(input?.range),
      input?.compareRange
        ? queries.getFinancialMetrics(input.compareRange)
        : Promise.resolve(undefined),
      queries.getRevenueOverTime(input?.range, timeGrouping),
      queries.getServiceDistribution(input?.range),
      queries.getCustomerData(input?.range, timeGrouping),
    ]);

    return {
      metrics,
      ...(priorMetrics ? { priorMetrics } : {}),
      revenueOverTime,
      serviceDistribution,
      customerData,
    };
  }

  public async getBookingTrackingOverview(input?: {
    range?: DateRange;
    timeGrouping?: TimeGrouping;
  }): Promise<BookingTrackingOverview> {
    const queries = createFinancialOverviewQueries(this.organizationId);

    return queries.getBookingProgressAnalytics(
      input?.range,
      input?.timeGrouping ?? "day",
    );
  }
}
