"use client";

import type { GetAppointmentOptionsResponse } from "@hacado/types/booking";
import type { Currency } from "@hacado/types/utils";
import { createContext, useContext } from "react";

export type BookingSimulation = {
  options: GetAppointmentOptionsResponse;
  notice: string;
  confirmation: { title: string; description: string };
  payment?: SimulatedPayment;
};

export type SimulatedPayment =
  | { mode: "full"; currency: Currency }
  | { mode: "percentage" | "fixed"; currency: Currency; amount: number };

export function simulatedPaymentAmount(
  payment: SimulatedPayment | undefined,
  price: number,
): number {
  if (!payment || !Number.isFinite(price) || price <= 0) return 0;

  const digits =
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: payment.currency,
    }).resolvedOptions().maximumFractionDigits ?? 2;

  const scale = 10 ** digits;
  const total = Math.round(price * scale);
  const raw =
    payment.mode === "full"
      ? total
      : payment.mode === "fixed"
        ? Math.round(payment.amount * scale)
        : Math.round((total * payment.amount) / 100);

  return Math.max(0, Math.min(total, raw)) / scale;
}

const BookingSimulationContext = createContext<BookingSimulation | null>(null);

export function BookingSimulationProvider({
  value,
  children,
}: {
  value: BookingSimulation;
  children: React.ReactNode;
}) {
  return (
    <BookingSimulationContext.Provider value={value}>
      {children}
    </BookingSimulationContext.Provider>
  );
}

export function useBookingSimulation() {
  return useContext(BookingSimulationContext);
}
