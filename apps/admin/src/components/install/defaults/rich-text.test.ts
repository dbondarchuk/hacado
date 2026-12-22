import { markdownToBodyText } from "@hacado/rte-inline/markdown";
import { richTextValueSchema } from "@hacado/rte-inline/schema";
import assert from "node:assert/strict";
import test from "node:test";
import { bookDefaultPage } from "./book";
import { homeDefaultPage } from "./home";
import { modifyDefaultPage } from "./modify";
import { serviceDefaultPage } from "./service";

test("install defaults store page text in the editor format", () => {
  const service = {
    id: "svc",
    name: "Massage",
    slug: "massage",
    pageSlug: "service/massage",
    description: markdownToBodyText("**Gentle** care\n\n- First\n- Second"),
  };

  const homeLabels = {
    title: "Home",
    description: "Welcome",
    cancelOrRescheduleLabel: "Manage",
    bookNowLabel: "Book",
    ourServicesLabel: "Services",
    galleryLabel: "Gallery",
    learnMoreLabel: "Learn more",
  };

  const bookLabels = {
    policiesText: "Policies",
    bookNowLabel: "Book",
    manageYourAppointment: "Manage",
  };

  const pages = [
    homeDefaultPage([service], homeLabels, false, false, "Account", "Manage"),
    bookDefaultPage(null, bookLabels),
    modifyDefaultPage(bookLabels),
    serviceDefaultPage(service, bookLabels),
  ];

  const values: any[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;

    const record = value as Record<string, any>;
    if (record.type === "Text" && record.data) {
      assert.equal(
        richTextValueSchema.safeParse(record.data.props.value).success,
        true,
      );

      values.push(record.data.props.value);
    }

    Object.values(record).forEach(visit);
  };

  visit(pages);
  assert.ok(values.length >= 4);
  assert.ok(
    values.some((value) => value.some((block: any) => block.type === "list")),
  );

  assert.ok(
    values.some((value) =>
      value.some((block: any) =>
        block.content?.some(
          (run: any) =>
            run.url === "/service/massage" && run.marks?.fontSize === "20px",
        ),
      ),
    ),
  );
});
