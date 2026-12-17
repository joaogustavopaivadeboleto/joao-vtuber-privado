/* Meu VTuber de Skin — MVP privado, código próprio.
 *
 * PRIVACIDADE: webcam, microfone e skin são processados 100% neste
 * navegador. As ÚNICAS chamadas de rede são os CDNs abaixo (bibliotecas
 * three.js / MediaPipe e os modelos de tracking). Nenhum frame, áudio ou
 * imagem da skin é enviado a qualquer servidor.
 *
 * Para uso 100% offline depois: baixe three.module.js, o pacote
 * @mediapipe/tasks-vision (vision_bundle.mjs + pasta wasm/) e os arquivos
 * .task dos modelos, coloque-os numa pasta local (ex.: ./libs/) e troque
 * as URLs das constantes abaixo pelos caminhos locais. Nada mais muda.
 */
const CDN = {
  three: "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  mediapipe: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs",
  mediapipeWasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
  modeloRosto: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  modeloPose: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
};

const params = new URLSearchParams(location.search);
const MODO_OBS = params.get("obs") === "1";

const $ = (id) => document.getElementById(id);
const palco = $("palco"), canvas = $("cena"), video = $("preview");
const statusEl = $("status");
const btnWebcam = $("btn-webcam"), btnCalibrar = $("btn-calibrar"), btnMic = $("btn-mic");
const chkEspelho = $("chk-espelho"), chkPreview = $("chk-preview");

function status(msg, erro = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("erro", erro);
  if (MODO_OBS) $("aviso-obs").hidden = !erro;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

let THREE;
try {
  THREE = await import(CDN.three);
} catch (e) {
  status("Não consegui carregar a biblioteca 3D (three.js) do CDN.\nVerifique a internet e recarregue a página.", true);
  throw e;
}

/* ------------------------------------------------------------------ cena */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0); // transparente: o fundo é CSS / OBS
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
camera.position.set(0, 1.5, 58);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x333344, 1.15));
const luz = new THREE.DirectionalLight(0xffffff, 1.1);
luz.position.set(18, 30, 40);
scene.add(luz);

function redimensionar() {
  const w = palco.clientWidth || innerWidth, h = palco.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener("resize", redimensionar);

/* ------------------------------------------------- skin padrão (por código)
   Desenhada pixel a pixel aqui: nenhum asset de terceiros. Layout 64×64. */
function criarSkinPadrao() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const x = c.getContext("2d");
  const R = (px, py, w, h, cor) => { x.fillStyle = cor; x.fillRect(px, py, w, h); };
  const PELE = "#c68863", PELE_SOMBRA = "#b57a56", CABELO = "#3a2a1c";
  const CAMISA = "#1f7a6d", CAMISA_ESCURA = "#14594f", CALCA = "#2b3a67", SAPATO = "#23232a";

  // rede (net) de cada caixa: preenche a região inteira da parte
  const rede = (u, v, w, h, d, cor) => R(u, v, 2 * (w + d), d + h, cor);
  rede(0, 0, 8, 8, 8, PELE);          // cabeça
  rede(16, 16, 8, 12, 4, CAMISA);     // tronco
  rede(40, 16, 4, 12, 4, PELE);       // braço direito
  rede(32, 48, 4, 12, 4, PELE);       // braço esquerdo
  rede(0, 16, 4, 12, 4, CALCA);       // perna direita
  rede(16, 48, 4, 12, 4, CALCA);      // perna esquerda

  // cabelo (base)
  R(8, 0, 8, 8, CABELO);              // topo
  R(24, 8, 8, 8, CABELO);             // atrás
  R(0, 8, 4, 4, CABELO); R(16, 8, 4, 4, CABELO);   // laterais
  R(8, 8, 8, 2, CABELO);              // franja na frente
  R(8, 10, 1, 3, CABELO); R(15, 10, 1, 3, CABELO); // costeletas
  // rosto (frente da cabeça: x 8–16, y 8–16)
  R(9, 11, 2, 1, CABELO); R(13, 11, 2, 1, CABELO); // sobrancelhas
  R(9, 12, 2, 1, "#ffffff"); R(13, 12, 2, 1, "#ffffff"); // olhos
  R(10, 12, 1, 1, "#2b2b3a"); R(13, 12, 1, 1, "#2b2b3a"); // pupilas
  R(11, 13, 2, 1, PELE_SOMBRA);       // nariz
  R(11, 14, 2, 1, "#7a4038");         // boca

  // tronco: gola, zíper e barra (frente x 20–28, y 20–32)
  R(20, 20, 8, 1, CAMISA_ESCURA); R(23, 20, 2, 12, CAMISA_ESCURA); R(20, 31, 8, 1, CAMISA_ESCURA);
  // mangas: topo + 4 linhas superiores dos braços
  R(40, 16, 16, 8, CAMISA); R(32, 48, 16, 8, CAMISA);
  // sapatos: 3 linhas inferiores das pernas
  R(0, 29, 16, 3, SAPATO); R(16, 61, 16, 3, SAPATO);

  // camada externa (overlay): cabelo volumoso + jaqueta aberta
  R(40, 0, 8, 8, CABELO);             // topo do chapéu/cabelo
  R(56, 8, 8, 8, CABELO);             // atrás
  R(32, 8, 4, 5, CABELO); R(48, 8, 4, 5, CABELO);  // laterais
  R(40, 8, 8, 3, CABELO);             // franja
  R(41, 11, 1, 1, CABELO); R(46, 11, 1, 1, CABELO);
  R(20, 36, 2, 12, CAMISA_ESCURA); R(26, 36, 2, 12, CAMISA_ESCURA); // jaqueta (frente)
  R(40, 40, 16, 2, CAMISA_ESCURA);    // punhos braço direito
  R(48, 60, 16, 2, CAMISA_ESCURA);    // punhos braço esquerdo
  return c;
}

