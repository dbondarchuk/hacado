import { ConfigurationProps } from "@hacado/builder/types";
import { ShortcutsToolbar } from "@hacado/page-builder-base/toolbars";
import { RatingStarsProps } from "./schema";
import { ratingStarsShortcuts } from "./shortcuts";

export const RatingStarsToolbar = (
  props: ConfigurationProps<RatingStarsProps>,
) => {
  return (
    <ShortcutsToolbar
      shortcuts={ratingStarsShortcuts}
      data={props.data}
      setData={props.setData}
    />
  );
};
