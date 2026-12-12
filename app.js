/* Kaunas – urban form and surface heat, interactive WebGIS
   ARHAB Ahmed · BEN AATA Saad Eddine · BOUKHARI Moundir
   Sébastien Gadal, Aix-Marseille Université, CNRS UMR 7300 ESPACE, 2026-2027 */

const CENTER = [23.905, 54.897];
const INFERNO = [[0,0,4],[40,11,84],[101,21,110],[159,42,99],[212,72,66],[245,125,21],[250,193,39],[252,255,164]];
const RDBU = [[5,48,97],[67,147,195],[209,229,240],[247,247,247],[253,219,199],[214,96,77],[103,0,31]];
const TYPO_COL = {
  "Industrial / large buildings":"#ff4d4d","Compact low-rise":"#ff8a3d","Compact high-rise":"#ffb000",
  "Open – detached houses":"#ffd166","Open – large estates":"#e9c46a","Sparsely built":"#a8b3c7",
  "Low vegetation / bare":"#9bd46a","Dense trees":"#1b7837","Water":"#2b83ba"};
const CLASS_COL = [["Buildings","#e31a1c"],["Roads / sealed","#8c8c8c"],["Trees","#1b7837"],["Low vegetation","#a6d96a"],["Water","#2b83ba"],["Bare soil","#d8b365"],["Shadows","#252525"]];
window.__ready = {};

function ramp(stops, t){
  t = Math.max(0, Math.min(1, t)); const x = t*(stops.length-1); const i = Math.min(Math.floor(x), stops.length-2); const f = x-i;
  return stops[i].map((c,k)=>Math.round(c+(stops[i+1][k]-c)*f));
}
function cssRamp(stops){ return `linear-gradient(90deg,${stops.map(c=>`rgb(${c})`).join(",")})`; }
function legendHTML(title, stops, lo, hi){
  return `<div>${title}</div><div class="ramp" style="background:${cssRamp(stops)}"></div><div class="ramp-lab"><span>${lo}</span><span>${hi}</span></div>`;
}
const $ = s => document.querySelector(s);

let LAYERS, STATS;
Promise.all([fetch("data/layers.json").then(r=>r.json()), fetch("data/stats.json").then(r=>r.json())]).then(([l,s])=>{
  LAYERS=l; STATS=s;
  initHero(); initSkyline(); initTime(); initSeasons(); initPleiades(); initForm(); initCharts();
});

function boundsToCoords(b){ // [[s,w],[n,e]] -> maplibre image coords
  const [[s,w],[n,e]] = b; return [[w,n],[e,n],[e,s],[w,s]];
}
function bitmap(id, name, opacity=1){
  const [[s,w],[n,e]] = LAYERS[name].bounds;
  return new deck.BitmapLayer({id, image:`data/${name}.png`, bounds:[w,s,e,n], opacity});
}

/* ---------- HERO : 3D buildings ---------- */
function initHero(){
  $("#heroLegend").innerHTML = legendHTML("Building roof temperature, summer 2025 (°C)", INFERNO, "26", "38");
  let vs = {longitude:CENTER[0], latitude:CENTER[1]-0.004, zoom:14.6, pitch:58, bearing:-25};
  let spinning = !location.search.includes("still");
  const light = new deck.LightingEffect({amb:new deck.AmbientLight({intensity:1.1}), dir:new deck.DirectionalLight({direction:[-1,-2,-3], intensity:1.4})});
  const d = new deck.Deck({
    parent: $("#deckHero"), initialViewState: vs, controller: true, effects:[light],
    onViewStateChange: ({viewState, interactionState}) => { if (interactionState && (interactionState.isDragging||interactionState.isZooming)) spinning=false; vs = viewState; return viewState; },
    getTooltip: ({object}) => object && object.properties ? `${object.properties.type||"building"}\nHeight ≈ ${object.properties.hauteur_3d} m\nSummer LST ${object.properties.LST} °C` : null,
    layers: [
      bitmap("rgb","landsat_rgb",0.9),
      new deck.GeoJsonLayer({
        id:"bld", data:"data/buildings.geojson", extruded:true, wireframe:false, pickable:true,
        getElevation: f => f.properties.hauteur_3d*1.4,
        getFillColor: f => ramp(INFERNO, (f.properties.LST-26)/12),
        material:{ambient:0.45, diffuse:0.6, shininess:24},
        onDataLoad: ()=>{ setTimeout(()=>window.__ready.hero=true, 1500); }
      })
    ]
  });
  function spin(){ if(spinning){ vs = {...vs, bearing: vs.bearing+0.06}; d.setProps({viewState:vs}); } requestAnimationFrame(spin); }
  requestAnimationFrame(spin);
  $("#deckHero").addEventListener("pointerdown", ()=>{ spinning=false; d.setProps({viewState:undefined, initialViewState:vs}); });
}

