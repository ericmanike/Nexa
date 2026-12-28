import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import CheckerOrder from "@/models/CheckerOrder";
import "@/models/User"; // Registers the model for populate()

const PAGE_SIZE = 25;
const STATUSES = ["pending", "processing", "delivered", "failed", "refunded"];

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/admin/checkers/orders?page=1&status=delivered&q=024... - All checker orders (Admin only)
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if ((session?.user as { role?: string } | undefined)?.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = new URL(req.url).searchParams;
    const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
    const status = params.get("status");
    const q = params.get("q")?.trim().slice(0, 100);

    const filter: Record<string, unknown> = {};
    if (status && STATUSES.includes(status)) filter.status = status;
    if (q) {
      // Phone number, our CHK- reference, or AgentPortal's purchase ID
      const re = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ phoneNumber: re }, { transaction_id: re }, { apiReference: re }];
    }

    await dbConnect();

    const [orders, total, counts] = await Promise.all([
      CheckerOrder.find(filter)
        // PINs stay hidden here; they're fetched one order at a time
        .select("checkerType checkerName price quantity agentProfit phoneNumber transaction_id apiReference status failureReason user agent createdAt deliveredAt")
        .populate("user", "name")
        .populate("agent", "name")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      CheckerOrder.countDocuments(filter),
      CheckerOrder.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);

    return NextResponse.json({
      orders,
      page,
      total,
      hasMore: page * PAGE_SIZE < total,
      counts: Object.fromEntries(counts.map((c) => [c._id, c.count])),
    });
  } catch (error) {
    console.error("Error fetching checker orders:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
