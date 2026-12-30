import { Megaphone } from "lucide-react";
import {
  DynamicIcon as LucideIcon,
  IconName as LucideIconName,
  iconNames as lucideIconNames,
} from "lucide-react/dynamic";

export type IconName = LucideIconName;
export const iconNames = lucideIconNames;

export type IconProps = React.ComponentProps<typeof LucideIcon>;

export const Icon: React.FC<IconProps> = ({ name, ...props }) => {
  // Render the default announcement icon in server HTML as well as on the client.
  if (name === "megaphone") {
    const { fallback: _fallback, ...iconProps } = props;
    return <Megaphone {...iconProps} />;
  }

  return <LucideIcon name={name} {...props} />;
};
