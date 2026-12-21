import nextra from "nextra";

const withNextra = nextra({
  contentDirBasePath: "/docs",
  search: {
    codeblocks: false,
  },
});

export default withNextra({
  reactStrictMode: true,
  redirects() {
    return [{
      source: "/docs/apps/forms-api",
      destination: "/docs/apps/forms/api-reference",
      permanent: true,
    }];
  },
});
