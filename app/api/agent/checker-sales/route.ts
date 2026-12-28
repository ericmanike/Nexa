import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import CheckerOrder from "@/models/CheckerOrder";

const PAGE_SIZE = 20;

// GET /api/agent/checker-sales?page=1 - Results checker sales made through this agent's store
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as { id?: string; role?: string } | undefined;
    if (!sessionUser?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (sessionUser.role !== "agent" && sessionUser.role !== "admin") {
      return NextResponse.json({ error: "Access denied. Agent role required." }, { status: 403 });
    }

    const page = Math.max(1, parseInt(new URL(req.url).searchParams.get("page") || "1", 10) || 1);

    await dbConnect();
    const agentId = new mongoose.Types.ObjectId(sessionUser.id);

    const [orders, total, summary] = await Promise.all([
      CheckerOrder.find({ agent: agentId })
        // PINs (vouchers) stay hidden: select:false on the model
        .select("checkerType checkerName price quantity agentProfit phoneNumber transaction_id status createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      CheckerOrder.countDocuments({ agent: agentId }),
      CheckerOrder.aggregate([
        { $match: { agent: agentId, status: "delivered" } },
        {
          $group: {
            _id: null,
            sales: { $sum: 1 },
            vouchers: { $sum: "$quantity" },
            revenue: { $sum: "$price" },
            profit: { $sum: { $ifNull: ["$agentProfit", 0] } },
          },
        },
      ]),
    ]);

    return NextResponse.json({
      orders,
      page,
      hasMore: page * PAGE_SIZE < total,
      summary: summary[0]
        ? { sales: summary[0].sales, vouchers: summary[0].vouchers, revenue: summary[0].revenue, profit: summary[0].profit }
        : { sales: 0, vouchers: 0, revenue: 0, profit: 0 },
    });
  } catch (error) {
    console.error("Error fetching agent checker sales:", error);
    return NextResponse.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