/* ------------------------------------------- modelo voxel com UV de skin
   Layout clássico 64×64: cada parte é uma caixa (largura w, altura h,
   profundidade d) cuja rede começa em (u, v):
     topo (u+d, v) · base (u+d+w, v) · lado direito (u, v+d) ·
     frente (u+d, v+d) · lado esquerdo (u+d+w, v+d) · trás (u+2d+w, v+d)
   texH = 64 (moderna) ou 32 (legada); skins HD são múltiplas, então as
   coordenadas normalizadas são as mesmas. */
function caixa(w, h, d, u, v, texH, material) {
  const grupo = new THREE.Group();
  const faces = [
    // [largura, altura, retângulo na skin, posição, rotação]
    [w, h, [u + d, v + d, w, h], [0, 0, d / 2], [0, 0, 0]],                    // frente +Z
    [w, h, [u + 2 * d + w, v + d, w, h], [0, 0, -d / 2], [0, Math.PI, 0]],    // trás −Z
    [d, h, [u, v + d, d, h], [-w / 2, 0, 0], [0, -Math.PI / 2, 0]],           // lado direito −X
    [d, h, [u + d + w, v + d, d, h], [w / 2, 0, 0], [0, Math.PI / 2, 0]],     // lado esquerdo +X
    [w, d, [u + d, v, w, d], [0, h / 2, 0], [-Math.PI / 2, 0, 0]],            // topo +Y
    [w, d, [u + d + w, v, w, d], [0, -h / 2, 0], [Math.PI / 2, 0, 0]],        // base −Y
  ];
  for (const [fw, fh, [rx, ry, rw, rh], pos, rot] of faces) {
    const geo = new THREE.PlaneGeometry(fw, fh);
    const uv = geo.attributes.uv;
    const u0 = rx / 64, u1 = (rx + rw) / 64;
    const vTopo = 1 - ry / texH, vBase = 1 - (ry + rh) / texH;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), vBase + uv.getY(i) * (vTopo - vBase));
    }
    const malha = new THREE.Mesh(geo, material);
    malha.position.set(...pos);
    malha.rotation.set(...rot);
    grupo.add(malha);
  }
  return grupo;
}

let avatar = null, partes = null, texturaAtual = null, canvasSkinAtual = null;

