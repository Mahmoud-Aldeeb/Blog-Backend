import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import * as subscriberRepository from "../repositories/subscriberRepository";
import * as sendEmailModule from "../utils/sendEmail";
import { objectId, stub } from "./helpers/stubs";
import { call, startTestServer, type TestServer } from "./helpers/testApp";

/**
 * Subscribing, confirming and leaving the list. The one rule that matters
 * most here: opening the link in an email must never change anything, because
 * mail scanners and link previews open it before a person does.
 */
const address = "reader@example.com";
const liveToken = "live-unsubscribe-token";

const row = (overrides: Record<string, unknown> = {}) => ({
  _id: objectId("31"),
  email: address,
  status: "confirmed",
  unsubscribeToken: liveToken,
  confirmToken: null,
  confirmSentAt: null,
  createdAt: new Date(),
  confirmedAt: new Date(),
  unsubscribedAt: null,
  ...overrides,
});

let server: TestServer;
before(async () => {
  server = await startTestServer();
});
after(async () => {
  await server.close();
});

test("opening the unsubscribe link reads the state and changes nothing", async () => {
  let updates = 0;
  stub(subscriberRepository, "findByUnsubscribeToken", async () => row());
  stub(subscriberRepository, "update", async () => {
    updates += 1;
    return row({ status: "unsubscribed" });
  });

  const result = await call(server.baseUrl, `/api/newsletter/unsubscribe/${liveToken}`);

  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { status: "confirm" });
  assert.equal(updates, 0, "a bare GET must not change the subscriber");
  assert.ok(!JSON.stringify(result.body).includes(address), "the answer carries no address");
});

test("confirming the unsubscribe takes the address off the list", async () => {
  const updates: Record<string, unknown>[] = [];
  stub(subscriberRepository, "findByUnsubscribeToken", async () => row());
  stub(subscriberRepository, "update", async (_id: unknown, fields: Record<string, unknown>) => {
    updates.push(fields);
    return row({ status: "unsubscribed", unsubscribedAt: new Date() });
  });

  const result = await call(server.baseUrl, `/api/newsletter/unsubscribe/${liveToken}`, {
    method: "POST",
  });

  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { status: "unsubscribed" });
  assert.equal(updates.length, 1);
  assert.equal(updates[0].status, "unsubscribed");
  assert.ok(updates[0].unsubscribedAt instanceof Date);
  assert.equal(updates[0].confirmToken, null);
  assert.ok(!JSON.stringify(result.body).includes(address), "the answer carries no address");
});

test("confirming twice changes nothing the second time", async () => {
  let updates = 0;
  stub(subscriberRepository, "findByUnsubscribeToken", async () => row({ status: "unsubscribed" }));
  stub(subscriberRepository, "update", async () => {
    updates += 1;
    return row({ status: "unsubscribed" });
  });

  const result = await call(server.baseUrl, `/api/newsletter/unsubscribe/${liveToken}`, {
    method: "POST",
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { status: "unsubscribed" });
  assert.equal(updates, 0);
});

test("a link that means nothing is reported as unknown, on both methods", async () => {
  stub(subscriberRepository, "findByUnsubscribeToken", async () => null);

  const read = await call(server.baseUrl, "/api/newsletter/unsubscribe/not-a-token");
  assert.equal(read.status, 200);
  assert.deepEqual(read.body, { status: "unknown" });

  const wrote = await call(server.baseUrl, "/api/newsletter/unsubscribe/not-a-token", {
    method: "POST",
  });
  assert.equal(wrote.status, 200);
  assert.deepEqual(wrote.body, { status: "unknown" });
});

test("subscribing with an address that does not validate is refused", async () => {
  const result = await call(server.baseUrl, "/api/newsletter/subscribe", {
    method: "POST",
    body: { email: "not-an-address" },
  });
  assert.equal(result.status, 400);
});

test("a new address gets a confirmation link and the same answer as everyone", async () => {
  const created: Record<string, unknown>[] = [];
  const sent: string[] = [];

  stub(subscriberRepository, "findByEmail", async () => null);
  stub(subscriberRepository, "create", async (data: Record<string, unknown>) => {
    created.push(data);
    return row({ ...data, status: "pending" });
  });
  stub(sendEmailModule, "default", async (to: string) => {
    sent.push(to);
  });

  const result = await call(server.baseUrl, "/api/newsletter/subscribe", {
    method: "POST",
    body: { email: " New.Reader@Example.com " },
  });

  assert.equal(result.status, 202);
  assert.match(String(result.body.message), /Check your inbox/);
  assert.equal(created.length, 1);
  assert.equal(created[0].email, "new.reader@example.com");
  assert.equal(typeof created[0].unsubscribeToken, "string");
  assert.equal(typeof created[0].confirmToken, "string");
  assert.deepEqual(sent, ["new.reader@example.com"]);
});

test("an address already on the list is not mailed again", async () => {
  let created = 0;
  let sent = 0;
  stub(subscriberRepository, "findByEmail", async () => row());
  stub(subscriberRepository, "create", async () => {
    created += 1;
    return row();
  });
  stub(sendEmailModule, "default", async () => {
    sent += 1;
  });

  const result = await call(server.baseUrl, "/api/newsletter/subscribe", {
    method: "POST",
    body: { email: address },
  });
  assert.equal(result.status, 202);
  assert.equal(created, 0);
  assert.equal(sent, 0);
});

test("confirming a subscription needs a link that is still fresh", async () => {
  const fresh = new Date(Date.now() - 60 * 1000);
  stub(subscriberRepository, "findByConfirmToken", async () => row({ status: "pending", confirmSentAt: fresh }));
  stub(subscriberRepository, "update", async () => row());

  const ok = await call(server.baseUrl, "/api/newsletter/confirm/good-token");
  assert.equal(ok.status, 200);
  assert.equal(ok.body.status, "confirmed");

  stub(subscriberRepository, "findByConfirmToken", async () =>
    row({ status: "pending", confirmSentAt: new Date(Date.now() - 25 * 60 * 60 * 1000) })
  );
  const stale = await call(server.baseUrl, "/api/newsletter/confirm/stale-token");
  assert.equal(stale.status, 400);
  assert.match(String(stale.body.message), /expired/);
});
