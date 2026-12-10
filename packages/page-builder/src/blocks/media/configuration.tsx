"use client";

import {
  FileInput,
  PageInput,
  SelectInput,
  TextInput,
} from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { Checkbox } from "@hacado/ui/checkbox";
import { Label } from "@hacado/ui/label";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback, useMemo } from "react";
import { mediaFileAccept, MediaProps, resolveMediaType } from "./schema";
import { styles } from "./styles";

const TYPE_PHOTO = "photo";
const TYPE_VIDEO = "video";
const TYPE_CUSTOM = "custom";

function typeSelectValue(type?: string | null): string {
  const normalized = (type ?? TYPE_PHOTO).trim();
  if (normalized === TYPE_PHOTO || normalized === TYPE_VIDEO) {
    return normalized;
  }

  return TYPE_CUSTOM;
}

export const MediaConfiguration = deepMemo(
  ({ data, setData, base, onBaseChange }: ConfigurationProps<MediaProps>) => {
    const updateProps = useCallback(
      (p: unknown) => setData({ ...data, props: p as MediaProps["props"] }),
      [setData, data],
    );

    const updateStyle = useCallback(
      (s: unknown) => setData({ ...data, style: s as MediaProps["style"] }),
      [setData, data],
    );

    const t = useI18n("builder");
    const typeValue = data.props?.type ?? TYPE_PHOTO;
    const selectValue = typeSelectValue(typeValue);
    const resolvedType = resolveMediaType(typeValue);
    const isCustomType = selectValue === TYPE_CUSTOM;
    const showPhotoFields = isCustomType || resolvedType === TYPE_PHOTO;
    const showVideoFields = isCustomType || resolvedType === TYPE_VIDEO;
    const accept = useMemo(() => mediaFileAccept(typeValue), [typeValue]);

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        base={base}
        onBaseChange={onBaseChange}
      >
        <SelectInput
          label={t("pageBuilder.blocks.media.type")}
          options={[
            {
              value: TYPE_PHOTO,
              label: t("pageBuilder.blocks.media.typeOptions.photo"),
            },
            {
              value: TYPE_VIDEO,
              label: t("pageBuilder.blocks.media.typeOptions.video"),
            },
            {
              value: TYPE_CUSTOM,
              label: t("pageBuilder.blocks.media.typeOptions.custom"),
            },
          ]}
          defaultValue={selectValue}
          onChange={(value) => {
            if (value === TYPE_CUSTOM) {
              updateProps({
                ...data.props,
                type:
                  typeSelectValue(data.props?.type) === TYPE_CUSTOM
                    ? (data.props?.type ?? "")
                    : "",
              });

              return;
            }

            updateProps({ ...data.props, type: value });
          }}
        />

        {isCustomType && (
          <TextInput
            label={t("pageBuilder.blocks.media.customType")}
            helperText={t("pageBuilder.blocks.media.customTypeHelper")}
            defaultValue={typeValue}
            onChange={(type) =>
              updateProps({
                ...data.props,
                type: type.trim(),
              })
            }
          />
        )}

        <FileInput
          label={t("pageBuilder.blocks.media.src")}
          accept={accept}
          defaultValue={data.props?.src ?? ""}
          onChange={(v) => {
            const src = v.trim().length === 0 ? null : v.trim();
            updateProps({ ...data.props, src });
          }}
        />

        {showPhotoFields && (
          <>
            <TextInput
              label={t("pageBuilder.blocks.media.altText")}
              defaultValue={data.props?.alt ?? ""}
              onChange={(alt) => updateProps({ ...data.props, alt })}
            />
            <PageInput
              label={t("pageBuilder.blocks.media.clickThroughUrl")}
              defaultValue={data.props?.linkHref ?? ""}
              onChange={(v) => {
                const linkHref = v.trim().length === 0 ? null : v.trim();
                updateProps({ ...data.props, linkHref });
              }}
            />
          </>
        )}

        {showVideoFields && (
          <>
            <FileInput
              label={t("pageBuilder.blocks.media.posterUrl")}
              accept="image/*"
              defaultValue={data.props?.poster ?? ""}
              onChange={(v) => {
                const poster = v.trim().length === 0 ? null : v.trim();
                updateProps({ ...data.props, poster });
              }}
            />
            <SelectInput
              label={t("pageBuilder.blocks.media.preload")}
              options={[
                {
                  value: "none",
                  label: t("pageBuilder.blocks.media.preloadOptions.none"),
                },
                {
                  value: "metadata",
                  label: t("pageBuilder.blocks.media.preloadOptions.metadata"),
                },
                {
                  value: "auto",
                  label: t("pageBuilder.blocks.media.preloadOptions.auto"),
                },
              ]}
              defaultValue={data.props?.preload ?? "metadata"}
              onChange={(preload) => updateProps({ ...data.props, preload })}
            />
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-1">
                <Checkbox
                  id="media-controls"
                  checked={!!data.props?.controls}
                  onCheckedChange={(controls) =>
                    updateProps({ ...data.props, controls })
                  }
                />
                <Label htmlFor="media-controls">
                  {t("pageBuilder.blocks.media.controls")}
                </Label>
              </div>
              <div className="flex items-center gap-2 flex-1">
                <Checkbox
                  id="media-autoplay"
                  checked={!!data.props?.autoplay}
                  onCheckedChange={(autoplay) =>
                    updateProps({ ...data.props, autoplay })
                  }
                />
                <Label htmlFor="media-autoplay">
                  {t("pageBuilder.blocks.media.autoplay")}
                </Label>
              </div>
              <div className="flex items-center gap-2 flex-1">
                <Checkbox
                  id="media-loop"
                  checked={!!data.props?.loop}
                  onCheckedChange={(loop) =>
                    updateProps({ ...data.props, loop })
                  }
                />
                <Label htmlFor="media-loop">
                  {t("pageBuilder.blocks.media.loop")}
                </Label>
              </div>
              <div className="flex items-center gap-2 flex-1">
                <Checkbox
                  id="media-muted"
                  checked={!!data.props?.muted}
                  onCheckedChange={(muted) =>
                    updateProps({ ...data.props, muted })
                  }
                />
                <Label htmlFor="media-muted">
                  {t("pageBuilder.blocks.media.muted")}
                </Label>
              </div>
            </div>
          </>
        )}
      </StylesConfigurationPanel>
    );
  },
);