function corAmostraSkin(px, py) {
  // cor de um pixel da skin (para as pálpebras combinarem com o rosto)
  try {
    const escala = canvasSkinAtual.width / 64;
    const d = canvasSkinAtual.getContext("2d")
      .getImageData(Math.floor(px * escala), Math.floor(py * escala), 1, 1).data;
    if (d[3] < 40) return "#c68863";
    return `rgb(${d[0]},${d[1]},${d[2]})`;
  } catch { return "#c68863"; }
}

function montarAvatar(canvasSkin, moderna) {
  if (avatar) {
    avatar.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    scene.remove(avatar);
  }
  if (texturaAtual) texturaAtual.dispose();
  canvasSkinAtual = canvasSkin;
  const texH = moderna ? 64 : 32;
  texturaAtual = new THREE.CanvasTexture(canvasSkin);
  texturaAtual.magFilter = THREE.NearestFilter;   // pixel art nítida
  texturaAtual.minFilter = THREE.NearestFilter;
  texturaAtual.generateMipmaps = false;
  texturaAtual.colorSpace = THREE.SRGBColorSpace;

  const matBase = new THREE.MeshLambertMaterial({ map: texturaAtual });
  const matOverlay = new THREE.MeshLambertMaterial({
    map: texturaAtual, transparent: true, alphaTest: 0.08,
  });
  const parte = (w, h, d, u, v, overlay = false) =>
    caixa(w, h, d, u, v, texH, overlay ? matOverlay : matBase);

  const interno = new THREE.Group();
  interno.position.y = -16; // modelo tem 32 unidades; centra na origem

  // tronco (y 12–24) + jaqueta
  const tronco = parte(8, 12, 4, 16, 16); tronco.position.y = 18; interno.add(tronco);
  if (moderna) {
    const jaqueta = parte(8.7, 12.7, 4.7, 16, 32, true);
    jaqueta.position.y = 18; interno.add(jaqueta);
  }

  // cabeça (pivô no pescoço, y 24) + camada externa
  const cabeca = new THREE.Group(); cabeca.position.y = 24;
  const cranio = parte(8, 8, 8, 0, 0); cranio.position.y = 4; cabeca.add(cranio);
  const cabelo = parte(8.7, 8.7, 8.7, 32, 0, true); cabelo.position.y = 4; cabeca.add(cabelo);

  // boca simples: plaquinha escura que abre (limitação assumida do MVP —
  // a skin não tem interior de boca; isto lê bem em tamanho de live)
  const boca = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1),
    new THREE.MeshBasicMaterial({ color: 0x571f2b }));
  boca.position.set(0, 1.7, 4.45); boca.visible = false; cabeca.add(boca);

  // pálpebras na cor da testa da skin
  const corPalpebra = corAmostraSkin(12, 10);
  const palpebras = [-2, 2].map((px) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 1.1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(corPalpebra) }));
    p.position.set(px, 3.6, 4.45); p.visible = false; cabeca.add(p);
    return p;
  });
  interno.add(cabeca);

  // braços (pivô no ombro, y 22). Direita do personagem = −X (de frente p/ câmera)
  function braco(lado) { // lado: -1 direita, +1 esquerda
    const g = new THREE.Group();
    g.position.set(6 * lado, 22, 0);
    const u = lado < 0 ? 40 : (moderna ? 32 : 40);
    const v = lado < 0 ? 16 : (moderna ? 48 : 16);
    const m = parte(4, 12, 4, u, v); m.position.y = -4; g.add(m);
    if (moderna) {
      const o = parte(4.7, 12.7, 4.7, lado < 0 ? 40 : 48, lado < 0 ? 32 : 48, true);
      o.position.y = -4; g.add(o);
    }
    g.rotation.z = lado * 0.06;
    interno.add(g);
    return g;
  }
  // pernas (pivô no quadril, y 12)
  function perna(lado) {
    const g = new THREE.Group();
    g.position.set(2 * lado, 12, 0);
    const u = lado < 0 ? 0 : (moderna ? 16 : 0);
    const v = lado < 0 ? 16 : (moderna ? 48 : 16);
    const m = parte(4, 12, 4, u, v); m.position.y = -6; g.add(m);
    if (moderna) {
      const o = parte(4.7, 12.7, 4.7, lado < 0 ? 0 : 0, lado < 0 ? 32 : 48, true);
      o.position.y = -6; g.add(o);
    }
    interno.add(g);
    return g;
  }

  partes = {
    cabeca, boca, palpebras,
    bracoDir: braco(-1), bracoEsq: braco(1),
    pernaDir: perna(-1), pernaEsq: perna(1),
  };
  avatar = new THREE.Group();
  avatar.add(interno);
  avatar.rotation.y = giroManual.y;
  avatar.rotation.x = giroManual.x;
  scene.add(avatar);
}

