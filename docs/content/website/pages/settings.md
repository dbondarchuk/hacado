---
description: Set a page's title, URL, header, footer, publishing, language, and search text.
---

# Page settings

Open a page, then open **Settings** on the right. **Title** and **URL** stay above the canvas. Everything else is on this tab.

![Page settings with header, footer, Published, publish date, language, tags, and keywords](/img/website/page-settings.png)

## Title and URL

**Title** is required. It is the browser tab, the search result, and the name in **Pages**. It is also used to generate the URL.

**URL** is required. It is the path on your site. On a new page it fills in from the title, and you can change it. Changing it later can break links you have already shared.

The home page URL stays `home`.

## Header, footer, and publishing

| Field            | What it does                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Header**       | Which header this page uses. Clear it to show the page with no header. See **[Headers](/docs/website/headers)**.                                                                    |
| **Footer**       | Which footer this page uses. Clear it to show the page with no footer. See **[Footers](/docs/website/footers)**.                          |
| **Published?**   | On, visitors can see the page. Off, it stays a draft.                                                                                     |
| **Publish date** | Required. Used for search, for the order of pages, and to decide if visitors can see the page yet. A future date stays hidden until then. |
| **Language**     | **Default** uses the site language. Pick another language when this page is written in that language.                                     |

## Tags, search, and sharing

**Tags** are labels for your own sorting. Visitors do not see them as a menu.

**Keywords** are required. Separate them with commas. Each one must be at least 2 characters.

**Description** is required. It is the search snippet, and a page list can use it as the preview.

**Featured image** is optional. **Select featured image**, then **Select**. It is the image when the page is shared. It overrides a featured image an app would have used, such as a blog post image.

![Description, featured image, and the three combine checkboxes](/img/website/page-settings-more.png)

Three checkboxes control whether this page is combined with the website-wide search text:

| Checkbox                       | If you leave it off                                                       |
| ------------------------------ | ------------------------------------------------------------------------- |
| **Do not combine title**       | The tab title is `{{title}} \| {{websiteTitle}}`.                       |
| **Do not combine description** | The description is this page's description, then the website description. |
| **Do not combine keywords**    | Keywords are `{{websiteKeywords}}, {{keywords}}`.                       |

Turn a box on to use only this page's value.

In the title, description, and keywords fields, use `{{websiteTitle}}`, `{{websiteDescription}}`, and `{{websiteKeywords}}` to insert your website's Brand settings. You can also use `{{title}}`, `{{description}}`, and `{{keywords}}` to insert another page field. A field's own variable is empty within that field, and circular references are empty where the cycle closes. If you add a website value yourself, turn on the corresponding **Do not combine** checkbox to avoid adding it twice.

## Related

- [Page builder](./builder)
- [Working with pages](/docs/website/pages)
- [Search engines and sitemap.xml](/docs/website/search-engines)
