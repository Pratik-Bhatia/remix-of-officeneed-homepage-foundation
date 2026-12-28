import { test } from "node:test";
import assert from "node:assert/strict";
import { saveBusinessRegistrationRecord } from "./business-registration.functions";

const input = { companyName: "Acme", gstNumber: "27AAAAA0000A1Z5" };
function fakeClient({ failTimes = 0, prior = [] } = {}) {
  const rows = new Map(prior.map(r => [r.shopify_customer_id, r]));
  return { rows, from(table) {
    assert.equal(table, "business_account_requests", "intake may not read or create company records");
    return {
      select: () => ({ eq: (_key, id) => ({ maybeSingle: async () => ({ data: rows.get(id) ?? null, error: null }) }) }),
      upsert: async (row, options) => {
        assert.equal(options.onConflict, "shopify_customer_id");
        if (failTimes-- > 0) return { error: { message: "save failed" } };
        rows.set(row.shopify_customer_id, { ...rows.get(row.shopify_customer_id), ...row });
        return { error: null };
      },
      update: (patch) => ({ eq: async (_key, id) => { rows.set(id, { ...rows.get(id), ...patch }); return { error: null }; } }),
    };
  } };
}

test("a new business application stays pending and unlinked, without creating any company", async () => {
  const client = fakeClient();
  assert.deepEqual(await saveBusinessRegistrationRecord(input, "customer-1", client), { ok: true, status: "pending" });
  const row = client.rows.get("customer-1");
  assert.equal(row.status, "pending");
  assert.equal(row.b2b_company_id, undefined);
  assert.equal(row.reviewed_by, null);
});

test("two customers using the same GST have independent applications, with no inherited company association", async () => {
  const client = fakeClient();
  await saveBusinessRegistrationRecord(input, "customer-1", client);
  await saveBusinessRegistrationRecord({ ...input, companyName: "Another applicant" }, "customer-2", client);
  assert.equal(client.rows.size, 2);
  assert.equal(client.rows.get("customer-1").company_name, "Acme");
  assert.equal(client.rows.get("customer-2").b2b_company_id, undefined);
});

test("a customer's pre-existing staff association is not altered by intake", async () => {
  const client = fakeClient({ prior: [{ shopify_customer_id: "customer-1", b2b_company_id: "staff-linked" }] });
  await saveBusinessRegistrationRecord(input, "customer-1", client);
  assert.equal(client.rows.get("customer-1").b2b_company_id, "staff-linked");
});

test("database failure is reported, retry creates one application and notifies only after save", async () => {
  const client = fakeClient({ failTimes: 1 });
  let notifications = 0;
  const notify = async () => { notifications++; return true; };
  await assert.rejects(saveBusinessRegistrationRecord(input, "customer-1", client, notify), /save failed/);
  assert.equal(notifications, 0);
  await saveBusinessRegistrationRecord(input, "customer-1", client, notify);
  await saveBusinessRegistrationRecord(input, "customer-1", client, notify);
  assert.equal(notifications, 1);
  assert.equal(client.rows.size, 1);
  assert.ok(client.rows.get("customer-1").staff_notified_at);
});

test("notification failure preserves the application and allows notification retry", async () => {
  const client = fakeClient();
  await saveBusinessRegistrationRecord(input, "customer-1", client, async () => { throw new Error("provider unavailable"); });
  assert.equal(client.rows.get("customer-1").status, "pending");
  assert.equal(client.rows.get("customer-1").staff_notified_at, undefined);
  await saveBusinessRegistrationRecord(input, "customer-1", client, async () => true);
  assert.ok(client.rows.get("customer-1").staff_notified_at);
});

test("address and contact details are saved only on the customer's application", async () => {
  const client = fakeClient();
  await saveBusinessRegistrationRecord({ ...input, phone: "+919999999999", contactName: "Jane", address: { addressLine1: "1 Road", city: "Mumbai", state: "MH", pin: "400001", country: "India" } }, "customer-1", client);
  assert.equal(client.rows.get("customer-1").address_line1, "1 Road");
  assert.equal(client.rows.get("customer-1").phone, "+919999999999");
});
