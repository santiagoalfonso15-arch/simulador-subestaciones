/* =====================================================================
   Simulador universal de subestaciones · Patio 3D paramétrico
   Creado por Santiago Alfonso Tinoco Pachón (Escuela Colombiana de Ingeniería).
   La geometría sale de las distancias calculadas (RETIE 2013 / método del curso):
   separación entre fases, ancho de bahía, alturas de equipos, barras y remates.
   x = a lo largo de las barras (bahías una tras otra); z = profundidad de la bahía.
   ===================================================================== */
(function(){
"use strict";

/* ---------- 1. Disposición física (sin Three.js) ---------- */
function layout(G,P){
  const Sf=P.Sf,Wb=P.Wb,u=P.u,heq=P.heq,hb=P.hb,Bd=P.Bd,Lds=P.Lds,Lcb=P.Lcb,hx=P.hx;
  const L={dev:[],deco:[],bus:[],gantry:[],wire:[],exits:[],x0:0,x1:0,z0:0,z1:0,bayX:{},circ:{}};
  const busZ={};
  const off=(d,k,flip)=>{const kk=flip?-k:k;return d==="z"?[kk*Sf,0]:[0,kk*Sf];};
  const dev=(id,kind,x,z,dir,o)=>{const D=Object.assign({id,kind,x,z,dir:dir||"z",h:heq,len:kind==="CB"?Lcb:Lds},o||{});L.dev.push(D);return D;};
  const deco=(kind,x,z,o)=>{const D=Object.assign({kind,x,z,dir:"z"},o||{});L.deco.push(D);return D;};
  /* terminal de un equipo para la fase k */
  const T=(D,end,k)=>{const [dx,dz]=off(D.dir,k,D.flip),s=end==="a"?-1:1,h=D.kind==="PG"?D.h:D.h;
    if(D.kind==="PG"){const zz=D.z+dz+(D.bus?k*Sf:0);return end==="a"?[D.x+dx,D.top,zz]:[D.x+dx,D.h,zz];}
    return D.dir==="z"?[D.x+dx,h,D.z+dz+s*D.len/2]:[D.x+dx+s*D.len/2,h,D.z+dz];};
  const BP=(bus,x,k)=>[x,hb,busZ[bus]+k*Sf];
  const W=(node,fn,o)=>{for(let k=-1;k<=1;k++)L.wire.push(Object.assign({node,pts:fn(k)},o||{}));};
  const link=(node,A,B)=>W(node,k=>[A(k),B(k)]);
  const tA=(D,e)=>k=>T(D,e,k);
  const P3=(x,y,z,d)=>k=>{const [dx,dz]=off(d||"z",k);return [x+dx,y,z+dz];};
  let x=0;const cfg=G.cfg;
  /* salida del circuito: línea o transformador, en dirección sg (+1 hacia +z, −1 hacia −z) desde el punto zc */
  const exitCirc=(c,xc,zc,sg,high,nodePt)=>{
    const node=c.ck,zg=zc+sg*(high?0.4*u:1.5*u),hA=high?hx:P.hrem;
    L.circ[c.id]={x:xc,z:zc,sg};
    if(c.type==="L"){
      const zp=zc+sg*0.7*u,zd=zc+sg*1.25*u,zgan=zc+sg*(high?2.2*u:2.0*u);
      if(high){W(node,k=>{const p=nodePt(k);return [p,[p[0],hx,p[2]],[p[0],hx,zgan]];});}
      else{W(node,k=>{const p=nodePt(k);return [p,[p[0],heq,zgan-sg*0.6],[p[0],hA,zgan]];});}
      deco("PT",xc,zp,{node,top:heq});deco("DPS",xc,zd,{node,top:heq,info:"Pararrayos (DPS) de la línea "+c.id});
      if(high)[zp,zd].forEach(zq=>W(node,k=>[[xc+k*Sf,hx,zq],[xc+k*Sf,heq+0.35,zq]]));
      L.gantry.push({z:zgan,x0:xc-Wb/2,x1:xc+Wb/2,h:Math.max(hA,P.am),exit:true});
      const tz=zgan+sg*32;deco("TORRE",xc,tz,{node,h:Math.max(hA+8,20)});
      W(node,k=>{const a=[xc+k*Sf,hA,zgan],b=[xc+k*2.6,Math.max(hA+8,20)-2.5-Math.abs(k)*0,tz],pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-2.2*4*t*(1-t),a[2]+(b[2]-a[2])*t]);}return pts;},{sag:true});
      L.exits.push({id:c.id,z:tz});
      return Math.max(Math.abs(zgan),Math.abs(tz))*sg;}
    else{
      const zd=zc+sg*0.8*u,zt=zc+sg*(1.8*u+3);
      if(high){W(node,k=>{const p=nodePt(k);return [p,[p[0],hx,p[2]],[p[0],hx,zt-sg*3.2],[p[0],P.trH+0.9,zt-sg*2.2]];});}
      else W(node,k=>{const p=nodePt(k);return [p,[p[0],heq,zt-sg*3.4],[p[0],P.trH+0.9,zt-sg*2.2]];});
      deco("DPS",xc,zd,{node,top:heq,info:"Pararrayos (DPS) del transformador "+c.id});
      if(high)W(node,k=>[[xc+k*Sf,hx,zd],[xc+k*Sf,heq+0.35,zd]]);
      deco("TR",xc,zt,{node,id:c.id,sg});
      return (Math.abs(zt)+6)*sg;}};
  /* bahía convencional desde una barra hasta el punto del circuito; devuelve z del nodo del circuito */
  const stdChain=(c,xc,z1,busDrop)=>{
    const d1=busDrop.dev,cb=dev("52-"+c.id,"CB",xc,z1+u),l=dev("89L-"+c.id,"DS",xc,z1+2.6*u);
    deco("CT",xc,z1+1.8*u,{node:c.id+".n2",top:heq});
    link(c.id+".n1",tA(d1,"b"),tA(cb,"a"));link(c.id+".n2",tA(cb,"b"),tA(l,"a"));
    const zck=z1+3.3*u;link(c.ck,tA(l,"b"),P3(xc,heq,zck));return zck;};
  const bays=G.bays,addX=()=>{const xc=x+Wb/2;x+=Wb;return xc;};
  if(cfg==="sb"||cfg==="sbs"||cfg==="bpt"){
    const b1=cfg==="bpt"?"BP":"B1";busZ[b1]=0;busZ.B1A=busZ.B1B=0;
    let zmax=0,zbt=null;const z1=Bd+0.6*u;
    if(cfg==="bpt"){zbt=z1+3.3*u+1.2*u+Bd;busZ.BT=zbt;}
    bays.forEach(b=>{
      if(b.kind==="c"){const c=b.c,xc=addX();L.bayX[c.id]=xc;const bus=cfg==="sbs"?(b.sec==="A"?"B1A":"B1B"):b1;
        const d1=dev("89B-"+c.id,"DS",xc,z1);link(bus,k=>BP(bus,xc+k*Sf,k),tA(d1,"a"));
        const zck=stdChain(c,xc,z1,{dev:d1});
        if(cfg==="bpt"){const t=dev("89T-"+c.id,"DS",xc,zbt-Bd-0.15*u);link(c.ck,P3(xc,heq,zck),tA(t,"a"));link("BT",tA(t,"b"),k=>BP("BT",xc+k*Sf,k));
          zmax=Math.max(zmax,exitCirc(c,xc,zck,1,true,P3(xc,heq,zck)));}
        else zmax=Math.max(zmax,exitCirc(c,xc,zck,1,false,P3(xc,heq,zck)));}
      else if(b.kind==="sec"||b.kind==="at"){const xa=x+Wb/2,xb=x+1.5*Wb;x+=2*Wb;L.bayX[b.id]=(xa+xb)/2;
        const busA=b.kind==="sec"?"B1A":"BP",busB=b.kind==="sec"?"B1B":"BT",p=b.kind==="sec"?"SEC":"AT";
        const s1=dev(`89-${p}1`,"DS",xa,z1),cb=dev(`52-${p}`,"CB",xa,z1+u),s2=dev(`89-${p}2`,"DS",xb,b.kind==="sec"?z1:zbt-Bd-0.15*u);
        link(busA,k=>BP(busA,xa+k*Sf,k),tA(s1,"a"));link(p+".n1",tA(s1,"b"),tA(cb,"a"));
        const zt=z1+1.8*u;W(p+".n2",k=>{const a=T(cb,"b",k);return [a,[a[0],heq,zt],[xb+k*Sf,heq,zt],b.kind==="sec"?T(s2,"b",k):T(s2,"a",k)];});
        if(b.kind==="sec")link(busB,tA(s2,"a"),k=>BP(busB,xb+k*Sf,k));else link(busB,tA(s2,"b"),k=>BP(busB,xb+k*Sf,k));}});
    L.z1=zmax;}
  else if(cfg==="db"||cfg==="dbt"||cfg==="dby"){
    busZ.B1=0;busZ.B2=2*Bd+0.4;const z1=busZ.B2+Bd+0.5*u;let zmax=0;
    const zbt=cfg==="dbt"?z1+3.3*u+1.2*u+Bd:null;if(zbt)busZ.BT=zbt;
    const pg=(id,bus,xc)=>dev(id,"PG",xc,busZ[bus],"z",{top:hb,bus,h:heq});
    bays.forEach(b=>{
      if(b.kind==="c"){const c=b.c,xc=addX();L.bayX[c.id]=xc;
        const p1=pg("89B1-"+c.id,"B1",xc),p2=pg("89B2-"+c.id,"B2",xc),cb=dev("52-"+c.id,"CB",xc,z1+0.4*u),l=dev("89L-"+c.id,"DS",xc,z1+2.0*u);
        deco("CT",xc,z1+1.2*u,{node:c.id+".n2",top:heq});
        W(c.id+".n1",k=>[T(p1,"b",k),T(p2,"b",k),T(cb,"a",k)]);link(c.id+".n2",tA(cb,"b"),tA(l,"a"));
        const zck=z1+2.7*u;link(c.ck,tA(l,"b"),P3(xc,heq,zck));
        if(cfg==="dby"){const by=dev("89BP-"+c.id,"DS",xc,z1+1.2*u,"z",{h:heq+P.dff+0.9,len:2.4*u,high:true});
          W(c.id+".n1",k=>{const a=T(cb,"a",k),q=T(by,"a",k);return [[a[0],heq,a[2]-0.25],[q[0],q[1],q[2]]];});W(c.ck,k=>{const q=T(by,"b",k);return [q,[q[0],heq,zck]];});}
        if(cfg==="dbt"){const t=dev("89T-"+c.id,"DS",xc,zbt-Bd-0.15*u);link(c.ck,P3(xc,heq,zck),tA(t,"a"));link("BT",tA(t,"b"),k=>BP("BT",xc+k*Sf,k));}
        zmax=Math.max(zmax,exitCirc(c,xc,zck,1,cfg==="dbt",P3(xc,heq,zck)));}
      else if(b.kind==="ac"){const xa=x+Wb/2,xb=x+1.5*Wb;x+=2*Wb;L.bayX.AC=(xa+xb)/2;
        const p1=pg("89-AC1","B1",xa),p2=pg("89-AC2","B2",xb),cb=dev("52-AC","CB",xa,z1+0.4*u);
        W("AC.n1",k=>[T(p1,"b",k),T(cb,"a",k)]);const zt=z1+1.3*u;W("AC.n2",k=>{const a=T(cb,"b",k);return [a,[a[0],heq,zt],[xb+k*Sf,heq,zt],T(p2,"b",k)];});}
      else if(b.kind==="at2"){const xa=x+Wb/2,xb=x+1.5*Wb;x+=2*Wb;L.bayX.AT=(xa+xb)/2;
        const p1=pg("89-AT1","B1",xa),p2=pg("89-AT2","B2",xa),cb=dev("52-AT","CB",xa,z1+0.4*u),s3=dev("89-AT3","DS",xb,zbt-Bd-0.15*u);
        W("AT.n1",k=>[T(p1,"b",k),T(p2,"b",k),T(cb,"a",k)]);const zt=z1+1.3*u;W("AT.n2",k=>{const a=T(cb,"b",k);return [a,[a[0],heq,zt],[xb+k*Sf,heq,zt],T(s3,"a",k)];});
        link("BT",tA(s3,"b"),k=>BP("BT",xb+k*Sf,k));}});
    L.z1=zmax;}
  else if(cfg==="iym"||cfg==="di"){
    busZ.B1=0;const z1=Bd+0.6*u;
    const seq=cfg==="iym"?11:7,zB2=z1+(cfg==="iym"?8.6*u:5.6*u)+0.6*u+Bd;busZ.B2=zB2;let zmin=0,zmax=0;
    bays.forEach(b=>{const xc=addX();L.bayX[b.id]=xc;
      if(cfg==="di"){const c=b.c,id=c.id;
        const a1=dev(`89-${id}.1`,"DS",xc,z1),c1=dev(`52-${id}.1`,"CB",xc,z1+u),a2=dev(`89-${id}.1b`,"DS",xc,z1+2*u),zN=z1+2.8*u,
              b2=dev(`89-${id}.2b`,"DS",xc,z1+3.6*u),c2=dev(`52-${id}.2`,"CB",xc,z1+4.6*u),b1=dev(`89-${id}.2`,"DS",xc,z1+5.6*u);
        deco("CT",xc,z1+1.5*u,{node:id+".a2",top:heq});deco("CT",xc,z1+4.1*u,{node:id+".b2",top:heq});
        link("B1",k=>BP("B1",xc+k*Sf,k),tA(a1,"a"));link(id+".a1",tA(a1,"b"),tA(c1,"a"));link(id+".a2",tA(c1,"b"),tA(a2,"a"));link(id+".N",tA(a2,"b"),tA(b2,"a"));
        link(id+".b2",tA(b2,"b"),tA(c2,"a"));link(id+".b1",tA(c2,"b"),tA(b1,"a"));link("B2",tA(b1,"b"),k=>BP("B2",xc+k*Sf,k));
        const pl=dev("89L-"+id,"PG",xc,zN,"z",{top:hx,h:heq});
        W(id+".N",k=>[T(pl,"b",k),[xc+k*Sf,heq,zN-0.6*u]]);
        zmax=Math.max(zmax,exitCirc(c,xc,zB2+Bd,1,true,k=>T(pl,"a",k)));
        /* tramo alto sobre la barra 2 */
        W(c.ck,k=>[T(pl,"a",k),[xc+k*Sf,hx,zB2+Bd]]);}
      else{const d=b.id,two=!!b.b;
        const s=[["89-"+d+".1","DS"],["52-"+d+".1","CB"],["89-"+d+".1b","DS"],["A"],["89-"+d+".2a","DS"],["52-"+d+".2","CB"],["89-"+d+".2b","DS"],["B"],["89-"+d+".3b","DS"],["52-"+d+".3","CB"],["89-"+d+".3","DS"]];
        const seqv=two?s:s.filter(q=>!/\.2/.test(q[0])&&q[0]!=="B");
        let zz=z1,prevNode="B1",prevPt=k=>BP("B1",xc+k*Sf,k);const span=(zB2-Bd-0.6*u-z1)/(seqv.length-1);
        seqv.forEach((q,i)=>{const zc=z1+i*span;
          if(q[0]==="A"||q[0]==="B"){const nd=d+"."+q[0],c=q[0]==="A"?b.a:b.b,sg=q[0]==="A"?-1:1;
            const pl=dev("89L-"+c.id,"PG",xc,zc,"z",{top:hx,h:heq});W(nd,k=>[prevPt(k),T(pl,"b",k)]);
            prevPt=k=>T(pl,"b",k);prevNode=nd;
            const zEnd=sg<0?-Bd:zB2+Bd;W(c.ck,k=>[T(pl,"a",k),[xc+k*Sf+(sg<0?0:0),hx,zEnd]]);
            const r=exitCirc(c,xc,zEnd,sg,true,k=>[xc+k*Sf,hx,zEnd]);if(sg<0)zmin=Math.min(zmin,r);else zmax=Math.max(zmax,r);return;}
          const D=dev(q[0],q[1],xc,zc);const sw=G.byId[q[0]];
          const nodeA=prevNode;W(nodeA,k=>[prevPt(k),T(D,"a",k)]);prevPt=k=>T(D,"b",k);prevNode=sw.a===nodeA?sw.b:sw.a;
          if(q[1]==="CB")deco("CT",xc,zc+0.5*u,{node:prevNode,top:heq,small:true});});
        W("B2",k=>[prevPt(k),BP("B2",xc+k*Sf,k)]);}});
    L.z0=zmin;L.z1=zmax;}
  else if(cfg==="ani"||cfg==="msh"){
    const ties=G.ties||[],n=G.act.length,step=3.4*u,rowS=Math.max(3*u,2*Sf+1.6*u),Zr=ties.length?(ties.length+1)*rowS:Math.max(4*u,2*Bd+2*Sf+u);let zmin=0;
    /* uniones transversales de la malla: equipos en una fila propia (z = Zt); las bajadas desde el lazo van altas (hx) para cruzar por encima */
    ties.forEach((t,r)=>{const Zt=(r+1)*rowS,xi=t.i*step,xj=t.j*step,xm=xi+step*(Math.floor((t.j-t.i)/2)+0.5),X=t.id;
      const a=dev(`89-${X}a`,"DS",xm-0.95*u,Zt,"x"),cb=dev(`52-${X}`,"CB",xm,Zt,"x"),bb=dev(`89-${X}b`,"DS",xm+0.95*u,Zt,"x");
      deco("CT",xm+0.65*u*0.7,Zt,{node:X+".2",top:heq,dir:"x",small:true});
      W("R"+t.i,k=>{const xl=xi-k*0.6*Sf;return [[xi,heq,k*Sf],[xl,hx,k*Sf],[xl,hx,Zt+k*Sf],[xl,heq,Zt+k*Sf],T(a,"a",k)];});
      link(X+".1",tA(a,"b"),tA(cb,"a"));link(X+".2",tA(cb,"b"),tA(bb,"a"));
      W("R"+t.j,k=>{const xr=xj+k*0.6*Sf;return [T(bb,"b",k),[xr,heq,Zt+k*Sf],[xr,hx,Zt+k*Sf],[xr,hx,k*Sf],[xj,heq,k*Sf]];});});
    G.act.forEach((c,i)=>{const xn=i*step;L.bayX[c.id]=xn;
      const l=dev("89L-"+c.id,"DS",xn,-0.9*u);link("R"+i,P3(xn,heq,0,"x"),tA(l,"b"));
      zmin=Math.min(zmin,exitCirc(c,xn,-1.6*u,-1,false,k=>T(l,"a",k)));
      if(n<2)return;const sname="S"+(i+1);
      if(i<n-1){const a=dev(`89-${sname}a`,"DS",xn+0.75*u,0,"x"),cb=dev(`52-${sname}`,"CB",xn+1.7*u,0,"x"),bb=dev(`89-${sname}b`,"DS",xn+2.65*u,0,"x");
        deco("CT",xn+1.7*u+0.65*u,0,{node:sname+".2",top:heq,dir:"x"});
        link("R"+i,P3(xn,heq,0,"x"),tA(a,"a"));link(sname+".1",tA(a,"b"),tA(cb,"a"));link(sname+".2",tA(cb,"b"),tA(bb,"a"));link("R"+(i+1),tA(bb,"b"),P3(xn+step,heq,0,"x"));}
      else{const xL=xn,x0r=0,xm=xL/2,a=dev(`89-${sname}a`,"DS",xm+0.95*u,Zr,"x",{flip:true}),cb=dev(`52-${sname}`,"CB",xm,Zr,"x",{flip:true}),bb=dev(`89-${sname}b`,"DS",xm-0.95*u,Zr,"x",{flip:true});
        /* a recibe desde la derecha: se invierten los extremos */
        a.rev=true;cb.rev=true;bb.rev=true;
        W("R"+i,k=>{const xs=xL+Sf*(2-k),zr=Zr-k*Sf;return [[xL,heq,k*Sf],[xs,heq,k*Sf],[xs,heq,zr],T(a,"b",k)];});
        link(sname+".1",tA(a,"a"),tA(cb,"b"));link(sname+".2",tA(cb,"a"),tA(bb,"b"));
        W("R0",k=>{const xs=x0r-Sf*(2-k),zr=Zr-k*Sf;return [T(bb,"a",k),[xs,heq,zr],[xs,heq,k*Sf],[x0r,heq,k*Sf]];});}});
    x=(n-1)*step+Wb;L.ringStep=step;L.Zr=Zr;L.z0=zmin;L.z1=Zr+Bd+u;L.xShift=Wb/2;
    /* pórticos de apantallamiento del anillo */
    L.gantry.push({z:-Bd*0.6,x0:-Wb/2,x1:x-Wb/2,h:P.am,shieldOnly:true},{z:Zr+Bd,x0:-Wb/2,x1:x-Wb/2,h:P.am,shieldOnly:true});
    ties.forEach((t,r)=>L.gantry.push({z:(r+1)*rowS-rowS/2,x0:-Wb/2,x1:x-Wb/2,h:P.am,shieldOnly:true}));}
  /* reservas: espacio de bahía */
  const resv=G.cs.filter(c=>c.type==="R");L.res=[];
  if(cfg!=="ani"&&cfg!=="msh")resv.forEach(c=>{const xc=addX();L.res.push({id:c.id,x:xc});});
  /* barras y pórticos de barras */
  const ring=cfg==="ani"||cfg==="msh",xA=ring?-Wb/2:0,xB=ring?x-Wb/2:x;
  Object.keys(busZ).forEach(b=>{if(!G.buses.includes(b))return;let x0=xA,x1=xB;
    if(cfg==="sbs"){const xs=L.bayX.SEC;if(b==="B1A")x1=xs;else x0=xs;}
    L.bus.push({id:b,z:busZ[b],x0,x1});L.gantry.push({z:busZ[b]-Bd,x0:xA,x1:xB,h:P.am,bus:b},{z:busZ[b]+Bd,x0:xA,x1:xB,h:P.am,bus:b});});
  /* quitar pórticos repetidos (barras adyacentes comparten columnas) */
  const gz=[];L.gantry=L.gantry.filter(g=>{if(g.exit)return true;const k=g.z.toFixed(1);if(gz.includes(k))return false;gz.push(k);return true;});
  L.x0=xA;L.x1=xB;L.busZ=busZ;L.Wb=Wb;
  L.z0=Math.min(L.z0||0,-Bd-2);L.z1=Math.max(L.z1||0,...Object.values(busZ).map(z=>z+Bd+2));
  /* extremos útiles del patio (sin torres) para la malla */
  let pz0=1e9,pz1=-1e9;L.dev.concat(L.deco.filter(d=>d.kind!=="TORRE")).forEach(d=>{pz0=Math.min(pz0,d.z-3);pz1=Math.max(pz1,d.z+3);});
  L.gantry.forEach(g=>{pz0=Math.min(pz0,g.z-2);pz1=Math.max(pz1,g.z+2);});
  L.yard={x0:xA-2,x1:xB+2,z0:pz0,z1:pz1};
  return L;}

