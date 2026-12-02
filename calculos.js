/* =====================================================================
   Simulador universal de subestaciones · Motor de cálculo
   Creado por Santiago Alfonso Tinoco Pachón (Escuela Colombiana de Ingeniería).
   Base: motor de la S/E Termales 115 kV (coordinación de aislamiento,
   distancias RETIE 2013, malla IEEE 80-2013, barraje IEC 60865), ampliado con
   apantallamiento IEEE 998-2012, resistencia de Schwarz y catálogos.
   ===================================================================== */
(function(){
"use strict";

/* ============================================================
   Datos del proyecto (valores iniciales = entregas G1/G2 + ETAP)
   ============================================================ */
const DEF={
  g:{um:123,alt:1800,t:18},
  ais:{dist:20,mp:40,ko:0.8,kt:1.15,ke:1.4,S:1000,ur:96,npr:226,npm:180,pol:"d",kd:1.1,ins:"a523",extra:5},
  dis:{link:true,BIL:550,dMode:"none",dMan:0.893,fff:1.15,galibo:4,rnd:true,Es:550,kS:1.04,nExp:0.9,kVB:1.1,barra:"flex",cond:"ACSR",K:10,vano:22,fMode:"pct",pct:3,w:1.628,Fh:500,Wb:11},
  bar:{tubo:"4",l:11,ip:82,Ireq:2000,Idis:1626.6,a:2.11,beta:0.73,Rp:170,E:69,tk:1},mal:{If:31.18,XR:14.9,Sf:0.107,tf:1,tc:1,ts:1,rho:800,rhos:5000,hs:0.2,peso:50,Ta:26,Lx:116,Ly:108.3,D:4.83,h:0.75,size:"250",mat:"blando",conn:"exo",nR:120,LR:9,rodPos:"esq",
    /* division de corriente IEEE 80-2013 cl. 15.9 y Anexo C (hilo "malla con division de corriente", 25-nov-2026) */
    rgMode:"schwarz",rodD:15.9,sfMode:"calc",r:0.713,Cp:1.010,Rt:20,n115:3,v115:0.3,z115r:0.559,z115x:0.987,n230:2,v230:0.4,z230r:0.543,z230x:0.869},
  shd:{zsMode:"calc",zs:350,hw:15,r:14.3,E0:1500,kW:1,kM:1.2,y:9,alpha:45,beta:60,hg:0}
};
const SUBE_KEY="sube-universal-v1";/* v:3 desde el 21-nov: MP 40 % y cadena Quadri*Sil (revisiones de G1 y G3) */
/* Lee los datos guardados por la herramienta (o los del proyecto si no hay) */
function SUBE_load(){const S=JSON.parse(JSON.stringify(DEF));
  try{const s=JSON.parse(localStorage.getItem(SUBE_KEY)||"null");if(s&&s.v===1)for(const m of Object.keys(DEF))Object.assign(S[m],s[m]||{})}catch(e){}
  return S;}
function SUBE_save(S){try{localStorage.setItem(SUBE_KEY,JSON.stringify({v:1,...S}))}catch(e){}}
/* Utilidad de formato usada por los motores */
const fm=(n,d=2)=>Number(n).toLocaleString('es-CO',{minimumFractionDigits:d,maximumFractionDigits:d});
const roundUp=(x,s)=>Math.ceil(x/s-1e-9)*s;
const mx=(a,b)=>b==null?a:Math.max(a,b);

/* ============================================================
   Tablas normativas
   ============================================================ */
const BIL_IEC={52:[250],72.5:[325],100:[380,450],123:[450,550],145:[450,550,650],170:[550,650,750],245:[650,750,850,950,1050]};
/* RETIE 2013: distancias mínimas de seguridad en subestaciones (BIL, d mín IEC, valor básico, circulación de personal, trabajo horizontal, trabajo vertical) */
const RETIE_C=[[60,0.09,0.10,null,null,null],[75,0.12,0.13,null,null,null],[95,0.16,0.18,null,null,null],[125,0.22,0.24,null,null,null],[170,0.32,0.35,null,null,null],[200,0.38,0.42,null,null,null],[250,0.48,0.53,null,null,null],[325,0.63,0.70,null,null,null],[380,0.75,0.83,3.08,null,null],[450,0.90,1.00,3.25,null,null],[550,1.10,1.21,3.46,2.96,null],[650,1.30,1.43,3.68,3.18,null],[750,1.50,1.65,3.90,3.40,2.90],[850,1.70,1.87,4.12,3.62,3.12],[950,1.90,2.09,4.34,3.84,3.34],[1050,2.10,2.31,4.56,4.06,3.56]];
const RETIE_A=[[52,3.2,"34,5 kV"],[72.5,3.5,"66 kV"],[123,4.0,"115 kV"],[245,4.7,"230 kV"]];
const POL={a:["a · Muy ligera",22.0],b:["b · Ligera",27.8],c:["c · Media",34.7],d:["d · Pesada (alta)",43.3],e:["e · Muy pesada",53.7]};
const AISL={
  p069:{n:"Polimérico Siemens 3FL3-069",tipo:"pol",fuga:3169,lon:1289,liwv:688,sml:100},
  p074:{n:"Polimérico Siemens 3FL3-074",tipo:"pol",fuga:3494,lon:1393,liwv:742,sml:100},
  qs:{n:"Polimérico Hubbell Quadri*Sil S025047H2010",tipo:"pol",fuga:3607,lon:1504,liwv:769,sml:120,arco:1217,cfo:800},/* liwv = CFO 800 kV × (1 − 1,28 × 0,03), Entrega 3 G3 (conductores, §8) */
  u120:{n:"Disco de vidrio U120B (146 × 254 mm)",tipo:"disco",fuga:292,lon:146,sml:120},
  a523:{n:"Disco de porcelana ANSI 52-3 (146 × 254 mm, 66,7 kN)",tipo:"disco",fuga:292,lon:146,sml:66.7}/* Informe final 26-nov-2026: 87 cadenas de 17 discos (mínimo 15 por aislamiento a 1800 m; 17 en planos P-04 a P-06) */
};
const MAT={blando:{n:"Cobre recocido (blando) 100 %",ar:0.00393,K0:234,Tm:1083,rr:1.72,TC:3.42},duro:{n:"Cobre duro comercial 97 %",ar:0.00381,K0:242,Tm:1084,rr:1.78,TC:3.42},cw40:{n:"Acero recubierto de cobre 40 %",ar:0.00378,K0:245,Tm:1084,rr:4.40,TC:3.85}};
const CONN={exo:{n:"Soldadura exotérmica",lim:Infinity},fuerte:{n:"Soldadura fuerte (≤ 450 °C)",lim:450},mec:{n:"Conectores mecánicos (≤ 250 °C)",lim:250}};
const SIZES={"2/0":["2/0 AWG",67.4,10.5],"4/0":["4/0 AWG",107.2,13.3],"250":["250 kcmil",126.7,14.6],"300":["300 kcmil",152.0,16.0],"350":["350 kcmil",177.3,17.3],"500":["500 kcmil",253.0,20.6]};

/* ============================================================
   Motor 1: coordinación de aislamiento (base: calculador de Daniel)
   ============================================================ */
function calcAis(g,p){
  const o={},c=300;
  o.kmin=1+p.mp/100;
  o.COV=g.um/Math.sqrt(3);o.TOV=p.ke*o.COV;o.Ro=o.COV/p.ko;o.Re=o.TOV/p.kt;o.Rn=Math.max(o.Ro,o.Re);o.okUr=p.ur>=o.Rn;
  o.Ka=g.alt>1000?Math.exp((g.alt-1000)/8150):1;
  o.NPRc=p.npr*o.Ka;o.NPMc=p.npm*o.Ka;
  o.filas=(BIL_IEC[g.um]||[]).map(BIL=>{const K1=BIL/o.NPRc,BSLa=0.75*BIL,KM=BSLa/o.NPMc,dmax=((BIL/o.kmin)-o.NPRc)*c/(2*p.S);
    return {BIL,K1,BSLa,KM,dmax,c1:K1>=o.kmin,c2:KM>1.15,c3:dmax>=p.dist,ok:K1>=o.kmin&&KM>1.15&&dmax>=p.dist}});
  o.sel=o.filas.find(f=>f.ok)||null;
  o.BIL=o.sel?o.sel.BIL:null;
  /* fuga IEC 60815: USCD fase-tierra × Um/√3 × kd */
  o.uscd=POL[p.pol][1];o.Lcalc=o.uscd*g.um/Math.sqrt(3)*p.kd;o.Lreq=Math.ceil(o.Lcalc-1e-9);
  const A=(window.CATALOGO&&window.CATALOGO.aisladores[p.ins])||AISL[p.ins]||AISL.a523;o.A=A;
  if(A.tipo==="disco"){o.n=Math.ceil(o.Lreq/A.fuga)+(+p.extra||0);o.fugaTot=o.n*A.fuga;o.lon=o.n*A.lon;o.okFuga=o.fugaTot>=o.Lreq-1e-9;o.okLiwv=true}
  else{o.n=1;o.fugaTot=A.fuga;o.lon=A.lon;o.okFuga=A.fuga>=o.Lreq-1e-9;o.okLiwv=o.BIL?A.liwv>=o.BIL:false;o.okLiwvKa=o.BIL?A.liwv>=o.BIL*o.Ka:false}
  o.ok=!!o.sel&&o.okUr&&o.okFuga&&o.okLiwv;
  return o;
}

/* ============================================================
   Motor 2: distancias (motor de Óscar, sin cambios de método)
   ============================================================ */
function densidad(mode,h,t,dMan){
  if(mode==="none")return{delta:1};if(mode==="man")return{delta:dMan};
  if(mode==="baro"){const b=Math.pow(10,Math.log10(76)-h/18336);return{delta:3.92*b/(273+t),b}}
  const pk=101.3*Math.exp(-h/8150);return{delta:(pk/101.3)*(293/(273+t)),pk};
}
function retieRow(BIL){
  const ex=RETIE_C.find(r=>r[0]===BIL);if(ex)return{row:ex,exact:true};
  if(BIL<RETIE_C[0][0]||BIL>RETIE_C[RETIE_C.length-1][0])return{row:null,exact:false};
  let i=0;while(RETIE_C[i+1][0]<BIL)i++;const a=RETIE_C[i],b=RETIE_C[i+1],f=(BIL-a[0])/(b[0]-a[0]),row=[BIL];
  for(let k=1;k<6;k++)row.push(a[k]==null||b[k]==null?null:a[k]+f*(b[k]-a[k]));return{row,exact:false};
}
function retieR(Um){const ex=RETIE_A.find(r=>r[0]===Um);if(ex)return{R:ex[1],lab:ex[2]};
  if(Um<RETIE_A[0][0])return{R:RETIE_A[0][1],lab:"bajo la tabla"};if(Um>RETIE_A[RETIE_A.length-1][0])return{R:RETIE_A[RETIE_A.length-1][1],lab:"sobre la tabla"};
  let i=0;while(RETIE_A[i+1][0]<Um)i++;const a=RETIE_A[i],b=RETIE_A[i+1];return{R:a[1]+(Um-a[0])/(b[0]-a[0])*(b[1]-a[1]),lab:"interpolado"}}
function calcDis(g,p){
  const r={p,g},step=p.rnd?0.05:0,RU=x=>step?roundUp(x,step):x,RP=x=>p.rnd?roundUp(x,0.5):x,R10=x=>p.rnd?roundUp(x,0.1):x,RCM=x=>p.rnd?Math.round(x*100-1e-9)/100:x;
  Object.assign(r,densidad(p.dMode,g.alt,g.t,p.dMan));
  const ret=retieRow(p.BIL),Rw=ret.row;r.retie=ret;r.R=Rw;
  r.dft=p.kS*Math.pow(r.delta,-p.nExp)*p.BIL/p.Es;r.dftBase=mx(r.dft,Rw&&Rw[1]);r.dftA=RU(r.dftBase);
  r.dffMin=1.4*r.dftBase;r.dffMax=2*r.dftBase;r.dff=p.fff*r.dftBase;r.dffA=RU(r.dff);
  r.VB=p.kVB*r.dft;r.VBa=mx(r.VB,Rw&&Rw[2]);
  r.Dv=2.25+r.VBa;r.DvA=RU(mx(r.Dv,Rw&&Rw[3]));
  r.Dh=1.75+r.VBa;r.DhA=RU(mx(r.Dh,Rw&&Rw[4]));
  r.Dtv=1.25+r.VBa;r.DtvA=RU(mx(r.Dtv,Rw&&Rw[5]));
  r.Tveh=r.VBa+0.70;r.Hveh=r.VBa+p.galibo+0.70;r.HvehA=R10(r.Hveh);
  r.Rcer=retieR(g.um);
  r.flex=p.barra==="flex";
  r.f_m=!r.flex?0:(p.fMode==="pct"?p.pct/100*p.vano:p.vano*p.vano*p.w/(8*p.Fh));r.f_cm=r.f_m*100;
  r.Kuse=r.flex?p.K:0;r.sway=r.Kuse*Math.sqrt(r.f_cm);
  r.Sf=(r.dffA*100+r.sway)/100;r.SfA=r.flex?RCM(r.Sf):RU(r.Sf);
  r.Dfe=(r.dftA*100+r.sway)/100;r.DfeA=RU(r.Dfe);
  r.WbMin=2*r.SfA+2*r.DfeA;
  r.heqF=2.30+0.0105*g.um;r.heqA=RU(Math.max(r.heqF,r.DvA));
  r.hbF=5+0.0125*g.um;r.hbReq=Math.max(r.hbF,r.heqA+r.dffA);r.hbA=r.flex?r.hbReq:RU(r.hbReq);
  r.amarre=r.hbA+r.f_m;r.amarreA=r.flex?RP(r.amarre):r.hbA;r.hbLow=r.amarreA-r.f_m;
  r.hremF=5+0.006*g.um;r.hremA=RU(Math.max(6,r.hremF));
  r.Wb=p.Wb>0?p.Wb:r.WbMin;
  /* RETIE 2013 Tabla 13.4: 71,5 cm + 1 cm/kV sobre 50 kV, +3 % por cada 300 m sobre 1000 m */
  r.ret134base=(71.5+Math.max(0,g.um-50))/100;r.kAlt134=1+0.03*Math.max(0,(g.alt-1000)/300);r.ret134=r.ret134base*r.kAlt134;
  const ge=(a,b)=>`${fm(a)} m ${a>=b-1e-9?"≥":"<"} ${fm(b)} m`;
  r.checks=[
    {txt:"Fase–tierra: fórmula frente a la mínima de la tabla RETIE",ok:!Rw||r.dft>=Rw[1]-1e-9,cmp:Rw?ge(r.dft,Rw[1]):"BIL fuera de tabla",bad:`Rige la tabla RETIE: se adopta ${fm(r.dftA)} m`,lvl:"info"},
    {txt:"Altura de equipos (fórmula) frente a circulación de personal",ok:r.heqF>=r.DvA-1e-9,cmp:ge(r.heqF,r.DvA),bad:`Rige circulación de personal: ${fm(r.heqA)} m`,lvl:"info"},
    {txt:"Barras sobre equipos: separación ≥ distancia fase–fase",ok:r.hbF-r.heqA>=r.dffA-1e-9,cmp:ge(r.hbF-r.heqA,r.dffA),bad:`Se elevan las barras a ${fm(r.hbA)} m`,lvl:"info"},
    {txt:"Punto más bajo de barras frente a vehículos",ok:r.hbLow>=r.HvehA-1e-9,cmp:ge(r.hbLow,r.HvehA),bad:"No apto para vías bajo barras",lvl:"no"},
    {txt:"Remate de líneas frente a vehículos",ok:r.hremA>=r.HvehA-1e-9,cmp:ge(r.hremA,r.HvehA),bad:`Si hay vías bajo las llegadas, use ${fm(r.HvehA)} m`,lvl:"wa"},
    {txt:"Separación entre fases frente a RETIE 2013 Tabla 13.4 (corregida por altura)",ok:r.SfA>=r.ret134-1e-9,cmp:ge(r.SfA,r.ret134),bad:"Aumentar la separación entre fases",lvl:"no"},
    {txt:"Ancho de bahía de diseño frente al mínimo por fases",ok:!(p.Wb>0)||p.Wb>=r.WbMin-1e-9,cmp:p.Wb>0?ge(p.Wb,r.WbMin):"Sin ancho de diseño",bad:"Ampliar la bahía",lvl:"no"}
  ];
  return r;
}

/* ============================================================
   Motor 3: malla IEEE 80-2013 (motor de Camilo, corregido)
   ============================================================ */
function calcMal(p){
  const o={},capa=p.hs>0&&p.rhos>0,rs=capa?p.rhos:p.rho,ts=p.ts>0?p.ts:p.tf,tc=p.tc>0?p.tc:p.tf;o.capa=capa;o.ts=ts;o.tc=tc;
  o.Cs=capa?1-0.09*(1-p.rho/p.rhos)/(2*p.hs+0.09):1;
  o.kb=p.peso===50?0.116:0.157;
  o.Etouch=(1000+1.5*o.Cs*rs)*o.kb/Math.sqrt(ts);o.Estep=(1000+6*o.Cs*rs)*o.kb/Math.sqrt(ts);
  o.Tdc=p.XR/(2*Math.PI*60);
  const dfx=t=>o.Tdc>0?Math.sqrt(1+(o.Tdc/t)*(1-Math.exp(-2*t/o.Tdc))):1;
  o.Df=dfx(p.tf);o.Dfc=dfx(tc);
  /* Sf: manual o calculado con cables de guarda (Endrenyi) en paralelo con Rg; Rg se calcula mas abajo */
  const cx=(a,b)=>({re:a,im:b}),cm=(a,b)=>cx(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re),cdv=(a,b)=>{const q=b.re*b.re+b.im*b.im;return cx((a.re*b.re+a.im*b.im)/q,(a.im*b.re-a.re*b.im)/q)},
        csq=a=>{const m=Math.hypot(a.re,a.im),re=Math.sqrt((m+a.re)/2);return cx(re,(a.im<0?-1:1)*Math.sqrt((m-a.re)/2))},cab=a=>Math.hypot(a.re,a.im);
  const zinf=(zr,zx,v,Rt)=>{const zs=cx(zr*v,zx*v),r2=csq(cx(zs.re*Rt+(zs.re*zs.re-zs.im*zs.im)/4,zs.im*Rt+zs.re*zs.im/2));return cx(zs.re/2+r2.re,zs.im/2+r2.im);};
  o.Cp=p.Cp>0?p.Cp:1;o.sfCalc=p.sfMode==="calc";
  if(o.sfCalc){o.Zi115=zinf(p.z115r,p.z115x,p.v115,p.Rt);o.Zi230=zinf(p.z230r,p.z230x,p.v230,p.Rt);
    const y1=cdv(cx(p.n115,0),o.Zi115),y2=p.n230>0?cdv(cx(p.n230,0),o.Zi230):cx(0,0);o.Zeq=(p.n115+p.n230)>0?cdv(cx(1,0),cx(y1.re+y2.re,y1.im+y2.im)):null;}
  const m=MAT[p.mat];o.Tm=Math.min(m.Tm,CONN[p.conn].lim);
  o.IFc=o.Cp*o.Dfc*p.If; /* corriente asimétrica para el conductor (toda la falla con Cp, sin Sf) */
  o.Amin=o.IFc/Math.sqrt((m.TC*1e-4/(tc*m.ar*m.rr))*Math.log((m.K0+o.Tm)/(m.K0+p.Ta)));
  const sz=SIZES[p.size];o.Asec=sz[1];o.dmm=sz[2];o.okCond=o.Asec>=o.Amin;
  const A=p.Lx*p.Ly;o.A=A;
  o.nY=Math.max(1,Math.round(p.Lx/p.D))+1;o.nX=Math.max(1,Math.round(p.Ly/p.D))+1;
  o.LC=o.nY*p.Ly+o.nX*p.Lx;o.Lp=2*(p.Lx+p.Ly);
  o.Deff=(p.Lx/(o.nY-1)+p.Ly/(o.nX-1))/2;
  const D=o.Deff,d=o.dmm/1000,h=p.h;
  o.LRt=p.nR*p.LR;o.LT=o.LC+o.LRt;
  o.RgSv=p.rho*(1/o.LT+(1/Math.sqrt(20*A))*(1+1/(1+h*Math.sqrt(20/A))));
  /* Schwarz, IEEE 80-2013 ec. 53 a 56 (k1, k2 de la fig. 25 interpolados entre h = 0 y h = √A/10) */
  {const x=Math.max(p.Lx,p.Ly)/Math.min(p.Lx,p.Ly),f=Math.min(1,h/(Math.sqrt(A)/10));
   o.k1=(1-f)*(-0.04*x+1.41)+f*(-0.05*x+1.20);o.k2=(1-f)*(0.15*x+5.50)+f*(0.10*x+4.68);
   const a1=Math.sqrt((d/2)*2*h),b=(p.rodD||15.9)/2000,LC=o.LC,Lr=p.LR,nR=p.nR,sA=Math.sqrt(A);
   o.R1=p.rho/(Math.PI*LC)*(Math.log(2*LC/a1)+o.k1*LC/sA-o.k2);
   if(nR>0&&Lr>0){o.R2=p.rho/(2*Math.PI*nR*Lr)*(Math.log(4*Lr/b)-1+2*o.k1*Lr/sA*Math.pow(Math.sqrt(nR)-1,2));
     o.Rm=p.rho/(Math.PI*LC)*(Math.log(2*LC/Lr)+o.k1*LC/sA-o.k2+1);
     o.RgSz=(o.R1*o.R2-o.Rm*o.Rm)/(o.R1+o.R2-2*o.Rm);}
   else{o.R2=null;o.Rm=null;o.RgSz=o.R1;}}
  o.rgMode=p.rgMode==="sverak"?"sverak":"schwarz";
  o.Rg=o.rgMode==="sverak"?o.RgSv:o.RgSz;
  if(o.sfCalc&&o.Zeq){o.div=cab(o.Zeq)/cab(cx(o.Zeq.re+o.Rg,o.Zeq.im));o.Sf=p.r*o.div;o.Zsis=cab(cdv(cx(o.Zeq.re*o.Rg,o.Zeq.im*o.Rg),cx(o.Zeq.re+o.Rg,o.Zeq.im)));}
  else {o.Sf=o.sfCalc?p.r:p.Sf;o.div=null;o.Zsis=null;}
  o.Ig=o.Sf*p.If*1000;o.IG=o.Cp*o.Df*o.Ig;
  o.GPR=o.IG*o.Rg;
  o.na=2*o.LC/o.Lp;o.nb=Math.sqrt(o.Lp/(4*Math.sqrt(A)));o.n=o.na*o.nb;
  const esq=p.rodPos==="esq"&&p.nR>0;o.esq=esq;
  o.Kii=esq?1:1/Math.pow(2*o.n,2/o.n);o.Kh=Math.sqrt(1+h/1);
  o.Km=(1/(2*Math.PI))*(Math.log(D*D/(16*h*d)+Math.pow(D+2*h,2)/(8*D*d)-h/(4*d))+(o.Kii/o.Kh)*Math.log(8/(Math.PI*(2*o.n-1))));
  o.Ki=0.644+0.148*o.n;
  o.LM=esq?o.LC+(1.55+1.22*(p.LR/Math.sqrt(p.Lx*p.Lx+p.Ly*p.Ly)))*o.LRt:o.LC+o.LRt;
  o.Em=p.rho*o.Km*o.Ki*o.IG/o.LM;
  o.Ks=(1/Math.PI)*(1/(2*h)+1/(D+h)+(1/D)*(1-Math.pow(0.5,o.n-2)));
  o.LS=0.75*o.LC+0.85*o.LRt;o.Es=p.rho*o.Ks*o.Ki*o.IG/o.LS;
  o.safeGPR=o.GPR<=o.Etouch;o.okEm=o.Em<=o.Etouch;o.okEs=o.Es<=o.Estep;o.okMalla=o.safeGPR||(o.okEm&&o.okEs);
  o.fuera=o.n>25||o.Deff<2.5||h<0.25||h>2.5;
  o.ok=o.okCond&&o.okMalla&&!o.fuera;
  o.LMreq=p.rho*o.Km*o.Ki*o.IG/o.Etouch;
  return o;
}

/* ============================================================
   Motor 4: barraje principal rígido (tubo de aluminio)
   IEEE 738 (ampacidad, tabla calculada), IEC 60865-1 (esfuerzos)
   ============================================================ */
/* Tubos Al 6063-T6 IPS cédula 40. amp = ampacidad IEEE 738 a 26 °C, 1800 msnm, viento 0,61 m/s, sol, conductor a 75 °C */
const TUBOS={"3":{n:'3" IPS cédula 40',D:88.9,t:5.49,amp:2086},"3.5":{n:'3½" IPS cédula 40',D:101.6,t:5.74,amp:2385},"4":{n:'4" IPS cédula 40',D:114.3,t:6.02,amp:2694},"5":{n:'5" IPS cédula 40',D:141.3,t:6.55,amp:3352}};
function calcBar(p){
  const T=TUBOS[p.tubo]||TUBOS["4"],r={p,T},g=9.81,dens=2700;
  const Do=T.D/1000,di=Do-2*T.t/1000;
  r.A=Math.PI/4*(Do*Do-di*di);r.Amm=r.A*1e6;r.m=r.A*dens;r.w=r.m*g;
  r.I=Math.PI*(Math.pow(Do,4)-Math.pow(di,4))/64;r.Z=r.I/(Do/2);
  r.amp=T.amp;r.okAmp=r.amp>=p.Ireq;r.carga=p.Idis/r.amp;
  r.Amin=350;r.okTerm=r.Amm>=r.Amin;
  r.Fp=2e-7*Math.sqrt(3)/2*Math.pow(p.ip*1000,2)/p.a;
  r.Mh=p.beta*r.Fp*p.l*p.l/8;r.Mv=r.w*p.l*p.l/8;
  r.sigma=Math.hypot(r.Mh,r.Mv)/r.Z/1e6;
  const k=1-2*T.t/T.D;r.q=1.7*(1-k*k*k)/(1-k*k*k*k);r.sigAdm=r.q*p.Rp;r.okSig=r.sigma<=r.sigAdm;
  r.flecha=5*r.w*Math.pow(p.l,4)/(384*p.E*1e9*r.I)*1000;r.flAdm=p.l/200*1000;r.okFl=r.flecha<=r.flAdm;
  r.f0=Math.PI/(2*p.l*p.l)*Math.sqrt(p.E*1e9*r.I/r.m);r.okF0=r.f0<0.5*60;
  r.Fd=2.7*1.1*r.Fp*p.l/1000;
  r.ok=r.okAmp&&r.okTerm&&r.okSig&&r.okFl;
  return r;
}


/* ============================================================
   Motor 5: apantallamiento · IEEE Std 998-2012, modelo electrogeométrico
   ============================================================ */
/* Radio de corona (IEEE 998 cl. 5.3.2): Rc·ln(2h/Rc) = Vc/E0, con Vc = BIL (kV) y E0 = 1500 kV/m */
function coronaR(h,Vc,E0){let lo=1e-4,hi=h;const f=R=>R*Math.log(2*h/R)-Vc/E0;
  if(f(hi*0.999)<0)return null;for(let i=0;i<80;i++){const m=(lo+hi)/2;(f(m)>0?hi=m:lo=m);}return (lo+hi)/2;}
function calcShd(p,BIL,heq){
  const o={BIL};o.h=p.hw;o.r=p.r/1000;
  o.Rc=coronaR(o.h,BIL,p.E0);
  o.Zs=p.zsMode==="man"||!o.Rc?p.zs:60*Math.sqrt(Math.log(2*o.h/o.Rc)*Math.log(2*o.h/o.r));
  o.Ic=2.2*BIL/o.Zs; /* kA: Ic = 2,2·BIL/Zs (IEEE 998 ec. 15, con BIL en kV y Zs en Ω) */
  o.SmW=8*p.kW*Math.pow(o.Ic,0.65); /* cables de guarda, k = 1 */
  o.SmM=8*p.kM*Math.pow(o.Ic,0.65); /* mástiles o puntas, k = 1,2 */
  o.y=p.y>0?p.y:heq;
  const S=o.SmW,SM=o.SmM,h=p.hg>0?p.hg:o.h,y=o.y;o.hg=h;
  /* separación máxima entre dos cables a altura h para proteger la altura y en el centro */
  o.dmax=(h>y&&S-(h-y)>=-S)?2*Math.sqrt(Math.max(0,S*S-Math.pow(S-(h-y),2))):0;
  /* radio protegido a la altura y por un mástil de altura h (h ≤ S) */
  const rad=(Sx,hh,yy)=>hh<=Sx?Math.sqrt(2*Sx*hh-hh*hh)-Math.sqrt(Math.max(0,2*Sx*yy-yy*yy)):Sx-Math.sqrt(Math.max(0,2*Sx*yy-yy*yy));
  o.rM=Math.max(0,rad(SM,h,y));o.rW=Math.max(0,rad(S,h,y));
  /* altura mínima de un cable para que proteja la altura y a una distancia horizontal x: se usa en la verificación 3D */
  o.alpha=p.alpha;o.beta=p.beta;o.xA=(h-y)*Math.tan(p.alpha*Math.PI/180);o.xB=2*(h-y)*Math.tan(p.beta*Math.PI/180);
  return o;}

window.SUBE={DEF,KEY:SUBE_KEY,load:SUBE_load,save:SUBE_save,BIL_IEC,RETIE_C,RETIE_A,POL,AISL,MAT,CONN,SIZES,calcAis,calcDis,calcMal,TUBOS,calcBar,calcShd,coronaR,fm};
})();
