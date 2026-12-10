import { CircleAlert, Info } from "lucide-react";
import type { ReactNode } from "react";

import { iconProps } from "@/components/icon";

interface NoticeProps {
  /** What is missing or wrong, in a few words. */
  title: string;
  /** Why, and what the page shows without it. */
  children?: ReactNode;
  /** "danger" for a failure the reader should know about; "info" for an expected gap. */
  tone?: "info" | "danger";
  className?: string;
}

/**
 * The banner a page shows when one of its sources is missing. The rest of the
 * page still renders; this names what is not there (CLAUDE.md rule 4).
 */
export function Notice({ title, children, tone = "info", className }: NoticeProps) {
  const Icon = tone === "danger" ? CircleAlert : Info;
  return (
    <div className={["notice", tone === "danger" ? "danger" : "", className].filter(Boolean).join(" ")} role="status">
      <Icon {...iconProps} size={18} />
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
