export type S3Configuration = {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint?: string | undefined;
  bucket?: string | undefined;
  forcePathStyle?: boolean | undefined;
  /** Browser-reachable public base, e.g. https://bucket.s3.region.io.cloud.ovh.us */
  publicUrlBase?: string | undefined;
};
