import { usePageThemeVariables } from "@hacado/page-builder-base/context";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PageTemplateScope } from "./template-scope";

test("only opted-in pages wrap header and footer in template variables", () => {
  const styling = {
    colors: [{ type: "primary", value: "#ff0000" }],
    fonts: { primary: "Montserrat" },
  };

  const content = (
    <>
      <header>Header</header>
      <main>Body</main>
      <footer>Footer</footer>
    </>
  );

  const render = (enabled: boolean) =>
    renderToStaticMarkup(
      <PageTemplateScope
        document={{
          type: "PageLayout",
          data: {
            templateStyling: styling,
            templateStylingIncludesChrome: enabled,
          },
        }}
      >
        {content}
      </PageTemplateScope>,
    );

  const disabled = render(false);
  assert.equal(
    disabled,
    "<header>Header</header><main>Body</main><footer>Footer</footer>",
  );

  const enabled = render(true);
  assert.match(enabled, /--value-primary-color:0\.0 100\.0% 50\.0%/);
  assert.match(enabled, /--font-primary-value/);
  assert.match(
    enabled,
    /<header>Header<\/header><main>Body<\/main><footer>Footer<\/footer>/,
  );
});

test("page theme is available to header menu portals through React context", () => {
  function Menu() {
    const variables = usePageThemeVariables();
    return (
      <div data-menu="" style={variables}>
        Menu
      </div>
    );
  }

  const html = renderToStaticMarkup(
    <PageTemplateScope
      document={{
        type: "PageLayout",
        data: {
          templateStyling: { colors: [{ type: "primary", value: "#ff0000" }] },
          templateStylingIncludesChrome: true,
        },
      }}
    >
      <Menu />
    </PageTemplateScope>,
  );

  assert.match(
    html,
    /data-menu="" style="[^"]*--value-primary-color:0\.0 100\.0% 50\.0%/,
  );

  const withoutOptIn = renderToStaticMarkup(
    <PageTemplateScope document={{ type: "PageLayout", data: {} }} alwaysWrap>
      <Menu />
    </PageTemplateScope>,
  );

  assert.doesNotMatch(withoutOptIn, /--value-primary-color/);
});
