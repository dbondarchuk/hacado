import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createPostRequestSchema,
  GBP_POST_CTA_ACTIONS,
  GBP_POST_SUMMARY_MAX,
  parseGbpListPage,
} from "../models";
import {
  GoogleBusinessProfileClient,
  mapGoogleReview,
  performanceLocationName,
  v4LocationParent,
  v4ReviewName,
} from "./google-client";

test("GBP CTA actions is a real array at runtime", () => {
  assert.equal(Array.isArray(GBP_POST_CTA_ACTIONS), true);
  assert.equal(GBP_POST_CTA_ACTIONS.includes("BOOK"), true);
});

test("rejects post summaries over the Google 1500 character limit", () => {
  const result = createPostRequestSchema.safeParse({
    summary: "x".repeat(GBP_POST_SUMMARY_MAX + 1),
  });

  assert.equal(result.success, false);
  assert.equal(
    createPostRequestSchema.safeParse({
      summary: "x".repeat(GBP_POST_SUMMARY_MAX),
    }).success,
    true,
  );
});

test("parseGbpListPage reads a paged object or a bare array", () => {
  const paged = parseGbpListPage<{ n: number }>({
    items: [{ n: 1 }],
    nextPageToken: "x",
  });

  assert.equal(paged.items[0]?.n, 1);
  assert.equal(paged.nextPageToken, "x");
  assert.equal(parseGbpListPage<{ n: number }>([{ n: 2 }]).items[0]?.n, 2);
});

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
    reviewMediaItems: [
      { thumbnailUrl: "https://lh3.googleusercontent.com/review-photo" },
      { thumbnailUrl: "  " },
    ],
  });

  assert.equal(review.author, "Jane Doe");
  assert.equal(review.rating, 5);
  assert.equal(review.profilePhotoUrl, "https://example.com/jane.png");
  assert.deepEqual(review.photoUrls, [
    "https://lh3.googleusercontent.com/review-photo",
  ]);

  assert.equal(review.reply, "Thank you");
  assert.equal(review.reviewId, "r1");
  assert.equal(
    v4ReviewName("accounts/1", "locations/2", "r1"),
    "accounts/1/locations/2/reviews/r1",
  );
});

test("lists all review pages and preserves empty media after serialization", async () => {
  const calls: URL[] = [];
  const client = { getAccessToken: async () => ({ token: "token" }) } as any;
  const fetchImpl: typeof fetch = async (url) => {
    const parsed = new URL(String(url));
    calls.push(parsed);
    return Response.json(
      parsed.searchParams.has("pageToken")
        ? { reviews: [{ reviewId: "second" }], totalSize: 2 }
        : {
            reviews: [{ reviewId: "first" }],
            totalSize: 2,
            nextPageToken: "next page",
          },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const result = await gbp.listReviews("locations/2", 1);
  assert.deepEqual(
    result.reviews.map((item) => item.id),
    ["first", "second"],
  );

  assert.equal(result.summary.reviewCount, 2);
  assert.equal(calls[1]?.searchParams.get("pageToken"), "next page");
  assert.deepEqual(JSON.parse(JSON.stringify(result.reviews[0])).photoUrls, []);
});

test("uses all fetched review ratings when the summary endpoint fails", async () => {
  const client = { getAccessToken: async () => ({ token: "token" }) } as any;
  let calls = 0;
  const fetchImpl: typeof fetch = async (url) => {
    calls++;
    if (String(url).endsWith("/reviewSummary")) {
      return new Response("unavailable", { status: 503 });
    }

    return Response.json({
      reviews: [
        { reviewId: "a", starRating: 5 },
        { reviewId: "b", starRating: 3 },
      ],
      totalSize: 2,
    });
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const listed = await gbp.listReviews("locations/2");
  const summary = await gbp.getReviewSummary("locations/2", listed.summary);
  assert.deepEqual(summary, { averageRating: 4, reviewCount: 2 });
  assert.equal(calls, 2);
});

test("gets a Google review by id", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    const href = String(url);
    calls.push(href);

    if (href.endsWith("/reviews/missing")) {
      return new Response("not found", { status: 404 });
    }

    return Response.json({
      reviewId: "r1",
      reviewer: { displayName: "Jane" },
      starRating: 5,
      comment: "Great service",
    });
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const review = await gbp.getReview("locations/2", "r1");

  assert.equal(
    calls[0],
    "https://businessprofilereviews.googleapis.com/v1alpha/locations/2/reviews/r1",
  );

  assert.equal(review?.author, "Jane");
  assert.equal(review?.comment, "Great service");
  assert.equal(await gbp.getReview("locations/2", "missing"), undefined);
});

test("puts and deletes a Google review reply", async () => {
  const calls: Array<{ url: string; method?: string; body?: string }> = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      method: init?.method,
      body: typeof init?.body === "string" ? init.body : undefined,
    });

    return new Response(null, { status: 204 });
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  await gbp.updateReviewReply("accounts/1", "locations/2", "r1", "Thank you");
  await gbp.deleteReviewReply("accounts/1", "locations/2", "r1");

  assert.equal(
    calls[0]?.url,
    "https://mybusiness.googleapis.com/v4/accounts/1/locations/2/reviews/r1/reply",
  );

  assert.equal(calls[0]?.method, "PUT");
  assert.equal(calls[0]?.body, JSON.stringify({ comment: "Thank you" }));
  assert.equal(calls[1]?.method, "DELETE");
});

