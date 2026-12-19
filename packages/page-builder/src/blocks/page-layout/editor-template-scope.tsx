"use client";

import { useDocument } from "@hacado/builder/editor";
import type { ReactNode } from "react";
import { PageTemplateScope } from "./template-scope";

export function EditorPageTemplateScope({ children }: { children: ReactNode }) {
  const document = useDocument();
  return (
    <PageTemplateScope document={document} alwaysWrap>
      {children}
    </PageTemplateScope>
  );
}
