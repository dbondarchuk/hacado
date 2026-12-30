---
description: Recipes for headers that look finished on the website, including floating pills, overlay photos, collapse on smaller desktops, and phone menus.
---

# Beautiful headers

A header is the first thing visitors see. These recipes use the **Style** tab on a header, then show the result on the live page. They do not use page-builder styles on the header itself.

Open **Appearance**, then **Headers**, and edit a header. See **[Header style](/docs/website/headers/style)** for every field.

## Before you start

- Create or clone a header. The name is only for you.
- Choose the header on the page in **Settings**. See **[Page settings](/docs/website/pages/settings)**.
- Put a large picture or a solid color at the top of the page if the header will float over it.
- Click **Desktop**, **Mobile**, **At top**, and **Scrolled** in the preview before you save.

## A floating pill that sits over the page

**Use this when:** You want the header to look like a card, with space around it, instead of a strip that touches both edges.

**You need:** **Position** **Sticky** or **Fixed**.

1. Set **Position** to **Sticky** or **Fixed**.
2. Turn on **Custom header width**.
3. Set **Default** to **94** and **%**. Leave **Large desktops** empty so extra-wide screens keep the same share.
4. Set **Corner radius**, **Default**, to **Full**.
5. Set **Top offset**, **Default**, to **16**.
6. Set **Background**, **On scroll**, to a solid color, and **Header shadow**, **On scroll**, to **Yes**, so the pill stays readable as the page moves.
7. Click **Save**.

On the website the bar sits inset from the sides, with a gap above it. After the visitor scrolls, the solid background makes the pill obvious.

![The home page after scroll, with a rounded header inset from the sides](/img/website/headers-website-floating.png)

![Custom header width at 94 percent and Corner radius Full](/img/website/headers-custom-width.png)

### Good to know

- **90%** to **96%** is a usual range. Lower values look more like a floating card. **100%** with a radius still rounds the corners but leaves no side gap.
- Use **px** when you want a fixed bar, such as **1200**, instead of a share of the screen.
- **Full-width content** only changes how the logo and menu sit *inside* the bar. Turn it on if the items should reach the rounded ends.

## A header that sits on a photo, then solidifies

**Use this when:** The top of the page is a large picture, and the menu should not cover it with a solid bar until the visitor scrolls.

**You need:** **Position** **Fixed**, and a hero picture or color behind it.

1. Set **Position** to **Fixed**.
2. Set **Background**, **Default**, to **Transparent**.
3. Set **Background**, **On scroll**, to a solid color from your brand.
4. Set **Text color**, **Default**, to a light color if the picture is dark, or a dark color if the picture is light.
5. Set **Text color**, **On scroll**, to a color that reads on the solid background.
6. Optionally add the floating pill settings from the recipe above, so the solid state is inset and rounded.
7. Click **Scrolled** in the preview, then **Save**.

At the top, the picture shows through. After scroll, the bar fills in.

![The home page at the top, with a transparent header over the hero picture](/img/website/headers-website-overlay.png)

![The same header after scroll, as a solid pill](/img/website/headers-website-floating-bar.png)

### Good to know

- **Backdrop blur**, **On scroll**, set to **Yes** frosts the bar so content still shows through a little.
- A fixed header covers the first lines of the page. Add padding at the top of the first section, or keep the hero tall enough.
- If a banner sits above the header, raise **Top offset** or use **[Above-header content](/docs/website/blocks/above-header)**.

## A full-width bar that stays in place

**Use this when:** You want a classic site header that never floats.

1. Set **Position** to **Sticky**.
2. Leave **Custom header width** off.
3. Set **Top offset** to empty or **0**.
4. Set **Corner radius** to **Off** if it is visible.
5. Give **Background** a solid color, and turn **Header shadow** on for **On scroll** if you want a line under the bar.

The header stays the width of the page and pins to the top as the visitor scrolls.

## A long menu that does not overflow

**Use this when:** The desktop menu has many links, or visitors use a laptop-sized window.

1. Turn on **Collapse desktop menu when space is limited**.
2. Choose **Collapsed menu style**.
3. Mark **Show on mobile header** on the item that should stay in the bar, usually **Book**. See **[Header menu](/docs/website/headers/menu)**.
4. Click **Save**.

When the logo and the links no longer fit, a menu button appears on desktop too.

| Style | Try it when |
| --- | --- |
| **Side drawer** | You want the same drawer as on a phone. |
| **Dropdown panel** | You want a compact list under the button. |
| **Expanded header panel** | You want the bar itself to grow. |
| **More menu (keep links visible)** | You want as many links as possible to stay in the bar. |

![The collapse switch and Collapsed menu style](/img/website/headers-collapse-menu.png)

On a phone the menu is always a button. Tap it to open the drawer.

![The home page on a phone, with the menu button](/img/website/headers-website-mobile.png)

![The Menu drawer on a phone](/img/website/headers-website-mobile-drawer.png)

Turn on **Custom menu button** if the hamburger should match a **Book** button: variant, size, and color, including on scroll and on a phone.

![The Custom menu button switch](/img/website/headers-custom-menu-button.png)

## A quiet bar with only a name and Book

**Use this when:** The page is a landing page and you want as little chrome as possible.

1. Keep two items: your name or logo, and a **Book** button. See **[Header menu](/docs/website/headers/menu)**.
2. Set **Hide name** to **Yes** if you already show a large logo image.
3. Use the overlay recipe if the top of the page is a photo.
4. On a phone, turn on **Show on mobile header** for **Book**, so the button stays in the bar next to the menu.

## Checklist

After you save, open **View website** and check:

- The header at the top of the page, then after a short scroll.
- A laptop-sized window, if you turned on collapse.
- A phone-sized window: the menu button, the drawer, and any item pinned beside it.
- Text color on the picture and on the solid background.

### Good to know

- Header look is shared by every page that uses that header. Clone the header when one landing page should look different.
- **Custom header width** and **Top offset** do nothing on a **Static** header.
- Check contrast yourself. A light name on a light picture is the usual miss.

## Related

- [Header style](/docs/website/headers/style)
- [Header menu](/docs/website/headers/menu)
- [Headers](/docs/website/headers)
- [Polished design](/docs/website/guides/polished-design)