test("upserts an appointment Place Action link", async () => {
  const calls: Array<{ url: string; method?: string; body?: string }> = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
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

test("lists no place action links when the Place Actions API is disabled", async () => {
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const gbp = new GoogleBusinessProfileClient(client, {
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 403,
            message:
              "My Business Place Actions API has not been used in project 1 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/mybusinessplaceactions.googleapis.com/overview?project=1 then retry.",
            status: "PERMISSION_DENIED",
          },
        }),
        { status: 403 },
      ),
  });

  const links = await gbp.listPlaceActionLinks("locations/2");
  assert.deepEqual(links, []);
});

test("builds a v4 location parent for media and posts", () => {
  assert.equal(
    v4LocationParent("accounts/1", "locations/2"),
    "accounts/1/locations/2",
  );
});

test("lists all Google categories across pages", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    const token = new URL(String(url)).searchParams.get("pageToken");
    if (token === "page-2") {
      return new Response(
        JSON.stringify({
          categories: [
            { name: "categories/gcid:nail_salon", displayName: "Nail salon" },
          ],
        }),
        { status: 200 },
      );
    }

    return new Response(
      JSON.stringify({
        categories: Array.from({ length: 100 }, (_, index) => ({
          name: `categories/gcid:cat_${index}`,
          displayName: `Category ${index}`,
        })),
        nextPageToken: "page-2",
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const categories = await gbp.listCategories({
    regionCode: "US",
    languageCode: "en",
  });

  assert.equal(calls.length, 2);
  assert.equal(categories.length, 101);
  assert.equal(categories.at(-1)?.displayName, "Nail salon");
});

test("stops Google category pagination at the requested max", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        categories: Array.from({ length: 100 }, (_, index) => ({
          name: `categories/gcid:cat_${calls.length}_${index}`,
          displayName: `Category ${index}`,
        })),
        nextPageToken: "more",
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const categories = await gbp.listCategories({
    regionCode: "US",
    languageCode: "en",
    maxResults: 150,
  });

  assert.equal(categories.length, 150);
  assert.equal(calls.length, 2);
});

test("lists accounts across pages", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("pageToken=page-2")) {
      return new Response(
        JSON.stringify({
          accounts: [{ name: "accounts/2", type: "LOCATION_GROUP" }],
        }),
        { status: 200 },
      );
    }

    return new Response(
      JSON.stringify({
        accounts: [{ name: "accounts/1", type: "PERSONAL" }],
        nextPageToken: "page-2",
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const accounts = await gbp.listAccounts();

  assert.equal(calls.length, 2);
  assert.match(calls[0] ?? "", /pageSize=20/);
  assert.deepEqual(
    accounts.map((account) => account.name),
    ["accounts/1", "accounts/2"],
  );
});

test("lists locations with the accounts/- wildcard", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        locations: [{ name: "locations/9", title: "Managed studio" }],
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const locations = await gbp.listLocations(
    "accounts/-",
    "name,title,storefrontAddress",
  );

  assert.match(calls[0] ?? "", /\/accounts\/-\/locations\?/);
  assert.equal(locations[0]?.title, "Managed studio");
});

test("uploads a location photo from a public URL", async () => {
  const calls: Array<{ url: string; method?: string; body?: string }> = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      method: init?.method,
      body: typeof init?.body === "string" ? init.body : undefined,
    });

    return new Response(
      JSON.stringify({
        name: "accounts/1/locations/2/media/3",
        mediaFormat: "PHOTO",
        locationAssociation: { category: "ADDITIONAL" },
        googleUrl: "https://lh3.googleusercontent.com/photo",
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const photo = await gbp.createMedia("accounts/1", "locations/2", {
    sourceUrl: "https://studio.example.com/assets/public/front.jpg",
    category: "ADDITIONAL",
  });

  assert.equal(
    calls[0]?.url,
    "https://mybusiness.googleapis.com/v4/accounts/1/locations/2/media",
  );

  assert.equal(calls[0]?.method, "POST");
  assert.match(calls[0]?.body ?? "", /public\/front.jpg/);
  assert.equal(photo.category, "ADDITIONAL");
});

test("maps invalid_grant to authorization expired", async () => {
  const client = {
    getAccessToken: async () => {
      const error = new Error("invalid_grant");
      (error as { response?: { data?: { error?: string } } }).response = {
        data: { error: "invalid_grant" },
      };

      throw error;
    },
  } as any;

  const gbp = new GoogleBusinessProfileClient(client, {
    fetchImpl: async () => new Response("{}", { status: 200 }),
  });

  await assert.rejects(
    () => gbp.listLocalPosts("accounts/1", "locations/2"),
    (error: any) => error.name === "GoogleAuthorizationExpiredError",
  );
});

test("lists one page of media without draining", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        mediaItems: [
          {
            name: "accounts/1/locations/2/media/1",
            locationAssociation: { category: "COVER" },
          },
        ],
        nextPageToken: "media-2",
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const page = await gbp.listMedia("accounts/1", "locations/2", {
    pageSize: 10,
  });

  assert.equal(calls.length, 1);
  assert.match(calls[0] ?? "", /pageSize=10/);
  assert.equal(page.items[0]?.category, "COVER");
  assert.equal(page.nextPageToken, "media-2");

  await gbp.listMedia("accounts/1", "locations/2", { pageToken: "media-2" });
  assert.match(calls[1] ?? "", /pageToken=media-2/);
});

test("lists one page of local posts without draining", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        localPosts: [
          {
            name: "accounts/1/locations/2/localPosts/1",
            summary: "Open late",
            topicType: "STANDARD",
          },
        ],
        nextPageToken: "posts-2",
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const page = await gbp.listLocalPosts("accounts/1", "locations/2");

  assert.equal(calls.length, 1);
  assert.match(calls[0] ?? "", /pageSize=10/);
  assert.equal(page.items[0]?.summary, "Open late");
  assert.equal(page.nextPageToken, "posts-2");
});

