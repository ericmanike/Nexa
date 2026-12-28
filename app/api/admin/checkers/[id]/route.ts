import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongoose";
import ResultChecker from "@/models/ResultChecker";

async function isAdmin() {
  const session = await getServerSession(authOptions);
  return (session?.user as { role?: string } | undefined)?.role === "admin";
}

// PATCH /api/admin/checkers/[id] - Update name, price or status (Admin only)
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Checker not found" }, { status: 404 });
    }

    const body = await req.json();
    // Only these fields can be changed; the checker type is fixed once created
    const update: { name?: string; price?: number; isActive?: boolean } = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim()) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
      }
      update.name = body.name.trim();
    }
    if (body.price !== undefined) {
      const priceNum = Number(body.price);
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        return NextResponse.json({ error: "Enter a valid price" }, { status: 400 });
      }
      update.price = priceNum;
    }
    if (body.isActive !== undefined) {
      update.isActive = Boolean(body.isActive);
    }

    await dbConnect();
    const checker = await ResultChecker.findByIdAndUpdate(id, update, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!checker) {
      return NextResponse.json({ error: "Checker not found" }, { status: 404 });
    }
    return NextResponse.json(checker);
  } catch (error) {
    console.error("Error updating checker:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// DELETE /api/admin/checkers/[id] - Remove a checker (Admin only)
// Past CheckerOrders keep their own copy of the type, name and price.
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Checker not found" }, { status: 404 });
    }

    await dbConnect();
    const deleted = await ResultChecker.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Checker not found" }, { status: 404 });
    }
    return NextResponse.json({ message: "Checker deleted successfully" });
  } catch (error) {
    console.error("Error deleting checker:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