/* ---------- SKYLINE : 240 m columns ---------- */
function initSkyline(){
  const modes = {
    LST:{lab:"Summer LST (°C)", lo:22, hi:37, stops:INFERNO, h:v=>(v-20)*140},
    LST_tend:{lab:"LST trend (°C per decade)", lo:-3, hi:3, stops:RDBU, h:v=>(v+3.5)*450},
    f_bati:{lab:"Share of buildings in the cell", lo:0, hi:0.5, stops:INFERNO, h:v=>v*5000}
  };
  let mode = "LST";
  const vs = {longitude:CENTER[0]-0.005, latitude:CENTER[1]-0.045, zoom:11.6, pitch:55, bearing:-15};
  const light = new deck.LightingEffect({amb:new deck.AmbientLight({intensity:1.2}), dir:new deck.DirectionalLight({direction:[-1,-1,-2], intensity:1.2})});
  const d = new deck.Deck({parent:$("#deckSkyline"), initialViewState:vs, controller:true, effects:[light],
    getTooltip: ({object}) => object && object.properties ? `${object.properties.typologie}\nLST ${object.properties.LST} °C\nTrend ${object.properties.LST_tend} °C/decade\nBuildings ${(100*object.properties.f_bati).toFixed(0)} %` : null});
  function draw(){
    const m = modes[mode];
    $("#skyLegend").innerHTML = legendHTML(m.lab, m.stops, m.lo, m.hi);
    d.setProps({layers:[
      bitmap("rgb2","landsat_rgb",0.55),
      new deck.GeoJsonLayer({id:"grid", data:"data/grid240.geojson", extruded:true, pickable:true, stroked:false,
        getElevation:f=>{const v=f.properties[mode]; return v==null?0:Math.max(0,m.h(v));},
        getFillColor:f=>{const v=f.properties[mode]; return v==null?[0,0,0,0]:ramp(m.stops,(v-m.lo)/(m.hi-m.lo));},
        updateTriggers:{getElevation:mode, getFillColor:mode}, transitions:{getElevation:800},
        material:{ambient:0.5, diffuse:0.6},
        onDataLoad: ()=>{ setTimeout(()=>window.__ready.skyline=true, 1500); }})
    ]});
  }
  document.querySelectorAll("#skyMode button").forEach(b=>b.onclick=()=>{ document.querySelectorAll("#skyMode button").forEach(x=>x.classList.remove("on")); b.classList.add("on"); mode=b.dataset.m; draw(); });
  draw();
}

/* ---------- MapLibre helpers ---------- */
function baseStyle(){
  return {version:8,
    sources:{carto:{type:"raster", tiles:["https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png","https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png"], tileSize:256, attribution:"© OpenStreetMap contributors © CARTO"}},
    layers:[{id:"bg", type:"background", paint:{"background-color":"#05070d"}},{id:"carto", type:"raster", source:"carto"}]};
}
function makeMap(el, zoom=10.3){
  const m = new maplibregl.Map({container:el, style:baseStyle(), center:CENTER, zoom, attributionControl:{compact:true}});
  m.addControl(new maplibregl.NavigationControl({showCompass:false}), "top-right");
  return m;
}
function addImage(m, id, name, opacity=0.85){
  m.addSource(id, {type:"image", url:`data/${name}.png`, coordinates:boundsToCoords(LAYERS[name].bounds)});
  m.addLayer({id, type:"raster", source:id, paint:{"raster-opacity":opacity, "raster-fade-duration":0}});
}
function setImage(m, id, name){ m.getSource(id).updateImage({url:`data/${name}.png`, coordinates:boundsToCoords(LAYERS[name].bounds)}); }
function addBoundary(m){
  m.addSource("city", {type:"geojson", data:"data/kaunas_boundary.geojson"});
  m.addLayer({id:"city", type:"line", source:"city", paint:{"line-color":"#3fb6ff", "line-width":1.6}});
}