/* ---------- 2. Apantallamiento: superficie protegida por esfera rodante ---------- */
function shieldWires(L,P){const w=[],hg=P.hg;
  const gs=L.gantry;gs.forEach(g=>w.push({a:[g.x0,hg,g.z],b:[g.x1,hg,g.z],n:"G"}));
  if(P.nsWires&&gs.length>1){const zs=gs.map(g=>g.z),z0=Math.min(...zs),z1=Math.max(...zs.filter(z=>Math.abs(z)<200));
    const cols=[];for(let xx=L.x0;xx<=L.x1+1e-6;xx+=L.Wb*2)cols.push(xx);if(cols[cols.length-1]<L.x1-1)cols.push(L.x1);
    cols.forEach(xx=>w.push({a:[xx,hg,z0],b:[xx,hg,z1],n:"NS"}));}
  if(P.masts)gs.forEach(g=>{for(let xx=g.x0;xx<=g.x1+1e-6;xx+=L.Wb)w.push({a:[xx,hg,g.z],b:[xx,hg+P.mastH,g.z],n:"M"});});
  return w;}
function protSurface(L,P,S){
  const W=shieldWires(L,P),X0=Math.floor(L.yard.x0-6),X1=Math.ceil(L.yard.x1+6),Z0=Math.floor(L.yard.z0-6),Z1=Math.ceil(L.yard.z1+6);
  const Pt=[];W.forEach(o=>{const [ax,ay,az]=o.a,[bx,by,bz]=o.b,Ln=Math.hypot(bx-ax,by-ay,bz-az),n=Math.max(1,Math.ceil(Ln/0.75));for(let i=0;i<=n;i++){const t=i/n;Pt.push(ax+(bx-ax)*t,ay+(by-ay)*t,az+(bz-az)*t);}});
  const dc=0.5,r=Math.round(S/dc),cx0=X0-r*dc,cz0=Z0-r*dc,nx=Math.round((X1-X0)/dc)+2*r+1,nz=Math.round((Z1-Z0)/dc)+2*r+1,S2=S*S;
  const zc=new Float32Array(nx*nz).fill(S);
  for(let p=0;p<Pt.length;p+=3){const px=Pt[p],py=Pt[p+1],pz=Pt[p+2],ci=Math.round((px-cx0)/dc),cj=Math.round((pz-cz0)/dc);
    for(let j=-r;j<=r;j++){const jj=cj+j;if(jj<0||jj>=nz)continue;const dz=cz0+jj*dc-pz,dz2=dz*dz;if(dz2>=S2)continue;
      for(let i=-r;i<=r;i++){const ii=ci+i;if(ii<0||ii>=nx)continue;const dx=cx0+ii*dc-px,d2=dx*dx+dz2;if(d2>=S2)continue;const v=py+Math.sqrt(S2-d2),k=jj*nx+ii;if(v>zc[k])zc[k]=v;}}}
  const off=[],odz=[];for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const d2=(i*dc)**2+(j*dc)**2;if(d2<=S2){off.push(j*nx+i);odz.push(Math.sqrt(S2-d2));}}
  const dp=1,mx=X1-X0+1,mz=Z1-Z0+1,H=new Float32Array(mx*mz),st=Math.round(dp/dc);
  for(let b=0;b<mz;b++)for(let a=0;a<mx;a++){const base=(r+b*st)*nx+(r+a*st);let m=1e9;for(let q=0;q<off.length;q++){const v=zc[base+off[q]]-odz[q];if(v<m)m=v;}H[b*mx+a]=Math.max(0,m);}
  const Hat=(x,z)=>{const fx=(x-X0)/dp,fz=(z-Z0)/dp,i=Math.max(0,Math.min(mx-2,Math.floor(fx))),j=Math.max(0,Math.min(mz-2,Math.floor(fz))),uu=Math.min(1,Math.max(0,fx-i)),v=Math.min(1,Math.max(0,fz-j));
    return (1-uu)*(1-v)*H[j*mx+i]+uu*(1-v)*H[j*mx+i+1]+(1-uu)*v*H[(j+1)*mx+i]+uu*v*H[(j+1)*mx+i+1];};
  return {W,S,X0,Z0,mx,mz,H,Hat};}
