import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongoose";
import ResultChecker from "@/models/ResultChecker";

// GET /api/checkers - Public list of active results checkers (for buyers)
export async function GET() {
  try {
    await dbConnect();
    const checkers = await ResultChecker.find({ isActive: true })
      .select("type name price")
      .sort({ type: 1 })
      .lean();
    return NextResponse.json(checkers);
  } catch (error) {
    console.error("Error fetching checkers:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
