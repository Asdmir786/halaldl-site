import { NextResponse } from "next/server";
import { clientIp, hasClearance, jsonError, readDeviceHash, readSignedCookie, SESSION_COOKIE } from "@/lib/fetch/http";
import { browserStatus, sessionJobId } from "@/lib/fetch/service";

export async function GET(request: Request) {
  try {
    const sessionId = await readSignedCookie(SESSION_COOKIE);
    let ip: string | null = null;
    try {
      ip = clientIp(request);
    } catch {
      ip = null;
    }
    const deviceHash = await readDeviceHash();
    const [status, cleared] = await Promise.all([
      browserStatus(sessionId, ip, deviceHash),
      hasClearance(),
    ]);
    return NextResponse.json({ ...status, cleared, jobId: await sessionJobId(sessionId) });
  } catch (error) {
    return jsonError(error);
  }
}
