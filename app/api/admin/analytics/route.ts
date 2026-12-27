import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import Order from "@/models/Order";

type Period = "daily" | "weekly" | "monthly";

const DAY = 86400000;

// All bucketing is done in UTC (GMT), which is also Ghana's local time.
function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
function startOfWeek(d: Date) {
  // Weeks start on Monday
  const day = startOfDay(d);
  const offset = (day.getUTCDay() + 6) % 7;
  return new Date(day.getTime() - offset * DAY);
}
function startOfMonth(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
function addMonths(d: Date, n: number) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
}
function dayKey(d: Date) {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}
function monthKey(d: Date) {
  return d.toISOString().slice(0, 7); // YYYY-MM
}

/** Returns the start of the range and the ordered list of bucket keys. */
function buildBuckets(period: Period, now: Date) {
  const keys: string[] = [];
  if (period === "daily") {
    const today = startOfDay(now);
    const start = new Date(today.getTime() - 29 * DAY);
    for (let i = 0; i < 30; i++) keys.push(dayKey(new Date(start.getTime() + i * DAY)));
    return { start, keys };
  }
  if (period === "weekly") {
    const thisWeek = startOfWeek(now);
    const start = new Date(thisWeek.getTime() - 11 * 7 * DAY);
    for (let i = 0; i < 12; i++) keys.push(dayKey(new Date(start.getTime() + i * 7 * DAY)));
    return { start, keys };
  }
  const start = addMonths(startOfMonth(now), -11);
  for (let i = 0; i < 12; i++) keys.push(monthKey(addMonths(start, i)));
  return { start, keys };
}

/** Mongo expression giving the bucket key (string) for an order's createdAt. */
function bucketExpr(period: Period) {
  if (period === "monthly") {
    return { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "UTC" } };
  }
  if (period === "weekly") {
    return {
      $dateToString: {
        format: "%Y-%m-%d",
        date: { $dateTrunc: { date: "$createdAt", unit: "week", startOfWeek: "monday", timezone: "UTC" } },
        timezone: "UTC",
      },
    };
  }
  return { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } };
}

const isDelivered = { $eq: ["$status", "delivered"] };

// Summary stat for orders created on/after `from`
function statFacet(from: Date) {
  return [
    { $match: { createdAt: { $gte: from } } },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        delivered: { $sum: { $cond: [isDelivered, 1, 0] } },
        revenue: { $sum: { $cond: [isDelivered, "$price", 0] } },
      },
    },
  ];
}

// GET /api/admin/analytics?period=daily|weekly|monthly  (Admin only)
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as { role?: string }).role !== "admin") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const param = new URL(req.url).searchParams.get("period");
    const period: Period = param === "weekly" || param === "monthly" ? param : "daily";

    await dbConnect();

    const now = new Date();
    const { start, keys } = buildBuckets(period, now);
    const today = startOfDay(now);
    const week = startOfWeek(now);
    const month = startOfMonth(now);
    // One query covers both the chart range and the summary tiles
    const earliest = new Date(Math.min(start.getTime(), month.getTime(), week.getTime()));

    const [result] = await Order.aggregate([
      { $match: { createdAt: { $gte: earliest } } },
      {
        $facet: {
          rows: [
            { $match: { createdAt: { $gte: start } } },
            {
              $group: {
                _id: bucketExpr(period),
                orders: { $sum: 1 },
                delivered: { $sum: { $cond: [isDelivered, 1, 0] } },
                failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                revenue: { $sum: { $cond: [isDelivered, "$price", 0] } },
              },
            },
          ],
          networks: [
            { $match: { createdAt: { $gte: start }, status: "delivered" } },
            { $group: { _id: "$network", revenue: { $sum: "$price" }, orders: { $sum: 1 } } },
            { $sort: { revenue: -1 } },
          ],
          today: statFacet(today),
          week: statFacet(week),
          month: statFacet(month),
        },
      },
    ]);

    // Fill gaps so every day/week/month in the range has a row
    const byKey = new Map<string, { orders: number; delivered: number; failed: number; revenue: number }>(
      result.rows.map((r: { _id: string; orders: number; delivered: number; failed: number; revenue: number }) => [
        r._id,
        r,
      ])
    );
    const rows = keys.map((key) => {
      const r = byKey.get(key);
      return {
        key,
        revenue: r?.revenue ?? 0,
        orders: r?.orders ?? 0,
        delivered: r?.delivered ?? 0,
        failed: r?.failed ?? 0,
      };
    });

    const toStat = (f: { orders: number; delivered: number; revenue: number }[]) => ({
      revenue: f[0]?.revenue ?? 0,
      orders: f[0]?.orders ?? 0,
      delivered: f[0]?.delivered ?? 0,
    });

    return NextResponse.json({
      period,
      rows,
      networks: result.networks.map((n: { _id: string; revenue: number; orders: number }) => ({
        network: n._id || "Unknown",
        revenue: n.revenue,
        orders: n.orders,
      })),
      summary: {
        today: toStat(result.today),
        week: toStat(result.week),
        month: toStat(result.month),
      },
    });
  } catch (error) {
    console.error("Error fetching admin analytics:", error);
    return NextResponse.json({ message: "Failed to load analytics" }, { status: 500 });
  }
}
