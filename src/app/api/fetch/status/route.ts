import { NextResponse } from "next/server";
import { hasClearance, jsonError, readSignedCookie, SESSION_COOKIE } from "@/lib/fetch/http";
import { browserStatus, sessionJobId } from "@/lib/fetch/service";

export async function GET() {
  try {
    const sessionId = await readSignedCookie(SESSION_COOKIE);
    const [status, cleared] = await Promise.all([
      browserStatus(sessionId),
      hasClearance(),
    ]);
    return NextResponse.json({ ...status, cleared, jobId: await sessionJobId(sessionId) });
  } catch (error) {
    return jsonError(error);
  }
}
