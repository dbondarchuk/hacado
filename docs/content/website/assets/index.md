---
description: Find your uploaded photos and files, search and filter them, copy their web address, download them, and delete the ones you no longer need.
---

# Working with assets

Assets are the photos, logos, videos, and files you upload to Hacado. You pick them from a list whenever a page, a header, or your brand settings asks for an image. Upload a file once, and use it as many times as you like.

## Find your assets

Open **Assets** in the left sidebar.

The list shows one row per file, newest first.

![The Assets list, with the search box, the Visibility and Customer filters, Add New, and the file columns](/img/website/assets-list.png)

| Column | What it shows |
| --- | --- |
| **Preview** | A small picture of the file. |
| **File name** | The file's name. Long names are shortened in the middle. Hover over a name to read all of it. |
| **Visibility** | **Public** or **Private**. See [Public and private files](#public-and-private-files). |
| **File type** | The kind of file, such as `image/png`. |
| **File size** | How much space the file uses. |
| **Description** | The note you typed when you uploaded the file. |
| **Appointment** | The appointment the file was attached to, if any. |
| **Customer** | The customer the file was attached to, if any. Click the name to open the customer. |
| **Upload time** | When the file was uploaded. |

Hacado puts a code in front of every file name. That keeps two files with the same name apart. You do not need to type it anywhere.

### Search, filter, and sort

- Type in **Search...** to find files by file name, file type (such as `png` or `video`), or description.
- Click **Visibility** to show only **Public** files, only **Private** files, or both.

![The Visibility filter, with Public and Private both ticked and a Reset filters option](/img/website/assets-visibility-filter.png)

- Click **Customer** and search for a name, an email address, or a phone number to see only the files attached to that customer.
- Click a column heading with arrows (**File name**, **File type**, **File size**, **Description**, **Appointment**, **Customer**, or **Upload time**) to sort by it. Click again to reverse the order.
- Click **Reset filters** to clear the search and the filters.

When nothing matches, the list says **No assets found.**

![The empty list after a search with no matches, with Reset filters and Add New](/img/website/assets-empty.png)

Use **Rows per page** and the arrows under the list to move between pages.

### On a phone

On a narrow screen the table becomes a stack of cards. Each card shows the file name, **Public** or **Private**, the preview, the description, the size, and when it was uploaded.

![The Assets list on a phone, as a stack of cards](/img/website/assets-list-mobile.png)

The search box stays at the top. The sliders button next to it opens **Filters**, where you choose what to sort by and set **Visibility** and **Customer**. Click **Show Results** to apply them.

![The Filters sheet on a phone, with Sort by, Visibility, and Customer](/img/website/assets-filters-mobile.png)

Click the file name or the arrow on a card to open the file. The **Open menu** button on the card has the same actions as the row menu on a computer.

## Upload a file

Click **Add New** to upload a file. **[Uploading assets](/docs/website/assets/uploading)** covers the form, the **Private asset** switch, and the storage limit.

## Open a file and change its description

1. In the list, open the **Open menu** button at the end of the row.
2. Click **Update**.

![The row menu, with Update, Delete, Copy relative url, Copy absolute url, and Download](/img/website/assets-row-menu.png)

The edit screen shows a large preview, the file name, the visibility, and the description.

![The edit screen for a file, with a large preview, the file name, the visibility, and the description](/img/website/assets-edit.png)

You can change the **Description** and nothing else. The file name and the visibility are fixed once the file is uploaded. To change either one, upload the file again and delete the old one.

## Copy a file's web address

Some places ask for the address of an image instead of letting you pick it, such as an **Image URL** field or a link in a text block. Copy the address from the row menu.

1. Open the **Open menu** button on the file's row.
2. Click **Copy relative url** or **Copy absolute url**.

A message confirms what was copied.

![The message after copying, showing the relative web address that was copied to the clipboard](/img/website/assets-copied-toast.png)

| Choice | What you get | Use it |
| --- | --- | --- |
| **Copy relative url** | An address that starts with `/assets/`. | On your own website. It keeps working if you later move to a custom domain. |
| **Copy absolute url** | The full address, starting with your website's domain. | In an email, on social media, or anywhere outside your website. |

## Download a file

1. Open the **Open menu** button on the file's row.
2. Click **Download**.

The file opens in a new browser tab. Save it from there.

## Public and private files

| | Public | Private |
| --- | --- | --- |
| Where you see it | Anywhere you pick an image. | Only on the **Assets** list and where it was attached. |
| Who can open the address | Anyone who has it. Your website uses it. | Not served on your public website. |
| Typical files | Logos, page photos, videos. | Release forms, ID scans, inspiration photos from a customer. |

Files you upload from **Add New** are public unless you turn on **Private asset**. Files added on a customer's **Files** tab or on an appointment are always private, and the **Customer** or **Appointment** column shows where they belong. See **[Working with a customer](/docs/customers/working-with-a-customer)**.

## Delete files

You can delete a file one at a time or several together.

1. Open the **Open menu** button on the file's row.
2. Click **Delete**.
3. Confirm. The dialog asks **Are you absolutely sure?**

![The confirmation dialog, which says the action cannot be undone](/img/website/assets-delete-confirm.png)

To delete several at once, tick the checkboxes at the start of their rows. Tick the box in the heading row to select every file on the page. A bar appears at the bottom of the screen.

![The bar at the bottom of the list, with 2 selected, a clear button, and Delete](/img/website/assets-selection-bar.png)

Click the small **x** next to the count to clear the selection. Click **Delete**, then **Delete selected** to confirm.

A deleted file cannot be brought back, and its web address stops working. A page, header, or setting that still points at it shows a broken image until you pick another one.

### Good to know

- Your website, headers, and brand settings share one list. A file you upload in one place shows up everywhere you pick an image.
- Choosing a file never copies it. If you delete it later, every place that uses it loses it. Check the places that use it first.
- Photos from Unsplash and Pexels are not in this list. See **[Choosing an asset](/docs/website/assets/picker)**.
- On the Free plan, all your files together can take up 512 MB. See **[Uploading assets](/docs/website/assets/uploading)**.

## Related

- [Uploading assets](/docs/website/assets/uploading)
- [Choosing an asset](/docs/website/assets/picker)
- [Image block](/docs/website/blocks/image)
- [Brand settings](/docs/settings/brand)
- [Working with a customer](/docs/customers/working-with-a-customer)
