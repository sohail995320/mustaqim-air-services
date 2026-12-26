import { database } from "./test-database.mjs";
import { randomUUID } from "node:crypto";
const db = await database();
const ids = {};
for (const role of ["super_admin","admin","booking_staff","accounts_staff","customer"]) {
  const id = randomUUID(); ids[role]=id;
  await db.query("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)",[id,role+"@example.test",JSON.stringify({full_name:role+" User"})]);
  if (role!=="customer") await db.query("update public.profiles set role=$1 where id=$2",[role,id]);
}
const as = async (role, sql, args=[]) => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[role]||""]); await db.exec("set role authenticated"); try { return await db.query(sql,args);} finally { await db.exec("reset role"); } };
const rpc = (role, action, data) => as(role,"select public.agency_command($1,$2,$3) result",[action,JSON.stringify(data),randomUUID()]).then(x=>x.rows[0].result);
const q = async (s,a=[])=> (await db.query(s,a)).rows;
const cid=(await q("select id from customers where user_id=$1",[ids.customer]))[0].id;
const service=(await q("select id from services where category='flight'"))[0].id;
const iso = d => new Date(Date.now()+d*86400000).toISOString();
const day = d => iso(d).slice(0,10);
let fails=0; const check=(c,l,extra="")=>{ console.log((c?"PASS ":"FAIL ")+l+(c?"":"  "+extra)); if(!c) fails++; };
const mk = async (amount,disc=0)=>{ const b=(await rpc("customer","booking_create",{service_id:service,destination:"Dubai",departure_at:iso(10),travelers:[{full_name:"Test Traveler"}]})).id;
  await rpc("booking_staff","booking_update",{booking_id:b,status:"confirmed",base_amount:amount,discount:disc,departure_at:iso(10),due_date:day(3)}); return b; };
const invariant = async (label)=>{ const led=(await q("select coalesce(sum(debit-credit),0)::bigint n from account_entries"))[0].n; const bal=(await q("select coalesce(sum(balance),0)::bigint n from booking_overview"))[0].n; check(String(led)===String(bal),label+" ledger==sum(balance)",`ledger=${led} balance=${bal}`);
  for (const r of await q("select b.id,b.balance,coalesce((select sum(debit-credit) from account_entries e where e.booking_id=b.id),0)::bigint l from booking_overview b")) check(String(r.balance)===String(r.l),label+" per-booking "+r.id.slice(0,4),`view=${r.balance} ledger=${r.l}`); };

