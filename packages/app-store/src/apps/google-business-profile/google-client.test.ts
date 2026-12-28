import assert from "node:assert/strict";
import { test } from "node:test";
import { GoogleBusinessProfileClient, mapGoogleReview } from "./google-client";

test("maps a v1alpha Google review payload", () => {
  const review = mapGoogleReview({
    reviewId: "r1",
    reviewer: {
      displayName: "Jane Doe",
      profilePhotoUri: "https://example.com/jane.png",
    },
    starRating: 5,
    comment: "Great service",
    createTime: "2026-10-01T10:15:30Z",
    reviewReply: { comment: "Thank you" },
  });

  assert.equal(review.author, "Jane Doe");
  assert.equal(review.rating, 5);
  assert.equal(review.profilePhotoUrl, "https://example.com/jane.png");
  assert.equal(review.reply, "Thank you");
});

test("upserts an appointment Place Action link", async () => {
  const calls: Array<{ url: string; method?: string; body?: string }> = [];
  const client = {
    getAccessToken: async () => "token",
  } as any;

  const fetchImpl: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      method: init?.method,
      body: typeof init?.body === "string" ? init.body : undefined,
    });

    if (String(url).includes("/placeActionLinks") && !init?.method) {
      return new Response(JSON.stringify({ placeActionLinks: [] }), {
        status: 200,
      });
    }

    return new Response(
      JSON.stringify({ name: "locations/2/placeActionLinks/1" }),
      {
        status: 200,
      },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  await gbp.upsertAppointmentLink("locations/2", "https://book.example.com");

  assert.equal(calls[0]?.url.includes("/locations/2/placeActionLinks"), true);
  assert.equal(calls[1]?.method, "POST");
  assert.match(calls[1]?.body ?? "", /APPOINTMENT/);
  assert.match(calls[1]?.body ?? "", /https:\/\/book.example.com/);
});
