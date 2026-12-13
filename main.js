// ===================== Utilidad =====================
function quitarTildes(str){ return str.normalize('NFD').replace(/[\u0300-\u036f]/g,''); }

// ===================== DOM / Audio =====================
const form = document.getElementById('name-form');
const input = document.getElementById('name-input');
const formContainer = document.getElementById('form-container');
const canvas = document.getElementById('sky-canvas');
const ctx = canvas.getContext('2d',{ alpha:true });

const audio = new Audio('RV/FSS.m4a');
audio.loop = true; // Audio en bucle

// === Redirección (ajusta aquí) ===
const REDIRECT_URL = 'index.html';
const REDIRECT_DELAY_MS = 2500;
let _yaRedirigio = false;
function intentarRedirigir(){ if(_yaRedirigio) return; _yaRedirigio=true; window.location.href = REDIRECT_URL; }

// ===================== Canvas con DPR =====================
let DPR = 1;
function setupCanvas(){
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  DPR = dpr;
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  canvas.width  = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.imageSmoothingEnabled = true;
}
window.addEventListener('resize', setupCanvas);

// ===================== Submit =====================
form.addEventListener('submit', (e)=>{
  e.preventDefault();
  if (_sitioPausado) return;
  let nombre = input.value.trim();
  if(!nombre) return;
  nombre = quitarTildes(nombre).toUpperCase();
  formContainer.style.display='none';
  canvas.style.display='block';
  document.getElementById('credits').style.display='block';
  setupCanvas();
  iniciarAnimacionSecuencial(nombre);
  audio.play().catch(()=>{});
});

// ===================== Dibujo avión / humo =====================
function drawPlane(x,y,angle=0, scaleFactor=1){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);

  const isMobile = window.innerWidth <= 768;
  const isSmallMobile = window.innerWidth <= 480;
  let s = 1 * scaleFactor;
  if(isSmallMobile) s *= 0.6;
  else if(isMobile) s *= 0.75;
  ctx.scale(s,s);

  ctx.fillStyle = '#e0e0e0'; ctx.fillRect(-19,-5,38,10);
  ctx.fillStyle = '#b22222'; ctx.fillRect(14,-3,11,6);
  ctx.fillStyle = '#888';    ctx.fillRect(-22,-2,6,4);
  ctx.fillStyle = '#4682b4'; ctx.fillRect(-8,-8,16,6);
  ctx.beginPath(); ctx.arc(-2,-5,3.2,0,Math.PI*2); ctx.fillStyle='#fcd299'; ctx.fill();
  ctx.fillStyle = '#b22222'; ctx.fillRect(-6,2,25,5);
  ctx.strokeStyle = '#888'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(25,0); ctx.lineTo(30,0); ctx.stroke();
  ctx.restore();
}

let SMOKE_ALPHA_SCALE = 1;
let CURRENT_SMOKE_SCALE = 1;

// Capa en memoria para el humo (mantiene 60 FPS fluidos en celular)
const smokeCanvas = document.createElement('canvas');
const smokeCtx = smokeCanvas.getContext('2d');