/* puntos a proteger: partes vivas de equipos y conductores dentro del patio */
function checkShield(L,P,R){const bad=[],add=(name,x,y,z)=>{const d=y-R.Hat(x,z);if(d>0.05)bad.push({name,x,y,z,d});};
  L.dev.forEach(D=>{for(let k=-1;k<=1;k++){const dx=D.dir==="z"?k*P.Sf:0,dz=D.dir==="x"?k*P.Sf:0;add(D.id,D.x+dx,D.kind==="PG"?D.top:D.h+0.4,D.z+dz);}});
  L.deco.forEach(D=>{if(D.kind==="TORRE")return;const top=D.kind==="TR"?P.trH+1.6:D.top+0.6;add(D.kind+(D.id?" "+D.id:"")+(D.node?" ("+D.node.split(".")[0]+")":""),D.x,top,D.z);});
  L.bus.forEach(b=>{for(let xx=b.x0;xx<=b.x1;xx+=1)for(let k=-1;k<=1;k++)add("Barra "+b.id,xx,P.hb,b.z+k*P.Sf);});
  L.wire.forEach(w=>{if(w.sag)return;for(let i=0;i<w.pts.length-1;i++){const a=w.pts[i],b=w.pts[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/1));for(let j=0;j<=n;j++){const t=j/n;const z=a[2]+(b[2]-a[2])*t;if(z<L.yard.z0||z>L.yard.z1)continue;add("Conductor "+w.node,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z);}}});
  /* agrupar por nombre */
  const m=new Map();bad.forEach(b=>{const e=m.get(b.name);if(!e||b.d>e.d)m.set(b.name,b);});return [...m.values()].sort((a,b)=>b.d-a.d);}