/* ---------------------------------------------------------- upload de skin */
$("upload-skin").addEventListener("change", async (ev) => {
  const arquivo = ev.target.files[0];
  if (!arquivo) return;
  try {
    const bmp = await createImageBitmap(arquivo);
    const c = document.createElement("canvas");
    c.width = bmp.width; c.height = bmp.height;
    c.getContext("2d").drawImage(bmp, 0, 0);
    const moderna = bmp.height >= bmp.width * 0.9;
    montarAvatar(c, moderna);
    const padrao = bmp.width % 64 === 0 && (moderna ? bmp.height === bmp.width : bmp.height === bmp.width / 2);
    status(`Skin carregada: ${bmp.width}×${bmp.height} (${moderna ? "moderna 64×64" : "legada 64×32"}).` +
      (padrao ? "" : "\nAviso: tamanho fora do padrão — o mapeamento pode ficar torto.") +
      "\nEla ficou só neste navegador; nada foi enviado.");
  } catch (e) {
    status("Não consegui ler essa imagem. Envie o PNG da skin (64×64, 64×32 ou HD múltipla de 64).", true);
  }
  ev.target.value = "";
});
$("skin-padrao").addEventListener("click", () => {
  montarAvatar(criarSkinPadrao(), true);
  status("Skin padrão de teste (desenhada por código) aplicada.");
});

/* ------------------------------------------------------- fundo / interface */
function definirFundo(nome) {
  document.body.dataset.fundo = nome;
  document.querySelectorAll("[data-fundo-btn]").forEach((b) =>
    b.classList.toggle("ativo", b.dataset.fundoBtn === nome));
}
document.querySelectorAll("[data-fundo-btn]").forEach((b) =>
  b.addEventListener("click", () => definirFundo(b.dataset.fundoBtn)));
if (["transparente", "verde", "escuro"].includes(params.get("fundo"))) definirFundo(params.get("fundo"));
if (params.get("espelho") === "0") chkEspelho.checked = false;
if (MODO_OBS) { document.body.classList.add("obs"); definirFundo("transparente"); }

chkEspelho.addEventListener("change", atualizarPreview);
chkPreview.addEventListener("change", atualizarPreview);
function atualizarPreview() {
  video.hidden = !(webcamLigada && chkPreview.checked && !MODO_OBS);
  video.classList.toggle("espelhado", chkEspelho.checked);
}

/* arrastar para girar + zoom */
const giroManual = { x: 0, y: 0 };
let arrastando = null;
canvas.addEventListener("pointerdown", (e) => { arrastando = { x: e.clientX, y: e.clientY }; });
addEventListener("pointerup", () => { arrastando = null; });
addEventListener("pointermove", (e) => {
  if (!arrastando || !avatar) return;
  giroManual.y += (e.clientX - arrastando.x) * 0.01;
  giroManual.x = clamp(giroManual.x + (e.clientY - arrastando.y) * 0.005, -0.5, 0.5);
  arrastando = { x: e.clientX, y: e.clientY };
  avatar.rotation.y = giroManual.y;
  avatar.rotation.x = giroManual.x;
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  camera.position.z = clamp(camera.position.z + Math.sign(e.deltaY) * 3, 34, 85);
}, { passive: false });

/* ------------------------------------------------------------- tracking */
let webcamLigada = false, carregando = false;
let faceLandmarker = null, poseLandmarker = null, streamVideo = null;
let ultimoTempoVideo = -1;

