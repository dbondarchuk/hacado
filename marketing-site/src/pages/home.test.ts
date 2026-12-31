import assert from "node:assert/strict";
import test from "node:test";
import { buildHeaders, buildPages, MAIN_HEADER_NAME } from "./index";

test("home leads with the website and ChatGPT / Google discovery", () => {
  const pages = buildPages();
  const home = pages.find((page) => page.slug === "home");
  assert.ok(home);

  const html = JSON.stringify(home.content);
  assert.match(html, /Built to be found/);
  assert.match(html, /ChatGPT/);
  assert.match(html, /Google search/);
  assert.match(html, /"id":"found"/);
});

test("home has an above-header announcement for Google Business Profile", () => {
  const pages = buildPages();
  const home = pages.find((page) => page.slug === "home");
  assert.ok(home);

  const announcements = home.content.data.children.filter(
    (child: any) => child?.metadata?.placement === "above-header",
  );

  assert.equal(announcements.length, 1);
  const announcement = announcements[0] as any;
  assert.equal(announcement.type, "AboveHeader");
  assert.equal(announcement.data.props.position, "static");
  const children =
    announcement.data.props.content.children[0].data.props.children;
  assert.equal(children[0].type, "Icon");
  assert.match(children[1].data.props.text, /Google Business Profile/);
  assert.doesNotMatch(children[1].data.props.text, /beta/i);
  assert.equal(
    children[2].data.props.url,
    "/integrations/google-business-profile",
  );
  assert.ok(
    pages.some((page) => `/${page.slug}` === children[2].data.props.url),
  );

  const header = buildHeaders().find((entry) => entry.name === home.headerName);
  assert.equal(home.headerName, MAIN_HEADER_NAME);
  assert.ok(header && "allowContentAbove" in header && header.allowContentAbove);
  assert.equal(header?.position, "sticky");
  assert.ok(
    pages
      .filter((page) => page.slug !== "home")
      .every((page) =>
        page.content.data.children.every(
          (child: any) => child?.metadata?.placement !== "above-header",
        ),
      ),
  );
});