test("lists local posts from a posts field and maps CTA", async () => {
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const gbp = new GoogleBusinessProfileClient(client, {
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          posts: {
            name: "accounts/1/locations/2/localPosts/1",
            summary: "Book now",
            callToAction: {
              actionType: "BOOK",
              url: "https://example.com/book",
            },
          },
        }),
        { status: 200 },
      ),
  });

  const page = await gbp.listLocalPosts("accounts/1", "locations/2");
  assert.equal(page.items[0]?.callToAction?.actionType, "BOOK");
  assert.equal(page.items[0]?.callToAction?.url, "https://example.com/book");
});

test("maps numeric Google CTA action types", async () => {
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const gbp = new GoogleBusinessProfileClient(client, {
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          localPosts: [
            {
              name: "accounts/1/locations/2/localPosts/2",
              summary: "Learn more",
              callToAction: { actionType: 4, url: "https://example.com" },
            },
          ],
        }),
        { status: 200 },
      ),
  });

  const page = await gbp.listLocalPosts("accounts/1", "locations/2");
  assert.equal(page.items[0]?.callToAction?.actionType, "LEARN_MORE");
});

test("creates a standard local post", async () => {
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        name: "accounts/1/locations/2/localPosts/9",
        summary: "Open late tonight",
        topicType: "STANDARD",
        state: "LIVE",
      }),
      { status: 200 },
    );

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const post = await gbp.createLocalPost("accounts/1", "locations/2", {
    languageCode: "en",
    summary: "Open late tonight",
    topicType: "STANDARD",
  });

  assert.equal(post.summary, "Open late tonight");
  assert.equal(post.topicType, "STANDARD");
});

