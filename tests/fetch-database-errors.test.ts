import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyDatabaseError,
  publicStatusFromDatabaseError,
  redactDatabaseText,
} from "../src/lib/fetch/database-errors.ts";

test("database failures become a named code instead of a generic connection miss", () => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgres://redacted.example/neondb";
  const restore = () => {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  };
  try {
  const unreachable = classifyDatabaseError(Object.assign(new Error("Can't reach database server at ep-example.neon.tech"), { code: "ENOTFOUND" }));
  assert.equal(unreachable.code, "database_unreachable");
  assert.equal(unreachable.database, true);
  assert.match(unreachable.message, /unavailable/);

  const auth = classifyDatabaseError(Object.assign(new Error("password authentication failed for user neon"), { code: "28P01" }));
  assert.equal(auth.code, "database_auth");
  assert.equal(auth.sqlstate, "28P01");

  const schema = classifyDatabaseError(Object.assign(new Error("relation \"halaldl_fetch.worker_status\" does not exist"), { code: "42P01" }));
  assert.equal(schema.code, "database_schema");

  const asleep = classifyDatabaseError(new Error("The compute endpoint is disabled"));
  assert.equal(asleep.code, "database_unreachable");

  const quota = classifyDatabaseError(new Error('Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits."}'));
  assert.equal(quota.code, "database_unreachable");

  delete process.env.DATABASE_URL;
  assert.equal(classifyDatabaseError(new Error("DATABASE_URL is not set.")).code, "database_config");
  process.env.DATABASE_URL = "postgres://redacted.example/neondb";

  const status = publicStatusFromDatabaseError(Object.assign(new Error("fetch failed"), { cause: { code: "ETIMEDOUT" } }));
  assert.equal(status.notice, "database_unreachable");
  assert.notEqual(status.notice, "connection");
  assert.equal(status.workerConnected, false);
  assert.equal(status.accepting, false);
  } finally {
    restore();
  }
});

test("connection strings and passwords never appear in the classified log", () => {
  const leaked = classifyDatabaseError(new Error("connect to postgres://halaldl:super-secret@ep-example.neon.tech/neondb failed"));
  assert.doesNotMatch(leaked.log, /super-secret/);
  assert.doesNotMatch(leaked.log, /postgres:\/\/halaldl:/);
  assert.equal(redactDatabaseText("postgres://user:hunter2@host/db"), "postgres://redacted");
});
