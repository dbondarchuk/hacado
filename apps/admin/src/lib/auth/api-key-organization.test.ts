import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getApiKeyOrganization,
  isApiKeyOrganizationAuthorized,
} from "./api-key-organization";
import { enforceApiKeyOrganization } from "./api-key-organization-policy";

test("token creation replaces a client-supplied organization with the active one", async () => {
  const result = await enforceApiKeyOrganization(
    {
      path: "/api-key/create",
      body: { name: "Integration", metadata: { organizationId: "other" } },
    },
    async () => "current",
  );

  assert.deepEqual(result?.context.body.metadata, {
    organizationId: "current",
  });

  assert.equal(getApiKeyOrganization(result?.context.body.metadata), "current");
  assert.equal(getApiKeyOrganization(null), null);
  await assert.rejects(
    enforceApiKeyOrganization({ path: "/api-key/create" }, async () => null),
  );
});

test("token organization binding cannot be updated", async () => {
  await assert.rejects(
    enforceApiKeyOrganization(
      {
        path: "/api-key/update",
        body: { metadata: { organizationId: "other" } },
      },
      async () => "current",
    ),
  );

  assert.equal(
    await enforceApiKeyOrganization(
      { path: "/api-key/update", body: { name: "Renamed" } },
      async () => null,
    ),
    undefined,
  );
});

test("an organization-bound token cannot fall back to another membership", () => {
  assert.equal(
    isApiKeyOrganizationAuthorized(
      { organizationId: "org-b", memberId: "member-b", memberStatus: "active" },
      "org-b",
    ),
    true,
  );

  assert.equal(
    isApiKeyOrganizationAuthorized(
      { organizationId: "org-a", memberId: "member-a", memberStatus: "active" },
      "org-b",
    ),
    false,
  );

  assert.equal(
    isApiKeyOrganizationAuthorized(
      {
        organizationId: "org-b",
        memberId: "member-b",
        memberStatus: "inactive",
      },
      "org-b",
    ),
    false,
  );

  assert.equal(
    isApiKeyOrganizationAuthorized(
      { organizationId: "org-b", memberId: "", memberStatus: "active" },
      "org-b",
    ),
    false,
  );
});
