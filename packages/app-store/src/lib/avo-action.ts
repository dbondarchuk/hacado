import { ConnectedAppRequestError } from "@hacado/types/apps";

/** Union schema maps infer a single Zod output, so the parsed value stays untyped. */
export function parseAvoAction(
  schema: {
    safeParse(data: unknown): {
      success: boolean;
      data?: unknown;
      error?: { message: string };
    };
  },
  payload: unknown,
  code: string,
): any {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ConnectedAppRequestError(
      code,
      { input: payload },
      400,
      parsed.error?.message ?? "Invalid request",
    );
  }

  return parsed.data;
}

export function rejectUnknownAvoAction(action: string): never {
  throw new ConnectedAppRequestError(
    "unknown_avo_action",
    { action },
    400,
    `Unknown action: ${action}`,
  );
}
