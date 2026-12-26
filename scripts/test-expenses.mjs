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
const q = async (s,a=[])=> (await db.query(s,a)).rows;
const iso = d => new Date(Date.now()+d*86400000).toISOString();
const day = d => iso(d).slice(0,10);
let fails=0; const check=(c,l,extra="")=>{ console.log((c?"PASS ":"FAIL ")+l+(c?"":"  "+extra)); if(!c) fails++; };


const idem=()=>randomUUID();
const cmd=async(role,fn,action,data,rid=idem())=>(await as(role,`select public.${fn}($1,$2,$3) r`,[action,JSON.stringify(data),rid])).rows[0].r;
const fails_on=async(fn,label,pattern)=>{ try{ await fn(); check(false,label); }catch(e){ check(pattern?new RegExp(pattern,"i").test(e.message):true,label,e.message); } };
const rep=async(role="accounts_staff")=>(await as(role,"select finance_report($1) r",[JSON.stringify({from:day(-30),to:day(0)})])).rows[0].r;
const sum=async()=>(await as("accounts_staff","select daily_expense_summary() r")).rows[0].r;

// A. daily agency expenses: no customer, no booking
const p0=await rep();
const ex=await cmd("accounts_staff","agency_command","expense_create",{kind:"agency_expense",category:"Food & Tea",description:"Staff lunch",amount:150000,paid_at:day(0),method:"cash"});
check(!!ex.id&&(await q("select booking_id from expenses where id=$1",[ex.id]))[0].booking_id===null,"A1 daily expense saved without customer or booking");
let s1=await sum(); check(String(s1.today)==="150000"&&String(s1.month)==="150000"&&s1.categories[0].category==="Food & Tea","A2 today/month totals and category",JSON.stringify(s1));
const p1=await rep(); check(Number(p1.net_profit)===Number(p0.net_profit)-150000&&Number(p1.agency_expense)===Number(p0.agency_expense)+150000,"A3 expense reduces net profit");
await fails_on(()=>cmd("booking_staff","agency_command","expense_create",{kind:"agency_expense",category:"x",description:"tea",amount:100,paid_at:day(0),method:"cash"}),"A4 booking staff cannot add expenses","Permission");
await fails_on(()=>as("booking_staff","select daily_expense_summary()"),"A5 booking staff cannot see expense totals","Permission");
await cmd("admin","agency_command","expense_reverse",{id:ex.id,reason:"typed twice by mistake"});
s1=await sum(); const p2=await rep(); check(String(s1.today)==="0"&&Number(p2.net_profit)===Number(p0.net_profit),"A6 cancelled expense disappears from totals and profit");

