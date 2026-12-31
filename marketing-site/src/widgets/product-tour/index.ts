import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { customHtml } from "../../blocks/layout";

const tourHtml = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "tour.html"),
  "utf8",
);

/** Homepage product tour. Scripts run through the CustomHTML mount. */
export function productTour() {
  return customHtml(tourHtml);
}
