import { EmptyState, type EmptyStateProps } from "@hacado/ui-admin/empty-state";
import { Check } from "lucide-react";

export type TabEmptyStateProps = EmptyStateProps;

export function TabEmptyState({
  icon = <Check className="size-7 text-primary" strokeWidth={2.25} />,
  ...props
}: TabEmptyStateProps) {
  return <EmptyState icon={icon} {...props} />;
}
