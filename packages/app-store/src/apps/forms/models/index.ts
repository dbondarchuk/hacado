import type { WithTotal } from "@hacado/types/database";
import type { FormResponseListModel, FormResponseModel } from "./form";

export * from "./app";
export * from "./fields";
export * from "./form";

export type { FormAiRunResult } from "../ai/schema";
export type FormResponseListResponse = WithTotal<FormResponseListModel>;
export type FormResponseUpdateResponse = FormResponseModel | null;
export type FormResponsesReadResponse = { success: true };
