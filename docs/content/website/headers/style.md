---
description: Choose where a header sits, its colors, logo, and name, and how it changes when the page scrolls or opens on a phone.
---

# Header style

The **Style** tab sets how a header looks and behaves: where it sits, its colors, and what it shows next to the menu. Many settings can differ when the visitor scrolls, or on a phone.

## Preview

The preview sits above the tabs. It shows your logo or business name and your menu, and it follows every change you make, before you save.

Two switches change what you see:

| Switch | What it shows |
| --- | --- |
| **Desktop** and **Mobile** | The header on a wide screen, or the phone layout. |
| **At top** and **Scrolled** | The header when the page is at the top, or after the visitor scrolls down. |

![The preview on Mobile, with the business name and the menu button](/img/website/headers-preview-mobile.png)

On a phone the menu collapses into a button. Click it, and the items open in a drawer. The switch happens on screens narrower than about 1,024 pixels, so a small laptop window can show the phone layout too.

![The preview on Scrolled, with a soft shadow under the header](/img/website/headers-preview-scrolled.png)

**Scrolled** is turned off while the position is **Static**. A static header does not change when the page scrolls.

## Position

**Position** decides how the header sits on the page.

![The Position list with Static, Sticky, and Fixed, each with a short description](/img/website/headers-position-menu.png)

| Position | What happens |
| --- | --- |
| **Static** | The header scrolls away with the page content. |
| **Sticky** | The header stays at the top while the visitor scrolls. It still takes up its own space, so the page starts below it. |
| **Fixed** | The header floats over the page content and stays pinned to the top of the screen. |

Use **Sticky** for a normal bar that is always in reach. Use **Fixed** when the header should sit on top of a large picture at the top of the page.

## Full width

**Full width** stretches the content of the header across the whole screen. When it is off, the logo and menu line up with the rest of the page.

## Content above the header

Turn on **Allow content above header** to use an **Above-header content** page element with this header.

![The Allow content above header switch, turned on](/img/website/headers-allow-content-above.png)

In the page builder, add the element from **Page elements** and edit its content like other blocks. Its **Static** position scrolls away; **Sticky** keeps it at the top. Sticky and fixed headers adjust their position to the visible content above them. A fixed header continues to overlay the page.

The setting applies wherever this header is used, while the content belongs to the individual page. Add at most one above-header element per page. If the setting is off, the element does not appear and the builder shows a warning with a **Header settings** link.

See **[Above-header content](/docs/website/blocks/above-header)**.

## Settings that can change on scroll and on a phone

Most of the rest of the tab is a list of settings. Each one is a card with up to four fields:

| Field | When it applies |
| --- | --- |
| **Default** | At the top of the page, on a wide screen. |
| **On scroll** | After the visitor scrolls, on a wide screen. |
| **Mobile** | At the top of the page, on a phone. |
| **Mobile on scroll** | After the visitor scrolls, on a phone. |

**On scroll** and **Mobile on scroll** only appear when the position is **Sticky** or **Fixed**. With **Static**, you only get **Default** and **Mobile**.

Leave a field on **Inherit default** to use the main setting. Fill it in only for the case that should look different. Click the **X** next to a color, size, or font field to clear it.

![The Show logo and Logo image cards, each with Default, On scroll, Mobile, and Mobile on scroll](/img/website/headers-logo-rows.png)

### Colors

| Setting | What it does |
| --- | --- |
| **Background** | The color behind the header. Choose a color from your theme, **Transparent**, or a custom color. |
| **Text color** | The color of the business name and menu text. A menu item can have its own color. See **[Header menu](/docs/website/headers/menu)**. |

### Logo and name

| Setting | What it does |
| --- | --- |
| **Show logo** | **Yes** shows the logo. **No** hides it. |
| **Logo image** | Click **Select** to pick an image from your assets. See **[Choosing an asset](/docs/website/assets/picker)**. Leave it empty to use the logo from **Settings**, then **Brand**. For **On scroll**, leave it empty to keep the logo from **Default**. |
| **Logo size** | **Extra small**, **Small**, **Medium**, **Large**, or **X-large**. |
| **Hide name** | **Yes** hides the business name next to the logo. |
| **Logo font size** | The size of the name: **Extra small**, **Small**, **Medium**, **Large**, or **X-large**. |
| **Logo name font weight** | **Light**, **Regular**, **Medium**, **Semibold**, or **Bold**. |
| **Custom logo text** | Text to show instead of your business name. Click the **X** to clear it. |

![The Custom logo text card, with four empty text fields](/img/website/headers-custom-logo-text.png)

### Effects

| Setting | What it does |
| --- | --- |
| **Backdrop blur** | Frosts the header, so the page shows through it softly. It only appears for **Sticky** and **Fixed** headers. |
| **Header shadow** | Adds a soft shadow under the header. |

![The Backdrop blur and Header shadow cards, with No at the top of the page and Yes on scroll](/img/website/headers-blur-shadow.png)

## Example: a header that floats over a picture

A good model is the **Overlay Header** in the example website. It is **Fixed**, so it floats over the picture at the top of the page. At the top, its **Background** is **Transparent** and its text is light, so the picture shows through. On scroll, the background fills in with a solid color, so the menu stays easy to read over the page.

![The Overlay Header, with Position Fixed, a transparent Default background, and a solid background on scroll](/img/website/headers-overlay-example.png)

To build one:

1. Create a header, and set **Position** to **Fixed**.
2. Set **Background**, **Default**, to **Transparent**.
3. Set **Background**, **On scroll**, to a solid color.
4. Set **Text color**, **Default**, to a color that reads well on your picture.
5. Set **Text color**, **On scroll**, to a color that reads well on the solid background.
6. Click **Scrolled** in the preview to check both states, and click **Save**.

### Good to know

- A fixed header sits on top of the page. Put a large picture or a color at the top of the page, or the header will cover the first lines of text. Check the page in **Preview**.
- A banner at the top of a page and a sticky or fixed header can overlap. See **[Sticky banner](/docs/website/blocks/sticky-banner)** and **[Above-header content](/docs/website/blocks/above-header)**.
- Pick text colors that stay readable on both the transparent and the solid background.
- Settings you leave on **Inherit default** follow the main setting. When you change **Default** later, they change too.

## Related

- [Headers](/docs/website/headers)
- [Header menu](/docs/website/headers/menu)
- [Above-header content](/docs/website/blocks/above-header)
- [Brand](/docs/settings/brand)
