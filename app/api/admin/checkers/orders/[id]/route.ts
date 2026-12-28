import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import CheckerOrder from "@/models/CheckerOrder";
import SystemLog from "@/models/SystemLog";

// GET /api/admin/checkers/orders/:id - One order's PINs, so an admin can resend them (Admin only)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    const admin = session?.user as { id?: string; role?: string } | undefined;
    if (admin?.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    await dbConnect();
    const order = await CheckerOrder.findById(id).select("+vouchers transaction_id status");
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Keep a record of who looked at PINs
    await SystemLog.create({
      level: "info",
      category: "order",
      message: `Admin viewed PINs for checker order ${order.transaction_id}`,
      meta: { orderId: order._id, adminId: admin.id },
    });

    return NextResponse.json({ status: order.status, vouchers: order.vouchers });
  } catch (error) {
    console.error("Error fetching checker order PINs:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