/* ---------- 3. Escena Three.js ---------- */
const V3=()=>window.THREE;
/* texturas de grava y malla de cerramiento (dibujadas en un lienzo) */
function gravelTex(THREE){const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");x.fillStyle="#8f8a80";x.fillRect(0,0,256,256);
  let sd=11;const r=()=>{sd=(sd*9301+49297)%233280;return sd/233280;};
  for(let i=0;i<5200;i++){const v=110+r()*120|0;x.fillStyle=`rgb(${v},${v-4},${v-10})`;x.beginPath();x.arc(r()*256,r()*256,.6+r()*1.8,0,7);x.fill();}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(20,20);return t;}
function fenceTex(THREE){const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d");x.strokeStyle="#b9bec2";x.lineWidth=2;
  for(let i=-64;i<128;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.stroke();x.beginPath();x.moveTo(i+64,0);x.lineTo(i,64);x.stroke();}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(30,2);return t;}
function Scene(el){this.el=el;this.ok=false;}
Scene.prototype.init=function(){const THREE=V3();if(!THREE)return false;
  const el=this.el,R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:false});R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));R.shadowMap.enabled=true;
  el.appendChild(R.domElement);this.R=R;const sc=new THREE.Scene();this.sc=sc;this.sky();
  const cam=new THREE.PerspectiveCamera(45,1,0.5,2000);cam.position.set(-40,45,-40);this.cam=cam;
  const ctl=new THREE.OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.maxPolarAngle=Math.PI*0.495;this.ctl=ctl;
  sc.add(new THREE.HemisphereLight(0xffffff,0x8d8d80,0.75));const sun=new THREE.DirectionalLight(0xffffff,0.75);sun.position.set(-60,90,-30);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  const sh=sun.shadow.camera;sh.left=-120;sh.right=120;sh.top=120;sh.bottom=-120;sh.far=400;this.sun=sun;sc.add(sun);sc.add(sun.target);
  const M=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.7,metalness:.05},o||{}));
  this.M={conc:M(0xbfc3c7),steel:M(0x8c96a0,{metalness:.4,roughness:.5}),porc:M(0x7a4a2a,{roughness:.4}),sil:M(0x9aa3ad,{roughness:.6}),alu:M(0xd6dadf,{metalness:.6,roughness:.35}),
    tank:M(0x7f8f8a,{metalness:.3}),tr:M(0x6f7f88,{metalness:.25}),rad:M(0x5e6d75,{metalness:.3}),cbhead:M(0xb9c1c9,{metalness:.5}),grav:M(0xd9d5cd,{roughness:1,map:gravelTex(THREE)}),grass:M(0x9ccc65,{roughness:1}),side:M(0xbdbab3,{roughness:.9}),road:M(0x3d4044,{roughness:.95}),line:new THREE.MeshBasicMaterial({color:0xf2f2f2}),trunk:M(0x6b4a2f,{roughness:.9}),leaf:M(0x3f7a3a,{roughness:.9}),leaf2:M(0x557f3a,{roughness:.9}),house:M(0xeeeae2,{roughness:.8}),glass:M(0x7fa6c4,{metalness:.3,roughness:.2}),door:M(0x6d5a48),fence:new THREE.MeshStandardMaterial({color:0xb9bec2,map:fenceTex(THREE),transparent:true,alphaTest:.3,side:THREE.DoubleSide,depthWrite:false}),
    cu:M(0xb06a2c,{metalness:.6,roughness:.4}),gw:M(0x50565c),red:M(0xc4161c),green:M(0x2e7d32),dps:M(0x8a8f96),fut:new THREE.MeshBasicMaterial({color:0x123f8c,transparent:true,opacity:.12,depthWrite:false})};
  this.cyl={};this.geoC=(r1,r2,h,s)=>{const k=[r1,r2,h,s].join("_");return this.cyl[k]||(this.cyl[k]=new THREE.CylinderGeometry(r1,r2,h,s||12));};
  this.box=new THREE.BoxGeometry(1,1,1);this.leafG=new THREE.SphereGeometry(1.7,8,6);
  this.ray=new THREE.Raycaster();this.mouse=new THREE.Vector2();
  const ro=new ResizeObserver(()=>this.size());ro.observe(el);this.ro=ro;this.size();
  const loop=()=>{this.raf=requestAnimationFrame(loop);if(!this.visible)return;ctl.update();R.render(sc,cam);};loop();
  this.ok=true;return true;};
