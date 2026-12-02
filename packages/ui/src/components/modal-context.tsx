"use client";

import React from "react";

const InsideModalContext = React.createContext(false);

export function InsideModalProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <InsideModalContext.Provider value={true}>
      {children}
    </InsideModalContext.Provider>
  );
}

export function useInsideModal() {
  return React.useContext(InsideModalContext);
}
