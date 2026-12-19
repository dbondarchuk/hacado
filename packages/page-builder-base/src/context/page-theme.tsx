"use client";

import {
  createContext,
  createElement,
  useContext,
  type CSSProperties,
  type ReactNode,
} from "react";

const PageThemeContext = createContext<CSSProperties | undefined>(undefined);

/** Keeps a page's theme available to header menus rendered through portals. */
export function PageThemeProvider({
  variables,
  children,
}: {
  variables?: CSSProperties;
  children: ReactNode;
}) {
  return createElement(
    PageThemeContext.Provider,
    { value: variables },
    children,
  );
}

export function usePageThemeVariables() {
  return useContext(PageThemeContext);
}
