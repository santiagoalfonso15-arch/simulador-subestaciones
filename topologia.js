/* =====================================================================
   Simulador universal de subestaciones · Topologías
   Creado por Santiago Alfonso Tinoco Pachón (Escuela Colombiana de Ingeniería).
   Genera, para cada configuración, el grafo eléctrico (barras, nodos,
   interruptores 52 y seccionadores 89), el estado normal de operación,
   el dibujo unifilar y el análisis de confiabilidad (fallas, mantenimiento).
   ===================================================================== */
(function(){
"use strict";

const CONFIGS={
  sb:  {n:"Barra sencilla",corto:"BS",buses:["B1"],
        txt:"Una sola barra; cada bahía tiene un interruptor y dos seccionadores. Es la más económica y sencilla, pero una falla en la barra o su mantenimiento deja fuera toda la subestación, y para revisar un interruptor hay que sacar su circuito."},
  sbs: {n:"Barra sencilla seccionada",corto:"BSS",buses:["B1A","B1B"],
        txt:"La barra se parte en dos secciones unidas por un interruptor de seccionamiento. Una falla en barra solo saca la mitad de los circuitos."},
  bpt: {n:"Barra principal + barra de transferencia",corto:"BP+BT",buses:["BP","BT"],
        txt:"Cada circuito puede pasarse a la barra de transferencia por su seccionador de by-pass (89T) y quedar protegido por el interruptor de transferencia; así se hace mantenimiento a cualquier interruptor sin sacar su circuito. Una falla en la barra principal sigue sacando toda la subestación. Es la configuración de la S/E Termales 115 kV."},
  db:  {n:"Doble barra",corto:"DB",buses:["B1","B2"],
        txt:"Cada circuito se conecta a cualquiera de las dos barras con sus seccionadores selectores; el acople une las barras. Una falla en barra saca solo los circuitos conectados a ella, y se puede hacer mantenimiento a una barra sin cortar el servicio."},
  dbt: {n:"Doble barra + barra de transferencia",corto:"DB+BT",buses:["B1","B2","BT"],
        txt:"Suma las ventajas de la doble barra (flexibilidad, mantenimiento de barras) y de la transferencia (mantenimiento de interruptores sin cortar el circuito). Es la más costosa de las configuraciones de barras."},
  dby: {n:"Doble barra con seccionador de by-pass",corto:"DB+BY",buses:["B1","B2"],
        txt:"Doble barra donde cada interruptor tiene un seccionador de by-pass. Para revisar un interruptor se puentea y una de las barras pasa a ser de transferencia, con el acople haciendo de interruptor del circuito."},
  iym: {n:"Interruptor y medio",corto:"1½",buses:["B1","B2"],
        txt:"Cada diámetro tiene tres interruptores en serie entre las dos barras y alimenta dos circuitos: 1,5 interruptores por circuito. Una falla en barra no saca ningún circuito y cualquier interruptor se revisa sin corte. Muy usada en 230 kV y 500 kV en Colombia."},
  di:  {n:"Doble barra, doble interruptor",corto:"2×52",buses:["B1","B2"],
        txt:"Cada circuito tiene dos interruptores, uno hacia cada barra. Máxima confiabilidad y flexibilidad; también la más costosa (2 interruptores por circuito)."},
  ani: {n:"Anillo",corto:"Anillo",buses:[],
        txt:"No hay barras: los interruptores forman un anillo y cada circuito sale entre dos de ellos. Con un interruptor por circuito, cualquiera se revisa sin corte. Una falla de interruptor (50BF) puede partir el anillo; por eso se limita a unos 6 a 8 circuitos."},
  msh: {n:"Malla (anillo cruzado)",corto:"Malla",buses:[],
        txt:"Es un anillo al que se le agregan uniones transversales (cada una con su interruptor y dos seccionadores) entre nodos opuestos. Así, cuando el anillo se abre por mantenimiento o por una falla de interruptor (50BF), los circuitos siguen unidos por otro camino. Necesita 4 o más circuitos para tener uniones; con menos se comporta como un anillo."}
};
/* uniones transversales de la malla: nodo i con nodo i + n/2 (i = 0, 2, 4…) */
function meshTies(n){const h=Math.floor(n/2),t=[];if(n<4)return t;for(let i=0;i<h;i+=2)t.push([i,i+h]);return t;}
const ORDER=["sb","sbs","bpt","db","dbt","dby","iym","di","ani","msh"];

/* Orden físico de las bahías: transformadores repartidos entre las líneas, reservas al final */
function circuits(nL,nT,nR){
  const L=[],T=[],out=[];for(let i=1;i<=nL;i++)L.push({id:"L"+i,type:"L"});for(let i=1;i<=nT;i++)T.push({id:"T"+i,type:"T"});
  const tot=nL+nT;let li=0,ti=0;
  for(let k=0;k<tot;k++){const wantT=T.length&&(ti+0.5)/T.length<=(k+1)/tot&&ti<T.length;if((wantT||li>=L.length)&&ti<T.length)out.push(T[ti++]);else out.push(L[li++]);}
  for(let i=1;i<=nR;i++)out.push({id:"R"+i,type:"R"});
  return out;}

/* ---------------- Grafo ---------------- */
function build(cfg,nL,nT,nR){
  const C=CONFIGS[cfg],cs=circuits(nL,nT,nR),act=cs.filter(c=>c.type!=="R");
  const G={cfg,C,cs,act,buses:C.buses.slice(),sw:[],bays:[],nodes:new Set()};
  const sw=(id,type,a,b,bay,role,normal=1,name)=>{G.sw.push({id,type,a,b,bay,role,normal,name:name||id});G.nodes.add(a);G.nodes.add(b);};
  const bay=(id,kind,extra)=>{const o=Object.assign({id,kind},extra||{});G.bays.push(o);return o;};
  G.buses.forEach(b=>G.nodes.add(b));
  const std=(c,bus,k)=>{ /* bahía convencional: barra, 89B, 52, 89L, circuito */
    sw("89B-"+c.id,"DS",bus,c.id+".n1",c.id,"Seccionador de barra");sw("52-"+c.id,"CB",c.id+".n1",c.id+".n2",c.id,"Interruptor");sw("89L-"+c.id,"DS",c.id+".n2",c.id+".ck",c.id,c.type==="T"?"Seccionador del transformador":"Seccionador de línea");};
  const half=Math.ceil(act.length/2);
  if(cfg==="sb"){act.forEach(c=>{bay(c.id,"c",{c});std(c,"B1");});}
  else if(cfg==="sbs"){act.forEach((c,i)=>{if(i===half){bay("SEC","sec");sw("89-SEC1","DS","B1A","SEC.n1","SEC","Seccionador");sw("52-SEC","CB","SEC.n1","SEC.n2","SEC","Interruptor de seccionamiento");sw("89-SEC2","DS","SEC.n2","B1B","SEC","Seccionador");}
      bay(c.id,"c",{c,sec:i<half?"A":"B"});std(c,i<half?"B1A":"B1B");});
    if(act.length<=half){bay("SEC","sec");sw("89-SEC1","DS","B1A","SEC.n1","SEC","Seccionador");sw("52-SEC","CB","SEC.n1","SEC.n2","SEC","Interruptor de seccionamiento");sw("89-SEC2","DS","SEC.n2","B1B","SEC","Seccionador");}}
  else if(cfg==="bpt"){act.forEach(c=>{bay(c.id,"c",{c});std(c,"BP");sw("89T-"+c.id,"DS","BT",c.id+".ck",c.id,"Seccionador de transferencia (by-pass)",0);});
    bay("AT","at");sw("89-AT1","DS","BP","AT.n1","AT","Seccionador");sw("52-AT","CB","AT.n1","AT.n2","AT","Interruptor de transferencia",0);sw("89-AT2","DS","AT.n2","BT","AT","Seccionador");}
  else if(cfg==="db"||cfg==="dbt"||cfg==="dby"){
    act.forEach((c,i)=>{bay(c.id,"c",{c});const onB1=i%2===0;
      sw("89B1-"+c.id,"DS","B1",c.id+".n1",c.id,"Selector de barra 1",onB1?1:0);sw("89B2-"+c.id,"DS","B2",c.id+".n1",c.id,"Selector de barra 2",onB1?0:1);
      sw("52-"+c.id,"CB",c.id+".n1",c.id+".n2",c.id,"Interruptor");sw("89L-"+c.id,"DS",c.id+".n2",c.id+".ck",c.id,c.type==="T"?"Seccionador del transformador":"Seccionador de línea");
      if(cfg==="dbt")sw("89T-"+c.id,"DS","BT",c.id+".ck",c.id,"Seccionador de transferencia (by-pass)",0);
      if(cfg==="dby")sw("89BP-"+c.id,"DS",c.id+".n1",c.id+".ck",c.id,"Seccionador de by-pass del interruptor",0);});
    bay("AC","ac");sw("89-AC1","DS","B1","AC.n1","AC","Seccionador");sw("52-AC","CB","AC.n1","AC.n2","AC","Interruptor de acople");sw("89-AC2","DS","AC.n2","B2","AC","Seccionador");
    if(cfg==="dbt"){bay("AT","at2");sw("89-AT1","DS","B1","AT.n1","AT","Selector barra 1");sw("89-AT2","DS","B2","AT.n1","AT","Selector barra 2",0);sw("52-AT","CB","AT.n1","AT.n2","AT","Interruptor de transferencia",0);sw("89-AT3","DS","AT.n2","BT","AT","Seccionador");}}
  else if(cfg==="iym"){
    /* cada diámetro lleva, si se puede, una línea y un transformador */
    const Ls=act.filter(c=>c.type==="L"),Ts=act.filter(c=>c.type==="T"),pairs=[];
    while(Ls.length||Ts.length){const a=Ts.length?Ts.shift():Ls.shift(),b=Ls.length?Ls.shift():(Ts.length?Ts.shift():null);pairs.push([a,b]);}
    pairs.forEach((pr,k)=>{const d="D"+(k+1),A=pr[0],B=pr[1];bay(d,"dia",{a:A,b:B});
      sw(`89-${d}.1`,"DS","B1",d+".a1",d,"Seccionador");sw(`52-${d}.1`,"CB",d+".a1",d+".a2",d,"Interruptor lado barra 1");sw(`89-${d}.1b`,"DS",d+".a2",d+".A",d,"Seccionador");
      if(B){sw(`89-${d}.2a`,"DS",d+".A",d+".b1",d,"Seccionador");sw(`52-${d}.2`,"CB",d+".b1",d+".b2",d,"Interruptor central");sw(`89-${d}.2b`,"DS",d+".b2",d+".B",d,"Seccionador");
        sw(`89-${d}.3b`,"DS",d+".B",d+".c2",d,"Seccionador");sw(`52-${d}.3`,"CB",d+".c2",d+".c1",d,"Interruptor lado barra 2");sw(`89-${d}.3`,"DS",d+".c1","B2",d,"Seccionador");}
      else{sw(`89-${d}.3b`,"DS",d+".A",d+".c2",d,"Seccionador");sw(`52-${d}.3`,"CB",d+".c2",d+".c1",d,"Interruptor lado barra 2");sw(`89-${d}.3`,"DS",d+".c1","B2",d,"Seccionador");}
      sw("89L-"+A.id,"DS",d+".A",A.id+".ck",d,"Seccionador del circuito");if(B)sw("89L-"+B.id,"DS",d+".B",B.id+".ck",d,"Seccionador del circuito");});}
  else if(cfg==="di"){act.forEach(c=>{bay(c.id,"c",{c});const x=c.id;
      sw(`89-${x}.1`,"DS","B1",x+".a1",x,"Seccionador barra 1");sw(`52-${x}.1`,"CB",x+".a1",x+".a2",x,"Interruptor barra 1");sw(`89-${x}.1b`,"DS",x+".a2",x+".N",x,"Seccionador");
      sw(`89-${x}.2b`,"DS",x+".N",x+".b2",x,"Seccionador");sw(`52-${x}.2`,"CB",x+".b2",x+".b1",x,"Interruptor barra 2");sw(`89-${x}.2`,"DS",x+".b1","B2",x,"Seccionador barra 2");
      sw("89L-"+x,"DS",x+".N",x+".ck",x,"Seccionador del circuito");});}
  else if(cfg==="ani"||cfg==="msh"){const n=act.length;act.forEach((c,i)=>{bay(c.id,"c",{c});const R="R"+i,R2="R"+((i+1)%n),s="S"+(i+1);
      sw("89L-"+c.id,"DS",R,c.id+".ck",c.id,"Seccionador del circuito");
      if(n>1){sw(`89-${s}a`,"DS",R,s+".1",s,"Seccionador");sw(`52-${s}`,"CB",s+".1",s+".2",s,cfg==="msh"?"Interruptor de la malla":"Interruptor del anillo");sw(`89-${s}b`,"DS",s+".2",R2,s,"Seccionador");}});
      if(cfg==="msh")meshTies(n).forEach(([i,j],t)=>{const X="X"+(t+1);G.ties=G.ties||[];G.ties.push({id:X,i,j});
        sw(`89-${X}a`,"DS","R"+i,X+".1",X,"Seccionador de la unión transversal");sw(`52-${X}`,"CB",X+".1",X+".2",X,"Interruptor de la unión transversal");sw(`89-${X}b`,"DS",X+".2","R"+j,X,"Seccionador de la unión transversal");});}
  /* nodo de cada circuito */
  act.forEach(c=>{c.ck=c.id+".ck";G.nodes.add(c.ck);});
  G.byId={};G.sw.forEach(s=>G.byId[s.id]=s);
  return G;}

function normalState(G){const st={};G.sw.forEach(s=>st[s.id]=s.normal);return st;}

/* ---------------- Conectividad ---------------- */
function adjacency(G,st,skip){const adj={};G.nodes.forEach(n=>adj[n]=[]);
  G.sw.forEach(s=>{if(skip&&skip(s))return;if(st[s.id]){adj[s.a].push([s.b,s]);adj[s.b].push([s.a,s]);}});return adj;}
function comp(adj,start,stop){const seen=new Set([start]),q=[start];while(q.length){const n=q.pop();for(const [m,s] of adj[n]||[]){if(stop&&stop(s))continue;if(!seen.has(m)){seen.add(m);q.push(m);}}}return seen;}
/* fuentes: transformadores (alimentados desde su lado de alta) y, si se pide, también las líneas */
function sources(G,opt){return G.act.filter(c=>(c.type==="T"||opt.lineSrc)&&!(opt.out&&opt.out.has(c.id))).map(c=>c.ck);}
function energized(G,st,opt={}){const adj=adjacency(G,st),E=new Set();
  const dead=opt.dead||new Set();
  sources(G,opt).forEach(s=>{if(E.has(s))return;comp(adj,s).forEach(n=>E.add(n));});
  dead.forEach(n=>E.delete(n));return E;}
function served(G,E){return G.act.filter(c=>c.type==="L").map(c=>({id:c.id,ok:E.has(c.ck)}));}

/* Enclavamiento de seccionadores: no pueden abrir ni cerrar corriente.
   Se permite si sus dos lados quedan unidos por otro camino cerrado (paralelo)
   o si uno de los lados no tiene circuitos (solo tramos muertos de la bahía). */
function dsAllowed(G,st,s,opt={}){
  if(s.type!=="DS")return {ok:true};
  const adj=adjacency(G,st,x=>x.id===s.id),A=comp(adj,s.a),B=comp(adj,s.b);
  if(A.has(s.b))return {ok:true,why:"Sus dos lados están unidos por otro camino cerrado (maniobra en paralelo, sin interrumpir corriente)."};
  const src=new Set(sources(G,opt)),cks=new Set(G.act.map(c=>c.ck)),hasSrc=S=>[...S].some(n=>src.has(n)),hasCk=S=>[...S].some(n=>cks.has(n));
  const eA=hasSrc(A),eB=hasSrc(B),cA=hasCk(A),cB=hasCk(B);
  if((eA&&cB)||(eB&&cA))return {ok:false,why:`El ${s.id} ${st[s.id]?"abriría":"cerraría"} corriente de carga. Primero ${st[s.id]?"abra":"deje abierto"} el interruptor de la bahía o cierre un camino en paralelo.`};
  return {ok:true,why:"Uno de sus lados está sin tensión o sin circuitos conectados: maniobra en vacío."};}

/* Disparo de protecciones ante una falla.
   loc: {bus:"B1"} o {ck:"L1"}; stuck: id del interruptor que no abre (50BF) */
function fault(G,st,loc,stuck){
  const start=loc.bus?loc.bus:G.act.find(c=>c.id===loc.ck).ck;
  const adj=adjacency(G,st);
  const zone=comp(adj,start,s=>s.type==="CB");
  let trip=G.sw.filter(s=>s.type==="CB"&&st[s.id]&&(zone.has(s.a)||zone.has(s.b)));
  const res={zone:[...zone],trip:trip.map(s=>s.id),bf:[]};
  if(stuck&&trip.some(s=>s.id===stuck)){const S=G.byId[stuck];
    const z2=new Set([...comp(adj,S.a,s=>s.type==="CB"),...comp(adj,S.b,s=>s.type==="CB")]);
    const bf=G.sw.filter(s=>s.type==="CB"&&st[s.id]&&s.id!==stuck&&!res.trip.includes(s.id)&&(z2.has(s.a)||z2.has(s.b)));
    res.bf=bf.map(s=>s.id);res.trip=res.trip.filter(x=>x!==stuck);res.stuck=stuck;z2.forEach(n=>zone.add(n));res.zone=[...zone];}
  const st2=Object.assign({},st);res.trip.concat(res.bf).forEach(id=>st2[id]=0);
  res.st=st2;res.dead=new Set(res.zone);
  return res;}

/* Máxima continuidad posible si un elemento sale de servicio (se cierran todos los demás equipos):
   responde si con alguna maniobra los circuitos pueden seguir en servicio. */
function maxService(G,opt,removed,bypassBay){
  /* los seccionadores de transferencia o by-pass sirven para un circuito a la vez: solo se cierran los de la bahía en mantenimiento */
  const st={};G.sw.forEach(s=>st[s.id]=(/^89(T|BP)-/.test(s.id)&&s.bay!==bypassBay)?0:1);
  const rm=new Set(removed||[]);G.sw.forEach(s=>{if(rm.has(s.id))st[s.id]=0;});
  let E=energized(G,st,opt);
  if(opt.deadNodes)opt.deadNodes.forEach(n=>E.delete(n));
  return G.act.filter(c=>c.type==="L"&&!E.has(c.ck)).map(c=>c.id);}

/* Análisis de confiabilidad determinístico de la configuración (todo en estado normal) */
function analyze(G,opt={}){
  const st=normalState(G),CB=G.sw.filter(s=>s.type==="CB"),DS=G.sw.filter(s=>s.type==="DS"),nL=G.act.filter(c=>c.type==="L").length;
  const lost=r=>{const E=energized(G,r.st,opt);r.dead.forEach(n=>E.delete(n));return G.act.filter(c=>c.type==="L"&&!E.has(c.ck)).map(c=>c.id);};
  /* 1. falla en barra (peor caso) */
  let bus={n:0,which:"—",list:[]};
  const zonesBus=G.buses;
  zonesBus.forEach(b=>{const r=fault(G,st,{bus:b});const L=lost(r);if(L.length>=bus.n)bus={n:L.length,which:b,list:L};});
  /* 2. falla en una línea con falla del interruptor (50BF), peor caso */
  let bf={n:0,which:"—",list:[]};
  G.act.filter(c=>c.type==="L").forEach(c=>{const r0=fault(G,st,{ck:c.id});r0.trip.forEach(cb=>{const r=fault(G,st,{ck:c.id},cb);const L=lost(r).filter(x=>x!==c.id);if(L.length>=bf.n)bf={n:L.length,which:`${c.id} con ${cb} trabado`,list:L};});});
  /* 3. mantenimiento de un interruptor sin cortar circuitos */
  let mCB={n:0,which:"—"};
  CB.forEach(s=>{const side=G.sw.filter(x=>x.type==="DS"&&(x.a===s.a||x.b===s.a||x.a===s.b||x.b===s.b)&&x.bay===s.bay);
    const L=maxService(G,opt,[s.id],s.bay);if(L.length>mCB.n)mCB={n:L.length,which:s.id};});
  /* 4. mantenimiento de una barra */
  let mBus={n:0,which:"—"};
  G.buses.forEach(b=>{const rem=G.sw.filter(s=>s.a===b||s.b===b).map(s=>s.id);const L=maxService(G,opt,rem);if(L.length>mBus.n)mBus={n:L.length,which:b};});
  return {nCB:CB.length,nDS:DS.length,nL,cbPer:CB.length/Math.max(1,G.act.length),bus,bf,mCB,mBus};}

/* ---------------- Dibujo unifilar (SVG) ----------------
   Devuelve barras, tramos de conductor (cada uno con su nodo) y equipos con coordenadas. */
function sld(G){
  const out={bus:[],wire:[],sw:[],ck:[],lab:[],W:0,H:0};
  const W=(node,pts)=>out.wire.push({node,pts});
  const S=(id,x1,y1,x2,y2)=>{const s=G.byId[id];if(s)out.sw.push({id,x1,y1,x2,y2});};
  const CK=(c,x,y,dir)=>out.ck.push({id:c.id,type:c.type,node:c.ck,x,y,dir:dir||"down"});
  const cfg=G.cfg,byp=["bpt","dbt","dby","db"].includes(cfg);let x=byp?96:cfg==="iym"?150:70;
  const colW={c:byp?(cfg==="db"?150:150):92,sec:110,at:110,ac:110,at2:130,dia:250};
  const busY={};
  if(cfg==="sb"){busY.B1=70;}
  if(cfg==="sbs"){busY.B1A=busY.B1B=70;}
  if(cfg==="bpt"){busY.BT=46;busY.BP=86;}
  if(cfg==="db"||cfg==="dby"){busY.B1=50;busY.B2=84;}
  if(cfg==="dbt"){busY.BT=34;busY.B1=64;busY.B2=94;}
  if(cfg==="iym"||cfg==="di"){busY.B1=50;busY.B2=cfg==="iym"?560:420;}
  const vchain=(x,y0,bus,c)=>{ /* 89B, 52, 89L y circuito */
    const y=y0;S("89B-"+c.id,x,y+28,x,y+62);W(bus,[[x,busY[bus]],[x,y+28]]);W(c.id+".n1",[[x,y+62],[x,y+80]]);
    S("52-"+c.id,x,y+80,x,y+130);W(c.id+".n2",[[x,y+130],[x,y+148]]);S("89L-"+c.id,x,y+148,x,y+182);W(c.ck,[[x,y+182],[x,y+230]]);CK(c,x,y+230);};
  if(["sb","sbs","bpt"].includes(cfg)){
    const top=cfg==="bpt"?86:70;
    G.bays.forEach(b=>{
      if(b.kind==="c"){const bus=cfg==="sb"?"B1":cfg==="bpt"?"BP":(b.sec==="A"?"B1A":"B1B");vchain(x,top,bus,b.c);
        if(cfg==="bpt"){const xb=x+28;W(b.c.ck,[[x,top+205],[xb,top+205],[xb,top+170]]);S("89T-"+b.c.id,xb,top+170,xb,top+136);W("BT",[[xb,top+136],[xb,busY.BT]]);}
        x+=colW.c;}
      else if(b.kind==="sec"){const xa=x,xb2=x+56;W("B1A",[[xa,70],[xa,98]]);S("89-SEC1",xa,98,xa,132);W("SEC.n1",[[xa,132],[xa,150],[xa+14,150]]);S("52-SEC",xa+14,150,xb2-14,150);W("SEC.n2",[[xb2-14,150],[xb2,150],[xb2,132]]);S("89-SEC2",xb2,132,xb2,98);W("B1B",[[xb2,98],[xb2,70]]);
        out.lab.push({x:(xa+xb2)/2,y:178,t:"Seccionamiento"});out.secX=x+28;x+=colW.sec;}
      else if(b.kind==="at"){const xa=x,xb2=x+56;W("BP",[[xa,busY.BP],[xa,busY.BP+30]]);S("89-AT1",xa,busY.BP+30,xa,busY.BP+64);W("AT.n1",[[xa,busY.BP+64],[xa,busY.BP+84]]);S("52-AT",xa,busY.BP+84,xa,busY.BP+134);
        W("AT.n2",[[xa,busY.BP+134],[xa,busY.BP+152],[xb2,busY.BP+152],[xb2,busY.BP+120]]);S("89-AT2",xb2,busY.BP+120,xb2,busY.BP+86);W("BT",[[xb2,busY.BP+86],[xb2,busY.BT]]);out.lab.push({x:(xa+xb2)/2,y:busY.BP+180,t:"Transferencia"});x+=colW.at;}});}
  else if(["db","dbt","dby"].includes(cfg)){
    const y0=busY.B2;
    G.bays.forEach(b=>{
      if(b.kind==="c"){const c=b.c,xl=x-14,xr=x+14;
        W("B1",[[xl,busY.B1],[xl,y0+22]]);S("89B1-"+c.id,xl,y0+22,xl,y0+54);W("B2",[[xr,busY.B2],[xr,y0+22]]);S("89B2-"+c.id,xr,y0+22,xr,y0+54);
        W(c.id+".n1",[[xl,y0+54],[xl,y0+66],[xr,y0+66],[xr,y0+54]]);W(c.id+".n1",[[x,y0+66],[x,y0+80]]);
        S("52-"+c.id,x,y0+80,x,y0+128);W(c.id+".n2",[[x,y0+128],[x,y0+146]]);S("89L-"+c.id,x,y0+146,x,y0+180);W(c.ck,[[x,y0+180],[x,y0+232]]);CK(c,x,y0+232);
        if(cfg==="dbt"){const xb=x+30;W(c.ck,[[x,y0+206],[xb,y0+206],[xb,y0+172]]);S("89T-"+c.id,xb,y0+172,xb,y0+138);W("BT",[[xb,y0+138],[xb,busY.BT]]);}
        if(cfg==="dby"){const xb=x+30;W(c.id+".n1",[[x,y0+72],[xb,y0+72],[xb,y0+96]]);S("89BP-"+c.id,xb,y0+96,xb,y0+150);W(c.ck,[[xb,y0+150],[xb,y0+200],[x,y0+200]]);}
        x+=colW.c;}
      else if(b.kind==="ac"){const xa=x,xb2=x+52;W("B1",[[xa,busY.B1],[xa,y0+22]]);S("89-AC1",xa,y0+22,xa,y0+56);W("AC.n1",[[xa,y0+56],[xa,y0+76],[xa+12,y0+76]]);S("52-AC",xa+12,y0+76,xb2-12,y0+76);W("AC.n2",[[xb2-12,y0+76],[xb2,y0+76],[xb2,y0+56]]);S("89-AC2",xb2,y0+56,xb2,y0+22);W("B2",[[xb2,y0+22],[xb2,busY.B2]]);
        out.lab.push({x:(xa+xb2)/2,y:y0+104,t:"Acople"});x+=colW.ac;}
      else if(b.kind==="at2"){const xl=x-12,xr=x+12,xb2=x+56;W("B1",[[xl,busY.B1],[xl,y0+22]]);S("89-AT1",xl,y0+22,xl,y0+54);W("B2",[[xr,busY.B2],[xr,y0+22]]);S("89-AT2",xr,y0+22,xr,y0+54);
        W("AT.n1",[[xl,y0+54],[xl,y0+66],[xr,y0+66],[xr,y0+54]]);W("AT.n1",[[x,y0+66],[x,y0+80]]);S("52-AT",x,y0+80,x,y0+128);W("AT.n2",[[x,y0+128],[x,y0+146],[xb2,y0+146],[xb2,y0+112]]);S("89-AT3",xb2,y0+112,xb2,y0+78);W("BT",[[xb2,y0+78],[xb2,busY.BT]]);
        out.lab.push({x:x+22,y:y0+174,t:"Transferencia"});x+=colW.at2;}});}
  else if(cfg==="iym"){
    G.bays.forEach(b=>{const d=b.id,y1=busY.B1,y2=busY.B2,xc=x;
      const seq=b.b?[["89-"+d+".1"],["52-"+d+".1"],["89-"+d+".1b"],["A"],["89-"+d+".2a"],["52-"+d+".2"],["89-"+d+".2b"],["B"],["89-"+d+".3b"],["52-"+d+".3"],["89-"+d+".3"]]
                  :[["89-"+d+".1"],["52-"+d+".1"],["89-"+d+".1b"],["A"],["89-"+d+".3b"],["52-"+d+".3"],["89-"+d+".3"]];
      const len=k=>k.startsWith("52")?46:k.startsWith("89")?32:0,gap=(y2-y1-seq.reduce((a,s)=>a+len(s[0]),0))/(seq.length+1);
      let y=y1,prev="B1";const nodeAfter={"89-":null};
      seq.forEach((s,i)=>{const k=s[0];
        if(k==="A"||k==="B"){const nd=d+"."+k,yy=y+gap;W(prev,[[xc,y],[xc,yy]]);const c=k==="A"?b.a:b.b,dir=k==="A"?-1:1;
          W(nd,[[xc,yy],[xc+dir*24,yy]]);S("89L-"+c.id,xc+dir*24,yy,xc+dir*58,yy);W(c.ck,[[xc+dir*58,yy],[xc+dir*74,yy]]);CK(c,xc+dir*74,yy,dir<0?"left":"right");y=yy;prev=nd;return;}
        const sw=G.byId[k];const yy=y+gap;W(prev,[[xc,y],[xc,yy]]);S(k,xc,yy,xc,yy+len(k));y=yy+len(k);prev=sw.a===prev?sw.b:sw.a;});
      W("B2",[[xc,y],[xc,y2]]);out.lab.push({x:xc,y:y2+22,t:"Diámetro "+d.slice(1)});x+=colW.dia;});}
  else if(cfg==="di"){
    G.bays.forEach(b=>{const c=b.c,id=c.id,y1=busY.B1,y2=busY.B2,ym=(y1+y2)/2;
      W("B1",[[x,y1],[x,y1+24]]);S(`89-${id}.1`,x,y1+24,x,y1+56);W(id+".a1",[[x,y1+56],[x,y1+70]]);S(`52-${id}.1`,x,y1+70,x,y1+116);W(id+".a2",[[x,y1+116],[x,y1+130]]);S(`89-${id}.1b`,x,y1+130,x,y1+162);
      W(id+".N",[[x,y1+162],[x,y2-162]]);S(`89-${id}.2b`,x,y2-162,x,y2-130);W(id+".b2",[[x,y2-130],[x,y2-116]]);S(`52-${id}.2`,x,y2-116,x,y2-70);W(id+".b1",[[x,y2-70],[x,y2-56]]);S(`89-${id}.2`,x,y2-56,x,y2-24);W("B2",[[x,y2-24],[x,y2]]);
      W(id+".N",[[x,ym],[x+22,ym]]);S("89L-"+id,x+22,ym,x+54,ym);W(c.ck,[[x+54,ym],[x+66,ym]]);CK(c,x+66,ym,"right");x+=170;});}
  else if(cfg==="ani"||cfg==="msh"){
    const ties=G.ties||[],n=G.act.length,step=200,yT=150,yB=ties.length?yT+90+ties.length*70:330;
    /* uniones transversales: bajan desde los nodos y cruzan a un nivel propio */
    ties.forEach((t,k)=>{const xi=x+t.i*step,xj=x+t.j*step,yy=yT+80+k*70,xm=xi+step*(Math.floor((t.j-t.i)/2)+0.5),X=t.id;
      W("R"+t.i,[[xi,yT],[xi,yy],[xm-92,yy]]);S(`89-${X}a`,xm-92,yy,xm-60,yy);W(X+".1",[[xm-60,yy],[xm-30,yy]]);S(`52-${X}`,xm-30,yy,xm+30,yy);W(X+".2",[[xm+30,yy],[xm+60,yy]]);S(`89-${X}b`,xm+60,yy,xm+92,yy);W("R"+t.j,[[xm+92,yy],[xj,yy],[xj,yT]]);
      out.lab.push({x:xm,y:yy+26,t:"Unión transversal "+X});});
    G.act.forEach((c,i)=>{const xn=x+i*step,R="R"+i;W(R,[[xn,yT],[xn,yT-22]]);S("89L-"+c.id,xn,yT-22,xn,yT-56);W(c.ck,[[xn,yT-56],[xn,yT-74]]);CK(c,xn,yT-74,"up");
      if(n<2)return;const s="S"+(i+1);
      if(i<n-1){const a=xn,b=xn+step;W(R,[[a,yT],[a+14,yT]]);S(`89-${s}a`,a+14,yT,a+46,yT);W(s+".1",[[a+46,yT],[a+70,yT]]);S(`52-${s}`,a+70,yT,a+130,yT);W(s+".2",[[a+130,yT],[a+154,yT]]);S(`89-${s}b`,a+154,yT,a+186,yT);W("R"+(i+1),[[a+186,yT],[b,yT]]);}
      else{const a=xn,b=x;W(R,[[a,yT],[a,yB]]);const xm=(a+b)/2;W(R,[[a,yB],[xm+92,yB]]);S(`89-${s}a`,xm+92,yB,xm+60,yB);W(s+".1",[[xm+60,yB],[xm+30,yB]]);S(`52-${s}`,xm+30,yB,xm-30,yB);W(s+".2",[[xm-30,yB],[xm-60,yB]]);S(`89-${s}b`,xm-60,yB,xm-92,yB);W("R0",[[xm-92,yB],[b,yB],[b,yT]]);}});
    x+=Math.max(1,n-1)*step+80;out.lab.push({x:70+Math.max(1,n-1)*step/2,y:yB+26,t:cfg==="msh"?"Cierre de la malla":"Cierre del anillo"});}
  /* bahías de reserva */
  G.cs.filter(c=>c.type==="R").forEach(c=>{out.ck.push({id:c.id,type:"R",x,y:(busY.BP||busY.B2||busY.B1||busY.B1A||150)+40});x+=70;});
  /* barras */
  const x0=36,x1=x-30;
  if(cfg==="sbs"){const xs=out.secX||x1/2;out.bus.push({id:"B1A",y:70,x0,x1:xs-4,lab:"Barra 1A"},{id:"B1B",y:70,x0:xs+4,x1,lab:"Barra 1B"});}
  else Object.keys(busY).forEach(b=>out.bus.push({id:b,y:busY[b],x0,x1,lab:{B1:"Barra 1",B2:"Barra 2",BP:"Barra principal",BT:"Barra de transferencia"}[b]}));
  let maxY=0;out.wire.forEach(w=>w.pts.forEach(p=>maxY=Math.max(maxY,p[1])));out.ck.forEach(c=>maxY=Math.max(maxY,c.y+44));out.bus.forEach(b=>maxY=Math.max(maxY,b.y+30));out.lab.forEach(l=>maxY=Math.max(maxY,l.y+10));
  out.W=Math.max(x+10,420);out.H=maxY+20;
  return out;}

/* Maniobras típicas de mantenimiento de un interruptor de línea, por configuración (texto didáctico) */
const MANIOBRA={
  sb:["Abrir 52 del circuito.","Abrir 89L y 89B.","Poner a tierra el interruptor (seccionadores de puesta a tierra).","El circuito queda sin servicio durante el mantenimiento."],
  sbs:["Igual que en barra sencilla: abrir 52, luego 89L y 89B.","El circuito queda sin servicio; la otra sección sigue operando."],
  bpt:["Cerrar 52 de transferencia (con sus seccionadores cerrados) para energizar la barra de transferencia.","Cerrar 89T del circuito (paralelo: no hay corriente que interrumpir).","Pasar el disparo de las protecciones del circuito al 52 de transferencia.","Abrir 52 del circuito y luego 89L y 89B.","El circuito sigue en servicio a través de la transferencia."],
  db:["La doble barra sola no permite revisar un interruptor sin cortar el circuito.","Abrir 52 del circuito, luego 89L y el selector cerrado.","El circuito queda sin servicio."],
  dbt:["Seleccionar la barra en que está el circuito en la bahía de transferencia y cerrar su 52.","Cerrar 89T del circuito.","Pasar el disparo al 52 de transferencia y abrir el 52 del circuito, 89L y el selector.","El circuito sigue en servicio."],
  dby:["Pasar todos los demás circuitos a una barra (por ejemplo B1) con el acople cerrado.","Dejar el circuito en B2 y cerrar su seccionador de by-pass.","Pasar el disparo al 52 de acople; abrir el 52 del circuito y sus seccionadores.","B2 queda como barra de transferencia y el acople protege el circuito."],
  iym:["Abrir el 52 que se va a revisar: los circuitos del diámetro siguen alimentados por los otros interruptores.","Abrir sus dos seccionadores y poner a tierra.","Ningún circuito sale de servicio."],
  di:["Abrir el 52 que se va a revisar; el circuito sigue por el otro interruptor y la otra barra.","Abrir sus seccionadores y poner a tierra.","Ningún circuito sale de servicio."],
  ani:["Abrir el 52 del anillo que se va a revisar: el anillo queda abierto, pero todos los circuitos siguen alimentados.","Abrir sus seccionadores y poner a tierra.","Mientras dure el trabajo, una nueva falla puede partir el anillo en dos."],
  msh:["Abrir el 52 de la malla que se va a revisar: el lazo queda abierto, pero todos los circuitos siguen alimentados.","Abrir sus seccionadores y poner a tierra.","Las uniones transversales mantienen unidos los circuitos aunque ocurra una segunda falla durante el trabajo."]
};

window.TOPO={CONFIGS,ORDER,meshTies,circuits,build,normalState,energized,served,dsAllowed,fault,maxService,analyze,sld,MANIOBRA,adjacency,comp};
})();
