import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as Record<string, unknown>;
    console.error(
      "[client-error]",
      JSON.stringify({
        ...payload,
        received_at: new Date().toISOString(),
      }),
    );

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[client-error] invalid payload", error);
    return NextResponse.json({ detail: "Invalid client error payload" }, { status: 400 });
  }
}
