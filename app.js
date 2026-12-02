/* =====================================================================
   Simulador universal de subestaciones · Interfaz
   Creado por Santiago Alfonso Tinoco Pachón (Escuela Colombiana de Ingeniería).
   ===================================================================== */
{
"use strict";
const S=window.SUBE,T=window.TOPO,PA=window.PATIO,CAT=window.CATALOGO;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(n,d=2)=>n==null||!isFinite(n)?"—":Number(n).toLocaleString("es-CO",{minimumFractionDigits:d,maximumFractionDigits:d});
const UIKEY="sube-universal-ui-v1";
const UM_KV={72.5:66,123:115,145:138,245:230};

/* ---------------- Estado ---------------- */
const DEF_UI={cfg:"bpt",um:123,nL:3,nT:2,nR:1,lineSrc:false,tab:"sld",dpsFam:"abbQ",free:false,fc:true,insp:false,showZone:false,showGrid:false,nsWires:true,masts:false,mastH:3};
let ui=Object.assign({},DEF_UI);try{Object.assign(ui,JSON.parse(localStorage.getItem(UIKEY)||"{}"));}catch(e){}
let C=S.load();
/* valores iniciales genéricos (el ejemplo Termales se carga con su botón) */
/* malla inicial: diseño con división de corriente calculada (cables de guarda, IEEE 80 cl. 15.9), que cumple */
if(!C._init){C.dis.Wb=0;C.ais.ins="sie074";C.ais.extra=0;C._init=1;}
const saveAll=()=>{try{localStorage.setItem(UIKEY,JSON.stringify(ui));}catch(e){}S.save(C);};
let G,sw,R={},logs=[],sel=null,faultRes=null;

/* ---------------- Cálculo encadenado ---------------- */
function compute(){
  C.g.um=+ui.um;
  /* 1. pararrayos: Rn de la coordinación y primer Ur del fabricante que la supera */
  let a=S.calcAis(C.g,C.ais);
  const pick=CAT.dpsPick(ui.dpsFam,a.Rn)||CAT.dpsPick("abbQ",a.Rn);
  if(pick){C.ais.ur=pick.ur;C.ais.npr=pick.upl;C.ais.npm=pick.ups;}
  a=S.calcAis(C.g,C.ais);a.pick=pick;
  /* 2. distancias con el BIL elegido */
  const bils=S.BIL_IEC[C.g.um]||[550];
  C.dis.BIL=a.BIL||bils[bils.length-1];
  const d=S.calcDis(C.g,C.dis);
  /* 3. geometría del patio */
  const Sf=d.SfA,strLen=(a.lon||1300)/1000+0.9;
  const Wb=C.dis.Wb>0?C.dis.Wb:Math.ceil(d.WbMin*2-1e-9)/2;
  const P={Sf,Wb,u:Math.max(3,2.1*Sf),heq:d.heqA,hb:d.hbA,am:d.amarreA,hrem:d.hremA,dff:d.dffA,Bd:Sf+d.DfeA,Lds:0.8*Sf+0.6,Lcb:0.6*Sf+0.6,strLen,trH:3.2+0.01*C.g.um,disc:a.A&&a.A.tipo==="disco"};
  P.hx=P.hb+P.dff+0.5;
  P.hgAuto=Math.ceil((Math.max(P.am,P.hx)+strLen+2.5)*2)/2;P.hg=C.shd.hg>0?C.shd.hg:P.hgAuto;
  P.nsWires=ui.nsWires;P.masts=ui.masts;P.mastH=ui.mastH;
  /* 4. apantallamiento */
  const sh=S.calcShd(Object.assign({},C.shd,{hw:P.hg}),C.dis.BIL,P.heq);
  /* 5. malla */
  const m=S.calcMal(C.mal);
  R={a,d,P,sh,m};return R;}

function rebuild(){
  G=T.build(ui.cfg,ui.nL,ui.nT,ui.nR);sw=T.normalState(G);faultRes=null;sel=null;
  R.L=PA.layout(G,R.P);R.prot=null;}

/* ---------------- Pestañas ---------------- */
const TABS=[["sld","⌁","Unifilar"],["p3d","▣","Patio 3D"],["ied","▤","Sala de control (IED)"],["cmp","⇆","Comparar"],["ais","⫶","Aisladores"],["dis","↔","Distancias"],["mal","#","Malla de tierra"],["shd","ϟ","Apantallamiento"],["ter","★","Ejemplo Termales"],["about","ⓘ","Acerca de"]];
function tabs(){$("#tabs").innerHTML=TABS.map(([k,ic,t])=>`<button class="tab" role="tab" type="button" data-tab="${k}" aria-selected="${ui.tab===k}"><span class="ic">${ic}</span>${t}</button>`).join("");}
$("#tabs").addEventListener("click",e=>{const b=e.target.closest(".tab");if(!b)return;ui.tab=b.dataset.tab;saveAll();tabs();render();});

/* ---------------- Barra de configuración ---------------- */
$("#cCfg").innerHTML=T.ORDER.map(k=>`<option value="${k}">${T.CONFIGS[k].n}</option>`).join("");
function syncBar(){$("#cCfg").value=ui.cfg;$("#cUm").value=String(ui.um);$("#cSrc").checked=ui.lineSrc;
  const nb=G?G.cs.length+G.bays.filter(b=>b.kind!=="c"&&b.kind!=="dia").length:0;
  $("#hKV").textContent=UM_KV[ui.um]+" kV";$("#cfgline").innerHTML=`Configuración: <b>${esc(T.CONFIGS[ui.cfg].n.toLowerCase())}</b> · ${nb} bahía${nb===1?"":"s"}${G&&G.ties&&G.ties.length?` + ${G.ties.length} unión${G.ties.length===1?"":"es"} transversal${G.ties.length===1?"":"es"}`:""}`;
  const d=$("#bDid");d.setAttribute("aria-pressed",ui.free);d.textContent="⚡ Modo didáctico: "+(ui.free?"encendido":"apagado");
  $("#bTheme").textContent=document.documentElement.dataset.theme==="dark"?"Tema claro":"Tema oscuro";
  document.querySelectorAll(".step").forEach(s=>s.querySelector("span").textContent=ui[s.dataset.k]);}
const LIM={nL:[1,12],nT:[0,8],nR:[0,4]};const RING=k=>k==="ani"||k==="msh";
document.querySelectorAll(".step").forEach(s=>s.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const k=s.dataset.k,dv=b.textContent==="+"?1:-1;
  let v=ui[k]+dv;v=Math.max(LIM[k][0],Math.min(LIM[k][1],v));if(k!=="nR"&&ui.nL+ui.nT+(v-ui[k])<1)return;
  if(RING(ui.cfg)&&k!=="nR"&&ui.nL+ui.nT+(v-ui[k])>10){toast(ui.cfg==="msh"?"La malla se limita a 10 circuitos en el simulador.":"El anillo se limita a 10 circuitos en el simulador (en la práctica, 6 a 8).");return;}
  ui[k]=v;change(true);}));
$("#cCfg").addEventListener("change",e=>{ui.cfg=e.target.value;if(RING(ui.cfg)&&ui.nL+ui.nT>10){ui.nL=Math.min(ui.nL,6);ui.nT=Math.min(ui.nT,2);}change(true,true);});
$("#cUm").addEventListener("change",e=>{ui.um=+e.target.value;change(true,true);});
$("#cSrc").addEventListener("change",e=>{ui.lineSrc=e.target.checked;change(false);});
$("#bTermales").addEventListener("click",()=>{loadTermales();});
$("#bReset").addEventListener("click",()=>{ui=Object.assign({},DEF_UI,{tab:ui.tab});C=JSON.parse(JSON.stringify(S.DEF));C._init=0;try{localStorage.removeItem(S.KEY);}catch(e){}
  C.dis.Wb=0;C.ais.ins="sie074";C.ais.extra=0;C._init=1;change(true,true);toast("Valores iniciales restablecidos.");});
