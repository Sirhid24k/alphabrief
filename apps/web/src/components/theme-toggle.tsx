"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { iconProps } from "@/components/icon";

/** Both icons render; the `dark:` variant shows the one for the theme you would switch to. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      className="icon-btn"
      aria-label="Toggle colour theme"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun {...iconProps} className="hidden dark:block" />
      <Moon {...iconProps} className="block dark:hidden" />
    </button>
  );
}
