import Mustache from "mustache";
import { evaluate } from "./expression";

/** Tag names Mustache treats as a path; these never reach the expression evaluator. */
const PATH_NAME_RE = /^[\p{L}\p{N}_$\-.]+$/u;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/**
 * Mustache context whose tags may hold safe logic expressions
 * (`{{ index % 2 === 0 ? "a" : "b" }}`, `{{#items.length > 1}}`). Anything Mustache
 * itself can resolve renders exactly as plain Mustache would; only tags that would
 * otherwise render empty are evaluated.
 */
class ExpressionContext extends Mustache.Context {
  push(view: any): Mustache.Context {
    return new ExpressionContext(view, this);
  }

  lookup(name: string): any {
    if (PATH_NAME_RE.test(name) || this.resolves(name)) {
      return super.lookup(name);
    }

    const cache = (this as unknown as { cache: Record<string, unknown> }).cache;

    if (Object.prototype.hasOwnProperty.call(cache, name)) return cache[name];

    let value: unknown;
    try {
      value = evaluate(name, this.scope());
    } catch {
      value = undefined;
    }

    if (typeof value === "number" && Number.isNaN(value)) value = undefined;

    cache[name] = value;
    return value;
  }

  /** Same hit test Mustache's own lookup uses, walking up the context chain. */
  private resolves(name: string) {
    for (
      let context: Mustache.Context | undefined = this;
      context;
      context = context.parent
    ) {
      if (name.indexOf(".") > 0) {
        const names = name.split(".");
        let target: any = context.view;
        for (let index = 0; target != null && index < names.length; index++) {
          if (index === names.length - 1) {
            const hit = isObject(target)
              ? names[index] in target
              : primitiveHasOwn(target, names[index]);

            if (hit) return true;
          }

          target = target[names[index]];
        }
      } else if (isObject(context.view) && name in context.view) {
        return true;
      }
    }

    return false;
  }

  /** Views from root to the current section; inner sections shadow outer ones. */
  private scope() {
    const views: Record<string, unknown>[] = [];
    for (
      let context: Mustache.Context | undefined = this;
      context;
      context = context.parent
    ) {
      if (isObject(context.view) && !Array.isArray(context.view)) {
        views.unshift(context.view);
      }
    }

    return Object.assign({}, ...views) as Record<string, unknown>;
  }
}

function primitiveHasOwn(target: unknown, key: string) {
  return (
    target != null &&
    typeof target !== "object" &&
    typeof target !== "function" &&
    Object.prototype.hasOwnProperty.call(Object(target), key)
  );
}

export function format(template: string, ...args: any[]) {
  return template?.replace(/{(\d+)}/g, function (match, number) {
    return typeof args[number] != "undefined" ? args[number] : match;
  });
}

export function template(
  template: string,
  args?: Record<string, any>,
  plainText = false,
) {
  const originalEscape = Mustache.escape;

  try {
    if (plainText) Mustache.escape = (val) => val;

    return Mustache.render(template, new ExpressionContext(args));
  } finally {
    Mustache.escape = originalEscape;
  }
}

export function useIsTemplateSafe(
  templateString: string,
  args?: Record<string, any>,
  plainText = false,
) {
  try {
    template(templateString, args, plainText);
    return true;
  } catch (e) {
    return false;
  }
}

export function templateSafeWithError(
  templateString: string,
  args?: Record<string, any>,
  plainText = false,
) {
  try {
    return template(templateString, args, plainText);
  } catch (e) {
    return (e as Error).message;
  }
}

export function escapeRegex(str: string) {
  return str.replace(/[-[\]{}()*+!<=:?.\/\\^$|#\s,]/g, "\\$&");
}

export function maskify(str: string) {
  return str
    .split("")
    .map((c, index) => (index % 2 == 0 ? c : "#"))
    .join("");
}

export function capitalize<T extends string>(s: T) {
  return (s[0].toUpperCase() + s.slice(1)) as Capitalize<typeof s>;
}
