import type { Destination } from "@/stores/workspace";
import { navigationIcons } from "@/app/navigation-tree";

export function NavigationIcon({ destination, size = 18 }: {
  destination: Destination;
  size?: 16 | 18 | 20;
}) {
  const Icon = navigationIcons[destination];
  return <Icon className="navigation-icon" size={size} strokeWidth={1.75} aria-hidden="true" />;
}
