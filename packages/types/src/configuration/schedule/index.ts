import * as z from "zod";
import { shiftsSchema } from "./shifts";

export * from "./exception";
export * from "./override";
export * from "./shifts";

export const scheduleConfigurationSchema = z.object({
  schedule: shiftsSchema,
});

export const dayScheduleSchema = shiftsSchema.element.shape.shifts;

export type Schedule = z.infer<typeof shiftsSchema>;
export type DaySchedule = z.infer<typeof dayScheduleSchema>;

export type ScheduleConfiguration = z.infer<typeof scheduleConfigurationSchema>;
