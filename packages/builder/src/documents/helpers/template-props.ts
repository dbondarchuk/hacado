import { templateSafeWithError } from "@hacado/utils/string";

/**
 * Args key listing template scopes (e.g. `media`) whose data is still loading.
 * Blocks bound to one of them receive `isPending` so they can draw a skeleton.
 */
export const PENDING_SCOPES_ARG = "__pendingScopes";

const isChildBlocksArray = (value: unknown) =>
  Array.isArray(value) &&
  value.length > 0 &&
  typeof value[0] === "object" &&
  value[0] !== null &&
  "id" in value[0] &&
  value[0].id &&
  "type" in value[0] &&
  "data" in value[0] &&
  value[0].data;

const recursiveLoop = (data: any, modifier: (value: string) => string): any => {
  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      recursiveLoop(data[i], modifier);
    }
  } else if (typeof data === "object" && data !== null) {
    for (const key in data) {
      if (key === "children" && isChildBlocksArray(data[key])) {
        continue;
      }

      if (data.hasOwnProperty(key)) {
        if (typeof data[key] === "string") {
          data[key] = modifier(data[key]);
        } else {
          recursiveLoop(data[key], modifier); // Recursive call for nested objects/arrays
        }
      }
    }
  }
};

export const templateProps = (props: any, args: Record<string, any>) => {
  const newProps = JSON.parse(JSON.stringify(props));
  recursiveLoop(newProps, (value) => templateSafeWithError(value, args, true));

  return newProps;
};

export const getPendingScopes = (
  args: Record<string, any> | undefined,
): string[] => {
  const scopes = args?.[PENDING_SCOPES_ARG];
  return Array.isArray(scopes) ? scopes : [];
};

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const pendingScopeRegexCache = new Map<string, RegExp>();

const getPendingScopeRegex = (scopes: string[]) => {
  const key = scopes.join("|");
  let regex = pendingScopeRegexCache.get(key);

  if (!regex) {
    regex = new RegExp(
      `\\{\\{[^}]*?(?<![\\w.$])(?:${scopes.map(escapeRegex).join("|")})(?![\\w$])[^}]*\\}\\}`,
    );

    pendingScopeRegexCache.set(key, regex);
  }

  return regex;
};

/** Whether the block's own values (not child blocks) bind to a pending scope. */
export const isBoundToPendingScope = (
  props: any,
  args: Record<string, any> | undefined,
): boolean => {
  const scopes = getPendingScopes(args);
  if (!scopes.length) return false;

  const regex = getPendingScopeRegex(scopes);
  let pending = false;

  const visit = (data: any) => {
    if (pending) return;

    if (typeof data === "string") {
      pending = regex.test(data);
    } else if (Array.isArray(data)) {
      data.forEach(visit);
    } else if (typeof data === "object" && data !== null) {
      for (const key in data) {
        if (key === "children" && isChildBlocksArray(data[key])) continue;

        visit(data[key]);
      }
    }
  };

  visit(props);
  return pending;
};

export const templatePropsWithPending = (
  props: any,
  args: Record<string, any>,
) => ({
  props: templateProps(props, args),
  pending: isBoundToPendingScope(props, args),
});
