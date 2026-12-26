import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export async function database() {
  const db = new PGlite();
  await db.exec(await readFile("supabase/tests/bootstrap.sql", "utf8"));
  for (const f of (await readdir("supabase/migrations")).sort())
    if (f.endsWith(".sql"))
      await db.exec(await readFile("supabase/migrations/" + f, "utf8"));
  return db;
}
export async function workflows(db) {
  let checks = 0;
  const ok = (value, label) => {
    assert.ok(value, label);
    checks++;
    console.log("PASS " + label);
  };
  const ids = {};
  for (const role of [
    "super_admin",
    "admin",
    "booking_staff",
    "accounts_staff",
    "visa_staff",
    "customer",
    "other",
  ]) {
    const id = randomUUID();
    ids[role] = id;
    await db.query(
      "insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)",
      [
        id,
        role + "@example.test",
        JSON.stringify({ full_name: role + " User", role: "super_admin" }),
      ],
    );
    if (!["customer", "other"].includes(role))
      await db.query("update public.profiles set role=$1 where id=$2", [
        role,
        id,
      ]);
  }
  const as = async (role, sql, args = []) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      ids[role] || "",
    ]);
    await db.exec("set role " + (role === "anon" ? "anon" : "authenticated"));
    try {
      return await db.query(sql, args);
    } finally {
      await db.exec("reset role");
    }
  };
  const rpc = (role, action, data, nonce = randomUUID()) =>
    as(role, "select public.agency_command($1,$2,$3) result", [
      action,
      JSON.stringify(data),
      nonce,
    ]).then((x) => x.rows[0].result);
  const denied = async (fn, label) => {
    await assert.rejects(fn);
    ok(true, label);
  };
  const q = async (sql, args = []) => (await db.query(sql, args)).rows;
  const cid = (
    await q("select id from customers where user_id=$1", [ids.customer])
  )[0].id;
  const service = (
    await q("select id from services where category='flight'")
  )[0].id;
  const today = new Date().toISOString().slice(0, 10),
    dep = new Date(Date.now() + 7 * 86400000).toISOString();
  ok(
    (await as("customer", "select role from profiles where id=auth.uid()"))
      .rows[0].role === "customer",
    "Registration metadata cannot grant staff role",
  );
  await denied(
    () =>
      as(
        "customer",
        "update profiles set role='super_admin' where id=auth.uid()",
      ),
    "Direct role escalation denied",
  );
  const create = (role) =>
    rpc(role, "booking_create", {
      service_id: service,
      origin: "Peshawar",
      destination: "Dubai",
      departure_at: dep,
      travelers: [{ full_name: "Test Traveler", nationality: "Pakistan" }],
    });
  const b = (await create("customer")).id;
  ok(!!b, "Customer booking persisted");
  await denied(
    () => as("other", "select booking_detail($1)", [b]),
    "Cross-customer booking RPC denied",
  );
  ok(
    (await as("other", "select * from bookings where id=$1", [b])).rows
      .length === 0,
    "Cross-customer table access denied",
  );
  await denied(
    () =>
      rpc("customer", "booking_update", {
        booking_id: b,
        status: "confirmed",
        base_amount: 1200000,
        discount: 200000,
        departure_at: dep,
      }),
    "Customer cannot set financial values",
  );
  await rpc("booking_staff", "booking_update", {
    booking_id: b,
    status: "confirmed",
    base_amount: 1200000,
    discount: 200000,
    departure_at: dep,
    due_date: today,
  });
  let detail = (await as("customer", "select booking_detail($1) result", [b]))
    .rows[0].result;
  ok(
    detail.booking.total === 1000000 && !!detail.booking.invoice_number,
    "Discount and unique invoice created",
  );
  const nonce = randomUUID();
  const payData = {
    booking_id: b,
    amount: 400000,
    method: "cash",
    paid_at: today,
  };
  const payment = await rpc("accounts_staff", "payment_create", payData, nonce);
  await rpc("accounts_staff", "payment_create", payData, nonce);
  ok(
    (await q("select count(*)::int n from payments"))[0].n === 1,
    "Repeated payment request is idempotent",
  );
  await denied(
    () =>
      rpc(
        "accounts_staff",
        "payment_create",
        { ...payData, amount: 400001 },
        nonce,
      ),
    "Reused nonce with different data denied",
  );
  await denied(
    () => rpc("booking_staff", "payment_create", payData),
    "Booking staff cannot record payment",
  );
  await denied(
    () =>
      rpc("accounts_staff", "payment_create", { ...payData, amount: 700000 }),
    "Overpayment denied",
  );
  ok(
    (
      await as("customer", "select balance from booking_overview where id=$1", [
        b,
      ])
    ).rows[0].balance === 600000,
    "Partial payment balance correct",
  );
  await rpc("accounts_staff", "payment_create", {
    ...payData,
    amount: 600000,
    method: "bank_transfer",
    reference: "TEST-001",
  });
  ok(
    (
      await as("customer", "select balance from booking_overview where id=$1", [
        b,
      ])
    ).rows[0].balance === 0,
    "Full payment balance correct",
  );
  await denied(
    () =>
      rpc("booking_staff", "preparation_update", {
        booking_id: b,
        preparation: "printed",
      }),
    "Cannot mark printed without actual approved ticket",
  );
  const hash = "a".repeat(64);
  const doc = await rpc("booking_staff", "document_reserve", {
    booking_id: b,
    kind: "ticket",
    original_name: "ticket.pdf",
    mime: "application/pdf",
    size_bytes: 100,
    sha256: hash,
  });
  await as(
    "booking_staff",
    "insert into storage.objects(bucket_id,name) values('customer-documents',$1)",
    [doc.path],
  );
  await denied(
    () =>
      as(
        "other",
        "insert into storage.objects(bucket_id,name) values('customer-documents',$1)",
        [doc.path + "x"],
      ),
    "Unreserved private upload denied",
  );
  await denied(
    () =>
      as("customer", "select internal_finalize_document($1,$2,$3,100,$4)", [
        ids.booking_staff,
        doc.id,
        hash,
        "application/pdf",
      ]),
    "Privileged finalize unavailable to frontend",
  );
  await db.query("select internal_finalize_document($1,$2,$3,100,$4)", [
    ids.booking_staff,
    doc.id,
    hash,
    "application/pdf",
  ]);
  await rpc("booking_staff", "document_review", {
    id: doc.id,
    status: "approved",
  });
  await rpc("booking_staff", "preparation_update", {
    booking_id: b,
    preparation: "ready_to_print",
  });
  await rpc("booking_staff", "preparation_update", {
    booking_id: b,
    preparation: "printed",
  });
  ok(
    (await as("other", "select * from storage.objects")).rows.length === 0,
    "Private document access isolated",
  );
  await as("customer", "select reconcile_notifications()");
  ok(
    (
      await as(
        "customer",
        "select count(*)::int n from notifications where kind='travel' and resolved_at is null",
      )
    ).rows[0].n === 0,
    "Printed ticket resolves preparation alert",
  );
  await rpc("admin", "booking_cancel", {
    booking_id: b,
    cancellation_fee: 200000,
    reason: "Customer changed plans",
  });
  ok(
    (
      await as("customer", "select balance from booking_overview where id=$1", [
        b,
      ])
    ).rows[0].balance === -800000,
    "Cancellation creates customer credit",
  );
  const refund = await rpc("accounts_staff", "refund_create", {
    booking_id: b,
    amount: 800000,
    reason: "Cancellation refund",
  });
  await denied(
    () =>
      rpc("accounts_staff", "refund_create", {
        booking_id: b,
        amount: 1,
        reason: "Another refund",
      }),
    "Pending refund reserves available credit",
  );
  await denied(
    () =>
      rpc("accounts_staff", "refund_update", {
        booking_id: b,
        id: refund.id,
        status: "approved",
      }),
    "Refund approval restricted to administrator",
  );
  await rpc("admin", "refund_update", {
    booking_id: b,
    id: refund.id,
    status: "approved",
  });
  await rpc("accounts_staff", "refund_update", {
    booking_id: b,
    id: refund.id,
    status: "completed",
    method: "cash",
    paid_at: today,
  });
  ok(
    (
      await as("customer", "select balance from booking_overview where id=$1", [
        b,
      ])
    ).rows[0].balance === 0,
    "Completed refund clears customer credit",
  );
  await denied(
    () =>
      rpc("admin", "payment_reverse", {
        booking_id: b,
        id: payment.id,
        reason: "Correction reason",
      }),
    "Refund-supported payment cannot be reversed",
  );
  await rpc("accounts_staff", "expense_create", {
    booking_id: b,
    kind: "supplier_cost",
    category: "Airline",
    description: "Supplier charge",
    amount: 50000,
    method: "cash",
    paid_at: today,
  });
  await rpc("accounts_staff", "expense_create", {
    kind: "agency_expense",
    category: "Office",
    description: "Office expense",
    amount: 20000,
    method: "cash",
    paid_at: today,
  });
  const report = (
    await as("accounts_staff", "select finance_report($1) result", [
      JSON.stringify({ from: today, to: today }),
    ])
  ).rows[0].result;
  ok(
    report.net_profit === 130000,
    "Cash basis profit reconciles payments, refund and costs",
  );
  const statement = (
    await as("customer", "select account_statement($1) result", [cid])
  ).rows[0].result;
  ok(statement.closing === 0, "Account statement matches booking balance");
  await denied(
    () => as("other", "select account_statement($1)", [cid]),
    "Another customer cannot read statement",
  );
  const p = await rpc("admin", "package_save", {
    service_id: service,
    name: "Test Departure",
    destination: "Dubai",
    start_date: dep.slice(0, 10),
    end_date: dep.slice(0, 10),
    price: 100000,
    capacity: 1,
    published: true,
  });
  for (let i = 0; i < 2; i++) {
    const booked = await rpc("customer", "booking_create", {
      service_id: service,
      package_id: p.id,
      travelers: [{ full_name: "Test Passenger" }],
    });
    const bd = (
      await q("select departure_at from bookings where id=$1", [booked.id])
    )[0].departure_at;
    const cmd = () =>
      rpc("booking_staff", "booking_update", {
        booking_id: booked.id,
        status: "confirmed",
        base_amount: 100000,
        discount: 0,
        departure_at: bd,
      });
    if (i === 0) await cmd();
    else await denied(cmd, "Package capacity prevents overselling");
  }
  for (const [days, expected] of [
    [10, null],
    [7, "upcoming"],
    [4, "upcoming"],
    [3, "urgent"],
    [2, "urgent"],
    [1, "critical"],
    [0, "critical"],
    [-1, "overdue"],
  ]) {
    await db.query(
      "update bookings set departure_at=((now() at time zone 'Asia/Karachi')::date+$1::integer)::timestamp at time zone 'Asia/Karachi',return_date=null where package_id=$2 and invoice_number is not null",
      [days, p.id],
    );
    const row = (
      await as(
        "booking_staff",
        "select urgency from booking_overview where package_id=$1 and invoice_number is not null",
        [p.id],
      )
    ).rows[0];
    ok(row.urgency === expected, "Departure urgency " + days + " days");
  }
  await as("booking_staff", "select reconcile_notifications()");
  await as("booking_staff", "select reconcile_notifications()");
  ok(
    (
      await as(
        "booking_staff",
        "select count(*)::int n from notifications where kind='travel' and resolved_at is null",
      )
    ).rows[0].n === 1,
    "Persistent reminders deduplicate",
  );
  await denied(
    () => as("visa_staff", "select booking_detail($1)", [b]),
    "Visa staff cannot read unrelated flight booking",
  );
  await denied(
    () =>
      rpc("admin", "staff_save", {
        email: "customer@example.test",
        role: "admin",
        active: true,
      }),
    "Only Super Admin can change staff roles",
  );
  await denied(
    () =>
      rpc("super_admin", "staff_save", {
        email: "super_admin@example.test",
        role: "customer",
        active: false,
      }),
    "Super Admin cannot disable own access",
  );
  await db.query("update profiles set active=false where id=$1", [ids.other]);
  await denied(() => create("other"), "Disabled account cannot write");
  await denied(
    () => as("customer", "delete from audit_logs"),
    "Audit records are append-only for API users",
  );
  await denied(
    () => as("anon", "select * from payments"),
    "Anonymous financial access denied",
  );
  ok(
    (await as("anon", "select public_catalog() result")).rows[0].result.services
      .length === 7,
    "Anonymous public catalog works without personal records",
  );
  for (const resource of [
    "bookings",
    "customers",
    "services",
    "packages",
    "payments",
    "refunds",
    "expenses",
    "documents",
    "notifications",
    "reviews",
    "gallery",
    "staff",
    "audit",
  ]) {
    await as("super_admin", "select agency_list($1)", [resource]);
  }
  ok(true, "All paginated resource queries run");
  await as("super_admin", "select agency_dashboard()");
  ok(true, "Dashboard queries run");
  ok(
    (
      await q(
        "select count(*)::int n from pg_tables where schemaname='public' and not rowsecurity",
      )
    )[0].n === 0,
    "Every public table has RLS",
  );
  // Additional edge cases exercise real policies, ledger entries and cleanup transitions.
  await rpc("customer", "profile_save", {
    full_name: "Customer Updated",
    phone: "03000000000",
    address: "Test city",
  });
  ok(
    (await as("customer", "select full_name from customers where id=$1", [cid]))
      .rows[0].full_name === "Customer Updated",
    "Profile updates share the customer record",
  );
  const docData = {
    booking_id: b,
    kind: "ticket",
    original_name: "ticket.pdf",
    mime: "application/pdf",
    size_bytes: 100,
    sha256: hash,
  };
  await denied(
    () => rpc("customer", "document_reserve", docData),
    "Closed bookings do not accept new uploads",
  );
  const active = (await create("customer")).id;
  const inquiryDoc = {
    ...docData,
    booking_id: active,
    kind: "passport",
    sha256: "b".repeat(64),
  };
  await denied(
    () =>
      rpc("customer", "document_reserve", {
        ...inquiryDoc,
        size_bytes: 5242881,
      }),
    "Document size limit enforced in database",
  );
  await denied(
    () =>
      rpc("customer", "document_reserve", { ...inquiryDoc, mime: "text/html" }),
    "Unsafe document type rejected",
  );
  const passport = await rpc("customer", "document_reserve", inquiryDoc);
  const duplicate = await rpc("customer", "document_reserve", inquiryDoc);
  ok(
    passport.id === duplicate.id,
    "Same customer and content reuse one document",
  );
  await as(
    "customer",
    "insert into storage.objects(bucket_id,name) values('customer-documents',$1)",
    [passport.path],
  );
  await db.query("select internal_finalize_document($1,$2,$3,100,$4)", [
    ids.customer,
    passport.id,
    inquiryDoc.sha256,
    "application/pdf",
  ]);
  await denied(
    () =>
      rpc("booking_staff", "document_review", {
        id: passport.id,
        status: "rejected",
      }),
    "Document rejection requires an explanation",
  );
  await rpc("booking_staff", "document_review", {
    id: passport.id,
    status: "rejected",
    reason: "Please upload a legible copy",
  });
  ok(
    (
      await as(
        "customer",
        "select rejection_reason from documents where id=$1",
        [passport.id],
      )
    ).rows[0].rejection_reason === "Please upload a legible copy",
    "Customer sees document rejection and reason",
  );
  await denied(
    () =>
      rpc("admin", "document_archive", {
        id: passport.id,
        reason: "Archive for cleanup",
      }),
    "Documents linked to open bookings cannot be archived",
  );
  await rpc("booking_staff", "booking_update", {
    booking_id: active,
    status: "confirmed",
    base_amount: 100000,
    discount: 0,
    departure_at: dep,
    due_date: today,
  });
  await as("customer", "select reconcile_notifications()");
  ok(
    (
      await as(
        "customer",
        "select count(*)::int n from notifications where booking_id=$1 and kind='payment_due' and resolved_at is null",
        [active],
      )
    ).rows[0].n === 1,
    "Payment due notification persists",
  );
  await db.query("update bookings set due_date=$1::date-1 where id=$2", [
    today,
    active,
  ]);
  await as("customer", "select reconcile_notifications()");
  ok(
    (
      await as(
        "customer",
        "select urgency from notifications where booking_id=$1 and kind='payment_due' and resolved_at is null",
        [active],
      )
    ).rows[0].urgency === "overdue",
    "Unpaid due notification becomes overdue",
  );
  await rpc("admin", "booking_cancel", {
    booking_id: active,
    cancellation_fee: 25000,
    reason: "Cancellation charge agreed",
  });
  await rpc("accounts_staff", "payment_create", {
    booking_id: active,
    amount: 25000,
    method: "cash",
    paid_at: today,
  });
  await as("customer", "select reconcile_notifications()");
  ok(
    (
      await as("customer", "select balance from booking_overview where id=$1", [
        active,
      ])
    ).rows[0].balance === 0,
    "Outstanding cancellation charge can be settled",
  );
  ok(
    (
      await as(
        "customer",
        "select count(*)::int n from notifications where booking_id=$1 and kind='payment_due' and resolved_at is null",
        [active],
      )
    ).rows[0].n === 0,
    "Settled due notification resolves",
  );
  await rpc("admin", "document_archive", {
    id: passport.id,
    reason: "Closed booking retention",
  });
  await db.query(
    "update documents set archived_at=now()-interval '31 days' where id=$1",
    [passport.id],
  );
  const claimed = (
    await db.query("select internal_cleanup($1,true) result", [ids.admin])
  ).rows[0].result;
  ok(
    claimed.some((x) => x.id === passport.id),
    "Expired retention is claimed for cleanup",
  );
  await denied(
    () =>
      db.query("select internal_mark_purged($1,$2)", [ids.admin, passport.id]),
    "Document cannot be purged before object deletion",
  );
  await db.query(
    "delete from storage.objects where bucket_id='customer-documents' and name=$1",
    [passport.path],
  );
  await db.query("select internal_mark_purged($1,$2)", [
    ids.admin,
    passport.id,
  ]);
  ok(
    (await q("select status from documents where id=$1", [passport.id]))[0]
      .status === "purged",
    "Cleanup marks deleted bytes as purged",
  );
  const extraExpense = await rpc("accounts_staff", "expense_create", {
    kind: "agency_expense",
    category: "Test",
    description: "Correction test",
    amount: 12300,
    method: "cash",
    paid_at: today,
  });
  await rpc("admin", "expense_reverse", {
    id: extraExpense.id,
    reason: "Duplicate entry correction",
  });
  const corrected = (
    await as("accounts_staff", "select finance_report($1) result", [
      JSON.stringify({ from: today, to: today }),
    ])
  ).rows[0].result;
  ok(
    corrected.net_profit === 155000,
    "Expense reversal cancels cost without deleting history",
  );
  ok(
    (await as("customer", "select account_statement($1) result", [cid])).rows[0]
      .result.closing === 100000,
    "Statement matches aggregate balance across multiple bookings",
  );
  const ready = (await create("customer")).id;
  await rpc("booking_staff", "booking_update", {
    booking_id: ready,
    status: "confirmed",
    base_amount: 0,
    discount: 0,
    departure_at: dep,
  });
  await rpc("booking_staff", "booking_update", {
    booking_id: ready,
    status: "completed",
    base_amount: 0,
    discount: 0,
    departure_at: dep,
  });
  const review = await rpc("customer", "review_save", {
    booking_id: ready,
    rating: 5,
    content: "Test feedback for consent enforcement",
    consent: false,
  });
  await rpc("admin", "review_save", { id: review.id, published: true });
  ok(
    !(
      await as("anon", "select public_catalog() result")
    ).rows[0].result.reviews.some((x) => x.id === review.id),
    "Review without consent cannot be published",
  );
  const filtered = (
    await as("accounts_staff", "select finance_report($1) result", [
      JSON.stringify({ from: today, to: today, kind: "refunds" }),
    ])
  ).rows[0].result;
  ok(
    filtered.rows.every((x) => x.kind === "refunds") &&
      filtered.refunds === 800000,
    "Financial category export source respects selected filter",
  );
  console.log(`${checks} PostgreSQL checks passed`);
  return { ids, bookingId: b, customerId: cid, checks };
}
if (process.argv[1]?.endsWith("test-database.mjs")) {
  const db = await database();
  try {
    await workflows(db);
  } finally {
    await db.close();
  }
}
