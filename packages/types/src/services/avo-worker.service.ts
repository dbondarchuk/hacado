export type AvoScreenshot = {
  storageKey: string;
  viewport: "desktop" | "mobile";
  width: number;
  height: number;
};

export type AvoWorkerProgress = {
  stage: "navigating" | "capturing" | "extracting" | "completed";
  labelKey: string;
  screenshot?: AvoScreenshot;
};

export type AvoExtractedStyle = {
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  lineHeight?: string;
  color?: string;
  backgroundColor?: string;
  borderRadius?: string;
  boxShadow?: string;
};

export type AvoInspectionResult = {
  url: string;
  finalUrl: string;
  title?: string;
  screenshots: AvoScreenshot[];
  styles: {
    body?: AvoExtractedStyle;
    heading?: AvoExtractedStyle;
    button?: AvoExtractedStyle;
  };
  fonts: string[];
  colors: string[];
  outline: Array<{ role: string; text: string }>;
  visibleText?: string;
};

export type AvoInspectSitePayload = {
  url: string;
  imageOnly?: boolean;
  capture?: { desktop: boolean; mobile: boolean };
  captureMode?: "fullPage" | "viewport" | "section";
  sectionText?: string;
  extract?: { styles: boolean; outline: boolean; visibleText: boolean };
};

export interface IAvoWorkerService {
  prepareInsightMaterials(preparationJobId: string): Promise<void>;
  inspectSite(
    input: AvoInspectSitePayload,
    options?: {
      requestId?: string;
      signal?: AbortSignal;
      onProgress?: (progress: AvoWorkerProgress) => void;
      forceRefresh?: boolean;
    },
  ): Promise<AvoInspectionResult>;
  captureOwnPage(
    pageId: string,
    options?: {
      requestId?: string;
      signal?: AbortSignal;
      onProgress?: (progress: AvoWorkerProgress) => void;
    },
  ): Promise<AvoInspectionResult>;
}
