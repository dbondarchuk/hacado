import jsepArrow from "@jsep-plugin/arrow";
import jsepTemplate from "@jsep-plugin/template";
import jsep, { type Expression } from "jsep";

/**
 * Expressions are interpreted over a parsed AST, never executed as JavaScript:
 * page and email authors are not trusted with server code. Only the node types,
 * operators and methods listed here are reachable; everything else throws.
 */

jsep.plugins.register(jsepArrow, jsepTemplate);

export const MAX_EXPRESSION_LENGTH = 1000;
const MAX_AST_NODES = 400;
const MAX_STEPS = 20_000;
const MAX_PAD_LENGTH = 1000;
const AST_CACHE_LIMIT = 500;

const BLOCKED_KEYS = new Set([
  "constructor",
  "__proto__",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

const ARRAY_METHODS = new Set([
  "filter",
  "some",
  "every",
  "map",
  "find",
  "findIndex",
  "includes",
  "indexOf",
  "join",
  "slice",
  "at",
  "concat",
  "flat",
]);

const STRING_METHODS = new Set([
  "toLowerCase",
  "toUpperCase",
  "trim",
  "includes",
  "startsWith",
  "endsWith",
  "slice",
  "split",
  "replace",
  "padStart",
  "padEnd",
  "indexOf",
  "at",
]);

const NUMBER_METHODS = new Set(["toFixed", "toString"]);

const MATH_FUNCTIONS: Record<string, (...values: number[]) => number> = {
  min: Math.min,
  max: Math.max,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  abs: Math.abs,
};

const MATH = Object.freeze({ __safeMath: true });

/**
 * Stable pseudo-random number in [0, 1) for a seed (FNV-1a + mulberry32).
 * Never truly random: server render, hydration, cached pages and the editor
 * must all compute the same value.
 */
function seededRandom(seed: unknown): number {
  const text = typeof seed === "string" ? seed : (JSON.stringify(seed) ?? "");
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  let t = (hash + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const GLOBAL_FUNCTIONS: Record<string, (...args: unknown[]) => unknown> = {
  Number: (value) => Number(value),
  String: (value) => String(value),
  Boolean: (value) => Boolean(value),
  random: (seed) => seededRandom(seed),
  randomInt: (min, max, seed) => {
    const low = Math.ceil(Number(min));
    const high = Math.floor(Number(max));
    if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) {
      throw new ExpressionError("randomInt needs a valid min and max");
    }

    return low + Math.floor(seededRandom(seed) * (high - low + 1));
  },
  pick: (list, seed) => {
    if (!Array.isArray(list) || !list.length) return undefined;

    return list[Math.floor(seededRandom(seed) * list.length)];
  },
};

class ExpressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExpressionError";
  }
}

type Scope = { vars: Map<string, unknown>; parent?: Scope };

type State = { steps: number; context: Record<string, any> };

const astCache = new Map<string, Expression>();

function countNodes(node: unknown): number {
  if (!node || typeof node !== "object") return 0;
  if (Array.isArray(node)) {
    return node.reduce((sum, child) => sum + countNodes(child), 0);
  }

  let count = "type" in node ? 1 : 0;
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") count += countNodes(value);
  }

  return count;
}

function parse(code: string): Expression {
  const cached = astCache.get(code);
  if (cached) return cached;

  if (code.length > MAX_EXPRESSION_LENGTH) {
    throw new ExpressionError("Expression is too long");
  }

  const ast = jsep(code);
  if (countNodes(ast) > MAX_AST_NODES) {
    throw new ExpressionError("Expression is too complex");
  }

  if (astCache.size >= AST_CACHE_LIMIT) {
    astCache.delete(astCache.keys().next().value as string);
  }

  astCache.set(code, ast);
  return ast;
}

const hasOwn = (target: object, key: string) =>
  Object.prototype.hasOwnProperty.call(target, key);

