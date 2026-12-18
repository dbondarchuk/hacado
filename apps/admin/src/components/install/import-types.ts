import type { Schedule } from "@hacado/types/configuration/schedule";
import type { BusinessIndustry, PostalAddress } from "@hacado/types/utils";

export type BusinessImport = {
  name: string;
  about: string;
  logo?: string;
  images: string[];
  imagesTruncated: boolean;
  address: PostalAddress;
  country?: string;
  currency?: string;
  industry?: BusinessIndustry;
  schedule?: Schedule;
  services: {
    name: string;
    description: string;
    group: string;
    duration: number;
    price?: number;
  }[];
};
