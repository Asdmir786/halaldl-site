import { queueWorkerWake } from "@/lib/fetch/wake-after";
import { NextResponse } from "next/server";
import { clientIp, grantClearance, grantDeviceHash, jsonError, readDeviceHash, readJsonObject, readSignedCookie, SESSION_COOKIE } from "@/lib/fetch/http";
import { confirmDownload, resolveDeviceHash } from "@/lib/fetch/service";
import { InputError } from "@/lib/fetch/policy";
import { ensureClearance } from "@/lib/fetch/turnstile";

export async function POST(request: Request) {
  let grant = false;
  try {
    const sessionId = await readSignedCookie(SESSION_COOKIE);
    if (!sessionId) return NextResponse.json({ error: "session", message: "Paste the link again." }, { status: 401 });
    const body = await readJsonObject(request);
    if (typeof body.jobId !== "string" || typeof body.formatId !== "string") throw new InputError("body", "Choose a download option.");
    const ip = clientIp(request);
    grant = await ensureClearance(body.token, ip);
    const deviceHash = resolveDeviceHash(body.deviceId, await readDeviceHash());
    const response = NextResponse.json(await confirmDownload(sessionId, body.jobId, body.formatId, queueWorkerWake, ip, deviceHash));
    if (deviceHash) grantDeviceHash(response, deviceHash);
    if (grant) grantClearance(response);
    return response;
  } catch (error) {
    const response = jsonError(error);
    if (grant) grantClearance(response);
    return response;
  }
}
