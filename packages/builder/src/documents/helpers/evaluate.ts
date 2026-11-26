/**
 * Evaluate a template condition expression against args.
 *
 * Uses `with` inside a non-strict `Function` body so reserved arg keys
 * (e.g. `package` from package emails) are usable as bare identifiers.
 * A proxy keeps unknown names from leaking to globals.
 */
export const evaluate = (
  code: string,
  context: Record<string, any> = {},
): any => {
  const sandbox = new Proxy(context, {
    has: () => true,
    get(target, prop) {
      if (prop === Symbol.unscopables) {
        return undefined;
      }

      if (typeof prop === "symbol") {
        return undefined;
      }

      return target[prop];
    },
  });

  const fn = new Function("__ctx", `with (__ctx) { return (${code}); }`);

  return fn(sandbox);
};