/* ---------- TIME MACHINE ---------- */
function initTime(){
  const years = [2005,2010,2015,2020,2025];
  $("#timeLegend").innerHTML = legendHTML("Summer land surface temperature (°C)", INFERNO, "20", "36");
  const m = makeMap("mapTime");
  m.once("style.load", ()=>{ addImage(m,"lst","lst_2025"); addBoundary(m); });
  const set = i => { $("#yearLabel").textContent = years[i]; if (m.getSource("lst")) setImage(m,"lst",`lst_${years[i]}`); };
  $("#year").oninput = e => set(+e.target.value);
  let timer=null;
  $("#play").onclick = () => {
    if (timer){ clearInterval(timer); timer=null; $("#play").textContent="▶"; return; }
    $("#play").textContent="❚❚";
    timer = setInterval(()=>{ const v=(+$("#year").value+1)%5; $("#year").value=v; set(v); }, 1300);
  };
  // swipe 2005 / 2025
  const a = makeMap("mapA"), b = makeMap("mapB");
  a.once("style.load", ()=>{ addImage(a,"lst","lst_2005",0.9); addBoundary(a); });
  b.once("style.load", ()=>{ addImage(b,"lst","lst_2025",0.9); addBoundary(b); });
  let syncing=false;
  const sync = (src,dst)=>()=>{ if(syncing) return; syncing=true; dst.jumpTo({center:src.getCenter(), zoom:src.getZoom(), bearing:src.getBearing(), pitch:src.getPitch()}); syncing=false; };
  a.on("move", sync(a,b)); b.on("move", sync(b,a));
  const wrap = document.querySelector(".swipewrap"), h=$("#swipeHandle"), mb=$("#mapB");
  const place = x => { const r=wrap.getBoundingClientRect(); const p=Math.max(0,Math.min(1,(x-r.left)/r.width)); h.style.left=(p*100)+"%"; mb.style.clipPath=`inset(0 0 0 ${p*100}%)`; };
  place(wrap.getBoundingClientRect().left + wrap.getBoundingClientRect().width/2);
  let drag=false;
  h.addEventListener("pointerdown", e=>{drag=true; h.setPointerCapture(e.pointerId);});
  h.addEventListener("pointermove", e=>{ if(drag) place(e.clientX); });
  h.addEventListener("pointerup", ()=>drag=false);
  window.addEventListener("resize", ()=>place(wrap.getBoundingClientRect().left + wrap.getBoundingClientRect().width/2));
}

/* ---------- SEASONS ---------- */
function initSeasons(){
  const m = makeMap("mapSeason");
  const leg = s => { const L=LAYERS[`season_${s}`]; $("#seasonLegend").innerHTML = legendHTML(`${s[0].toUpperCase()+s.slice(1)} median LST (°C)`, INFERNO, L.vmin, L.vmax); };
  m.once("style.load", ()=>{ addImage(m,"sea","season_summer"); addBoundary(m); });
  leg("summer");
  document.querySelectorAll("#seasonBtns button").forEach(b=>b.onclick=()=>{
    document.querySelectorAll("#seasonBtns button").forEach(x=>x.classList.remove("on")); b.classList.add("on");
    setImage(m,"sea",`season_${b.dataset.s}`); leg(b.dataset.s);
  });
}

/* ---------- PLEIADES ---------- */
function initPleiades(){
  const m = makeMap("mapPlei", 11.2);
  const legs = {
    classification: CLASS_COL.map(([n,c])=>`<span style="display:inline-flex;align-items:center;gap:5px;margin:2px 10px 2px 0"><i style="width:12px;height:12px;background:${c};border-radius:3px;display:inline-block"></i>${n}</span>`).join(""),
    ndvi: legendHTML("NDVI (Pléiades, 2 m)", [[165,0,38],[244,109,67],[254,224,139],[217,239,139],[102,189,99],[0,104,55]], "-0.2", "0.9"),
    landsat_rgb: "Landsat natural colour, pansharpened to 15 m (SFIM)"
  };
  m.once("style.load", ()=>{ addImage(m,"pl","classification",0.95); addBoundary(m); });
  $("#pleiLegend").innerHTML = legs.classification;
  document.querySelectorAll("#pleiBtns button").forEach(b=>b.onclick=()=>{
    document.querySelectorAll("#pleiBtns button").forEach(x=>x.classList.remove("on")); b.classList.add("on");
    setImage(m,"pl",b.dataset.l); $("#pleiLegend").innerHTML = legs[b.dataset.l];
  });
  const v = STATS.validation, k = Object.keys(v);
  const names = ["Buildings","Roads / sealed","Trees","Low vegetation","Water","Bare soil","Shadows"];
  $("#valTable").innerHTML = `<tr><th>Class</th><th>User's acc.</th><th>Producer's acc.</th><th>F1</th></tr>` +
    v[k[0]].map((_,i)=>`<tr><td>${names[i]}</td><td>${v[k[1]][i].toFixed(2)}</td><td>${v[k[2]][i].toFixed(2)}</td><td><b>${v[k[3]][i].toFixed(2)}</b></td></tr>`).join("");
}

