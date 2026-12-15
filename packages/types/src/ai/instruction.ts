import { z } from "zod";

/** Editor instructions include the user's text and analyzed image references. */
export const aiInstructionSchema = z.string().max(64_000);
