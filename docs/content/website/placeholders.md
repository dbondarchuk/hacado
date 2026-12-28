---
description: Put your business details, the year, and page values into pages and footers with placeholders, and find out which ones are available.
---

# Placeholders

A placeholder is a name in double curly braces, such as `{{general.name}}`. When a visitor opens the page, Hacado swaps it for the real value. You write the line once, and it stays correct. Change your phone number in **Settings**, and every page and footer shows the new one.

Placeholders work in pages and in **[footers](/docs/website/footers)**. They use the same rules as the messages you send to customers, so **[Using template expressions](/docs/how-to-guides/templates/template-expressions)** covers the finer points, such as dates, prices, and repeating a list. This page covers what is available on a website.

## Use a placeholder

1. Open a page, or a footer, in the builder.
2. Click into a text block, such as a **[Heading](/docs/website/blocks/heading)** or **[Text](/docs/website/blocks/text)**.
3. Type the placeholder where the value should go. For example: `© {{now.year}} {{general.name}}`.

On the canvas you see what you typed.

![A footer line on the canvas, showing the placeholders as typed](/img/website/placeholders-raw.png)

4. Click **Preview** in the toolbar.

![The builder toolbar, with Preview, View context, and the blocks panel on the right](/img/website/placeholders-toolbar-context.png)

**Preview** shows the real values.

![The same footer line in Preview, with the year and the business name filled in](/img/website/placeholders-preview.png)

Click **Preview** again to go back to editing.

## See what is available

You do not have to guess the names. The builder lists every value.

1. Click **View context** in the toolbar. It is the button with curly braces.
2. Read the list in **Context values**. Open a group to see what is inside.
3. Point at a value and click the small copy icon next to it.

That copies the path, such as `general.phone`, without the braces. Paste it between two pairs of braces.

In a footer, the list looks like this.

![The Context values dialog in a footer, with general, brand, social, and now](/img/website/placeholders-context-footer.png)

On a page, it has more, such as the page's title, address, and publish date.

![The Context values dialog on a page, with title, slug, description, published, and publishDate](/img/website/placeholders-context-page.png)

Only use paths that appear there. A path is case-sensitive. `{{general.name}}` works. `{{General.Name}}` does not.

## Your business

These come from **Settings**, then **Brand**. See **[Brand](/docs/settings/brand)**. They are the same in pages and footers.

| Placeholder | It shows |
| --- | --- |
| `{{general.name}}` | Your business name. |
| `{{general.industry}}` | Your industry. |
| `{{general.phone}}` | Your business phone number. |
| `{{general.email}}` | Your business email. |
| `{{general.address.formatted}}` | Your address on one line. |
| `{{general.address.streetAddress}}` | The street. The address also has `addressLine2`, `addressLocality`, `addressRegion`, `postalCode`, and `addressCountry`. |
| `{{general.country}}` | Your country. |
| `{{general.currency}}` | Your currency. |
| `{{general.timeZone}}` | Your time zone. |
| `{{brand.title}}` | The site title from the **Brand** tab. |
| `{{brand.description}}` | The site description. |
| `{{brand.keywords}}` | The site keywords. |
| `{{websiteTitle}}` | The website SEO title from Brand settings. |
| `{{websiteDescription}}` | The website SEO description from Brand settings. |
| `{{websiteKeywords}}` | The website SEO keywords from Brand settings. |
| `{{brand.language}}` | The site language. |
| `{{social.links}}` | Your social links, as a list. Each one has a `type`, such as `instagram`, and a `url`. |

An empty value shows nothing. If you have not entered an address, `{{general.address.formatted}}` is blank.

## Today's date

`now` is the moment the page is shown. Use a piece of it.

