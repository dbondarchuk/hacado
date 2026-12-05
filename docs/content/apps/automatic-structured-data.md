---
description: Publish your business, services, hours, and pages in a form search engines can read.
---

# Automatic structured data

**Automatic Structured Data** adds a hidden description of your business to every public page. Search engines such as Google can use it to show your name, services, hours, and address more clearly in results. You do not write the description. Hacado builds it from the details you already keep.

A new workspace starts with this App connected. Leave it on unless you have a reason to stop.

## At a glance

| Question | Answer |
| --- | --- |
| Minimum plan | Free |
| Belongs to | Company |
| Who can add it | Owner and Admin |
| Copies | One |
| Outside account | None |
| Scopes | [Script Provider](/docs/apps/scopes-and-events) |
| Subscribed events | None |
| Blocks | None |

A Coordinator or Staff member cannot add or disconnect it. See [Plans and permissions](/docs/apps/plans-and-permissions).

## What it publishes

On every public page, Hacado adds two blocks of structured data. Visitors do not see them. A search engine does.

The first block describes the business as a whole:

| Detail | Where Hacado reads it |
| --- | --- |
| Business type | The industry you chose. A salon and a photographer are not described as the same kind of business. |
| Name, description, and logo | [Brand](/docs/settings/brand) |
| Phone, email, and address | [Brand](/docs/settings/brand), on the **General** tab |
| Opening hours | Your [default schedule](/docs/settings/schedule) |
| Social profiles | [Brand](/docs/settings/brand), on the **Social** tab |
| Team | The people customers can book with: name, job title, bio, and photo |
| Services and packages | The services and packages customers can book, with the price, the length, and what a package includes |

The second block describes that page: its title, its description, and when it was last updated. Pages other than your home page also get a trail of links back to Home.

### Good to know

- The hours are your default week. A one-off change from [Weekly schedule](/docs/apps/weekly-schedule) is not listed.
- If the business name or the brand is missing, the business block is left out. The page block is still added.
- Hacado only publishes the data. A search engine decides whether to show it, and how.

## Adding the App

It is already connected on a new workspace. The store page shows **Already installed**, and there is nothing to fill in.

![Automatic Structured Data on the store page. The search result beside it is an example, not your website.](/img/apps/structured-data-store.png)

If it was disconnected:

1. Open **Apps**, then **Store**.
2. Open **Automatic Structured Data**.
3. Click **Add app**, then **Connect Automatic Structured Data**.

![Connect Automatic Structured Data. There are no settings.](/img/apps/structured-data-connect.png)

The Installed apps card then shows **Connected**, with **Status: Connected, Installed**.

![Automatic Structured Data on Installed apps](/img/apps/structured-data-installed.png)

**Update app** opens the same window. Click **Connect** again only if you want Hacado to mark it connected once more. There is nothing to edit.

If setup fails, read [Apps troubleshooting](/docs/apps/troubleshooting).

## Usage

### Show up more clearly in search

**Use this when:** You want Google and other search engines to know what you sell, when you are open, and where you are, without maintaining a separate listing.

**You need:** The App connected, which it is by default.

Fill in the details the table above reads from. A business name, a description, your bookable services, and your default hours are the ones that change the result the most. Then leave the App connected.

## Troubleshooting

### The store page says Already installed

**What you might see:** **Add app** is missing, and the button says **Already installed**.

**Try this:** It is already on. Open **Apps → Installed apps** and look for the card. You do not add it twice.

### Search results do not show the extra details

**What you might see:** Google still shows a plain link.

**Try this:** Check [Brand](/docs/settings/brand) for the business name, description, and address, and check that your services are bookable. Hacado publishes the data on the next page load. A search engine chooses whether to use it, and that can take time. Disconnecting and connecting the App again does not force a search engine to update.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. On **Automatic Structured Data**, click **Disconnect app**, then **Disconnect**.

### What changes afterward

The hidden description is removed from your pages. Your pages, services, and brand details stay. A search engine may keep showing the old details until it reads your site again.

## Related

- [Automatic AI Discovery](/docs/apps/automatic-ai-discovery)
- [Brand](/docs/settings/brand)
- [Default schedule](/docs/settings/schedule)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
