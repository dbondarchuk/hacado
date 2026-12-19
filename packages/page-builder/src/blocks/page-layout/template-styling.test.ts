import assert from "node:assert/strict";
import { test } from "node:test";
import { PageLayoutPropsSchema } from "./schema";
import {
  pageChromeTemplateStyling,
  templateStylingVariables,
} from "./template-styling";

test("page template colors and fonts survive validation and are scoped to the page", () => {
  const templateStyling = {
    colors: [{ type: "primary" as const, value: "#ff0000" }],
    fonts: {
      primary: "Montserrat" as const,
      secondary: "Playfair Display" as const,
    },
  };

  const page = PageLayoutPropsSchema.parse({
    fontFamily: "PRIMARY",
    fullWidth: true,
    children: [],
    templateStyling,
  });

  assert.deepEqual(page.templateStyling, templateStyling);
  const variables = templateStylingVariables(page.templateStyling) as Record<
    string,
    string
  >;

  assert.equal(variables["--value-primary-color"], "0.0 100.0% 50.0%");
  assert.equal(variables["--primary"], variables["--value-primary-color"]);
  assert.equal(variables["--font-primary-value"], '"Montserrat"');
  assert.deepEqual(templateStylingVariables(undefined), {});
});

test("header and footer styling requires a valid page theme and explicit opt-in", () => {
  const templateStyling = {
    colors: [{ type: "primary", value: "#ff0000" }],
    fonts: { primary: "Montserrat" },
  };

  const page = {
    type: "PageLayout",
    data: { templateStyling, templateStylingIncludesChrome: true },
  };

  assert.deepEqual(pageChromeTemplateStyling(page), templateStyling);
  assert.equal(
    pageChromeTemplateStyling({
      ...page,
      data: { ...page.data, templateStylingIncludesChrome: false },
    }),
    undefined,
  );

  assert.equal(
    pageChromeTemplateStyling({
      ...page,
      data: { templateStylingIncludesChrome: true },
    }),
    undefined,
  );

  assert.equal(
    pageChromeTemplateStyling({ ...page, type: "Other" }),
    undefined,
  );

  assert.equal(
    pageChromeTemplateStyling({
      ...page,
      data: {
        ...page.data,
        templateStyling: { fonts: { primary: "not-a-font" } },
      },
    }),
    undefined,
  );
});
