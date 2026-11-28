export const DATABASE_CODES = [
  "database_config",
  "database_auth",
  "database_unreachable",
  "database_schema",
  "database_error",
] as const;

export type DatabaseErrorCode = (typeof DATABASE_CODES)[number];

export type ClassifiedDatabaseError = {
  code: DatabaseErrorCode;
  message: string;
  sqlstate: string | null;
  log: string;
  database: boolean;
};

const MESSAGES: Record<DatabaseErrorCode, string> = {
  database_config: "Download records are not configured. Please try again shortly.",
  database_auth: "Download records could not be opened. Please try again shortly.",
  database_unreachable: "Download records are unavailable. Please try again shortly.",
  database_schema: "Download records need a repair. Please try again shortly.",
  database_error: "Download records are unavailable. Please try again shortly.",
};

const SQLSTATE = /^[0-9A-Z]{5}$/;

function walk(error: unknown, seen = new Set<unknown>()): unknown[] {
  if (!error || typeof error !== "object" && typeof error !== "string") return [];
  if (typeof error === "object") {
    if (seen.has(error)) return [];
    seen.add(error);
  }
  const next: unknown[] = [error];
  if (error && typeof error === "object") {
    const cause = "cause" in error ? error.cause : undefined;
    const source = "sourceError" in error ? (error as { sourceError?: unknown }).sourceError : undefined;
    next.push(...walk(cause, seen), ...walk(source, seen));
  }
  return next;
}

function textOf(error: unknown) {
  if (typeof error === "string") return error;
  if (!error || typeof error !== "object") return "";
  const parts = [error instanceof Error ? error.message : "", error instanceof Error ? error.name : ""];
  for (const key of ["code", "severity", "detail", "hint", "routine"] as const) {
    const value = (error as Record<string, unknown>)[key];
    if (typeof value === "string") parts.push(value);
  }
  return parts.filter(Boolean).join(" ");
}

export function redactDatabaseText(value: string) {
  return value
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, "postgres://redacted")
    .replace(/[?&](?:password|pwd|secret|token)=[^&\s'"]+/gi, "")
    .replace(/:[^/@\s]{4,}@/g, ":redacted@")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "redacted@host");
}

function sqlstateOf(error: unknown) {
  for (const item of walk(error)) {
    if (!item || typeof item !== "object") continue;
    const code = (item as { code?: unknown }).code;
    if (typeof code === "string" && SQLSTATE.test(code)) return code;
  }
  return null;
}

export function classifyDatabaseError(error: unknown): ClassifiedDatabaseError {
  const sqlstate = sqlstateOf(error);
  const text = redactDatabaseText(walk(error).map(textOf).join(" ").toLowerCase());
  let code: DatabaseErrorCode = "database_error";
  if (!process.env.DATABASE_URL?.trim() || /database_url is not set/.test(text)) code = "database_config";
  else if (
    sqlstate === "28P01" ||
    sqlstate === "28000" ||
    sqlstate === "42501" ||
    sqlstate === "3D000" ||
    /password authentication failed|authentication failed|permission denied|tenant or user not found|project not found|invalid credentials|role .* does not exist/.test(text)
  ) {
    code = sqlstate === "3D000" || /database .* does not exist|project not found/.test(text) ? "database_config" : "database_auth";
  } else if (
    sqlstate === "3F000" ||
    sqlstate === "42P01" ||
    sqlstate === "42703" ||
    /undefined table|undefined column|invalid schema|does not exist|relation .* does not exist/.test(text)
  ) {
    code = "database_schema";
  } else if (
    sqlstate?.startsWith("08") ||
    sqlstate === "57P01" ||
    sqlstate === "57P03" ||
    /enotfound|econnrefused|econnreset|etimedout|und_err_connect_timeout|fetch failed|can't reach database|cannot connect|connection refused|connect timeout|socket hang up|network|compute is not active|endpoint is disabled|endpoint has been disabled|currently unavailable|compute endpoint|http status 402|exceeded the quota|upgrade your plan/.test(text)
  ) {
    code = "database_unreachable";
  }

  const log = redactDatabaseText(
    [sqlstate, error instanceof Error ? error.name : "", error instanceof Error ? error.message : typeof error === "string" ? error : ""]
      .filter(Boolean)
      .join(" "),
  );
  const database = code !== "database_error" || !!sqlstate || /database|postgres|neon|connection|timeout|fetch failed/.test(text);
  return { code, message: MESSAGES[code], sqlstate, log: log || code, database };
}

export function publicStatusFromDatabaseError(error: unknown) {
  const classified = classifyDatabaseError(error);
  return {
    workerConnected: false as const,
    accepting: false as const,
    processing: false as const,
    notice: classified.code,
    message: classified.message,
    running: null,
    waiting: null,
  };
}

export function reportDatabaseError(error: unknown) {
  const classified = classifyDatabaseError(error);
  console.error("Fetch database request failed", classified.code, classified.sqlstate ?? "", classified.log);
  return classified;
}
