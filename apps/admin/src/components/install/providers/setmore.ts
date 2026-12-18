import type { Schedule } from "@hacado/types/configuration/schedule";
import { createProvider } from "./provider";
import { array, baseData, days, finishData } from "./shared";
import type { BusinessImportProvider } from "./types";

function flightArray(html: string, key: string): any[] {
  for (const match of html.matchAll(
    /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g,
  )) {
    let payload: string;
    try {
      payload = JSON.parse(match[1]!)[1];
    } catch {
      continue;
    }

    if (typeof payload !== "string") continue;

    const start = payload.indexOf(`"${key}":[`);
    if (start < 0) continue;

    const offset = start + key.length + 3;
    let depth = 0,
      quoted = false,
      escaped = false;

    for (let i = offset; i < payload.length; i++) {
      const c = payload[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (c === "\\") escaped = true;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === "[") depth++;
      else if (c === "]" && --depth === 0) {
        try {
          return array(JSON.parse(payload.slice(offset, i + 1)));
        } catch {
          break;
        }
      }
    }
  }

  return [];
}

function parse(html: string) {
  const state = baseData(html);
  const { meta, next } = state;
  const categories = flightArray(html, "categories");
  for (const s of flightArray(html, "services")) {
    if (s.isPrivate) continue;

    const category = categories.find(
      (c) => c.title !== "All Services" && array(c.productIds).includes(s.id),
    );

    state.rows.push({
      name: s.title,
      description: s.description,
      group: category?.title,
      duration: s.durationMins,
      price: s.price,
    });
  }

  const opening = flightArray(html, "openingHours");
  if (opening.length) {
    const result: Schedule = days.map((_, i) => ({
      weekDay: i + 1,
      shifts: [],
    }));

    let found = false;
    for (const h of opening) {
      const i = days.indexOf(h.displayDay);
      if (i < 0 || !h.isOpen || h.isOpen24hours) continue;

      const start = `${String(h.startHours).padStart(2, "0")}:${String(h.startMins).padStart(2, "0")}`,
        end = `${String(h.endHours).padStart(2, "0")}:${String(h.endMins).padStart(2, "0")}`;

      if (/^\d\d:\d\d$/.test(start) && /^\d\d:\d\d$/.test(end) && start < end) {
        result[i]!.shifts.push({ start, end });
        found = true;
      }
    }

    if (found) state.schedule = result;
  }

  return finishData(state);
}

export const setmoreProvider: BusinessImportProvider = createProvider({
  id: "setmore",
  listing: { subdomain: "setmore.com" },
  imageHosts: ["avatar.anywhere.app", "cbpassets.setmore.com"],
  parse,
});
