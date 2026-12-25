// IronVault — Cloudflare Workers entry (production runtime).
// Same routes, same security model as server.js (local Node runtime):
// - Roles in DB: nm_admin | gym_owner. Members have no login.
// - EVERY /api/admin/* endpoint checks role ON THE SERVER (requireRole)
//   before touching data. Gym owner token -> 403. Buttons are never
//   the protection.
// - Owner queries scoped by gym_id from SESSION, never client input.
// - Passwords PBKDF2-hashed (Workers crypto), tokens/OTPs SHA-256 only.
// Static portals served from Workers Static Assets (public/):
//   / owner PWA, /admin NM admin portal, /member/<GymID>/<token> member.


const __ASSETS = {"/admin.html": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>IronVault \u2014 NM Admin Portal</title><link rel=\"icon\" href=\"/assets/icon.svg\">\n<link rel=\"stylesheet\" href=\"/assets/app.css\"></head><body><div class=\"wrap\">\n<div class=\"logo\">Iron<span>Vault</span> Admin</div>\n<p class=\"muted\">NM Enterprises team only. Access is checked on the server \u2014\ngym owner and member logins are rejected here even with a valid token.</p>\n<section id=\"auth\" class=\"card\"><h2>NM Team Login</h2>\n<input id=\"email\" type=\"email\" placeholder=\"NM admin email\">\n<input id=\"password\" type=\"password\" placeholder=\"Password\">\n<button id=\"loginBtn\">Login</button><p class=\"muted\" id=\"msg\"></p></section>\n<main id=\"app\" style=\"display:none\">\n<div class=\"row\" style=\"justify-content:space-between\"><h2>All Gyms &amp; Members</h2>\n<button class=\"ghost\" id=\"refresh\">Refresh</button></div>\n<input id=\"search\" placeholder=\"Search gym or member\u2026\"><div id=\"gyms\"></div>\n<section class=\"card\"><h3>Support Tickets</h3><div id=\"tickets\"></div></section>\n<section class=\"card\"><h3>Plan Payments (UPI)</h3><div id=\"orders\"></div></section>\n<section class=\"card\"><h3>OTP Requests</h3><div id=\"otps\"></div></section>\n<section class=\"card\"><h3>Audit Log</h3><div id=\"audit\"></div></section>\n</main></div><script>\nconst $=id=>document.getElementById(id);let token=localStorage.getItem('iv_admin_token')||'',data=null;\nasync function api(p,m='GET',b){const r=await fetch(p,{method:m,headers:{'Content-Type':'application/json',\n...(token?{Authorization:'Bearer '+token}:{})},body:b?JSON.stringify(b):undefined});\nconst d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Error');return d;}\nasync function load(){data=await api('/api/admin/overview');render();}\nfunction render(){const q=($('search').value||'').toLowerCase();\n$('auth').style.display='none';$('app').style.display='block';\n$('gyms').innerHTML=data.gyms.filter(g=>!q||g.name.toLowerCase().includes(q)||\ng.members.some(m=>m.name.toLowerCase().includes(q))).map(g=>`<section class=\"card\">\n<h3>${g.name} <span class=\"badge\">${g.gym_code}</span> <span class=\"badge\">${g.plan}</span>\n<span class=\"muted\">${g.city} \u00b7 ${g.status} \u00b7 ${g.members.length} members</span></h3>\n<table><tr><th>ID</th><th>Member</th><th>Expiry</th></tr>\n${g.members.map(m=>`<tr><td>${String(m.member_number).padStart(2,'0')}</td><td>${m.name}</td><td>${m.expiry_date}</td></tr>`).join('')}</table>\n<div class=\"row\"><button class=\"ghost\" onclick=\"resetPin(${g.id})\">Reset owner PIN</button>\n<button class=\"ghost\" onclick=\"genOtp(${g.id})\">Generate OTP</button></div></section>`).join('')||'<p class=\"muted\">No gyms yet.</p>';\n$('tickets').innerHTML=data.tickets.map(t=>`<p>#${t.id} gym ${t.gym_id} \u2014 ${t.message}\n<span class=\"muted\">${t.status}</span> <button class=\"ghost\" onclick=\"reply(${t.id})\">Reply</button></p>`).join('')||'None';\n$('orders').innerHTML=data.plan_orders.map(o=>`<p>#${o.id} gym ${o.gym_id} ${o.plan} \u20b9${o.amount}\nUTR ${o.utr} <span class=\"muted\">${o.status}</span>\n<button class=\"ghost\" onclick=\"review(${o.id},'approve')\">Approve</button>\n<button class=\"ghost\" onclick=\"review(${o.id},'reject')\">Reject</button></p>`).join('')||'None';\n$('otps').innerHTML=data.otp_requests.map(o=>`<p>Gym ${o.gym_id} via ${o.channel} to ${o.destination}\n<button class=\"ghost\" onclick=\"genOtp(${o.gym_id})\">Generate code</button></p>`).join('')||'None';\n$('audit').innerHTML=data.audit_log.slice(0,30).map(a=>`<p class=\"muted\">${a.created_at} ${a.actor_email} (${a.actor_role}) ${a.action} ${a.detail||''}</p>`).join('');}\nwindow.reply=async id=>{const r=prompt('Reply to gym:');if(r){await api(`/api/admin/tickets/${id}/reply`,'POST',{reply:r});load();}};\nwindow.review=async(id,decision)=>{await api(`/api/admin/plan-orders/${id}/review`,'POST',{decision});load();};\nwindow.resetPin=async id=>{await api(`/api/admin/gyms/${id}/reset-pin`,'POST');alert('PIN reset. Owner can set a new PIN.');};\nwindow.genOtp=async id=>{const d=await api('/api/admin/otp/generate','POST',{gym_id:id});alert('OTP: '+d.code+'\\n'+d.note);load();};\n$('search').oninput=render;$('refresh').onclick=load;\n$('loginBtn').onclick=async()=>{try{const d=await api('/api/auth/login','POST',{email:$('email').value,password:$('password').value});\nif(d.role!=='nm_admin'){$('msg').textContent='This login is not an NM admin account. Access is blocked on the server.';return;}\ntoken=d.token;localStorage.setItem('iv_admin_token',token);load();}catch(e){$('msg').textContent=e.message;}};\nif(token)load().catch(()=>{localStorage.removeItem('iv_admin_token');token='';});\n</script></body></html>\n", "/assets/app.css": ":root{--bg:#0a0a0c;--card:#15151a;--gold:#d4af37;--gold2:#f5d67b;--text:#f5f1e6;--muted:#a49f92;--line:#2a2a31;--green:#2ecc71;--amber:#f5b041;--rose:#e57373;--accent:#d4af37}\n*{box-sizing:border-box}body{margin:0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:var(--bg);color:var(--text)}\na{color:var(--gold2)}button{background:linear-gradient(135deg,var(--gold),#b8912a);color:#111;border:0;border-radius:999px;padding:10px 18px;font-weight:700;cursor:pointer}\nbutton.ghost{background:transparent;color:var(--text);border:1px solid var(--line)}\ninput,select,textarea{width:100%;padding:11px 13px;margin:6px 0 12px;border-radius:12px;border:1px solid var(--line);background:#0f0f13;color:#fff;font-size:16px}\n.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;margin:14px 0}\n.wrap{max-width:920px;margin:0 auto;padding:18px}\n.logo{font-size:30px;font-weight:900;letter-spacing:.5px}.logo span{color:var(--gold)}\n.muted{color:var(--muted);font-size:14px}.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}\n.badge{display:inline-block;padding:3px 10px;border-radius:999px;border:1px solid var(--gold);color:var(--gold2);font-size:12px;font-weight:700}\n#loader{position:fixed;inset:0;background:#070708;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:99;transition:opacity .5s}\n#loader .ring{width:74px;height:74px;border-radius:50%;border:3px solid #2a2a31;border-top-color:var(--gold);animation:spin 1s linear infinite}\n@keyframes spin{to{transform:rotate(360deg)}}\n#vaultBtn{position:fixed;right:16px;bottom:16px;z-index:50;box-shadow:0 8px 24px rgba(0,0,0,.5)}\n#vaultBox{position:fixed;right:16px;bottom:70px;width:min(360px,92vw);z-index:50;display:none}\n.status-green{color:var(--green)}.status-amber{color:var(--amber)}.status-rose{color:var(--rose)}\ntable{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:8px;border-bottom:1px solid var(--line);text-align:left}\n.adbar{border:1px dashed var(--gold);border-radius:14px;padding:12px;text-align:center;color:var(--muted)}\n@media(max-width:640px){.wrap{padding:12px}.logo{font-size:24px}}\n", "/assets/icon.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><rect width=\"512\" height=\"512\" rx=\"110\" fill=\"#0a0a0c\"/><text x=\"256\" y=\"330\" font-family=\"Georgia,serif\" font-size=\"250\" font-weight=\"bold\" fill=\"#d4af37\" text-anchor=\"middle\">IV</text></svg>\n", "/index.html": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>IronVault \u2014 Gym Owner App</title>\n<link rel=\"manifest\" href=\"/manifest.webmanifest\"><meta name=\"theme-color\" content=\"#0a0a0c\">\n<link rel=\"icon\" href=\"/assets/icon.svg\"><link rel=\"stylesheet\" href=\"/assets/app.css\">\n<script src=\"https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js\"></script></head>\n<body>\n<div id=\"loader\"><div class=\"ring\"></div><div class=\"logo\" style=\"margin-top:18px\">Iron<span>Vault</span></div>\n<div class=\"muted\">Premium Fitness \u00b7 Powered by NM Enterprises</div></div>\n\n<div class=\"wrap\">\n<header class=\"row\" style=\"justify-content:space-between\">\n<div><div class=\"logo\">Iron<span>Vault</span></div><div class=\"muted\">Powered by NM Enterprises</div></div>\n<div class=\"row\"><button class=\"ghost\" id=\"installBtn\" style=\"display:none\">Install App</button>\n<button class=\"ghost\" id=\"logoutBtn\" style=\"display:none\">Logout</button></div></header>\n\n<section id=\"auth\" class=\"card\">\n<h2>Gym Owner Login</h2>\n<input id=\"email\" type=\"email\" placeholder=\"Email\" autocomplete=\"email\">\n<input id=\"password\" type=\"password\" placeholder=\"Password\" autocomplete=\"current-password\">\n<div id=\"regFields\" style=\"display:none\">\n<input id=\"gymName\" placeholder=\"Gym name\"><input id=\"ownerName\" placeholder=\"Owner name\">\n<input id=\"city\" placeholder=\"City\"><input id=\"timing\" placeholder=\"Timing (e.g. 5 AM\u201310 PM)\">\n<label class=\"muted\"><input type=\"checkbox\" id=\"consent\" style=\"width:auto\"> I accept the\n<a href=\"/terms\" target=\"_blank\">Terms of Use &amp; Privacy Policy</a> (DPDP consent)</label></div>\n<div class=\"row\" style=\"margin-top:10px\"><button id=\"loginBtn\">Login</button>\n<button class=\"ghost\" id=\"toggleReg\">New gym? Create account</button></div>\n<p class=\"muted\" id=\"authMsg\"></p></section>\n\n<main id=\"app\" style=\"display:none\">\n<div id=\"adbar\" class=\"adbar\" style=\"display:none\">Free plan \u00b7 occasional ads appear here. Paid plans have no ads.</div>\n<section class=\"card\"><h2 id=\"gymTitle\"></h2><div class=\"row\">\n<span class=\"badge\" id=\"gymCode\"></span><span class=\"badge\" id=\"planBadge\"></span>\n<span class=\"muted\" id=\"lockNote\"></span></div>\n<div id=\"widgets\"></div></section>\n\n<section class=\"card\"><h3>Members</h3>\n<div class=\"row\"><input id=\"mName\" placeholder=\"Member name\" style=\"flex:2\">\n<input id=\"mFee\" type=\"number\" placeholder=\"Fee\" style=\"flex:1\">\n<input id=\"mMonths\" type=\"number\" value=\"1\" min=\"1\" style=\"flex:1\">\n<button id=\"addMember\">Add</button></div>\n<table><thead><tr><th>ID</th><th>Name</th><th>Expiry</th><th>Today</th><th></th></tr></thead>\n<tbody id=\"memberRows\"></tbody></table></section>\n\n<section class=\"card\"><h3>Entry QR Poster</h3>\n<p class=\"muted\">Print this poster at your gym entry. Members scan with their phone camera,\nenter only their ID number, and attendance is marked.</p>\n<canvas id=\"qrCanvas\" width=\"260\" height=\"260\" style=\"background:#fff;border-radius:14px\"></canvas>\n<p class=\"muted\" id=\"qrUrl\" style=\"word-break:break-all\"></p>\n<div class=\"row\"><button class=\"ghost\" onclick=\"window.print()\">Print poster</button>\n<button class=\"ghost\" id=\"regenQr\">Generate a new QR code</button></div>\n<p class=\"muted\">Generating a new QR stops the old poster immediately.</p></section>\n\n<section class=\"card\"><h3>Plans &amp; Price</h3><div id=\"plans\"></div>\n<h4>Pay online</h4><p class=\"muted\" id=\"onlinePayNote\">Checking online payment\u2026</p>\n<div class=\"row\"><select id=\"payPlan\" style=\"flex:1\"></select>\n<button id=\"payOnlineBtn\" style=\"display:none\">Pay online</button></div>\n<h4>Or pay by UPI</h4><p class=\"muted\">Pay the plan amount to the NM Enterprises UPI ID given by support,\nthen enter the transaction ID (UTR). NM team verifies and activates.</p>\n<div class=\"row\"><input id=\"utr\" placeholder=\"UPI transaction ID (UTR)\" style=\"flex:2\">\n<button id=\"payBtn\">Submit payment</button></div><p class=\"muted\" id=\"payMsg\"></p>\n<h4>Email verification (OTP)</h4>\n<div class=\"row\"><button class=\"ghost\" id=\"otpBtn\">Send OTP to my email</button>\n<input id=\"otpCode\" inputmode=\"numeric\" placeholder=\"6-digit OTP\" style=\"flex:1\">\n<button class=\"ghost\" id=\"otpVerifyBtn\">Verify</button></div>\n<p class=\"muted\" id=\"otpMsg\"></p></section>\n<script src=\"https://checkout.razorpay.com/v1/checkout.js\"></script>\n\n<section class=\"card\"><h3>Settings</h3>\n<label class=\"muted\">Theme</label><select id=\"themeSel\"></select>\n<label class=\"muted\">Custom accent colour</label><input id=\"customColor\" type=\"color\" value=\"#d4af37\">\n<label class=\"muted\">Dashboard widgets (top first) \u2014 use \u2191 to move up</label><div id=\"widgetEdit\"></div>\n<div class=\"row\"><button id=\"saveSettings\">Save settings</button>\n<button class=\"ghost\" id=\"pauseBtn\">Pause / Freeze gym</button>\n<button class=\"ghost\" id=\"resumeBtn\">Resume</button></div>\n<h4>Support</h4><textarea id=\"supportMsg\" placeholder=\"Write to NM Enterprises team. Reply comes on your gym email.\"></textarea>\n<button id=\"supportBtn\">Send support message</button><p class=\"muted\" id=\"supportNote\"></p>\n<h4 style=\"color:var(--rose)\">Delete gym</h4>\n<input id=\"delPass\" type=\"password\" placeholder=\"Your password\">\n<input id=\"delConfirm\" placeholder='Type DELETE'><button id=\"deleteBtn\">Delete gym permanently</button>\n</section>\n<p class=\"muted\"><a href=\"/terms\">Terms of Use \u00b7 Privacy Policy \u00b7 Grievance</a> \u00b7 Powered by NM Enterprises</p>\n</main></div>\n\n<button id=\"vaultBtn\">Vault AI</button>\n<div id=\"vaultBox\" class=\"card\"><h3>Vault \u2014 AI Help</h3><div id=\"vaultLog\" class=\"muted\"></div>\n<input id=\"vaultInput\" placeholder=\"Ask Vault\u2026 e.g. change my plan to pro\">\n<div class=\"row\"><button id=\"vaultSend\">Ask</button><button class=\"ghost\" id=\"vaultConfirm\" style=\"display:none\">Confirm plan change</button></div></div>\n\n<script>\nconst $=id=>document.getElementById(id);\nlet token=localStorage.getItem('iv_token')||'', state=null, proposalId=null, registering=false;\nconst THEMES={gold:{name:'Luxury Gold',bg:'#0a0a0c',card:'#15151a',accent:'#d4af37'},\nwhite:{name:'Clean White',bg:'#f7f7f5',card:'#ffffff',accent:'#0b84ff'},\nsky:{name:'Sky Blue',bg:'#eef6ff',card:'#ffffff',accent:'#0284c7'},\nemerald:{name:'Emerald',bg:'#06120d',card:'#0d2018',accent:'#10b981'},\nroyal:{name:'Royal Purple',bg:'#12081f',card:'#1e1033',accent:'#a855f7'},\ncrimson:{name:'Crimson',bg:'#170808',card:'#261010',accent:'#ef4444'},\nslate:{name:'Slate',bg:'#0f172a',card:'#1e293b',accent:'#38bdf8'},\nsand:{name:'Sand',bg:'#faf3e7',card:'#fffaf0',accent:'#b45309'},\nrose:{name:'Rose',bg:'#1a0a12',card:'#2a1220',accent:'#f472b6'},\nmono:{name:'Mono',bg:'#111111',card:'#1c1c1c',accent:'#f5f5f5'}};\nasync function api(path,method='GET',body){const r=await fetch(path,{method,\nheaders:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},\nbody:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({}));\nif(!r.ok)throw new Error(d.error||'Something went wrong');return d;}\nfunction applyTheme(t){if(!t)return;const th=THEMES[t.preset]||THEMES.gold;\ndocument.documentElement.style.setProperty('--bg',t.bg||th.bg);\ndocument.documentElement.style.setProperty('--card',t.card||th.card);\ndocument.documentElement.style.setProperty('--accent',t.accent||th.accent);\ndocument.documentElement.style.setProperty('--gold',t.accent||th.accent);\nif(t.preset)$('themeSel').value=t.preset;}\nasync function load(){state=await api('/api/owner/state');render();if(window.checkPayConfig)checkPayConfig();}\nfunction render(){const g=state.gym;$('auth').style.display='none';$('app').style.display='block';\n$('logoutBtn').style.display='block';applyTheme(g.theme);\n$('gymTitle').textContent=g.name;$('gymCode').textContent='Gym ID '+g.gym_code;\n$('planBadge').textContent=state.plans[g.plan].name+' plan';\n$('lockNote').textContent=g.plan_locked_until?'Locked until '+g.plan_locked_until.slice(0,10)+' \u00b7 change via Vault AI or Support':'';\n$('adbar').style.display=state.plans[g.plan].ads?'block':'none';\nconst widgets=g.widgets&&g.widgets.length?g.widgets:['members','present','expiring'];\nconst expiring=state.members.filter(m=>m.expiry_date<new Date(Date.now()+5*864e5).toISOString().slice(0,10)).length;\nconst vals={members:['Total members',state.members.length],present:['Present today',state.present_today.length],\nexpiring:['Expiring in 5 days',expiring]};\n$('widgets').innerHTML=widgets.map(w=>vals[w]?`<div class=\"card\" style=\"margin:8px 0\"><b>${vals[w][1]}</b> <span class=\"muted\">${vals[w][0]}</span></div>`:'').join('');\n$('widgetEdit').innerHTML=widgets.map((w,i)=>`<div class=\"row\"><span style=\"flex:1\">${vals[w]?vals[w][0]:w}</span><button class=\"ghost\" onclick=\"moveWidget(${i})\">\u2191</button></div>`).join('');\nwindow._widgets=widgets;\n$('memberRows').innerHTML=state.members.map(m=>`<tr><td>${String(m.member_number).padStart(2,'0')}</td><td>${m.name}</td>\n<td>${m.expiry_date}</td><td>${state.present_today.includes(m.id)?'Present':'\u2014'}</td>\n<td><button class=\"ghost\" onclick=\"freezeMember(${m.id})\">Freeze</button>\n<button class=\"ghost\" onclick=\"delMember(${m.id})\">Delete</button></td></tr>`).join('');\n$('plans').innerHTML=Object.entries(state.plans).map(([k,p])=>`<div class=\"row\" style=\"justify-content:space-between\">\n<span><b>${p.name}</b> \u2014 \u20b9${p.price}/month <span class=\"muted\">${p.note}${p.ads?'':' \u00b7 No ads'}</span></span>\n<button class=\"ghost\" onclick=\"setPlan('${k}')\">${g.plan===k?'Current':'Choose'}</button></div>`).join('');\n$('payPlan').innerHTML=Object.entries(state.plans).filter(([k])=>k!=='free')\n.map(([k,p])=>`<option value=\"${k}\">${p.name} \u20b9${p.price}</option>`).join('');\n$('qrUrl').textContent=g.member_portal_url;\nif(window.QRCode)QRCode.toCanvas($('qrCanvas'),g.member_portal_url,{width:260});}\nwindow.moveWidget=i=>{if(i===0)return;const w=window._widgets;[w[i-1],w[i]]=[w[i],w[i-1]];\napi('/api/owner/settings','POST',{widgets:w}).then(load);};\nwindow.setPlan=async k=>{try{await api('/api/owner/plan','POST',{plan:k});load();}catch(e){alert(e.message);}};\nwindow.delMember=async id=>{if(confirm('Delete this member?')){await api('/api/owner/members/'+id,'DELETE');load();}};\nwindow.freezeMember=async id=>{const d=prompt('Freeze for how many days?','7');if(d){await api(`/api/owner/members/${id}/freeze`,'POST',{days:+d});load();}};\n$('toggleReg').onclick=()=>{registering=!registering;$('regFields').style.display=registering?'block':'none';\n$('loginBtn').textContent=registering?'Create gym account':'Login';};\n$('loginBtn').onclick=async()=>{try{const body={email:$('email').value,password:$('password').value};\nlet d;if(registering){Object.assign(body,{gym_name:$('gymName').value,owner_name:$('ownerName').value,\ncity:$('city').value,timing:$('timing').value,consent:$('consent').checked});\nd=await api('/api/auth/register','POST',body);}else d=await api('/api/auth/login','POST',body);\nif(d.role!=='gym_owner'){alert('This is the gym owner app. NM team: use the admin portal link.');return;}\ntoken=d.token;localStorage.setItem('iv_token',token);load();}catch(e){$('authMsg').textContent=e.message;}};\n$('logoutBtn').onclick=async()=>{await api('/api/auth/logout','POST');localStorage.removeItem('iv_token');location.reload();};\n$('addMember').onclick=async()=>{await api('/api/owner/members','POST',{name:$('mName').value,fee:+$('mFee').value,months:+$('mMonths').value});load();};\n$('regenQr').onclick=async()=>{if(confirm('Old poster will stop working. Generate new QR?')){await api('/api/owner/qr/regenerate','POST');load();}};\n$('payBtn').onclick=async()=>{try{const d=await api('/api/owner/plan-order','POST',{plan:$('payPlan').value,utr:$('utr').value});$('payMsg').textContent=d.note;}catch(e){$('payMsg').textContent=e.message;}};\nwindow.checkPayConfig=()=>api('/api/owner/payment-config').then(c=>{if(c.razorpay_enabled){$('payOnlineBtn').style.display='';\n$('onlinePayNote').textContent='Pay by UPI/card/netbanking. Plan activates automatically after payment.';}\nelse $('onlinePayNote').textContent='Online payment is being connected. Use UPI UTR payment below for now.';}).catch(()=>{});\n$('payOnlineBtn').onclick=async()=>{try{const d=await api('/api/owner/razorpay/order','POST',{plan:$('payPlan').value});\nconst rzp=new Razorpay({key:d.key_id,amount:d.amount,currency:d.currency,order_id:d.razorpay_order_id,\nname:'IronVault',description:'Powered by NM Enterprises',prefill:{email:d.email},\nhandler:()=>{$('payMsg').textContent='Payment received. Activating your plan automatically\u2026';setTimeout(load,3000);}});\nrzp.open();}catch(e){$('payMsg').textContent=e.message;}};\n$('otpBtn').onclick=async()=>{try{const d=await api('/api/owner/otp/request','POST',{});$('otpMsg').textContent=d.note;}catch(e){$('otpMsg').textContent=e.message;}};\n$('otpVerifyBtn').onclick=async()=>{try{const d=await api('/api/owner/otp/verify','POST',{code:$('otpCode').value});$('otpMsg').textContent=d.note;}catch(e){$('otpMsg').textContent=e.message;}};\n$('themeSel').innerHTML=Object.entries(THEMES).map(([k,t])=>`<option value=\"${k}\">${t.name}</option>`).join('');\n$('saveSettings').onclick=async()=>{await api('/api/owner/settings','POST',\n{theme:{preset:$('themeSel').value,accent:$('customColor').value}});load();};\n$('pauseBtn').onclick=async()=>{await api('/api/owner/gym/pause','POST',{action:'freeze',days:7});load();};\n$('resumeBtn').onclick=async()=>{await api('/api/owner/gym/pause','POST',{action:'resume'});load();};\n$('supportBtn').onclick=async()=>{const d=await api('/api/owner/support','POST',{message:$('supportMsg').value});$('supportNote').textContent=d.note;};\n$('deleteBtn').onclick=async()=>{try{await api('/api/owner/gym/delete','POST',{password:$('delPass').value,confirm:$('delConfirm').value});\nlocalStorage.removeItem('iv_token');alert('Gym deleted.');location.reload();}catch(e){alert(e.message);}};\n$('vaultBtn').onclick=()=>{$('vaultBox').style.display=$('vaultBox').style.display==='block'?'none':'block';};\n$('vaultSend').onclick=async()=>{if(!token){$('vaultLog').textContent='Login first, then Vault can help.';return;}\nconst d=await api('/api/owner/vault','POST',{message:$('vaultInput').value});\n$('vaultLog').textContent=d.reply;proposalId=d.proposal_id||null;\n$('vaultConfirm').style.display=proposalId?'block':'none';};\n$('vaultConfirm').onclick=async()=>{await api('/api/owner/vault/confirm','POST',{proposal_id:proposalId});\n$('vaultLog').textContent='Plan changed.';$('vaultConfirm').style.display='none';load();};\nlet deferredInstall;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('installBtn').style.display='block';});\n$('installBtn').onclick=async()=>{if(deferredInstall){deferredInstall.prompt();}};\nif('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');\nwindow.addEventListener('load',async()=>{setTimeout(()=>{$('loader').style.opacity=0;\nsetTimeout(()=>$('loader').remove(),500);},700);\nif(token){try{await load();}catch{localStorage.removeItem('iv_token');token='';}}});\n</script></body></html>\n", "/manifest.webmanifest": "{\"background_color\":\"#0a0a0c\",\"description\":\"IronVault gym management by NM Enterprises. Members, fees, QR entry, plans.\",\"display\":\"standalone\",\"icons\":[{\"purpose\":\"any\",\"sizes\":\"any\",\"src\":\"/assets/icon.svg\",\"type\":\"image/svg+xml\"}],\"name\":\"IronVault \u2014 Gym Owner App\",\"scope\":\"/\",\"short_name\":\"IronVault\",\"start_url\":\"/\",\"theme_color\":\"#0a0a0c\"}", "/member.html": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>IronVault \u2014 Member Check-In</title><link rel=\"icon\" href=\"/assets/icon.svg\">\n<link rel=\"stylesheet\" href=\"/assets/app.css\"></head><body><div class=\"wrap\" style=\"max-width:520px\">\n<div class=\"logo\">Iron<span>Vault</span></div><p class=\"muted\">Powered by NM Enterprises</p>\n<section class=\"card\"><h2 id=\"gymName\">Loading\u2026</h2><p class=\"muted\" id=\"gymTiming\"></p>\n<label class=\"muted\">Enter your member ID number</label>\n<input id=\"num\" inputmode=\"numeric\" placeholder=\"e.g. 01\" style=\"font-size:24px;text-align:center\">\n<button id=\"checkin\" style=\"width:100%\">Mark Attendance</button>\n<div id=\"result\" style=\"margin-top:16px\"></div></section>\n<p class=\"muted\">Only your name, status and expiry date are shown here.</p></div>\n<script>\nconst parts=location.pathname.split('/').filter(Boolean); // member/<gymCode>/<token>\nconst gymCode=parts[1],token=parts[2];const $=id=>document.getElementById(id);\nfetch(`/api/member/${gymCode}/${token}/info`).then(r=>r.json()).then(d=>{\nif(!d.ok){$('gymName').textContent='Old QR code';$('result').innerHTML='<p class=\"status-rose\">'+d.error+'</p>';$('checkin').disabled=true;return;}\n$('gymName').textContent=d.gym_name;$('gymTiming').textContent=d.timing||'';});\n$('checkin').onclick=async()=>{const r=await fetch(`/api/member/${gymCode}/${token}/checkin`,\n{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({member_number:$('num').value})});\nconst d=await r.json();\n$('result').innerHTML=d.ok\n?`<h3 class=\"status-${d.status}\">Welcome, ${d.name}</h3><p>Attendance marked.</p>\n<p class=\"muted\">Membership valid till ${d.expiry_date}</p>`\n:'<p class=\"status-rose\">'+d.error+'</p>';};\n</script></body></html>\n", "/sw.js": "// IronVault service worker: cache the app shell so the installed PWA\n// opens fast. API calls always go to the network (live gym data).\nconst CACHE = 'ironvault-v1';\nconst SHELL = ['/', '/assets/app.css', '/assets/icon.svg', '/manifest.webmanifest'];\nself.addEventListener('install', (e) => {\n  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));\n});\nself.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));\nself.addEventListener('fetch', (e) => {\n  const url = new URL(e.request.url);\n  if (url.pathname.startsWith('/api/')) return; // never cache data\n  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));\n});\n", "/terms.html": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>IronVault \u2014 Terms &amp; Privacy</title><link rel=\"stylesheet\" href=\"/assets/app.css\"></head>\n<body><div class=\"wrap\"><div class=\"logo\">Iron<span>Vault</span></div>\n<p class=\"muted\">Powered by NM Enterprises \u00b7 Last updated: 25 December 2026</p>\n<section class=\"card\"><h2>Terms of Use</h2>\n<p>IronVault is a gym management system by NM Enterprises. Plans: Free (occasional ads),\nBasic \u20b9299/month (14-day trial, first month \u20b999), Pro \u20b9599, Premium \u20b9999,\nPremium Plus \u20b92,999. Paid plans have no ads and lock for one month; during the lock,\nplan changes happen through Vault AI help or Support. Setup is free for the first\n5 gyms. Automatic WhatsApp messaging depends on number setup and Meta approval.\nNo guarantee of fee recovery, member retention or leads. The gym owner is responsible\nfor the accuracy of member data entered and for having member consent to store it.</p></section>\n<section class=\"card\"><h2>Privacy Policy (DPDP)</h2>\n<p>We collect only what the gym needs: owner account details, gym profile, member\nname/ID/expiry and attendance. Data is used only to run the gym system, is isolated\nper gym, and is never sold. Passwords, PINs and OTPs are stored only as hashes.\nNM team access is limited to support and is recorded in an audit log. You may ask\nfor access, correction, export or deletion of your data, and withdraw consent,\nthrough Support inside the app. Member check-in shows only name, status and expiry.</p>\n<p><b>Grievance:</b> NM Enterprises, nmenterprisessteel@gmail.com,\nPlot 8 Peer Nagar Neelpur, Rajpura 140401. Reply within 7 working days.</p>\n<p class=\"muted\">Draft for review \u2014 get Terms/Privacy legally reviewed before public launch.</p>\n</section></div></body></html>\n"};
const __CT = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
function __serveAsset(path){const body=__ASSETS[path];if(body===undefined)return null;const ext=path.slice(path.lastIndexOf('.'));return new Response(body,{headers:{'Content-Type':__CT[ext]||'text/plain','X-Content-Type-Options':'nosniff'}});}

