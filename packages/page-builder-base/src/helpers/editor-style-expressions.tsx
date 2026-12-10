"use client";

import { useEditorArgs } from "@hacado/builder/editor";
import {
  getPendingScopes,
  resolveStyleExpressions,
  stripStyleExpressions,
} from "@hacado/builder/helpers";
import React, { useMemo } from "react";
import { BaseStyleDictionary, StyleValue } from "../style";

/**
 * Editable canvas blocks pass raw `currentBlock.data.style`; resolve its
 * expressions with the nearest editor args (per loop copy) before rendering.
 */
export function EditorStyleExpressions<T extends BaseStyleDictionary>({
  styles,
  children,
}: {
  styles: StyleValue<T>;
  children: (styles: StyleValue<T>) => React.ReactNode;
}) {
  const args = useEditorArgs();
  const resolved = useMemo(
    () =>
      getPendingScopes(args).length
        ? stripStyleExpressions(styles)
        : resolveStyleExpressions(styles, args),
    [styles, args],
  );

  return <>{children(resolved)}</>;
}
