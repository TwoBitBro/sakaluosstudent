export const OFFLINE_AI_MESSAGE =
  "AI features require an internet connection. Your saved study data remains available offline.";

export function aiNetworkErrorMessage(error: unknown, online: boolean): string {
  if (!online || error instanceof TypeError) return OFFLINE_AI_MESSAGE;
  return "Unable to connect to the AI provider. Please try again.";
}