Scene.prototype.sky=function(){const THREE=V3();const c=getComputedStyle(document.documentElement).getPropertyValue('--sky').trim()||'#dfeaf4';this.sc.background=new THREE.Color(c);this.sc.fog=new THREE.Fog(c,260,900);};
Scene.prototype.size=function(){if(!this.R)return;const w=this.el.clientWidth||600,h=this.el.clientHeight||400;this.R.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();};
Scene.prototype.clear=function(){if(this.root){this.sc.remove(this.root);this.root.traverse(o=>{if(o.geometry&&!o.geometry.parameters?.shared&&o.userData.own)o.geometry.dispose();});}
  const THREE=V3();this.root=new THREE.Group();this.sc.add(this.root);this.nodeMats={};this.swObj={};};
Scene.prototype.mesh=function(geo,mat,x,y,z,par,own){const THREE=V3(),m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;if(own)m.userData.own=true;(par||this.root).add(m);return m;};
Scene.prototype.cylAt=function(r1,r2,h,mat,x,y,z,par){return this.mesh(this.geoC(r1,r2,h),mat,x,y+h/2,z,par);};
Scene.prototype.boxAt=function(w,h,d,mat,x,y,z,par){const m=this.mesh(this.box,mat,x,y+h/2,z,par);m.scale.set(w,h,d);return m;};
/* conductor entre dos puntos */
Scene.prototype.seg=function(a,b,r,mat,par){const THREE=V3(),A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),L=A.distanceTo(B);if(L<1e-3)return;
  const m=new THREE.Mesh(this.geoC(r,r,1,6),mat);m.scale.set(1,L,1);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());(par||this.root).add(m);return m;};
Scene.prototype.nodeMat=function(node){const THREE=V3();if(!this.nodeMats[node])this.nodeMats[node]=new THREE.MeshStandardMaterial({color:0x8a949c,metalness:.5,roughness:.4});return this.nodeMats[node];};
Scene.prototype.insul=function(x,y0,h,z,par,poly){/* columna aisladora con faldones */
  const M=this.M,mat=poly?M.sil:M.porc;this.cylAt(.11,.13,h,mat,x,y0,z,par);const n=Math.max(4,Math.round(h/0.16));for(let i=1;i<n;i++)this.mesh(this.geoC(.2,.2,.03,14),mat,x,y0+i*h/n,z,par);};
Scene.prototype.support=function(x,z,h,par){this.cylAt(.16,.2,h,this.M.conc,x,0,z,par);this.boxAt(.7,.3,.7,this.M.conc,x,0,z,par);};
Scene.prototype.lattice=function(x0,z0,x1,z1,h,par){/* columna o viga de celosía simplificada */
  const M=this.M;const dx=x1-x0,dz=z1-z0;if(Math.abs(dx)+Math.abs(dz)<1e-6){this.boxAt(.45,h,.45,M.steel,x0,0,z0,par);return;}
  const a=[x0,h,z0],b=[x1,h,z1];this.seg([a[0],h,a[2]],[b[0],h,b[2]],.16,M.steel,par);this.seg([a[0],h-.8,a[2]],[b[0],h-.8,b[2]],.12,M.steel,par);
  const L=Math.hypot(dx,dz),n=Math.max(1,Math.round(L/1.6));for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n;this.seg([x0+dx*t0,h,z0+dz*t0],[x0+dx*t1,h-.8,z0+dz*t1],.05,M.steel,par);}};

