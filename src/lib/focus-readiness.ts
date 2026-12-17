import type { NativeFocusStatus } from "@/lib/native-focus";

type FocusReadinessOptions = {
  phase: "focus" | "break";
  skipDndPrompt?: boolean;
  skipBlockingPrompt?: boolean;
};

export function getFocusSetupPrompt(
  status: NativeFocusStatus,
  options: FocusReadinessOptions,
): "dnd" | "blocking" | null {
  if (options.phase !== "focus") return null;

  if (
    !options.skipDndPrompt &&
    status.dndEnabled &&
    !status.dndAccess
  ) return "dnd";

  if (
    !options.skipBlockingPrompt &&
    status.blockingEnabled &&
    (!status.accessibilityConsent ||
      !status.accessibilityEnabled ||
      status.selectedPackages.length === 0)
  ) return "blocking";

  return null;
}