function limpiarCapaHumo() {
  smokeCanvas.width = canvas.width;
  smokeCanvas.height = canvas.height;
  smokeCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCloudSmoke(x, y) {
  const s = Math.max(0.55, CURRENT_SMOKE_SCALE);
  for (let i = 0; i < 6; i++) {
    const dx = (Math.random() - 0.5) * (7 * s);
    const dy = (Math.random() - 0.5) * (7 * s);
    const r = (4.2 + Math.random() * 3.5) * s;
    smokeCtx.save();
    smokeCtx.globalAlpha = 0.14 + Math.random() * 0.16;
    smokeCtx.beginPath();
    smokeCtx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    smokeCtx.fillStyle = '#fff';
    smokeCtx.shadowColor = '#ffffff';
    smokeCtx.shadowBlur = 8 * s;
    smokeCtx.fill();
    smokeCtx.restore();
  }
}

// ===================== LÓGICA PARA HUMO CONTINUO =====================
let ultimaPosicionHumo = { x: -1, y: -1 };
function drawContinuousSmokeTrail(x, y) {
  if (ultimaPosicionHumo.x === -1) {
    ultimaPosicionHumo.x = x;
    ultimaPosicionHumo.y = y;
  }
  const dx = x - ultimaPosicionHumo.x;
  const dy = y - ultimaPosicionHumo.y;
  const distancia = Math.hypot(dx, dy);
  const paso = 3;
  if (distancia > paso) {
    const numNubes = Math.floor(distancia / paso);
    for (let i = 1; i <= numNubes; i++) {
      const t = i / numNubes;
      drawCloudSmoke(ultimaPosicionHumo.x + dx * t, ultimaPosicionHumo.y + dy * t);
    }
  } else {
    drawCloudSmoke(x, y);
  }
  ultimaPosicionHumo.x = x;
  ultimaPosicionHumo.y = y;
}

// ===================== Letras (paths block) =====================
const blockLetters={
  'A':[[[0,80],[14,0],[28,80]],[[6,40],[22,40]]],
  'B':[[[0,0],[0,80]],[[0,0],[32,0],[38,8],[38,32],[32,40],[0,40]],[[0,40],[32,40],[38,48],[38,72],[32,80],[0,80]]],
  'C':[[[38,8],[32,0],[6,0],[0,8],[0,72],[6,80],[32,80],[38,72]]],
  'D':[[[0,0],[0,80]],[[0,0],[28,0],[38,12],[38,68],[28,80],[0,80]]],
  'E':[[[38,0],[0,0],[0,80],[38,80]],[[0,40],[28,40]]],
  'F':[[[0,0],[0,80]],[[0,0],[38,0]],[[0,40],[28,40]]],
  'G':[[[38,8],[32,0],[6,0],[0,8],[0,72],[6,80],[32,80],[38,72],[38,48],[22,48]]],
  'H':[[[0,0],[0,80]],[[38,0],[38,80]],[[0,40],[38,40]]],
  'I':[[[0,0],[38,0]],[[19,0],[19,80]],[[0,80],[38,80]]],
  'J':[[[38,0],[38,64],[32,80],[6,80],[0,72]]],
  'K':[[[0,0],[0,80]],[[0,40],[38,0]],[[0,40],[38,80]]],
  'L':[[[0,0],[0,80],[38,80]]],
  'M':[[[0,80],[0,0],[19,40],[38,0],[38,80]]],
  'N':[[[0,80],[0,0],[38,80],[38,0]]],
  'O':[[[6,0],[32,0],[38,8],[38,72],[32,80],[6,80],[0,72],[0,8],[6,0]]],
  'P':[[[0,80],[0,0],[32,0],[38,8],[38,32],[32,40],[0,40]]],
  'Q':[[[6,0],[32,0],[38,8],[38,72],[32,80],[6,80],[0,72],[0,8],[6,0]],[[24,56],[38,80]]],
  'R':[[[0,80],[0,0],[32,0],[38,8],[38,32],[32,40],[0,40]],[[0,40],[38,80]]],
  'S':[[[38,8],[32,0],[6,0],[0,8],[0,32],[6,40],[32,40],[38,48],[38,72],[32,80],[6,80],[0,72]]],
  'T':[[[0,0],[38,0]],[[19,0],[19,80]]],
  'U':[[[0,0],[0,64],[6,80],[32,80],[38,64],[38,0]]],
  'V':[[[0,0],[19,80],[38,0]]],
  'W':[[[0,0],[9,80],[19,40],[29,80],[38,0]]],
  'X':[[[0,0],[38,80]],[[38,0],[0,80]]],
  'Y':[[[0,0],[19,40],[38,0]],[[19,40],[19,80]]],
  'Z':[[[0,0],[38,0],[0,80],[38,80]]],
  ' ':[],
  '♥':[[[32,80],[8,56],[4,36],[12,20],[28,16],[32,24],[36,16],[52,20],[60,36],[56,56],[32,80]]]
};
function getAngle(x1,y1,x2,y2){ return Math.atan2(y2-y1,x2-x1); }

// ===================== Nubes / Fondo =====================
const cloudSprites=[
  [[0,1,1,1,0],[1,1,1,1,1],[0,1,1,1,0]],
  [[0,0,1,1,0,0],[0,1,1,1,1,0],[1,1,1,1,1,1],[0,1,1,1,1,0],[0,0,1,1,0,0]],
  [[0,1,1,0],[1,1,1,1],[0,1,1,0]]
];
let clouds=[];
function initClouds(exclusionY, exclusionH){
  clouds=[];
  const n=7;
  for(let i=0;i<n;i++){
    let y;
    do{ y=40+Math.random()*(canvas.height-200); }
    while (exclusionY!==null && y>exclusionY-90 && y<exclusionY+exclusionH+90);
    clouds.push({
      x:Math.random()*canvas.width,
      y,
      speed:0.1+Math.random()*0.15,
      sprite:cloudSprites[Math.floor(Math.random()*cloudSprites.length)],
      scale:2+Math.random()*2
    });
  }
}
function drawCloudSprite(cloud){
  const {x,y,sprite,scale}=cloud;
  for(let i=0;i<sprite.length;i++){
    for(let j=0;j<sprite[i].length;j++){
      if(sprite[i][j]){
        ctx.save();
        ctx.globalAlpha=0.7;
        ctx.fillStyle='#fff';
        ctx.shadowColor='#e0e0e0';
        ctx.shadowBlur=4;
        ctx.fillRect(x+j*scale,y+i*scale,scale,scale);
        ctx.restore();
      }
    }
  }
}
function updateClouds(){
  for(const c of clouds){ c.x+=c.speed; if(c.x>canvas.width+40) c.x=-40; }
}

// Fondo
let bgImg=new Image(), bgLoaded=false;
bgImg.src='RV/fondo3.png';
bgImg.onload=()=>{ bgLoaded=true; };
function drawBackground(){
  if(bgLoaded){
    const iw=bgImg.width, ih=bgImg.height, cw=canvas.width/DPR, ch=canvas.height/DPR;
    const scale=Math.max(cw/iw, ch/ih);
    const nw=iw*scale, nh=ih*scale, nx=(cw-nw)/2, ny=(ch-nh)/2;
    ctx.drawImage(bgImg, nx, ny, nw, nh);
  }else{
    ctx.fillStyle='#7ec0ee'; ctx.fillRect(0,0,canvas.width/DPR,canvas.height/DPR);
  }
}

// ===================== Fuegos =====================
let fireworks=[];
function launchFirework(){
  const cw=canvas.width/DPR, ch=canvas.height/DPR;
  const x=100+Math.random()*(cw-200);
  const y=100+Math.random()*(ch/2-100);
  const color=`hsl(${Math.floor(Math.random()*360)},90%,70%)`;
  const particles=[];
  for(let i=0;i<18;i++){
    const angle=(i/18)*2*Math.PI, speed=2+Math.random()*2;
    particles.push({x,y,angle,speed,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,alpha:1});
  }
  fireworks.push({particles,color});
}
function updateFireworks(){
  for(const fw of fireworks){
    for(const p of fw.particles){
      p.x+=p.vx; p.y+=p.vy; p.vx*=0.96; p.vy*=0.96; p.alpha-=0.018;
    }
  }
  fireworks = fireworks.filter(fw=>fw.particles.some(p=>p.alpha>0));
}
function drawFireworks(){
  for(const fw of fireworks){
    for(const p of fw.particles){
      if(p.alpha>0){
        ctx.save();
        ctx.globalAlpha=Math.max(0,p.alpha);
        ctx.fillStyle=fw.color; ctx.shadowColor=fw.color; ctx.shadowBlur=8;
        ctx.fillRect(p.x,p.y,4,4);
        ctx.restore();
      }
    }
  }
}

// ===================== Construcción dinámica de paths (soporta 1, 2 o 3 líneas) =====================
function construirPaths(lineasTexto, incluirCorazon=true){
  const lineasValidas = lineasTexto.filter(l => l && l.trim().length > 0);
  const BASE_LETTER_W = 38, BASE_LETTER_H = 80;
  const cw = canvas.width / DPR, ch = canvas.height / DPR;
  const isMobile = cw <= 768;
  const isSmallMobile = cw <= 480;

  let esp = 35, espPalabra = 48, corazonScale = 1.0;
  if (isSmallMobile){ esp = 26; espPalabra = 36; corazonScale = 0.9; }
  else if (isMobile){ esp = 30; espPalabra = 42; corazonScale = 0.95; }

  function widthOfTextOnly(text){
    if(!text) return 0;
    let w = 0, letters = 0;
    for(const ch of text){
      if(ch === ' '){ w += espPalabra; continue; }
      const glyph = blockLetters[ch] || blockLetters[' '];
      let maxX = 0;
      for(const seg of glyph){ for(const [px] of seg){ if(px > maxX) maxX = px; } }
      w += Math.max(BASE_LETTER_W, maxX);
      letters++;
      if(letters < text.length) w += esp;
    }
    return w;
  }

  function widthOf(text, sumarCorazon){
    let w = widthOfTextOnly(text);
    if (incluirCorazon && sumarCorazon){
      const HEART_W = 60 * corazonScale;
      const HEART_GAP = isSmallMobile ? 4 : (isMobile ? 6 : 8);
      w += HEART_GAP + HEART_W;
    }
    return w;
  }

  const MARGIN = Math.max(16, cw * 0.04);
  const numLineas = lineasValidas.length;
  const LINE_GAP = 65;

  let maxW = 0;
  lineasValidas.forEach((linea, idx) => {
    const llevaCorazon = incluirCorazon && (idx === numLineas - 1);
    const w = widthOf(linea, llevaCorazon);
    if (w > maxW) maxW = w;
  });

  const baseTotalH = numLineas * BASE_LETTER_H + Math.max(0, numLineas - 1) * LINE_GAP;
  const sByWidth  = (cw - 2 * MARGIN) / Math.max(1, maxW);
  const sByHeight = (ch - 2 * MARGIN) / (baseTotalH + 40);
  const s = Math.max(0.4, Math.min(0.95, Math.min(sByWidth, sByHeight)));

  let paths = [], letraIndices = [];
  let charCounter = 0;

  function pushLine(text, yTop, llevaCorazon){
    const xStart = (cw - widthOf(text, llevaCorazon) * s) / 2;
    let x = xStart;
    for(let i = 0; i < text.length; i++){
      const ch = text[i];
      if(ch === ' '){ x += espPalabra * s; charCounter++; continue; }
      const glyph = blockLetters[ch] || blockLetters[' '];
      for(const seg of glyph){
        const segAbs = seg.map(([px, py]) => [x + px * s, yTop + py * s]);
        paths.push(segAbs);
        letraIndices.push(charCounter);
      }
      x += Math.max(BASE_LETTER_W, 38) * s;
      if(i < text.length - 1) x += esp * s;
      charCounter++;
    }
    return { xEnd: x };
  }

  const totalH = baseTotalH * s;
  const offsetY = (ch - totalH) / 2;
  let lastLineEnd = 0, lastLineY = offsetY;

  lineasValidas.forEach((linea, idx) => {
    const llevaCorazon = incluirCorazon && (idx === numLineas - 1);
    const lineY = offsetY + idx * (BASE_LETTER_H + LINE_GAP) * s;
    const { xEnd } = pushLine(linea, lineY, llevaCorazon);
    lastLineEnd = xEnd;
    lastLineY = lineY;
  });

  if (incluirCorazon && numLineas > 0){
    const HEART_H  = 80 * corazonScale;
    const HEART_GAP = isSmallMobile ? 4 : (isMobile ? 6 : 8);
    const heartX = lastLineEnd + esp * s + HEART_GAP * s;
    const heartY = lastLineY + (BASE_LETTER_H * s - HEART_H * s) / 2;
    const heart = blockLetters['♥'][0].map(
      ([px, py]) => [heartX + px * corazonScale * s, heartY + py * corazonScale * s]
    );
    paths.push(heart);
    letraIndices.push(charCounter);
  }

  return { paths, letraIndices, scaleForPlane: s, totalHeight: totalH, offsetYCenter: offsetY };
}


// ===================== Animación SECUENCIAL =====================
function iniciarAnimacionSecuencial(nombre){
  const cw = canvas.width/DPR;
  const isMobile = cw <= 768;

  const secuenciaDeMensajes = [
    { lineas: ['DONDE', 'DIOS'], tieneCorazon: false },
    { lineas: ['TE', 'PLANTE'], tieneCorazon: false },
    { lineas: ['FLORECE'], tieneCorazon: false },
    { lineas: ['FELIZ', 'SEMANA'], tieneCorazon: false },
    { lineas: ['DTB', nombre], tieneCorazon: true }
  ];

  let mensajeActualIdx = 0;
  let fase = 'dibujando';
  
  let paths, letraIndices, scaleForPlane, totalHeight, offsetYCenter;
  let pathIdx=0, puntoIdx=0, t=0, estado='dibuja';
  let lastPoint=null, moveFrom=null, moveTo=null;
  let pausaFrames = (isMobile ? 15 : 20);
  let showFireworks=false, fireworkTimer=0;

  function prepararMensaje(indice) {
    const mensaje = secuenciaDeMensajes[indice];
    const pkt = construirPaths(mensaje.lineas, mensaje.tieneCorazon);
    
    paths = pkt.paths;
    letraIndices = pkt.letraIndices;
    scaleForPlane = pkt.scaleForPlane;
    CURRENT_SMOKE_SCALE = scaleForPlane;
    totalHeight = pkt.totalHeight;
    offsetYCenter = pkt.offsetYCenter;

    pathIdx=0; puntoIdx=0; t=0; estado='dibuja';
    limpiarCapaHumo();
    fireworks=[];
    showFireworks=false;
    fireworkTimer=0;
    SMOKE_ALPHA_SCALE = 1;
    initClouds(offsetYCenter, totalHeight);
    ultimaPosicionHumo = { x: -1, y: -1 }; 
  }

  prepararMensaje(mensajeActualIdx);

  function animar(){
    if (_sitioPausado) return;

    ctx.clearRect(0,0,cw,canvas.height/DPR);
    drawBackground();
    updateClouds(); for(const c of clouds) drawCloudSprite(c);
    if(showFireworks){ updateFireworks(); drawFireworks(); if(fireworkTimer%20===0 && fireworkTimer<100) launchFirework(); fireworkTimer++; }
    
    // Dibuja todo el humo acumulado como una sola capa fluida
    ctx.save();
    ctx.globalAlpha = SMOKE_ALPHA_SCALE;
    ctx.drawImage(smokeCanvas, 0, 0, cw, canvas.height / DPR);
    ctx.restore();

    if (fase === 'dibujando' && pathIdx >= paths.length && !showFireworks) {
        showFireworks = true;
        fireworkTimer = 0;
        fase = 'fuegos_artificiales';
        setTimeout(() => {
            if (mensajeActualIdx === secuenciaDeMensajes.length - 1) {
                intentarRedirigir();
            } else {
                fase = 'desvaneciendo';
            }
        }, REDIRECT_DELAY_MS);
    } else if (fase === 'desvaneciendo') {
        SMOKE_ALPHA_SCALE = Math.max(0, SMOKE_ALPHA_SCALE - 0.025);
        if (SMOKE_ALPHA_SCALE === 0) {
            mensajeActualIdx++;
            prepararMensaje(mensajeActualIdx);
            fase = 'dibujando';
        }
    }

    if(fase !== 'dibujando' && pathIdx >= paths.length){
      requestAnimationFrame(animar);
      return;
    }

    const seg=paths[pathIdx], start=seg[puntoIdx], end=seg[puntoIdx+1];
    let px,py,angle;
    if(estado==='dibuja'){
      const dx=end[0]-start[0], dy=end[1]-start[1], dist=Math.hypot(dx,dy);
      const speed = (isMobile?5.5:6.5);
      t += speed/dist;
      px = start[0] + (end[0]-start[0])*t;
      py = start[1] + (end[1]-start[1])*t;
      angle = getAngle(start[0],start[1],end[0],end[1]);
      
      drawPlane(px,py,angle, scaleForPlane);
      if(fase!=='desvaneciendo'){
          drawContinuousSmokeTrail(px, py);
      } else {
          ultimaPosicionHumo = { x: -1, y: -1 }; 
      }

      if(t>=1){
        t=0; puntoIdx++;
        if(puntoIdx>=seg.length-1){
          puntoIdx=0;
          const prevL=letraIndices[pathIdx]; pathIdx++; const nextL=letraIndices[pathIdx];
          lastPoint=end;
          if(nextL!==prevL){ estado='pausa'; }
          else { estado='mueve'; moveFrom=[lastPoint[0], lastPoint[1]]; moveTo=[paths[pathIdx][0][0], paths[pathIdx][0][1]]; t=0; }
        }
      }
    }else if(estado==='pausa'){
      px=lastPoint[0]; py=lastPoint[1]; drawPlane(px,py,0, scaleForPlane);
      pausaFrames--; if(pausaFrames<=0){ pausaFrames=(isMobile?15:20); estado='mueve'; if(pathIdx<paths.length){ moveFrom=[lastPoint[0],lastPoint[1]]; moveTo=[paths[pathIdx][0][0],paths[pathIdx][0][1]];} t=0; }
      ultimaPosicionHumo = { x: -1, y: -1 };
    }else if(estado==='mueve'){
      const dx=moveTo[0]-moveFrom[0], dy=moveTo[1]-moveFrom[1], dist=Math.hypot(dx,dy);
      const speed=(isMobile?7.0:6.0);
      t += speed/dist;
      px = moveFrom[0] + (moveTo[0]-moveFrom[0])*t;
      py = moveFrom[1] + (moveTo[1]-moveFrom[1])*t;
      angle = getAngle(moveFrom[0],moveFrom[1],moveTo[0],moveTo[1]);
      drawPlane(px,py,angle, scaleForPlane);
      ultimaPosicionHumo = { x: -1, y: -1 };
      if(t>=1){ t=0; estado='dibuja'; }
    }
    requestAnimationFrame(animar);
  }
  animar();
}

// ===================== Control Remoto Instantáneo (vía API de GitHub) =====================
let _sitioPausado = false;

async function verificarEstadoSitio() {
  try {
    const res = await fetch('https://api.github.com/repos/PonchitoKa/happy-week-miss-ana/contents/estado.json?t=' + Date.now(), {
      cache: 'no-store'
    });
    if (!res.ok) return;
    const data = await res.json();
    const texto = atob(data.content.replace(/\s/g, ''));
    const estaPausado = texto.toLowerCase().includes('false');

    if (estaPausado && !_sitioPausado) {
      _sitioPausado = true;
      if (typeof audio !== 'undefined') {
        audio.pause();
        audio.currentTime = 0;
      }
      document.body.innerHTML = `
        <div style="margin:0;height:100vh;display:flex;justify-content:center;align-items:center;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;text-align:center;padding:20px;">
          <h2>Sitio pausado</h2>
        </div>
      `;
    } else if (!estaPausado && _sitioPausado) {
      window.location.reload();
    }
  } catch (e) {}
}

verificarEstadoSitio();
setInterval(verificarEstadoSitio, 3000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    verificarEstadoSitio();
  }
});