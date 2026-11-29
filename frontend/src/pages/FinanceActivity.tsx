import {useEffect,useState,FormEvent} from 'react';
import {api} from '../services/api';
import './finance-activity.css';
import {NavLink} from 'react-router-dom';
import {Status} from '../components/ui';
import {isNative,saveFile} from '../utils/files';
import {statementPdf} from '../utils/pdf';

const base='/api/v1/activity';
type Row={id:string;day:string;time:string;created:string;kind:string;name:string;amount:number;account:string;aid:string;delta:number;category:string;method:string;receipts:string};
type Account={id:string;name:string;balance:number;card:boolean;archived:boolean};
type Plan={id:string;kind:string;name:string;target:number;value:number;remaining:number;saved:number;end:string;start:string;progress:number;state:string;period:string};
type Ledger={user:string;rows:Row[];accounts:Account[];plans:Plan[]};
type Rule={id:string;name:string;next:string;end:string;paused:boolean;automatic:boolean;amount:number;frequency:string};
type Batch={id:string;name:string;date:string;ids:string[];reversed:boolean};
type Sheet={id?:string;title:string;period:string;columns:string[];rows:string[][];footer:string[];number:string;user:string;generated:string;landscape:boolean};
const rupee=(n:number)=>Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const sum=(rows:Row[])=>rows.reduce((s,r)=>s+Math.round(Number(r.amount)*100),0)/100;
const group=(rows:Row[],key:keyof Row)=>Object.entries(rows.reduce<Record<string,number>>((a,r)=>{const k=String(r[key]);a[k]=(a[k]||0)+Number(r.amount);return a},{}));
const periods=['Today','Yesterday','Last 4 days','Last 7 days','This week','Last week','This month','Last month','Last 30 days','This year','Custom'];
const iso=(d:Date)=>d.toISOString().slice(0,10);
function preferences(){try{return JSON.parse(localStorage.getItem('fintrack-prefs')||'{}')}catch{return {}}}
function range(p:string){
 const now=new Date(Date.now()-new Date().getTimezoneOffset()*60000),y=now.getUTCFullYear(),m=now.getUTCMonth(),d=now.getUTCDate(),day=(o:number)=>iso(new Date(Date.UTC(y,m,d+o))),month=(o:number,n:number)=>iso(new Date(Date.UTC(y,m+o,n)));
 const monday=-((now.getUTCDay()+(preferences().weekStart==='Sunday'?0:6))%7);
 const ranges:Record<string,string[]>={'Yesterday':[day(-1),day(-1)],'Last 4 days':[day(-3),day(0)],'Last 7 days':[day(-6),day(0)],'Last 30 days':[day(-29),day(0)],'This week':[day(monday),day(monday+6)],'Last week':[day(monday-7),day(monday-1)],'This month':[month(0,1),month(1,0)],'Last month':[month(-1,1),month(0,0)],'This year':[y+'-01-01',y+'-12-31']};
 return ranges[p]||[day(0),day(0)];
}
function parseCsv(text:string){const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
  else if(c==='"')quoted=true;else if(c===','){row.push(cell);cell=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
  else cell+=c}
 if(cell||row.length){row.push(cell);rows.push(row)}
 return rows.filter(r=>r.some(x=>x.trim()))}