$("#bTheme").addEventListener("click",()=>{const r=document.documentElement;r.dataset.theme=r.dataset.theme==="dark"?"light":"dark";try{localStorage.setItem("sube-universal-theme",r.dataset.theme);}catch(e){}syncBar();render();});
$("#bNorm").addEventListener("click",()=>{faultRes=null;sw=T.normalState(G);log("Estado normal restablecido: todo como en operación.");render();});
$("#bDid").addEventListener("click",()=>{ui.free=!ui.free;saveAll();log(ui.free?"Modo didáctico encendido: enclavamientos desactivados.":"Modo didáctico apagado: enclavamientos activos.",ui.free?"bad":"");syncBar();render();});
function guide(on){$("#guide").hidden=!on;if(on)setTimeout(()=>$("#gOk").focus(),30);}
$("#bHelp").addEventListener("click",()=>guide(true));
$("#gOk").addEventListener("click",()=>{try{localStorage.setItem("sube-universal-guia",$("#gNo").checked?"no":"si");}catch(e){}guide(false);});
$("#guide").addEventListener("click",e=>{if(e.target.id==="guide")guide(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#guide").hidden)guide(false);const st=document.querySelector(".stage.fs");if(st)setFS(false);}});
function setFS(on){const st=document.querySelector("#stage3d");if(!st)return;st.classList.toggle("fs",on);const b=$("#bFS");if(b)b.textContent=on?"✕ Salir de pantalla completa":"⛶ Pantalla completa";if(scene)setTimeout(()=>scene.size(),60);}

function change(topo,cam){compute();if(topo)rebuild();else{R.L=PA.layout(G,R.P);R.prot=null;}if(cam)camReset=true;saveAll();syncBar();render();}
let camReset=true;
function toast(t){log(t,"bad");if(ui.tab==="sld"||ui.tab==="p3d")renderSide();}
const BUSN={B1:"Barra 1",B2:"Barra 2",BP:"Barra principal",BT:"Barra de transferencia",B1A:"Barra 1, sección A",B1B:"Barra 1, sección B"};
function bayName(b){const c=G.act.find(c=>c.id===b);if(c)return `Bahía ${b} · ${c.type==="T"?"Transformador":"Línea"}`;
  if(b==="AT")return "Bahía de transferencia";if(b==="AC")return "Bahía de acople";if(b==="SEC")return "Seccionamiento de barra";
  if(/^D\d/.test(b))return "Diámetro "+b.slice(1);if(/^S\d/.test(b))return (ui.cfg==="msh"?"Lado de la malla ":"Lado del anillo ")+b.slice(1);if(/^X\d/.test(b))return "Unión transversal "+b.slice(1);return "Bahía "+b;}
/* barras a las que está unido un circuito por equipos cerrados */
function busesOf(ck){const adj=T.adjacency(G,sw),seen=new Set([ck]),q=[ck],out=new Set();
  while(q.length){const n=q.pop();if(G.buses.includes(n)){out.add(n);continue;}for(const [m] of adj[n]||[])if(!seen.has(m)){seen.add(m);q.push(m);}}return G.buses.filter(b=>out.has(b));}
function log(text,cls){const d=new Date();logs.unshift({t:d.toTimeString().slice(0,8),text,cls});logs=logs.slice(0,60);}

/* ---------------- Ejemplo Termales ---------------- */
function loadTermales(){
  Object.assign(ui,{cfg:"bpt",um:123,nL:3,nT:2,nR:1,lineSrc:false,dpsFam:"sie3el2"});
  C=JSON.parse(JSON.stringify(S.DEF));C._init=1;
  C.dis.Wb=11;C.ais.ins="a523";C.ais.extra=5;
  /* malla: diseño final (Informe Final, Sf = 1 por criterio del docente). El relleno FAVIGEL (80/100 Ω·m) no se modela aquí: ver la pestaña del ejemplo */
  Object.assign(C.mal,{sfMode:"man",Sf:1,If:31.5,XR:14.9,Cp:1,tf:1,tc:1,ts:1,rho:800,rhos:8534.4,hs:0.35,Lx:116,Ly:108.3,D:5.5,h:0.75,size:"250",nR:55,LR:3,rodPos:"esq"});
  change(true,true);log("Se cargó el ejemplo S/E Termales 115 kV: barra principal + transferencia, 3 líneas, 2 bancos de autotransformadores y 1 reserva.");render();}

/* =================== Unifilar =================== */
function energ(){const opt={lineSrc:ui.lineSrc};let E=T.energized(G,sw,opt);if(faultRes)faultRes.dead.forEach(n=>E.delete(n));return E;}
function sldSVG(){
  const D=T.sld(G),E=energ(),dead=faultRes?faultRes.dead:new Set();
  const fc=ui.fc,col=n=>dead.has(n)?"var(--fault)":E.has(n)?(fc?"var(--fcE)":"var(--energ)"):(fc?"var(--fcD)":"var(--dead)");
  const swc=on=>fc?"var(--ink)":on?"var(--closed)":"var(--open)";
  let s=`<svg id="sld" viewBox="0 0 ${D.W} ${D.H}" width="${D.W}" height="${D.H}" role="img" aria-label="Diagrama unifilar de la configuración ${esc(G.C.n)}">`;
  D.bus.forEach(b=>{s+=`<line x1="${b.x0}" y1="${b.y}" x2="${b.x1}" y2="${b.y}" stroke="${col(b.id)}" stroke-width="${E.has(b.id)?5:4}" stroke-linecap="round"/><text x="${b.x0}" y="${b.y-8}" font-size="13" font-weight="700">${esc(b.lab||b.id)}</text>`;});
  D.wire.forEach(w=>{s+=`<polyline points="${w.pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${col(w.node)}" stroke-width="${E.has(w.node)?3:2.2}" stroke-linecap="round" stroke-linejoin="round"/>`;});
  D.sw.forEach(o=>{const x=G.byId[o.id],on=!!sw[o.id],mx=(o.x1+o.x2)/2,my=(o.y1+o.y2)/2,vert=Math.abs(o.x1-o.x2)<1,L=Math.hypot(o.x2-o.x1,o.y2-o.y1),cA=col(x.a),cB=col(x.b),isSel=sel===o.id;
    let g=`<g class="el${isSel?" sel":""}" data-sw="${o.id}" tabindex="0" role="button" aria-label="${esc(o.id)} ${on?"cerrado":"abierto"}">`;
    g+=`<rect class="hit" x="${Math.min(o.x1,o.x2)-14}" y="${Math.min(o.y1,o.y2)-6}" width="${Math.abs(o.x2-o.x1)+28}" height="${Math.abs(o.y2-o.y1)+12}" fill="transparent" rx="3"/>`;
    if(x.type==="CB"){const w=vert?18:L*0.55,h=vert?L*0.55:18;
      g+=`<line x1="${o.x1}" y1="${o.y1}" x2="${vert?o.x1:mx-w/2}" y2="${vert?my-h/2:o.y1}" stroke="${cA}" stroke-width="2.4"/><line x1="${vert?o.x2:mx+w/2}" y1="${vert?my+h/2:o.y2}" x2="${o.x2}" y2="${o.y2}" stroke="${cB}" stroke-width="2.4"/>`;
      g+=`<rect x="${mx-w/2}" y="${my-h/2}" width="${w}" height="${h}" rx="2" fill="${on?swc(1):fc?"var(--panel)":"var(--panel)"}" stroke="${swc(on)}" stroke-width="2.4"/>`;}
    else{const a=vert?[o.x1,o.y1]:[o.x1,o.y1],b=[o.x2,o.y2],k=0.22;
      const p1=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],p2=[a[0]+(b[0]-a[0])*(1-k),a[1]+(b[1]-a[1])*(1-k)];
      g+=`<line x1="${a[0]}" y1="${a[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="${cA}" stroke-width="2.4"/><line x1="${p2[0]}" y1="${p2[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${cB}" stroke-width="2.4"/>`;
      const ang=on?0:0.5,dx=p2[0]-p1[0],dy=p2[1]-p1[1],q=[p1[0]+dx*Math.cos(ang)-dy*Math.sin(ang)*(vert?1:-1),p1[1]+dy*Math.cos(ang)+dx*Math.sin(ang)*(vert?1:-1)];
      g+=`<line x1="${p1[0]}" y1="${p1[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${swc(on)}" stroke-width="3" stroke-linecap="round"/><circle cx="${p2[0]}" cy="${p2[1]}" r="2.4" fill="var(--ink)"/>`;}
    const left=vert&&((["bpt","dbt","dby"].includes(ui.cfg)&&/^(52-|89L-|89B-)/.test(o.id)&&!/^52-A[TC]/.test(o.id))||/^89B1-|^89-AT1$|^89-AC1$/.test(o.id));
    const tx=vert?(left?o.x1-(x.type==="CB"?13:7):o.x1+(x.type==="CB"?13:7)):mx,ty=vert?my+3:o.y1-(x.type==="CB"?15:9);
    g+=`<text class="code" x="${tx}" y="${ty}" text-anchor="${vert?(left?"end":"start"):"middle"}">${esc(o.id)}</text></g>`;s+=g;});
  D.ck.forEach(c=>{const x=c.x,y=c.y,dir=c.dir;
    if(c.type==="R"){s+=`<rect x="${x-20}" y="${y}" width="40" height="70" fill="none" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="${x}" y="${y+40}" font-size="12" text-anchor="middle" fill="var(--muted)">${esc(c.id)}</text><text x="${x}" y="${y+86}" font-size="11" text-anchor="middle" style="fill:var(--muted)">reserva</text>`;return;}
    const cc=col(c.node);
    const vec={down:[0,1],up:[0,-1],left:[-1,0],right:[1,0]}[dir];
    if(c.type==="T"){const cx=x+vec[0]*13,cy=y+vec[1]*13,cx2=x+vec[0]*30,cy2=y+vec[1]*30;s+=`<circle cx="${cx}" cy="${cy}" r="13" fill="none" stroke="${cc}" stroke-width="2.4"/><circle cx="${cx2}" cy="${cy2}" r="13" fill="none" stroke="var(--muted)" stroke-width="2.4"/>`;
      s+=`<text x="${x+vec[0]*56+(vec[0]===0?0:0)}" y="${y+vec[1]*56+4+(vec[1]===0?-18:0)}" font-size="13" font-weight="600" text-anchor="middle">${esc(c.id)}</text>`;}
    else{const ex=x+vec[0]*34,ey=y+vec[1]*34;s+=`<line x1="${x}" y1="${y}" x2="${ex}" y2="${ey}" stroke="${cc}" stroke-width="2.4"/><polygon points="${ex+vec[0]*8},${ey+vec[1]*8} ${ex-vec[1]*6},${ey-vec[0]*6} ${ex+vec[1]*6},${ey+vec[0]*6}" fill="${cc}"/>`;
      s+=`<text x="${x+vec[0]*54}" y="${y+vec[1]*54+4+(vec[1]===0?-14:0)}" font-size="13" font-weight="600" text-anchor="middle">${esc(c.id)}</text>`;}});
  D.lab.forEach(l=>s+=`<text x="${l.x}" y="${l.y}" font-size="12" text-anchor="middle" style="fill:var(--muted)">${esc(l.t)}</text>`);
  return s+"</svg>";}

function operate(id){const x=G.byId[id];if(!x)return;
  if(ui.insp){sel=id;render();return;}
  if(faultRes){log("Primero restablezca el estado después de la falla.","bad");sel=id;render();return;}
  if(x.type==="DS"&&!ui.free){const r=T.dsAllowed(G,sw,x,{lineSrc:ui.lineSrc});if(!r.ok){log("Enclavamiento: "+r.why,"bad");sel=id;render();return;}}
  sw[id]=sw[id]?0:1;log(`${id} ${sw[id]?"cerrado":"abierto"}${ui.free&&x.type==="DS"?" (modo didáctico)":""}`);sel=id;render();}

function renderSide(){const el=$("#side");if(!el)return;const E=energ(),srv=T.served(G,E),dead=faultRes?faultRes.dead:new Set();
  let h="";
  if(sel){const x=G.byId[sel],on=!!sw[sel],r=x.type==="DS"?T.dsAllowed(G,sw,x,{lineSrc:ui.lineSrc}):{ok:true};
    h+=`<div class="card"><h3>Equipo seleccionado</h3><div class="selcode">${esc(sel)}</div><div class="hint">${esc(x.role)} · ${x.type==="CB"?"interruptor (52)":"seccionador (89)"} · ${esc(bayName(x.bay))}</div>
      <p style="margin:8px 0"><span class="chip ${on?"closed":"open"}">${on?"Cerrado":"Abierto"}</span> <span class="chip ${E.has(x.a)||E.has(x.b)?"en":"dead"}">${E.has(x.a)||E.has(x.b)?"Energizado":"Sin tensión"}</span></p>
      <button class="btn primary" id="bOp" type="button">${on?"Abrir":"Cerrar"} ${esc(sel)}</button>
      ${x.type==="DS"&&!ui.free?`<p class="msg ${r.ok?"":"no"}">${esc(r.why||"")}</p>`:""}${x.type==="DS"&&ui.free?'<p class="msg no">Modo didáctico: los enclavamientos están apagados.</p>':""}</div>`;}
  else h+=`<div class="card"><h3>Equipo seleccionado</h3><p class="hint" style="margin:0">Toque un equipo en el unifilar o en el patio 3D. Pase a <b>Inspeccionar</b> para ver datos sin maniobrar.</p></div>`;
  /* estado de bahías */
  const rows=[];
  G.buses.forEach(b=>{const en=E.has(b),f=dead.has(b);rows.push(`<li><code>${esc(b)}</code><span>${esc(BUSN[b]||b)}</span><span class="chip ${f?"no":en?"en":"dead"}" ${f?'style="color:var(--fault)"':""}>${f?"En falla":en?"Energizada":"Sin tensión"}</span></li>`);});
  G.cs.forEach(c=>{if(c.type==="R"){rows.push(`<li><code>${esc(c.id)}</code><span>Reserva<small>espacio para bahía futura</small></span><span class="chip dead">Futura</span></li>`);return;}
    const en=E.has(c.ck),bs=G.buses.length?busesOf(c.ck):[],sub=G.buses.length?(bs.length?bs.join(" + "):"desconectada"):(ui.cfg==="msh"?"en la malla":"en el anillo");
    rows.push(`<li><code>${esc(c.id)}</code><span>${c.type==="T"?"Transformador":"Línea"}<small>${esc(sub)}</small></span><span class="chip ${en?"en":"dead"}">${en?"Energizada":"Sin tensión"}</span></li>`);});
  h+=`<div class="card"><h3>Estado de bahías</h3><ul class="bstat">${rows.join("")}</ul>
    <p class="hint" style="margin:8px 0 0">Fuentes: ${ui.lineSrc?"transformadores y líneas":"transformadores (alimentados desde su lado de alta)"}. Líneas sin servicio: <b>${srv.filter(s=>!s.ok).map(s=>s.id).join(", ")||"ninguna"}</b>.</p></div>`;
  const locs=G.buses.map(b=>`<option value="bus:${b}">Falla en barra ${b}</option>`).concat(G.act.map(c=>`<option value="ck:${c.id}">Falla en ${c.type==="T"?"transformador":"línea"} ${c.id}</option>`));
  h+=`<div class="card"><h3>Simular una falla</h3><label class="hint">Lugar<br><select id="fLoc" style="width:100%">${locs.join("")}</select></label>
    <label class="hint" style="display:block;margin-top:6px">Interruptor que no abre (50BF)<br><select id="fStuck" style="width:100%"><option value="">Ninguno: todos abren</option></select></label>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn red" id="bFault" type="button">Simular</button>${faultRes?'<button class="btn" id="bClr" type="button">Restablecer</button>':""}</div>
    ${faultRes?`<p class="msg no">Disparan: ${faultRes.trip.map(esc).join(", ")||"ninguno"}${faultRes.bf.length?`. Falla de interruptor en ${esc(faultRes.stuck)}: el 50BF dispara además ${faultRes.bf.map(esc).join(", ")}`:""}. Quedan sin servicio: ${srv.filter(s=>!s.ok).map(s=>s.id).join(", ")||"ninguna línea"}.</p>`:""}</div>`;
  h+=`<div class="card"><h3>Mantenimiento de un interruptor</h3><ol style="margin:0;padding-left:18px;font-size:14px">${T.MANIOBRA[ui.cfg].map(t=>`<li>${esc(t)}</li>`).join("")}</ol></div>`;
  h+=`<div class="card"><h3>Bitácora de maniobras</h3><ul class="log">${logs.map(l=>`<li class="${l.cls||""}"><time>${l.t}</time>${esc(l.text)}</li>`).join("")||'<li class="hint">Sin maniobras todavía.</li>'}</ul></div>`;
  el.innerHTML=h;
  const fl=$("#fLoc");const updStuck=()=>{const [k,v]=fl.value.split(":");const r=T.fault(G,sw,k==="bus"?{bus:v}:{ck:v});$("#fStuck").innerHTML='<option value="">Ninguno: todos abren</option>'+r.trip.map(id=>`<option>${esc(id)}</option>`).join("");};
  fl.addEventListener("change",updStuck);updStuck();
  $("#bFault").onclick=()=>{const [k,v]=fl.value.split(":");const r=T.fault(G,sw,k==="bus"?{bus:v}:{ck:v},$("#fStuck").value||null);sw=r.st;faultRes=r;r.loc={k,v};iedAck=false;
    log(`Falla en ${k==="bus"?"barra":"circuito"} ${v}: disparan ${r.trip.join(", ")||"ninguno"}${r.bf.length?"; 50BF: "+r.bf.join(", "):""}`,"bad");render();};
  if($("#bClr"))$("#bClr").onclick=()=>{faultRes=null;sw=T.normalState(G);log("Falla despejada: estado normal restablecido.");render();};
  if($("#bOp"))$("#bOp").onclick=()=>{const i=ui.insp;ui.insp=false;operate(sel);ui.insp=i;};}

/* barra de modo (común al unifilar y al patio 3D) y bahía del equipo seleccionado */
function opBar(){return `<div class="seg" role="group" aria-label="Modo de clic"><button type="button" data-mode="op" aria-pressed="${!ui.insp}">Operar</button><button type="button" data-mode="in" aria-pressed="${ui.insp}">Inspeccionar</button></div>`;}
function didChk(){return `<label class="chk hint"><input type="checkbox" id="didac" ${ui.free?"checked":""}> Modo didáctico (sin enclavamientos)</label>`;}
function modeHint(){return `<span class="hint" style="flex-basis:100%">${ui.insp?"Clic en un equipo para ver sus datos, sin maniobrar.":"Clic en un interruptor o seccionador para abrirlo o cerrarlo. Los enclavamientos bloquean maniobras inseguras."}</span>`;}
function bayBar(){const b=sel?G.byId[sel].bay:null;
  if(!b)return `<div class="baybar"><h3>${esc(G.C.n)}</h3><span class="hint">Seleccione un equipo para ver su bahía y el estado de sus equipos.</span></div>`;
  const list=G.sw.filter(s=>s.bay===b);
  return `<div class="baybar"><h3>${esc(bayName(b))}</h3>${list.map(s=>`<span class="sw" data-pick="${esc(s.id)}" role="button" tabindex="0">${esc(s.id)}<span class="chip ${sw[s.id]?"closed":"open"}">${sw[s.id]?"Cerrado":"Abierto"}</span></span>`).join("")}<span class="why">${esc(G.byId[sel].role)}${G.byId[sel].type==="DS"&&!ui.free?" · "+esc(T.dsAllowed(G,sw,G.byId[sel],{lineSrc:ui.lineSrc}).why):""}</span></div>`;}
function bindOpBar(){document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{ui.insp=b.dataset.mode==="in";saveAll();render();});
  const d=$("#didac");if(d)d.onchange=e=>{ui.free=e.target.checked;saveAll();log(ui.free?"Modo didáctico encendido: enclavamientos desactivados.":"Modo didáctico apagado: enclavamientos activos.",ui.free?"bad":"");syncBar();render();};
  document.querySelectorAll("[data-fc]").forEach(b=>b.onclick=()=>{ui.fc=b.dataset.fc==="1";saveAll();render();});
  document.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{sel=b.dataset.pick;render();});}