Scene.prototype.build=function(G,L,P,opt){
  const THREE=V3();this.clear();this.sky();const M=this.M,root=this.root,self=this;
  const groups={};const grp=n=>groups[n]||(groups[n]=(()=>{const g=new THREE.Group();root.add(g);return g;})());
  const xs=L.xShift||0;root.position.x=0;
  /* terreno, grava, andenes, vía perimetral y árboles (como el patio de Termales) */
  const y=L.yard,cx=(y.x0+y.x1)/2,cz=(y.z0+y.z1)/2,wx=y.x1-y.x0+8,wz=y.z1-y.z0+8;
  const gr=this.boxAt(wx+120,0.2,wz+140,M.grass,cx,-0.25,cz);gr.receiveShadow=true;gr.castShadow=false;
  const gt=M.grav.map;if(gt){gt.repeat.set(Math.max(4,wx/5),Math.max(4,wz/5));gt.needsUpdate=true;}
  const gv=this.boxAt(wx,0.06,wz,M.grav,cx,-0.04,cz);gv.castShadow=false;gv.userData.info="Capa superficial de grava (ver Malla de tierra: ρs y hs)";
  const flat=(a0,b0,a1,b1,mat,h)=>{const m=this.boxAt(Math.abs(a1-a0),h,Math.abs(b1-b0),mat,(a0+a1)/2,-0.05,(b0+b1)/2);m.castShadow=false;return m;};
  const fz0=y.z0-4,fz1=y.z1+4,fx0=y.x0-4,fx1=y.x1+4;
  /* andén de 1,5 m alrededor del cerramiento */
  const sd=1.5;flat(fx0-sd,fz0-sd,fx1+sd,fz0,M.side,.08);flat(fx0-sd,fz1,fx1+sd,fz1+sd,M.side,.08);flat(fx0-sd,fz0,fx0,fz1,M.side,.08);flat(fx1,fz0,fx1+sd,fz1,M.side,.08);
  /* vía perimetral de 6 m con línea central discontinua */
  const r0=sd+0.5,rw=6,ox0=fx0-r0-rw,ox1=fx1+r0+rw,oz0=fz0-r0-rw,oz1=fz1+r0+rw;
  flat(ox0,oz0,ox1,fz0-r0,M.road,.07);flat(ox0,fz1+r0,ox1,oz1,M.road,.07);flat(ox0,fz0-r0,fx0-r0,fz1+r0,M.road,.07);flat(fx1+r0,fz0-r0,ox1,fz1+r0,M.road,.07);
  const dash=(a,b,c,d)=>{const L2=Math.hypot(c-a,d-b),n=Math.floor(L2/6);for(let i=0;i<n;i++){const t=(i+0.25)/n*1,t2=t+2.6/L2;const m=this.boxAt(Math.abs((c-a)*(t2-t))||.18,.02,Math.abs((d-b)*(t2-t))||.18,M.line,a+(c-a)*(t+t2)/2,0.03,b+(d-b)*(t+t2)/2);m.castShadow=false;}};
  const cmx=rw/2+r0;dash(fx0-cmx,fz0-cmx,fx1+cmx,fz0-cmx);dash(fx0-cmx,fz1+cmx,fx1+cmx,fz1+cmx);dash(fx0-cmx,fz0-cmx,fx0-cmx,fz1+cmx);dash(fx1+cmx,fz0-cmx,fx1+cmx,fz1+cmx);
  /* árboles cada 12 m afuera de la vía */
  let sd2=7;const rnd=()=>{sd2=(sd2*9301+49297)%233280;return sd2/233280;};const tg=new THREE.Group();root.add(tg);
  const tree=(x,z)=>{const s=0.8+rnd()*0.5;this.cylAt(.22*s,.28*s,2.6*s,M.trunk,x,0,z,tg);const l=this.mesh(this.leafG,rnd()<.5?M.leaf:M.leaf2,x,2.6*s+1.3*s,z,tg);l.scale.setScalar(s);};
  const tz0=oz0-3,tz1=oz1+3,tx0=ox0-3,tx1=ox1+3;
  for(let xx=tx0;xx<=tx1;xx+=12){tree(xx,tz0);tree(xx,tz1);}for(let zz=tz0+12;zz<tz1-6;zz+=12){tree(tx0,zz);tree(tx1,zz);}
  /* casa de control al lado de la vía */
  const hx0=ox1+10,hz0=cz;const ch=this.boxAt(8,4.2,14,M.house,hx0,0,hz0);ch.receiveShadow=false;ch.userData.info="Casa de control · tableros de protección y control (IED) · clic para entrar a la sala de control";ch.userData.go="ied";this.house={x:hx0,z:hz0};this.boxAt(8.6,.4,14.6,M.side,hx0,4.2,hz0);
  [-4.5,-1.5,1.5,4.5].forEach(dz=>{const w=this.boxAt(.08,1.1,1.6,M.glass,hx0-4.02,2,hz0+dz);w.userData.info=ch.userData.info;w.userData.go="ied";});const dr=this.boxAt(.08,2.4,1.4,M.door,hx0-4.02,0,hz0-6);dr.userData.info="Puerta de la casa de control · clic para entrar a la sala de control";dr.userData.go="ied";
  flat(ox1,hz0-7.5,hx0-4,hz0-4.5,M.side,.08);
  root.add(this.label("Casa de control",hx0,5.6,hz0));
  /* cerramiento */
  [[fx0,fz0,fx1,fz0],[fx1,fz0,fx1,fz1],[fx1,fz1,fx0,fz1],[fx0,fz1,fx0,fz0]].forEach(([a,b,c,d])=>{this.seg([a,2.4,b],[c,2.4,d],.025,M.gw);this.seg([a,0.15,b],[c,0.15,d],.025,M.gw);
    const L2=Math.hypot(c-a,d-b),pn=this.mesh(this.box,M.fence,(a+c)/2,1.25,(b+d)/2);pn.scale.set(Math.abs(c-a)||.02,2.2,Math.abs(d-b)||.02);pn.castShadow=false;
    const n=Math.max(1,Math.round(L2/3));for(let i=0;i<=n;i++)this.cylAt(.04,.04,2.5,M.steel,a+(c-a)*i/n,0,b+(d-b)*i/n);});
  /* pórticos: columnas en cada borde de bahía y vigas a la altura de amarre */
  const gG=grp("gan");
  L.gantry.forEach(g=>{const cols=[];for(let xx=g.x0;xx<=g.x1+1e-6;xx+=L.Wb)cols.push(xx);if(Math.abs(cols[cols.length-1]-g.x1)>0.5)cols.push(g.x1);
    const top=P.hg;cols.forEach(xx=>{this.boxAt(.8,.4,.8,M.conc,xx,0,g.z,gG);const c=this.boxAt(.42,top,.42,M.steel,xx,0,g.z,gG);c.userData.info=`Columna de pórtico · cable de guarda a ${P.hg.toFixed(2)} m`;});
    if(!g.shieldOnly)this.lattice(g.x0,g.z,g.x1,g.z,g.h,gG);});
  /* barras: conductores tendidos con cadenas de aisladores en los extremos */
  L.bus.forEach(b=>{const mat=this.nodeMat(b.id);for(let k=-1;k<=1;k++){const z=b.z+k*P.Sf;const sl=P.strLen;
      this.seg([b.x0+sl,P.hb,z],[b.x1-sl,P.hb,z],.06,mat).userData.info=`Barra ${b.id} · fase ${"ABC"[k+1]} · altura ${P.hb.toFixed(2)} m`;
      [[b.x0,b.x0+sl],[b.x1,b.x1-sl]].forEach(([p,q])=>{this.seg([p,P.am,z],[q,P.hb,z],.05,P.disc?M.porc:M.sil);});
      /* tendido sobre la viga: soportes intermedios */
    }
    const lb=this.label(`Barra ${b.id}`,b.x0-3,P.hb+1.5,b.z);root.add(lb);});
  /* equipos de maniobra */
  L.dev.forEach(D=>{const g=new THREE.Group();g.userData.sw=D.id;root.add(g);this.swObj[D.id]=g;
    for(let k=-1;k<=1;k++){const dx=D.dir==="z"?k*P.Sf*(D.flip?-1:1):0,dz=D.dir==="x"?k*P.Sf*(D.flip?-1:1):0,X=D.x+dx,Z=D.z+dz;
      if(D.kind==="CB")this.breaker(X,Z,D,g);else if(D.kind==="PG")this.panto(X,Z,D,g);else this.disc(X,Z,D,g);}
  });
  /* equipos de medida, pararrayos, transformadores, torres */
  L.deco.forEach(D=>{if(D.kind==="CT"||D.kind==="PT")for(let k=-1;k<=1;k++){const X=D.x+(D.dir==="x"?0:k*P.Sf),Z=D.z+(D.dir==="x"?k*P.Sf:0);this.instr(X,Z,D,k);}
    else if(D.kind==="DPS")for(let k=-1;k<=1;k++)this.arrester(D.x+k*P.Sf,D.z,D);
    else if(D.kind==="TR")this.trafo(D,P);else if(D.kind==="TORRE")this.tower(D);});
  /* conductores por nodo */
  L.wire.forEach(w=>{const mat=this.nodeMat(w.node);for(let i=0;i<w.pts.length-1;i++){const s=this.seg(w.pts[i],w.pts[i+1],.035,mat);if(s)s.userData.info="Conductor · nodo "+w.node;}});
  /* reservas */
  (L.res||[]).forEach(r=>{const m=this.boxAt(L.Wb-1,P.heq,Math.max(8,(L.yard.z1-L.yard.z0)*0.5),M.fut,r.x,0,(L.yard.z0+L.yard.z1)/2);m.castShadow=false;m.userData.info=`Bahía de reserva ${r.id} (espacio para ampliación)`;root.add(this.label(`Reserva ${r.id}`,r.x,P.heq+1.5,(L.yard.z0+L.yard.z1)/2));});
  /* etiquetas de bahías */
  G.act.forEach(c=>{const C=L.circ[c.id];if(!C)return;root.add(this.label(c.id,C.x,P.heq+3.2,C.z+C.sg*1.0));});
  /* cables de guarda */
  const sg=grp("shd");this.shdG=sg;
  shieldWires(L,P).forEach(o=>{if(o.n==="M"){this.seg(o.a,o.b,.06,M.steel,sg);return;}const s=this.seg(o.a,o.b,.03,M.gw,sg);if(s)s.userData.info=`Cable de guarda a ${P.hg.toFixed(2)} m`;});
  /* malla de tierra */
  this.gridG=new THREE.Group();root.add(this.gridG);this.drawGrid(opt.grid);
  /* zona protegida */
  this.zoneG=new THREE.Group();root.add(this.zoneG);if(opt.prot)this.drawZone(opt.prot,opt.bad||[]);
  this.zoneG.visible=!!opt.showZone;this.gridG.visible=!!opt.showGrid;
  /* cámara */
  this.sun.target.position.set(cx,0,cz);this.sun.position.set(cx-60,90,cz-30);
  if(!this.camSet||opt.resetCam){const span=Math.max(wx,wz);this.ctl.target.set(cx,3,cz);this.cam.position.set(cx-span*0.5,span*0.38,cz-span*0.62);this.camSet=true;}
  this.L=L;this.P=P;};
