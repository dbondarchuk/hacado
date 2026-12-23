"use client";

import { assetProvidersApi } from "@hacado/api-sdk/admin/asset-providers";
import { useI18n } from "@hacado/i18n/client";
import type {
  AssetMediaType,
  AssetProviderDescribe,
  AssetProviderItem,
} from "@hacado/types/apps";
import { UploadedFile } from "@hacado/types/assets";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { DndFileInput } from "@hacado/ui/dnd-file-input";
import { useDebounce, useUploadFile } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import { Modal } from "@hacado/ui/modal";
import { Progress } from "@hacado/ui/progress";
import {
  RadioButtonGroup,
  RadioButtonGroupItem,
} from "@hacado/ui/radio-button-group";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { Skeleton } from "@hacado/ui/skeleton";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { Heart } from "lucide-react";
import React from "react";
import { Accept } from "react-dropzone";
import { useInView } from "react-intersection-observer";
import { AssetPreview } from "./asset-preview";
import { PreviewVideo } from "./preview-video";

export type AssetSelectorProps = {
  accept?: string[];
  onSelected: (asset: UploadedFile) => void;
  isOpen: boolean;
  close: () => void;
  onlyAssets?: boolean;
  portalContainer?: React.ComponentProps<typeof Modal>["portalContainer"];
  /** When false (default), only list public/ assets. */
  allowPrivate?: boolean;
  addTo?: {
    appointmentId?: string;
    customerId?: string;
    description?: string;
  };
};

const Loader: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      "border rounded-md flex flex-col gap-3 items-center justify-between cursor-pointer py-3",
      className,
    )}
  >
    <Skeleton className="w-16 h-16" />
    <div className="flex flex-col gap-1 items-center text-center">
      <Skeleton className="max-w-72 min-w-52 w-full h-6" />
      <Skeleton className="max-w-72 min-w-52 w-full h-5" />
    </div>
  </div>
);

const Loaders = () => (
  <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
    <Loader />
    <Loader />
    <Loader className="max-lg:hidden" />
    <Loader className="max-xl:hidden" />
  </div>
);

const toLoad = 24;

const imagesAllowed = (accept?: string[]) =>
  !accept?.length ||
  accept.some((a) => a === "*" || a === "image/*" || a.startsWith("image/"));

const videosAllowed = (accept?: string[]) =>
  !accept?.length ||
  accept.some((a) => a === "*" || a === "video/*" || a.startsWith("video/"));

const defaultMediaType = (
  provider: AssetProviderDescribe | undefined,
  allowImages: boolean,
  allowVideos: boolean,
): AssetMediaType => {
  const types = provider?.mediaTypes ?? [];
  if (types.includes("video") && !allowImages && allowVideos) return "video";
  if (types.includes("photo") && allowImages) return "photo";
  if (types.includes("video") && allowVideos) return "video";

  return "photo";
};

const itemToUploadedFile = (item: AssetProviderItem): UploadedFile => {
  if (
    item.selection &&
    typeof item.selection === "object" &&
    "_id" in item.selection &&
    "filename" in item.selection
  ) {
    const asset = item.selection as UploadedFile;
    return {
      ...asset,
      url: item.url,
      source: "assets",
    };
  }

  return {
    _id: item.id,
    organizationId: "",
    filename: item.id,
    size: 0,
    mimeType: item.mimeType,
    uploadedAt: new Date(),
    hash: "",
    description: item.alt,
    url: item.url,
    source: "third-party",
    credits: item.credits,
  };
};

