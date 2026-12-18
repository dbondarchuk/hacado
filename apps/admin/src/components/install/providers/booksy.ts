import { parseBooksyPage } from "./booksy-parser";
import { createProvider } from "./provider";

const id = (url: URL) =>
  url.pathname.match(/^\/[a-z]{2}-[a-z]{2}\/(\d+)_/i)?.[1];

export const booksyProvider = createProvider({
  id: "booksy",
  listing: {
    hosts: ["booksy.com", "www.booksy.com"],
    path: /^\/[a-z]{2}-[a-z]{2}\/\d+_[a-z0-9_-]+\/?$/i,
  },
  imageHosts: ["d2zdpiztbgorvt.cloudfront.net"],
  isSameListing: (original, next) => id(original) === id(next),
  parse: (html, url) => parseBooksyPage(html, id(url)!),
});