Scene.prototype.label=function(t,x,y,z){const THREE=V3(),c=document.createElement("canvas"),s=2;c.width=256*s;c.height=64*s;const g=c.getContext("2d");g.scale(s,s);
  g.fillStyle="rgba(255,255,255,.9)";g.strokeStyle="#123f8c";g.lineWidth=2;const w=Math.min(250,g.measureText?((g.font="600 26px Barlow, Arial",g.measureText(t).width)+20):200);g.beginPath();g.rect((256-w)/2,10,w,44);g.fill();g.stroke();g.fillStyle="#123f8c";g.textAlign="center";g.textBaseline="middle";g.fillText(t,128,33);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));sp.position.set(x,y,z);sp.scale.set(8,2,1);sp.renderOrder=5;return sp;};
Scene.prototype.disc=function(X,Z,D,g){/* seccionador de apertura central: dos columnas, una gira */
  const h=D.h,hp=Math.max(2.3,h-P0(D)),ins=h-hp-0.15,L=D.len,dx=D.dir==="x"?L/2:0,dz=D.dir==="z"?L/2:0;
  if(D.high){this.cylAt(.14,.18,hp,this.M.steel,X-dx,0,Z-dz,g);this.cylAt(.14,.18,hp,this.M.steel,X+dx,0,Z+dz,g);}else{this.support(X-dx,Z-dz,hp,g);this.support(X+dx,Z+dz,hp,g);}
  this.insul(X-dx,hp,ins,Z-dz,g,true);this.insul(X+dx,hp,ins,Z+dz,g,true);
  const THREE=V3(),bl=new THREE.Group();bl.position.set(X,h,Z);g.add(bl);
  const a1=this.mesh(this.geoC(.04,.04,L/2,6),this.M.alu,0,0,0,bl),a2=this.mesh(this.geoC(.04,.04,L/2,6),this.M.alu,0,0,0,bl);
  const ax=D.dir==="z"?"x":"z";[a1,a2].forEach((m,i)=>{m.rotation[ax]=Math.PI/2*(D.dir==="z"?1:-1);});
  a1.position[D.dir]=-L/4;a2.position[D.dir]=L/4;bl.userData.blades=[a1,a2];bl.userData.dir=D.dir;bl.userData.L=L;g.userData.parts=(g.userData.parts||[]).concat([bl]);};
function P0(D){return D.kind==="CB"?2.6:1.9;}
Scene.prototype.panto=function(X,Z,D,g){/* seccionador pantógrafo: brazo vertical hacia el conductor superior */
  const h=D.h,hp=Math.max(2.3,h-1.9);this.support(X,Z,hp,g);this.insul(X,hp,h-hp-0.15,Z,g,true);
  this.cylAt(.18,.18,.25,this.M.alu,X,h-.15,Z,g);
  const THREE=V3(),arm=new THREE.Group();arm.position.set(X,h+.1,Z);g.add(arm);const L=D.top-h-0.1;
  const m=this.mesh(this.geoC(.035,.035,1,6),this.M.alu,0,.5,0,arm);arm.userData.arm=m;arm.userData.L=L;m.scale.y=L;m.position.y=L/2;
  g.userData.parts=(g.userData.parts||[]).concat([arm]);};
Scene.prototype.breaker=function(X,Z,D,g){/* interruptor de tanque vivo: columna, cámara horizontal en T */
  const h=D.h,hp=2.5,col=Math.max(0.8,h-hp-0.7);this.support(X,Z,hp,g);this.insul(X,hp,col,Z,g,true);
  this.cylAt(.32,.32,.7,this.M.cbhead,X,hp-.75,Z,g);
  const L=D.len,cam=this.mesh(this.geoC(.17,.17,L,14),this.M.sil,X,h,Z,g);cam.rotation[D.dir==="z"?"x":"z"]=Math.PI/2;
  this.cylAt(.24,.24,.45,this.M.cbhead,X,h-.55,Z,g);
  const lamp=this.mesh(new (V3().SphereGeometry)(.12,10,8),this.M.red,X,hp-.3,Z+(D.dir==="z"?0:0.4)*0+0.36,g);g.userData.lamps=(g.userData.lamps||[]).concat([lamp]);};
Scene.prototype.instr=function(X,Z,D){/* transformador de corriente o de tensión */
  const h=D.top,hp=2.4,g=this.root;this.support(X,Z,hp,g);this.insul(X,hp+.5,Math.max(0.6,h-hp-1.1),Z,g,false);
  const t=this.cylAt(.28,.32,.55,this.M.tank,X,hp,Z,g);t.userData.info=D.kind==="CT"?"Transformador de corriente (CT)":"Transformador de tensión (PT)";
  const head=D.kind==="CT"?this.cylAt(.3,.3,.5,this.M.tank,X,h-.55,Z,g):this.cylAt(.16,.16,.3,this.M.alu,X,h-.3,Z,g);head.userData.info=t.userData.info;};
Scene.prototype.arrester=function(X,Z,D){const hp=2.4,g=this.root,h=D.top;this.support(X,Z,hp,g);const a=this.cylAt(.14,.14,Math.max(.8,h-hp),this.M.dps,X,hp,Z,g);a.userData.info=D.info||"Pararrayos";
  const n=Math.round((h-hp)/0.12);for(let i=1;i<n;i++)this.mesh(this.geoC(.24,.24,.03,12),this.M.sil,X,hp+i*(h-hp)/n,Z,g);
  const r=this.mesh(new (V3().TorusGeometry)(.35,.03,6,20),this.M.alu,X,h-.25,Z,g);r.rotation.x=Math.PI/2;};
Scene.prototype.trafo=function(D,P){const THREE=V3(),g=new THREE.Group();this.root.add(g);g.userData.info=`Transformador ${D.id} · tanque, radiadores y boquillas`;
  const X=D.x,Z=D.z,s=D.sg||1,w=Math.min(P.Wb-2.5,7),d=4.2,h=P.trH;
  this.boxAt(w+1.5,.35,d+1.5,this.M.conc,X,0,Z,g);this.boxAt(w,h,d,this.M.tr,X,.35,Z,g);this.boxAt(w*0.7,.6,d*0.5,this.M.tr,X,h+.35,Z+s*0.4,g);
  for(let i=0;i<5;i++){this.boxAt(.12,h*0.8,1.3,this.M.rad,X-w/2-0.25,.6,Z-d/2+0.5+i*0.8,g);this.boxAt(.12,h*0.8,1.3,this.M.rad,X+w/2+0.25,.6,Z-d/2+0.5+i*0.8,g);}
  for(let k=-1;k<=1;k++){this.insul(X+k*P.Sf*0.75,h+.35,1.2,Z-s*1.3,g,false);this.insul(X+k*1.3,h+.35,2.0,Z+s*1.3,g,false);}
  this.cylAt(.45,.45,1.4,this.M.tr,X+w/2-0.6,h+.35,Z+s*1.5,g);
  g.children.forEach(m=>m.userData.info=g.userData.info);};
