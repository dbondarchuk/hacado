import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import test from "node:test";
import { loadLayoutTemplateServicesCore } from "./layout-template-services-core";

test("editor loads only booking-catalog services and links verified published pages", async () => {
  const requested: string[] = [];
  const options: Record<string, { name: string; description: string }> = {
    a: { name: "Massage", description: "**Gentle** care" },
    b: { name: "Facial", description: "Skin care" },
    private: { name: "Private", description: "Secret" },
  };

  const container = {
    configurationService: {
      getConfiguration: async () => ({
        catalog: [
          { type: "service", id: "1", serviceId: "a" },
          {
            type: "group",
            id: "g",
            name: "Care",
            children: [
              { type: "service", id: "2", serviceId: "b" },
              { type: "service", id: "3", serviceId: "a" },
            ],
          },
        ],
      }),
    },
    catalogService: {
      getService: async (id: string) => {
        requested.push(id);
        return options[id];
      },
    },
    pagesService: {
      getPageBySlug: async (slug: string) =>
        slug === "service/massage"
          ? { title: "Massage", published: true, publishDate: new Date(0) }
          : { title: "Facial", published: false },
    },
  } as unknown as IServicesContainer;

  const result = await loadLayoutTemplateServicesCore(container, (markdown) => [
    { children: [{ text: markdown.replaceAll("**", "") }] },
  ]);

  assert.deepEqual(requested, ["a", "b"]);
  assert.deepEqual(
    result.map(({ name, description, pageSlug }) => ({
      name,
      description,
      pageSlug,
    })),
    [
      {
        name: "Massage",
        description: "Gentle care",
        pageSlug: "service/massage",
      },
      { name: "Facial", description: "Skin care", pageSlug: "" },
    ],
  );
});

test("ambiguous slugs never resolve a published detail link", async () => {
  const container = {
    configurationService: {
      getConfiguration: async () => ({
        catalog: [
          { type: "service", id: "1", serviceId: "a" },
          { type: "service", id: "2", serviceId: "b" },
        ],
      }),
    },
    catalogService: {
      getService: async (id: string) => ({
        name: id === "a" ? "A B" : "A-B",
        description: "",
      }),
    },
    pagesService: {
      getPageBySlug: async () => {
        throw new Error("ambiguous slug must not be linked");
      },
    },
  } as unknown as IServicesContainer;

  const result = await loadLayoutTemplateServicesCore(container, () => []);
  assert.deepEqual(
    result.map((item) => item.pageSlug),
    ["", ""],
  );
});
