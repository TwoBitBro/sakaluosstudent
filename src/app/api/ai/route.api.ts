import { handleAIRequest } from "../../../lib/ai-api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export function GET(request: Request) {
  return handleAIRequest(request);
}

export function POST(request: Request) {
  return handleAIRequest(request);
}

export function OPTIONS(request: Request) {
  return handleAIRequest(request);
}
