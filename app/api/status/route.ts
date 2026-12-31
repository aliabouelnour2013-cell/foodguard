import { visionModel, visionReady } from "@/lib/vision";
import type { ServiceStatus } from "@/types";
export const dynamic = "force-dynamic";
/** Says which services are set up. Never sends a key. */
export function GET() {
  return Response.json({ vision: visionReady(), visionModel, usdaKey: !!process.env.USDA_API_KEY, fdaKey: !!process.env.OPENFDA_API_KEY } satisfies ServiceStatus);
}
