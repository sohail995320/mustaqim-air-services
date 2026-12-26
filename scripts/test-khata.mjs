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
const iso = d => new Date(Date.now()+d*86400000).toISOString();
const day = d => iso(d).slice(0,10);
let fails=0; const check=(c,l,extra="")=>{ console.log((c?"PASS ":"FAIL ")+l+(c?"":"  "+extra)); if(!c) fails++; };

const idem = () => randomUUID();
const quick = (role, over={}, rid=idem()) => rpcWith(role,"quick_booking_create",{customer_id:cid,destination:"RUH",origin:"ISB",pnr:"9yv vbd",departure_at:day(12),return_date:"",issue_date:day(0),travelers:[{full_name:"Ali Khan",passport_number:"",nationality:"",date_of_birth:""}],base_amount:5000000,discount:200000,...over},rid);
async function rpcWith(role,action,data,rid){ return (await as(role,"select public.agency_command($1,$2,$3) result",[action,JSON.stringify(data),rid])).rows[0].result; }
const fails_on = async (fn,label,pattern)=>{ try{ await fn(); check(false,label); }catch(e){ check(pattern?new RegExp(pattern,"i").test(e.message):true,label,e.message); } };

// 1 quick ticket with money received: confirms, invoices, receipts, PNR uppercase, return_date null
const rid=idem();
const q1=await quick("admin",{initial_payment_amount:1000000,method:"cash"},rid);
let bk=(await q("select * from bookings where id=$1",[q1.booking_id]))[0];
check(bk.status==="confirmed"&&bk.invoice_number&&bk.pnr==="9YVVBD"&&bk.return_date===null&&String(bk.total)==="4800000","1 quick ticket confirmed, invoiced, PNR upper, return_date null, net total",JSON.stringify(bk));
check(q1.payments.length===1&&(await q("select count(*)::int n from payments where booking_id=$1",[bk.id]))[0].n===1,"1b initial payment recorded in same action");
// 2 idempotent retry creates nothing new
const q1b=await quick("admin",{initial_payment_amount:1000000,method:"cash"},rid);
check(q1b.booking_id===q1.booking_id&&(await q("select count(*)::int n from bookings where customer_id=$1",[cid]))[0].n===1,"2 same request id is idempotent (no duplicate ticket or receipt)");
// 3 balance and ledger
let bal=(await q("select balance from booking_overview where id=$1",[bk.id]))[0].balance; check(String(bal)==="3800000","3 remaining balance = 4,800,000 - 1,000,000",String(bal));
// 4 back-dated issue date + zero price stays inquiry
const q2=await quick("booking_staff",{base_amount:0,discount:0,issue_date:day(-30),pnr:""}); const b2=(await q("select * from bookings where id=$1",[q2.booking_id]))[0];
check(b2.status==="inquiry"&&!b2.invoice_number&&String(b2.issue_date.toISOString?b2.issue_date.toISOString().slice(0,10):b2.issue_date).slice(0,10)===day(-30),"4 zero price stays inquiry; issue date honoured");
// 5 permissions & validation
await fails_on(()=>quick("customer"),"5a customer cannot quick-create","Permission");
await fails_on(()=>quick("booking_staff",{initial_payment_amount:100,method:"cash"}),"5b booking staff cannot take money","accounts staff");
await fails_on(()=>quick("admin",{discount:99999999}),"5c discount > price rejected","Discount");
await fails_on(()=>quick("admin",{initial_payment_amount:99999999,method:"cash"}),"5d initial payment > net rejected","net total");
await fails_on(()=>quick("admin",{issue_date:day(3)}),"5e future issue date rejected","Issue date");
await fails_on(()=>quick("admin",{pnr:"AB-12"}),"5f PNR symbols rejected","PNR");
await fails_on(()=>quick("admin",{return_date:day(5)}),"5g return before flight rejected","Return date");
await fails_on(()=>quick("admin",{initial_payment_amount:100,method:"bank_transfer"}),"5h bank transfer needs reference","reference");
// 6 second ticket, then receive on overall account (oldest first)
await quick("admin",{base_amount:2000000,discount:0,pnr:"ZZ1234",issue_date:day(0)});
const due=(await q("select sum(balance)::bigint n from booking_overview where customer_id=$1 and invoice_number is not null",[cid]))[0].n; check(String(due)==="5800000","6 account balance = 3,800,000 + 2,000,000",String(due));
const rcv=await rpcWith("accounts_staff","customer_payment_create",{customer_id:cid,amount:4500000,method:"cash",paid_at:day(0)},idem());
check(rcv.payments.length===2,"6b receive on account split across 2 bookings with 2 receipts",JSON.stringify(rcv.payments));
const after=(await q("select id,balance from booking_overview where customer_id=$1 and invoice_number is not null order by issue_date,created_at",[cid]));
check(String(after[0].balance)==="0"&&String(after[1].balance)==="1300000","6c oldest ticket cleared first",JSON.stringify(after));
await fails_on(()=>rpcWith("accounts_staff","customer_payment_create",{customer_id:cid,amount:9999999,method:"cash"},idem()),"6d more than remaining balance rejected","remaining balance");
await fails_on(()=>rpcWith("booking_staff","customer_payment_create",{customer_id:cid,amount:100,method:"cash"},idem()),"6e booking staff cannot receive money","Permission");
// 7 receive against one specific booking, wrong-customer protection
const specific=await rpcWith("admin","customer_payment_create",{customer_id:cid,booking_id:after[1].id,amount:300000,method:"easypaisa",reference:"EP123"},idem()); check(specific.payments.length===1,"7 payment linked to a specific booking");
const other=(await rpc("admin","customer_save",{full_name:"Other Party",phone:"0300"})).id;
await fails_on(()=>rpcWith("admin","customer_payment_create",{customer_id:other,booking_id:after[1].id,amount:100,method:"cash"},idem()),"7b booking of another customer refused","different customer");
// 8 Khata statement == ledger, 8-column data, chronological with issue date
const k=(await as("admin","select khata_statement($1,'{}'::jsonb) r",[cid])).rows[0].r;
const ledgerNet=(await q("select sum(debit-credit)::bigint n from account_entries where customer_id=$1",[cid]))[0].n;
check(String(k.closing)===String(ledgerNet),"8 khata closing == ledger balance",`${k.closing} vs ${ledgerNet}`);
const inv=k.rows.filter(r=>r.kind==="invoice"); check(inv.length===2&&inv[0].pnr==="9YVVBD"&&inv[0].origin==="ISB"&&inv[0].destination==="RUH"&&inv[0].passenger==="Ali Khan"&&String(inv[0].price)==="5000000"&&String(inv[0].discount)==="200000","8b ticket rows carry PNR, sector, passenger, price, discount",JSON.stringify(inv[0]));
check(k.rows.every((r,i)=>i===0||String(r.row_date)>=String(k.rows[i-1].row_date)),"8c rows chronological");
check(String(k.total_received)===String(1000000+4500000+300000),"8d total received",String(k.total_received));
const kb=(await as("admin","select khata_statement($1,$2) r",[cid,JSON.stringify({from:day(1),to:day(2)})])).rows[0].r; check(kb.rows.length===0&&String(kb.opening)===String(ledgerNet),"8e opening balance for empty future range");
await fails_on(()=>as("customer","select khata_statement($1)",[other]),"8f customer cannot read another statement","Permission");
// 9 delete / archive safety
await fails_on(()=>rpcWith("booking_staff","customer_delete_or_archive",{customer_id:other,mode:"delete"},idem()),"9a booking staff cannot delete","administrator");
await fails_on(()=>rpcWith("admin","customer_delete_or_archive",{customer_id:cid,mode:"delete"},idem()),"9b delete blocked with invoices/payments","received money");
const dq=await quick("admin",{customer_id:other,base_amount:700000,discount:0,pnr:"DEL001"});
await rpcWith("admin","customer_delete_or_archive",{customer_id:other,mode:"delete"},idem());
check((await q("select count(*)::int n from customers where id=$1",[other]))[0].n===0&&(await q("select count(*)::int n from bookings where id=$1",[dq.booking_id]))[0].n===0&&(await q("select count(*)::int n from account_entries where booking_id=$1",[dq.booking_id]))[0].n===0,"9c customer with unpaid ticket deleted together with its ticket and ledger lines");
check((await q("select count(*)::int n from audit_logs where entity_id=$1 and action='customer_delete_or_archive'",[other]))[0].n===1,"9c2 customer deletion audited");
const blank=(await rpc("booking_staff","customer_save",{full_name:"Wrong Entry",phone:""})).id;
await rpcWith("admin","customer_delete_or_archive",{customer_id:blank,mode:"delete"},idem()); check((await q("select count(*)::int n from customers where id=$1",[blank]))[0].n===0,"9d empty wrong customer deleted");
check((await q("select count(*)::int n from audit_logs where action='customer_delete_or_archive' and entity_id=$1",[blank]))[0].n===1,"9e deletion written to audit log");
await rpcWith("admin","customer_delete_or_archive",{customer_id:cid,mode:"archive"},idem());
const lst=(await as("admin","select agency_list('customers','{}'::jsonb,1,100) r")).rows[0].r; check(!lst.rows.some(r=>r.id===cid),"9f archived customer hidden from list");
const lst2=(await as("admin","select agency_list('customers','{\"archived\":\"true\"}'::jsonb,1,100) r")).rows[0].r; check(lst2.rows.some(r=>r.id===cid),"9g archived customer visible under Archived");
await fails_on(()=>quick("admin"),"9h cannot add ticket to archived customer","archived");
await rpcWith("admin","customer_delete_or_archive",{customer_id:cid,mode:"restore"},idem());
// 10 old actions still go through original logic
const oldB=await rpc("booking_staff","booking_create",{customer_id:cid,service_id:(await q("select id from services where category='flight'"))[0].id,destination:"Dubai",departure_at:iso(9),travelers:[{full_name:"Old Flow"}]}); check(!!oldB.id,"10 original booking_create still works through the wrapper");
// 11 ledger health + browsers cannot reach private core
const h=(await as("accounts_staff","select ledger_health() r")).rows[0].r; check(h.ok===true,"11 ledger_health ok after all khata operations",JSON.stringify(h));
await fails_on(()=>as("admin","select private.agency_command('profile_save','{}'::jsonb,gen_random_uuid())"),"11b private core not callable by browsers");
// 12 easy booking delete
const d1=await quick("admin",{pnr:"DEL002",base_amount:900000,discount:0,initial_payment_amount:100000,method:"cash"});
await fails_on(()=>rpcWith("booking_staff","booking_delete",{booking_id:d1.booking_id},idem()),"12a booking staff cannot delete bookings","administrator");
await fails_on(()=>rpcWith("admin","booking_delete",{booking_id:d1.booking_id},idem()),"12b booking with received money cannot be deleted","received money");
const pid=(await q("select id from payments where booking_id=$1",[d1.booking_id]))[0].id;
await rpc("admin","payment_reverse",{booking_id:d1.booking_id,id:pid,reason:"entered by mistake"});
const before=Number((await q("select coalesce(sum(debit-credit),0)::bigint n from account_entries"))[0].n);
const net1=Number((await q("select coalesce(sum(debit-credit),0)::bigint n from account_entries where booking_id=$1",[d1.booking_id]))[0].n);
const dres=await rpcWith("admin","booking_delete",{booking_id:d1.booking_id,reason:"duplicate entry"},idem());
check(dres.deleted===true&&(await q("select count(*)::int n from bookings where id=$1",[d1.booking_id]))[0].n===0,"12c booking deleted after payment reversed");
const aud=(await q("select booking_id,before_data from audit_logs where action='booking_delete' and entity_id=$1",[d1.booking_id]));
check(aud.length===1&&aud[0].booking_id===null&&aud[0].before_data.pnr==="DEL002"&&aud[0].before_data.ledger.length>=3,"12d audit snapshot with ledger lines survives deletion");
const afterN=Number((await q("select coalesce(sum(debit-credit),0)::bigint n from account_entries"))[0].n);
check(afterN===before-net1,"12e ledger total drops by exactly the deleted booking\u2019s net ("+net1+")");
const d2=await quick("admin",{pnr:"DEL003",base_amount:300000,discount:0});
await rpcWith("admin","booking_delete",{booking_id:d2.booking_id},idem());
const bal2=Number((await q("select coalesce(sum(debit-credit),0)::bigint n from account_entries"))[0].n);
check(bal2===afterN,"12f deleting an unpaid invoiced ticket removes exactly its own charge");
await fails_on(()=>rpcWith("admin","booking_delete",{booking_id:d2.booking_id},idem()),"12g deleting twice is refused","not found");
const h2=(await as("accounts_staff","select ledger_health() r")).rows[0].r; check(h2.ok===true,"12h ledger_health ok after deletions",JSON.stringify(h2));
if(fails) process.exitCode=1;
console.log(fails?`\n${fails} FAILURES`:"\nKHATA TESTS PASSED");
await db.close();