function readMember(target: unknown, key: string): unknown {
  if (BLOCKED_KEYS.has(key)) return undefined;
  if (target === null || target === undefined) return undefined;

  if (typeof target === "string") {
    if (key === "length") return target.length;

    return /^\d+$/.test(key) ? target[Number(key)] : undefined;
  }

  if (typeof target !== "object") return undefined;
  if (Array.isArray(target) && key === "length") return target.length;
  if (!hasOwn(target, key)) return undefined;

  const value = (target as Record<string, unknown>)[key];
  return typeof value === "function" ? undefined : value;
}

function lookup(name: string, scope: Scope | undefined, state: State) {
  for (let current = scope; current; current = current.parent) {
    if (current.vars.has(name)) return current.vars.get(name);
  }

  if (hasOwn(state.context, name)) {
    const value = state.context[name];
    return typeof value === "function" ? undefined : value;
  }

  if (name === "Math") return MATH;
  if (name === "undefined") return undefined;

  return undefined;
}

function binary(operator: string, left: unknown, right: unknown): unknown {
  const l = left as any;
  const r = right as any;
  switch (operator) {
    case "+":
      return l + r;
    case "-":
      return l - r;
    case "*":
      return l * r;
    case "/":
      return l / r;
    case "%":
      return l % r;
    case "**":
      return l ** r;
    case "==":
      return l == r;
    case "!=":
      return l != r;
    case "===":
      return l === r;
    case "!==":
      return l !== r;
    case "<":
      return l < r;
    case ">":
      return l > r;
    case "<=":
      return l <= r;
    case ">=":
      return l >= r;
    default:
      throw new ExpressionError(`Operator "${operator}" is not allowed`);
  }
}

function callMethod(target: unknown, name: string, args: unknown[]): unknown {
  if (target === MATH) {
    const fn = MATH_FUNCTIONS[name];
    if (!fn) throw new ExpressionError(`Math.${name} is not allowed`);

    return fn(...(args as number[]));
  }

  if (Array.isArray(target) && ARRAY_METHODS.has(name)) {
    return (Array.prototype as any)[name].apply(target, args);
  }

  if (typeof target === "string" && STRING_METHODS.has(name)) {
    if (
      (name === "padStart" || name === "padEnd") &&
      Number(args[0]) > MAX_PAD_LENGTH
    ) {
      throw new ExpressionError("Pad length is too large");
    }

    return (String.prototype as any)[name].apply(target, args);
  }

  if (typeof target === "number" && NUMBER_METHODS.has(name)) {
    return (Number.prototype as any)[name].apply(target, args);
  }

  throw new ExpressionError(`Method "${name}" is not allowed`);
}

function memberKey(node: any, scope: Scope | undefined, state: State): string {
  if (!node.computed) return node.property.name as string;

  return String(run(node.property, scope, state));
}

