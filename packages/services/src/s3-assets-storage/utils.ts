import { S3Configuration } from "./types";

export const getS3Configuration = (): S3Configuration => {
  const publicUrlBase = process.env.S3_PUBLIC_URL_BASE?.replace(/\/$/, "");

  return {
    region: process.env.S3_REGION!,
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
    endpoint: process.env.S3_ENDPOINT,
    bucket: process.env.S3_BUCKET,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    publicUrlBase: publicUrlBase || undefined,
  };
};

export const buildPublicObjectUrl = (
  config: S3Configuration,
  organizationId: string,
  filename: string,
): string | null => {
  if (!config.publicUrlBase || !organizationId || !filename) {
    return null;
  }

  const location = `${config.publicUrlBase}/${organizationId}/${filename.replace(/^\//, "")}`;

  try {
    // Reject malformed bases (e.g. missing protocol) before redirecting.
    new URL(location);
    return location;
  } catch {
    return null;
  }
};
