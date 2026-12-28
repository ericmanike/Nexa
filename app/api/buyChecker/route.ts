import { NextResponse } from "next/server";
import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import User from "@/models/User";
import ResultChecker from "@/models/ResultChecker";
import CheckerOrder from "@/models/CheckerOrder";
import Transaction from "@/models/Transaction";
import SystemLog from "@/models/SystemLog";
import { fulfilCheckerOrder } from "@/lib/checkerService";
import { validateBody, buyCheckerSchema } from "@/lib/schemas";
import { buyDataRateLimit } from "@/lib/ratelimit";

// POST /api/buyChecker - Buy results checkers with wallet balance (logged-in users)
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const { success } = await buyDataRateLimit.limit(`buyChecker:user:${userId}`);
      if (!success) {
        return NextResponse.json({ error: "Too many attempts. Please try again in a few minutes." }, { status: 429 });
      }
    } catch (rateErr) {
      console.warn("Rate limit check warning:", rateErr);
    }

    const validation = await validateBody(req, buyCheckerSchema);
    if (!validation.success) return validation.response;
    const { checkerId, quantity, phoneNumber } = validation.data;

    await dbConnect();

    const checker = await ResultChecker.findOne({ _id: checkerId, isActive: true });
    if (!checker) {
      return NextResponse.json({ error: "This checker is not available" }, { status: 404 });
    }

    const total = Math.round(checker.price * quantity * 100) / 100;

    // Deduct balance atomically to prevent double spending
    const updatedUser = await User.findOneAndUpdate(
      { _id: userId, walletBalance: { $gte: total } },
      { $inc: { walletBalance: -total } },
      { returnDocument: "after" }
    );
    if (!updatedUser) {
      return NextResponse.json({ error: "Insufficient wallet balance" }, { status: 400 });
    }

    const reference = `CHK-${crypto.randomUUID()}`;

    const transaction = await Transaction.create({
      user: userId,
      transactionType: "debit",
      type: "purchase",
      amount: total,
      reference,
      description: `Bought ${quantity} × ${checker.type} results checker`,
      status: "success",
    });

    const order = await CheckerOrder.create({
      user: userId,
      checker: checker._id,
      checkerType: checker.type,
      checkerName: checker.name,
      price: total,
      quantity,
      phoneNumber,
      transaction_id: reference,
      payment_id: `wallet_${reference}`,
      status: "pending",
    });

    const result = await fulfilCheckerOrder(order);

    if (result.outcome === "failed") {
      // Provider definitely didn't charge us: give the money back
      const refunded = await User.findByIdAndUpdate(
        userId,
        { $inc: { walletBalance: total } },
        { returnDocument: "after" }
      );
      await Transaction.create({
        user: userId,
        transactionType: "credit",
        type: "topup",
        amount: total,
        reference: `${reference}-refund`,
        description: `Refund: ${checker.type} results checker could not be delivered`,
        status: "success",
      });
      order.status = "refunded";
      await order.save();

      return NextResponse.json(
        {
          error: `Couldn't get your checker: ${result.reason}. Your GH₵${total.toFixed(2)} has been refunded.`,
          walletBalance: refunded?.walletBalance ?? updatedUser.walletBalance + total,
        },
        { status: 502 }
      );
    }

    if (result.outcome === "unknown") {
      await SystemLog.create({
        level: "error",
        category: "order",
        message: `Checker order ${reference} needs manual review: ${result.reason}`,
        meta: { orderId: order._id, reference },
      });
      return NextResponse.json(
        {
          pending: true,
          message:
            "Your payment went through but the checker is taking longer than usual. We're checking it and will sort it out shortly.",
          reference,
          walletBalance: updatedUser.walletBalance,
          transaction,
        },
        { status: 202 }
      );
    }

    const delivered = await CheckerOrder.findById(order._id).select("+vouchers");
    return NextResponse.json(
      {
        success: true,
        reference,
        checkerType: checker.type,
        quantity,
        vouchers: delivered?.vouchers ?? [],
        walletBalance: updatedUser.walletBalance,
        transaction,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error processing checker purchase:", error);
    return NextResponse.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
