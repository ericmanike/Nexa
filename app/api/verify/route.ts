import { NextResponse, NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const phone =
      body.phone ||
      body.phoneNumber ||
      (Array.isArray(body.phones) ? body.phones[0] : null);

    if (!phone) {
      return NextResponse.json(
        { message: "phone number is required", result: null },
        { status: 400 }
      );
    }

    const apiKey =
      
      process.env.INSTANTDATA_API_KEY ||
      req.headers.get("x-api-key");

    if (!apiKey) {
      return NextResponse.json(
        {
          message:
            "InstantData API key is not configured. Please set INSTANTDATA in your .env.local file.",
          result: null,
        },
        { status: 500 }
      );
    }

    const res = await fetch("https://instantdatagh.com/api.php/verify/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        phones: Array.isArray(body.phones) ? body.phones : [phone],
        phone: phone,
      }),
    });

    let result: any = null;
    const contentType = res.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      result = await res.json();
    } else {
      const text = await res.text();
      try {
        result = JSON.parse(text);
        result = result.data.approved
     
      } catch {
        result = text;
      }
    }

      result = result.data.approved

         console.log(result)

    const verified = result.indexOf(phone) !== -1

    return NextResponse.json(
      { message: "Verification successful", verified:verified  },
      { status: res.status }
    );
  } catch (error: any) {
    console.error("Verification error:", error);
    return NextResponse.json(
      {
        message: "Verification failed",
        error: error?.message || "An unexpected error occurred",
        result: null,
      },
      { status: 500 }
    );
  }
}