| Placeholder | Example |
| --- | --- |
| `{{now.year}}` | 2026 |
| `{{now.date}}` | December 2, 2026 |
| `{{now.dateHuge}}` | Wednesday, December 2, 2026 |
| `{{now.medium}}` | Dec 2, 2026, 1:51 PM |
| `{{now.short}}` | 12/2/2026, 1:51 PM |
| `{{now.time}}` | 1:51 PM |
| `{{now.month.name}}` | December |
| `{{now.month.short}}` | Dec |
| `{{now.day.text}}` | Wednesday |
| `{{now.day.short}}` | Wed |
| `{{now.day.number}}` | 2 |

The words are written in your site language. `{{now}}` alone is the whole set of pieces, not a line of text. See **[Using template expressions](/docs/how-to-guides/templates/template-expressions)** for every date piece.

## The page

On a page, you also get the page's own details.

| Placeholder | It shows |
| --- | --- |
| `{{title}}` | The page title. |
| `{{description}}` | The page description. |
| `{{keywords}}` | The page keywords. |
| `{{slug}}` | The page address as saved. |
| `{{path}}` | The address the visitor opened, without the first slash. It is empty on the home page of your live site. |
| `{{language}}` | The page language, when you set one. |
| `{{tags}}` | The page tags, as a list. |
| `{{publishDate.date}}` | The publish date. It has the same pieces as `now`. |
| `{{params.slug}}` | The changing part of an address. A page at `blog/[slug]` gets the visitor's post in `params.slug`. |
| `{{searchParams.promo}}` | The value after `?promo=` in the address. Any name after `?` works the same way. |

On a Blog post page, the post also fills `{{postTitle}}`, `{{postDescription}}`, and the other values in [Blog](/docs/apps/blog#values-the-post-gives-the-page).

On your live site, the page also has `page`, which holds the same details as `{{page.title}}`, and `isPage`. In the builder, the context list is a sample.

When someone has just booked, the page they land on also has `appointment`, with the booking in it. In the builder, `appointment` is sample data. See **[Booking Confirmation](/docs/website/blocks/booking-confirmation-simple)**.

### In a footer

A footer on a live page gets the same values as the page it sits on. A footer can show `{{title}}` or `{{searchParams.promo}}`, and it shows that page's value on each page.

The list in the footer builder only has `general`, `brand`, `social`, and `now`. It cannot show the page values, because the footer is not on a page yet. Use **View context** on the page to see them.

## Examples

A copyright line:

```
© {{now.year}} {{general.name}}
```

Contact details:

```
{{general.phone}}
{{general.email}}
{{general.address.formatted}}
```

Show a label only when there is something to show. A section, between `{{#...}}` and `{{/...}}`, is left out when the value is empty:

```
{{#general.phone}}Call us: {{general.phone}}{{/general.phone}}
```

Welcome a visitor who comes from a link such as `?promo=spring`:

```
{{#searchParams.promo}}Your code: {{searchParams.promo}}{{/searchParams.promo}}
```

The page title in a heading:

```
{{title}}
```

## If a placeholder does not work

- **You see the braces on the canvas.** That is normal while you edit. Click **Preview**.
- **You see the braces in Preview.** Check the spelling and the capitals against **View context**.
- **You see nothing.** The value is empty. Fill it in under **Settings**, or check that the path exists in the list.
- **You see an error message instead of your text.** The braces do not match, or a section is not closed. Fix the placeholder and look again.

### Good to know

- Placeholders are replaced in the text of a block, such as a heading or a paragraph.
- **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Repeatable](/docs/website/pages/repeatable)**, and **[Loop Container](/docs/website/blocks/loop-container)** use the same values, but you write them as an expression, with no braces. `searchParams.promo` shows a group only when the address has `?promo=`.
- Preview shows your real business details. If you take a screenshot of it, check it for your phone number and email first.

## Related

- [Footers](/docs/website/footers)
- [Page builder](/docs/website/pages/builder)
- [Using template expressions](/docs/how-to-guides/templates/template-expressions)
- [Brand](/docs/settings/brand)
