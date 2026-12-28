import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import ResultChecker, { RESULT_CHECKER_TYPES } from "@/models/ResultChecker";

async function isAdmin() {
  const session = await getServerSession(authOptions);
  return (session?.user as { role?: string } | undefined)?.role === "admin";
}

// GET /api/admin/checkers - List all results checkers (Admin only)
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await dbConnect();
    const checkers = await ResultChecker.find({}).sort({ type: 1 });
    return NextResponse.json(checkers);
  } catch (error) {
    console.error("Error fetching checkers:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// POST /api/admin/checkers - Add a results checker (Admin only)
export async function POST(req: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { type, name, price, isActive } = await req.json();
    const priceNum = Number(price);

    if (!RESULT_CHECKER_TYPES.includes(type)) {
      return NextResponse.json({ error: "Choose a valid checker type" }, { status: 400 });
    }
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      return NextResponse.json({ error: "Enter a valid price" }, { status: 400 });
    }

    await dbConnect();

    if (await ResultChecker.exists({ type })) {
      return NextResponse.json(
        { error: `A ${type} checker already exists. Edit it instead.` },
        { status: 409 }
      );
    }

    const checker = await ResultChecker.create({
      type,
      name: name.trim(),
      price: priceNum,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return NextResponse.json(checker, { status: 201 });
  } catch (error) {
    console.error("Error creating checker:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
