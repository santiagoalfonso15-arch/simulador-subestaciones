/* =====================================================================
   Simulador universal de subestaciones · Catálogos de fabricantes
   Creado por Santiago Alfonso Tinoco Pachón (Escuela Colombiana de Ingeniería).
   Cada dato trae su fuente. Las filas marcadas "calc" se obtienen con una
   relación publicada por el mismo fabricante (se indica cuál).
   Confirme siempre el código exacto con el fabricante antes de comprar.
   ===================================================================== */
(function(){
"use strict";
const FUENTES={
  sie3fl:{t:"Siemens AG, «3FL Silicone Long Rod Insulators for Distribution and Transmission Overhead Power Lines», E50001-G630-A216-X-4A00 (2012), tablas 3FL3/3FL4, pág. 6-7."},
  hubHL:{t:"Hubbell Power Systems, «HI*LITE Insulators for 69 kV Applications & Above», catálogo CA08051E (enero 2019), pág. 5-67 (25k lb SML). Valores sin anillo anticorona; a 230 kV el fabricante exige anillo (pág. 5-70)."},
  hubQS:{t:"Hubbell Quadri*Sil S025047H2010, ficha usada en la Entrega 3 del Grupo 3 (S/E Termales 115 kV, §8): CFO 800 kV, fuga 3607 mm."},
  meister:{t:"Meister International LLC, «Suspension Insulators», pág. 5-9 y 5-10 (porcelana, clases ANSI C29.2)."},
  ansi:{t:"ANSI C29.2 clase 52-3: disco 146 × 254 mm, distancia de fuga mínima 292 mm (11,5 in), 15 000 lb. Valor usado en el Informe Final de la S/E Termales (87 cadenas de 17 discos)."},
  gig:{t:"Global Insulator Group, «Glass insulators for 10-1150 kV overhead lines and substations», catálogo 2022 (vidrio templado, IEC 60305)."},
  abb:{t:"ABB, «High Voltage Surge Arresters – Buyer's Guide», 1HSM 9543 12-00en, edición 14 (mayo 2018): Tabla 3, pág. 10 (Upl/Ur y Ups/Ur) y rangos de producto, pág. 3."},
  sie3el:{t:"Siemens Energy, «High-voltage surge arresters – Product guide», ficha 3EL2, fila 3EL2 096-2P.3 (Ur 96 kV, Uc 77 kV, 226 kV a 10 kA, 180 kV a 0,5 kA), citada como ref. [28] del Informe Final S/E Termales."}
};
/* Aisladores. tipo "pol" = cadena de una pieza (polimérico); "disco" = se arma con n discos.
   fuga y lon en mm; liwv = tensión soportada al impulso (kV); para Hubbell se usa CFO·(1 − 1,28·0,03) (IEC 60071-2, σ = 3 %). */
const A={};
const add=(id,o)=>A[id]=o;
/* Siemens 3FL3 (SML 100 kN): tipo, Um, LIWV, PFWV húmedo, arco, fuga, longitud */
[["044",72.5,443,238,644,1706,821],["047",72.5,470,255,696,1868,873],["050",72.5,498,272,748,2031,925],["053",72.5,525,289,800,2194,977],["055",72.5,552,305,852,2356,1029],["058",72.5,579,322,904,2519,1081],["061",72.5,606,339,956,2681,1133],["063",72.5,633,356,1008,2844,1185],["066",72.5,661,373,1060,3007,1237],
 ["069",123,688,390,1112,3169,1289],["072",123,715,407,1164,3332,1341],["074",123,742,424,1216,3494,1393],["077",145,769,441,1268,3657,1445],["080",145,797,458,1320,3820,1497],["082",145,824,475,1372,3982,1549],["085",145,851,491,1424,4145,1601],
 ["122",245,1220,606,2003,6096,2225],["125",245,1251,615,2055,6259,2277],["128",245,1282,618,2107,6421,2329],["131",245,1312,621,2159,6584,2381],["134",245,1342,623,2211,6747,2433],["137",245,1372,626,2263,6909,2485],["140",245,1403,629,2315,7072,2537],["143",245,1433,631,2367,7234,2589],["146",245,1463,634,2419,7397,2641]]
 .forEach(r=>add("sie"+r[0],{fab:"Siemens",fam:"3FL3 silicona (100 kN)",n:"Siemens 3FL3-"+r[0],tipo:"pol",um:r[1],liwv:r[2],pfwv:r[3],arco:r[4],fuga:r[5],lon:r[6],sml:100,src:"sie3fl"}));
/* Hubbell Hi*Lite 25k lb (111 kN): catálogo, sección, arco, fuga, CFO+ */
[["5110041201",881,627,1549,410],["5110071201",1346,1090,2718,700],["5110101201",1811,1554,3861,985],["5110131201",2273,2019,5029,1260],["5110161201",2743,2487,6223,1530],["5110191201",3205,2951,7366,1790]]
 .forEach(r=>add("hub"+r[0],{fab:"Hubbell",fam:"Hi*Lite ESP (111 kN)",n:"Hubbell Hi*Lite "+r[0],tipo:"pol",lon:r[1],arco:r[2],fuga:r[3],cfo:r[4],liwv:Math.round(r[4]*(1-1.28*0.03)),sml:111.2,src:"hubHL"}));
add("qs",{fab:"Hubbell",fam:"Quadri*Sil",n:"Hubbell Quadri*Sil S025047H2010",tipo:"pol",fuga:3607,lon:1504,liwv:769,cfo:800,arco:1217,sml:120,src:"hubQS"});
/* Discos de porcelana Meister (ANSI C29.2) */
add("m523",{fab:"Meister",fam:"Porcelana ANSI",n:"Meister U52-3G (ANSI 52-3, 66,7 kN)",tipo:"disco",fuga:320,lon:146,diam:254,sml:66.7,src:"meister"});
add("m525",{fab:"Meister",fam:"Porcelana ANSI",n:"Meister U52-5G (ANSI 52-5, 111,2 kN)",tipo:"disco",fuga:320,lon:146,diam:254,sml:111.2,src:"meister"});
add("m528",{fab:"Meister",fam:"Porcelana ANSI",n:"Meister U52-8G (ANSI 52-8, 160,1 kN)",tipo:"disco",fuga:368,lon:146,diam:279,sml:160.1,src:"meister"});
add("a523",{fab:"ANSI (genérico)",fam:"Porcelana ANSI",n:"Disco ANSI 52-3, fuga mínima de norma (146 × 254 mm)",tipo:"disco",fuga:292,lon:146,diam:254,sml:66.7,src:"ansi"});
/* Vidrio templado GIG (IEC 60305) */
add("g70",{fab:"GIG",fam:"Vidrio IEC",n:"GIG U70BL (vidrio, 70 kN)",tipo:"disco",fuga:320,lon:146,diam:255,sml:70,src:"gig"});
add("g120",{fab:"GIG",fam:"Vidrio IEC",n:"GIG U120B (vidrio, 120 kN)",tipo:"disco",fuga:320,lon:146,diam:255,sml:120,src:"gig"});
add("g120p",{fab:"GIG",fam:"Vidrio IEC",n:"GIG U120BP antiniebla (vidrio, 120 kN)",tipo:"disco",fuga:445,lon:146,diam:280,sml:120,src:"gig"});

/* Pararrayos (DPS) de óxido metálico */
const URS=[42,48,54,60,66,72,75,78,84,90,96,102,108,120,132,138,144,150,162,168,180,192,198,210,216,228];
const D={
  abbR:{fab:"ABB",n:"ABB PEXLIM R-Y",kpl:2.590,kps:2.060,ips:"0,5 kA",In:10,cls:"SL (5 kJ/kV)",ur:[18,144],src:"abb"},
  abbQ:{fab:"ABB",n:"ABB PEXLIM Q-Y",kpl:2.350,kps:1.981,ips:"1 kA",In:10,cls:"SM (8 kJ/kV)",ur:[42,396],src:"abb"},
  abbP:{fab:"ABB",n:"ABB PEXLIM P-Z",kpl:2.250,kps:2.020,ips:"2 kA",In:20,cls:"SH (11 kJ/kV)",ur:[42,396],src:"abb"},
  sie3el2:{fab:"Siemens",n:"Siemens 3EL2",fixed:[{ur:96,uc:77,upl:226,ups:180}],ips:"0,5 kA",In:10,cls:"clase de descarga de línea 3",src:"sie3el"}
};
/* Escoge el primer Ur del fabricante que cumple Ur ≥ Rn y devuelve sus niveles de protección */
function dpsPick(id,Rn){const d=D[id];if(!d)return null;
  if(d.fixed){const f=d.fixed.find(r=>r.ur>=Rn-1e-9);return f?{...f,calc:false,d}:null;}
  const ur=URS.find(u=>u>=Rn-1e-9&&u>=d.ur[0]&&u<=d.ur[1]);if(!ur)return null;
  return {ur,uc:Math.round(0.8*ur),upl:Math.round(d.kpl*ur),ups:Math.round(d.kps*ur),calc:true,d};}
window.CATALOGO={FUENTES,aisladores:A,dps:D,URS,dpsPick};
})();
