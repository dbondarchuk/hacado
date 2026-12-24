import { EditorBlockDefaults } from "@hacado/page-builder/blocks/defaults";
import { randomUUID } from "node:crypto";

type Block = { id: string; type: string; data: any };
const placeholder = "__CUSTOMIZE_FOR_PROSPECT__";
const id = () => randomUUID();

function defaults(type: string): any {
  const source = EditorBlockDefaults[type];
  return structuredClone(typeof source === "function" ? source() : source);
}

function heading(level: "h1" | "h2"): Block {
  const data = defaults("Heading");
  data.props.level = level;
  data.props.children[0].data.props.children[0].data.props.text = placeholder;
  return { id: id(), type: "Heading", data };
}

function text(): Block {
  const data = defaults("Text");
  data.props.value = [{ type: "paragraph", content: [{ text: placeholder }] }];
  return { id: id(), type: "Text", data };
}

function button(): Block {
  const data = defaults("Button");
  data.props.url = "/book";
  data.props.children[0].data.props.children[0].data.props.text = "Book now";
  return { id: id(), type: "Button", data };
}

function image(): Block {
  const data = defaults("Image");
  data.props.src = placeholder;
  data.props.alt = placeholder;
  return { id: id(), type: "Image", data };
}

function container(children: Block[]): Block {
  const data = defaults("Container");
  data.props.children = children;
  return { id: id(), type: "Container", data };
}

function grid(children: Block[]): Block {
  const data = defaults("GridContainer");
  data.props.children = children;
  return { id: id(), type: "GridContainer", data };
}

type Pattern = { name: string; description: string; create: () => Block };
const patterns: Pattern[] = [
  {
    name: "split hero",
    description:
      "Responsive two-column introduction with copy, booking button and image.",
    create: () => grid([container([heading("h1"), text(), button()]), image()]),
  },
  {
    name: "editorial hero",
    description:
      "Text-led introduction with large heading, supporting copy and booking button.",
    create: () => container([heading("h1"), text(), button()]),
  },
  {
    name: "service cards",
    description:
      "An introduction and a responsive grid of service descriptions.",
    create: () =>
      container([
        heading("h2"),
        text(),
        grid([
          container([heading("h2"), text()]),
          container([heading("h2"), text()]),
        ]),
      ]),
  },
  {
    name: "image and story",
    description:
      "A responsive image and business introduction, suitable for an about section.",
    create: () => grid([image(), container([heading("h2"), text()])]),
  },
  {
    name: "booking call to action",
    description: "A compact text and booking button on the primary background.",
    create: () => {
      const cta = button();
      cta.data.style.backgroundColor = [
        { value: "var(--value-primary-foreground-color)" },
      ];

      cta.data.style.color = [{ value: "var(--value-primary-color)" }];
      const block = container([heading("h2"), text(), cta]);
      block.data.style.backgroundColor = [
        { value: "var(--value-primary-color)" },
      ];

      block.data.style.color = [
        { value: "var(--value-primary-foreground-color)" },
      ];

      return block;
    },
  },
];

/** Server-safe examples composed from the real page-builder block defaults. */
export function searchHomePatterns(query: string, limit = 5) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = patterns
    .map((pattern) => ({
      pattern,
      score: words.reduce(
        (sum, word) =>
          sum +
          (pattern.name.includes(word)
            ? 3
            : pattern.description.toLowerCase().includes(word)
              ? 1
              : 0),
        0,
      ),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.pattern);

  const result = {
    source: "prospect-home-patterns",
    available: patterns.map((pattern) => pattern.name),
    patterns: [] as { name: string; description: string; block: Block }[],
    hint: `These are editable block trees built from page-builder defaults, not blocks in the current document. Pass the returned block directly to an add-block operation; cloneBlockForInsert cannot find it. Adapt it with unique IDs. Replace every ${placeholder} with relevant supplied facts, supplied image URLs, or stock image URLs returned by search, or remove that block. Never publish placeholder text or invented claims or image URLs.`,
  };

  for (const { name, description, create } of (matches.length
    ? matches
    : patterns
  ).slice(0, Math.max(1, Math.min(5, limit)))) {
    const entry = { name, description, block: create() };
    if (
      result.patterns.length &&
      JSON.stringify({ ...result, patterns: [...result.patterns, entry] })
        .length > 7600
    ) {
      break;
    }

    result.patterns.push(entry);
  }

  return result;
}