// valores crus mais recentes (para calibrar) e offsets de calibração
let cru = null;
let cal = { yaw: 0, pitch: 0, roll: 0, bracoDirZ: 0, bracoDirX: 0, bracoEsqZ: 0, bracoEsqX: 0 };
// alvo (para onde o avatar vai) e estado suavizado
const alvo = { yaw: 0, pitch: 0, roll: 0, bdZ: -0.06, bdX: 0, beZ: 0.06, beX: 0, boca: 0, piscada: 0 };
const atual = { ...alvo };
let rostoVistoEm = 0, poseVistaEm = 0;

async function criarLandmarker(mp, fileset, classe, modelo, opcoes) {
  for (const delegate of ["GPU", "CPU"]) {
    try {
      return await classe.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modelo, delegate },
        runningMode: "VIDEO",
        ...opcoes,
      });
    } catch { /* tenta o próximo delegate */ }
  }
  throw new Error("landmarker");
}

async function iniciarWebcam() {
  if (webcamLigada || carregando) return;
  carregando = true;
  btnWebcam.disabled = true;
  try {
    status("Pedindo acesso à webcam… (o vídeo fica só neste navegador)");
    streamVideo = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      audio: false,
    });
    video.srcObject = streamVideo;
    await video.play();

    if (!faceLandmarker) {
      status("Baixando modelos de tracking do CDN (só na primeira vez)…");
      const mp = await import(CDN.mediapipe);
      const fileset = await mp.FilesetResolver.forVisionTasks(CDN.mediapipeWasm);
      faceLandmarker = await criarLandmarker(mp, fileset, mp.FaceLandmarker, CDN.modeloRosto, {
        numFaces: 1, outputFaceBlendshapes: true,
      });
      try {
        poseLandmarker = await criarLandmarker(mp, fileset, mp.PoseLandmarker, CDN.modeloPose, {
          numPoses: 1,
        });
      } catch {
        poseLandmarker = null; // sem pose: braços ficam em idle, o resto funciona
      }
    }
    webcamLigada = true;
    btnWebcam.textContent = "⏹ Parar webcam";
    btnWebcam.classList.add("ligado");
    btnCalibrar.disabled = false;
    atualizarPreview();
    status(poseLandmarker
      ? "Webcam ligada: rosto, boca, piscada e braços acompanhando.\nOlhe para a câmera e clique em Calibrar para zerar a pose."
      : "Webcam ligada (rosto/boca/piscada). O tracking de braços não carregou — braços em movimento idle.");
  } catch (e) {
    streamVideo?.getTracks().forEach((t) => t.stop());
    streamVideo = null;
    const negada = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
    status(negada
      ? "Acesso à webcam negado ou bloqueado.\nWebcam só funciona em localhost ou HTTPS — abra pelo servidor local (veja o README) e permita a câmera."
      : "Não consegui iniciar a webcam/tracking. Confira a câmera, a internet (CDN dos modelos) e tente de novo.", true);
  } finally {
    carregando = false;
    btnWebcam.disabled = false;
  }
}

function pararWebcam() {
  streamVideo?.getTracks().forEach((t) => t.stop());
  streamVideo = null;
  video.srcObject = null;
  webcamLigada = false;
  btnWebcam.textContent = "▶ Iniciar webcam";
  btnWebcam.classList.remove("ligado");
  btnCalibrar.disabled = true;
  atualizarPreview();
  status("Webcam desligada. O avatar voltou ao movimento idle.");
}
btnWebcam.addEventListener("click", () => (webcamLigada ? pararWebcam() : iniciarWebcam()));
btnCalibrar.addEventListener("click", () => {
  if (!cru) { status("Ainda não vi seu rosto — chegue perto da câmera e tente de novo."); return; }
  cal = { ...cru };
  status("Calibrado. Essa pose agora é o “zero” do avatar.");
});

