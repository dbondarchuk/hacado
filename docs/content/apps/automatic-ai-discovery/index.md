---
description: Publish a plain-text summary of your site so AI assistants can read your pages, services, and team.
---

# Automatic AI discovery

**Automatic AI Discovery** publishes a plain-text copy of your website for tools such as ChatGPT. It lists your pages, services, packages, and team, and it gives each published page a text version. You do not write or upload anything. Hacado builds the text from your site.

A new workspace starts with this App connected. Leave it on unless you have a reason to stop.

This is separate from [Automatic Structured Data](/docs/apps/automatic-structured-data). That App is for search engines. This one is for AI assistants that read a text file.

## At a glance

| Question | Answer |
| --- | --- |
| Minimum plan | Free |
| Belongs to | Company |
| Who can add it | Owner and Admin |
| Copies | One |
| Outside account | None |
| Scopes | [Page Metadata Provider](/docs/apps/scopes-and-events) and [LLMs Full Text Provider](/docs/apps/scopes-and-events) |
| Subscribed events | None |
| Blocks | None |

A Coordinator or Staff member cannot add or disconnect it. See [Plans and permissions](/docs/apps/plans-and-permissions).

## What it publishes

Three addresses on your website, all plain text:

| Address | What it is |
| --- | --- |
| `/llms.txt` | A short summary: who you are, your pages, your services, and your packages, each with a link. |
| `/llms-full.txt` | The long version: hours, team bios, every bookable service and package, and the text of each published page. |
| `/index.md`, and one `.md` address per other page | The text of that page. The home page is `/index.md`. A page at `/about` is `/about.md`. |

`/llm.txt` (without the s) serves the same summary as `/llms.txt`.

The summary starts with your business name and description, then your phone, email, and address, your default hours, your team, and your social links. The same sources as [Automatic Structured Data](/docs/apps/automatic-structured-data): [Brand](/docs/settings/brand), your [default schedule](/docs/settings/schedule), and the services and packages customers can book.

A shortened example of `/llms.txt`:

```text
# Northline Studio

> Portrait sessions, booked online.

## Pages

- [Book now](https://your-website/book.md): Book a session.
- [About](https://your-website/about.md): The studio.

## Services

- [Portrait Session](https://your-website/index.md): 1 hr.

## Optional

- [Full site content](https://your-website/llms-full.txt): concatenated Markdown of pages, services, packages, and team
```

Your file uses your own name, pages, and services. The addresses above are the shape, not a copy of a live site.

While the App is connected, `robots.txt` also names `/llms.txt` and `/llms-full.txt` under a note that reads **LLM discovery**, so a tool that reads `robots.txt` can find them.

### Good to know

- Only published pages are listed. A page set to publish in the future is left out until that date.
- A page whose address contains a placeholder, such as a single blog post, does not get its own text file. The Blog page itself is included when it is published.
- Hours are your default week. A one-off change from [Weekly schedule](/docs/apps/weekly-schedule) is not listed.
- If the business name or the brand is missing, the files are not published.

## Adding the App

It is already connected on a new workspace. The store page shows **Already installed**, and there is nothing to fill in.

![Automatic AI Discovery on the store page. The chat beside it is an example, not your website.](/img/apps/ai-discovery-store.png)

If it was disconnected:

1. Open **Apps**, then **Store**.
2. Open **Automatic AI Discovery**.
3. Click **Add app**, then **Connect Automatic AI Discovery**.

The window is the same shape as [Automatic Structured Data](/docs/apps/automatic-structured-data): one **Connect** button and no settings. The Installed apps card then shows **Connected**, with **Status: Connected, Installed**.

If setup fails, read [Apps troubleshooting](/docs/apps/troubleshooting).

## Usage

### Let an assistant answer from your site

**Use this when:** You want an AI assistant to describe your services, prices, and hours from your own pages instead of from an old listing.

**You need:** The App connected, which it is by default.

Keep your [brand](/docs/settings/brand), your bookable services, and your published pages up to date. The text files follow those. You do not paste them anywhere. An assistant that looks at your website can read `/llms.txt` on its own.

## Troubleshooting

### The store page says Already installed

**What you might see:** **Add app** is missing, and the button says **Already installed**.

**Try this:** It is already on. Open **Apps → Installed apps**. You do not add it twice.

### A page is missing from the summary

**What you might see:** `/llms.txt` lists some pages and not the one you expected.

**Try this:**

- Publish the page, and check that its publish date is not in the future. See [Pages](/docs/website/pages).
- A page with a placeholder in its address, such as one blog post, is skipped on purpose. The Blog page is the one that is listed.

### `/llms.txt` does not load

**What you might see:** The address shows nothing, or a not-found page.

**Try this:** Open **Apps → Installed apps** and check that **Automatic AI Discovery** is still connected. Also check that [Brand](/docs/settings/brand) has a business name. Without a name, the file is not published.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. On **Automatic AI Discovery**, click **Disconnect app**, then **Disconnect**.

### What changes afterward

`/llms.txt`, `/llms-full.txt`, and the per-page text files stop. The note in `robots.txt` is removed. Your pages stay as they are. An assistant that saved a copy earlier can keep that copy until it reads your site again.

## Related

- [Automatic Structured Data](/docs/apps/automatic-structured-data)
- [Brand](/docs/settings/brand)
- [Pages](/docs/website/pages)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