/* ---------- URBAN FORM ---------- */
function initForm(){
  const m = makeMap("mapForm", 11.3);
  m.once("style.load", ()=>{
    m.addSource("grid",{type:"geojson", data:"data/grid240.geojson"});
    const match = ["match",["get","typologie"]]; Object.entries(TYPO_COL).forEach(([k,c])=>match.push(k,c)); match.push("#444");
    m.addLayer({id:"grid", type:"fill", source:"grid", paint:{"fill-color":match, "fill-opacity":0.78}});
    m.addLayer({id:"gridl", type:"line", source:"grid", paint:{"line-color":"#0b0f1a","line-width":0.3}});
    addBoundary(m);
    m.on("click","grid", e=>{ const p=e.features[0].properties;
      new maplibregl.Popup().setLngLat(e.lngLat).setHTML(`<b>${p.typologie}</b><br>Summer LST: <b>${p.LST} °C</b><br>Trend: ${p.LST_tend} °C/decade<br>Buildings ${(100*p.f_bati).toFixed(0)} % · Roads ${(100*p.f_routes).toFixed(0)} % · Trees ${(100*p.f_arbres).toFixed(0)} %`).addTo(m); });
    m.on("mouseenter","grid",()=>m.getCanvas().style.cursor="pointer"); m.on("mouseleave","grid",()=>m.getCanvas().style.cursor="");
  });
}

