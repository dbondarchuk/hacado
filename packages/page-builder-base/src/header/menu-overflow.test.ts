import { strict as assert } from "node:assert";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import {
  measureHeaderMenu,
  measureHeaderMoreMenu,
  shouldCollapseHeaderMenu,
} from "./menu-overflow";

test("desktop navigation collapses only when its contents no longer fit", () => {
  assert.equal(shouldCollapseHeaderMenu(500, 180, [100, 140], 16, 24), false);
  assert.equal(shouldCollapseHeaderMenu(459, 180, [100, 140], 16, 24), true);
  assert.equal(shouldCollapseHeaderMenu(460, 180, [100, 140], 16, 24), false);
  assert.equal(shouldCollapseHeaderMenu(400, 150, [100, 0, 120], 16, 6), false);
});

test("the first-paint measurement runs without module dependencies", () => {
  const calculate = runInNewContext(`(${shouldCollapseHeaderMenu.toString()})`);
  const measure = runInNewContext(`(${measureHeaderMenu.toString()})`);
  const logo = { getBoundingClientRect: () => ({ width: 180 }) };
  const item = {
    hasAttribute: () => false,
    getBoundingClientRect: () => ({ width: 140 }),
    scrollWidth: 140,
  };

  const menu = { children: [item, item] };
  const styles = {
    display: "block",
    paddingLeft: "16px",
    paddingRight: "16px",
    marginLeft: "0px",
    marginRight: "0px",
    columnGap: "16px",
  };

  const content = {
    clientWidth: 500,
    querySelector: () => logo,
    ownerDocument: { defaultView: { getComputedStyle: () => styles } },
  };

  assert.equal(measure(content, menu, calculate), true);
  content.clientWidth = 600;
  assert.equal(measure(content, menu, calculate), false);
});

test("More keeps the pinned item out of its overflow list and retains links that fit", () => {
  const logo = { getBoundingClientRect: () => ({ width: 180 }) };
  const makeItem = (width: number, pinned = false) => ({
    hasAttribute: (name: string) =>
      name === "data-header-menu-pinned" && pinned,
    getBoundingClientRect: () => ({ width }),
    scrollWidth: width,
  });

  const menu = {
    children: [
      makeItem(100, true),
      makeItem(120),
      makeItem(130),
      makeItem(140),
    ],
  };

  const action = { getBoundingClientRect: () => ({ width: 120 }) };
  const styles = {
    display: "block",
    paddingLeft: "16px",
    paddingRight: "16px",
    marginLeft: "0px",
    marginRight: "0px",
    columnGap: "16px",
  };

  const content = {
    clientWidth: 600,
    querySelector: () => logo,
    ownerDocument: { defaultView: { getComputedStyle: () => styles } },
  };

  assert.deepEqual(
    measureHeaderMoreMenu(
      content as never,
      menu as never,
      action as never,
      measureHeaderMenu,
      shouldCollapseHeaderMenu,
    ),
    { collapsed: true, hidden: [0, 2, 3] },
  );

  content.clientWidth = 1000;
  assert.deepEqual(
    measureHeaderMoreMenu(
      content as never,
      menu as never,
      action as never,
      measureHeaderMenu,
      shouldCollapseHeaderMenu,
    ),
    { collapsed: false, hidden: [] },
  );
});

test("More uses laid-out width, not submenu scrollWidth, and ignores spacers", () => {
  const logo = { getBoundingClientRect: () => ({ width: 120 }) };
  const makeItem = (
    width: number,
    flags: { pinned?: boolean; spacer?: boolean; scrollWidth?: number } = {},
  ) => ({
    hasAttribute: (name: string) =>
      (name === "data-header-menu-pinned" && Boolean(flags.pinned)) ||
      (name === "data-header-menu-spacer" && Boolean(flags.spacer)),
    getBoundingClientRect: () => ({ width }),
    scrollWidth: flags.scrollWidth ?? width,
  });

  const menu = {
    children: [
      makeItem(0, { spacer: true }),
      makeItem(80, { scrollWidth: 448 }),
      makeItem(80, { scrollWidth: 448 }),
      makeItem(80),
      makeItem(80),
      makeItem(0, { spacer: true }),
      makeItem(70),
      makeItem(110, { pinned: true }),
    ],
  };

  const action = { getBoundingClientRect: () => ({ width: 150 }) };
  const styles = {
    display: "block",
    paddingLeft: "16px",
    paddingRight: "16px",
    marginLeft: "0px",
    marginRight: "0px",
    columnGap: "16px",
  };

  const content = {
    clientWidth: 560,
    querySelector: () => logo,
    ownerDocument: { defaultView: { getComputedStyle: () => styles } },
  };

  assert.deepEqual(
    measureHeaderMoreMenu(
      content as never,
      menu as never,
      action as never,
      measureHeaderMenu,
      shouldCollapseHeaderMenu,
    ),
    { collapsed: true, hidden: [0, 3, 4, 5, 6, 7] },
  );
});
