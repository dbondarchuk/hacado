"use client";

import React from "react";

export type DataTableFilterPresentation = "popover" | "inline";

const DataTableFilterPresentationContext =
  React.createContext<DataTableFilterPresentation>("popover");

export function DataTableFilterPresentationProvider({
  value,
  children,
}: {
  value: DataTableFilterPresentation;
  children: React.ReactNode;
}) {
  return (
    <DataTableFilterPresentationContext.Provider value={value}>
      {children}
    </DataTableFilterPresentationContext.Provider>
  );
}

export function useDataTableFilterPresentation() {
  return React.useContext(DataTableFilterPresentationContext);
}