/* ---------- CHARTS ---------- */
function initCharts(){
  Chart.defaults.color = "#9aa6bf"; Chart.defaults.borderColor = "#26304a"; Chart.defaults.font.family = "Inter, sans-serif";
  const S = STATS;
  const ss = S.seasons;
  new Chart($("#chSeasons"), {type:"bar", data:{labels:["Spring","Summer","Autumn","Winter"], datasets:[
    {label:"Urban", data:ss.LST_urbain, backgroundColor:"#ff6b3d"},{label:"Rural ring", data:ss.LST_rural, backgroundColor:"#2a9d8f"}]},
    options:{plugins:{tooltip:{callbacks:{afterBody:(it)=>`SUHI +${ss.SUHI[it[0].dataIndex]} °C`}}}, scales:{y:{title:{display:true,text:"Median LST (°C)"}}}}});
  const t = S.typology;
  new Chart($("#chTypo"), {type:"bar", data:{labels:t.labels, datasets:[{label:"Mean summer LST (°C)", data:t.lst, backgroundColor:t.labels.map(l=>TYPO_COL[l]||"#888")}]},
    options:{indexAxis:"y", plugins:{legend:{display:false}, tooltip:{callbacks:{afterLabel:(c)=>`n = ${t.n[c.dataIndex]} cells`}}}, scales:{x:{min:0, title:{display:true,text:"°C"}}}}});
  const s = S.suhi;
  new Chart($("#chSuhi"), {data:{labels:s.year, datasets:[
    {type:"line", label:"Urban LST", data:s.LST_urbain, borderColor:"#ff6b3d", backgroundColor:"#ff6b3d", yAxisID:"y"},
    {type:"line", label:"Rural LST", data:s.LST_rural, borderColor:"#2a9d8f", backgroundColor:"#2a9d8f", yAxisID:"y"},
    {type:"bar", label:"SUHI (urban − rural)", data:s.SUHI, backgroundColor:"rgba(255,209,102,.55)", yAxisID:"y2"}]},
    options:{scales:{y:{title:{display:true,text:"LST (°C)"}}, y2:{position:"right", min:0, max:12, grid:{display:false}, title:{display:true,text:"SUHI (°C)"}}}}});
  const c = S.byclass, ccol = {"Buildings":"#e31a1c","Roads / sealed":"#8c8c8c","Bare soil":"#d8b365","Low vegetation":"#a6d96a","Trees":"#1b7837","Water":"#2b83ba"};
  new Chart($("#chClass"), {type:"bar", data:{labels:c.labels, datasets:[{label:"Mean LST (°C)", data:c.lst, backgroundColor:c.labels.map(l=>ccol[l])}]},
    options:{plugins:{legend:{display:false}}, scales:{y:{min:0, title:{display:true,text:"°C"}}}}});
  const r = S.regression;
  new Chart($("#chReg"), {type:"bar", data:{labels:r.labels, datasets:[{label:"°C for 100 % cover", data:r.coef, backgroundColor:["#e31a1c","#8c8c8c","#1b7837","#2b83ba"]}]},
    options:{indexAxis:"y", plugins:{legend:{display:false}}, scales:{x:{title:{display:true,text:"LST change (°C) from 0 to 100 % of the cell"}}}}});
  const a = S.areas, ak = Object.keys(a);
  const an = ["Buildings","Roads / sealed","Trees","Low vegetation","Water","Bare soil","Shadows","Clouds"];
  new Chart($("#chArea"), {type:"doughnut", data:{labels:an.slice(0,6), datasets:[{data:a[ak[1]].slice(0,6), backgroundColor:CLASS_COL.slice(0,6).map(x=>x[1]), borderColor:"#171f33"}]},
    options:{aspectRatio:1.8, plugins:{legend:{position:"right"}}}});
  const e = S.era5, ek = Object.keys(e);
  new Chart($("#chEra"), {data:{labels:e[ek[0]], datasets:[
    {type:"line", label:"Summer air T (°C)", data:e[ek[1]], borderColor:"#3fb6ff", yAxisID:"y"},
    {type:"bar", label:"SUHI (°C)", data:s.SUHI, backgroundColor:"rgba(255,138,61,.5)", yAxisID:"y2"}]},
    options:{scales:{y:{title:{display:true,text:"Air T (°C)"}}, y2:{position:"right", grid:{display:false}, min:0, max:12}}}});
  const n = S.no2;
  new Chart($("#chNo2"), {type:"line", data:{labels:n.date, datasets:[
    {label:"Kaunas", data:n.city, borderColor:"#ff6b3d", pointRadius:0}, {label:"Rural ring", data:n.ring, borderColor:"#2a9d8f", pointRadius:0}]},
    options:{scales:{x:{ticks:{maxTicksLimit:8}}}}});
  const g = S.ghsl, gk = Object.keys(g);
  new Chart($("#chGhsl"), {data:{labels:g[gk[0]], datasets:[
    {type:"bar", label:"Population (GHSL)", data:g[gk[1]], backgroundColor:"rgba(63,182,255,.55)", yAxisID:"y"},
    {type:"line", label:"Built-up (km²)", data:g[gk[2]], borderColor:"#ffd166", yAxisID:"y2"}]},
    options:{scales:{y:{title:{display:true,text:"inhabitants"}}, y2:{position:"right", grid:{display:false}, title:{display:true,text:"km²"}}}}});
  const p = S.pansharp, pk = Object.keys(p);
  const pn = ["Landsat 30 m (original)","Landsat 15 m, bilinear","Landsat 15 m, SFIM"];
  $("#psTable").innerHTML = `<tr><th>Image</th><th>NDVI r vs Pléiades</th><th>NDVI RMSE</th><th>Detail r (red)</th></tr>` +
    p[pk[0]].map((_,i)=>`<tr><td>${pn[i]}</td><td>${p.NDVI_r[i]}</td><td>${p.NDVI_RMSE[i]}</td><td>${p.detail_Rouge_r[i]}</td></tr>`).join("") +
    `<tr><td colspan="4" style="text-align:left;color:#9aa6bf">Spectral fidelity (ERGAS, lower is better): SFIM 4.20 · HSV 11.41</td></tr>`;
  window.__ready.charts = true;
}

/* ---------- lightbox + presentation mode ---------- */
const lb = document.createElement("div"); lb.id="lightbox"; lb.innerHTML="<img>"; document.body.appendChild(lb);
document.addEventListener("click", e=>{ if(e.target.matches("figure img") && !e.target.closest("a")){ lb.querySelector("img").src=e.target.src; lb.style.display="flex"; } else if(e.target.closest("#lightbox")) lb.style.display="none"; });
const secs = () => [...document.querySelectorAll("section[id]")];
$("#presentBtn").onclick = () => { document.body.classList.add("present"); document.documentElement.requestFullscreen?.(); secs()[0].scrollIntoView(); };
document.addEventListener("keydown", e=>{
  if(!document.body.classList.contains("present")) return;
  const list = secs(); const y = window.scrollY+80; let i = list.findIndex(s=>s.offsetTop+s.offsetHeight>y);
  if(e.key==="ArrowDown"||e.key==="ArrowRight"||e.key===" "){ e.preventDefault(); list[Math.min(i+1,list.length-1)].scrollIntoView(); }
  if(e.key==="ArrowUp"||e.key==="ArrowLeft"){ e.preventDefault(); list[Math.max(i-1,0)].scrollIntoView(); }
  if(e.key==="Escape"){ document.body.classList.remove("present"); document.exitFullscreen?.(); }
});
