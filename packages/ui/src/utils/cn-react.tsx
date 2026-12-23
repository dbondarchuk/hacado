import type { VariantProps, cva } from "class-variance-authority";
import type { ClassValue } from "clsx";
import React from "react";
import { cn } from "./cn";

/** Add default classes while preserving the wrapped component's props and ref. */
export function withCn<T extends React.ElementType>(
  Component: T,
  ...classes: ClassValue[]
) {
  return React.forwardRef<
    React.ComponentRef<T>,
    React.ComponentPropsWithoutRef<T>
  >((props, ref) =>
    React.createElement(Component, {
      ...props,
      ref,
      className: cn(...classes, props.className),
    }),
  );
}

/** Apply CVA variants without forwarding variant-only props to the element. */
export function withVariants<
  T extends React.ElementType,
  V extends ReturnType<typeof cva>,
>(Component: T, variants: V, variantKeys: (keyof VariantProps<V>)[]) {
  type Props = Omit<React.ComponentPropsWithoutRef<T>, keyof VariantProps<V>> &
    VariantProps<V>;

  return React.forwardRef<React.ComponentRef<T>, Props>((props, ref) => {
    const componentProps: Record<string, unknown> = { ...props };
    for (const key of variantKeys) delete componentProps[String(key)];

    return React.createElement(Component, {
      ...componentProps,
      ref,
      className: cn(
        variants(props),
        componentProps.className as string | undefined,
      ),
    });
  });
}