const reportNames=['Expense statement','Income statement','Income & expense','Cash flow','Account ledger','Category report','Payment method report','Budget report','Borrowed money','Lent money','Financial summary'];
export function FinanceActivity({mode}:{mode:'Reports'|'Schedules'|'Import'}){
 const [ledger,L]=useState<Ledger>({user:'',accounts:[],rows:[],plans:[]}),[rules,R]=useState<Rule[]>([]),[batches,B]=useState<Batch[]>([]),[saved,H]=useState<Sheet[]>([]),[message,M]=useState(''),[revision,V]=useState(0),[busy,Busy]=useState(false);
 const [period,P]=useState<string>(preferences().period||'This month'),[dates,D]=useState(range(preferences().period||'This month')),[report,T]=useState(reportNames[0]),[sort,S]=useState<string>(preferences().sort||'Oldest first'),[grouping,G]=useState('None'),[method,Y]=useState(''),[account,A]=useState(''),[landscape,O]=useState(preferences().print==='Landscape'),[sheet,Q]=useState<Sheet>();
 useEffect(()=>{let live=true;async function load(){await api.request(base+'/sync',{method:'POST'});const [l,r,b,h]=await Promise.all([api.request<Ledger>(base+'/ledger'),api.request<Rule[]>(base+'/records/schedule'),mode==='Import'?api.request<Batch[]>(base+'/records/import'):[],mode==='Reports'?api.request<Sheet[]>(base+'/records/statement'):[]]);if(live){L(l);R(r);B(b);H(h)}}load().catch(e=>{if(live)M(String(e))});return()=>{live=false}},[mode,revision]);
 async function act(fn:()=>Promise<unknown>){Busy(true);M('');try{await fn();V(x=>x+1);M('Saved')}catch(e){M(String(e))}finally{Busy(false)}}
 const options=ledger.accounts.filter(a=>!a.archived).map(a=><option value={a.id} key={a.id}>{a.name}</option>);
 const chronological=(a:Row,b:Row)=>[a.day,a.time,a.created,a.id].join('|').localeCompare([b.day,b.time,b.created,b.id].join('|'));
 const selected=ledger.rows.filter(r=>r.day>=dates[0]&&r.day<=dates[1]&&(!account||r.aid===account)&&(!method||r.method===method)).sort(chronological);
 const exp=selected.filter(r=>r.kind==='expense'),inc=selected.filter(r=>r.kind==='income');
 const available=ledger.accounts.filter(a=>!a.archived&&!a.card).reduce((s,a)=>s+Number(a.balance),0);
 const outstanding=(kind:string)=>ledger.plans.filter(p=>p.kind===kind).reduce((s,p)=>s+Number(p.remaining),0);
 const upcoming=rules.filter(r=>!r.paused&&(!r.end||r.next<=r.end)).sort((a,b)=>a.next.localeCompare(b.next));
 const alerts=preferences().notifications==="Disabled"?null:<section><h2>Payment calendar & notifications</h2>{upcoming.length===0?'No upcoming payments.':upcoming.map(r=><p key={r.id}>{r.next} · {r.name} · ₹{rupee(r.amount)} · {r.next<range('Today')[0]?'Missed':r.next===range('Today')[0]?'Due today':'Upcoming'}</p>)}</section>;
 function build(){
 let rows=report===reportNames[0]||report==='Category report'||report==='Payment method report'?exp:report===reportNames[1]?inc:report==='Income & expense'?selected.filter(r=>['income','expense'].includes(r.kind)):selected;
 let columns=['Date','Time','Description','Type','Account','Category','Payment','Amount (INR)','Receipt'],data:string[][]=[],footer:string[]=[];
 const ordered=[...rows].sort((a,b)=>{const key=grouping==='Category'?'category':grouping==='Account'?'account':grouping==='Date'?'day':null;return (key?a[key].localeCompare(b[key]):0)||(sort==='Highest amount'?b.amount-a.amount:sort==='Lowest amount'?a.amount-b.amount:sort==='Category'?a.category.localeCompare(b.category):sort==='Newest first'?chronological(b,a):chronological(a,b))||chronological(a,b)});
 data=ordered.map(r=>[preferences().dateFormat==="DD-MM-YYYY"?r.day.split("-").reverse().join("-"):r.day,r.time,r.name,r.kind,r.account,r.category,r.method,rupee(r.amount),r.receipts]);
 if(report==='Category report'||report==='Payment method report'){columns=['Group','Amount (INR)'];data=group(rows,report==='Category report'?'category':'method').map(([k,v])=>[k,rupee(v)])}
 if(report==='Account ledger'||report==='Cash flow'){
 columns=['Date','Account','Description','Movement (INR)','Balance (INR)'];data=[];
 for(const a of ledger.accounts.filter(a=>!account||a.id===account)){
 let bal=Number(a.balance)-ledger.rows.filter(r=>r.aid===a.id&&r.day>=dates[0]).reduce((s,r)=>s+Number(r.delta),0);
 data.push([dates[0],a.name,'Opening balance','',rupee(bal)]);
 for(const r of selected.filter(r=>r.aid===a.id)){bal+=Number(r.delta);data.push([r.day,a.name,r.name,rupee(r.delta),rupee(bal)])}
 data.push([dates[1],a.name,'Closing balance','',rupee(bal)]);
 }
 }else if(['Budget report','Borrowed money','Lent money'].includes(report)){
 const kind=({'Budget report':'budget','Borrowed money':'borrowed','Lent money':'lent'} as Record<string,string>)[report];
 columns=kind==='budget'?['Name','Start','End','Budget','Spent','Saved']:['Name','Start','Due','Principal','Repaid','Remaining'];
 data=ledger.plans.filter(p=>p.kind===kind&&p.start<=dates[1]&&p.end>=dates[0]).map(p=>[p.name,p.start,p.end,rupee(p.target),rupee(p.value),rupee(kind==='budget'?p.saved:p.remaining)]);footer=['Plan balances as of generation date'];
 }else if(report==='Financial summary'){columns=['Metric','INR'];data=[['Available now',rupee(available)],['Income in period',rupee(sum(inc))],['Expenses in period',rupee(sum(exp))],['Net savings',rupee(sum(inc)-sum(exp))],['Currently lent',rupee(outstanding('lent'))],['Currently borrowed',rupee(outstanding('borrowed'))]]}
 else{footer=['Transactions: '+rows.length,report==='Income & expense'?'Net income less expenses: INR '+rupee(sum(inc)-sum(exp)):'Grand total: INR '+rupee(sum(rows)),...group(rows,'method').map(([k,v])=>k+': INR '+rupee(v)),...group(rows,'category').map(([k,v])=>k+': INR '+rupee(v))]}
 return {title:report,period:dates.join(' to '),columns,rows:data,footer,landscape};
 }
 const [upload,U]=useState<{columns:string[];rows:string[][]}>(),[filename,N]=useState(''),[mapping,F]=useState<Record<string,string>>({}),[reject,J]=useState<number[]>([]),[cats,C]=useState<{id:string;name:string;kind:string}[]>([]);
 useEffect(()=>{if(mode==='Import')api.request<typeof cats>('/api/v1/categories').then(C).catch(e=>M(String(e)))},[mode]);
 const preview=(upload?.rows||[]).map((row,i)=>{const val=(k:string)=>String(row[Number(mapping[k]??-1)]??'').trim();const number=(v:string)=>Number(v.replace(/[,₹\s]/g,''));const debit=number(val('Debit')),credit=number(val('Credit')),signed=number(val('Signed amount'));const kind=credit>0||(!debit&&signed>0)?'income':'expense';const amount=credit||debit||Math.abs(signed),name=val('Description');let day=val('Date');const match=day.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);if(match)day=match[3]+'-'+match[2].padStart(2,'0')+'-'+match[1].padStart(2,'0');
 const category=cats.find(c=>c.kind===kind&&c.name.split(/[ &]+/).some(w=>w.length>2&&name.toLowerCase().includes(w.toLowerCase())));
 const duplicate=ledger.rows.some(r=>r.aid===account&&r.day===day&&r.kind===kind&&Number(r.amount)===amount&&r.name===name);
 return {i,day,name,kind,amount,category_id:category?.id,category:category?.name,duplicate,valid:/^\d{4}-\d{2}-\d{2}$/.test(day)&&!!name&&amount>0&&!(credit&&debit)};
 });
 async function createRule(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,fields=Object.fromEntries(new FormData(form));await act(async()=>{await api.request(base+'/schedules',{method:'POST',body:JSON.stringify({...fields,automatic:!!fields.automatic,end:fields.end||null,loan_id:fields.loan_id||null})});form.reset()})}
 const filters=<div className="filters"><label>Period<select value={period} onChange={e=>{P(e.target.value);if(e.target.value!=='Custom')D(range(e.target.value))}}>{periods.map(x=><option key={x}>{x}</option>)}</select></label>{dates.map((v,i)=><label key={i}>{i?'Through':'From'}<input type="date" value={v} onChange={e=>{P('Custom');D(dates.map((d,j)=>i===j?e.target.value:d))}}/></label>)}</div>;
 return <main className="activity"><h1>{mode==='Import'?'Import statement':mode==='Schedules'?'Recurring & reminders':mode}</h1><nav>{[['Recurring','schedules'],['Import','import'],['Reports','reports']].map(([n,p])=><NavLink key={p} to={'/'+p} className='chip'>{n}</NavLink>)}</nav><Status message={message}/>
 {mode==='Reports'&&filters}
 {mode==='Schedules'&&<><form onSubmit={createRule}><label>Payment name<input name="name" required/></label><label>Type<select name="kind"><option>expense</option><option>income</option><option>repayment</option></select></label><label>Account<select name="account_id" required>{options}</select></label><label>Loan for repayments<select name="loan_id"><option value="">Choose loan</option>{ledger.plans.filter(p=>['lent','borrowed'].includes(p.kind)&&Number(p.remaining)>0).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
 <label>Amount (₹)<input name="amount" type="number" min=".01" step=".01" required/></label><label>Frequency<select name="frequency">{['daily','weekly','monthly','yearly'].map(f=><option key={f}>{f}</option>)}</select></label><label>Every (interval)<input name="interval" type="number" min="1" max="100" defaultValue="1"/></label><label>Start<input type="date" name="start" defaultValue={range('Today')[0]} required/></label><label>End (optional)<input type="date" name="end"/></label><label>Automatic posting<input type="checkbox" name="automatic"/></label><button disabled={busy}>Create schedule</button></form>{alerts}{rules.map(r=><article key={r.id}>{r.name} · {r.frequency} · {r.paused?'Paused':r.next} {[(r.paused?'resume':'pause'),...(!r.automatic&&!r.paused&&r.next<=range('Today')[0]?['confirm']:[])].map(action=><button disabled={busy} key={action} onClick={()=>act(()=>api.request(base+'/schedules/'+r.id+'/'+action+'?expected='+r.next,{method:'POST'}))}>{action}</button>)}</article>)}</>}
 {mode==='Import'&&<><p>Choose a CSV bank statement with a header row. Dates can use YYYY-MM-DD or day/month/year.</p><label>Account<select value={account} onChange={e=>A(e.target.value)}><option value="">Choose account</option>{options}</select></label><input type="file" accept=".csv,text/csv" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;U(undefined);try{const rows=parseCsv((await file.text()).replace(/^﻿/,''));if(rows.length<2||rows.length>5001)throw Error('Use a CSV with a header row and up to 5000 entries');U({columns:rows[0],rows:rows.slice(1)});N(file.name);F({});J([])}catch(err){M(String(err))}}}/>
 {upload&&<><h2>Map statement columns</h2><div className="filters">{['Date','Description','Debit','Credit','Signed amount'].map(k=><label key={k}>{k}<select value={mapping[k]??'-1'} onChange={e=>F({...mapping,[k]:e.target.value})}><option value="-1">Choose column</option>{upload.columns.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label>)}</div><h2>Preview</h2>{preview.map(r=><p key={r.i}><input type="checkbox" disabled={!r.valid||r.duplicate} checked={r.valid&&!r.duplicate&&!reject.includes(r.i)} onChange={()=>J(reject.includes(r.i)?reject.filter(n=>n!==r.i):[...reject,r.i])}/> {r.day} · {r.name} · {r.kind} ₹{rupee(r.amount)} · {r.category||'Uncategorized'} {r.duplicate?' · Duplicate':''}</p>)}<button disabled={busy||!account||!preview.some(r=>r.valid&&!r.duplicate&&!reject.includes(r.i))} onClick={()=>act(async()=>{const result=await api.request<{count:number}>(base+'/imports',{method:'POST',body:JSON.stringify({name:filename,account_id:account,rows:preview.filter(r=>r.valid&&!r.duplicate&&!reject.includes(r.i))})});U(undefined);return result})}>Confirm selected entries</button></>}
 <h2>Import history</h2>{batches.map(b=><article key={b.id}>{b.date} · {b.name} · {b.ids.length} posted {b.reversed?' · Reversed':<button disabled={busy} onClick={()=>{if(confirm('Reverse this import?'))void act(()=>api.request(base+'/imports/'+b.id+'/reverse',{method:'POST'}))}}>Reverse import</button>}</article>)}</>}
 {mode==='Reports'&&<><div className="filters"><label>Report<select value={report} onChange={e=>T(e.target.value)}>{reportNames.map(x=><option key={x}>{x}</option>)}</select></label><label>Account<select value={account} onChange={e=>A(e.target.value)}><option value="">All accounts</option>{ledger.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 <label>Payment method<select value={method} onChange={e=>Y(e.target.value)}><option value="">All methods</option>{Array.from(new Set(ledger.rows.map(r=>r.method))).map(m=><option key={m}>{m}</option>)}</select></label>
 <label>Sort<select value={sort} onChange={e=>S(e.target.value)}>{['Oldest first','Newest first','Highest amount','Lowest amount','Category'].map(x=><option key={x}>{x}</option>)}</select></label><label>Group<select value={grouping} onChange={e=>G(e.target.value)}>{['None','Date','Category','Account'].map(x=><option key={x}>{x}</option>)}</select></label><label>Landscape<input type="checkbox" checked={landscape} onChange={e=>O(e.target.checked)}/></label></div><button disabled={busy||!ledger.user||dates[0]>dates[1]} onClick={()=>act(async()=>Q(await api.request<Sheet>(base+'/statements',{method:'POST',body:JSON.stringify(build())})))}>Generate statement</button>
 <label>Previously generated statements<select value="" onChange={e=>Q(saved.find(s=>s.id===e.target.value))}><option value="">Choose a statement to reprint</option>{saved.map(s=><option key={s.id} value={s.id}>{s.number} · {s.title} · {s.period}</option>)}</select></label>
 {sheet&&<>{!isNative()&&<button onClick={()=>window.print()}>Print / Save PDF</button>}<button onClick={()=>{const lines=[sheet.columns,...sheet.rows,...sheet.footer.map(x=>[x])];saveFile(sheet.number+'.csv','\uFEFF'+lines.map(row=>row.map(x=>'"'+(/^[=+@\-\t\r]/.test(x)?"'":"")+x.replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv').catch(e=>M(String(e)))}}>Export CSV (opens in Excel)</button><button onClick={async()=>{try{M('Making PDF…');const url=await statementPdf(sheet);await saveFile(sheet.number+'.pdf',url,'application/pdf');M('PDF ready')}catch(e){M(String(e))}}}>Export PDF</button>
 <section className="paper"><style>{'@page{size:A4 '+(sheet.landscape?'landscape':'portrait')+';margin:12mm;@bottom-center{content:counter(page)}}'}</style><h2>FinTrack · {sheet.title}</h2><p>{sheet.number} · {sheet.user} · INR</p><p>{sheet.period} · Generated {sheet.generated}</p><table><thead><tr><th>No.</th>{sheet.columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{sheet.rows.map((r,i)=><tr key={i}><td>{i+1}</td>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table>{sheet.footer.map((f,i)=><p key={i}>{f}</p>)}<small>Computer-generated personal financial statement.</small></section></>}</>}
 </main>
}
