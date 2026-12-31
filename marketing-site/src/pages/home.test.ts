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
  assert.match(html, /Google Search/);
  assert.match(html, /Create my booking site/);
  assert.match(html, /Browse templates/);
  assert.match(html, /All integrations/);
  assert.match(html, /View all templates/);
  assert.match(html, /Discover the website builder/);
  assert.match(html, /Learn about Avo Insights/);
  assert.match(html, /All features/);
  assert.match(html, /Compare plans/);
  assert.match(html, /Live demo/);
  assert.doesNotMatch(html, /Explore templates/);
  assert.doesNotMatch(html, /Explore all features/);
  assert.doesNotMatch(html, /Compare all features/);
  assert.match(html, /Let clients explore your work/);
  assert.match(html, /Free to start/);
  assert.match(html, /atelier-north\.hacado\.me/);
  assert.match(html, /hacado-tour-v2/);
  assert.match(html, /Try Hacado for yourself\. Click anywhere to explore\./);
  assert.match(html, /Try Hacado for yourself\. Tap anywhere to explore\./);
  assert.match(html, /Click to try it yourself/);
  assert.match(html, /Tap to try it yourself/);
  assert.doesNotMatch(html, /MarketingBrowserCarousel/);
  assert.doesNotMatch(html, /hacado-product-demo/);
  assert.match(html, /Meet Avo/);
  assert.match(html, /avo-hero-chat/);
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
  assert.ok(
    header && "allowContentAbove" in header && header.allowContentAbove,
  );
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
