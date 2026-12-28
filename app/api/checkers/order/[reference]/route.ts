import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongoose";
import CheckerOrder from "@/models/CheckerOrder";

// Checker references are "CHK-" + a random UUID, so they can't be guessed.
const REFERENCE_PATTERN = /^CHK-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/checkers/order/[reference] - Status (and PINs once delivered) for a checker order
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await params;
    if (!REFERENCE_PATTERN.test(reference)) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    await dbConnect();
    const order = await CheckerOrder.findOne({ payment_id: reference }).select("+vouchers");

    // The webhook may not have arrived yet
    if (!order) {
      return NextResponse.json({ status: "awaiting_payment" });
    }

    return NextResponse.json({
      status: order.status,
      checkerType: order.checkerType,
      quantity: order.quantity,
      vouchers: order.status === "delivered" ? order.vouchers : [],
    });
  } catch (error) {
    console.error("Error fetching checker order:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
