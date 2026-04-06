import { NextRequest, NextResponse } from "next/server";

function getBackendBaseUrl() {
  return (
    process.env.BACKEND_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "");
}

async function forwardRequest(
  request: NextRequest,
  context: { params: { path: string[] } },
) {
  const path = context.params.path.join("/");
  const url = `${getBackendBaseUrl()}/api/${path}${request.nextUrl.search}`;
  const method = request.method;

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        "Content-Type": request.headers.get("content-type") ?? "application/json",
      },
      body: method === "GET" || method === "HEAD" ? undefined : await request.text(),
      cache: "no-store",
    });

    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: {
        "content-type": response.headers.get("content-type") ?? "application/json; charset=utf-8",
      },
    });
  } catch {
    return NextResponse.json(
      {
        detail:
          "לא הצלחנו להגיע ל-backend. ודא שהקונטיינר או שרת ה-API רצים לפני בדיקת ה-UI.",
      },
      { status: 503 },
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: { path: string[] } },
) {
  return forwardRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: { path: string[] } },
) {
  return forwardRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: { path: string[] } },
) {
  return forwardRequest(request, context);
}
