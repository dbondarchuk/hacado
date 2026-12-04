"use client";

import { useEffect, useRef } from "react";

type CustomHtmlMountProps = {
  html: string;
  className?: string;
  id?: string;
};

/** Custom HTML, plus the scripts inside it. `innerHTML` alone will not run them. */
export function CustomHtmlMount({ html, className, id }: CustomHtmlMountProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    root.querySelectorAll("script").forEach((old) => {
      const next = document.createElement("script");
      for (const attr of [...old.attributes]) {
        next.setAttribute(attr.name, attr.value);
      }

      next.text = old.textContent ?? "";
      old.replaceWith(next);
    });

    return () => {
      root.dispatchEvent(new Event("hacado-html-unmount"));
    };
  }, [html]);

  return (
    <div
      ref={ref}
      className={className}
      id={id}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
