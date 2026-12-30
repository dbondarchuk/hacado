import { generateId } from "@hacado/builder/helpers";
import { COLORS } from "@hacado/page-builder-base/style/colors";
import { ContainerPropsDefaults } from "../container/defaults";
import { IconPropsDefaults } from "../icon/defaults";
import type { AboveHeaderProps } from "./schema";

export const AboveHeaderPropsDefaults = (): AboveHeaderProps => ({
  style: {
    width: [{ value: { value: 100, unit: "%" } }],
    backgroundColor: [{ value: COLORS.primary.value }],
  },
  props: {
    position: "static",
    content: {
      children: [
        {
          type: "Container",
          id: generateId(),
          data: {
            props: {
              children: [
                {
                  type: "Icon",
                  id: generateId(),
                  data: {
                    props: { icon: "megaphone" },
                    style: {
                      ...IconPropsDefaults.style,
                      color: [{ value: COLORS["primary-foreground"].value }],
                    },
                  },
                },
                {
                  type: "InlineText",
                  id: generateId(),
                  data: {
                    props: { text: "Announcement banner message goes here." },
                    style: {
                      color: [{ value: COLORS["primary-foreground"].value }],
                      fontSize: [{ value: { value: 0.95, unit: "rem" } }],
                    },
                  },
                },
              ],
            },
            style: {
              ...ContainerPropsDefaults.style,
              flexDirection: [{ value: "row" }],
              justifyContent: [{ value: "center" }],
              alignItems: [{ value: "center" }],
              gap: [{ value: { value: 0.75, unit: "rem" } }],
              padding: [
                {
                  value: {
                    top: { value: 0.75, unit: "rem" },
                    right: { value: 1.5, unit: "rem" },
                    bottom: { value: 0.75, unit: "rem" },
                    left: { value: 1.5, unit: "rem" },
                  },
                },
              ],
            },
          },
        },
      ],
    },
  },
});