function paneSLD(){
  return `<div class="app"><section class="stage"><div class="toolbar">${opBar()}
      <div class="seg" role="group" aria-label="Colores del unifilar"><button type="button" data-fc="0" aria-pressed="${!ui.fc}">Estado de equipos</button><button type="button" data-fc="1" aria-pressed="${ui.fc}">Energización (tablero)</button></div>
      ${didChk()}${modeHint()}</div>
    ${bayBar()}
    <div class="svgwrap">${sldSVG()}</div>
    <div class="legend">${ui.fc?`<span><i style="background:var(--fcE)"></i>Energizado</span><span><i style="background:var(--fcD)"></i>Desenergizado</span><span><i style="background:var(--fault)"></i>Zona en falla</span><span>Equipo: cuadro lleno o cuchilla vertical = cerrado; cuadro vacío o cuchilla inclinada = abierto</span>`
      :`<span><i style="background:var(--energ)"></i>Energizado</span><span><i style="background:var(--dead)"></i>Desenergizado</span><span><i style="background:var(--fault)"></i>Zona en falla</span><span><i class="sq" style="background:var(--closed)"></i>Cerrado</span><span><i class="sq" style="border:2px solid var(--open)"></i>Abierto</span>`}
      <span>52 interruptor · 89 seccionador</span></div>
    <p class="hint" style="margin:0;padding:0 14px 12px"><b>${esc(G.C.n)}.</b> ${esc(G.C.txt)}</p></section>
    <aside class="side" id="side"></aside></div>`;}

/* =================== Patio 3D =================== */
let scene=null;
function pane3D(){const P=R.P;
  return `<div class="app"><section class="stage" id="stage3d"><div class="toolbar">${opBar()}${didChk()}${modeHint()}
      <span class="camsel"><label for="camSel">Vista</label><select id="camSel"><option value="iso">Vista general del patio</option><option value="top">Planta</option><option value="front">Frente (salidas)</option><option value="side">Lateral</option><option value="house">Casa de control</option></select></span>
      <label class="chk hint"><input type="checkbox" id="vGrid" ${ui.showGrid?"checked":""}> Malla de tierra</label>
      <label class="chk hint"><input type="checkbox" id="vZone" ${ui.showZone?"checked":""}> Zona protegida</label>
      <button class="btn primary sm" id="bFS" type="button">⛶ Pantalla completa</button></div>
    ${bayBar()}
    <div id="view3d"><div id="msg3d">Cargando el patio 3D…</div><div id="tip3d" hidden></div></div>
    <div class="legend"><span>Separación entre fases ${fmt(P.Sf)} m</span><span>Bahía ${fmt(P.Wb,1)} m</span><span>Equipos ${fmt(P.heq)} m</span><span>Barras ${fmt(P.hb)} m</span><span>Cables de guarda ${fmt(P.hg,1)} m</span><span>Patio ${fmt(R.L.yard.x1-R.L.yard.x0,0)} × ${fmt(R.L.yard.z1-R.L.yard.z0,0)} m</span><span>Arrastre: girar · rueda: acercar · clic derecho: desplazar</span></div></section>
    <aside class="side" id="side"></aside></div>`;}
function protNow(){if(!R.prot){R.prot=PA.protSurface(R.L,R.P,R.sh.SmW);R.bad=PA.checkShield(R.L,R.P,R.prot);}return R.prot;}
function gridGeom(){const m=R.m,y=R.L.yard,cx=(y.x0+y.x1)/2,cz=(y.z0+y.z1)/2;return {x0:cx-C.mal.Lx/2,z0:cz-C.mal.Ly/2,Lx:C.mal.Lx,Ly:C.mal.Ly,nX:m.nX,nY:m.nY,nR:C.mal.nR,LR:C.mal.LR};}
function mount3D(){const el=$("#view3d");if(!window.THREE||!THREE.OrbitControls){$("#msg3d").textContent="No se pudo cargar Three.js (se necesita conexión a internet para el patio 3D).";return;}
  if(!scene){scene=new PA.Scene(el);scene.init();}else{el.appendChild(scene.R.domElement);scene.el=el;scene.ro.disconnect();scene.ro.observe(el);scene.size();}
  $("#msg3d").hidden=true;scene.visible=true;
  protNow();scene.build(G,R.L,R.P,{grid:gridGeom(),prot:R.prot,bad:R.bad,showZone:ui.showZone,showGrid:ui.showGrid,resetCam:camReset});camReset=false;apply3D();
  const cv=scene.R.domElement;let down=null;
  cv.onpointerdown=e=>down=[e.clientX,e.clientY];
  cv.onpointerup=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const h=scene.pick(e);if(h&&h.sw)operate(h.sw);else if(h&&h.go){ui.tab=h.go;saveAll();tabs();render();window.scrollTo(0,0);}};
  cv.onpointermove=e=>{if(e.buttons)return;const h=scene.pick(e),tip=$("#tip3d");if(!h){tip.hidden=true;return;}const r=el.getBoundingClientRect();
    tip.textContent=h.sw?`${h.sw} · ${G.byId[h.sw].role} · ${sw[h.sw]?"cerrado":"abierto"} (${ui.insp?"clic para ver":"clic para operar"})`:h.info;tip.style.left=Math.min(r.width-200,e.clientX-r.left+12)+"px";tip.style.top=(e.clientY-r.top+12)+"px";tip.hidden=false;};
  cv.onpointerleave=()=>$("#tip3d").hidden=true;
  $("#camSel").onchange=e=>scene.view(e.target.value);$("#bFS").onclick=()=>setFS(!$("#stage3d").classList.contains("fs"));
  $("#vZone").onchange=e=>{ui.showZone=e.target.checked;scene.zoneG.visible=ui.showZone;saveAll();};
  $("#vGrid").onchange=e=>{ui.showGrid=e.target.checked;scene.gridG.visible=ui.showGrid;saveAll();};}
function apply3D(){if(scene&&scene.ok&&scene.visible)scene.apply(G,sw,energ(),faultRes?faultRes.dead:null);}

/* =================== Sala de control (IED) =================== */
/* Tableros de protección y control generados para la configuración elegida.
   Equipos de referencia (los mismos del proyecto Termales): Siemens SIPROTEC 5 (7SL87 distancia, 7UT85 diferencial
   de transformador, 7SS85 diferencial de barras y 50BF, 7SJ85 sobrecorriente, 6MD85 control de bahía), ABB Relion 670
   (RED670 diferencial de línea, RET670 diferencial de transformador), relé de bloqueo 7PA22 y reloj GPS SEL-2488. */
let iedAck=false;const lr={};
function iedUnits(){/* una unidad (tablero) por circuito y por bahía o grupo de interruptores sin circuito propio */
  const U=[];G.act.forEach(c=>U.push({id:c.id,kind:c.type==="T"?"T":"L",c}));
  const own=new Set(G.act.map(c=>c.id));const extra=[...new Set(G.sw.map(s=>s.bay))].filter(b=>!own.has(b));
  extra.forEach(b=>U.push({id:b,kind:"X"}));
  if(G.buses.length)U.push({id:"BB",kind:"BB"});return U;}
function unitSw(u){if(u.kind==="BB")return [];const list=G.sw.filter(s=>s.bay===u.id);
  if(u.c){/* interruptores que abren por una falla del circuito (interruptor y medio, anillo, malla: no son de su bahía) */
    const r=T.fault(G,T.normalState(G),{ck:u.c.id});r.trip.forEach(id=>{if(!list.find(s=>s.id===id))list.push(G.byId[id]);});}
  return list;}
function iedEvents(){/* secuencia de eventos derivada de la falla simulada */
  if(!faultRes||!faultRes.loc)return null;const f=faultRes,{k,v}=f.loc,ev=[],trip={},l86=new Set();
  const E=(t,ied,txt,cls)=>ev.push({t,ied,txt,cls:cls||""});
  const tr=f.trip.filter(id=>id!==f.stuck),open=t=>tr.forEach(id=>E(t,id,`${id} abierto (posición 52b) · falla despejada`,"o"));
  let osc=null;
  if(k==="ck"){const c=G.act.find(c=>c.id===v);
    E(0,v,`Inicio de falla en ${c.type==="T"?"el transformador":"la línea"} ${v}`,"f");
    if(c.type==="L"){E(15,v,"PP2 RED670 · 87L diferencial de línea: falla interna · DISPARO bobina B2","t");E(20,v,"PP1 7SL87 · 21/21N zona 1 · DISPARO bobina B1","t");
      E(22,v,"85 POTT: envía permiso de disparo al extremo remoto");trip[v]={fn:"87L / 21 Z1"};}
    else{E(18,v,"PP1 7UT85 y PP2 RET670 · 87T diferencial de transformador · DISPARO B1 y B2","t");E(30,v,`86E activado (7PA22): bloquea el cierre de ${f.trip.join(", ")}`,"t");
      E(32,v,"85 teledisparo al interruptor del lado de baja / alta del transformador");trip[v]={fn:"87T"};l86.add(v);}
    E(24,v,`Arranque 50BF de ${f.trip.join(", ")}`);osc={ied:v,fn:trip[v].fn};}
  else{E(0,"BB",`Inicio de falla en la barra ${v}`,"f");E(16,"BB",`7SS85 · 87B diferencial de barras, zona ${v} · DISPARO a ${f.trip.join(", ")} (B1 y B2)`,"t");
    trip.BB={fn:"87B"};f.trip.forEach(id=>{const b=G.byId[id].bay;l86.add(b);});E(30,"BB",`86 activado en las bahías ${[...l86].join(", ")}`,"t");osc={ied:"BB",fn:"87B"};}
  open(70);
  if(f.stuck){const who=G.buses.length?"BB":G.byId[f.stuck].bay;
    E(120,who,`50BF etapa 1 · ${f.stuck} no abrió: redisparo por las dos bobinas`,"t");
    E(220,who,`50BF etapa 2 · disparo de los interruptores vecinos: ${f.bf.join(", ")}`,"t");trip[who]={fn:"50BF"};
    f.bf.forEach(id=>{E(290,id,`${id} abierto por 50BF`,"o");l86.add(G.byId[id].bay);});}
  E(f.stuck?340:320,"Gateway","Reporte MMS al SCADA: disparos, posiciones y registro de falla disponibles");
  ev.sort((a,b)=>a.t-b.t);return {ev,trip,l86,osc,clear:f.stuck?290:70};}