Scene.prototype.tower=function(D){const g=this.root,h=D.h,X=D.x,Z=D.z;for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,r=1.5;this.seg([X+Math.cos(a)*r,0,Z+Math.sin(a)*r],[X+Math.cos(a)*0.4,h,Z+Math.sin(a)*0.4],.07,this.M.steel,g);}
  this.seg([X-3.2,h-2.5,Z],[X+3.2,h-2.5,Z],.1,this.M.steel,g);this.seg([X-2,h,Z],[X+2,h,Z],.08,this.M.steel,g);};
Scene.prototype.drawGrid=function(gr){const THREE=V3();const G=this.gridG;while(G.children.length)G.remove(G.children[0]);if(!gr)return;
  const mat=new THREE.LineBasicMaterial({color:0xb06a2c}),pts=[],y=0.06;
  for(let i=0;i<gr.nY;i++){const x=gr.x0+i*gr.Lx/(gr.nY-1);pts.push(x,y,gr.z0,x,y,gr.z0+gr.Ly);}
  for(let j=0;j<gr.nX;j++){const z=gr.z0+j*gr.Ly/(gr.nX-1);pts.push(gr.x0,y,z,gr.x0+gr.Lx,y,z);}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));G.add(new THREE.LineSegments(g,mat));
  const rods=[];const per=2*(gr.Lx+gr.Ly),n=gr.nR;for(let i=0;i<n;i++){let s=i/n*per,x,z;if(s<gr.Lx){x=gr.x0+s;z=gr.z0;}else if((s-=gr.Lx)<gr.Ly){x=gr.x0+gr.Lx;z=gr.z0+s;}else if((s-=gr.Ly)<gr.Lx){x=gr.x0+gr.Lx-s;z=gr.z0+gr.Ly;}else{s-=gr.Lx;x=gr.x0;z=gr.z0+gr.Ly-s;}rods.push(x,0.3,z,x,0.3+Math.min(3,gr.LR*0.25),z);}
  const g2=new THREE.BufferGeometry();g2.setAttribute("position",new THREE.Float32BufferAttribute(rods,3));G.add(new THREE.LineSegments(g2,new THREE.LineBasicMaterial({color:0x123f8c})));};
Scene.prototype.drawZone=function(R,bad){const THREE=V3(),G=this.zoneG;while(G.children.length)G.remove(G.children[0]);
  const pos=[],idx=[],nx=R.mx,nz=R.mz;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)pos.push(R.X0+i,R.H[j*nx+i]+.03,R.Z0+j);
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;if(R.H[a]+R.H[b]+R.H[c]+R.H[d]<.4)continue;idx.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x2f6fd6,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}));m.userData.info=`Zona protegida: la esfera de ${R.S.toFixed(2)} m no baja de esta superficie`;G.add(m);
  bad.slice(0,40).forEach(b=>{const s=new THREE.Mesh(new THREE.SphereGeometry(.45,10,8),new THREE.MeshBasicMaterial({color:0xff2a00}));s.position.set(b.x,b.y,b.z);s.userData.info=`Expuesto: ${b.name} sobresale ${b.d.toFixed(2)} m`;G.add(s);});};
/* estado eléctrico: colores de conductores, posición de cuchillas e indicadores */
Scene.prototype.apply=function(G,st,E,dead){if(!this.ok||!this.root)return;
  const css=getComputedStyle(document.documentElement),cE=new (V3().Color)(css.getPropertyValue("--energ").trim()||"#c4161c"),cD=new (V3().Color)("#8a949c"),cF=new (V3().Color)("#f0a030");
  Object.entries(this.nodeMats).forEach(([n,m])=>{m.color.copy(dead&&dead.has(n)?cF:E.has(n)?cE:cD);m.emissive=m.emissive||new (V3().Color)();m.emissive.copy(E.has(n)?cE:new (V3().Color)(0)).multiplyScalar(E.has(n)?0.25:0);});
  Object.entries(this.swObj).forEach(([id,g])=>{const on=!!st[id];(g.userData.parts||[]).forEach(p=>{
      if(p.userData.blades){const [a1,a2]=p.userData.blades,ang=on?0:Math.PI/2*0.85,ax=p.userData.dir==="z"?"x":"z";a1.rotation.set(0,0,0);a2.rotation.set(0,0,0);
        if(p.userData.dir==="z"){a1.rotation.x=Math.PI/2;a2.rotation.x=Math.PI/2;a1.rotation.y=0;a1.position.set(0,0,-p.userData.L/4);a2.position.set(0,0,p.userData.L/4);
          if(!on){a1.rotation.set(Math.PI/2,0,0);a1.position.set(-0,0,-p.userData.L/2+0.05);a1.rotation.z=0;a1.rotation.x=0;a1.position.set(0,p.userData.L/4,-p.userData.L/2+0.05);a2.rotation.x=0;a2.position.set(0,p.userData.L/4,p.userData.L/2-0.05);}}
        else{a1.rotation.z=Math.PI/2;a2.rotation.z=Math.PI/2;a1.position.set(-p.userData.L/4,0,0);a2.position.set(p.userData.L/4,0,0);
          if(!on){a1.rotation.z=0;a1.position.set(-p.userData.L/2+0.05,p.userData.L/4,0);a2.rotation.z=0;a2.position.set(p.userData.L/2-0.05,p.userData.L/4,0);}}}
      if(p.userData.arm){const m=p.userData.arm,L=p.userData.L;if(on){m.scale.y=L;m.position.y=L/2;}else{m.scale.y=L*0.35;m.position.y=L*0.175;}}});
    (g.userData.lamps||[]).forEach(l=>l.material=on?this.M.red:this.M.green);});};
Scene.prototype.pick=function(ev){if(!this.ok)return null;const r=this.R.domElement.getBoundingClientRect();this.mouse.set(((ev.clientX-r.left)/r.width)*2-1,-((ev.clientY-r.top)/r.height)*2+1);
  this.ray.setFromCamera(this.mouse,this.cam);const hit=this.ray.intersectObjects(this.root.children,true).find(h=>h.object.visible&&!(h.object.material&&h.object.material.opacity<0.2&&!h.object.userData.info));if(!hit)return null;
  for(let o=hit.object;o;o=o.parent){if(o.userData.sw)return {sw:o.userData.sw};if(o.userData.info)return {info:o.userData.info,go:o.userData.go};}return null;};
Scene.prototype.view=function(v){const y=this.L.yard,cx=(y.x0+y.x1)/2,cz=(y.z0+y.z1)/2,span=Math.max(y.x1-y.x0,y.z1-y.z0)+10;this.ctl.target.set(cx,3,cz);
  if(v==="top")this.cam.position.set(cx,span*1.25,cz+0.01);else if(v==="front")this.cam.position.set(cx,8,y.z1+span*0.9);else if(v==="side")this.cam.position.set(y.x1+span*0.9,8,cz);else if(v==="house"&&this.house){this.ctl.target.set(this.house.x,2,this.house.z);this.cam.position.set(this.house.x-24,11,this.house.z+16);}else this.cam.position.set(cx-span*0.5,span*0.38,cz-span*0.62);};

window.PATIO={layout,shieldWires,protSurface,checkShield,Scene};
})();
