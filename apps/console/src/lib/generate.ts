import {
  computeDocumentRevision,
  runBuilderAIOrchestrator,
} from "@hacado/ai-builder-core";
import {
  buildPageSystemPrompt,
  createPageBuilderAIAdapter,
} from "@hacado/ai-builder-page/server";
import { editorHistoryReducer } from "@hacado/builder/editor-reducer";
import type { TEditorConfiguration } from "@hacado/builder/editor-types";
import type { AIToolStepEvent } from "@hacado/types/ai";
import {
  addDemoImageLightboxes,
  countDemoBookingBlocks,
  ensureDemoBookingBlock,
  fixDemoPrimaryTextColors,
} from "./demo-document";
import { galleryDirection, galleryDirectionPrompt } from "./gallery-direction";
import { searchHomePatterns } from "./home-patterns";
import { planHomePage, reviewHomePage, type HomePlan } from "./home-workflow";
import { searchConsoleStockImages } from "./stock-images";
import type { DemoGenerationContext } from "./types";

/** Generate or revise a page using only the supplied prospect brief, without organization services. */
export async function generateProspectDemoPage(input: {
  document: TEditorConfiguration;
  brief: DemoGenerationContext;
  page: "home" | "booking";
  instruction?: string;
  images?: { name: string; url: string }[];
  /** Set for initial generation; revisions preserve existing layouts. */
  newProspectId?: string;
  /** Enable the prospect home-page planning and review workflow. */
  homeWorkflow?: boolean;
  onHomePhase?: (
    phase: string,
    details?: { blocking?: number; advisory?: number },
  ) => void;
  onHomeReview?: (advisories: string[]) => void;
  providerId?: string;
  abortSignal?: AbortSignal;
  conversationId?: string;
  onToolStep?: (event: AIToolStepEvent) => void;
  onResponse?: (result: {
    conversationId: string;
    status: string;
    model: string;
    provider: string;
    operationCount: number;
    validationIssueCount: number;
    validationIssuePaths: string[];
  }) => void;
}): Promise<TEditorConfiguration> {
  const document = structuredClone(
    input.page === "booking"
      ? ensureDemoBookingBlock(input.document)
      : input.document,
  );

  const stockImages: { name: string; url: string }[] = [];

  let homePlan: HomePlan | undefined;
  if (input.page === "home" && input.homeWorkflow) {
    input.onHomePhase?.("plan.started");
    homePlan = await planHomePage({
      brief: input.brief,
      images: input.images ?? [],
      instruction: input.instruction,
      isNew: !!input.newProspectId,
      prospectId: input.newProspectId,
      providerId: input.providerId,
      abortSignal: input.abortSignal,
      conversationId: input.conversationId,
    });

    input.onHomePhase?.("plan.completed");
  }

  const gallery = input.newProspectId
    ? galleryDirection(
        input.newProspectId,
        input.page,
        input.images?.length ?? 0,
      )
    : undefined;

  async function propose(
    current: TEditorConfiguration,
    correction?: string,
  ): Promise<TEditorConfiguration> {
    const documentRevision = computeDocumentRevision(current);
    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        conversationId: input.conversationId,
        document: current,
        documentRevision,
        selection: {
          builder: "page",
          documentRevision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: [
          `Design the ${input.page} page for the following prospect.`,
          "Use only facts present in the brief; omit missing details rather than inventing them.",
          input.page === "booking"
            ? "This is the booking page, not the home page. The supplied document contains one BookingModern block: keep exactly one and place it prominently in the document, after a concise relevant introduction if useful. You can move this block using document operations. Do not add a hero, repeated service list, another booking form, or long introductory sections. Add only useful, concise booking preparation details supported by the brief, and optionally a compact gallery. Omit any section without meaningful content."
            : "This is the home page. Create a distinctive introduction and useful sections about the business; link booking calls to action to /book. Put the hero in the first top-level section with an h1 Heading, and keep any hero image within that section.",
          input.page === "booking"
            ? "The site supplies its own header and footer. BookingModern is simulated for this demo and uses the prospect's services; do not lock a service or staff member or set a confirmation URL. Do not add other booking, appointment modification, custom HTML, or redirect blocks. Call proposeDocumentOperations to create the page content; document settings alone are not used. Do not ask questions: omit any information not in the brief."
            : "The site supplies its own header and footer. Do not add booking, appointment modification, custom HTML, or redirect blocks. Call proposeDocumentOperations to create the page content; document settings alone are not used. Do not ask questions: omit any information not in the brief.",
          "The header is outside the page document and automatically displays the saved logo when logoUrl is present. A general instruction to use the logo is already satisfied; add another logo only if a separate placement is explicitly requested.",
          "Prioritize supplied prospect images. If there are not enough suitable supplied images for the page, call platform_searchStockImages to find relevant stock photos to fill the gaps. Use only supplied URLs or URLs returned by the tool; never invent image URLs or use placeholders. Do not imply stock photos depict the actual business, staff, or work. Wrap every non-hero image in a Lightbox: use one Lightbox around an entire gallery, or one around an individual image. Do not wrap hero images or images used as links. Galleries must use a regular GridContainer, a masonry grid of image columns, or a Carousel. If no suitable images are available, omit them.",
          gallery ? galleryDirectionPrompt(gallery) : "",
          homePlan
            ? `Home page design plan (use this as creative direction, unless the team instruction overrides it): ${JSON.stringify(homePlan)}`
            : "",
          input.page === "home" && input.homeWorkflow
            ? "Use searchDesignPatterns to find curated, editable home-page section trees. Adapt their structure to the brief; replace every __CUSTOMIZE_FOR_PROSPECT__ placeholder or remove its block. Use varied composition and 4–6 purposeful sections when supported by the brief; use fewer for sparse briefs. Never invent facts or testimonials."
            : "",
          "Set text blocks on a primary background to var(--value-primary-foreground-color), including nested text blocks: they do not inherit the section's text color. Use matching foreground colors for other background tokens as well.",
          `Prospect brief: ${JSON.stringify(input.brief)}`,
          input.images?.length
            ? `Available prospect images (use these URLs when appropriate): ${JSON.stringify(input.images)}`
            : "",
          input.instruction
            ? `Additional instruction: ${input.instruction}`
            : "",
          correction
            ? `Fix these quality issues in the existing page while preserving unrelated content: ${correction}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
      },
      {
        adapter: createPageBuilderAIAdapter({ builder: "page" }),
        searchStockImages: async (args) => {
          const result = await searchConsoleStockImages(args);
          stockImages.push(
            ...result.items.map((item) => ({
              name: `Stock photo: ${item.alt}`,
              url: item.url,
            })),
          );

          return result;
        },
        // This is an isolated usage key, not an organization or a services container.
        organizationId: "prospect-demo",
        providerId: input.providerId,
        abortSignal: input.abortSignal,
        requireDocumentSettings: false,
        requireDocumentOperations: true,
        ...(input.page === "home" && input.homeWorkflow
          ? {
              searchDesignPatterns: ({
                query,
                limit,
              }: {
                query: string;
                limit?: number;
              }) => searchHomePatterns(query, limit),
            }
          : {}),
        onEvent: (event) => {
          if (event.type === "step") input.onToolStep?.(event);
        },
        systemPrompt: `${buildPageSystemPrompt("page")}\nFor this prospect demo, platform_searchStockImages is available as a fallback when supplied images are insufficient. Other organization platform tools and page settings are unavailable. Do not call other platform tools or proposeDocumentSettings. Use the supplied brief as the only source of business facts, use supplied or stock-search image URLs, and use /book for booking links. Call proposeDocumentOperations to create or revise page content.`,
      },
    );

    input.onResponse?.({
      conversationId: response.conversationId,
      status: response.status,
      model: response.model,
      provider: response.provider,
      operationCount: response.proposal?.operations.length ?? 0,
      validationIssueCount: response.validationIssues?.length ?? 0,
      validationIssuePaths:
        response.validationIssues?.slice(0, 10).map((issue) => issue.path) ??
        [],
    });

    if (
      response.status !== "completed" ||
      !response.proposal?.operations.length ||
      response.proposal.warnings?.length
    ) {
      const details = response.validationIssues?.length
        ? response.validationIssues
            .map((issue) => `${issue.path}: ${issue.message}`)
            .join("; ")
        : response.askUser?.question ||
          response.text ||
          "No page content was proposed.";

      throw new Error(
        `Could not generate the ${input.page} page: ${details.slice(0, 1200)} (conversation ${response.conversationId})`,
      );
    }

    let result = current;
    for (const operation of response.proposal.operations) {
      const applied = editorHistoryReducer(result, null, operation);
      if (!applied) {
        throw new Error("AI returned an operation that could not be applied");
      }

      result = applied.document;
    }

    if (input.page === "booking" && countDemoBookingBlocks(result) !== 1) {
      throw new Error(
        `Could not generate the booking page: the proposal must retain exactly one booking form (conversation ${response.conversationId})`,
      );
    }

    return fixDemoPrimaryTextColors(result);
  }

  let result = await propose(document);
  if (input.page === "home" && input.homeWorkflow) {
    for (let attempt = 0; attempt < 2; attempt++) {
      input.onHomePhase?.("review.started");
      const review = await reviewHomePage({
        document: result,
        brief: input.brief,
        images: [...(input.images ?? []), ...stockImages],
        instruction: input.instruction,
        providerId: input.providerId,
        abortSignal: input.abortSignal,
        conversationId: input.conversationId,
      });

      const issues = review.issues.filter(
        (issue) => issue.severity === "blocking",
      );

      if (JSON.stringify(result).includes("__CUSTOMIZE_FOR_PROSPECT__")) {
        issues.push({
          severity: "blocking",
          description: "Replace or remove every unfilled template placeholder.",
        });
      }

      input.onHomePhase?.("review.completed", {
        blocking: issues.length,
        advisory: review.issues.filter((issue) => issue.severity === "advisory")
          .length,
      });

      const improvements = input.newProspectId
        ? review.issues.filter((issue) => issue.severity === "advisory")
        : [];

      if (!issues.length && (attempt === 1 || !improvements.length)) {
        input.onHomeReview?.(
          review.issues
            .filter((issue) => issue.severity === "advisory")
            .map((issue) => issue.description),
        );

        return addDemoImageLightboxes(result, input.page);
      }

      if (attempt === 1) {
        throw new Error(
          `Home page quality review found unresolved issues: ${issues
            .map((issue) => issue.description)
            .join("; ")
            .slice(0, 1200)}`,
        );
      }

      input.onHomePhase?.("correction.started", { blocking: issues.length });
      result = await propose(
        result,
        [...issues, ...improvements]
          .map((issue) => issue.description)
          .join("; "),
      );

      input.onHomePhase?.("correction.completed");
    }
  }

  return addDemoImageLightboxes(result, input.page);
}
