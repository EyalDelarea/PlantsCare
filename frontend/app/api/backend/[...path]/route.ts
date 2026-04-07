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
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: pathSegments } = await context.params;
  const path = pathSegments.join("/");
  const url = `${getBackendBaseUrl()}/api/${path}${request.nextUrl.search}`;
  const method = request.method;
  const headers = new Headers();
  const accept = request.headers.get("accept");
  const authorization = request.headers.get("authorization");
  const contentType = request.headers.get("content-type");
  const cookie = request.headers.get("cookie");

  if (accept) headers.set("accept", accept);
  if (authorization) headers.set("authorization", authorization);
  if (contentType) headers.set("content-type", contentType);
  if (cookie) headers.set("cookie", cookie);

  try {
    const requestBody =
      method === "GET" || method === "HEAD"
        ? undefined
        : Buffer.from(await request.arrayBuffer());
    const response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      cache: "no-store",
    });

    const payload = await response.arrayBuffer();
    const responseHeaders = new Headers();
    const responseContentType = response.headers.get("content-type");
    const responseDisposition = response.headers.get("content-disposition");
    const responseCacheControl = response.headers.get("cache-control");

    if (responseContentType) responseHeaders.set("content-type", responseContentType);
    if (responseDisposition) responseHeaders.set("content-disposition", responseDisposition);
    if (responseCacheControl) responseHeaders.set("cache-control", responseCacheControl);

    return new NextResponse(payload, {
      status: response.status,
      headers: responseHeaders,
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
  context: { params: Promise<{ path: string[] }> },
) {
  return forwardRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return forwardRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return forwardRequest(request, context);
}