function oscSVG(r,clear,W=520,H=170){const cyc=12,ik=(+C.mal.If||20),pre=ik*0.03,sc=(H/2-14)/(ik*1.6),n=400,pts=[[],[],[]],c0=2,c1=c0+clear/1000*60;
  for(let i=0;i<=n;i++){const c=i/n*cyc,t=c/60,x=30+i/n*(W-40);for(let ph=0;ph<3;ph++){const a=2*Math.PI*60*t-ph*2*Math.PI/3;let I=pre*Math.sin(a);
    if(c>=c0&&c<c1){const tf=(c-c0)/60;I=ik*Math.sin(a)+ik*0.6*Math.exp(-tf/0.03)*(ph===0?-1:0.5);}if(c>=c1)I=0;pts[ph].push(`${x.toFixed(1)},${(H/2-I*sc).toFixed(1)}`);}}
  const col=["#e4572e","#f2c14e","#4f86c6"],x2=30+c0/cyc*(W-40),x3=30+c1/cyc*(W-40);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;background:#111a14;border-radius:4px" role="img" aria-label="Oscilografía de corrientes">
   <line x1="30" y1="${H/2}" x2="${W-10}" y2="${H/2}" stroke="#3a4a3e"/>${pts.map((p,k)=>`<polyline points="${p.join(" ")}" fill="none" stroke="${col[k]}" stroke-width="1.4"/>`).join("")}
   <line x1="${x2}" y1="8" x2="${x2}" y2="${H-8}" stroke="#fff" stroke-dasharray="3 3" opacity=".6"/><text x="${x2+4}" y="16" font-size="10" fill="#fff">falla</text>
   <line x1="${x3}" y1="8" x2="${x3}" y2="${H-8}" stroke="#7CFC8A" stroke-dasharray="3 3" opacity=".7"/><text x="${x3+4}" y="28" font-size="10" fill="#7CFC8A">52 abre (${clear} ms)</text>
   <text x="34" y="${H-6}" font-size="10" fill="#e4572e">Ia</text><text x="52" y="${H-6}" font-size="10" fill="#f2c14e">Ib</text><text x="70" y="${H-6}" font-size="10" fill="#4f86c6">Ic</text>
   <text x="${W-12}" y="${H-6}" text-anchor="end" font-size="10" fill="#9fb">${cyc} ciclos · Ik ≈ ${fmt(ik,1)} kA (pestaña Malla)</text></svg>`;}
function iecSVG(U,trip){const W=Math.max(640,U.length*92+40),H=170,xs=i=>70+i*92;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;min-width:620px" role="img" aria-label="Arquitectura IEC 61850">
   <rect x="${W/2-90}" y="6" width="180" height="26" rx="4" fill="var(--panel2)" stroke="var(--line)"/><text x="${W/2}" y="23" text-anchor="middle" font-size="12" style="fill:var(--ink)">SCADA / Centro de control</text>
   <line x1="${W/2}" y1="32" x2="${W/2}" y2="48" stroke="var(--muted)" stroke-width="2"/>
   <rect x="${W/2-70}" y="48" width="140" height="22" rx="4" fill="var(--panel2)" stroke="var(--line)"/><text x="${W/2}" y="63" text-anchor="middle" font-size="11" style="fill:var(--ink)">Gateway + HMI (MMS)</text>
   <line x1="20" y1="84" x2="${W-20}" y2="84" stroke="var(--accent)" stroke-width="3"/><text x="22" y="80" font-size="10" style="fill:var(--accent)">Bus de estación IEC 61850 (Ethernet)</text>
   <line x1="${W/2}" y1="70" x2="${W/2}" y2="84" stroke="var(--accent)" stroke-width="2"/>
   ${U.map((u,i)=>{const x=xs(i),t=!!trip[u.id];return `<line x1="${x}" y1="84" x2="${x}" y2="100" stroke="var(--accent)" stroke-width="2"/><rect x="${x-38}" y="100" width="76" height="24" rx="4" fill="${t?"#c62828":"var(--panel)"}" stroke="${t?"#c62828":"var(--line)"}"/><text x="${x}" y="116" text-anchor="middle" font-size="11" style="fill:${t?"#fff":"var(--ink)"}">IED ${u.id==="BB"?"87B":esc(u.id)}</text>
      <line x1="${x}" y1="124" x2="${x}" y2="144" stroke="${t?"#c62828":"var(--muted)"}" stroke-width="${t?3:1.5}" ${t?'stroke-dasharray="5 3"':""}>${t?'<animate attributeName="stroke-dashoffset" values="16;0" dur=".4s" repeatCount="indefinite"/>':""}</line>
      <text x="${x}" y="158" text-anchor="middle" font-size="10" style="fill:${t?"#c62828":"var(--muted)"}">${t?"GOOSE TRIP":u.id==="BB"?"→ 52 de barra":"52 / IO"}</text>`;}).join("")}</svg>`;}
function paneIED(){const U=iedUnits(),E=energ(),X=iedEvents(),trip=X&&!iedAck?X.trip:{},l86=X?X.l86:new Set(),kv=UM_KV[ui.um];
  const led=(on,c,lab,blink)=>`<span class="ledw"><i class="led ${on?"on "+c:""} ${on&&blink?"blink":""}"></i>${lab}</span>`;
  const lcd=l=>`<div class="lcd">${l.map(esc).join("\n")}</div>`;
  const ring=!G.buses.length;
  const cab=u=>{const S=unitSw(u),L=trip[u.id],cbs=S.filter(s=>s.type==="CB"),en=u.c?E.has(u.c.ck):S.some(s=>E.has(s.a)||E.has(s.b)),k86=l86.has(u.id),loc=lr[u.id]==="L";
    if(u.kind==="BB"){const zones=G.buses.map(b=>`${b} ${E.has(b)?fmt(kv,1):"0,0"} kV`);
      return `<div class="cab"><div class="cabh">Tablero de barras <span>87B · 50BF · reloj</span></div><div class="ied"><div class="iedh">-87B · Siemens 7SS85 · unidad central</div>
        ${lcd(L?[`*** DISPARO ${L.fn} ***`,`Disparó: ${(faultRes.trip.concat(faultRes.bf)).join(" ")}`,"86 de cada bahía activado","Reponer con RESET"]:zones.concat(["Id = 0,00 pu · zonas sanas"]).slice(0,4))}
        <div class="leds">${led(true,"g","En servicio")}${led(!!L,"y","Arranque")}${led(!!L,"r","Disparo",true)}</div>
        <div class="fns">${G.buses.map(b=>`<span>87B zona ${b}</span>`).join("")}<span>Zona dinámica (réplica de seccionadores)</span><span>50BF etapa 1 y 2</span><span>Check zone</span><span>Activa los 86</span></div>
        <div class="ucx" style="margin-top:6px">Recibe las corrientes de todas las bahías por bus de proceso IEC 61850-9-2 (merging units 6MU85) y dispara por GOOSE.</div></div>
        <div class="ied"><div class="iedh">-CLK1 · SEL-2488 · reloj GPS</div><div class="ucx">Sincronización de tiempo por PTP (IEC 61588) para IED, merging units y registradores.</div></div></div>`;}
    const tit=u.kind==="L"?`Línea ${u.id}`:u.kind==="T"?`Transformador ${u.id}`:bayName(u.id);
    const pp=u.kind==="L"?[["Siemens 7SL87","protección principal 1 (bobina B1)",["21/21N","67N","85 POTT","79","25","50BF"]],["ABB RED670","protección principal 2 (bobina B2)",["87L fibra","21/21N","67N","85","50BF"]]]
      :u.kind==="T"?[["Siemens 7UT85","protección principal 1 (bobina B1)",["87T","87N","50/51 AT","50/51 BT","49","24"]],["ABB RET670","protección principal 2 (bobina B2)",["87T","87N","50/51","49","50BF"]]]
      :[["Siemens 7SJ85",ring?"respaldo del interruptor":"protección del interruptor",["50/51","50N/51N","50BF","25"]]];
    return `<div class="cab"><div class="cabh">Tablero +R ${esc(u.id)} <span>${esc(tit)}</span></div>
      <div class="ied"><div class="iedh">PP1 · ${pp[0][0]} · ${pp[0][1]}</div>
       ${lcd(L?[`*** DISPARO ${L.fn} ***`,`Abrió: ${cbs.map(s=>s.id).join(" ")}`,faultRes.stuck&&cbs.some(s=>s.id===faultRes.stuck)?`${faultRes.stuck} NO ABRIÓ → 50BF`:"Falla despejada","Reponer con RESET"]
         :[`V  ${en?fmt(kv,1):"0,0"} kV`,`Estado: ${en?"energizada":"sin tensión"}`,...cbs.slice(0,2).map(s=>`${s.id} ${sw[s.id]?"CERRADO":"ABIERTO"}`)])}
       <div class="leds">${led(true,"g","En servicio")}${led(!!L,"y","Arranque")}${led(!!L,"r","Disparo",true)}</div>
       <div class="fns">${pp[0][2].map(f=>`<span>${f}</span>`).join("")}</div></div>
      ${pp[1]?`<div class="ied"><div class="iedh">PP2 · ${pp[1][0]} · ${pp[1][1]}</div><div class="leds">${led(true,"g","En servicio")}${led(!!L&&L.fn!=="50BF"&&L.fn!=="87B","r","Disparo",true)}</div><div class="fns">${pp[1][2].map(f=>`<span>${f}</span>`).join("")}</div></div>`:""}
      <div class="ied"><div class="iedh">F86 · Siemens 7PA22 · relé de bloqueo</div><div class="leds">${led(!k86,"g","Repuesto")}${led(k86,"r",k86?"86 activado":"86",true)}</div>
       <div class="ucx" style="margin-top:4px">${k86?"Bloquea el cierre de los interruptores de este tablero hasta reponerlo.":"Sin bloqueo."}</div></div>
      <div class="ied"><div class="iedh">BCU · Siemens 6MD85 · control, enclavamientos y 25</div>
       <div class="mimic">${S.map(s=>`<span class="${sw[s.id]?"c":"o"}">${esc(s.id)}</span>`).join("")}</div>
       <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap"><span class="ucx">43LR</span><button class="lr ${loc?"l":""}" data-lr="${esc(u.id)}" type="button">${loc?"LOCAL":"REMOTO"}</button><span class="ucx">${loc?"Mando solo desde el patio":"Mando desde SCADA / HMI"}</span></div></div></div>`;};
  const fnTxt=ring?"No hay barras, así que no hay 87B: cada circuito queda dentro de la zona de sus dos interruptores y el 50BF lo resuelve el IED del interruptor que falló.":"La protección diferencial de barras 7SS85 cubre cada barra como una zona; su 50BF dispara los interruptores vecinos si uno no abre.";
  return `<div class="app"><section class="stage"><div class="iedpane">
    <div class="iedtop"><div><h3 style="margin:0;font-family:var(--f-display);font-size:20px;color:var(--accent)">Sala de control · ${esc(G.C.n)}</h3>
      <p class="note" style="margin:4px 0 0">Tableros de protección y control generados para esta configuración (${U.length} tableros). Las medidas cambian con las maniobras del unifilar o del patio 3D. Use <b>Simular una falla</b> (a la derecha) para ver qué IED dispara, la secuencia de eventos y la oscilografía. ${fnTxt}</p></div>
      <button class="btn" type="button" id="iedReset">Reponer señalizaciones (RESET)</button></div>
    <div class="iec">${iecSVG(U,trip)}</div>
    <div class="cabs">${U.map(cab).join("")}</div>
    <div class="iedlow"><div><h3>Registro oscilográfico (COMTRADE)</h3>${X&&X.osc?`<p class="note" style="margin:0 0 6px">IED ${esc(X.osc.ied==="BB"?"87B":X.osc.ied)} · ${esc(X.osc.fn)}</p>${oscSVG(X.osc,X.clear)}`:'<p class="note">Sin registros. Se generan cuando una protección dispara.</p>'}</div>
     <div><h3>Secuencia de eventos (SOE)</h3><div class="soe">${X?`<table>${X.ev.map(e=>`<tr class="${e.cls}"><td>${e.t} ms</td><td>${esc(e.ied==="BB"?"87B":e.ied)}</td><td>${esc(e.txt)}</td></tr>`).join("")}</table>`:'<p class="note">Sin eventos.</p>'}</div></div></div>
    <div><h3 style="margin:0 0 6px;font-size:15px">Quién dispara qué (matriz resumida)</h3><div class="tw"><table class="t"><thead><tr><th>Falla en</th><th>Protección que actúa</th><th>Interruptores que abren</th><th>Si uno no abre (50BF)</th></tr></thead><tbody>
     ${G.act.map(c=>{const r=T.fault(G,T.normalState(G),{ck:c.id});return `<tr><td>${c.type==="T"?"Transformador":"Línea"} ${esc(c.id)}</td><td>${c.type==="T"?"87T (7UT85 / RET670)":"87L (RED670) y 21 zona 1 (7SL87)"}</td><td>${esc(r.trip.join(", "))}</td><td>${ring?"50BF del IED del interruptor":"50BF de la 7SS85"}: abre los vecinos</td></tr>`;}).join("")}
     ${G.buses.map(b=>{const r=T.fault(G,T.normalState(G),{bus:b});return `<tr><td>Barra ${esc(b)}</td><td>87B (7SS85)</td><td>${esc(r.trip.join(", "))}</td><td>50BF de la 7SS85</td></tr>`;}).join("")}</tbody></table></div>
     <p class="note">PP1 dispara la bobina B1 y PP2 la bobina B2 de cada interruptor. Los 86 (7PA22) bloquean el cierre hasta reponerlos a mano. Equipos de referencia: los mismos del unifilar de control de Termales (Siemens SIPROTEC 5, ABB Relion 670), como ejemplo didáctico.</p></div>
  </div></section><aside class="side" id="side"></aside></div>`;}
function bindIED(){document.querySelectorAll("[data-lr]").forEach(b=>b.onclick=()=>{const id=b.dataset.lr;lr[id]=lr[id]==="L"?"R":"L";log(`Selector 43LR de ${id} en ${lr[id]==="L"?"LOCAL":"REMOTO"}`);render();});
  const r=$("#iedReset");if(r)r.onclick=()=>{iedAck=true;log("Reposición de señalizaciones de los IED (LED reset).");render();};}

/* =================== Comparación =================== */
function miniSVG(k){/* croquis del unifilar de cada configuración */
  const g=T.build(k,2,2,0),D=T.sld(g);let s=`<svg viewBox="0 0 ${D.W} ${D.H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`;
  D.bus.forEach(b=>s+=`<line x1="${b.x0}" y1="${b.y}" x2="${b.x1}" y2="${b.y}" stroke="var(--accent)" stroke-width="7"/>`);
  D.wire.forEach(w=>s+=`<polyline points="${w.pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="var(--ink)" stroke-width="3"/>`);
  D.sw.forEach(o=>{const x=g.byId[o.id],mx=(o.x1+o.x2)/2,my=(o.y1+o.y2)/2;if(x.type==="CB")s+=`<rect x="${mx-11}" y="${my-11}" width="22" height="22" fill="var(--red)"/>`;else s+=`<line x1="${o.x1}" y1="${o.y1}" x2="${o.x2}" y2="${o.y2}" stroke="var(--muted)" stroke-width="3"/>`;});
  D.ck.forEach(c=>s+=`<circle cx="${c.x}" cy="${c.y}" r="9" fill="none" stroke="var(--ink)" stroke-width="3"/>`);return s+"</svg>";}
function paneCMP(){
  const w=ui.wCB??1,wd=ui.wDS??0.2;
  const rows=T.ORDER.map(k=>{const g=T.build(k,ui.nL,ui.nT,ui.nR),a=T.analyze(g,{lineSrc:ui.lineSrc}),L=PA.layout(g,R.P),area=(L.yard.x1-L.yard.x0)*(L.yard.z1-L.yard.z0);return {k,a,area,cost:a.nCB*w+a.nDS*wd};});
  const base=rows.find(r=>r.k==="sb").cost;
  const nLn=ui.nL;
  return `<div class="panel"><h2>Comparación de configuraciones con ${ui.nL} líneas y ${ui.nT} transformadores</h2>
    <p class="note">Cada fila se calcula con el mismo número de circuitos, en estado normal de operación. "Líneas perdidas" cuenta las líneas que quedan sin tensión en el peor caso. El mantenimiento se evalúa cerrando todos los equipos disponibles (máxima continuidad posible); los seccionadores de transferencia o by-pass se usan para un circuito a la vez.</p>
    <div class="tw"><table class="t"><thead><tr><th>Configuración</th><th>52</th><th>89</th><th>52 por circuito</th><th>Falla en barra</th><th>Falla de interruptor (50BF)</th><th>Mantener un 52 sin corte</th><th>Mantener una barra sin corte</th><th>Área del patio (m²)</th><th>Costo relativo</th><th></th></tr></thead><tbody>
    ${rows.map(r=>`<tr class="${r.k===ui.cfg?"cur":""}"><td><b>${esc(T.CONFIGS[r.k].n)}</b></td><td class="n">${r.a.nCB}</td><td class="n">${r.a.nDS}</td><td class="n">${fmt(r.a.cbPer,2)}</td>
      <td>${r.a.bus.n?`<span class="no">${r.a.bus.n} de ${nLn}</span> <span class="note">(${esc(r.a.bus.which)})</span>`:'<span class="ok">ninguna</span>'}</td>
      <td>${r.a.bf.n?`<span class="no">${r.a.bf.n} más</span> <span class="note">(${esc(r.a.bf.which)})</span>`:'<span class="ok">ninguna más</span>'}</td>
      <td>${r.a.mCB.n?'<span class="no">No</span>':'<span class="ok">Sí</span>'}</td><td>${r.a.mBus.n?'<span class="no">No</span>':'<span class="ok">Sí</span>'}</td>
      <td class="n">${fmt(r.area,0)}</td><td class="n">${fmt(r.cost/base,2)}</td><td><button class="btn sm" data-cfg="${r.k}" type="button">Ver</button></td></tr>`).join("")}</tbody></table></div>
    <div class="form" style="max-width:480px;margin-top:10px"><label>Peso de un interruptor en el costo<small>Supuesto didáctico: el costo se compara con la barra sencilla.</small></label><input type="number" step="0.1" id="wCB" value="${w}">
      <label>Peso de un seccionador<small>Orden de magnitud típico: un seccionador cuesta del 15 al 25 % de un interruptor de la misma tensión (supuesto, ajústelo con cotizaciones).</small></label><input type="number" step="0.05" id="wDS" value="${wd}"></div>
    <div class="cfgcards">${T.ORDER.map(k=>`<div class="card ${k===ui.cfg?"cur":""}" data-cfg="${k}" role="button" tabindex="0">${miniSVG(k)}<h3>${esc(T.CONFIGS[k].n)}</h3><p class="note" style="margin:0">${esc(T.CONFIGS[k].txt)}</p></div>`).join("")}</div></div>`;}

/* =================== Formularios genéricos =================== */
function num(mod,key,lab,unit,step,help){return `<label for="f-${mod}-${key}">${lab}${help?`<small>${help}</small>`:""}</label><span class="u"><input type="number" id="f-${mod}-${key}" data-m="${mod}" data-k="${key}" step="${step||"any"}" value="${C[mod][key]}">${unit||""}</span>`;}
function selF(mod,key,lab,opts,help){return `<label for="f-${mod}-${key}">${lab}${help?`<small>${help}</small>`:""}</label><select id="f-${mod}-${key}" data-m="${mod}" data-k="${key}">${opts.map(([v,t])=>`<option value="${esc(v)}" ${String(C[mod][key])===String(v)?"selected":""}>${esc(t)}</option>`).join("")}</select>`;}
function bindForms(){document.querySelectorAll("[data-m]").forEach(el=>el.addEventListener("change",()=>{const m=el.dataset.m,k=el.dataset.k;let v=el.value;if(el.type==="number")v=parseFloat(String(v).replace(",","."));else if(el.type==="checkbox")v=el.checked;else if(!isNaN(+v)&&el.dataset.str!=="1"&&v!=="")v=+v;
  if(el.type==="number"&&!isFinite(v))return;C[m][k]=v;change(m==="dis"||m==="ais"||m==="shd");}));}

/* =================== Aislamiento =================== */
function paneAIS(){const a=R.a,g=C.g,p=C.ais,A=a.A,pk=a.pick;
  const fams=[...new Set(Object.values(CAT.aisladores).map(x=>x.fab+" · "+x.fam))];
  const insOpts=Object.entries(CAT.aisladores).map(([k,x])=>[k,x.n+(x.um?` (Um ${x.um} kV)`:"")]);
  const dpsOpts=Object.entries(CAT.dps).map(([k,d])=>`<option value="${k}" ${ui.dpsFam===k?"selected":""}>${esc(d.n)}</option>`).join("");
  const bilRows=a.filas.map(f=>`<tr class="${a.sel&&a.sel.BIL===f.BIL?"cur":""}"><td class="n">${f.BIL}</td><td class="n">${fmt(f.K1,3)} ${f.c1?'<span class="ok">✓</span>':'<span class="no">✗</span>'}</td><td class="n">${fmt(f.KM,3)} ${f.c2?'<span class="ok">✓</span>':'<span class="no">✗</span>'}</td><td class="n">${fmt(f.dmax,1)} m ${f.c3?'<span class="ok">✓</span>':'<span class="no">✗</span>'}</td><td>${f.ok?'<span class="ok">Cumple</span>':'<span class="no">No cumple</span>'}</td></tr>`).join("");
  /* comparación de todo el catálogo para esta tensión */
  const cmpRows=Object.entries(CAT.aisladores).filter(([k,x])=>x.tipo==="disco"||!x.um||(x.um>=g.um&&x.um<=g.um*1.25)).map(([k,x])=>{
    let n=1,fug=x.fuga,lon=x.lon,okF,okL=true;if(x.tipo==="disco"){n=Math.ceil(a.Lreq/x.fuga)+(+p.extra||0);fug=n*x.fuga;lon=n*x.lon;okF=true;}else{okF=x.fuga>=a.Lreq;okL=a.BIL?x.liwv>=a.BIL*a.Ka:false;}
    return {k,x,n,fug,lon,okF,okL};}).sort((u,v)=>(v.okF&&v.okL)-(u.okF&&u.okL)||u.lon-v.lon);
  return `<div class="mod"><div class="panel"><h2>Datos</h2><p class="note">Coordinación de aislamiento por el método del curso (IEC 60071): márgenes K1 y KM y distancia máxima de protección del pararrayos; fuga por IEC 60815.</p>
    <div class="form">
      <label>Tensión máxima Um</label><span class="u"><b>${g.um} kV</b> (barra superior)</span>
      ${num("g","alt","Altura sobre el nivel del mar","m",10,"Ka = e^((H − 1000)/8150), IEC 60071-2")}
      ${num("g","t","Temperatura media","°C",1)}
      ${num("ais","ke","Factor de falla a tierra ke","",0.05,"1,4 con neutro sólido a tierra")}
      ${num("ais","ko","Factor de diseño ko","",0.05,"COV/Ro: 0,8 típico de fabricante")}
      ${num("ais","kt","Capacidad TOV a 1 s (kt)","",0.01)}
      <label>Familia de pararrayos<small>El simulador toma el primer Ur del catálogo que supera Rn.</small></label><select id="dpsFam">${dpsOpts}</select>
      ${num("ais","mp","Margen de protección mínimo","%",5,"K1 ≥ 1 + MP")}
      ${num("ais","dist","Distancia pararrayos – equipo","m",1)}
      ${num("ais","S","Pendiente del frente de onda","kV/µs",50,"c = 300 m/µs")}
      ${selF("ais","pol","Nivel de contaminación (IEC 60815)",Object.entries(S.POL).map(([k,v])=>[k,v[0]+" · "+v[1]+" mm/kV"]))}
      ${num("ais","kd","Factor por diámetro kd","",0.05)}
      ${selF("ais","ins","Aislador del catálogo",insOpts,"Elija fabricante y referencia")}
      ${A.tipo==="disco"?num("ais","extra","Discos adicionales","",1,"Por discos dañados o mantenimiento en caliente"):""}
    </div></div>
    <div class="panel"><h2>Resultados</h2>
      <div class="verdict ${a.ok?"good":"bad"}">${a.ok?`BIL ${a.BIL} kV y aislador ${esc(A.n)} cumplen.`:a.sel?`El BIL ${a.BIL} kV cumple, pero el aislador no: ${!a.okFuga?"le falta fuga":"su soportado al impulso es menor que el BIL corregido"}.`:"Ningún BIL normalizado cumple: aumente el margen o acerque el pararrayos."}</div>
      <div class="kpis"><div><span>COV = Um/√3</span><b>${fmt(a.COV)} kV</b></div><div><span>TOV = ke·COV</span><b>${fmt(a.TOV)} kV</b></div><div><span>Rn = máx(COV/ko, TOV/kt)</span><b>${fmt(a.Rn)} kV</b></div><div><span>Ka por altura</span><b>${fmt(a.Ka,3)}</b></div></div>
      <h3>Pararrayos elegido</h3>
      ${pk?`<p><b>${esc(pk.d.n)}</b> · Ur ${pk.ur} kV · Uc ${pk.uc} kV · Upl (10 kA, 8/20 µs) ${pk.upl} kV · Ups (${esc(pk.d.ips)}) ${pk.ups} kV · In ${pk.d.In} kA · ${esc(pk.d.cls)}</p>
        <p class="src">${pk.calc?`Upl y Ups calculados con las relaciones Upl/Ur = ${String(pk.d.kpl).replace(".",",")} y Ups/Ur = ${String(pk.d.kps).replace(".",",")} que publica el fabricante; Uc = 0,8·Ur como en sus filas de catálogo. `:"Fila de catálogo. "}${esc(CAT.FUENTES[pk.d.src].t)}</p>`:`<p class="no">El fabricante elegido no tiene una fila verificada para Rn = ${fmt(a.Rn)} kV; se usó ABB PEXLIM Q.</p>`}
      <p class="f">NPR corregido = ${fmt(p.npr,0)} × ${fmt(a.Ka,3)} = ${fmt(a.NPRc,1)} kV · NPM corregido = ${fmt(a.NPMc,1)} kV</p>
      <h3>Nivel básico de aislamiento (BIL)</h3>
      <div class="tw"><table class="t"><thead><tr><th>BIL (kV)</th><th>K1 = BIL/NPRc</th><th>KM = 0,75·BIL/NPMc</th><th>dmax = (BIL/K1min − NPRc)·c/(2S)</th><th></th></tr></thead><tbody>${bilRows}</tbody></table></div>
      <h3>Aislador: fuga y cadena</h3>
      <p class="f">Lfuga = ${fmt(a.uscd,1)} mm/kV × ${g.um}/√3 × ${fmt(p.kd,2)} = ${fmt(a.Lcalc,0)} mm</p>
      <p>${A.tipo==="disco"?`n = ⌈${fmt(a.Lreq,0)}/${A.fuga}⌉ + ${p.extra||0} = <b>${a.n} discos</b>, fuga ${fmt(a.fugaTot,0)} mm, longitud ${fmt(a.lon/1000,2)} m.`:`${esc(A.n)}: fuga ${fmt(A.fuga,0)} mm ${a.okFuga?'<span class="ok">≥</span>':'<span class="no"><</span>'} ${fmt(a.Lreq,0)} mm · LIWV ${A.liwv} kV frente a BIL corregido ${fmt((a.BIL||0)*a.Ka,0)} kV ${a.okLiwvKa?'<span class="ok">cumple</span>':'<span class="no">no cumple</span>'} · longitud ${fmt(A.lon/1000,2)} m.`}</p>
      <p class="src">${esc(CAT.FUENTES[A.src]?.t||"")}</p>
      <h3>Comparación de catálogos para ${g.um} kV</h3><p class="note">Ordenada: primero las que cumplen, de la más corta a la más larga. Toque una fila para elegirla.</p>
      <div class="tw"><table class="t"><thead><tr><th>Referencia</th><th>Fabricante</th><th>Unidades</th><th>Fuga (mm)</th><th>Longitud (m)</th><th>Resultado</th></tr></thead><tbody>
      ${cmpRows.map(r=>`<tr class="${r.k===p.ins?"cur":""}" data-ins="${r.k}" style="cursor:pointer"><td>${esc(r.x.n)}</td><td>${esc(r.x.fab)}</td><td class="n">${r.n}</td><td class="n">${fmt(r.fug,0)}</td><td class="n">${fmt(r.lon/1000,2)}</td><td>${r.okF&&r.okL?'<span class="ok">Cumple</span>':`<span class="no">${!r.okF?"Falta fuga":"LIWV bajo"}</span>`}</td></tr>`).join("")}</tbody></table></div>
      <details><summary>Fuentes de los catálogos</summary>${Object.values(CAT.FUENTES).map(f=>`<p class="src">${esc(f.t)}</p>`).join("")}</details>
    </div></div>`;}

/* =================== Distancias =================== */
function paneDIS(){const d=R.d,P=R.P;
  const rows=[["Distancia fase–tierra",`dft = ${fmt(C.dis.kS,2)}·δ^−${fmt(C.dis.nExp,1)}·BIL/${C.dis.Es}`,d.dftA,"Método del curso; mínimo de la tabla RETIE 2013"],["Distancia fase–fase","dff = 1,15·dft (entre 1,4 y 2 veces en la tabla)",d.dffA,"Se toma el valor del curso"],["Valor básico VB","VB = 1,1·dft",d.VBa,"RETIE 2013, distancias de seguridad"],
    ["Altura de circulación de personal","Dv = 2,25 + VB",d.DvA,"Parte viva más baja sobre el piso"],["Zona de trabajo horizontal","Dh = 1,75 + VB",d.DhA,""],["Altura de equipos","heq = máx(2,30 + 0,0105·Um; Dv)",d.heqA,"Usada en el patio 3D"],
    ["Altura de barras","hb = máx(5 + 0,0125·Um; heq + dff)",d.hbA,""],["Amarre de barras","hb + flecha",d.amarreA,`Flecha ${fmt(d.f_m,2)} m (${C.dis.pct} % del vano)`],["Remate de líneas","máx(6; 5 + 0,006·Um)",d.hremA,""],
    ["Separación entre fases (flexible)","Sf = dff + K·√f",d.SfA,`K = ${C.dis.K}, f = ${fmt(d.f_cm,1)} cm`],["Ancho mínimo de bahía","2·Sf + 2·(dft + K√f)",d.WbMin,""],["Ancho de bahía usado",C.dis.Wb>0?"valor de diseño":"mínimo redondeado a 0,5 m",P.Wb,""],["Altura para vehículos","VB + gálibo + 0,70",d.HvehA,`Gálibo ${C.dis.galibo} m`],
    ["RETIE 2013 Tabla 13.4 corregida por altura","(71,5 cm + 1 cm/kV sobre 50 kV)·(1 + 0,03 por cada 300 m sobre 1000 m)",d.ret134,"Separación mínima entre circuitos distintos"]];
  return `<div class="mod"><div class="panel"><h2>Datos</h2><p class="note">BIL tomado de la coordinación de aislamiento: <b>${C.dis.BIL} kV</b>. Densidad del aire δ = ${fmt(d.delta,3)} (${C.dis.dMode==="none"?"δ = 1, la corrección por altura ya está en el BIL":"corregida"}).</p>
    <div class="form">${selF("dis","dMode","Corrección por densidad del aire",[["none","Ninguna (ya incluida en el BIL)"],["exp","Exponencial (presión a la altura)"],["baro","Barométrica"],["man","Manual"]])}
      ${num("dis","fff","Factor fase–fase sobre dft","",0.05)}${num("dis","K","Constante K del balanceo","",1,"10 para ACSR")}
      ${num("dis","vano","Vano de barras","m",0.5)}${num("dis","pct","Flecha","% del vano",0.5)}
      ${num("dis","galibo","Gálibo del vehículo","m",0.1)}${num("dis","Wb","Ancho de bahía de diseño","m",0.5,"0 = mínimo calculado")}</div></div>
    <div class="panel"><h2>Distancias y alturas</h2><div class="tw"><table class="t"><thead><tr><th>Magnitud</th><th>Expresión</th><th>Valor</th><th>Nota</th></tr></thead><tbody>
      ${rows.map(r=>`<tr><td>${r[0]}</td><td class="f">${esc(r[1])}</td><td class="n">${fmt(r[2])} m</td><td class="note">${esc(r[3])}</td></tr>`).join("")}</tbody></table></div>
      <h3>Verificaciones</h3><ul>${d.checks.map(c=>`<li>${esc(c.txt)}: ${esc(c.cmp)} ${c.ok?'<span class="ok">cumple</span>':`<span class="${c.lvl==="info"?"note":"no"}">${esc(c.bad)}</span>`}</li>`).join("")}</ul>
      <p class="note">Estas distancias alimentan directamente el patio 3D: cambie la tensión o un dato y el patio se redibuja.</p></div></div>`;}

/* =================== Apantallamiento =================== */
function paneSHD(){const h=R.sh,P=R.P;protNow();const bad=R.bad||[];
  /* corte por el centro del patio */
  const y=R.L.yard,xc=(()=>{const id=G.act[0]&&G.act[0].id;return R.L.bayX[id]??(y.x0+y.x1)/2;})(),z0=y.z0-6,z1=y.z1+6,W=680,H=300,pl=36,pr=10,pt=16,pb=34,ymax=Math.ceil((P.hg+4)/5)*5;
  const X=z=>pl+(z-z0)/(z1-z0)*(W-pl-pr),Y=v=>H-pb-v/ymax*(H-pt-pb);
  let d="";for(let z=z0;z<=z1;z+=0.5)d+=(d?" L":"M")+X(z).toFixed(1)+" "+Y(R.prot.Hat(xc,z)).toFixed(1);
  const gs=R.L.gantry.filter(g=>xc>=g.x0-1&&xc<=g.x1+1);
  const eq=R.L.dev.concat(R.L.deco).filter(D=>Math.abs(D.x-xc)<P.Wb/2&&D.kind!=="TORRE").map(D=>({z:D.z,h:D.kind==="PG"?D.top:D.kind==="TR"?P.trH+1.6:(D.h||D.top)+0.4}));
  const svg=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="Corte con la zona protegida">${[0,5,10,15,20,25,30].filter(v=>v<=ymax).map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl-5}" y="${Y(v)+4}" font-size="11" text-anchor="end" style="fill:var(--muted)">${v}</text>`).join("")}
    <path d="${d} L${X(z1)} ${Y(0)} L${X(z0)} ${Y(0)} Z" fill="var(--energ)" fill-opacity=".12"/><path d="${d}" fill="none" stroke="var(--energ)" stroke-width="2"/>
    ${eq.map(e=>`<rect x="${X(e.z)-3}" y="${Y(e.h)}" width="6" height="${Y(0)-Y(e.h)}" fill="${e.h>R.prot.Hat(xc,e.z)+0.05?"var(--red)":"var(--muted)"}"/>`).join("")}
    ${gs.map(g=>`<line x1="${X(g.z)}" x2="${X(g.z)}" y1="${Y(0)}" y2="${Y(P.hg)}" stroke="var(--ink)" stroke-width="2"/><circle cx="${X(g.z)}" cy="${Y(P.hg)}" r="4" fill="var(--ink)"/>`).join("")}
    <line x1="${pl}" x2="${W-pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink)"/><text x="${W-pr}" y="${H-8}" font-size="11" text-anchor="end" style="fill:var(--muted)">profundidad z (m) · alturas en m</text></svg>`;
  return `<div class="mod"><div class="panel"><h2>Datos</h2><p class="note">Modelo electrogeométrico y esfera rodante de IEEE Std 998-2012, con la corriente crítica que hace flamear el aislamiento del BIL elegido (${C.dis.BIL} kV).</p>
    <div class="form">${num("shd","hg","Altura de los cables de guarda","m",0.5,`0 = automática (${fmt(P.hgAuto,1)} m: amarre + cadena + 2,5 m)`)}
      ${num("shd","r","Radio del conductor del barraje","mm",0.1,"Para Zs con corona")}
      ${num("shd","E0","Gradiente de corona E0","kV/m",50,"1500 kV/m, IEEE 998")}
      ${selF("shd","zsMode","Impedancia de onda Zs",[["calc","Calculada con corona"],["man","Manual"]])}${C.shd.zsMode==="man"?num("shd","zs","Zs manual","Ω",5):""}
      ${num("shd","kM","Factor k de mástiles","",0.1,"1,2 para mástiles y puntas; 1 para cables")}
      ${num("shd","y","Altura del objeto a proteger","m",0.1,`0 = altura de equipos (${fmt(P.heq)} m)`)}
      ${num("shd","alpha","Ángulo fijo α (un cable)","°",1,"Método de ángulos fijos, para comparar")}
      ${num("shd","beta","Ángulo fijo β (entre cables)","°",1)}
      <label>Cables de guarda norte–sur entre pórticos</label><input type="checkbox" id="vNS" ${ui.nsWires?"checked":""}>
      <label>Puntas sobre cada columna</label><input type="checkbox" id="vMast" ${ui.masts?"checked":""}>
      <label>Altura de las puntas</label><span class="u"><input type="number" id="vMastH" step="0.5" value="${ui.mastH}">m</span></div></div>
    <div class="panel"><h2>Resultados</h2>
      <div class="verdict ${bad.length?"bad":"good"}">${bad.length?`La esfera de ${fmt(h.SmW,1)} m toca ${bad.length} elementos del patio. Suba los cables, agregue cables norte–sur o puntas.`:`Todo el patio queda bajo la zona protegida por la esfera de ${fmt(h.SmW,1)} m.`}</div>
      <div class="kpis"><div><span>Radio de corona Rc</span><b>${h.Rc?fmt(h.Rc*100,1)+" cm":"—"}</b></div><div><span>Zs = 60·√(ln(2h/Rc)·ln(2h/r))</span><b>${fmt(h.Zs,1)} Ω</b></div><div><span>Ic = 2,2·BIL/Zs</span><b>${fmt(h.Ic,2)} kA</b></div><div><span>Sm = 8·k·Ic^0,65 (cables)</span><b>${fmt(h.SmW,2)} m</b></div><div><span>Sm mástiles (k = ${fmt(C.shd.kM,1)})</span><b>${fmt(h.SmM,2)} m</b></div></div>
      <h3>Reglas de diseño para cables a ${fmt(P.hg,1)} m y objeto a ${fmt(h.y,2)} m</h3>
      <div class="tw"><table class="t"><tbody>
        <tr><td>Separación máxima entre dos cables de guarda (esfera rodante)</td><td class="f">d = 2·√(S² − (S − h + y)²)</td><td class="n">${fmt(h.dmax,2)} m</td></tr>
        <tr><td>Radio protegido por un cable a la altura y</td><td class="f">x = √(2Sh − h²) − √(2Sy − y²)</td><td class="n">${fmt(h.rW,2)} m</td></tr>
        <tr><td>Radio protegido por un mástil a la altura y</td><td class="f">igual, con Sm de mástil</td><td class="n">${fmt(h.rM,2)} m</td></tr>
        <tr><td>Ángulo fijo α = ${C.shd.alpha}°: alcance lateral de un cable</td><td class="f">(h − y)·tan α</td><td class="n">${fmt(h.xA,2)} m</td></tr>
        <tr><td>Ángulo fijo β = ${C.shd.beta}°: separación máxima entre cables</td><td class="f">2·(h − y)·tan β</td><td class="n">${fmt(h.xB,2)} m</td></tr></tbody></table></div>
      <h3>Corte por la primera bahía (x = ${fmt(xc,1)} m)</h3>${svg}
      <p class="note">Línea azul: altura protegida (la esfera no baja de ella). Barras grises: equipos protegidos; rojas: equipos que sobresalen. Círculos: cables de guarda sobre los pórticos.</p>
      <h3>Elementos que la esfera toca</h3>${bad.length?`<ul>${bad.slice(0,15).map(b=>`<li>${esc(b.name)}: sobresale ${fmt(b.d,2)} m (x ${fmt(b.x,0)}, z ${fmt(b.z,0)})</li>`).join("")}</ul>`:'<p class="note">Ninguno.</p>'}
      <p class="note">Cálculo 3D: centros de esfera cada 0,5 m sobre los cables de guarda y altura protegida cada 1 m (precisión ± 0,3 m). Se usa el radio de cables (k = 1) en todo el patio, que es el caso más exigente.</p></div></div>`;}

/* =================== Malla =================== */
function paneMAL(){const m=R.m,p=C.mal,y=R.L.yard;
  const ok=v=>v?'<span class="ok">cumple</span>':'<span class="no">no cumple</span>';
  const st=[["Factor de reducción de la capa superficial","Cs = 1 − 0,09(1 − ρ/ρs)/(2hs + 0,09)",fmt(m.Cs,3),""],
    ["Tensión de toque tolerable ("+p.peso+" kg)",`Et = (1000 + 1,5·Cs·ρs)·${p.peso===50?"0,116":"0,157"}/√ts`,fmt(m.Etouch,1)+" V",""],
    ["Tensión de paso tolerable",`Ep = (1000 + 6·Cs·ρs)·${p.peso===50?"0,116":"0,157"}/√ts`,fmt(m.Estep,1)+" V",""],
    ["Constante de tiempo DC","Ta = (X/R)/(2π·60)",fmt(m.Tdc,4)+" s",""],["Factor de decremento","Df = √(1 + (Ta/tf)(1 − e^(−2tf/Ta)))",fmt(m.Df,3),""],
    ["Sección mínima del conductor","Amm² = I/√((TCAP·10⁻⁴/(tc·αr·ρr))·ln((K0 + Tm)/(K0 + Ta)))",fmt(m.Amin,1)+" mm²",`${S.SIZES[p.size][0]} = ${S.SIZES[p.size][1]} mm² ${m.okCond?"✓":"✗"}`],
    ["Conductores en cada dirección","nX × nY",`${m.nX} × ${m.nY}`,`D efectivo ${fmt(m.Deff,2)} m`],["Longitud de conductores","LC",fmt(m.LC,0)+" m",`varillas ${p.nR} × ${p.LR} m = ${fmt(m.LRt,0)} m`],
    ["Resistencia (Sverak)","Rg = ρ[1/LT + 1/√(20A)·(1 + 1/(1 + h√(20/A)))]",fmt(m.RgSv,3)+" Ω",m.rgMode==="sverak"?"usada":""],
    ["Resistencia (Schwarz)","Rg = (R1R2 − Rm²)/(R1 + R2 − 2Rm)",fmt(m.RgSz,3)+" Ω",`R1 ${fmt(m.R1,3)} · R2 ${m.R2?fmt(m.R2,3):"—"} · Rm ${m.Rm?fmt(m.Rm,3):"—"} · k1 ${fmt(m.k1,2)} · k2 ${fmt(m.k2,2)}${m.rgMode==="schwarz"?" · usada":""}`],
    ["Factor de división de corriente",p.sfMode==="calc"?"Sf = r·|Zeq/(Zeq + Rg)| (cables de guarda, Endrenyi)":"Sf dado",fmt(m.Sf,3),p.sfMode==="calc"?`r = ${p.r}`:"Sf = 1 es el criterio conservador"],
    ["Corriente máxima de malla","IG = Cp·Df·Sf·3I0",fmt(m.IG,0)+" A",""],["Elevación de potencial","GPR = IG·Rg",fmt(m.GPR,0)+" V",m.safeGPR?"≤ Et: diseño seguro sin más cálculo":"> Et: se calculan Em y Es"],
    ["Factores geométricos","n = na·nb; Kii; Kh = √(1 + h)",`n ${fmt(m.n,2)} · Kii ${fmt(m.Kii,3)} · Kh ${fmt(m.Kh,3)}`,""],
    ["Factor de espaciamiento de malla","Km",fmt(m.Km,3),""],["Factor de irregularidad","Ki = 0,644 + 0,148·n",fmt(m.Ki,3),""],["Factor de paso","Ks",fmt(m.Ks,3),""],
    ["Tensión de malla (toque real)","Em = ρ·Km·Ki·IG/LM",fmt(m.Em,1)+" V",`LM ${fmt(m.LM,0)} m · ${m.okEm?"≤":">"} Et ${fmt(m.Etouch,1)} V`],
    ["Tensión de paso real","Es = ρ·Ks·Ki·IG/LS",fmt(m.Es,1)+" V",`LS ${fmt(m.LS,0)} m · ${m.okEs?"≤":">"} Ep ${fmt(m.Estep,1)} V`],
    ["Longitud mínima para cumplir el toque","LM = ρ·Km·Ki·IG/Et",fmt(m.LMreq,0)+" m",""]];
  /* plano de la malla */
  const W=420,mg=12,sx=(W-2*mg)/p.Lx,Hh=Math.round(p.Ly*sx)+2*mg,X=v=>mg+v*sx,Yv=v=>mg+v*sx;
  let pl=`<svg viewBox="0 0 ${W} ${Hh}" width="100%" style="max-width:${W}px" role="img" aria-label="Planta de la malla">`;
  for(let i=0;i<m.nY;i++){const x=X(i*p.Lx/(m.nY-1));pl+=`<line x1="${x}" y1="${Yv(0)}" x2="${x}" y2="${Yv(p.Ly)}" stroke="var(--red)" stroke-width="1"/>`;}
  for(let j=0;j<m.nX;j++){const yy=Yv(j*p.Ly/(m.nX-1));pl+=`<line x1="${X(0)}" y1="${yy}" x2="${X(p.Lx)}" y2="${yy}" stroke="var(--red)" stroke-width="1"/>`;}
  const per=2*(p.Lx+p.Ly);for(let i=0;i<p.nR;i++){let s2=i/p.nR*per,a,b;if(s2<p.Lx){a=s2;b=0;}else if((s2-=p.Lx)<p.Ly){a=p.Lx;b=s2;}else if((s2-=p.Ly)<p.Lx){a=p.Lx-s2;b=p.Ly;}else{s2-=p.Lx;a=0;b=p.Ly-s2;}pl+=`<circle cx="${X(a)}" cy="${Yv(b)}" r="3" fill="var(--accent)"/>`;}
  const yx=(y.x1-y.x0),yz=(y.z1-y.z0);pl+=`<rect x="${X((p.Lx-yx)/2)}" y="${Yv((p.Ly-yz)/2)}" width="${yx*sx}" height="${yz*sx}" fill="var(--energ)" fill-opacity=".08" stroke="var(--energ)" stroke-dasharray="5 4"/></svg>`;
  return `<div class="mod"><div class="panel"><h2>Datos</h2><p class="note">Procedimiento completo de IEEE Std 80-2013 (pasos 1 a 12). El patio actual mide ${fmt(yx,0)} × ${fmt(yz,0)} m.</p>
    <button class="btn" id="bFit" type="button">Ajustar la malla al patio + 2 m por lado</button>
    <div class="form" style="margin-top:10px">
      <b style="grid-column:1/-1">Falla</b>
      ${num("mal","If","Corriente de falla a tierra 3I0","kA",0.1,"Del estudio de cortocircuito (ETAP)")}${num("mal","XR","Relación X/R en la falla","",0.1)}
      ${selF("mal","sfMode","Factor de división Sf",[["man","Valor dado"],["calc","Calculado con cables de guarda"]])}
      ${p.sfMode==="man"?num("mal","Sf","Sf","",0.01,"1 = toda la corriente por la malla"):num("mal","r","Factor de reducción r","",0.01)+num("mal","Rt","Resistencia de puesta a tierra de torres","Ω",1)+num("mal","n115","Líneas con cable de guarda (lado de la S/E)","",1)+num("mal","z115r","R del cable de guarda","Ω/km",0.01)+num("mal","z115x","X del cable de guarda","Ω/km",0.01)+num("mal","v115","Vano de las líneas","km",0.05)+num("mal","n230","Líneas del otro nivel","",1)+num("mal","z230r","R cable de guarda (otro nivel)","Ω/km",0.01)+num("mal","z230x","X cable de guarda (otro nivel)","Ω/km",0.01)+num("mal","v230","Vano (otro nivel)","km",0.05)}
      ${num("mal","Cp","Factor de crecimiento Cp","",0.01)}
      ${num("mal","tf","Duración de la falla tf","s",0.05)}${num("mal","ts","Duración del choque ts","s",0.05)}${num("mal","tc","Tiempo para dimensionar el conductor tc","s",0.05)}
      <b style="grid-column:1/-1">Suelo y capa superficial</b>
      ${num("mal","rho","Resistividad del suelo ρ","Ω·m",10)}${num("mal","rhos","Resistividad de la grava ρs","Ω·m",100)}${num("mal","hs","Espesor de la grava","m",0.05)}
      ${selF("mal","peso","Peso de la persona",[[50,"50 kg"],[70,"70 kg"]])}${num("mal","Ta","Temperatura ambiente","°C",1)}
      <b style="grid-column:1/-1">Geometría</b>
      ${num("mal","Lx","Largo de la malla","m",0.5)}${num("mal","Ly","Ancho de la malla","m",0.5)}${num("mal","D","Espaciamiento entre conductores","m",0.1)}${num("mal","h","Profundidad","m",0.05)}
      ${selF("mal","size","Calibre",Object.entries(S.SIZES).map(([k,v])=>[k,v[0]+" · "+v[1]+" mm²"]))}${selF("mal","mat","Material",Object.entries(S.MAT).map(([k,v])=>[k,v.n]))}${selF("mal","conn","Uniones",Object.entries(S.CONN).map(([k,v])=>[k,v.n]))}
      ${num("mal","nR","Número de varillas","",1)}${num("mal","LR","Longitud de cada varilla","m",0.1)}${num("mal","rodD","Diámetro de la varilla","mm",0.1,"15,9 mm = 5/8 in")}
      ${selF("mal","rodPos","Ubicación de varillas",[["esq","En el perímetro y esquinas"],["int","Repartidas en el interior"]])}${selF("mal","rgMode","Resistencia usada",[["schwarz","Schwarz (con varillas)"],["sverak","Sverak (simplificada)"]])}
    </div></div>
    <div class="panel"><h2>Resultados</h2>
      <div class="verdict ${m.ok?"good":"bad"}">${m.ok?"La malla cumple con IEEE 80: conductor suficiente y tensiones de toque y paso por debajo de las tolerables.":`La malla no cumple: ${!m.okCond?"el conductor es pequeño; ":""}${!m.okMalla?(m.okEm?"":"tensión de toque Em > Et; ")+(m.okEs?"":"tensión de paso Es > Ep; "):""}${m.fuera?"fuera del rango de validez de las ecuaciones (n ≤ 25, D ≥ 2,5 m, 0,25 ≤ h ≤ 2,5 m).":""}`}</div>
      <div class="kpis"><div><span>Rg</span><b>${fmt(m.Rg,3)} Ω</b></div><div><span>IG</span><b>${fmt(m.IG,0)} A</b></div><div><span>Em / Et</span><b>${fmt(m.Em,0)} / ${fmt(m.Etouch,0)} V</b></div><div><span>Es / Ep</span><b>${fmt(m.Es,0)} / ${fmt(m.Estep,0)} V</b></div></div>
      <div class="tw"><table class="t"><thead><tr><th>Paso</th><th>Ecuación</th><th>Valor</th><th>Nota</th></tr></thead><tbody>${st.map(r=>`<tr><td>${r[0]}</td><td class="f">${esc(r[1])}</td><td class="n">${r[2]}</td><td class="note">${esc(r[3])}</td></tr>`).join("")}</tbody></table></div>
      <h3>Planta de la malla</h3>${pl}<p class="note">Líneas rojas: conductores; puntos azules: varillas; recuadro punteado: patio de equipos del simulador. Active "Malla de tierra" en el patio 3D para verla bajo los equipos.</p>
      <p class="src">Validación: con los datos del Ejemplo 1 de IEEE 80 (70 × 70 m, D 7 m, ρ 400 Ω·m, h 0,5 m) el motor da Rg = 2,78 Ω, igual al ejemplo. Las ecuaciones de Schwarz usan k1 y k2 de la figura 25 de IEEE 80 interpolados con la profundidad.</p></div></div>`;}

/* =================== Ejemplo Termales =================== */
function paneTER(){
  const r=[["Configuración","Barra principal + barra de transferencia, 7 bahías de 11 m (1 reserva, 2 bancos, 3 líneas, transferencia)"],["Tensiones","230/115 kV, autotransformadores monofásicos 3 × 45 MVA por banco (ONAN/ONAF/OFAF 35/40/45 MVA), 2 bancos"],["Sitio","Santa Rosa de Cabal (Risaralda), 1800 m s. n. m., contaminación alta (IEC 60815 clase d)"],
    ["Aislamiento","BIL 550 kV en todo el equipo de 115 kV; pararrayos Siemens 3EL2 096-2PQ3 (Ur 96 kV, 226 kV a 10 kA), envolvente de 750 kV; Ka = 1,103"],["Interruptores y seccionadores","Hitachi DTB 145PM40SD (40 kA); 17 seccionadores SDF145 de 123 kV"],["Cadenas","87 cadenas de 17 discos de porcelana ANSI 52-3"],
    ["Barraje","Cable AAC 2500 kcmil (Lupine), flecha 0,33 m en vano de 11 m"],["Apantallamiento","Esfera rodante Sm = 16,69 m, puntas de 15 m en pórticos, 8 cables E–O y 3 N–S"],["Malla de tierra (Informe Final)","Sf = 1 (criterio del docente), IG = 31 500 A, ρ = 800 Ω·m con relleno FAVIGEL 80/100 Ω·m, grava 8534,4 Ω·m de 0,35 m; ETAP: Rg 0,381 Ω, toque 1370,4 ≤ 1433,4 V, paso 770,3 ≤ 5385,6 V"]];
  const e=[["Flujo de carga, caso base (líneas de 20 km, tap 0)","Cargas al 90,9 % de tensión, bancos al 90,5 % de su capacidad, unos 409 A por línea (491 A con factor 1,2)"],["Flujo con tap −5 % en el primario","Barra de 115 kV al 100,23 %, cargas al 95,72 %, bancos a 135,4 MVA (100,3 %)"],["Contingencia N-1 (sale un banco)","El otro banco llega a 232 MVA (172 %): se requiere deslastre de cerca del 40 % o un tercer banco"],
    ["Cortocircuito trifásico en la barra de 115 kV","30,00 kA (red equivalente de 30 kA, X/R 15)"],["Cortocircuito fase–tierra en la barra de 115 kV","31,18 kA, pico 80,3 kA (X/R ≈ 14,9)"],["Terciario y servicios auxiliares","Terciario 15,06 kA (pico 40,9 kA); barra de 208 V 11,08 kA; 2 transformadores de servicios auxiliares"]];
  return `<div class="panel"><h2>Ejemplo resuelto: S/E Termales 115 kV</h2><p class="note">Proyecto del curso (Grupos 1 a 4) que dio origen a este simulador. El botón carga su configuración y datos; los resultados de ETAP se muestran como referencia, porque el simulador no resuelve flujos de carga.</p>
    <button class="btn primary" id="bTer2" type="button">Cargar el ejemplo en el simulador</button>
    <h3>Diseño</h3><div class="tw"><table class="t"><tbody>${r.map(x=>`<tr><th style="width:30%">${esc(x[0])}</th><td>${esc(x[1])}</td></tr>`).join("")}</tbody></table></div>
    <h3>Resultados de ETAP</h3><div class="tw"><table class="t"><tbody>${e.map(x=>`<tr><th style="width:30%">${esc(x[0])}</th><td>${esc(x[1])}</td></tr>`).join("")}</tbody></table></div>
    <p class="note">Al cargar el ejemplo, la malla del simulador usa el suelo uniforme de 800 Ω·m: no modela el relleno FAVIGEL de dos capas, por eso su Rg y sus tensiones no coinciden con ETAP. Es un buen ejercicio para discutir en clase el efecto del mejoramiento del suelo.</p></div>`;}

function paneABOUT(){return `<div class="panel"><h2>Acerca del simulador</h2>
  <p><b>Creado por Santiago Alfonso Tinoco Pachón</b>, estudiante de Ingeniería Eléctrica de la Escuela Colombiana de Ingeniería Julio Garavito, como regalo para el curso de Diseño de Subestaciones.</p>
  <h3>Qué hace</h3><ul><li>Diez configuraciones (barra sencilla, seccionada, principal + transferencia, doble barra, doble barra + transferencia, doble barra con by-pass, interruptor y medio, doble interruptor, anillo y malla o anillo cruzado) con 1 a 12 líneas, 0 a 8 transformadores y reservas.</li>
  <li>Sala de control (IED) generada para la configuración elegida, con secuencia de eventos y oscilografía de cada falla.</li><li>Unifilar operable con enclavamientos de seccionadores, colores de tensión, simulación de fallas con falla de interruptor (50BF) y maniobras de mantenimiento.</li><li>Patio 3D generado con las distancias calculadas (RETIE 2013 y método del curso), con zona protegida y malla de tierra.</li>
  <li>Comparación cuantitativa de configuraciones: equipos, confiabilidad ante fallas y mantenimiento, área y costo relativo.</li><li>Coordinación de aislamiento con pararrayos y aisladores de catálogos reales (Siemens, ABB, Hubbell, Meister, GIG), apantallamiento IEEE 998 y malla IEEE 80 completa.</li></ul>
  <h3>Supuestos principales</h3><ul><li>Los transformadores son las fuentes (alimentados desde su lado de alta); las líneas son cargas, salvo que se marque "Las líneas también alimentan".</li>
  <li>Espaciamiento longitudinal de equipos en la bahía: 2,1 veces la separación entre fases (mínimo 3 m), escala que reproduce el patio de Termales a 115 kV.</li><li>Altura de cables de guarda automática: amarre + longitud de cadena + 2,5 m de punta.</li>
  <li>Costo relativo: peso 1 por interruptor y 0,2 por seccionador, ajustable.</li><li>La esfera rodante usa el radio de cables (k = 1) en todo el patio, el caso más exigente.</li></ul>
  <h3>Normas y referencias</h3><ul><li>IEC 60071-1 e IEC 60071-2: coordinación de aislamiento.</li><li>IEC 60815: selección de aisladores por contaminación.</li><li>RETIE 2013 (Resolución 90708 de 2013): distancias de seguridad.</li><li>IEEE Std 998-2012: apantallamiento de subestaciones.</li><li>IEEE Std 80-2013: seguridad en la puesta a tierra de subestaciones.</li><li>IEC 60865-1: efectos de las corrientes de cortocircuito en barrajes.</li></ul>
  <details><summary>Fuentes de catálogos</summary>${Object.values(CAT.FUENTES).map(f=>`<p class="src">${esc(f.t)}</p>`).join("")}</details>
  <p class="note">Calculadoras de base: coordinación de aislamiento (Ángel Daniel Cepeda), distancias (Óscar Julián Limas) y malla (Camilo Andrés Palomar), corregidas e integradas en el proyecto Termales.</p></div>`;}

/* =================== Render =================== */
function render(){const M=$("#main");if(scene)scene.visible=false;
  const t=ui.tab;
  if(t==="sld")M.innerHTML=paneSLD();else if(t==="ied")M.innerHTML=paneIED();else if(t==="p3d")M.innerHTML=pane3D();else if(t==="cmp")M.innerHTML=paneCMP();else if(t==="ais")M.innerHTML=paneAIS();
  else if(t==="dis")M.innerHTML=paneDIS();else if(t==="shd")M.innerHTML=paneSHD();else if(t==="mal")M.innerHTML=paneMAL();else if(t==="ter")M.innerHTML=paneTER();else M.innerHTML=paneABOUT();
  if(t==="sld"||t==="p3d"||t==="ied"){renderSide();bindOpBar();}if(t==="ied")bindIED();
  if(t==="sld"){const s=$("#sld");s.addEventListener("click",e=>{const g=e.target.closest(".el");if(!g)return;operate(g.dataset.sw);});
    s.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const g=e.target.closest(".el");if(g){e.preventDefault();operate(g.dataset.sw);}});}
  if(t==="p3d")mount3D();
  if(t==="cmp"){document.querySelectorAll("[data-cfg]").forEach(b=>b.addEventListener("click",()=>{ui.cfg=b.dataset.cfg;ui.tab="sld";tabs();change(true,true);}));
    $("#wCB").onchange=e=>{ui.wCB=+e.target.value||1;saveAll();render();};$("#wDS").onchange=e=>{ui.wDS=+e.target.value;saveAll();render();};}
  if(t==="ais"){$("#dpsFam").onchange=e=>{ui.dpsFam=e.target.value;change(false);};document.querySelectorAll("[data-ins]").forEach(tr=>tr.onclick=()=>{C.ais.ins=tr.dataset.ins;change(true);});}
  if(t==="shd"){$("#vNS").onchange=e=>{ui.nsWires=e.target.checked;change(false);};$("#vMast").onchange=e=>{ui.masts=e.target.checked;change(false);};$("#vMastH").onchange=e=>{ui.mastH=+e.target.value||3;change(false);};}
  if(t==="mal"){$("#bFit").onclick=()=>{const y=R.L.yard;C.mal.Lx=Math.ceil(y.x1-y.x0+4);C.mal.Ly=Math.ceil(y.z1-y.z0+4);change(false);};}
  if(t==="ter")$("#bTer2").onclick=loadTermales;
  bindForms();}

compute();rebuild();tabs();syncBar();render();
log("Simulador listo. Estado normal: todos los equipos en su posición de operación.");renderSide();
try{if(localStorage.getItem("sube-universal-guia")!=="no")guide(true);}catch(e){guide(true);}
}
