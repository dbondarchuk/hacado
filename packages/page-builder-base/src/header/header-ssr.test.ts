import { strict as assert } from "node:assert";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HeaderInternal } from "./header";

test("server rendering includes mobile and desktop custom widths before hydration", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderInternal, {
      config: {
        name: "Header",
        menu: [],
        position: "fixed",
        useCustomWidth: true,
        width: {
          base: { value: 900, unit: "px" },
          xl: { value: 1200, unit: "px" },
        },
        mobile: { width: { base: { value: 90, unit: "%" } } },
      },
      children: "Header content",
    }),
  );

  assert.match(html, /transition-none/);
  assert.match(html, /--header-width-mobile:90%/);
  assert.match(html, /--header-width-desktop:900px/);
  assert.match(html, /--header-width-wide:1200px/);
  assert.match(html, /lg:w-\[var\(--header-width-desktop\)\]/);
});

test("server rendering includes responsive radius and offset for scrolled styles", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderInternal, {
      config: {
        name: "Header",
        menu: [],
        position: "fixed",
        useCustomWidth: true,
        borderRadius: "sm",
        topOffset: 2,
        scrolled: { borderRadius: "xl", topOffset: 16 },
        mobile: { scrolled: { borderRadius: "full", topOffset: 8 } },
      },
      forceScrolled: true,
      children: "Header content",
    }),
  );

  assert.match(html, /--header-offset-mobile:8px/);
  assert.match(html, /--header-offset-desktop:16px/);
  assert.match(html, /--header-pad-x-mobile:max\(1rem, 2.25rem\)/);
  assert.match(html, /--header-pad-x-desktop:max\(1rem, 0.75rem\)/);
  assert.match(html, /rounded-full/);
  assert.match(html, /lg:rounded-xl/);
  assert.match(html, /lg:top-\[var\(--header-offset-desktop\)\]/);
});

test("restored scroll is applied before the header is hydrated without hiding it", () => {
  const props = {
    config: {
      name: "Header",
      menu: [],
      position: "fixed" as const,
      useCustomWidth: true,
      scrolled: { shadow: true, topOffset: 12, borderRadius: "lg" as const },
    },
    children: "Header content",
  };

  const html = renderToStaticMarkup(createElement(HeaderInternal, props));
  const previewHtml = renderToStaticMarkup(
    createElement(HeaderInternal, {
      ...props,
      preview: true,
      forceScrolled: true,
    }),
  );

  const scriptText = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(scriptText);
  assert.match(html, /<\/style><script[^>]*>[\s\S]*?<\/script><header/);
  assert.doesNotMatch(html, /\binvisible\b/);
  assert.doesNotMatch(previewHtml, /<script\b/);
  assert.match(html, /--header-initial-shadow-desktop:drop-shadow/);
  assert.match(html, /--header-initial-offset-desktop:12px/);
  assert.match(html, /--header-initial-radius-desktop:var\(--radius\)/);

  const styleProperties = new Map<string, string>();
  const rule = {
    style: {
      setProperty: (key: string, value: string) =>
        styleProperties.set(key, value),
    },
  };

  const sheet = { cssRules: [rule], insertRule: () => 0 };
  const marker = {
    previousElementSibling: null,
    getBoundingClientRect: () => ({ top: -200 }),
  };

  const script = {
    previousElementSibling: { previousElementSibling: marker, sheet },
    isConnected: true,
    dataset: {} as Record<string, string>,
  };

  const effectiveWindow = {
    scrollY: 200,
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  runInNewContext(scriptText, {
    document: { currentScript: script },
    window: effectiveWindow,
  });

  assert.equal(script.dataset.headerInitialScrolled, "true");
  assert.equal(styleProperties.get("--header-initial-above"), "0px");
  assert.equal(styleProperties.get("--header-initial-applied-offset"), "12px");
});

test("initial sticky style follows its marker and content above", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderInternal, {
      config: {
        name: "Header",
        menu: [],
        position: "sticky",
        allowContentAbove: true,
        topOffset: 8,
        scrolled: { shadow: true },
      },
      children: "Header content",
    }),
  );

  const scriptText = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(scriptText);
  let markerTop = 50;
  let scrollHandler: (() => void) | undefined;
  const values = new Map<string, string>();
  const rule = {
    style: {
      setProperty: (key: string, value: string) => values.set(key, value),
    },
  };

  const sheet = { cssRules: [rule], insertRule: () => 0 };
  const slot = { getBoundingClientRect: () => ({ bottom: 30 }) };
  const marker = {
    previousElementSibling: slot,
    getBoundingClientRect: () => ({ top: markerTop }),
  };

  const script = {
    previousElementSibling: { previousElementSibling: marker, sheet },
    isConnected: true,
    dataset: {} as Record<string, string>,
  };

  const effectiveWindow = {
    scrollY: 0,
    matchMedia: () => ({ matches: true }),
    addEventListener: (_: string, callback: () => void) => {
      scrollHandler = callback;
    },
    removeEventListener: () => {},
  };

  runInNewContext(scriptText, {
    document: { currentScript: script },
    window: effectiveWindow,
  });

  assert.equal(script.dataset.headerInitialScrolled, "false");
  assert.equal(values.get("--header-initial-above"), "30px");
  assert.equal(values.get("--header-initial-applied-offset"), "8px");
  markerTop = 37;
  scrollHandler?.();
  assert.equal(script.dataset.headerInitialScrolled, "true");
});

test("fixed headers apply their default offset above page content before hydration", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderInternal, {
      config: {
        name: "Header",
        menu: [],
        position: "fixed",
        allowContentAbove: true,
        topOffset: 24,
      },
      aboveHeaderContent: createElement("div", null, "Above"),
      children: "Header content",
    }),
  );

  const scriptText = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(scriptText);
  assert.match(html, /--header-initial-rest-offset-desktop:24px/);
  const values = new Map<string, string>();
  const rule = {
    style: {
      setProperty: (key: string, value: string) => values.set(key, value),
    },
  };

  const sheet = { cssRules: [rule], insertRule: () => 0 };
  const slot = { getBoundingClientRect: () => ({ bottom: 40 }) };
  const marker = { previousElementSibling: slot };
  const script = {
    previousElementSibling: { previousElementSibling: marker, sheet },
    isConnected: true,
    dataset: {} as Record<string, string>,
  };

  const effectiveWindow = {
    scrollY: 0,
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  runInNewContext(scriptText, {
    document: { currentScript: script },
    window: effectiveWindow,
  });

  assert.equal(values.get("--header-initial-above"), "40px");
  assert.equal(values.get("--header-initial-applied-offset"), "24px");
  assert.equal(script.dataset.headerInitialPositioned, "true");
  assert.equal(script.dataset.headerInitialScrolled, "false");
});

test("disabled custom menu button styles do not initialize scrolled styling", () => {
  const props = {
    config: {
      name: "Header",
      menu: [],
      position: "fixed" as const,
      useCustomMenuButton: false,
      menuButton: { scrolled: { variant: "primary" as const } },
    },
    children: "Header",
  };

  const disabled = renderToStaticMarkup(createElement(HeaderInternal, props));
  const enabled = renderToStaticMarkup(
    createElement(HeaderInternal, {
      ...props,
      config: { ...props.config, useCustomMenuButton: true },
    }),
  );

  assert.doesNotMatch(disabled, /data-header-initial-id/);
  assert.match(enabled, /data-header-initial-id/);
});
