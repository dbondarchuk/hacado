import { generateStaticParamsFor, importPage } from "nextra/pages";
import { useMDXComponents as getMDXComponents } from "@/mdx-components";
import { isSearchIndexableDocsPath } from "@/lib/search-indexing";

export const generateStaticParams = generateStaticParamsFor("mdxPath");

export async function generateMetadata(props: {
  params: Promise<{ mdxPath?: string[] }>;
}) {
  const params = await props.params;
  const { metadata } = await importPage(params.mdxPath);
  const path = params.mdxPath?.length ? params.mdxPath.join("/") : "";
  const canonical = path
    ? `https://docs.hacado.com/docs/${path}`
    : "https://docs.hacado.com/docs";

  return {
    ...metadata,
    alternates: {
      ...(metadata as { alternates?: Record<string, unknown> }).alternates,
      canonical,
    },
    robots: {
      index: isSearchIndexableDocsPath(`/docs/${path}`),
      follow: true,
    },
  };
}

const Wrapper = getMDXComponents().wrapper;

export default async function Page(props: {
  params: Promise<{ mdxPath?: string[] }>;
}) {
  const params = await props.params;
  const { default: MDXContent, toc, metadata, sourceCode } = await importPage(
    params.mdxPath,
  );

  return (
    <Wrapper toc={toc} metadata={metadata} sourceCode={sourceCode}>
      <MDXContent {...props} params={params} />
    </Wrapper>
  );
}
