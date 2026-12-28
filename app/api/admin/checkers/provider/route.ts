import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AgentPortalRejectedError, getAgentPortalCheckerProducts } from "@/components/providers/apiProviders";

// GET /api/admin/checkers/provider - Live checker products from AgentPortal (Admin only)
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if ((session?.user as { role?: string } | undefined)?.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKey = process.env.AGENT_PORTAL_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "AGENT_PORTAL_API_KEY is not set" }, { status: 500 });
    }

    const result = await getAgentPortalCheckerProducts(apiKey);
    return NextResponse.json({ enabled: Boolean(result.enabled), products: result.data ?? [] });
  } catch (error) {
    console.error("Error fetching AgentPortal checker products:", error);
    const message =
      error instanceof AgentPortalRejectedError ? error.message : "Could not reach AgentPortal";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