// A: pay partial, reverse, repay
const A=await mk(1000000,100000);
const p1=await rpc("accounts_staff","payment_create",{booking_id:A,amount:300000,method:"cash",paid_at:day(0)});
await rpc("accounts_staff","payment_create",{booking_id:A,amount:200000,method:"bank_transfer",reference:"R1",paid_at:day(-0)});
await rpc("admin","payment_reverse",{booking_id:A,id:p1.id,reason:"entered wrongly"});
await invariant("A reversal");
// B: cancel with fee, paid > fee, refund flow
const B=await mk(2000000);
await rpc("accounts_staff","payment_create",{booking_id:B,amount:1500000,method:"cash",paid_at:day(0)});
await rpc("booking_staff","booking_cancel",{booking_id:B,reason:"customer request",cancellation_fee:300000});
await invariant("B cancel");
const rf=await rpc("accounts_staff","refund_create",{booking_id:B,amount:1200000,reason:"refund of credit"});
try{ await rpc("accounts_staff","refund_create",{booking_id:B,amount:1,reason:"double reserve attempt"}); check(false,"B refund over-reserve blocked"); }catch{ check(true,"B refund over-reserve blocked"); }
await rpc("admin","refund_update",{booking_id:B,id:rf.id,status:"approved"});
await rpc("accounts_staff","refund_update",{booking_id:B,id:rf.id,status:"completed",method:"cash",paid_at:day(0)});
await invariant("B refund completed");
// C: cancel with fee greater than paid (customer owes), then settle
const C=await mk(1000000);
await rpc("accounts_staff","payment_create",{booking_id:C,amount:100000,method:"cash",paid_at:day(0)});
await rpc("booking_staff","booking_cancel",{booking_id:C,reason:"customer request",cancellation_fee:400000});
await invariant("C cancel fee>paid");
await rpc("accounts_staff","payment_create",{booking_id:C,amount:300000,method:"cash",paid_at:day(0)});
await invariant("C settled");
// D: payment reversal after cancellation
await rpc("admin","payment_reverse",{booking_id:C,id:(await q("select id from payments where booking_id=$1 order by created_at limit 1",[C]))[0].id,reason:"bounced cheque"});
await invariant("D reversal after cancel");
// E: backdated payment, statement opening/closing
const E=await mk(500000);
await rpc("accounts_staff","payment_create",{booking_id:E,amount:100000,method:"cash",paid_at:day(-20)});
const st=(await as("customer","select account_statement($1,$2) r",[cid,JSON.stringify({from:day(-10),to:day(0)})])).rows[0].r;
const all=(await as("customer","select account_statement($1) r",[cid])).rows[0].r;
check(String(all.closing)===String((await q("select sum(balance)::bigint n from booking_overview"))[0].n),"E full statement closing == total balance",`closing=${all.closing}`);
check(String(Number(st.opening))!=="NaN","E opening numeric",JSON.stringify(st.opening));
// F: zero-discount equals total 0 booking
try{ await mk(0); check(true,"F zero-value booking confirm ok"); await invariant("F zero"); }catch(e){ check(false,"F zero-value booking confirm",e.message); }
// G: payment on unconfirmed denied; payment dated future denied
try{ await rpc("accounts_staff","payment_create",{booking_id:A,amount:1,method:"cash",paid_at:day(2)}); check(false,"G future-dated payment blocked"); }catch{ check(true,"G future-dated payment blocked"); }
// H: cancelled invoice fee==total -> no credit
const H=await mk(100000); await rpc("booking_staff","booking_cancel",{booking_id:H,reason:"no show fee full",cancellation_fee:100000}); await invariant("H fee=total");
// I: reverse payment that funds a requested refund blocked
const I=await mk(100000); const ip=await rpc("accounts_staff","payment_create",{booking_id:I,amount:100000,method:"cash",paid_at:day(0)});
await rpc("booking_staff","booking_cancel",{booking_id:I,reason:"cancel w/ zero fee",cancellation_fee:0});
await rpc("accounts_staff","refund_create",{booking_id:I,amount:100000,reason:"full refund"});
try{ await rpc("admin","payment_reverse",{booking_id:I,id:ip.id,reason:"try to reverse funding payment"}); check(false,"I reversal blocked when refund reserved"); }catch{ check(true,"I reversal blocked when refund reserved"); }
await invariant("I final");
// J: reject refund frees reservation
const rr=(await q("select id from refunds where booking_id=$1",[I]))[0].id;
await rpc("admin","refund_update",{booking_id:I,id:rr,status:"rejected"});
try{ await rpc("accounts_staff","refund_create",{booking_id:I,amount:100000,reason:"re-request after reject"}); check(true,"J rejected refund releases credit"); }catch(e){ check(false,"J rejected refund releases credit",e.message); }
// K: approved refund can be rejected after money? processing->rejected
// L: journal reconciliation: net payments in journal equals sum paid
const jp=(await q("select coalesce(sum(amount),0)::bigint n from financial_journal where kind='payments'"))[0].n;
const sp=(await q("select coalesce(sum(amount),0)::bigint n from payments where reversed_at is null"))[0].n;
check(String(jp)===String(sp),"L journal payments == active payments",`journal=${jp} active=${sp}`);
// M: report net_profit equation
const rep=(await as("accounts_staff","select finance_report($1) r",[JSON.stringify({from:day(-60),to:day(0)})])).rows[0].r;
check(Number(rep.net_profit)===Number(rep.payments)-Number(rep.refunds)-Number(rep.supplier_cost)-Number(rep.agency_expense),"M net_profit formula",JSON.stringify(rep,(k,v)=>k==="rows"?undefined:v));
// N: report default date window when only 'from' older than 100 rows? skip
// O: refund_update approved->approved re-approval & completed->anything
try{ await rpc("admin","refund_update",{booking_id:I,id:rr,status:"approved"}); check(false,"O rejected refund cannot be re-approved"); }catch{ check(true,"O rejected refund cannot be re-approved"); }
const health=(await as("accounts_staff","select ledger_health() r")).rows[0].r;
check(health.ok===true&&health.mismatches.length===0,"P ledger_health reports consistent ledger",JSON.stringify(health));
try{ await as("customer","select ledger_health()"); check(false,"Q customer cannot run ledger_health"); }catch{ check(true,"Q customer cannot run ledger_health"); }
await db.query("insert into account_entries(booking_id,customer_id,kind,reference,debit,posted_on) select id,customer_id,'tamper','T',5,current_date from bookings limit 1");
const broken=(await as("admin","select ledger_health() r")).rows[0].r;
check(broken.ok===false&&broken.mismatches.length===1,"R ledger_health detects a tampered ledger entry");
if(fails) process.exitCode=1;
console.log(fails?`\n${fails} FAILURES`:"\nALL PROBES PASSED");
await db.close();