function processarRosto(resultado, agora) {
  const lm = resultado.faceLandmarks?.[0];
  if (!lm) return;
  rostoVistoEm = agora;
  const nariz = lm[1], testa = lm[10], queixo = lm[152];
  const bochechaA = lm[234], bochechaB = lm[454];
  const olhoA = lm[33], olhoB = lm[263];
  const larguraRosto = Math.max(Math.abs(bochechaB.x - bochechaA.x), 0.01);
  const yaw = clamp(((nariz.x - (bochechaA.x + bochechaB.x) / 2) / larguraRosto) * 1.7, -0.95, 0.95);
  const alturaRosto = Math.max(queixo.y - testa.y, 0.01);
  const pitch = clamp((((nariz.y - testa.y) / alturaRosto) - 0.55) * 1.5, -0.7, 0.7);
  const roll = Math.atan2(olhoB.y - olhoA.y, olhoB.x - olhoA.x);

  const shapes = {};
  for (const c of resultado.faceBlendshapes?.[0]?.categories ?? []) shapes[c.categoryName] = c.score;
  alvo.boca = Math.max(shapes.jawOpen ?? 0, nivelMic);
  alvo.piscada = Math.max(shapes.eyeBlinkLeft ?? 0, shapes.eyeBlinkRight ?? 0);

  cru = { ...(cru ?? cal), yaw, pitch, roll };
  alvo.yaw = clamp(yaw - cal.yaw, -1, 1);
  alvo.pitch = clamp(pitch - cal.pitch, -0.8, 0.8);
  alvo.roll = clamp(-(roll - cal.roll), -0.7, 0.7);
}

function anguloBraco(ombro, cotovelo) {
  if (!ombro || !cotovelo || (ombro.visibility ?? 1) < 0.5 || (cotovelo.visibility ?? 1) < 0.5) return null;
  const dx = cotovelo.x - ombro.x, dy = cotovelo.y - ombro.y;
  const z = Math.atan2(chkEspelho.checked ? dx : -dx, dy);       // abrir/fechar p/ os lados
  const x = clamp(-(ombro.z - cotovelo.z) * 2.4, -1.25, 0.6);   // levantar p/ frente
  return { z, x };
}

function processarPose(resultado, agora) {
  const lm = resultado.landmarks?.[0];
  if (!lm) return;
  // 11/13 = ombro/cotovelo esquerdos seus; 12/14 = direitos.
  // Espelho: seu braço direito move o braço direito do avatar (mesmo lado da tela).
  const seuDir = anguloBraco(lm[12], lm[14]);
  const seuEsq = anguloBraco(lm[11], lm[13]);
  const dir = chkEspelho.checked ? seuDir : seuEsq;
  const esq = chkEspelho.checked ? seuEsq : seuDir;
  if (!dir && !esq) return;
  poseVistaEm = agora;
  cru = {
    ...(cru ?? cal),
    bracoDirZ: dir?.z ?? cru?.bracoDirZ ?? 0, bracoDirX: dir?.x ?? cru?.bracoDirX ?? 0,
    bracoEsqZ: esq?.z ?? cru?.bracoEsqZ ?? 0, bracoEsqX: esq?.x ?? cru?.bracoEsqX ?? 0,
  };
  if (dir) { alvo.bdZ = clamp(dir.z - cal.bracoDirZ - 0.06, -2.6, 2.6); alvo.bdX = clamp(dir.x - cal.bracoDirX, -1.4, 0.8); }
  if (esq) { alvo.beZ = clamp(esq.z - cal.bracoEsqZ + 0.06, -2.6, 2.6); alvo.beX = clamp(esq.x - cal.bracoEsqX, -1.4, 0.8); }
}