export const AssetSelectorDialog: React.FC<AssetSelectorProps> = ({
  accept,
  onSelected,
  close,
  isOpen,
  addTo,
  onlyAssets,
  allowPrivate = false,
  portalContainer,
}) => {
  const t = useI18n("ui");
  const tAdmin = useI18n("admin");

  const allowImages = imagesAllowed(accept);
  const allowVideos = videosAllowed(accept);
  const includePrivate =
    allowPrivate || !!(addTo?.appointmentId || addTo?.customerId);

  const [providers, setProviders] = React.useState<AssetProviderDescribe[]>([]);
  const [source, setSource] = React.useState("assets");
  const [mediaType, setMediaType] = React.useState<AssetMediaType>("photo");
  const [selected, setSelected] = React.useState<AssetProviderItem | undefined>(
    undefined,
  );

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [items, setItems] = React.useState<AssetProviderItem[]>([]);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [initialLoad, setInitialLoad] = React.useState(true);
  const { ref, inView } = useInView({
    threshold: 0.5,
  });

  const currentProvider = providers.find((provider) => provider.id === source);
  const showProviderSwitch = providers.length > 1;
  const needsTypeToggle =
    !!currentProvider &&
    currentProvider.mediaTypes.filter(
      (type) =>
        (type === "photo" && allowImages) || (type === "video" && allowVideos),
    ).length > 1;

  React.useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const loadProviders = async () => {
      try {
        const listed = await assetProvidersApi.listProviders({
          onlyAssets,
          allowImages,
          allowVideos,
        });

        if (cancelled) return;

        setProviders(listed);
        const nextSource =
          listed.find((provider) => provider.id === source)?.id ??
          listed[0]?.id ??
          "assets";

        setSource(nextSource);
        const nextProvider = listed.find(
          (provider) => provider.id === nextSource,
        );

        setMediaType(defaultMediaType(nextProvider, allowImages, allowVideos));
      } catch (error) {
        console.error("Failed to load asset providers:", error);
        toast.error(t("common.requestFailed"));
      }
    };

    void loadProviders();

    return () => {
      cancelled = true;
    };
  }, [isOpen, onlyAssets, allowImages, allowVideos, t]);

  React.useEffect(() => {
    setItems([]);
    setPage(1);
    setHasMore(true);
    setSelected(undefined);
    setInitialLoad(true);
  }, [debouncedSearch, source, mediaType]);

  React.useEffect(() => {
    const loadItems = async () => {
      if (!isOpen || !source) return;
      if (!hasMore && !initialLoad) return;

      setLoading(true);
      try {
        const result = await assetProvidersApi.search(source, {
          page,
          limit: toLoad,
          query: debouncedSearch || undefined,
          mediaType,
          accept,
          allowPrivate: includePrivate,
        });

        if (page === 1) {
          setItems(result.items);
        } else {
          setItems((prev) => [...prev, ...result.items]);
        }

        setHasMore(page * toLoad < result.total);
        setInitialLoad(false);
      } catch (error) {
        console.error("Failed to fetch items:", error);
        toast.error(t("common.requestFailed"));
      } finally {
        setLoading(false);
      }
    };

    void loadItems();
  }, [
    debouncedSearch,
    page,
    initialLoad,
    hasMore,
    isOpen,
    source,
    mediaType,
    accept,
    includePrivate,
    t,
  ]);

  React.useEffect(() => {
    if (isOpen && inView && !loading && hasMore) {
      setPage((prev) => prev + 1);
    }
  }, [inView, loading, hasMore, isOpen]);

  React.useEffect(() => {
    if (!isOpen) {
      setInitialLoad(false);
      setPage(1);
      setHasMore(true);
      setItems([]);
      setSearch("");
      setSource("assets");
      setSelected(undefined);
      setProviders([]);
      setMediaType("photo");
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (!needsTypeToggle) {
      setMediaType(defaultMediaType(currentProvider, allowImages, allowVideos));
    }
  }, [needsTypeToggle, currentProvider, allowImages, allowVideos]);

  const [fileToUpload, setFileToUpload] = React.useState<File[]>([]);
  const { isUploading, progress, uploadFile } = useUploadFile({
    onUploadComplete: (files) => {
      const uploaded = files[0];
      if (!uploaded) return;

      setItems((old) => [
        {
          id: uploaded._id,
          mediaType: uploaded.mimeType.startsWith("video/")
            ? ("video" as const)
            : ("photo" as const),
          url: uploaded.url,
          previewUrl: uploaded.url,
          mimeType: uploaded.mimeType,
          alt: uploaded.description || uploaded.filename,
          selection: uploaded,
        },
        ...old,
      ]);

      setSelected({
        id: uploaded._id,
        mediaType: uploaded.mimeType.startsWith("video/") ? "video" : "photo",
        url: uploaded.url,
        previewUrl: uploaded.url,
        mimeType: uploaded.mimeType,
        alt: uploaded.description || uploaded.filename,
        selection: uploaded,
      });
    },
    onUploadError: (_, error, errorCode) => {
      if (errorCode === "asset_total_size_limit_reached") {
        toast.error(tAdmin("assets.toasts.assetTotalSizeLimitReached"));
      }
    },
    appointmentId: addTo?.appointmentId,
    customerId: addTo?.customerId,
  });

  const onSubmit = async () => {
    if (!fileToUpload) return;

    await uploadFile(
      fileToUpload.map((file) => ({ file, description: addTo?.description })),
    );

    setFileToUpload([]);
  };

  const selectItem = (item: AssetProviderItem) => {
    setSelected(selected?.id === item.id ? undefined : item);
  };

  const selectAndClose = async () => {
    if (!selected) return;

    if (currentProvider?.trackSelection) {
      try {
        await assetProvidersApi.trackSelection(source, selected);
      } catch (error) {
        console.error("Failed to track selection:", error);
      }
    }

    onSelected(itemToUploadedFile(selected));
    close();
  };

  const disabled = loading || isUploading;
  const onClose = () => {
    if (!isUploading) close();
  };

  const searchPlaceholder =
    source === "unsplash"
      ? t("assetSelector.unsplashSearch")
      : source === "pexels"
        ? t("assetSelector.pexelsSearch")
        : t("common.search");

  return (
    <Modal
      title={t("assetSelector.title")}
      isOpen={isOpen}
      onClose={onClose}
      className="sm:max-w-[80%]"
      portalContainer={portalContainer}
    >
      {showProviderSwitch && (
        <div className="w-full mb-4 flex flex-wrap gap-3 justify-between">
          <RadioButtonGroup
            joined
            value={source}
            onValueChange={(value) => {
              if (providers.some((provider) => provider.id === value)) {
                setSource(value);
              }
            }}
          >
            {providers.map((provider) => (
              <RadioButtonGroupItem
                key={provider.id}
                value={provider.id}
                size="sm"
              >
                {provider.id === "assets"
                  ? t("assetSelector.assets")
                  : provider.id === "unsplash"
                    ? t("assetSelector.unsplash")
                    : provider.id === "pexels"
                      ? t("assetSelector.pexels")
                      : provider.label}
              </RadioButtonGroupItem>
            ))}
          </RadioButtonGroup>
          {needsTypeToggle && (
            <RadioButtonGroup
              joined
              value={mediaType}
              onValueChange={(value) => {
                if (value === "photo" || value === "video") {
                  setMediaType(value);
                }
              }}
            >
              <RadioButtonGroupItem value="photo" size="sm">
                {t("assetSelector.photos")}
              </RadioButtonGroupItem>
              <RadioButtonGroupItem value="video" size="sm">
                {t("assetSelector.videos")}
              </RadioButtonGroupItem>
            </RadioButtonGroup>
          )}
        </div>
      )}
      <div className="w-full mb-4">
        <Input
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <ScrollArea className="w-full max-h-[70svh]">
        <div className="flex flex-col gap-4">
          {source === "assets" && (
            <div className="w-full flex flex-col gap-2 relative">
              <DndFileInput
                value={fileToUpload}
                onChange={setFileToUpload}
                disabled={disabled}
                maxFiles={10}
                accept={accept?.reduce(
                  (map, cur) => ({
                    ...map,
                    [cur]: [],
                  }),
                  {} as Accept,
                )}
              />
              <Button
                variant="default"
                className="w-full"
                disabled={disabled || !fileToUpload}
                onClick={onSubmit}
              >
                {t("assetSelector.upload")}
              </Button>
              {isUploading && (
                <>
                  <div className="absolute top-0 left-0 right-0 bottom-0 flex justify-center items-center bg-white opacity-50">
                    <div role="status">
                      <Spinner className="w-10 h-10" />
                      <span className="sr-only">{t("loading.loading")}</span>
                    </div>
                  </div>
                  <Progress value={progress} />
                </>
              )}
            </div>
          )}
          {loading && page === 1 && <Loaders />}
          <div className="w-full" id="asset-scroll-area">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((item) => (
                <div
                  tabIndex={0}
                  onClick={() => selectItem(item)}
                  onKeyDown={(e) =>
                    (e.key === "Enter" || e.key === " ") && selectItem(item)
                  }
                  className={cn(
                    "border rounded-md flex flex-col gap-3 items-center justify-between cursor-pointer py-3 px-2",
                    selected?.id === item.id ? "bg-accent" : "",
                  )}
                  key={item.id}
                >
                  {item.mediaType === "video" ? (
                    <PreviewVideo
                      src={item.url}
                      poster={item.previewUrl}
                      active={selected?.id === item.id}
                      alt={item.alt}
                      className={source === "assets" ? "px-2" : undefined}
                    />
                  ) : source === "assets" &&
                    item.selection &&
                    typeof item.selection === "object" &&
                    "_id" in item.selection ? (
                    <AssetPreview asset={item.selection as UploadedFile} />
                  ) : (
                    <AssetPreview
                      src={item.url}
                      mimeType={item.mimeType || "image/jpeg"}
                      description={item.alt}
                    />
                  )}
                  <div className="flex flex-col gap-1 items-center text-center text-xs">
                    {source === "assets" ? (
                      <>
                        <span className="text-muted-foreground break-all">
                          {item.alt}
                        </span>
                        <span className="break-all">
                          {typeof item.selection === "object" &&
                          item.selection &&
                          "filename" in item.selection
                            ? String(
                                (item.selection as { filename?: string })
                                  .filename ?? "",
                              ).substring(
                                String(
                                  (item.selection as { filename?: string })
                                    .filename ?? "",
                                ).lastIndexOf("/") + 1,
                              )
                            : null}
                        </span>
                      </>
                    ) : (
                      <>
                        {(item.videoCover ||
                          item.description ||
                          typeof item.slideIndex === "number") && (
                          <span className="text-muted-foreground line-clamp-2 break-words">
                            {[
                              item.videoCover
                                ? t("assetSelector.videoCover")
                                : null,
                              item.description,
                              typeof item.slideIndex === "number"
                                ? t("assetSelector.slide", {
                                    n: item.slideIndex,
                                  })
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                        {item.credits && (
                          <span className="text-muted-foreground">
                            {item.mediaType === "video"
                              ? t("assetSelector.videoBy")
                              : t("assetSelector.photoBy")}{" "}
                            <a
                              href={item.credits.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {item.credits.name}
                            </a>
                            {item.credits.sourceName &&
                              item.credits.sourceUrl && (
                                <>
                                  {" "}
                                  {t("assetSelector.on")}{" "}
                                  <a
                                    href={item.credits.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {item.credits.sourceName}
                                  </a>
                                </>
                              )}
                          </span>
                        )}
                        {typeof item.likes === "number" && (
                          <span className="text-muted-foreground inline-flex items-center gap-1">
                            <Heart className="size-3" />
                            {item.likes.toLocaleString()}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {!loading && items.length === 0 && source !== "assets" && (
              <p className="text-center text-muted-foreground py-8">
                {source === "unsplash"
                  ? t("assetSelector.unsplashEmpty")
                  : t("assetSelector.pexelsEmpty")}
              </p>
            )}
          </div>
          {hasMore && !loading && <div ref={ref} className="h-1" />}
          {loading && page > 1 && <Loaders />}
        </div>
      </ScrollArea>
      <div className="flex w-full items-center justify-end space-x-2 pt-6">
        <Button
          type="button"
          variant="secondary"
          disabled={isUploading}
          onClick={close}
        >
          {t("common.close")}
        </Button>
        <Button
          type="button"
          disabled={!selected || isUploading}
          onClick={selectAndClose}
        >
          {t("form.select")}
        </Button>
      </div>
    </Modal>
  );
};
