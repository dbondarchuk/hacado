---
description: Find your sitemap.xml, see which pages it lists, and check that search engines can read it.
---

# Search engines and sitemap.xml

Hacado makes a **sitemap** for your site automatically. A sitemap is a file that lists the public addresses on your site, so search engines know which pages exist. You do not build it or upload it.

## Where to find it

Your sitemap is at your site address, followed by `/sitemap.xml`. For example:

```
https://yourbusiness.com/sitemap.xml
```

Your site address is the public address shown on **[Brand](/docs/settings/brand)** under **Your Hacado address**. If you connected your own domain, the sitemap is on that domain.

## What it lists

| Entry | Included when |
| --- | --- |
| The home page | Always. |
| Each page in **Pages** | The page is **Published**. Drafts are left out. |
| Each blog post | The [Blog](/docs/apps/blog) App is connected and the post is published. Drafts are left out. |
| Pages from other Apps | The App adds its own addresses to the sitemap. |

Each address can carry a **last modified** date. For a page, that is the last time it was saved.

## When it updates

Hacado builds the sitemap when someone asks for it. A new or changed page shows up in the sitemap without republishing anything. Search engines read the sitemap on their own schedule, so a change can take a while to appear in search results.

## How search engines find it

Hacado also publishes a `robots.txt` file at `https://yourbusiness.com/robots.txt`. That file names the sitemap, so most search engines find it without help. It also asks them not to visit the `/admin/` area. Hacado writes this file, and you do not edit it on this page.

To ask a search engine to read the sitemap sooner, submit the address in its webmaster tool, such as Google Search Console. You use your own account for that. Hacado does not submit it for you.

## Check the sitemap

1. Open the sitemap address in a browser.
2. You should see a page of XML that starts with `<urlset`. Each `<loc>` line is one address on your site.
3. If a page is missing, open **Pages** and check its **Published** status. A draft is never listed.

## Good to know

- To remove a page from the sitemap, set it to **Draft** in its settings. Deleting it also removes it.
- If you change a page's **URL**, the old address leaves the sitemap and the new one appears. Add a redirect from the old address so visitors and search engines reach the new one. See **[Redirect](/docs/website/blocks/redirect)**.
- The search text for each page, such as its description and keywords, is set in **[Page settings](/docs/website/pages/settings)**. The sitemap does not contain that text.

## Related

- [Brand](/docs/settings/brand) - the public address and the site-wide SEO fields.
- [Page settings](/docs/website/pages/settings) - the title, description, and publishing for each page.
- [Blog](/docs/apps/blog) - the posts that appear in the sitemap.
- [Automatic Structured Data](/docs/apps/automatic-structured-data) - a hidden description of your business for search engines.
