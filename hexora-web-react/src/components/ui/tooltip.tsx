import * as Tooltip from "@radix-ui/react-tooltip";
import type { ReactElement } from "react";
export function Help({
  label,
  children,
  className,
}: {
  label: string;
  className?: string;
  children: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          className={["tooltip", className].filter(Boolean).join(" ")}
          sideOffset={6}
        >
          {label}
          <Tooltip.Arrow />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
