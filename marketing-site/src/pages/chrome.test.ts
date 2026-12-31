import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHeaders,
  buildPages,
  HERO_HEADER_NAME,
  MAIN_HEADER_NAME,
} from "./index";

test("home and hero headers share floating pill chrome", () => {
  const pages = buildPages();
  const headers = buildHeaders();
  const home = pages.find((page) => page.slug === "home");
  const features = pages.find((page) => page.slug === "features");
  const hero = headers.find((entry) => entry.name === HERO_HEADER_NAME);
  const main = headers.find((entry) => entry.name === MAIN_HEADER_NAME);

  assert.ok(home);
  assert.ok(features);
  assert.ok(hero);
  assert.ok(main);
  assert.equal(home.headerName, MAIN_HEADER_NAME);
  assert.equal(features.headerName, HERO_HEADER_NAME);
  assert.equal(hero.position, "fixed");
  assert.equal(main.position, "sticky");
  assert.equal(hero.useCustomWidth, true);
  assert.equal(main.useCustomWidth, true);
  assert.deepEqual(hero.width, { base: { value: 94, unit: "%" } });
  assert.deepEqual(main.width, hero.width);
  assert.equal(hero.borderRadius, "full");
  assert.equal(main.borderRadius, "full");
  assert.equal(hero.topOffset, 16);
  assert.equal(main.topOffset, 16);
  assert.equal(hero.backdropBlur, true);
  assert.equal(main.backdropBlur, true);
  assert.equal(hero.shadow, true);
  assert.equal(main.shadow, true);
  const signup = main.menu?.find(
    (item: { label?: string }) => item.label === "Get started free",
  );
  assert.equal(signup?.type, "button");
  assert.equal(signup?.variant, "primary");
  assert.match(String(signup?.className), /rounded-\[10px\]/);
  assert.equal(hero.scrolled?.topOffset, 16);
  assert.equal(main.scrolled?.topOffset, 16);
  assert.equal(hero.fullWidthContent, true);
  assert.equal(main.fullWidthContent, true);
  assert.equal(hero.collapseMenuOnOverflow, true);
  assert.equal(hero.collapsedMenuBehavior, "more");
  assert.equal(main.collapseMenuOnOverflow, true);
  assert.equal(main.collapsedMenuBehavior, "more");
  assert.ok(
    pages
      .filter((page) => page.headerName === HERO_HEADER_NAME)
      .some((page) => page.slug !== "home"),
  );

  const heroBlock = features.content.data.children.find(
    (child: { type?: string }) => child.type === "PageHero",
  );
  const titleContainer = heroBlock?.data.props.title.children[0];

  assert.ok(heroBlock);
  assert.equal(heroBlock.data.style.margin, undefined);
  assert.equal(titleContainer.type, "Container");
  assert.deepEqual(titleContainer.data.style.margin, [
    {
      value: {
        top: { value: 24, unit: "px" },
      },
    },
  ]);
});