function run(node: any, scope: Scope | undefined, state: State): unknown {
  if (++state.steps > MAX_STEPS) {
    throw new ExpressionError("Expression took too many steps");
  }

  switch (node.type) {
    case "Literal":
      return node.value;
    case "Identifier":
      return lookup(node.name, scope, state);
    case "ArrayExpression":
      return node.elements.map((element: any) =>
        element ? run(element, scope, state) : undefined,
      );
    case "TemplateLiteral": {
      let result = "";
      node.quasis.forEach((quasi: any, index: number) => {
        result += quasi.value.cooked;
        if (index < node.expressions.length) {
          result += String(run(node.expressions[index], scope, state));
        }
      });

      return result;
    }

    case "UnaryExpression": {
      const value = run(node.argument, scope, state) as any;
      switch (node.operator) {
        case "!":
          return !value;
        case "-":
          return -value;
        case "+":
          return +value;
        default:
          throw new ExpressionError(
            `Operator "${node.operator}" is not allowed`,
          );
      }
    }

    case "BinaryExpression": {
      if (node.operator === "&&") {
        const left = run(node.left, scope, state);
        return left ? run(node.right, scope, state) : left;
      }

      if (node.operator === "||") {
        const left = run(node.left, scope, state);
        return left ? left : run(node.right, scope, state);
      }

      if (node.operator === "??") {
        const left = run(node.left, scope, state);
        return left ?? run(node.right, scope, state);
      }

      return binary(
        node.operator,
        run(node.left, scope, state),
        run(node.right, scope, state),
      );
    }

    case "ConditionalExpression":
      return run(node.test, scope, state)
        ? run(node.consequent, scope, state)
        : run(node.alternate, scope, state);
    case "MemberExpression": {
      const target = run(node.object, scope, state);
      if (target === null || target === undefined) {
        if (node.optional) return undefined;

        throw new TypeError(
          `Cannot read properties of ${target} (reading '${memberKey(node, scope, state)}')`,
        );
      }

      if (target === MATH) return undefined;

      return readMember(target, memberKey(node, scope, state));
    }

    case "CallExpression": {
      const args = node.arguments.map((arg: any) => run(arg, scope, state));
      const callee = node.callee;
      if (callee.type === "Identifier") {
        const fn = hasOwn(GLOBAL_FUNCTIONS, callee.name)
          ? GLOBAL_FUNCTIONS[callee.name]
          : undefined;

        if (!fn) {
          throw new ExpressionError(`"${callee.name}" is not callable`);
        }

        return fn(...args);
      }

      if (callee.type !== "MemberExpression") {
        throw new ExpressionError("Only method calls are allowed");
      }

      const target = run(callee.object, scope, state);
      if ((target === null || target === undefined) && callee.optional) {
        return undefined;
      }

      return callMethod(target, memberKey(callee, scope, state), args);
    }

    case "ArrowFunctionExpression": {
      const params: string[] = (node.params ?? []).map((param: any) => {
        if (param.type !== "Identifier") {
          throw new ExpressionError("Only simple arrow parameters are allowed");
        }

        return param.name;
      });

      return (...values: unknown[]) => {
        const vars = new Map<string, unknown>();
        params.forEach((name, index) => vars.set(name, values[index]));
        return run(node.body, { vars, parent: scope }, state);
      };
    }

    default:
      throw new ExpressionError(`"${node.type}" is not allowed`);
  }
}

const ALLOWED_NODE_TYPES = new Set([
  "Literal",
  "Identifier",
  "ArrayExpression",
  "TemplateLiteral",
  "TemplateElement",
  "UnaryExpression",
  "BinaryExpression",
  "ConditionalExpression",
  "MemberExpression",
  "CallExpression",
  "ArrowFunctionExpression",
]);

function findDisallowedNode(node: unknown): string | null {
  if (!node || typeof node !== "object") return null;

  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findDisallowedNode(child);
      if (found) return found;
    }

    return null;
  }

  const type = (node as { type?: unknown }).type;
  if (typeof type === "string" && !ALLOWED_NODE_TYPES.has(type)) return type;

  for (const value of Object.values(node)) {
    const found = findDisallowedNode(value);
    if (found) return found;
  }

  return null;
}

/** Syntax / allowed-syntax check without evaluating; `null` when the expression is usable. */
export function getExpressionError(code: string): string | null {
  try {
    const disallowed = findDisallowedNode(parse(code.trim()));
    return disallowed ? `"${disallowed}" is not allowed` : null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Evaluate a condition / loop / style expression against args. Supports
 * JavaScript-like syntax (members, `?.`, operators, ternaries, template
 * literals, arrow callbacks for whitelisted array methods) without executing
 * code. Throws on disallowed syntax or when limits are exceeded.
 */
export const evaluate = (
  code: string,
  context: Record<string, any> = {},
): any => {
  const ast = parse(code.trim());
  const result = run(ast, undefined, { steps: 0, context: context ?? {} });
  return typeof result === "function" ? undefined : result;
};