const PLANS = {
  free:         { name: 'Free',         price: 0,    ads: true,  note: 'Occasional ads' },
  basic:        { name: 'Basic',        price: 299,  ads: false, note: '14-day trial, first month ₹99' },
  pro:          { name: 'Pro',          price: 599,  ads: false, note: 'First month half price' },
  premium:      { name: 'Premium',      price: 999,  ads: false, note: 'First month half price' },
  premium_plus: { name: 'Premium Plus', price: 2999, ads: false, note: 'First month half price' },
};

const now = () => new Date().toISOString();
const daysFromNow = (d) => new Date(Date.now() + d * 864e5).toISOString();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array(s.match(/../g).map((h) => parseInt(h, 16)));
async function sha256(s) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
}
function randToken(n = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(n)).buffer);
}
async function hashSecret(secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(secret)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2:${hex(salt.buffer)}:${hex(bits)}`;
}
async function verifySecret(secret, stored) {
  if (!stored || !stored.startsWith('pbkdf2:')) return false;
  const [, saltHex, hashHex] = stored.split(':');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(secret)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: unhex(saltHex), iterations: 100000, hash: 'SHA-256' }, key, 256);
  const calc = hex(bits);
  if (calc.length !== hashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ hashHex.charCodeAt(i);
  return diff === 0;
}

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' },
});
const fail = (status, error) => json(status, { ok: false, error });

// Member check-in rate limit (per isolate; best-effort on Workers).
const rl = new Map();
function rateLimited(key, failed) {
  const k = `${key}:${new Date().toISOString().slice(0, 13)}`;
  const cur = rl.get(k) || { total: 0, failed: 0 };
  cur.total++; if (failed) cur.failed++;
  rl.set(k, cur);
  return cur.total > 300 || cur.failed > 20;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const baseUrl = (env.BASE_URL || url.origin).replace(/\/$/, '');
    const db = env.DB;
    const parts = url.pathname.split('/').filter(Boolean);

    // ---- helpers bound to this request ----
    const one = async (sql, ...args) => db.prepare(sql).bind(...args).first();
    const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
    const run = async (sql, ...args) => db.prepare(sql).bind(...args).run();
    const audit = async (user, action, detail) => run(
      'INSERT INTO audit_log(actor_email,actor_role,action,detail,created_at) VALUES(?,?,?,?,?)',
      user ? user.email : 'anonymous', user ? user.role : 'none', action, String(detail || ''), now());
    async function sessionUser() {
      const auth = request.headers.get('authorization') || '';
      if (!auth.startsWith('Bearer ')) return null;
      const row = await one(
        `SELECT u.id, u.email, u.role, s.gym_id, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
        await sha256(auth.slice(7)));
      if (!row || row.expires_at < now()) return null;
      return row;
    }
    // Returns {user} or {error: Response}. THIS stops gym owners on admin APIs.
    async function requireRole(role) {
      const user = await sessionUser();
      if (!user) return { error: fail(401, 'Login required') };
      if (role && user.role !== role) {
        await audit(user, 'access_denied', `role ${user.role} tried ${role} endpoint ${url.pathname}`);
        return { error: fail(403, 'Forbidden: this area is for the NM Enterprises team only') };
      }
      return { user };
    }
    async function createSession(userId, gymId) {
      const token = randToken();
      await run('INSERT INTO sessions(token_hash,user_id,gym_id,expires_at,created_at) VALUES(?,?,?,?,?)',
        await sha256(token), userId, gymId || null, daysFromNow(30), now());
      return token;
    }
    const getGym = (id) => one('SELECT * FROM gyms WHERE id=?', id);
    const publicGym = (g) => !g ? null : {
      id: g.id, gym_code: g.gym_code, name: g.name, owner_name: g.owner_name, city: g.city,
      timing: g.timing, plan: g.plan, plan_locked_until: g.plan_locked_until,
      status: g.status, frozen_until: g.frozen_until, currency: g.currency,
      theme: JSON.parse(g.theme_json || '{}'), widgets: JSON.parse(g.widgets_json || '[]'),
      member_portal_url: `${baseUrl}/member/${g.gym_code}/${g.qr_token}`,
      created_at: g.created_at,
    };
    async function applyPlan(gym, plan) {
      await run('UPDATE gyms SET plan=?, plan_locked_until=? WHERE id=?',
        plan, plan === 'free' ? null : daysFromNow(30), gym.id);
    }
    async function ownerCtx() {
      const { user, error } = await requireRole('gym_owner');
      if (error) return { error };
      const gym = await getGym(user.gym_id); // gym from SESSION, never client
      if (!gym) return { error: fail(404, 'Gym not found') };
      return { user, gym };
    }
    const body = async () => { try { return await request.json(); } catch { return {}; } };

    // Seed NM admin from secrets on first use (never hardcode a password).
    if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
      const email = env.ADMIN_EMAIL.toLowerCase();
      if (!(await one('SELECT id FROM users WHERE email=?', email))) {
        await run('INSERT INTO users(email,password_hash,role,created_at) VALUES(?,?,?,?)',
          email, await hashSecret(env.ADMIN_PASSWORD), 'nm_admin', now());
      }
    }

    const method = request.method;
    const p = parts;
    try {
      // ================= AUTH =================
      if (method === 'POST' && url.pathname === '/api/auth/register') {
        const b = await body();
        const email = String(b.email || '').toLowerCase().trim();
        if (!email.includes('@') || String(b.password || '').length < 8)
          return fail(400, 'Valid email and password (8+ characters) required');
        if (!b.consent) return fail(400, 'Please accept the Terms of Use and Privacy Policy');
        if (await one('SELECT id FROM users WHERE email=?', email))
          return fail(409, 'Account already exists. Please login.');
        const u = await run('INSERT INTO users(email,password_hash,role,created_at) VALUES(?,?,?,?)',
          email, await hashSecret(b.password), 'gym_owner', now());
        const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        let gymCode;
        for (;;) {
          gymCode = 'IV-' + Array.from(crypto.getRandomValues(new Uint8Array(6)))
            .map((n) => chars[n % chars.length]).join('');
          if (!(await one('SELECT id FROM gyms WHERE gym_code=?', gymCode))) break;
        }
        const g = await run(
          `INSERT INTO gyms(owner_user_id,gym_code,qr_token,name,owner_name,city,timing,plan,currency,consent_at,created_at)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
          u.meta.last_row_id, gymCode, randToken(16), b.gym_name || 'My Gym', b.owner_name || '',
          b.city || '', b.timing || '', 'free', b.currency || 'INR', now(), now());
        const token = await createSession(u.meta.last_row_id, g.meta.last_row_id);
        return json(201, { ok: true, token, role: 'gym_owner', gym: publicGym(await getGym(g.meta.last_row_id)) });
      }
      if (method === 'POST' && url.pathname === '/api/auth/login') {
        const b = await body();
        const email = String(b.email || '').toLowerCase().trim();
        const user = await one('SELECT * FROM users WHERE email=?', email);
        if (!user || !(await verifySecret(b.password || '', user.password_hash)))
          return fail(401, 'Wrong email or password');
        const gym = user.role === 'gym_owner'
          ? await one('SELECT * FROM gyms WHERE owner_user_id=?', user.id) : null;
        const token = await createSession(user.id, gym ? gym.id : null);
        return json(200, { ok: true, token, role: user.role, gym: publicGym(gym) });
      }
      if (method === 'POST' && url.pathname === '/api/auth/logout') {
        const auth = request.headers.get('authorization') || '';
        if (auth.startsWith('Bearer '))
          await run('DELETE FROM sessions WHERE token_hash=?', await sha256(auth.slice(7)));
        return json(200, { ok: true });
      }

      // ============ RAZORPAY WEBHOOK (signature-verified only) ============
      if (method === 'POST' && url.pathname === '/api/webhooks/razorpay') {
        if (!env.RAZORPAY_WEBHOOK_SECRET) return fail(503, 'Webhook not configured');
        const raw = await request.text();
        const signature = request.headers.get('x-razorpay-signature') || '';
        const key = await crypto.subtle.importKey('raw',
          new TextEncoder().encode(env.RAZORPAY_WEBHOOK_SECRET),
          { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const expected = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)));
        let diff = expected.length ^ signature.length;
        for (let i = 0; i < Math.min(expected.length, signature.length); i++)
          diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
        if (diff !== 0) return fail(400, 'Invalid signature');
        let event; try { event = JSON.parse(raw); } catch { return fail(400, 'Bad payload'); }
        if (event.event === 'payment.captured' || event.event === 'order.paid') {
          const payment = event.payload && event.payload.payment && event.payload.payment.entity;
          const rzpOrderId = payment && payment.order_id;
          if (rzpOrderId) {
            const order = await one(
              'SELECT * FROM plan_orders WHERE razorpay_order_id=? AND status=?', rzpOrderId, 'pending');
            if (order) {
              await run('UPDATE plan_orders SET status=?, razorpay_payment_id=? WHERE id=?',
                'approved', payment.id || '', order.id);
              await applyPlan(await getGym(order.gym_id), order.plan);
              await audit(null, 'razorpay_payment_captured',
                `order ${order.id} gym ${order.gym_id} plan ${order.plan}`);
            }
          }
        }
        return json(200, { ok: true });
      }

      // ================= OWNER =================
      if (p[0] === 'api' && p[1] === 'owner') {
        const ctx = await ownerCtx();
        if (ctx.error) return ctx.error;
        const { gym } = ctx;
        if (method === 'GET' && url.pathname === '/api/owner/state') {
          const members = await all('SELECT * FROM members WHERE gym_id=? ORDER BY member_number', gym.id);
          const present = await all('SELECT member_id FROM attendance WHERE gym_id=? AND date=?',
            gym.id, now().slice(0, 10));
          return json(200, { ok: true, gym: publicGym(gym), plans: PLANS,
            members, present_today: present.map((x) => x.member_id) });
        }
        if (method === 'POST' && url.pathname === '/api/owner/members') {
          const b = await body();
          if (!b.name) return fail(400, 'Member name required');
          const next = (await one('SELECT COALESCE(MAX(member_number),0)+1 AS n FROM members WHERE gym_id=?', gym.id)).n;
          const months = Math.max(1, Number(b.months) || 1);
          const m = await run(
            `INSERT INTO members(gym_id,member_number,name,phone,goal,fee,expiry_date,created_at)
             VALUES(?,?,?,?,?,?,?,?)`,
            gym.id, next, b.name, b.phone || '', b.goal || '', Number(b.fee) || 0,
            daysFromNow(months * 30).slice(0, 10), now());
          return json(201, { ok: true, member: await one('SELECT * FROM members WHERE id=?', m.meta.last_row_id) });
        }
        if (method === 'DELETE' && p[2] === 'members' && p[3]) {
          const r = await run('DELETE FROM members WHERE id=? AND gym_id=?', p[3], gym.id);
          if (!r.meta.changes) return fail(404, 'Member not found in your gym');
          return json(200, { ok: true });
        }
        if (method === 'POST' && p[2] === 'members' && p[4] === 'freeze') {
          const b = await body();
          const days = Math.max(1, Number(b.days) || 7);
          const m = await one('SELECT * FROM members WHERE id=? AND gym_id=?', p[3], gym.id);
          if (!m) return fail(404, 'Member not found in your gym');
          const newExpiry = new Date(new Date(m.expiry_date).getTime() + days * 864e5).toISOString().slice(0, 10);
          await run('UPDATE members SET expiry_date=?, frozen_until=? WHERE id=?',
            newExpiry, daysFromNow(days).slice(0, 10), m.id);
          return json(200, { ok: true, expiry_date: newExpiry });
        }
        if (method === 'POST' && url.pathname === '/api/owner/plan') {
          const b = await body();
          if (!PLANS[b.plan]) return fail(400, 'Unknown plan');
          if (gym.plan_locked_until && gym.plan_locked_until > now() && b.plan !== gym.plan)
            return fail(409, `Plan is locked until ${gym.plan_locked_until.slice(0, 10)}. ` +
              'Change it through Vault AI help or Support.');
          await applyPlan(gym, b.plan);
          return json(200, { ok: true, gym: publicGym(await getGym(gym.id)) });
        }
        if (method === 'POST' && url.pathname === '/api/owner/vault') {
          const b = await body();
          const q = String(b.message || '').toLowerCase();
          const planMatch = Object.keys(PLANS).find((k) => q.includes(k.replace('_', ' ')) || q.includes(k));
          if ((q.includes('plan') || q.includes('upgrade') || q.includes('change')) && planMatch && planMatch !== gym.plan) {
            const id = randToken(8);
            await run('INSERT INTO plan_proposals(id,gym_id,plan,created_at) VALUES(?,?,?,?)',
              id, gym.id, planMatch, now());
            return json(200, { ok: true, reply:
              `I can change your plan to ${PLANS[planMatch].name} (₹${PLANS[planMatch].price}/month). ` +
              'This works even during the plan lock. Confirm to apply.', proposal_id: id });
          }
          const answers = [
            [/qr|poster|scan/, 'Your permanent entry QR is in Entry QR Poster. Members scan it with their phone camera, enter only their ID number, and attendance is marked. Generate a new QR only if the old poster is lost — the old one stops working immediately.'],
            [/fee|pending|due/, 'Open Members to see expiry dates. Members past expiry show as fees pending; collect the fee there to extend expiry.'],
            [/freeze|pause/, 'You can freeze one member (expiry extends by the frozen days) or pause/freeze the whole gym from Settings.'],
            [/support|human|help/, 'Use Support inside the app — your message reaches the NM Enterprises team by email and the reply comes back there. No phone number is shown in the app.'],
            [/price|plan|cost/, 'Free has occasional ads. Basic ₹299 (14-day trial, first month ₹99), Pro ₹599, Premium ₹999, Premium Plus ₹2,999. Paid plans have no ads and lock for one month.'],
          ];
          const hit = answers.find(([re]) => re.test(q));
          return json(200, { ok: true, reply: hit ? hit[1] :
            'I can help with QR entry, fees, plans, freeze/pause and support. Ask me, for example: "change my plan to pro".' });
        }
        if (method === 'POST' && url.pathname === '/api/owner/vault/confirm') {
          const b = await body();
          const prop = await one('SELECT * FROM plan_proposals WHERE id=? AND gym_id=? AND used=0',
            b.proposal_id || '', gym.id);
          if (!prop) return fail(404, 'Proposal not found or already used');
          await run('UPDATE plan_proposals SET used=1 WHERE id=?', prop.id);
          await applyPlan(gym, prop.plan);
          return json(200, { ok: true, gym: publicGym(await getGym(gym.id)) });
        }
        if (method === 'POST' && url.pathname === '/api/owner/settings') {
          const b = await body();
          if (b.theme) await run('UPDATE gyms SET theme_json=? WHERE id=?', JSON.stringify(b.theme), gym.id);
          if (b.widgets) await run('UPDATE gyms SET widgets_json=? WHERE id=?', JSON.stringify(b.widgets), gym.id);
          if (b.name || b.timing || b.city)
            await run('UPDATE gyms SET name=?, timing=?, city=? WHERE id=?',
              b.name || gym.name, b.timing || gym.timing, b.city || gym.city, gym.id);
          return json(200, { ok: true, gym: publicGym(await getGym(gym.id)) });
        }
        if (method === 'POST' && url.pathname === '/api/owner/qr/regenerate') {
          await run('UPDATE gyms SET qr_token=? WHERE id=?', randToken(16), gym.id);
          return json(200, { ok: true, gym: publicGym(await getGym(gym.id)),
            note: 'Old QR poster no longer works. Print the new poster.' });
        }
        if (method === 'POST' && url.pathname === '/api/owner/support') {
          const b = await body();
          if (!b.message) return fail(400, 'Message required');
          const t = await run('INSERT INTO tickets(gym_id,message,status,created_at) VALUES(?,?,?,?)',
            gym.id, b.message, 'open', now());
          return json(201, { ok: true, ticket_id: t.meta.last_row_id,
            note: 'Sent to NM Enterprises team. Reply comes on your gym email.' });
        }
        if (method === 'POST' && url.pathname === '/api/owner/plan-order') {
          const b = await body();
          if (!PLANS[b.plan] || b.plan === 'free') return fail(400, 'Choose a paid plan');
          if (!b.utr) return fail(400, 'Enter the UPI transaction ID (UTR) after paying');
          const o = await run('INSERT INTO plan_orders(gym_id,plan,amount,utr,status,created_at) VALUES(?,?,?,?,?,?)',
            gym.id, b.plan, PLANS[b.plan].price, b.utr, 'pending', now());
          return json(201, { ok: true, order_id: o.meta.last_row_id,
            note: 'NM team verifies the UPI payment and activates the plan.' });
        }
        if (method === 'POST' && url.pathname === '/api/owner/gym/pause') {
          const b = await body();
          const status = b.action === 'resume' ? 'active' : (b.action === 'freeze' ? 'frozen' : 'paused');
          await run('UPDATE gyms SET status=?, frozen_until=? WHERE id=?',
            status, status === 'frozen' ? daysFromNow(Number(b.days) || 7) : null, gym.id);
          return json(200, { ok: true, gym: publicGym(await getGym(gym.id)) });
        }
        if (method === 'POST' && url.pathname === '/api/owner/gym/delete') {
          const b = await body();
          const user = await one('SELECT * FROM users WHERE id=?', ctx.user.id);
          if (b.confirm !== 'DELETE' || !(await verifySecret(b.password || '', user.password_hash)))
            return fail(400, 'Type DELETE and enter your password to delete the gym');
          await run('DELETE FROM attendance WHERE gym_id=?', gym.id);
          await run('DELETE FROM members WHERE gym_id=?', gym.id);
          await run('DELETE FROM gyms WHERE id=?', gym.id);
          await run('DELETE FROM sessions WHERE user_id=?', ctx.user.id);
          return json(200, { ok: true, note: 'Gym and its data deleted.' });
        }
        if (method === 'POST' && url.pathname === '/api/owner/otp/request') {
          const b = await body();
          const destination = b.destination || ctx.user.email;
          const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
          // Automatic email OTP when a free-tier provider key is set as a
          // secret (RESEND_API_KEY or BREVO_API_KEY). Otherwise manual
          // fallback: empty code_hash = admin generates/sends the code.
          let sent = false;
          try {
            if (env.RESEND_API_KEY) {
              const r = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  from: env.OTP_FROM_EMAIL || 'IronVault <onboarding@resend.dev>',
                  to: [destination], subject: 'Your IronVault OTP',
                  text: `Your IronVault OTP is ${code}. Valid 10 minutes. Powered by NM Enterprises.`,
                }),
              });
              sent = r.ok;
            } else if (env.BREVO_API_KEY && env.OTP_FROM_EMAIL) {
              const r = await fetch('https://api.brevo.com/v3/smtp/email', {
                method: 'POST',
                headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  sender: { email: env.OTP_FROM_EMAIL }, to: [{ email: destination }],
                  subject: 'Your IronVault OTP',
                  textContent: `Your IronVault OTP is ${code}. Valid 10 minutes. Powered by NM Enterprises.`,
                }),
              });
              sent = r.ok;
            }
          } catch { sent = false; }
          await run('INSERT INTO otps(gym_id,channel,destination,code_hash,expires_at,created_at) VALUES(?,?,?,?,?,?)',
            gym.id, 'email', destination, sent ? await sha256(code) : '',
            new Date(Date.now() + 10 * 60e3).toISOString(), now());
          return json(201, { ok: true, automatic: sent, note: sent
            ? 'OTP sent to your email. Valid 10 minutes.'
            : 'OTP requested. NM team sends the code (automatic email not connected yet).' });
        }
        if (method === 'POST' && url.pathname === '/api/owner/otp/verify') {
          const b = await body();
          const row = await one(
            "SELECT * FROM otps WHERE gym_id=? AND code_hash!='' ORDER BY id DESC LIMIT 1", gym.id);
          if (!row || row.expires_at < now() || row.code_hash !== await sha256(String(b.code || '')))
            return fail(400, 'Wrong or expired OTP');
          await run("UPDATE otps SET code_hash='' WHERE id=?", row.id);
          await audit(ctx.user, 'otp_verified', `gym ${gym.id}`);
          return json(200, { ok: true, note: 'Email verified.' });
        }
        if (method === 'GET' && url.pathname === '/api/owner/payment-config') {
          return json(200, { ok: true,
            razorpay_enabled: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
            razorpay_key_id: env.RAZORPAY_KEY_ID || null,
            manual_upi: true });
        }
        if (method === 'POST' && url.pathname === '/api/owner/razorpay/order') {
          if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET)
            return fail(503, 'Online payment not connected yet. Use UPI UTR payment below.');
          const b = await body();
          if (!PLANS[b.plan] || b.plan === 'free') return fail(400, 'Choose a paid plan');
          const amount = PLANS[b.plan].price * 100; // paise
          const r = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`),
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ amount, currency: 'INR',
              receipt: `gym${gym.id}-${Date.now()}`,
              notes: { gym_id: String(gym.id), plan: b.plan } }),
          });
          const order = await r.json().catch(() => ({}));
          if (!r.ok || !order.id) return fail(502, 'Payment gateway error. Try UPI UTR payment.');
          const o = await run(
            'INSERT INTO plan_orders(gym_id,plan,amount,utr,razorpay_order_id,status,created_at) VALUES(?,?,?,?,?,?,?)',
            gym.id, b.plan, PLANS[b.plan].price, '', order.id, 'pending', now());
          return json(201, { ok: true, order_id: o.meta.last_row_id,
            razorpay_order_id: order.id, amount, currency: 'INR',
            key_id: env.RAZORPAY_KEY_ID, gym_name: gym.name, email: ctx.user.email });
        }
        return fail(404, 'Not found');
      }

      // ================= MEMBER PORTAL (public, QR token) =================
      if (p[0] === 'api' && p[1] === 'member' && p[2] && p[3]) {
        const g = await one('SELECT * FROM gyms WHERE gym_code=?', p[2]);
        const valid = g && g.qr_token === p[3];
        if (method === 'GET' && p[4] === 'info') {
          if (!valid) return fail(410, 'This is an old QR code and it no longer works. Ask your gym for the new poster.');
          return json(200, { ok: true, gym_name: g.name, timing: g.timing, status: g.status });
        }
        if (method === 'POST' && p[4] === 'checkin') {
          if (!valid) return fail(410, 'This is an old QR code and it no longer works.');
          const b = await body();
          const num = parseInt(String(b.member_number || '').replace(/\D/g, ''), 10);
          const ip = request.headers.get('cf-connecting-ip') || 'unknown';
          const m = Number.isFinite(num)
            ? await one('SELECT * FROM members WHERE gym_id=? AND member_number=?', g.id, num) : null;
          if (rateLimited(`${ip}:${g.id}`, !m)) return fail(429, 'Too many attempts. Try again later.');
          if (!m) return fail(404, 'Member ID not found. Check your ID number.');
          if (g.status !== 'active') return fail(403, `Gym is currently ${g.status}.`);
          const today = now().slice(0, 10);
          await run('INSERT OR IGNORE INTO attendance(gym_id,member_id,date,created_at) VALUES(?,?,?,?)',
            g.id, m.id, today, now());
          const expired = m.expiry_date < today;
          const daysLeft = Math.ceil((new Date(m.expiry_date) - new Date(today)) / 864e5);
          return json(200, { ok: true, name: m.name, attendance: 'marked',
            status: expired ? 'rose' : (daysLeft <= 5 ? 'amber' : 'green'),
            expiry_date: m.expiry_date });
        }
        return fail(404, 'Not found');
      }

      // ================= NM ADMIN (nm_admin ONLY, server-enforced) =================
      if (p[0] === 'api' && p[1] === 'admin') {
        const { user: admin, error } = await requireRole('nm_admin');
        if (error) return error;
        if (method === 'GET' && url.pathname === '/api/admin/overview') {
          const gymRows = await all('SELECT * FROM gyms ORDER BY created_at');
          const gyms = [];
          for (const g of gymRows) {
            gyms.push({ ...publicGym(g),
              members: await all('SELECT id,member_number,name,expiry_date FROM members WHERE gym_id=? ORDER BY member_number', g.id) });
          }
          return json(200, { ok: true, gyms,
            tickets: await all('SELECT * FROM tickets ORDER BY id DESC LIMIT 100'),
            plan_orders: await all('SELECT * FROM plan_orders ORDER BY id DESC LIMIT 100'),
            otp_requests: await all("SELECT id,gym_id,channel,destination,created_at FROM otps WHERE code_hash='' ORDER BY id DESC"),
            audit_log: await all('SELECT * FROM audit_log ORDER BY id DESC LIMIT 100'),
          });
        }
        if (method === 'POST' && p[2] === 'tickets' && p[4] === 'reply') {
          const b = await body();
          await run('UPDATE tickets SET reply=?, status=? WHERE id=?', b.reply || '', 'replied', p[3]);
          await audit(admin, 'ticket_reply', `ticket ${p[3]}`);
          return json(200, { ok: true });
        }
        if (method === 'POST' && url.pathname === '/api/admin/otp/generate') {
          const b = await body();
          const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
          await run("UPDATE otps SET code_hash=?, expires_at=? WHERE gym_id=? AND code_hash=''",
            await sha256(code), new Date(Date.now() + 10 * 60e3).toISOString(), b.gym_id);
          await audit(admin, 'otp_generate', `gym ${b.gym_id}`);
          return json(200, { ok: true, code, note: 'Send this code to the gym owner. Valid 10 minutes.' });
        }
        if (method === 'POST' && p[2] === 'plan-orders' && p[4] === 'review') {
          const b = await body();
          const order = await one('SELECT * FROM plan_orders WHERE id=?', p[3]);
          if (!order) return fail(404, 'Order not found');
          const status = b.decision === 'approve' ? 'approved' : 'rejected';
          await run('UPDATE plan_orders SET status=? WHERE id=?', status, p[3]);
          if (status === 'approved') await applyPlan(await getGym(order.gym_id), order.plan);
          await audit(admin, 'plan_order_' + status, `order ${p[3]} gym ${order.gym_id} plan ${order.plan}`);
          return json(200, { ok: true, status });
        }
        if (method === 'POST' && p[2] === 'gyms' && p[4] === 'plan') {
          const b = await body();
          if (!PLANS[b.plan]) return fail(400, 'Unknown plan');
          await applyPlan(await getGym(p[3]), b.plan);
          await audit(admin, 'admin_plan_change', `gym ${p[3]} -> ${b.plan}`);
          return json(200, { ok: true });
        }
        if (method === 'POST' && p[2] === 'gyms' && p[4] === 'reset-pin') {
          await run('UPDATE gyms SET pin_hash=NULL WHERE id=?', p[3]);
          await audit(admin, 'pin_reset', `gym ${p[3]}`);
          return json(200, { ok: true, note: 'Owner can set a new PIN.' });
        }
        return fail(404, 'Not found');
      }

      // ================= STATIC PORTALS =================
      const staticMap = { '/': '/index.html', '/admin': '/admin.html', '/terms': '/terms.html' };
      let assetPath = staticMap[url.pathname];
      if (p[0] === 'member') assetPath = '/member.html';
      if (assetPath) { const r = __serveAsset(assetPath); if (r) return r; }
      { const r = __serveAsset(url.pathname); if (r) return r; }
      return fail(404, 'Not found');
    } catch (e) {
      console.error(e);
      return fail(500, 'Server error');
    }
  },
};
