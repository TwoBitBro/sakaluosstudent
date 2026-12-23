import type { NativeFocusStatus } from "@/lib/native-focus";

type FocusReadinessOptions = {
  phase: "focus" | "break";
  skipDndPrompt?: boolean;
};

export function getFocusSetupPrompt(
  status: NativeFocusStatus,
  options: FocusReadinessOptions,
): "dnd" | null {
  if (options.phase !== "focus") return null;

  if (
    !options.skipDndPrompt &&
    status.dndEnabled &&
    !status.dndAccess
  ) return "dnd";

  return null;
}