test("builds a Performance API location resource name", () => {
  assert.equal(performanceLocationName("locations/2"), "locations/2");
  assert.equal(
    performanceLocationName("accounts/1/locations/2"),
    "locations/2",
  );
});

test("fetches multi daily metrics from the Performance API", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        multiDailyMetricTimeSeries: [
          {
            dailyMetricTimeSeries: [
              {
                dailyMetric: "WEBSITE_CLICKS",
                timeSeries: {
                  datedValues: [
                    { date: { year: 2026, month: 12, day: 1 }, value: "8" },
                  ],
                },
              },
            ],
          },
        ],
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const series = await gbp.fetchDailyMetrics({
    locationName: "locations/2",
    start: { year: 2026, month: 11, day: 28 },
    end: { year: 2026, month: 12, day: 27 },
  });

  assert.match(
    calls[0] ?? "",
    /businessprofileperformance\.googleapis\.com\/v1\/locations\/2:fetchMultiDailyMetricsTimeSeries/,
  );

  assert.match(calls[0] ?? "", /dailyMetrics=WEBSITE_CLICKS/);
  assert.equal(series[0]?.dailyMetric, "WEBSITE_CLICKS");
  assert.equal(series[0]?.timeSeries?.datedValues?.[0]?.value, "8");
});

test("lists monthly search keywords from the Performance API", async () => {
  const calls: string[] = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const fetchImpl: typeof fetch = async (url) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        searchKeywordsCounts: [
          {
            searchKeyword: "hair salon",
            insightsValue: { value: "42" },
          },
        ],
      }),
      { status: 200 },
    );
  };

  const gbp = new GoogleBusinessProfileClient(client, { fetchImpl });
  const keywords = await gbp.listSearchKeywords({
    locationName: "accounts/1/locations/2",
    start: { year: 2026, month: 10 },
    end: { year: 2026, month: 12 },
    limit: 20,
  });

  assert.match(
    calls[0] ?? "",
    /locations\/2\/searchkeywords\/impressions\/monthly/,
  );

  assert.equal(keywords[0]?.keyword, "hair salon");
  assert.equal(keywords[0]?.value, 42);
});

test("patches a local post summary and call to action", async () => {
  const calls: Array<{ url: string; body?: string }> = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const gbp = new GoogleBusinessProfileClient(client, {
    fetchImpl: async (url, init) => {
      calls.push({
        url: String(url),
        body: typeof init?.body === "string" ? init.body : undefined,
      });

      return new Response(
        JSON.stringify({
          name: "accounts/1/locations/2/localPosts/1",
          summary: "Updated",
          callToAction: { actionType: "BOOK", url: "https://example.com/book" },
        }),
        { status: 200 },
      );
    },
  });

  const post = await gbp.patchLocalPost("accounts/1/locations/2/localPosts/1", {
    summary: "Updated",
    callToAction: { actionType: "BOOK", url: "https://example.com/book" },
  });

  assert.match(calls[0]?.url ?? "", /callToAction\.actionType/);
  assert.match(calls[0]?.url ?? "", /callToAction\.url/);
  assert.match(calls[0]?.body ?? "", /BOOK/);
  assert.equal(post.callToAction?.actionType, "BOOK");
});

test("patches local post media from a public source URL", async () => {
  const calls: Array<{ url: string; body?: string }> = [];
  const client = {
    getAccessToken: async () => ({ token: "token" }),
  } as any;

  const gbp = new GoogleBusinessProfileClient(client, {
    fetchImpl: async (url, init) => {
      calls.push({
        url: String(url),
        body: typeof init?.body === "string" ? init.body : undefined,
      });

      return new Response(
        JSON.stringify({
          name: "accounts/1/locations/2/localPosts/1",
          summary: "Updated",
          media: [{ googleUrl: "https://lh3.googleusercontent.com/p" }],
        }),
        { status: 200 },
      );
    },
  });

  const post = await gbp.patchLocalPost("accounts/1/locations/2/localPosts/1", {
    summary: "Updated",
    media: [
      {
        mediaFormat: "PHOTO",
        sourceUrl: "https://cdn.example.com/public/post.jpg",
      },
    ],
  });

  assert.match(calls[0]?.url ?? "", /updateMask=summary%2Cmedia/);
  assert.match(calls[0]?.body ?? "", /sourceUrl/);
  assert.equal(post.mediaUrl, "https://lh3.googleusercontent.com/p");
});