// B. payables: agency owes someone
const party=await cmd("accounts_staff","payables_command","party_save",{name:"Al-Noor Travels",phone:"0300111"});
const idemRid=idem();
const o1=await cmd("accounts_staff","payables_command","entry_create",{party_id:party.id,kind:"owed",amount:500000,entry_date:day(-3),description:"2 tickets taken on credit"},idemRid);
const o1b=await cmd("accounts_staff","payables_command","entry_create",{party_id:party.id,kind:"owed",amount:500000,entry_date:day(-3),description:"2 tickets taken on credit"},idemRid);
check(o1.id===o1b.id&&(await q("select count(*)::int n from payable_entries")).at(0).n===1,"B1 retry does not duplicate an owed entry");
let ov=(await q("select owed,paid,remaining from payable_overview where id=$1",[party.id]))[0]; check(String(ov.remaining)==="500000","B2 remaining owed = 500,000");
const pb=await rep();
const pd=await cmd("accounts_staff","payables_command","entry_create",{party_id:party.id,kind:"paid",amount:200000,entry_date:day(0),description:"Part payment",method:"cash"});
ov=(await q("select owed,paid,remaining from payable_overview where id=$1",[party.id]))[0]; check(String(ov.remaining)==="300000"&&String(ov.paid)==="200000","B3 after paying 200,000 remaining is 300,000",JSON.stringify(ov));
const pa=await rep(); check(Number(pa.party_paid)===Number(pb.party_paid)+200000&&Number(pa.net_profit)===Number(pb.net_profit)-200000,"B4 payment to party counts in profit (cash out)");
await cmd("accounts_staff","payables_command","entry_create",{party_id:party.id,kind:"paid",amount:50000,entry_date:day(0),description:"Loan repayment (not a business cost)",method:"cash",in_profit:false});
const pn=await rep(); check(Number(pn.net_profit)===Number(pa.net_profit),"B5 payment marked not-a-cost leaves profit unchanged");
const st=(await as("accounts_staff","select payable_statement($1) r",[party.id])).rows[0].r;
check(String(st.closing)==="250000"&&st.rows.length===3&&String(st.rows[2].remaining)==="250000"&&String(st.rows[0].remaining)==="500000","B6 statement running remaining",JSON.stringify(st.rows.map(r=>r.remaining)));
const lst=(await as("accounts_staff","select payables_list('',false,1) r")).rows[0].r; check(String(lst.total_remaining)==="250000"&&lst.rows[0].name==="Al-Noor Travels","B7 list shows who we owe and total remaining");
await fails_on(()=>cmd("accounts_staff","payables_command","entry_create",{party_id:party.id,kind:"paid",amount:100,description:"bank",method:"bank_transfer"}),"B8 non-cash payment needs reference","reference");
await fails_on(()=>cmd("accounts_staff","payables_command","entry_create",{party_id:party.id,kind:"owed",amount:100,description:""}),"B9 reason is required","reason");
await fails_on(()=>cmd("booking_staff","payables_command","entry_create",{party_id:party.id,kind:"owed",amount:100,description:"abc"}),"B10 booking staff denied","Permission");
await fails_on(()=>cmd("customer","payables_command","entry_create",{party_id:party.id,kind:"owed",amount:100,description:"abc"}),"B11 customer denied","Permission");
await fails_on(()=>as("customer","select payables_list()"),"B12 customer cannot list payables","Permission");
await fails_on(()=>cmd("accounts_staff","payables_command","entry_reverse",{id:pd.id,reason:"wrong"}),"B13 only admin cancels an entry","administrator");
await cmd("admin","payables_command","entry_reverse",{id:pd.id,reason:"entered wrongly"});
ov=(await q("select remaining from payable_overview where id=$1",[party.id]))[0]; const pr=await rep();
check(String(ov.remaining)==="450000"&&Number(pr.net_profit)===Number(pn.net_profit)+200000,"B14 cancelled payment restores remaining and profit");
await fails_on(()=>cmd("admin","payables_command","party_remove",{party_id:party.id,mode:"delete"}),"B15 cannot delete a person with entries","entries");
await cmd("admin","payables_command","party_remove",{party_id:party.id,mode:"archive"});
check((await as("admin","select payables_list('',false,1) r")).rows[0].r.rows.length===0&&(await as("admin","select payables_list('',true,1) r")).rows[0].r.rows.length===1,"B16 hidden person leaves active list, visible under Hidden");
const empty=await cmd("accounts_staff","payables_command","party_save",{name:"Wrong Name"});
await cmd("admin","payables_command","party_remove",{party_id:empty.id,mode:"delete"}); check((await q("select count(*)::int n from payable_parties where id=$1",[empty.id]))[0].n===0,"B17 empty wrong person deleted");

// C. profit formula and dashboard
const fin=await rep(); check(Number(fin.net_profit)===Number(fin.payments)-Number(fin.refunds)-Number(fin.supplier_cost)-Number(fin.agency_expense)-Number(fin.party_paid),"C1 net_profit = received - refunds - supplier - daily expenses - paid to parties",JSON.stringify(fin,(k,v)=>k==="rows"?undefined:v));
await cmd("accounts_staff","agency_command","expense_create",{kind:"agency_expense",category:"Office",description:"Internet bill",amount:20000,paid_at:day(0),method:"cash"});
const dash=(await as("accounts_staff","select agency_dashboard() r")).rows[0].r; check(String(dash.expenses_today)==="20000"&&String(dash.payables_remaining)==="450000"&&dash.finance.party_paid!==undefined,"C2 dashboard shows today's expenses, payables and profit parts",JSON.stringify({e:dash.expenses_today,p:dash.payables_remaining}));
const dashB=(await as("booking_staff","select agency_dashboard() r")).rows[0].r; check(dashB.expenses_today===null&&dashB.payables_remaining===null,"C3 booking staff do not see money figures");
const h=(await as("accounts_staff","select ledger_health() r")).rows[0].r; check(h.ok===true,"C4 customer ledger unaffected");
if(fails) process.exitCode=1;
console.log(fails?`\n${fails} FAILURES`:"\nEXPENSE & PAYABLE TESTS PASSED");
await db.close();