/* ------------------------------------------------------------- microfone */
let streamMic = null, audioCtx = null, analisador = null, nivelMic = 0;
btnMic.addEventListener("click", async () => {
  if (streamMic) {
    streamMic.getTracks().forEach((t) => t.stop());
    streamMic = null; nivelMic = 0;
    await audioCtx?.close().catch(() => {});
    audioCtx = null; analisador = null;
    btnMic.textContent = "🎙 Microfone p/ boca: desligado";
    return;
  }
  try {
    streamMic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true }, video: false,
    });
    audioCtx = new AudioContext();
    analisador = audioCtx.createAnalyser();
    analisador.fftSize = 512;
    audioCtx.createMediaStreamSource(streamMic).connect(analisador);
    btnMic.textContent = "🎙 Microfone p/ boca: LIGADO (clique p/ desligar)";
    status("Microfone ligado só para medir o volume da boca — o áudio não é gravado nem enviado.");
  } catch {
    status("Não consegui acessar o microfone (permissão negada ou sem microfone). A boca continua pelo rosto.", true);
  }
});
const bufferMic = new Uint8Array(512);
function medirMic() {
  if (!analisador) { nivelMic = 0; return; }
  analisador.getByteTimeDomainData(bufferMic);
  let soma = 0;
  for (const v of bufferMic) { const d = (v - 128) / 128; soma += d * d; }
  const rms = Math.sqrt(soma / bufferMic.length);
  nivelMic = clamp((rms - 0.015) * 7, 0, 1);
}

/* ----------------------------------------------------------------- loop */
function animar(agoraMs) {
  requestAnimationFrame(animar);
  const t = agoraMs / 1000;
  medirMic();

  if (webcamLigada && faceLandmarker && video.readyState >= 2 && video.currentTime !== ultimoTempoVideo) {
    ultimoTempoVideo = video.currentTime;
    try { processarRosto(faceLandmarker.detectForVideo(video, agoraMs), agoraMs); } catch { /* frame pulado */ }
    if (poseLandmarker) {
      try { processarPose(poseLandmarker.detectForVideo(video, agoraMs), agoraMs); } catch { /* frame pulado */ }
    }
  }

  // sem rosto/pose recentes (ou webcam desligada): idle suave
  if (agoraMs - rostoVistoEm > 600) {
    alvo.yaw = Math.sin(t * 0.5) * 0.14;
    alvo.pitch = Math.sin(t * 0.8) * 0.05;
    alvo.roll = Math.sin(t * 0.4) * 0.04;
    alvo.boca = nivelMic;
    alvo.piscada = (t % 3.7) < 0.12 ? 1 : 0; // piscada idle ocasional
  }
  if (agoraMs - poseVistaEm > 600) {
    alvo.bdZ = -0.08 + Math.sin(t * 1.1) * 0.07;
    alvo.beZ = 0.08 - Math.sin(t * 1.1) * 0.07;
    alvo.bdX = Math.sin(t * 0.9) * 0.06;
    alvo.beX = -Math.sin(t * 0.9) * 0.06;
  }

  for (const k of Object.keys(atual)) {
    const rapidez = (k === "boca" || k === "piscada") ? 0.65 : 0.35;
    atual[k] = lerp(atual[k], alvo[k], rapidez);
  }

  if (partes) {
    partes.cabeca.rotation.set(atual.pitch, atual.yaw, atual.roll);
    partes.bracoDir.rotation.set(atual.bdX, 0, atual.bdZ);
    partes.bracoEsq.rotation.set(atual.beX, 0, atual.beZ);
    partes.pernaDir.rotation.x = Math.sin(t * 1.1) * 0.03;
    partes.pernaEsq.rotation.x = -Math.sin(t * 1.1) * 0.03;
    partes.boca.visible = atual.boca > 0.06;
    partes.boca.scale.y = 0.18 + atual.boca * 1.8;
    const piscando = atual.piscada > 0.42;
    partes.palpebras.forEach((p) => { p.visible = piscando; });
    if (avatar) avatar.position.y = Math.sin(t * 1.6) * 0.18; // respiração
  }
  renderer.render(scene, camera);
}

/* ----------------------------------------------------------------- início */
montarAvatar(criarSkinPadrao(), true);
redimensionar();
requestAnimationFrame(animar);
status(MODO_OBS
  ? "Modo OBS: tentando iniciar a webcam…"
  : "Pronto, com a skin padrão de teste.\nEnvie sua skin PNG e clique em Iniciar webcam.");
if (MODO_OBS) {
  iniciarWebcam().then(() => {
    if (!webcamLigada) {
      $("aviso-obs").hidden = false;
      addEventListener("click", () => iniciarWebcam(), { once: true });
    }
  });
}
