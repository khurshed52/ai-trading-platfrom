import { proxyAuthenticatedAiGet } from "@/app/api/ai/_proxy";

export function GET(request: Request) {
  return proxyAuthenticatedAiGet(request, "ai/conversations");
}
