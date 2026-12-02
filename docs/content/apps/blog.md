---
description: Publish articles and updates on your public Hacado website.
---

# Blog

The Blog lets you publish **readable posts** on your website (news, FAQs, announcements, promotions, seasonal stories). Visitors browse them like any normal article page tied to your brand.

## Adding the App

1. Open **Apps**, then **Store**, and install **Blog**.
2. Open the Blog editor from **Apps** or your website section (**exact menu wording can vary**).
3. Create your first post: add title, web address (**slug**), body text, and choose **Draft** or **Published**.
4. Open that post on a phone and on a laptop to confirm it reads well and images load.

Broken previews or saves that never finish often trace to browser extensions or cache. Swap browsers first. Still broken? See **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### Good to know

Large photos slow phones down. Compress images before upload. Obtain permission whenever a post shows recognizable clients or staff.

## Blocks

The Blog adds blocks to the page builder. They are in the **Blog** group of the **Blocks** list, and appear once the app is installed. They are for pages only, not footers. They work like any other block: drag, select, then use **Inspect**. See **[Blocks from apps](/docs/website/blocks/blocks-from-apps)** and **[Working with blocks](/docs/website/blocks/working-with-blocks)**.

A blog page is built by nesting them:

- A **Blog Posts Container** is the list. It holds one **Blog Post Container**, which is the layout of a single post card.
- Inside the **Blog Post Container** you put the blocks that show the parts of the post: the title, the date, the content, and so on.
- For comments, the **Blog Comments Container** holds one **Blog Comment Container**, which in turn holds the parts of a comment.

Style each one like any other block. See **[Styles](/docs/website/styles)**.

### The post list and the post card

| Block | What it shows | Fields |
| --- | --- | --- |
| **Blog Posts Container** | The list of posts, one page at a time. | **Blog App**, the app the posts come from. **Posts per page**. |
| **Blog Post Container** | One post. A box that holds the other post blocks. | **Blog App**. **Post URL**, the address of the post page. It is required and must contain `[slug]`, which stands for the post's slug. |

### The parts of a post

| Block | What it shows | Fields |
| --- | --- | --- |
| **Blog Post Title** | The post title. | None. |
| **Blog Post Content** | The post body. | **Show Short Content**: show the short version. **Max paragraphs**: how many content blocks the short version shows, from `1` to `10`. **Text paragraphs only**: leave out images and other non-text blocks from the short version. |
| **Blog Post Tag** | The post's tags. | **Blog List URL**: an optional address for your list of posts. With it, a tag links there with the tag in the address. Without it, the tag links to the current page with the tag in the address. |
| **Blog Post Publish Date** | When the post was published. | **Date Format**: a full, huge, medium, or short date, with or without the time, or a custom pattern such as `MMMM d, yyyy`, `dd/MM/yyyy`, or `yyyy-MM-dd`. |
| **Blog Post Read Time** | An estimate of how long the post takes to read. | **Read Time Format**. **Words per minute**: the reading speed the estimate uses. |
| **Blog Post Author** | Who wrote the post. | **Author Format**. |
| **Blog Post Comment Count** | How many comments the post has. | **Comment Count Format**. |
| **Blog Post Navigation Button** | A button to the previous or next post. | **Direction**: **Previous** or **Next**. |

### Comments

| Block | What it shows | Fields |
| --- | --- | --- |
| **Blog Post Comment Form** | The form where a visitor writes a comment. | The text of the form: **Name field label**, **Name placeholder**, **Email field label**, **Email placeholder**, **Message field label**, **Message placeholder**, **Submit button label**, and **Success message**. |
| **Blog Comments Container** | The list of comments, one page at a time. | **Comments per page**. |
| **Blog Comment Container** | One comment. A box that holds the other comment blocks. | None. |
| **Blog Comment Author** | Who wrote the comment. | None. |
| **Blog Comment Date** | When the comment was written. | None. |
| **Blog Comment Body** | What the comment says. | None. |
| **Blog Comment Navigation Button** | A button to the previous or next page of comments. | **Direction**: **Previous** or **Next**. |

### Good to know

- Set **Post URL** on the **Blog Post Container** to the address of your post page, with `[slug]` where the post's slug goes. For example, `/blog/[slug]`.
- Use **Show Short Content** with **Max paragraphs** on the list, and the full content on the post page.
- The canvas shows a preview. Open **View page** to see the real posts.

## Usage

### Explain a new package in depth

**Use this when:** Booking pages stay short but people need the full story.

### Share closure dates or relocation notices

**Use this when:** Everyone should read the same official wording.

### Teach clients how to prepare for a session

**Use this when:** Better prep lowers cancellations.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. Remove **Blog** if permitted.

### What changes afterward

Public blog URLs may show errors until you unpublish posts or rebuild navigation. Export important articles first if you need an archive.
