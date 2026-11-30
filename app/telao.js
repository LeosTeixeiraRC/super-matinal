/* =====================================================================
   TELÃO — motor de renderização (1536 x 512), morph e motion graphics
   ===================================================================== */
(function () {
  const Q = new URLSearchParams(location.search);
  const PREVIEW = Q.has("preview");          // miniatura dentro do painel
  const KIOSK = Q.has("kiosk");               // aberto pelo atalho em modo quiosque
  const PAPEL = PREVIEW ? "preview-" + (Q.get("preview") || "1") : "telao";
  const EASE = "cubic-bezier(.16,1,.3,1)";
  const $ = s => document.querySelector(s);

  let cfg = SMConfig.carregar();
  let atual = 0, preto = false, cfgHash = "", liberado = PREVIEW || KIOSK;
  let videoEl = null, contador = 0, passo = 0, crono = null, painelVisto = 0;
  let seq = 0;                                   // número da última navegação aplicada: mensagens mais antigas são ignoradas
  const novoSeq = () => (seq = Math.max(Date.now(), seq + 1));
  const palco = $("#palco"), cena = $("#cena");
  if (PREVIEW) document.body.classList.add("preview");
  try { if (!PREVIEW && localStorage.getItem("sm_leve") === "1") document.body.classList.add("leve"); } catch (e) {}

  /* ------------------------------------------------------- utilidades */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const fmt = (v, dec = 1) => Number(v).toFixed(dec).replace(".", ",");
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const hashOf = o => { const s = JSON.stringify(o); let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x + ":" + s.length; };

  const ICONES = {
    bola: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5l3.4 2.5-1.3 4h-4.2l-1.3-4z"/><path d="M12 7.5V2.6M15.4 10l4.5-1.6M14.1 14l2.9 3.8M9.9 14 7 17.8M8.6 10 4.1 8.4"/>',
    cartao: '<rect x="6" y="3" width="12" height="18" rx="2" transform="rotate(8 12 12)"/>',
    escudo: '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/>',
    pessoas: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    estrela: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    grade: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    dinheiro: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    casa: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    seta: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    alerta: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
    grafico: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    coracao: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    megafone: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a3 3 0 0 1 0 6"/><path d="M19 6a7 7 0 0 1 0 12"/>',
    trofeu: '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    medalha: '<circle cx="12" cy="15" r="5"/><path d="M8.5 11 6 3h4l2 5 2-5h4l-2.5 8"/><path d="m12 13 .8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2z"/>',
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    loja: '<path d="M3 9 5 4h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v9h14v-9"/><path d="M10 21v-5h4v5"/>',
    foguete: '<path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2"/><path d="M14 4c3-1 6-1 6-1s0 3-1 6l-6 6-5-5z"/><path d="M9 10 5 10l-2 3 5 1M14 15v4l-3 2-1-5"/><circle cx="15.5" cy="8.5" r="1.5"/>'
  };
  const icone = n => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[n] || ICONES.check}</svg>`;

  /* ------------------------------------------------------- motion */
  let ESTATICO = false;            // edição ao vivo: mostra o estado final sem animar
  const anims = [];
  /* v28 · desempenho: filtros "neutros" (blur(0), brightness(1)…) que ficavam presos no fim das animações
     obrigavam o navegador a recalcular a cena inteira a cada quadro. No fim, eles são retirados. */
  const FILTRO_NEUTRO = /^\s*(none|((blur\(0(px)?\)|brightness\(1\)|saturate\(1\)|contrast\(1\)|grayscale\(0\))\s*)+)\s*$/;
  function finalLimpo(last) {
    const o = {}; let sujo = false;
    for (const k in last) { if (k === "offset" || k === "easing" || k === "composite") continue; if (k === "filter" && FILTRO_NEUTRO.test(String(last[k]))) { sujo = true; continue; } o[k] = last[k]; }
    return sujo ? o : null;
  }
  function anim(el, kf, o) {
    if (!el) return;
    const last = kf[kf.length - 1], limpo = Array.isArray(kf) ? finalLimpo(last) : null;
    if (ESTATICO) { Object.assign(el.style, limpo || last); if (limpo) el.style.filter = ""; return; }
    const op = Object.assign({ fill: "both", easing: EASE }, o);
    const a = el.animate(kf, op);
    anims.push(a);
    if (limpo && (op.fill === "both" || op.fill === "forwards")) {
      a.finished.then(() => {
        try { a.commitStyles(); } catch (e) { Object.assign(el.style, limpo); }
        el.style.filter = ""; try { a.cancel(); } catch (e) {}
      }).catch(() => {});
    }
    return a;
  }
  /* pílula de vidro que se transforma em card (morph) */
  let NOMES_ANTES = new Set();
  function morph(el, d = 0, dur = 1250) {
    if (!el) return;
    const nm = getComputedStyle(el).viewTransitionName;
    anim(el, [
      { clipPath: "inset(47% 47% 47% 47% round 999px)", opacity: 0 },
      { clipPath: "inset(46% 5% 46% 5% round 999px)", opacity: 1, offset: .42 },
      { clipPath: "inset(0% 0% 0% 0% round 22px)", opacity: 1 }
    ], { delay: d, duration: dur, easing: "cubic-bezier(.65,0,.25,1)" });
  }
  /* revelação com desfoque */
  function surge(el, d = 0, dur = 900, dy = 16) {
    anim(el, [{ opacity: 0, transform: `translateY(${dy}px)`, filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: d, duration: dur });
  }
  function linhas(el, d = 0) {   // título: cada linha sobe por trás de uma máscara
    el.querySelectorAll(".ln>span").forEach((s, i) =>
      anim(s, [{ transform: "translateY(.45em)", opacity: 0, filter: "blur(6px)" }, { transform: "none", opacity: 1, filter: "blur(0px)" }], { delay: d + i * 140, duration: 1100 }));
  }
  function conta(el, alvo, { dec = 0, suf = "", d = 0, dur = 1600 } = {}) {
    const fin = fmt(alvo, dec) + (suf ? `<small>${esc(suf)}</small>` : "");
    if (ESTATICO) { el.innerHTML = fin; return; }
    el.innerHTML = fmt(0, dec) + (suf ? `<small>${esc(suf)}</small>` : "");
    const meu = contador;
    setTimeout(() => {
      const t0 = performance.now();
      (function passo(t) {
        if (meu !== contador) return;
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        el.innerHTML = fmt(alvo * e, dec) + (suf ? `<small>${esc(suf)}</small>` : "");
        if (p < 1) requestAnimationFrame(passo);
      })(t0);
    }, d);
  }
  function cresce(el, prop, valor, d = 0, dur = 1500) {
    anim(el, [{ [prop]: "0%" }, { [prop]: valor }], { delay: d, duration: dur, easing: "cubic-bezier(.22,.9,.24,1)" });
  }

  /* ------------------------------------------------------- blocos comuns */
  function titulo(txt) {
    const linhasTxt = String(txt || "").split("\n");
    return `<div class="tit">${linhasTxt.map(l => `<span class="ln"><span>${md(l)}</span></span>`).join("")}</div>`;
  }
  function cabecalho(d, extraCls = "") {
    const c = h("div", "cab " + extraCls);
    c.innerHTML = `${d.sobretitulo ? `<div class="kick" style="view-transition-name:sm-kick">${esc(d.sobretitulo)}</div>` : ""}
      ${titulo(d.titulo)}${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}`;
    return c;
  }
  function animaCab(c, d = 150) {
    surge(c.querySelector(".kick"), d, 800, 10);
    linhas(c.querySelector(".tit"), d + 120);
    surge(c.querySelector(".txt"), d + 520, 1000, 10);
  }

  /* =================================================== RENDERIZADORES */
  const R = {};

  R.video = (s, el) => {
    const d = s.dados;
    el.classList.add("t-video");
    if (PREVIEW) {
      el.innerHTML = `<img src="${esc(d.poster || "")}" style="object-fit:${d.ajuste === "contain" ? "contain" : "cover"};object-position:50% ${d.posicao_vertical == null ? 50 : +d.posicao_vertical}%"><div class="rot">▶ VÍDEO · ${esc(s.nome || "")}</div>`;
      return;
    }
    const v = h("video");
    v.src = d.arquivo; v.playsInline = true; v.preload = "auto"; v.loop = d.ao_terminar === "repetir";
    v.style.objectFit = d.ajuste === "contain" ? "contain" : "cover";
    v.style.objectPosition = `50% ${d.posicao_vertical == null ? 50 : +d.posicao_vertical}%`;
    v.volume = Math.max(0, Math.min(1, d.volume == null ? 1 : +d.volume));
    v.addEventListener("ended", () => { if (d.ao_terminar === "avancar") navegar(+1); });
    el.appendChild(v);
    videoEl = v;
    if (d.sincronizar_trilha) {                     // a música do slide acompanha o vídeo quadro a quadro
      v.muted = true;
      const meu = contador; let n = 0;
      const acerta = (lim = .05) => { const a = trilhaEl; if (meu !== contador || !v.isConnected || v.paused || v.ended || n > 6) return; if (a && a._arq === s.audio && !a.paused && Math.abs(a.currentTime - ((+s.audio_inicio || 0) + v.currentTime)) > lim) try { a.currentTime = (+s.audio_inicio || 0) + v.currentTime + .03; n++; } catch (e) {} };
      v.addEventListener("playing", () => { acerta(); setTimeout(acerta, 300); setTimeout(acerta, 900); });
      v.addEventListener("timeupdate", () => acerta(.045));
      if (liberado) { v.play().catch(() => {}); }
      return;
    }
    if (liberado) tocar(v);
  };
  function tocar(v) {
    v.muted = false;
    const p = v.play();
    if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); mostrarPortao(true); });
  }

  /* -------- IMPACTO: chamadas, capas de tema e frases de efeito (sem caixa) -------- */
  function letras(txt) {          // separa em palavras > letras, preservando **destaque**
    const partes = String(txt || "").split(/(\*\*.+?\*\*)/g).filter(Boolean);
    return partes.map(p => {
      const forte = /^\*\*.+\*\*$/.test(p);
      const t = forte ? p.slice(2, -2) : p;
      const html = t.split("\n").map(linha => linha.split(/(\s+)/).map(w => /^\s+$/.test(w) ? " " :
        `<span class="w">${[...w].map(ch => `<span class="l">${esc(ch)}</span>`).join("")}</span>`).join("")).join("<br>");
      return forte ? `<b>${html}</b>` : html;
    }).join("");
  }
  /* v28 · desempenho: a foto de fundo do "impacto" recebe o tom sépia e a máscara uma vez só (num canvas);
     antes eram filtro + mistura "screen" + máscara recalculados a cada quadro sobre o vídeo de fundo */
  const CACHE_FOTO = new Map();
  function fotoTratada(src, posY, alvo) {            // desenha no canvas "alvo" (em file:// o canvas não pode virar arquivo)
    let pr = CACHE_FOTO.get(src);
    if (!pr) { pr = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); CACHE_FOTO.set(src, pr); }
    return pr.then(im => {
      if (!im || !alvo) return false;
      try {
        const W = 1597, H = 532, cv = alvo; cv.width = W; cv.height = H;
        const c = cv.getContext("2d"), k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
        const w = im.naturalWidth * k, hh = im.naturalHeight * k;
        c.filter = "grayscale(1) sepia(.55) brightness(1.15) contrast(1.05)";
        c.drawImage(im, (W - w) / 2, (H - hh) * (posY / 100), w, hh);
        c.filter = "none"; c.globalCompositeOperation = "destination-in";
        c.save(); c.translate(W / 2, H / 2); c.scale(1.2 * W / (1.1 * H), 1);
        const r = 1.1 * H, g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(.45, "rgba(0,0,0,1)"); g.addColorStop(.92, "rgba(0,0,0,0)");
        c.fillStyle = g; c.fillRect(-W, -H, 2 * W, 2 * H); c.restore();
        return true;
      } catch (e) { return false; }
    });
  }
  R.impacto = (s, el) => {
    const d = s.dados;
    el.classList.add("t-impacto");
    if (d.caixa_alta !== false) el.classList.add("caixa");
    if (d.alinhar === "topo") el.classList.add("topo");
    if (d.paragrafo) el.classList.add("com-par");
    const L = letras(d.titulo);
    const op = d.foto_opacidade == null ? .2 : +d.foto_opacidade;
    el.innerHTML = `${d.foto ? `<div class="foto-fundo" style="background-image:url('${esc(d.foto)}');background-position:50% ${d.foto_posicao == null ? 45 : +d.foto_posicao}%;--op:${op}"></div>` : ""}<span class="risco"></span>
      ${d.sobretitulo ? `<div class="sobre" style="view-transition-name:sm-kick">${esc(d.sobretitulo)}</div>` : ""}
      <div class="grande"><div class="base">${L}</div><span class="poeira"></span></div>
      ${d.subtitulo ? `<div class="sub">${md(d.subtitulo)}</div>` : ""}
      ${d.paragrafo ? `<p class="par">${md(d.paragrafo)}</p>` : ""}
      ${d.logos !== false ? `<div class="logos"><img class="sm" src="app/logo_super_matinal_branco.png" alt="Super Matinal"><i></i><img src="app/logo_rede_confianca_branco.png" alt="Rede Confiança"></div>` : ""}`;
    $("#veu").classList.add("centro");
    if (d.foto) { const ff = el.querySelector(".foto-fundo"), cv = document.createElement("canvas");
      fotoTratada(d.foto, d.foto_posicao == null ? 45 : +d.foto_posicao, cv).then(ok => { if (ok && ff) { ff.appendChild(cv); ff.style.backgroundImage = "none"; ff.classList.add("pronta"); } }); }
    // ajusta o tamanho do título para caber em até 2 linhas na largura do telão
    const g = el.querySelector(".grande"), divs = g.querySelectorAll(":scope>div");
    let fs = +d.tamanho || 96;
    const caber = () => { divs.forEach(x => x.style.fontSize = fs + "px"); };
    caber();
    const maxLinhas = +d.max_linhas || 2;
    const altMax = d.paragrafo ? 200 : (d.subtitulo ? 250 : 320);
    while (fs > 30 && (g.scrollWidth > 1380 || g.offsetHeight > fs * 1.04 * maxLinhas + 8 || g.offsetHeight > altMax)) { fs -= 2; caber(); }
    return () => {
      const ff = el.querySelector(".foto-fundo");
      if (ff) anim(ff, [{ opacity: 0, transform: "scale(1.1)" }, { opacity: op, transform: "scale(1)" }], { delay: 0, duration: 9000, easing: "cubic-bezier(.2,.6,.3,1)" });
      anim(el.querySelector(".par"), [{ opacity: 0, transform: "translateY(14px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { delay: 1500, duration: 1400 });
      const base = g.querySelector(".base"), ls = base.querySelectorAll(".l");
      anim(el.querySelector(".risco"), [{ opacity: 0, transform: "scaleX(0)" }, { opacity: 1, transform: "scaleX(.35)", offset: .35 }, { opacity: 0, transform: "scaleX(1)" }], { delay: 0, duration: 1100 });
      surge(el.querySelector(".sobre"), 250, 900, 0);
      anim(base, [{ transform: "scale(1.04)" }, { transform: "none" }], { delay: 350, duration: 1600 });
      ls.forEach((l, i) => anim(l, [{ opacity: 0, transform: "translateY(.22em)", filter: "blur(5px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
        { delay: 350 + i * Math.min(40, 900 / Math.max(1, ls.length)), duration: 700 }));
      // brilhos dourados sutis passando pelo texto
      const pos = [[8, 18], [31, 82], [57, 12], [79, 76], [94, 30]];
      pos.forEach(([x, y], k) => {
        const f = h("span", "faisca", "<i></i>"); f.style.left = x + "%"; f.style.top = y + "%"; g.appendChild(f);
        anim(f, [{ opacity: 0, transform: "scale(.2) rotate(0deg)" }, { opacity: .95, transform: "scale(1) rotate(45deg)", offset: .45 }, { opacity: 0, transform: "scale(.3) rotate(90deg)" }],
          { delay: 1700 + k * 420, duration: 1500, easing: "ease-in-out", fill: "both" });
      });
      anim(g.querySelector(".poeira"), [{ opacity: 0, transform: "translateX(-55%) scaleX(.15)" }, { opacity: .9, transform: "translateX(0) scaleX(.35)", offset: .5 }, { opacity: 0, transform: "translateX(55%) scaleX(.15)" }],
        { delay: 1500, duration: 2200, easing: "cubic-bezier(.45,.05,.3,1)" });
      anim(el.querySelector(".sub"), [{ opacity: 0, filter: "blur(10px)", letterSpacing: ".2em" }, { opacity: 1, filter: "blur(0)", letterSpacing: ".01em" }], { delay: 1100, duration: 1300 });
      surge(el.querySelector(".logos"), 1700, 1000, 8);
    };
  };
  R.abertura = (s, el) => { s = Object.assign({}, s, { dados: Object.assign({ subtitulo: s.dados.texto, logos: false }, s.dados) }); return R.impacto(s, el); };

  R.numeros = (s, el) => {
    const d = s.dados;
    el.classList.add("t-numeros");
    el.appendChild(cabecalho(d));
    const g = h("div", "cards");
    const itens = (d.itens || []).slice(0, 4);
    g.style.gridTemplateColumns = `repeat(${Math.max(1, itens.length)},1fr)`;
    itens.forEach((it, i) => {
      const c = h("div", "card vidro", `<span class="brilho" style="--d:${1.6 + i * .15}s"></span><span class="ic">${icone(it.icone || ["pessoas","grafico","check","coracao"][i % 4])}</span><div class="num"></div>
        <div class="rot">${esc(it.rotulo)}</div><div class="nota">${esc(it.nota)}</div><div class="linha"><i></i></div>`);
      c.style.viewTransitionName = "sm-card-" + i;
      g.appendChild(c);
    });
    el.appendChild(g);
    return () => {
      animaCab(el.querySelector(".cab"));
      g.querySelectorAll(".card").forEach((c, i) => {
        const it = itens[i];
        morph(c, 300 + i * 160, 1200);
        conta(c.querySelector(".num"), +it.v, { dec: +it.dec || 0, suf: it.suf || "", d: 800 + i * 160 });
        anim(c.querySelector(".ic"), [{ transform: "scale(0) rotate(-40deg)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { delay: 750 + i * 160, duration: 800 });
        surge(c.querySelector(".rot"), 1000 + i * 160, 800, 8);
        surge(c.querySelector(".nota"), 1150 + i * 160, 800, 8);
        const pct = it.suf && it.suf.trim() === "%" ? Math.min(100, +it.v) : 100;
        cresce(c.querySelector(".linha i"), "width", pct + "%", 1100 + i * 160, 1600);
      });
    };
  };

  R.distribuicao = (s, el) => {
    const d = s.dados;
    el.classList.add("t-distribuicao");
    el.appendChild(cabecalho(d));
    const f = +d.favoravel, n = +d.neutro, ds = +d.desfavoravel;
    const C = 2 * Math.PI * 100;
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:2.2s"></span>
      <div class="rosca"><svg viewBox="-120 -120 240 240">
        <circle r="100" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="22"/>
        <circle class="arc-d" r="100" fill="none" stroke="var(--crit)" stroke-width="22" stroke-dasharray="${C}" stroke-dashoffset="${C}" opacity=".85"/>
        <circle class="arc-n" r="100" fill="none" stroke="#6B4A33" stroke-width="22" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
        <circle class="arc-f" r="100" fill="none" stroke="url(#gF)" stroke-width="22" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="filter:drop-shadow(0 0 10px rgba(226,165,68,.8))"/>
        <defs><linearGradient id="gF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EDCA83"/><stop offset=".5" stop-color="#E2A544"/><stop offset="1" stop-color="#975626"/></linearGradient></defs>
      </svg><div class="centro"><div class="num"></div><div class="lb">Favoráveis</div></div></div>
      <div class="dist">
        <div class="pilha"><i style="background:linear-gradient(90deg,var(--violet-deep),var(--violet-hot));box-shadow:0 0 18px rgba(226,165,68,.6)"></i><i style="background:#6B4A33"></i><i style="background:var(--crit);opacity:.85"></i></div>
        <div class="linha"><span class="pt" style="background:var(--violet-hot);box-shadow:0 0 10px var(--violet-hot)"></span><span class="nm">Favorável<span>notas 4 e 5</span></span><span class="v"></span></div>
        <div class="linha"><span class="pt" style="background:#6B4A33"></span><span class="nm">Neutro<span>nota 3</span></span><span class="v"></span></div>
        <div class="linha"><span class="pt" style="background:var(--crit)"></span><span class="nm">Desfavorável<span>notas 1 e 2</span></span><span class="v"></span></div>
        ${d.escala ? `<div class="escala">${esc(d.escala)}</div>` : ""}
      </div>`);
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      const seg = (cls, ini, val, dl) => {
        const c = p.querySelector(cls);
        if (ESTATICO) { c.style.strokeDashoffset = C * (1 - val / 100); c.style.transform = `rotate(${ini * 3.6}deg)`; return; }
        c.style.transform = `rotate(${ini * 3.6}deg)`;
        anim(c, [{ strokeDashoffset: C }, { strokeDashoffset: C * (1 - val / 100) }], { delay: dl, duration: 1700, easing: "cubic-bezier(.22,.9,.24,1)" });
      };
      seg(".arc-f", 0, f, 900); seg(".arc-n", f, n, 1500); seg(".arc-d", f + n, ds, 1800);
      conta(p.querySelector(".rosca .num"), f, { dec: 1, suf: "%", d: 900, dur: 1700 });
      const is = p.querySelectorAll(".pilha i");
      [f, n, ds].forEach((v, i) => cresce(is[i], "width", v + "%", 1000 + i * 350, 1300));
      const vs = p.querySelectorAll(".linha .v");
      [f, n, ds].forEach((v, i) => { surge(vs[i].parentNode, 1100 + i * 200, 800, 8); conta(vs[i], v, { dec: 1, suf: "%", d: 1100 + i * 200, dur: 1400 }); });
      surge(p.querySelector(".escala"), 1900, 800, 6);
    };
  };

  R.colunas = (s, el) => {
    const d = s.dados;
    el.classList.add("t-colunas");
    el.appendChild(cabecalho(d));
    const itens = d.itens || [];
    const min = d.min != null ? +d.min : 50, max = d.max != null ? +d.max : 100;
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:2.4s"></span><div class="colgraf"></div>`);
    const g = p.querySelector(".colgraf");
    [min, (min + max) / 2, max].forEach(v => {
      const l = h("div", "grade", `<span>${Math.round(v)}%</span>`);
      l.style.bottom = ((v - min) / (max - min) * 100) + "%"; g.appendChild(l);
    });
    const cols = h("div", "cols"), rots = h("div", "rots");
    itens.forEach(it => {
      const pct = Math.max(3, (Math.min(max, +it.v) - min) / (max - min) * 100);
      const c = h("div", "col", `<div class="barra"></div><div class="val"></div>`);
      c.dataset.pct = pct; c.dataset.v = it.v;
      cols.appendChild(c);
      rots.appendChild(h("div", "", esc(it.nome)));
    });
    g.appendChild(cols); g.appendChild(rots);
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      cols.querySelectorAll(".col").forEach((c, i) => {
        const pct = +c.dataset.pct, dl = 900 + i * 130;
        cresce(c.querySelector(".barra"), "height", pct + "%", dl, 1500);
        const v = c.querySelector(".val");
        anim(v, [{ bottom: "0%", opacity: 0 }, { bottom: `calc(${pct}% + 10px)`, opacity: 1 }], { delay: dl, duration: 1500, easing: "cubic-bezier(.22,.9,.24,1)" });
        conta(v, +c.dataset.v, { dec: 1, suf: "%", d: dl, dur: 1500 });
        surge(rots.children[i], dl + 200, 700, 6);
      });
    };
  };

  R.aneis = (s, el) => {
    const d = s.dados;
    el.classList.add("t-aneis");
    el.appendChild(cabecalho(d));
    const itens = (d.itens || []).slice(0, 6);
    const C = 2 * Math.PI * 62;
    const g = h("div", "linha-cards");
    g.style.gridTemplateColumns = `repeat(${Math.max(1, itens.length)},1fr)`;
    itens.forEach((it, i) => {
      g.appendChild(h("div", "card vidro", `<span class="brilho" style="--d:${1.8 + i * .12}s"></span>
        <div class="anel-g"><svg viewBox="-75 -75 150 150">
          <circle r="62" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="11"/>
          <circle class="a" r="62" fill="none" stroke="url(#gA${i})" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="filter:drop-shadow(0 0 8px rgba(226,165,68,.85))"/>
          <defs><linearGradient id="gA${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1D2"/><stop offset=".45" stop-color="#E2A544"/><stop offset="1" stop-color="#975626"/></linearGradient></defs>
        </svg><div class="c"><div class="num"></div></div></div><div class="nm">${esc(it.nome)}</div>`));
    });
    el.appendChild(g);
    return () => {
      animaCab(el.querySelector(".cab"), 100);
      g.querySelectorAll(".card").forEach((c, i) => {
        const v = +itens[i].v, dl = 500 + i * 140;
        morph(c, dl, 1100);
        anim(c.querySelector(".a"), [{ strokeDashoffset: C }, { strokeDashoffset: C * (1 - v / 100) }], { delay: dl + 400, duration: 1700, easing: "cubic-bezier(.22,.9,.24,1)" });
        conta(c.querySelector(".num"), v, { dec: 1, suf: "%", d: dl + 400, dur: 1700 });
        surge(c.querySelector(".nm"), dl + 600, 800, 8);
      });
    };
  };

  R.temas = (s, el) => {
    const d = s.dados;
    el.classList.add("t-temas");
    if (d.cor === "alerta") el.classList.add("alerta");
    el.appendChild(cabecalho(d));
    const itens = d.itens || [];
    const max = d.max ? +d.max : Math.max(1, ...itens.map(i => +i.v)) * 1.06;
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:2.2s"></span>`);
    itens.forEach(it => {
      p.appendChild(h("div", "hb", `<span class="nm">${esc(it.nome)}</span><span class="tr"><i></i></span><span class="v"></span>`));
    });
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      p.querySelectorAll(".hb").forEach((r, i) => {
        const v = +itens[i].v, dl = 900 + i * 140;
        surge(r.querySelector(".nm"), dl, 700, 6);
        cresce(r.querySelector(".tr i"), "width", (v / max * 100) + "%", dl, 1400);
        const ve = r.querySelector(".v");
        conta(ve, v, { dec: 0, d: dl, dur: 1400 });
        if (!ESTATICO) setTimeout(() => ve.insertAdjacentHTML("beforeend", `<small>${esc(d.unidade || "")}</small>`), dl + 1450);
        else ve.insertAdjacentHTML("beforeend", `<small>${esc(d.unidade || "")}</small>`);
      });
    };
  };

  R.barras = (s, el) => {
    const d = s.dados;
    el.classList.add("t-barras");
    if (d.cor === "alerta") el.classList.add("alerta");
    el.appendChild(cabecalho(d));
    const itens = d.itens || [];
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:2.2s"></span>`);
    itens.forEach(it => p.appendChild(h("div", "bb", `<span class="nm">${esc(it.nome)}</span><span class="v"></span><span class="tr"><i></i></span>`)));
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      p.querySelectorAll(".bb").forEach((r, i) => {
        const v = +itens[i].v, dl = 900 + i * 160;
        surge(r.querySelector(".nm"), dl, 700, 6);
        cresce(r.querySelector(".tr i"), "width", Math.min(100, v) + "%", dl, 1500);
        conta(r.querySelector(".v"), v, { dec: 1, suf: "%", d: dl, dur: 1500 });
      });
    };
  };

  R.cards = (s, el) => {
    const d = s.dados;
    el.classList.add("t-cards");
    el.appendChild(cabecalho(d));
    const itens = (d.itens || []).slice(0, 4);
    const g = h("div", "linha-cards");
    g.style.gridTemplateColumns = `repeat(${Math.max(1, itens.length)},1fr)`;
    itens.forEach((it, i) => {
      const c = h("div", "notif vidro", `<span class="brilho" style="--d:${1.9 + i * .15}s"></span>
        <div class="topo"><span class="ic">${icone(it.icone)}</span>${it.destaque ? `<span class="chip">${esc(it.destaque)}</span>` : ""}</div>
        <h3>${esc(it.titulo)}</h3><p>${md(it.texto)}</p>`);
      c.style.viewTransitionName = "sm-card-" + i;
      g.appendChild(c);
    });
    el.appendChild(g);
    return () => {
      animaCab(el.querySelector(".cab"), 100);
      g.querySelectorAll(".notif").forEach((c, i) => {
        const dl = 450 + i * 200;
        morph(c, dl, 1200);
        anim(c.querySelector(".ic"), [{ transform: "scale(0) rotate(-40deg)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { delay: dl + 450, duration: 800 });
        surge(c.querySelector(".chip"), dl + 650, 700, 0);
        surge(c.querySelector("h3"), dl + 700, 800, 10);
        surge(c.querySelector("p"), dl + 850, 800, 10);
      });
    };
  };

  R.linha = (s, el) => {
    const d = s.dados;
    el.classList.add("t-linha");
    el.appendChild(cabecalho(d));
    el.appendChild(h("div", "leg", `<span><i style="background:#8A7A68;opacity:.8"></i>${esc(d.serieA || "")}</span><span><i style="background:linear-gradient(90deg,var(--violet-hot),var(--lilac));box-shadow:0 0 10px var(--violet-hot)"></i>${esc(d.serieB || "")}</span>`));
    const itens = d.itens || [];
    const W = 1388, H = 322, P = { l: 96, r: 64, t: 30, b: 58 };
    const min = d.min != null ? +d.min : 30, max = d.max != null ? +d.max : 100;
    const X = i => P.l + (itens.length < 2 ? 0 : i / (itens.length - 1)) * (W - P.l - P.r);
    const Y = v => H - P.b - ((v - min) / (max - min)) * (H - P.t - P.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><defs>
      <linearGradient id="gL" x1="0" x2="1"><stop offset="0" stop-color="#B97A33"/><stop offset=".5" stop-color="#E2A544"/><stop offset="1" stop-color="#EDCA83"/></linearGradient>
      <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(226,165,68,.38)"/><stop offset="1" stop-color="rgba(226,165,68,0)"/></linearGradient></defs>`;
    [min, min + (max - min) / 2, max].forEach(v => {
      svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.08)"/><text x="${P.l - 44}" y="${Y(v) + 5}" fill="#A89379" font-size="14" font-family="Inter" font-weight="600" text-anchor="end">${Math.round(v)}%</text>`;
    });
    itens.forEach((it, i) => svg += `<text class="cat" x="${X(i)}" y="${H - (i % 2 ? 6 : 26)}" fill="#D9C9B3" font-size="14.5" font-family="Montserrat" font-weight="600" text-anchor="middle">${esc(it.nome)}</text>`);
    const path = k => "M" + itens.map((it, i) => `${X(i).toFixed(1)},${Y(+it[k]).toFixed(1)}`).join(" L");
    const area = itens.length ? path("b") + ` L${X(itens.length - 1)},${H - P.b} L${X(0)},${H - P.b} Z` : "";
    svg += `<path class="area" d="${area}" fill="url(#gArea)" opacity="0"/>`;
    svg += `<path class="la" d="${path("a")}" fill="none" stroke="#8A7A68" stroke-width="2.5" stroke-dasharray="7 7" opacity="0"/>`;
    svg += `<path class="lb" d="${path("b")}" fill="none" stroke="url(#gL)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 8px rgba(226,165,68,.85))"/>`;
    itens.forEach((it, i) => {
      svg += `<circle class="pa" cx="${X(i)}" cy="${Y(+it.a)}" r="4.5" fill="#8A7A68" opacity="0"/>`;
      svg += `<g class="pb" opacity="0"><circle cx="${X(i)}" cy="${Y(+it.b)}" r="7" fill="#fff" stroke="#E2A544" stroke-width="3"/>
        <text x="${X(i)}" y="${Y(+it.b) - 15}" fill="#fff" font-size="14" font-family="Inter" font-weight="800" text-anchor="middle">${fmt(+it.b, 1)}</text></g>`;
    });
    svg += "</svg>";
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:3s"></span>` + svg);
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"), 100);
      surge(el.querySelector(".leg"), 600, 800, 8);
      morph(p, 200, 1300);
      const lb = p.querySelector(".lb"), L = lb.getTotalLength ? lb.getTotalLength() : 3000;
      lb.style.strokeDasharray = L;
      anim(lb, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { delay: 1000, duration: 2400, easing: "cubic-bezier(.45,.05,.25,1)" });
      anim(p.querySelector(".la"), [{ opacity: 0 }, { opacity: .85 }], { delay: 900, duration: 1000 });
      anim(p.querySelector(".area"), [{ opacity: 0 }, { opacity: 1 }], { delay: 2400, duration: 1400 });
      p.querySelectorAll(".pa").forEach((c, i) => anim(c, [{ opacity: 0 }, { opacity: .9 }], { delay: 900 + i * 60, duration: 500 }));
      p.querySelectorAll(".pb").forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { delay: 1100 + i * (2200 / Math.max(1, itens.length)), duration: 600 }));
    };
  };

  R.halteres = (s, el) => {
    const d = s.dados;
    el.classList.add("t-halteres");
    el.appendChild(cabecalho(d));
    const itens = d.itens || [];
    const min = d.min != null ? +d.min : 30, max = d.max != null ? +d.max : 100;
    const X = v => ((v - min) / (max - min) * 100);
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:2.6s"></span>`);
    itens.forEach(it => {
      const a = +it.a, b = +it.b;
      p.appendChild(h("div", "hl", `<span class="nm">${esc(it.nome)}</span>
        <span class="tr"><span class="base"></span><span class="liga" style="left:${X(Math.min(a, b))}%;width:0"></span>
          <span class="pa" style="left:${X(a)}%"></span><span class="pb" style="left:${X(a)}%"></span>
          <span class="ta" style="left:${X(a)}%">${fmt(a)}%</span><span class="tb" style="left:${X(b)}%">${fmt(b)}%</span></span>
        <span class="v"></span>`));
    });
    p.appendChild(h("div", "eixo", `<span></span><span class="e">${[min, min + (max - min) / 2, max].map(v => `<span>${Math.round(v)}%</span>`).join("")}</span><span></span>`));
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      p.querySelectorAll(".hl").forEach((r, i) => {
        const a = +itens[i].a, b = +itens[i].b, dl = 900 + i * 170;
        surge(r.querySelector(".nm"), dl, 700, 6);
        surge(r.querySelector(".pa"), dl, 500, 0);
        surge(r.querySelector(".ta"), dl, 500, 0);
        anim(r.querySelector(".pb"), [{ left: X(a) + "%" }, { left: X(b) + "%" }], { delay: dl + 250, duration: 1400, easing: "cubic-bezier(.22,.9,.24,1)" });
        anim(r.querySelector(".liga"), [{ width: "0%" }, { width: Math.abs(X(b) - X(a)) + "%" }], { delay: dl + 250, duration: 1400, easing: "cubic-bezier(.22,.9,.24,1)" });
        surge(r.querySelector(".tb"), dl + 1300, 600, 0);
        const v = r.querySelector(".v");
        conta(v, b - a, { dec: 1, suf: " pp", d: dl + 250, dur: 1400 });
        if (b < a) v.classList.add("neg");
        if (ESTATICO) v.insertAdjacentHTML("afterbegin", b >= a ? "+" : "");
        else setTimeout(() => v.insertAdjacentHTML("afterbegin", b >= a ? "+" : ""), dl + 1700);
      });
      surge(p.querySelector(".eixo"), 1600, 700, 0);
    };
  };

  R.vendas = (s, el) => {
    const d = s.dados;
    el.classList.add("t-vendas");
    el.appendChild(cabecalho(d));
    const prods = String(d.produtos || "").split(";").map(x => x.trim()).filter(Boolean);
    const g = h("div", "duo");
    g.innerHTML = `<div class="acel mais vidro"><span class="brilho" style="--d:2s"></span><div class="tag">Acelerador 1</div><h3>${esc(d.a1_titulo)}</h3><p>${md(d.a1_texto)}</p>
        <div class="prods">${prods.map(x => `<span>${esc(x)}</span>`).join("")}</div>
        <div class="grande">${esc(d.a1_valor)}</div><div class="regra">${md(d.a1_regra)}</div></div>
      <div class="acel menos vidro"><span class="brilho" style="--d:2.3s"></span><div class="tag">Acelerador 2</div><h3>${esc(d.a2_titulo)}</h3><p>${md(d.a2_texto)}</p>
        <div class="grande">${esc(d.a2_valor)}</div><div class="regra">${md(d.a2_regra)}</div></div>`;
    g.firstElementChild.style.viewTransitionName = "sm-card-0";
    g.lastElementChild.style.viewTransitionName = "sm-card-1";
    el.appendChild(g);
    return () => {
      animaCab(el.querySelector(".cab"));
      g.querySelectorAll(".acel").forEach((c, i) => {
        const dl = 300 + i * 250;
        morph(c, dl, 1250);
        [".tag", "h3", "p"].forEach((q, k) => surge(c.querySelector(q), dl + 600 + k * 100, 700, 8));
        c.querySelectorAll(".prods span").forEach((sp, k) => surge(sp, dl + 900 + k * 80, 500, 8));
        anim(c.querySelector(".grande"), [{ opacity: 0, transform: "scale(.6)", filter: "blur(12px)" }, { opacity: 1, transform: "scale(1.08)", filter: "blur(0)", offset: .7 }, { opacity: 1, transform: "none", filter: "blur(0)" }], { delay: dl + 1300, duration: 900 });
        surge(c.querySelector(".regra"), dl + 1600, 700, 6);
      });
    };
  };

  R.impulso = (s, el) => {
    const d = s.dados;
    el.classList.add("t-impulso");
    el.appendChild(cabecalho(d));
    const pil = d.pilares || [], fx = (d.faixas || []).slice(0, 4);
    const tot = pil.reduce((a, b) => a + (+b.v || 0), 0) || 100;
    const p = h("div", "pilares vidro", `<span class="brilho" style="--d:2.2s"></span>` + pil.map(x => `<div class="pil"><div class="top"><span class="nm">${esc(x.nome)}</span><span class="v"></span></div>
      <div class="tr"><i></i></div><div class="nota">${esc(x.nota)}</div></div>`).join(""));
    const f = h("div", "faixas", fx.map((x, i) => `<div class="faixa vidro f${i}"><div class="nm">${esc(x.nome)}</div><div class="pr">${esc(x.premio)}</div><div class="fx">${esc(x.faixa)}</div></div>`).join(""));
    el.appendChild(p); el.appendChild(f);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      p.querySelectorAll(".pil").forEach((r, i) => {
        const v = +pil[i].v, dl = 900 + i * 200;
        surge(r.querySelector(".nm"), dl, 700, 6);
        cresce(r.querySelector(".tr i"), "width", (v / tot * 100 * 2) + "%", dl, 1400);
        conta(r.querySelector(".v"), v, { dec: 0, suf: " pts", d: dl, dur: 1400 });
        surge(r.querySelector(".nota"), dl + 300, 700, 6);
      });
      f.querySelectorAll(".faixa").forEach((c, i) => {
        morph(c, 1300 + i * 170, 1000);
        [".nm", ".pr", ".fx"].forEach((q, k) => surge(c.querySelector(q), 1700 + i * 170 + k * 90, 600, 6));
      });
    };
  };

  R.prazos = (s, el) => {
    const d = s.dados;
    el.classList.add("t-prazos");
    el.appendChild(cabecalho(d));
    const col = (tit, itens, i) => `<div class="prazo vidro" style="view-transition-name:sm-card-${i}"><span class="brilho" style="--d:${2 + i * .3}s"></span><div class="cabp"><i></i>${esc(tit)}</div>
      <ul>${(itens || []).map(x => `<li><h4>${esc(x.titulo)}</h4><p>${md(x.texto)}</p></li>`).join("")}</ul></div>`;
    const g = h("div", "duo", col(d.col1, d.itens1, 0) + col(d.col2, d.itens2, 1));
    el.appendChild(g);
    return () => {
      animaCab(el.querySelector(".cab"));
      g.querySelectorAll(".prazo").forEach((c, i) => {
        const dl = 300 + i * 300;
        morph(c, dl, 1250);
        surge(c.querySelector(".cabp"), dl + 600, 700, 6);
        c.querySelectorAll("li").forEach((li, k) => surge(li, dl + 800 + k * 180, 800, 10));
      });
    };
  };

  /* -------- MENSAL: colunas agrupadas (até 3 anos) -------- */
  R.mensal = (s, el) => {
    const d = s.dados;
    el.classList.add("t-mensal");
    el.appendChild(cabecalho(d));
    const meses = d.itens || [];
    const series = [d.serie1, d.serie2, d.serie3].map((n, i) => ({ n, k: "v" + (i + 1) })).filter(x => x.n);
    const max = Math.max(1, ...meses.flatMap(m => series.map(x => +m[x.k] || 0))) * 1.12;
    const tot = series.map(x => meses.reduce((a, m) => a + (+m[x.k] || 0), 0));
    const leg = h("div", "legenda", series.map((x, i) => `<div class="lg"><span class="sw mgraf-sw s${i + 1}"></span><span class="an">${esc(x.n)}</span>
      <span class="tt"><span class="tv"></span><small>${esc(d.rotulo_total || "")}</small></span></div>`).join(""));
    el.appendChild(leg);
    const p = h("div", "painel vidro", `<span class="brilho" style="--d:2.6s"></span><div class="mgraf"><span class="base"></span></div>`);
    const g = p.querySelector(".mgraf");
    meses.forEach(m => {
      const grp = h("div", "grp");
      series.forEach((x, i) => {
        const v = +m[x.k] || 0;
        const b = h("div", `b s${i + 1}`, `<span class="vl">${v ? v : ""}</span>`);
        b.dataset.h = (v / max * 100).toFixed(2);
        grp.appendChild(b);
      });
      grp.appendChild(h("div", "mes", esc(m.nome)));
      g.appendChild(grp);
    });
    el.appendChild(p);
    const cores = ["linear-gradient(180deg,#6B4A33,#4D2918)", "linear-gradient(180deg,#C17A3A,#975626)", "linear-gradient(180deg,#FFF1D2,#E2A544 55%,#975626)"];
    leg.querySelectorAll(".sw").forEach((sw, i) => sw.style.background = cores[i]);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(p, 250, 1300);
      leg.querySelectorAll(".lg").forEach((l, i) => { surge(l, 900 + i * 200, 800, 10); conta(l.querySelector(".tv"), tot[i], { d: 900 + i * 200, dur: 1600 }); });
      g.querySelectorAll(".grp").forEach((grp, gi) => {
        grp.querySelectorAll(".b").forEach((b, si) => {
          const dl = 900 + si * 380 + gi * 70;
          cresce(b, "height", b.dataset.h + "%", dl, 1200);
          surge(b.querySelector(".vl"), dl + 900, 500, 4);
        });
        surge(grp.querySelector(".mes"), 800 + gi * 50, 600, 4);
      });
    };
  };

  /* -------- DEGRAUS: evolução ano a ano com % de crescimento -------- */
  R.degraus = (s, el) => {
    const d = s.dados;
    el.classList.add("t-degraus");
    el.appendChild(cabecalho(d));
    const itens = (d.itens || []).slice(0, 4);
    const max = Math.max(1, ...itens.map(x => +x.v || 0));
    const box = h("div", "degraus");
    itens.forEach((it, i) => {
      if (i > 0) {
        const a = +itens[i - 1].v, b = +it.v;
        const pct = it.salto || (a ? (b >= a ? "+" : "") + Math.round((b / a - 1) * 100) + "%" : "");
        box.appendChild(h("div", "salto", `<span class="pct">${esc(pct)}</span><span class="seta"></span>${it.salto_nota ? `<span class="rot">${esc(it.salto_nota)}</span>` : ""}`));
      }
      const c = h("div", "degrau vidro" + (i === itens.length - 1 ? " final" : ""), `<span class="brilho" style="--d:${2 + i * .2}s"></span>
        <div class="ano">${esc(it.ano)}</div><div class="num"></div><div class="nt">${esc(it.nota)}</div>`);
      c.dataset.h = Math.max(42, (+it.v / max) * 100);
      c.style.height = c.dataset.h + "%";
      c.style.viewTransitionName = "sm-card-" + i;
      box.appendChild(c);
    });
    el.appendChild(box);
    return () => {
      animaCab(el.querySelector(".cab"));
      box.querySelectorAll(".degrau").forEach((c, i) => {
        const dl = 400 + i * 420;
        morph(c, dl, 1200);
        conta(c.querySelector(".num"), +itens[i].v, { d: dl + 400, dur: 1500 });
        surge(c.querySelector(".ano"), dl + 400, 700, 6);
        surge(c.querySelector(".nt"), dl + 600, 700, 6);
      });
      box.querySelectorAll(".salto").forEach((sl, i) => {
        const dl = 400 + (i + 1) * 420 + 700;
        anim(sl.querySelector(".pct"), [{ opacity: 0, transform: "scale(.5)", filter: "blur(8px)" }, { opacity: 1, transform: "scale(1.12)", filter: "blur(0)", offset: .7 }, { opacity: 1, transform: "none", filter: "blur(0)" }], { delay: dl, duration: 800 });
        anim(sl.querySelector(".seta"), [{ transform: "scaleX(0)", transformOrigin: "left" }, { transform: "scaleX(1)", transformOrigin: "left" }], { delay: dl - 200, duration: 700 });
        surge(sl.querySelector(".rot"), dl + 300, 600, 4);
      });
    };
  };

  /* -------- LOJAS: cards com fotografia -------- */
  R.lojas = (s, el) => {
    const d = s.dados;
    el.classList.add("t-lojas");
    el.appendChild(cabecalho(d));
    const itens = (d.itens || []).slice(0, 5);
    const g = h("div", "fotos");
    g.style.gridTemplateColumns = `repeat(${Math.max(1, itens.length)},1fr)`;
    itens.forEach((it, i) => {
      const c = h("div", "loja", `${it.foto ? `<img class="ft" src="${esc(it.foto)}" alt="" style="object-position:${esc(it.enquadramento || "center")}">` : `<div class="sem">${icone("casa")}</div>`}
        <div class="grad"></div><div class="info">${it.tag ? `<span class="tag">${esc(it.tag)}</span>` : ""}<div class="nm">${esc(it.nome)}</div>${it.detalhe ? `<div class="dt">${esc(it.detalhe)}</div>` : ""}</div>`);
      c.style.viewTransitionName = "sm-card-" + i;
      const img = c.querySelector("img.ft");
      if (img) img.onerror = () => { img.replaceWith(Object.assign(h("div", "sem"), { innerHTML: icone("casa") })); };
      g.appendChild(c);
    });
    el.appendChild(g);
    return () => {
      animaCab(el.querySelector(".cab"));
      g.querySelectorAll(".loja").forEach((c, i) => {
        const dl = 400 + i * 220;
        morph(c, dl, 1250);
        anim(c.querySelector(".ft,.sem"), [{ transform: "scale(1.18)" }, { transform: "scale(1.0)" }], { delay: dl, duration: 6000, easing: "cubic-bezier(.2,.6,.3,1)" });
        anim(c.querySelector(".tag"), [{ opacity: 0, transform: "translateY(8px) scale(.8)" }, { opacity: 1, transform: "none" }], { delay: dl + 700, duration: 600 });
        surge(c.querySelector(".nm"), dl + 800, 700, 10);
        surge(c.querySelector(".dt"), dl + 950, 700, 8);
      });
    };
  };

  /* -------- RETROSPECTIVA: vídeo 16:9 no centro, texto nas duas laterais -------- */
  R.retrospectiva = (s, el) => {
    const d = s.dados;
    el.classList.add("t-retro");
    const solo = !(d.titulo || d.titulo2 || d.sobretitulo || d.sobretitulo2);
    if (solo) el.classList.add("solo");
    const VW = solo ? 816 : 740, VH = solo ? 459 : 416, VT = solo ? 26 : 48;
    const lista = (arr) => !(arr && arr.length) ? "" : `<div class="icones">${(arr || []).map(x => `<div class="ic-lin"><span class="bola">${icone(x.icone)}</span><span>${esc(x.titulo)}${x.texto ? `<small>${esc(x.texto)}</small>` : ""}</span></div>`).join("")}</div>`;
    el.innerHTML = `
      <div class="lado esq">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}${titulo(d.titulo)}${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}${lista(d.icones_esq)}</div>
      <div class="lado dir">${d.sobretitulo2 ? `<div class="kick">${esc(d.sobretitulo2)}</div>` : ""}${titulo(d.titulo2)}${d.texto2 ? `<p class="txt">${md(d.texto2)}</p>` : ""}${lista(d.icones_dir)}</div>
      <div class="halo"></div><div class="tela"></div>
      <svg class="moldura" viewBox="0 0 740 416"><defs><linearGradient id="gMold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFF1D2"/><stop offset=".35" stop-color="#E2A544"/><stop offset=".7" stop-color="#975626"/><stop offset="1" stop-color="#EDCA83"/></linearGradient></defs>
        <rect x="1.25" y="1.25" width="737.5" height="413.5" rx="16" ry="16" pathLength="1000"/></svg>`;
    const tela = el.querySelector(".tela");
    const espera = () => `<div class="espera"><span class="play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="#1E1211"/></svg></span>
      <b>${esc(d.espera_titulo || "Vídeo em breve")}</b><small>${esc(d.espera_texto || "")}</small></div>`;
    if (!d.arquivo) {
      tela.innerHTML = espera(); tela.classList.add("vazia");
    } else if (PREVIEW) {
      tela.innerHTML = d.poster ? `<img src="${esc(d.poster)}" alt=""><div class="rot-video">▶ VÍDEO</div>` : espera() + `<div class="rot-video">▶ ${esc(String(d.arquivo).split("/").pop())}</div>`;
    } else {
      const v = h("video");
      v.src = d.arquivo; v.playsInline = true; v.preload = "auto"; v.loop = d.ao_terminar === "repetir";
      v.volume = Math.max(0, Math.min(1, d.volume == null ? 1 : +d.volume));
      v.addEventListener("ended", () => { if (d.ao_terminar === "avancar") navegar(+1); });
      v.addEventListener("error", () => { if (videoEl === v) videoEl = null; tela.innerHTML = espera(); tela.classList.add("vazia");
        const sm = tela.querySelector("small"); if (sm) sm.textContent = "Arquivo não encontrado: " + d.arquivo + " (copie o vídeo para a pasta midia)"; });
      tela.appendChild(v);
      videoEl = v;
      const atraso = ESTATICO ? 0 : +(d.atraso_video == null ? 1.2 : d.atraso_video) * 1000;
      const meu = contador;
      setTimeout(() => { if (meu === contador && liberado && videoEl === v) tocar(v); }, atraso);
    }
    // faíscas nos cantos da moldura
    const cantos = [[50 - VW / 2 / 15.36, VT], [50 + VW / 2 / 15.36, VT], [50 + VW / 2 / 15.36, VT + VH], [50 - VW / 2 / 15.36, VT + VH]];
    cantos.forEach(([x, y]) => { const f = h("span", "faisca", "<i></i>"); f.style.left = x + "%"; f.style.top = y + "px"; el.appendChild(f); });
    return () => {
      // a tela abre a partir de uma linha dourada no centro
      anim(tela, [{ clipPath: "inset(49.5% 50% 49.5% 50% round 2px)", opacity: 0 }, { clipPath: "inset(49.5% 0% 49.5% 0% round 2px)", opacity: 1, offset: .45 }, { clipPath: "inset(0% 0% 0% 0% round 16px)", opacity: 1 }],
        { delay: 150, duration: 1300, easing: "cubic-bezier(.65,0,.25,1)" });
      anim(el.querySelector(".halo"), [{ opacity: 0 }, { opacity: 1 }], { delay: 900, duration: 1200 });
      const r = el.querySelector(".moldura rect");
      anim(r, [{ strokeDasharray: "0 1000", strokeDashoffset: 0 }, { strokeDasharray: "1000 0", strokeDashoffset: 0 }], { delay: 700, duration: 1800, easing: "cubic-bezier(.45,.05,.25,1)" });
      el.querySelectorAll(".faisca").forEach((f, k) => anim(f, [{ opacity: 0, transform: "scale(.2) rotate(0deg)" }, { opacity: 1, transform: "scale(1) rotate(45deg)", offset: .45 }, { opacity: 0, transform: "scale(.3) rotate(90deg)" }],
        { delay: 1500 + k * 450, duration: 1400, easing: "ease-in-out" }));
      // laterais entram de fora para dentro
      [[".esq", -24, 500], [".dir", 24, 750]].forEach(([q, dx, d0]) => {
        const lado = el.querySelector(q);
        const kk = lado.querySelector(".kick"); if (kk) anim(kk, [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: "none" }], { delay: d0, duration: 900 });
        linhas(lado.querySelector(".tit"), d0 + 150);
        // faíscas douradas sutis no título
        const tt = lado.querySelector(".tit");
        if (tt && !ESTATICO) {
          tt.style.position = "relative";
          [[q === ".esq" ? 12 : 88, 8], [q === ".esq" ? 70 : 30, 96]].forEach(([x, y], k) => {
            const f = h("span", "faisca", "<i></i>"); f.style.left = x + "%"; f.style.top = y + "%"; tt.appendChild(f);
            anim(f, [{ opacity: 0, transform: "scale(.2) rotate(0deg)" }, { opacity: .9, transform: "scale(.85) rotate(45deg)", offset: .45 }, { opacity: 0, transform: "scale(.3) rotate(90deg)" }],
              { delay: d0 + 1600 + k * 600, duration: 1500, easing: "ease-in-out" });
          });
        }
        surge(lado.querySelector(".txt"), d0 + 650, 1000, 10);
        lado.querySelectorAll(".ic-lin").forEach((l, k) => {
          anim(l.querySelector(".bola"), [{ transform: "scale(0) rotate(-40deg)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { delay: d0 + 1100 + k * 180, duration: 800 });
          anim(l.lastElementChild, [{ opacity: 0, transform: `translateX(${dx * .6}px)` }, { opacity: 1, transform: "none" }], { delay: d0 + 1250 + k * 180, duration: 800 });
        });
      });
    };
  };

  /* =================================================== NOVOS SLIDES (v9) */
  const POP = [{ transform: "scale(0) rotate(-40deg)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }];
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 12.5 4 4 8-9"/></svg>';
  function comEstatico(animar, fn) { const p = ESTATICO; ESTATICO = !animar; try { fn(); } finally { ESTATICO = p; } }
  function faiscas(box, pos, d0, gap = 420, k = 1) {
    if (ESTATICO) return;
    pos.forEach(([x, y], i) => {
      const f = h("span", "faisca", "<i></i>"); f.style.left = x + "%"; f.style.top = y + "%"; box.appendChild(f);
      anim(f, [{ opacity: 0, transform: "scale(.2) rotate(0deg)" }, { opacity: .95, transform: `scale(${k}) rotate(45deg)`, offset: .45 }, { opacity: 0, transform: "scale(.3) rotate(90deg)" }],
        { delay: d0 + i * gap, duration: 1500, easing: "ease-in-out" });
    });
  }
  function caber(el, maxW, maxH, ini, min = 22) {
    let fs = ini; el.style.fontSize = fs + "px";
    while (fs > min && (el.scrollWidth > maxW + 1 || el.offsetHeight > maxH)) { fs -= 2; el.style.fontSize = fs + "px"; }
    return fs;
  }
  function trocar(box, novo, animar) {             // troca o conteúdo de um palco com dissolução
    [...box.children].forEach(o => {
      if (o.classList.contains("saindo")) return;
      o.classList.add("saindo");
      if (animar && !ESTATICO) { o.animate([{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(8px)" }], { duration: 420, easing: "ease-in", fill: "forwards" }); setTimeout(() => o.remove(), 440); }
      else o.remove();
    });
    box.appendChild(novo);
  }
  const listaTxt = v => Array.isArray(v) ? v : String(v || "").split(/[;\n]/).map(x => x.trim()).filter(Boolean);
  const iniciais = n => String(n || "").replace(/\[.*?\]/g, "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();

  /* -------- HINO: letra grande, estrofe por estrofe, com o selo dos 10 anos -------- */
  R.hino = (s, el) => {
    const d = s.dados;
    el.classList.add("t-hino");
    const est = (d.estrofes || []).map(x => String(x.texto || "")).filter(x => x.trim());
    const completo = d.modo === "completo";
    const selo = d.logo ? `<img class="logo-img" src="${esc(d.logo)}" alt="">` :
      `<img class="rc" src="app/logo_rede_confianca_branco.png" alt="Rede Confiança"><i class="sep"></i><div class="dez"><b>10</b><span>anos</span></div>`;
    el.innerHTML = `<div class="selo">${selo}</div>${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}<div class="letra"></div>
      ${!completo && est.length > 1 ? `<div class="pontos">${est.map(() => "<i></i>").join("")}</div>` : ""}`;
    $("#veu").classList.add("centro");
    const L = el.querySelector(".letra"), pts = [...el.querySelectorAll(".pontos i")];
    const verso = l => {
      const forte = /^\s*\*\*.*\*\*\s*$/.test(l); const t = l.replace(/\*\*/g, "");
      return `<div class="vs${forte ? " forte" : ""}">${t.split(/(\s+)/).map(w => /^\s+$/.test(w) ? " " : `<span class="w">${esc(w)}</span>`).join("")}</div>`;
    };
    function estrofe(i, animar, d0) {
      const box = h("div", "estrofe" + (completo ? " completo" : ""));
      if (completo) {
        const linhas_ = est.join("\n").split("\n").filter(x => x.trim());
        const meio = Math.ceil(linhas_.length / 2);
        box.innerHTML = `<div class="col">${linhas_.slice(0, meio).map(verso).join("")}</div><div class="col">${linhas_.slice(meio).map(verso).join("")}</div>`;
      } else box.innerHTML = String(est[i] || "").split("\n").filter(x => x.trim()).map(verso).join("");
      trocar(L, box, animar);
      caber(box, 1400, completo ? 300 : 290, +d.tamanho || (completo ? 34 : 70), 20);
      if (animar) {
        const ws = box.querySelectorAll(".w");
        ws.forEach((w, k) => anim(w, [{ opacity: 0, transform: "translateY(.3em)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }],
          { delay: d0 + k * Math.min(70, 1400 / Math.max(1, ws.length)), duration: 800 }));
        faiscas(box, [[10, 20], [88, 70], [50, 100]], d0 + 900, 380, .9);
      }
      pts.forEach((p, k) => p.classList.toggle("on", k === i));
    }
    el._passo = (n, animar, inicial) => estrofe(completo ? 0 : Math.max(0, Math.min(est.length - 1, n)), animar, inicial ? 700 : 150);
    return () => {
      const sl = el.querySelector(".selo");
      anim(sl, [{ opacity: 0, transform: "translateY(-14px) scale(.9)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 100, duration: 1100 });
      surge(el.querySelector(".kick"), 350, 800, 0);
      pts.forEach((p, k) => anim(p, [{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "none" }], { delay: 600 + k * 60, duration: 500 }));
      faiscas(sl, [[12, 10], [92, 80]], 1200, 600, .8);
    };
  };

  /* -------- MARCOS: três números grandes + conquistas -------- */
  R.marcos = (s, el) => {
    const d = s.dados;
    el.classList.add("t-marcos");
    const nums = (d.numeros || []).slice(0, 4), cq = (d.conquistas || []).slice(0, 3);
    el.innerHTML = `<div class="topo">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}<div class="ttl">${md(d.titulo || "")}</div></div>
      <div class="nums">${nums.map((n, i) => `${i ? '<i class="div"></i>' : ""}<div class="n"><div class="v num"></div><div class="r">${esc(n.rotulo)}</div></div>`).join("")}</div>
      <div class="conq">${cq.map((c, i) => `<div class="cq vidro"><span class="brilho" style="--d:${2.8 + i * .3}s"></span><span class="bola">${icone(c.icone || "trofeu")}</span><span class="tx"><b>${esc(c.titulo)}</b>${c.texto ? `<small>${esc(c.texto)}</small>` : ""}</span></div>`).join("")}</div>`;
    $("#veu").classList.add("centro");
    return () => {
      surge(el.querySelector(".kick"), 100, 800, 0);
      anim(el.querySelector(".ttl"), [{ opacity: 0, filter: "blur(10px)", letterSpacing: ".34em" }, { opacity: 1, filter: "blur(0px)", letterSpacing: ".16em" }], { delay: 200, duration: 1400 });
      el.querySelectorAll(".n").forEach((n, i) => {
        const it = nums[i];
        anim(n, [{ opacity: 0, transform: "translateY(26px) scale(.9)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 500 + i * 280, duration: 1100 });
        conta(n.querySelector(".v"), +it.v || 0, { dec: +it.dec || 0, suf: it.suf || "", d: 500 + i * 280, dur: 1900 });
      });
      el.querySelectorAll(".nums .div").forEach((x, i) => anim(x, [{ transform: "scaleY(0)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: 900 + i * 280, duration: 900 }));
      faiscas(el.querySelector(".nums"), nums.map((_, i) => [(i + .5) / nums.length * 100 + 9, 12]), 2000, 350);
      el.querySelectorAll(".cq").forEach((c, i) => {
        morph(c, 1800 + i * 260, 1100);
        anim(c.querySelector(".bola"), POP, { delay: 2300 + i * 260, duration: 800 });
        surge(c.querySelector(".tx"), 2400 + i * 260, 800, 6);
      });
    };
  };

  /* -------- PARCERIA: logo Vivo + Rede Confiança lado a lado -------- */
  R.parceria = (s, el) => {
    const d = s.dados;
    el.classList.add("t-parceria");
    el.innerHTML = `<div class="logo"><img src="${esc(d.logo || "app/logo_vivo_rc_branco.png")}" alt="Vivo e Rede Confiança"></div><i class="div"></i>
      <div class="tx">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}<div class="ttl">${letras(d.titulo || "")}</div>${d.subtitulo ? `<div class="sub">${md(d.subtitulo)}</div>` : ""}</div>`;
    $("#veu").classList.add("centro");
    caber(el.querySelector(".ttl"), 760, 250, +d.tamanho || 96, 40);
    return () => {
      const lg = el.querySelector(".logo");
      anim(lg.querySelector("img"), [{ clipPath: "inset(0 50% 0 50%)", opacity: 0, filter: "blur(6px)" }, { clipPath: "inset(0 48% 0 48%)", opacity: 1, offset: .2 }, { clipPath: "inset(0 0% 0 0%)", opacity: 1, filter: "blur(0px)" }],
        { delay: 200, duration: 1600, easing: "cubic-bezier(.65,0,.25,1)" });
      anim(el.querySelector(".div"), [{ transform: "scaleY(0)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: 700, duration: 1000 });
      surge(el.querySelector(".kick"), 900, 800, 0);
      const ls = el.querySelectorAll(".ttl .l");
      ls.forEach((l, i) => anim(l, [{ opacity: 0, transform: "translateY(.22em)", filter: "blur(5px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 1000 + i * 45, duration: 700 }));
      anim(el.querySelector(".sub"), [{ opacity: 0, filter: "blur(10px)", letterSpacing: ".2em" }, { opacity: 1, filter: "blur(0px)", letterSpacing: ".01em" }], { delay: 1800, duration: 1300 });
      faiscas(lg, [[20, 12], [50, 92], [86, 18]], 1900, 500, 1.1);
    };
  };

  /* -------- PREMISSAS: caminho até o Pleno, uma premissa por clique -------- */
  function arco(r, a0, a1) {
    const p = a => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
  }
  const VIS = {
    meses(it) {
      const n = Math.max(1, Math.min(24, +it.valor || 12)); let g = "";
      for (let i = 0; i < n; i++) g += `<path class="sg" d="${arco(92, i / n * 360 + 2.4, (i + 1) / n * 360 - 2.4)}"/>`;
      return { html: `<div class="v-anel"><svg viewBox="-112 -112 224 224">${g}</svg><div class="c"><div class="num">${esc(it.destaque)}</div><small>${esc(it.legenda)}</small></div></div>`,
        play: (b, d0) => b.querySelectorAll(".sg").forEach((p, i) => anim(p, [{ opacity: .12, stroke: "#6B4A33" }, { opacity: 1, stroke: "#E2A544" }], { delay: d0 + i * 90, duration: 500 })) };
    },
    pilares(it) {
      const n = Math.max(1, Math.min(10, +it.valor || 7));
      return { html: `<div class="v-pil"><div class="num">${esc(it.destaque)}</div><small>${esc(it.legenda)}</small>
          <div class="grf"><span class="meta"><em>100%</em></span>${Array.from({ length: n }, () => '<i></i>').join("")}</div></div>`,
        play: (b, d0) => { b.querySelectorAll(".grf i").forEach((x, i) => cresce(x, "height", "86%", d0 + i * 110, 1100)); surge(b.querySelector(".meta"), d0, 600, 0); } };
    },
    estrelas(it) {
      const v = Math.max(0, Math.min(5, +it.valor || 4));
      const st = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
      return { html: `<div class="v-est"><div class="num">${esc(it.destaque)}</div><div class="estr"><div class="base">${st.repeat(5)}</div><div class="cheio">${st.repeat(5)}</div></div><small>${esc(it.legenda)}</small></div>`,
        play: (b, d0) => anim(b.querySelector(".cheio"), [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: `inset(0 ${100 - v / 5 * 100}% 0 0)` }], { delay: d0, duration: 1600, easing: "cubic-bezier(.22,.9,.24,1)" }) };
    },
    limite(it, acima) {
      const esc_ = +it.escala || 20, v = +it.valor || 5, p = Math.min(100, v / esc_ * 100);
      return { html: `<div class="v-lim${acima ? " acima" : ""}"><div class="num${String(it.destaque || "").length > 7 ? " longo" : ""}">${esc(it.destaque)}</div><small>${esc(it.legenda)}</small>
          <div class="trilho"><span class="zona" style="${acima ? `left:${p}%;right:0` : `left:0;width:${p}%`}"></span><span class="enche"></span><span class="marca" style="left:${p}%"><em>${acima ? "mínimo" : "máximo"}</em></span></div>
          <div class="esc"><span>0%</span><span>${esc_}%</span></div></div>`,
        play: (b, d0) => { anim(b.querySelector(".zona"), [{ opacity: 0 }, { opacity: 1 }], { delay: d0, duration: 700 });
          cresce(b.querySelector(".enche"), "width", (acima ? Math.min(100, p * 1.45) : p * .82) + "%", d0 + 300, 1500);
          anim(b.querySelector(".marca"), [{ opacity: 0, transform: "translateX(-50%) scaleY(0)" }, { opacity: 1, transform: "translateX(-50%)" }], { delay: d0 + 200, duration: 700 }); } };
    },
    acima(it) { return VIS.limite(it, true); },
    escudo(it) {
      return { html: `<div class="v-esc"><div class="esc-ic"><svg viewBox="0 0 24 24" fill="none" stroke="#EDCA83" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/></svg><div class="num">${esc(it.destaque)}</div></div><small>${esc(it.legenda)}</small></div>`,
        play: (b, d0) => anim(b.querySelector(".esc-ic"), [{ opacity: 0, transform: "scale(.6) rotate(-8deg)", filter: "blur(8px)" }, { opacity: 1, transform: "scale(1.06)", filter: "blur(0px)", offset: .7 }, { opacity: 1, transform: "none" }], { delay: d0, duration: 1000 }) };
    },
    checks(it) {
      const L = listaTxt(it.lista);
      return { html: `<div class="v-chk"><div class="num">${esc(it.destaque)}</div><small>${esc(it.legenda)}</small><ul>${L.map(x => `<li><span class="ok">${CHECK}</span>${esc(x)}</li>`).join("")}</ul></div>`,
        play: (b, d0) => b.querySelectorAll("li").forEach((li, i) => { surge(li, d0 + i * 300, 700, 8); anim(li.querySelector(".ok"), POP, { delay: d0 + 300 + i * 300, duration: 700 }); }) };
    }
  };
  R.premissas = (s, el) => {
    const d = s.dados;
    el.classList.add("t-premissas");
    const itens = d.itens || [], N = itens.length;
    const c = cabecalho(d); el.appendChild(c);
    const ind = h("ol", "indice", itens.map((it, i) => `<li><span class="nn">${String(i + 1).padStart(2, "0")}</span><span class="nm">${esc(it.requisito)}</span><span class="ok">${CHECK}</span></li>`).join(""));
    c.appendChild(ind);
    const palco_ = h("div", "palco-p"); el.appendChild(palco_);
    const nn = i => String(i + 1).padStart(2, "0");
    function visao(animar) {
      const b = h("div", "visao");
      b.innerHTML = itens.map((it, i) => `<div class="tile vidro"><span class="brilho" style="--d:${1.4 + i * .1}s"></span><span class="nn">${nn(i)}</span><span class="ic">${icone(it.icone)}</span><b>${esc(it.requisito)}</b><small>${esc([it.destaque, it.legenda].filter(Boolean).join(" "))}</small></div>`).join("");
      b.style.gridTemplateColumns = `repeat(${Math.ceil(N / 2) || 1},1fr)`;
      trocar(palco_, b, animar);
      if (animar) b.querySelectorAll(".tile").forEach((t, i) => { morph(t, 150 + i * 110, 1000); anim(t.querySelector(".ic"), POP, { delay: 550 + i * 110, duration: 700 }); surge(t.querySelector("b"), 650 + i * 110, 700, 6); surge(t.querySelector("small"), 750 + i * 110, 700, 6); });
    }
    function detalhe(i, animar) {
      const it = itens[i], V = (VIS[it.visual] || VIS.escudo)(it);
      const b = h("div", "det vidro");
      b.innerHTML = `<span class="brilho" style="--d:1.2s"></span><div class="vis">${V.html}</div>
        <div class="info"><div class="cont">Premissa <b>${nn(i)}</b> de ${nn(N - 1)}</div><h2>${esc(it.requisito)}</h2>
          <div class="lb">Como é medido</div><p>${md(it.como)}</p>
          ${it.onde ? `<div class="onde"><span class="ic">${icone("grade")}</span><span><em>Onde aparece</em>${esc(it.onde)}</span></div>` : ""}</div>`;
      trocar(palco_, b, animar);
      if (animar) {
        anim(b, [{ opacity: 0, transform: "translateX(40px)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 120, duration: 900 });
        anim(b.querySelector(".vis"), [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }], { delay: 300, duration: 900 });
        V.play(b, 600);
        [".cont", "h2", ".lb", "p", ".onde"].forEach((q, k) => surge(b.querySelector(q), 420 + k * 130, 800, 10));
        faiscas(b.querySelector(".vis"), [[18, 14], [84, 82]], 1500, 500);
      }
    }
    function resumo(animar) {
      const b = h("div", "resumo");
      b.innerHTML = `<div class="mini">${itens.map((it, i) => `<div class="m vidro"><span class="ok">${CHECK}</span><span class="nn">${nn(i)}</span><b>${esc(it.requisito)}</b></div>`).join("")}</div>
        <div class="fecho"><div class="ft">${md(d.resumo_titulo || "")}</div>${d.resumo_texto ? `<p>${md(d.resumo_texto)}</p>` : ""}</div>`;
      b.querySelector(".mini").style.gridTemplateColumns = `repeat(${Math.ceil(N / 2) || 1},1fr)`;
      trocar(palco_, b, animar);
      if (animar) {
        b.querySelectorAll(".m").forEach((m, i) => { morph(m, 100 + i * 90, 900); anim(m.querySelector(".ok"), POP, { delay: 700 + i * 160, duration: 700 }); });
        anim(b.querySelector(".ft"), [{ opacity: 0, filter: "blur(10px)", transform: "translateY(10px)" }, { opacity: 1, filter: "blur(0px)", transform: "none" }], { delay: 1900, duration: 1200 });
        surge(b.querySelector(".fecho p"), 2400, 900, 8);
        faiscas(b.querySelector(".fecho"), [[8, 20], [92, 60]], 2600, 500);
      }
    }
    el._passo = (n, animar) => {
      n = Math.max(0, Math.min(N + 1, n));
      if (n === 0) visao(animar); else if (n <= N) detalhe(n - 1, animar); else resumo(animar);
      ind.querySelectorAll("li").forEach((li, i) => { li.classList.toggle("atual", n === i + 1); li.classList.toggle("feito", n > i + 1); });
    };
    return () => {
      animaCab(c, 100);
      ind.querySelectorAll("li").forEach((li, i) => surge(li, 600 + i * 70, 700, 6));
    };
  };

  /* -------- LISTA: regras com ícones -------- */
  R.lista = (s, el) => {
    const d = s.dados;
    el.classList.add("t-lista");
    el.appendChild(cabecalho(d));
    const itens = (d.itens || []).slice(0, 6);
    const p = h("div", "regras", itens.map((it, i) => `<div class="reg vidro"><span class="brilho" style="--d:${1.8 + i * .15}s"></span><span class="nn">${String(i + 1).padStart(2, "0")}</span><span class="bola">${icone(it.icone)}</span><span class="tx">${md(it.texto)}</span></div>`).join(""));
    el.appendChild(p);
    return () => {
      animaCab(el.querySelector(".cab"));
      p.querySelectorAll(".reg").forEach((r, i) => {
        const dl = 350 + i * 200;
        morph(r, dl, 1000);
        anim(r.querySelector(".bola"), POP, { delay: dl + 450, duration: 700 });
        surge(r.querySelector(".nn"), dl + 400, 600, 0);
        anim(r.querySelector(".tx"), [{ opacity: 0, transform: "translateX(14px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 500, duration: 800 });
      });
    };
  };

  /* -------- VENCEDORES: um envelope aberto por clique -------- */
  R.vencedores = (s, el) => {
    const d = s.dados;
    el.classList.add("t-vencedores");
    el.appendChild(cabecalho(d));
    const itens = (d.itens || []).slice(0, 8), n = itens.length;
    const g = h("div", "venc");
    const cols = n > 4 ? Math.ceil(n / 2) : Math.max(1, n);
    g.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    if (n > 4) g.classList.add("duas");
    itens.forEach((it, i) => {
      const ft = it.foto ? `<img src="${esc(it.foto)}" alt="">` : (iniciais(it.nome) ? `<span class="ini">${esc(iniciais(it.nome))}</span>` : icone("trofeu"));
      g.appendChild(h("div", "vc vidro", `<span class="brilho" style="--d:9999s"></span><div class="pl">${esc(it.pilar)}</div>
        <div class="sl"><div class="q">?</div><div class="ft">${ft}</div></div><div class="nm">${esc(it.nome)}</div><div class="lj">${esc(it.loja)}</div>`));
    });
    el.appendChild(g);
    const cards = [...g.children];
    el._passo = (k, animar) => {
      cards.forEach((c, i) => {
        const on = i < k, era = c.classList.contains("aberto");
        c.classList.toggle("aberto", on);
        if (on && !era && animar) {
          anim(c.querySelector(".q"), [{ opacity: 1, transform: "scale(1) rotate(0deg)" }, { opacity: 0, transform: "scale(1.8) rotate(25deg)", filter: "blur(6px)" }], { duration: 650, easing: "ease-in" });
          anim(c.querySelector(".ft"), [{ opacity: 0, transform: "scale(.5)", filter: "blur(10px)" }, { opacity: 1, transform: "scale(1.08)", filter: "blur(0px)", offset: .7 }, { opacity: 1, transform: "none" }], { delay: 350, duration: 900 });
          surge(c.querySelector(".nm"), 650, 800, 10); surge(c.querySelector(".lj"), 800, 800, 8);
          anim(c, [{ boxShadow: "0 0 0 rgba(226,165,68,0)" }, { boxShadow: "0 0 60px rgba(226,165,68,.55)" }, { boxShadow: "0 0 26px rgba(226,165,68,.25)" }], { duration: 1800, fill: "none" });
          faiscas(c, [[20, 26], [80, 40], [50, 8]], 500, 260, 1);
        }
      });
    };
    return () => {
      animaCab(el.querySelector(".cab"));
      cards.forEach((c, i) => { morph(c, 300 + i * 120, 1000); surge(c.querySelector(".pl"), 800 + i * 120, 700, 6); anim(c.querySelector(".sl"), POP, { delay: 850 + i * 120, duration: 800 }); });
    };
  };

  /* -------- JORNADA: escala 5x2 (lojas) ou horário (escritório) -------- */
  const minutos = t => { const m = String(t || "0").match(/(\d+)\D*(\d*)/); return m ? (+m[1]) * 60 + (+m[2] || 0) : 0; };
  const hora = t => { const m = minutos(t); return Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : ""); };
  R.jornada = (s, el) => {
    const d = s.dados;
    el.classList.add("t-jornada");
    el.appendChild(cabecalho(d));
    const st = h("div", "palco-j"); el.appendChild(st);
    const chips = (d.itens || []).slice(0, 6);
    let play;
    if (d.modo === "horario") {
      el.classList.add("horario");
      const ini = minutos(d.eixo_ini || "07:00"), fim = minutos(d.eixo_fim || "19:00"), X = m => (m - ini) / (fim - ini) * 100;
      const linhas_ = d.linhas || [];
      const ticks = []; for (let m = Math.ceil(ini / 60) * 60; m <= fim; m += 60) ticks.push(m);
      st.innerHTML = `<div class="horas vidro"><span class="brilho" style="--d:2.4s"></span>
          <div class="eixo">${ticks.map(m => `<span style="left:${X(m)}%">${m / 60}h</span>`).join("")}</div>
          ${linhas_.map(l => `<div class="hl2"><div class="dias">${esc(l.dias)}</div><div class="faixa2">${ticks.map(m => `<i style="left:${X(m)}%"></i>`).join("")}
            ${l.folga ? `<span class="bar folga" style="left:0;width:100%"><b>${esc(l.folga === true ? "Folga" : l.folga)}</b></span>` : `<span class="bar" style="left:${X(minutos(l.inicio))}%;width:${X(minutos(l.fim)) - X(minutos(l.inicio))}%"><b>${hora(l.inicio)}</b><b>${hora(l.fim)}</b></span>`}</div></div>`).join("")}
        </div>
        ${d.destaque ? `<div class="selo-h vidro"><span class="brilho" style="--d:2.8s"></span><div class="num"></div><div class="r">${esc(d.destaque_rotulo || "")}</div></div>` : ""}
        ${d.nota ? `<div class="nota-h">${md(d.nota)}</div>` : ""}`;
      if (!d.destaque) el.classList.add("sem-selo");
      play = () => {
        const hs = st.querySelector(".horas"); morph(hs, 250, 1200);
        surge(st.querySelector(".eixo"), 800, 700, 0);
        st.querySelectorAll(".hl2").forEach((r, i) => {
          surge(r.querySelector(".dias"), 900 + i * 250, 700, 6);
          anim(r.querySelector(".bar"), [{ clipPath: "inset(0 100% 0 0 round 12px)" }, { clipPath: "inset(0 0% 0 0 round 12px)" }], { delay: 1100 + i * 250, duration: 1400, easing: "cubic-bezier(.22,.9,.24,1)" });
          r.querySelectorAll(".bar b").forEach((b, k) => surge(b, 1500 + i * 250 + k * 500, 600, 0));
        });
        surge(st.querySelector(".nota-h"), 1900, 800, 8);
        const sh = st.querySelector(".selo-h"); if (!sh) return; morph(sh, 700, 1100);
        conta(sh.querySelector(".num"), +String(d.destaque || 0).replace(/\D/g, "") || 0, { suf: String(d.destaque || "").replace(/[\d\s]/g, ""), d: 1300, dur: 1600 });
        surge(sh.querySelector(".r"), 1500, 700, 6);
      };
    } else {
      const t = +d.dias_trabalho || 5, f = +d.dias_folga || 2, nd = listaTxt(d.nomes_dias);
      st.innerHTML = `<div class="semana">${Array.from({ length: t }, (_, i) => `<div class="dia">${nd[i] ? `<em>${esc(nd[i])}</em>` : ""}<span>${esc(d.rotulo_trabalho || "Trabalho")}</span></div>`).join("")}${Array.from({ length: f }, (_, i) => `<div class="dia folga">${nd[t + i] ? `<em>${esc(nd[t + i])}</em>` : ""}<span>${esc(d.rotulo_folga || "Folga")}</span></div>`).join("")}<i class="varre"></i></div>
        <div class="chaves"><div style="flex:${t}"><i></i><span>${t} dias de trabalho</span></div><div class="fg" style="flex:${f}"><i></i><span>${f} folgas</span></div></div>
        <div class="chips">${chips.map(c => `<div class="chip2${c.positivo ? " pos" : ""}"><span class="bola">${icone(c.icone)}</span>${esc(c.texto)}</div>`).join("")}</div>`;
      play = () => {
        st.querySelectorAll(".dia").forEach((x, i) => {
          anim(x, [{ opacity: 0, transform: "translateY(30px) rotateX(70deg)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 300 + i * 120, duration: 900 });
          if (x.classList.contains("folga")) anim(x, [{ boxShadow: "0 0 0 rgba(63,207,142,0)" }, { boxShadow: "0 0 40px rgba(63,207,142,.6)" }, { boxShadow: "0 0 18px rgba(63,207,142,.3)" }], { delay: 1400 + i * 100, duration: 1600, fill: "none" });
        });
        anim(st.querySelector(".varre"), [{ left: "-12%", opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { left: "100%", opacity: 0 }], { delay: 1200, duration: 1800, easing: "ease-in-out", fill: "none" });
        st.querySelectorAll(".chaves>div").forEach((x, i) => { anim(x.querySelector("i"), [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 1300 + i * 250, duration: 800 }); surge(x.querySelector("span"), 1450 + i * 250, 700, 4); });
        st.querySelectorAll(".chip2").forEach((x, i) => { morph(x, 1800 + i * 150, 900); anim(x.querySelector(".bola"), POP, { delay: 2150 + i * 150, duration: 700 }); });
      };
    }
    return () => { animaCab(el.querySelector(".cab")); play(); };
  };

  /* -------- MAPA: ES, RJ e SP acesos + zoom em São Paulo -------- */
  R.mapa = (s, el) => {
    const d = s.dados, M = window.MAPA_BR;
    el.classList.add("t-mapa");
    const c = h("div", "cab"); el.appendChild(c);
    const st = h("div", "palco-m"); el.appendChild(st);
    if (!M) { st.textContent = "Mapa indisponível"; return; }
    const W = 964, H = 416, K = M.k, C = M.c;
    const P = (lat, lon) => [(+lon + 74) * C * K, (5.5 - +lat) * K];
    const caixa = ufs => { let a = [1e9, 1e9, -1e9, -1e9]; ufs.forEach(u => { const n = (M.uf[u] || "").match(/-?\d+(\.\d+)?/g) || []; for (let i = 0; i + 1 < n.length; i += 2) { const x = +n[i], y = +n[i + 1]; a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; } }); return a; };
    const enquadra = (b, pad = .06) => { let w = (b[2] - b[0]) * (1 + pad * 2), hh = (b[3] - b[1]) * (1 + pad * 2); const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; if (w / hh > W / H) hh = w * H / W; else w = hh * W / H; return [cx - w / 2, cy - hh / 2, w, hh]; };
    const estados = d.estados || [];
    const ufsAcesos = estados.map(e => e.uf);
    const vBR = enquadra(caixa(Object.keys(M.uf)), .03);
    vBR[0] += vBR[2] * .14;                                     // Brasil um pouco à esquerda: rótulos no oceano
    const cSP = P(d.centro_lat || -23.56, d.centro_lon || -46.64);
    const larg = (+d.zoom_largura || 1.35) * C * K;
    const vSP = enquadra(caixa(["SP"]), .1), vGSP = [cSP[0] - larg / 2, cSP[1] - larg * H / W / 2, larg, larg * H / W];
    st.innerHTML = `<svg viewBox="${vBR.join(" ")}" preserveAspectRatio="xMidYMid meet"><defs>
        <linearGradient id="gUF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EDCA83"/><stop offset=".55" stop-color="#E2A544"/><stop offset="1" stop-color="#975626"/></linearGradient>
        <radialGradient id="gGSP"><stop offset="0" stop-color="rgba(237,202,131,.45)"/><stop offset="1" stop-color="rgba(237,202,131,0)"/></radialGradient></defs>
      <g class="ufs">${Object.entries(M.uf).map(([u, p]) => `<path class="uf${ufsAcesos.includes(u) ? " alvo" : ""}" data-uf="${u}" d="${p}"/>`).join("")}</g>
      <circle class="gsp" cx="${cSP[0]}" cy="${cSP[1]}" r="${larg * .32}" fill="url(#gGSP)"/></svg><div class="pinos"></div>`;
    const svg = st.querySelector("svg"), pinos = st.querySelector(".pinos");
    let vb = vBR.slice();
    const tela = (lat, lon) => { const [x, y] = P(lat, lon); return [(x - vb[0]) / vb[2] * W, (y - vb[1]) / vb[3] * H]; };
    const centroUF = u => { const b = caixa([u]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
    const telaXY = ([x, y]) => [(x - vb[0]) / vb[2] * W, (y - vb[1]) / vb[3] * H];
    const pins = [];
    function pino(cls, html, pos, dx = 0, dy = 0) {
      const p = h("div", "pino " + cls, `<i class="pt"></i>${html ? `<span class="rt" style="--dx:${dx}px;--dy:${dy}px${dx < 0 ? ";--tx:-100%" : ""}">${html}</span><span class="ld"></span>` : ""}`);
      pinos.appendChild(p); const o = { el: p, pos, dx, dy }; pins.push(o); return o;
    }
    estados.forEach(e => { const o = pino("est", `<b>${esc(e.nome || e.uf)}</b>${e.rotulo ? `<small>${esc(e.rotulo)}</small>` : ""}`, () => telaXY(centroUF(e.uf)), +e.dx || 80, +e.dy || 0); o.uf = e.uf; o.grupo = 0; });
    (d.pontos || []).forEach(p => { const o = pino("pto", "", () => tela(p.lat, p.lon)); o.grupo = 0; });
    (d.lojas_sp || []).forEach(l => { const o = pino("lj-sp", `<b>${esc(l.nome)}</b>${l.detalhe ? `<small>${esc(l.detalhe)}</small>` : ""}`, () => tela(l.lat, l.lon), +l.dx || 90, +l.dy || 0); o.grupo = 1; });
    const capital = pino("cap", `<small>${esc(d.rotulo_centro || "São Paulo")}</small>`, () => tela(d.centro_lat || -23.56, d.centro_lon || -46.64), 0, -20); capital.grupo = 1;
    const prox = (d.proximos || []).map((p, i) => {
      if (p.lat != null && p.lat !== "" && p.lon != null && p.lon !== "") { const o = pino("novo", `<b>${esc(p.nome)}</b>${p.detalhe ? `<small>${esc(p.detalhe)}</small>` : ""}`, () => tela(p.lat, p.lon), +p.dx || 90, +p.dy || 0); o.grupo = 2; o.idx = i; return o; }
      const card = h("div", "prox vidro", `<span class="mais">+1</span><span><b>${esc(p.nome)}</b>${p.detalhe ? `<small>${esc(p.detalhe)}</small>` : ""}</span>`);
      st.appendChild(card); return { el: card, card: true, idx: i, grupo: 2 };
    });
    prox.filter(x => x.card).forEach((o, k, a) => { o.el.style.top = (H / 2 - a.length * 38 + k * 76 + 8) + "px"; });
    function posicionar() {
      pins.forEach(o => {
        const [x, y] = o.pos(); o.el.style.transform = `translate(${x}px,${y}px)`;
        const ld = o.el.querySelector(".ld"); if (ld) { const L = Math.hypot(o.dx, o.dy); ld.style.width = Math.max(0, L - 6) + "px"; ld.style.transform = `rotate(${Math.atan2(o.dy, o.dx)}rad)`; }
      });
    }
    let raf = 0;
    function irVista(alvo, dur, depois) {
      cancelAnimationFrame(raf);
      if (ESTATICO || !dur) { vb = alvo.slice(); svg.setAttribute("viewBox", vb.join(" ")); posicionar(); depois && depois(); return; }
      const de = vb.slice(), t0 = performance.now(), meu = contador;
      const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      (function f(t) {
        if (meu !== contador) return;
        const p = Math.min(1, (t - t0) / dur), e = ease(p);
        vb = de.map((v, i) => v + (alvo[i] - v) * e); svg.setAttribute("viewBox", vb.join(" ")); posicionar();
        if (p < 1) raf = requestAnimationFrame(f); else depois && depois();
      })(t0);
    }
    const mostra = (o, on, dl, animar) => {
      if (o.on === on) return; o.on = on;
      o.el.classList.toggle("on", on);
      if (!animar || ESTATICO) { o.el.style.opacity = on ? 1 : 0; return; }
      o.el.animate([{ opacity: on ? 0 : 1, filter: on ? "blur(6px)" : "blur(0px)" }, { opacity: on ? 1 : 0, filter: "blur(0px)" }], { delay: on ? dl : 0, duration: on ? 800 : 400, fill: "both", easing: EASE });
    };
    const ufEls = [...svg.querySelectorAll(".uf.alvo")];
    let grupoTxt = -1;
    function texto(gp, animar) {
      if (gp === grupoTxt) return; grupoTxt = gp;
      const k = gp + 1;
      const novo = h("div", "cab-in", `${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}${titulo(d["titulo" + k] || "")}${d["texto" + k] ? `<p class="txt">${md(d["texto" + k])}</p>` : ""}`);
      trocar(c, novo, animar && !ESTATICO);
      if (animar && !ESTATICO) setTimeout(() => { const ca = ESTATICO; ESTATICO = false; animaCab(novo, 0); ESTATICO = ca; }, 0);
    }
    el._passo = (n, animar, inicial) => {
      const anima = animar && !ESTATICO;
      const gp = n <= 0 ? 0 : n === 1 ? 1 : 2;
      texto(gp, anima && !inicial);
      svg.classList.toggle("zoom", gp > 0);
      if (gp === 0) {
        irVista(vBR, anima && !inicial ? 1600 : 0);
        ufEls.forEach((u, i) => { const ordem = ufsAcesos.indexOf(u.dataset.uf); setTimeout(() => u.classList.add("aceso"), anima ? (inicial ? 1300 : 900) + ordem * 550 : 0); });
        pins.forEach(o => { const ordem = o.uf ? ufsAcesos.indexOf(o.uf) : ufsAcesos.length; mostra(o, o.grupo === 0, (inicial ? 1600 : 1300) + ordem * 550, anima); });
        prox.forEach(o => mostra(o, false, 0, anima));
      } else {
        ufEls.forEach(u => u.classList.add("aceso"));
        const jaPerto = Math.abs(vb[2] - vGSP[2]) < 1;
        pins.forEach(o => { if (o.grupo !== 1 && o.grupo !== 2) mostra(o, false, 0, anima); });
        const revela = () => {
          let k = 0;
          pins.forEach(o => { if (o.grupo === 1) mostra(o, true, anima ? 200 + (k++) * 500 : 0, anima); });
          prox.forEach(o => mostra(o, gp === 2 && o.idx < n - 1, anima ? 250 : 0, anima));
        };
        if (jaPerto || !anima) { irVista(vGSP, 0); revela(); }
        else irVista(vSP, 1500, () => irVista(vGSP, 1500, revela));
      }
    };
    posicionar();
    return () => {
      const ci = c.querySelector(".cab-in"); if (ci) animaCab(ci, 100);
      anim(svg, [{ opacity: 0, transform: "scale(.96)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 150, duration: 1300 });
    };
  };

  /* -------- COORDENADORES: chamada, um por clique -------- */
  R.coordenadores = (s, el) => {
    const d = s.dados;
    el.classList.add("t-coord");
    const itens = (d.itens || []).slice(0, 5);
    el.innerHTML = `<div class="topo">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}<div class="ttl">${md(d.titulo || "")}</div></div><div class="grade-c"></div>`;
    const g = el.querySelector(".grade-c");
    g.style.gridTemplateColumns = `repeat(${Math.max(1, itens.length)},1fr)`;
    itens.forEach(it => {
      const lj = listaTxt(it.lojas);
      g.appendChild(h("div", "co vidro", `<span class="brilho" style="--d:9999s"></span><div class="foto">${it.foto ? `<img src="${esc(it.foto)}" alt="">` : `<span class="ini">${esc(iniciais(it.nome))}</span>`}</div>
        <div class="nm">${esc(it.nome)}</div>${it.regiao ? `<div class="rg">${esc(it.regiao)}</div>` : ""}<div class="ct">${lj.length} ${lj.length === 1 ? "loja" : "lojas"}</div>
        <ul class="${lj.length > 4 ? "duas" : ""}">${lj.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`));
    });
    const cards = [...g.children];
    const todos = d.revelar === "todos";
    el._passo = (k, animar, inicial) => {
      cards.forEach((c, i) => {
        const on = todos || i <= k, era = c.classList.contains("aberto");
        c.classList.toggle("aberto", on);
        if (on && !era && animar && !ESTATICO) {
          const dl = (todos ? 300 + i * 220 : 0) + (inicial ? 1000 + i * 140 : 0);
          anim(c.querySelector(".foto"), [{ opacity: 0, transform: "scale(.4)", filter: "blur(12px)" }, { opacity: 1, transform: "scale(1.08)", filter: "blur(0px)", offset: .7 }, { opacity: 1, transform: "none" }], { delay: dl + 100, duration: 1000 });
          [".nm", ".rg", ".ct"].forEach((q, j) => surge(c.querySelector(q), dl + 450 + j * 120, 800, 10));
          c.querySelectorAll("li").forEach((li, j) => anim(li, [{ opacity: 0, transform: "translateY(8px) scale(.9)" }, { opacity: 1, transform: "none" }], { delay: dl + 800 + j * 70, duration: 600 }));
          anim(c, [{ boxShadow: "0 0 0 rgba(226,165,68,0)" }, { boxShadow: "0 0 60px rgba(226,165,68,.5)" }, { boxShadow: "0 0 22px rgba(226,165,68,.2)" }], { delay: dl, duration: 1800, fill: "none" });
          faiscas(c, [[22, 12], [78, 30]], dl + 600, 300);
        }
      });
    };
    return () => {
      surge(el.querySelector(".kick"), 100, 800, 0);
      anim(el.querySelector(".ttl"), [{ opacity: 0, filter: "blur(10px)", letterSpacing: ".3em" }, { opacity: 1, filter: "blur(0px)", letterSpacing: ".02em" }], { delay: 200, duration: 1300 });
      cards.forEach((c, i) => morph(c, 400 + i * 140, 1000));
    };
  };

  /* -------- CRONÔMETRO: intervalo com sinal sonoro -------- */
  R.cronometro = (s, el) => {
    const d = s.dados;
    el.classList.add("t-crono");
    const c = h("div", "cab"); el.appendChild(c);
    const r = h("div", "relogio-c", `<div class="dg"><span class="mm">15</span><span class="dp">:</span><span class="ss">00</span></div>
      <div class="trilho"><span class="enche"><i class="cabeca"></i></span></div><div class="rodape"><span class="vt"></span><span class="tot"></span></div>`);
    el.appendChild(r);
    let fimMostrado = null;
    function cab(fim) {
      if (fim === fimMostrado) return; fimMostrado = fim;
      c.innerHTML = `${(fim ? d.sobretitulo_fim : d.sobretitulo) ? `<div class="kick">${esc(fim ? d.sobretitulo_fim : d.sobretitulo)}</div>` : ""}${titulo(fim ? (d.titulo_fim || "") : (d.titulo || ""))}${!fim && d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}`;
    }
    const pad = n => String(n).padStart(2, "0");
    el._crono = () => {
      const durPad = Math.max(1, (+d.minutos || 15) * 60);
      const cr = crono && crono.dur ? crono : { dur: durPad, resto: durPad, rodando: false };
      const resto = cr.rodando ? Math.max(0, (cr.fim - Date.now()) / 1000) : Math.max(0, +cr.resto || 0);
      const seg = Math.ceil(resto - 0.001);
      r.querySelector(".mm").textContent = pad(Math.floor(seg / 60));
      r.querySelector(".ss").textContent = pad(seg % 60);
      r.querySelector(".enche").style.width = (resto / Math.max(1, cr.dur) * 100) + "%";
      const acabou = seg <= 0 && (cr.rodando || +cr.resto === 0);
      el.classList.toggle("fim", acabou);
      el.classList.toggle("final", !acabou && seg <= 60);
      el.classList.toggle("pausado", !cr.rodando && !acabou);
      const volta = new Date(cr.rodando ? cr.fim : Date.now() + resto * 1000);
      r.querySelector(".vt").innerHTML = acabou ? "" : `${esc(d.rotulo_volta || "Voltamos às")} <b>${pad(volta.getHours())}:${pad(volta.getMinutes())}</b>`;
      r.querySelector(".tot").textContent = `${Math.round(cr.dur / 60)} min`;
      cab(acabou);
      return acabou;
    };
    el._crono();
    return () => {
      animaCab(c, 100);
      anim(r.querySelector(".dg"), [{ opacity: 0, transform: "scale(.9)", filter: "blur(14px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 300, duration: 1300 });
      anim(r.querySelector(".trilho"), [{ transform: "scaleX(0)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: 800, duration: 1200 });
      surge(r.querySelector(".rodape"), 1200, 800, 6);
    };
  };

  /* som do fim do intervalo: sino sintetizado (funciona offline, sem arquivo) */
  let audioCtx = null;
  function ctxAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === "suspended") audioCtx.resume(); } catch (e) {} return audioCtx; }
  function tocarAlarme(tipo) {
    const A = ctxAudio(); if (!A || tipo === "nenhum") return;
    const t0 = A.currentTime + .05, out = A.createGain(); out.gain.value = .9; out.connect(A.destination);
    const nota = (f, ini, dur, g, forma = "sine") => { const o = A.createOscillator(), a = A.createGain(); o.type = forma; o.frequency.value = f;
      a.gain.setValueAtTime(0, ini); a.gain.linearRampToValueAtTime(g, ini + .012); a.gain.exponentialRampToValueAtTime(.0001, ini + dur); o.connect(a); a.connect(out); o.start(ini); o.stop(ini + dur + .05); };
    if (tipo === "alarme") { for (let i = 0; i < 9; i++) nota(i % 2 ? 880 : 1175, t0 + i * .32, .26, .35, "square"); return; }
    [0, 1.6, 3.2].forEach((o, k) => [[659.25, .34], [987.77, .2], [1318.5, .12], [1975.5, .05]].forEach(([f, g]) => nota(k === 1 ? f * 1.122 : f, t0 + o, 3.2, g)));
  }
  let alarmeDe = null;
  setInterval(() => {
    const el = cena.lastElementChild;
    if (!el || !el._crono) return;
    const acabou = el._crono();
    if (!PREVIEW && acabou && crono && crono.rodando && alarmeDe !== crono.fim) {
      alarmeDe = crono.fim;
      const s = slidesAtivos()[atual];
      tocarAlarme(s && s.dados && s.dados.som || "sino");
    }
  }, 200);

  /* =================================================== MELHORES DO ANO (v11) */
  const PR = "midia/premio/";
  const numPct = v => { const m = String(v || "").match(/(\d+)(?:[.,](\d+))?/); return m ? { n: parseFloat(m[1] + "." + (m[2] || "0")), dec: m[2] ? m[2].length : 0, suf: String(v).replace(/[\d.,\s]/g, "") } : null; };
  function fxVideo(el, src, { delay = 0, cls = "fx-video", taxa = 1 } = {}) {   // vídeo de efeito (fundo preto) misturado por "screen"
    if (PREVIEW || ESTATICO) return null;
    const v = h("video", cls); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = src; v.playbackRate = taxa;
    el.appendChild(v);
    const meu = contador;
    setTimeout(() => { if (meu === contador) v.play().catch(() => {}); }, delay);
    v.addEventListener("ended", () => { v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" }); setTimeout(() => { try { v.removeAttribute("src"); v.load(); } catch (e) {} v.remove(); }, 450); });   // v28: sai da cena (a mistura "screen" custava a cada quadro)
    return v;
  }
  function confete(el, { d0 = 0, dur = 7000, qtd = 140 } = {}) {    // chuva de papel dourado (canvas, leve)
    if (PREVIEW || ESTATICO) return;
    const c = h("canvas", "confete"); c.width = 1536; c.height = 512; el.appendChild(c);
    const g = c.getContext("2d"), meu = contador;
    const cores = ["#FFF1C9", "#EDCA83", "#E2A544", "#C98B3C", "#FFFFFF", "#B9862F"];
    const P = Array.from({ length: qtd }, (_, i) => ({ x: Math.random() * 1536, y: -20 - Math.random() * 520, w: 5 + Math.random() * 7, hh: 8 + Math.random() * 12,
      vy: 1.1 + Math.random() * 2.2, vx: -.6 + Math.random() * 1.2, r: Math.random() * 6.28, vr: -.12 + Math.random() * .24, f: Math.random() * 6.28, cor: cores[i % cores.length] }));
    let t0 = null;
    function quadro(t) {
      if (meu !== contador || !c.isConnected) return;
      if (t0 == null) t0 = t;
      const e = t - t0 - d0;
      g.clearRect(0, 0, 1536, 512);
      if (e > 0) {
        const fade = Math.max(0, Math.min(1, (dur - e) / 1500));
        P.forEach(p => {
          p.y += p.vy; p.x += p.vx + Math.sin(p.f += .04) * .6; p.r += p.vr;
          if (p.y > 530 && e < dur - 2500) { p.y = -20; p.x = Math.random() * 1536; }
          g.save(); g.globalAlpha = .9 * fade; g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(p.f * 1.7)) * .9 + .1);
          g.fillStyle = p.cor; g.fillRect(-p.w / 2, -p.hh / 2, p.w, p.hh); g.restore();
        });
        if (e > dur) { c.remove(); return; }
      }
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
  }
  const ouroTexto = (t, cls = "") => `<span class="ouro ${cls}" data-t="${esc(t)}">${esc(t)}</span>`;

  /* ouro 3D com reflexo que atravessa de tempos em tempos */
  function ouroW(cv, cls = "") {
    const w = h("span", "ouroW " + cls); w.appendChild(cv);
    const c2 = document.createElement("canvas"); c2.width = cv.width; c2.height = cv.height; c2.style.width = cv.style.width; c2.style.height = cv.style.height;
    { const g2 = c2.getContext("2d"); g2.filter = "brightness(1.9) saturate(.7)"; g2.drawImage(cv, 0, 0); } c2.className = "reflexo"; w.appendChild(c2);   // v28: brilho já desenhado (sem filtro CSS por quadro)
    return w;
  }
  function ouroAjustado(txt, { max = 1400, tam = 90, min = 30, peso = 700, track = 0, bisel } = {}) {
    let t = tam; while (t > min && Ouro3D.medir(txt, { tam: t, peso, track }) > max) t -= 2;
    return Ouro3D.texto(txt, { tam: t, peso, track, bisel });
  }
  const limpo = t => String(t || "").replace(/\*\*/g, "");

  /* -------- ABERTURA DO PRÊMIO: vídeo com a logo integrada (abertura + loop sem emenda) -------- */
  R.abertura_premio = (s, el) => {
    const d = s.dados;
    el.classList.add("t-abpremio");
    const intro = d.video_intro || PR + "abertura_intro.mp4", loopV = d.video_loop || PR + "abertura_loop.mp4";
    if (PREVIEW) { el.innerHTML = `<img class="cp-vid on" src="${esc(d.poster || PR + "abertura_poster.jpg")}" alt="">`; return; }
    const v1 = h("video", "cp-vid"), v2 = h("video", "cp-vid");
    [v1, v2].forEach(v => { v.muted = true; v.playsInline = true; v.preload = "auto"; el.appendChild(v); });
    v1.src = intro; v2.src = loopV; v2.loop = true;
    const meu = contador;
    const paraLoop = () => { if (meu !== contador || v2.classList.contains("on")) return; v2.currentTime = 0; v2.play().catch(() => {}); v2.classList.add("on"); setTimeout(() => v1.classList.remove("on"), 120); };
    if (ESTATICO) { v2.classList.add("on"); v2.play().catch(() => {}); return; }
    v1.classList.add("on"); v1.play().catch(() => {});
    if (v1.requestVideoFrameCallback) {
      const cb = (n, m) => { if (meu !== contador) return; if (v1.duration && m.mediaTime >= v1.duration - 0.07) paraLoop(); else v1.requestVideoFrameCallback(cb); };
      v1.requestVideoFrameCallback(cb);
    }
    v1.addEventListener("ended", paraLoop);
  };

  /* -------- ANÚNCIO: "Destaque em Móvel" → "111%" → "o consultor destaque em Móvel é..." -------- */
  R.anuncio = (s, el) => {
    const d = s.dados;
    el.classList.add("t-anuncio");
    let p = numPct(d.valor);
    if (p) { const m = String(d.valor).match(/^\s*\d+(?:[.,]\d+)?/); if (m) p.suf = String(d.valor).slice(m[0].length); }   // "10/11" conta até 10 e mantém "/11"
    el.innerHTML = `<div class="fase f1"><div class="kick-b">${esc(d.sobretitulo || "")}</div><div class="tt"></div></div>
      <div class="fase f2">${d.rotulo_valor ? `<div class="rot-v">${esc(d.rotulo_valor)}</div>` : ""}<div class="num-p"></div><div class="frase">${esc(limpo(d.frase))}<span class="pts"><i>.</i><i>.</i><i>.</i></span></div></div>`;
    $("#veu").classList.add("centro");
    const tt = el.querySelector(".tt");
    tt.appendChild(ouroW(ouroAjustado(limpo(d.titulo).toUpperCase(), { max: 1380, tam: +d.tamanho || 96, track: 2 })));
    const N = Ouro3D.numero(+d.tamanho_numero || 230, { track: -2 });
    const caixa = el.querySelector(".num-p"), wN = h("span", "ouroW"); wN.appendChild(N.el); caixa.appendChild(wN);
    const final = () => { N.set(d.valor || ""); };
    return () => {
      const troca = Math.max(1.5, +d.troca || 4.6) * 1000;
      if (ESTATICO) { el.querySelector(".f1").style.opacity = 0; final(); return; }
      fxVideo(el, PR + "explosao.mp4", { delay: 0, taxa: .9 });
      const f1 = el.querySelector(".f1");
      anim(f1.querySelector(".kick-b"), [{ opacity: 0, letterSpacing: "1.2em", filter: "blur(8px)" }, { opacity: 1, letterSpacing: ".72em", filter: "blur(0px)" }], { delay: 500, duration: 1800 });
      anim(tt, [{ opacity: 0, transform: "scale(1.08)", filter: "blur(16px) brightness(1.8)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }], { delay: 700, duration: 1900, easing: "cubic-bezier(.2,.7,.2,1)" });
      anim(f1, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(14px)" }], { delay: troca, duration: 900, easing: "ease-in" });
      const f2 = el.querySelector(".f2");
      anim(caixa, [{ opacity: 0, transform: "scale(.9)", filter: "blur(16px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: troca + 500, duration: 1500, easing: "cubic-bezier(.2,.7,.2,1)" });
      const rv = f2.querySelector(".rot-v"); if (rv) anim(rv, [{ opacity: 0, letterSpacing: ".9em", filter: "blur(6px)" }, { opacity: 1, letterSpacing: ".5em", filter: "blur(0px)" }], { delay: troca + 300, duration: 1400 });
      if (p) {
        N.set("0" + p.suf);
        const meu = contador;
        setTimeout(() => {
          const t0 = performance.now(), D = 2300;
          (function f(t) {
            if (meu !== contador) return;
            const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 4);
            N.set((p.n * e).toFixed(p.dec).replace(".", ",") + p.suf);
            if (k < 1) requestAnimationFrame(f); else {
              final();
              const c2 = document.createElement("canvas"); c2.width = N.el.width; c2.height = N.el.height; c2.style.width = N.el.style.width; c2.style.height = N.el.style.height;
              { const g2 = c2.getContext("2d"); g2.filter = "brightness(1.9) saturate(.7)"; g2.drawImage(N.el, 0, 0); } c2.className = "reflexo"; wN.appendChild(c2);
            }
          })(t0);
        }, troca + 500);
      } else final();
      anim(f2.querySelector(".frase"), [{ opacity: 0, letterSpacing: ".55em", filter: "blur(8px)" }, { opacity: 1, letterSpacing: ".3em", filter: "blur(0px)" }], { delay: troca + 2300, duration: 1700 });
    };
  };

  /* -------- VENCEDOR: revelação com foto, nome e números -------- */
  R.vencedor = (s, el) => {
    const d = s.dados;
    el.classList.add("t-vencedor");
    if (d.grande) el.classList.add("do-ano");
    const nomes = String(d.nome || "").trim().split(/\s+/);
    const l1 = nomes.slice(0, 1).join(" "), l2 = nomes.slice(1).join(" ");
    const st = (d.numeros || []).slice(0, 3);
    el.innerHTML = `<div class="foto-v">${d.foto ? `<img src="${esc(d.foto)}" alt="">` : ""}</div>
      <div class="tx-v">
        <div class="kick-b">${esc(d.sobretitulo || "")}</div>
        <div class="pilar"></div>
        <div class="nome"></div>
        ${d.loja ? `<div class="loja-v"><span class="ic">${icone("loja")}</span>${esc(d.loja)}</div>` : ""}
        <div class="nums-v">${st.map(n => `<div class="nv"><b>${esc(n.v)}</b><small>${esc(n.r)}</small></div>`).join("")}</div>
      </div><div class="flash"></div>`;
    $("#veu").classList.add("centro");
    el.querySelector(".pilar").appendChild(ouroW(Ouro3D.texto(String(d.pilar || "").toUpperCase(), { tam: d.grande ? 40 : 34, track: 5 })));
    const tamN = +d.tamanho || (d.grande ? 90 : 82);
    let t = tamN; while (t > 40 && Math.max(Ouro3D.medir(l1.toUpperCase(), { tam: t, peso: 800 }), Ouro3D.medir(l2.toUpperCase(), { tam: t, peso: 800 })) > 790) t -= 2;
    const nm = el.querySelector(".nome");
    [l1, l2].filter(Boolean).forEach(l => { const w = ouroW(Ouro3D.texto(l.toUpperCase(), { tam: t, peso: 800, bisel: t * .055 })); w.classList.add("ln-n"); nm.appendChild(w); });
    return () => {
      fxVideo(el, PR + "explosao.mp4", { delay: 0 });
      anim(el.querySelector(".flash"), [{ opacity: .9 }, { opacity: 0 }], { delay: 0, duration: 1400, easing: "ease-out" });
      anim(el.querySelector(".foto-v img"), [{ opacity: 0, transform: "translateY(60px) scale(.96)", filter: "blur(14px) brightness(1.8)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }],
        { delay: 450, duration: 2000, easing: "cubic-bezier(.2,.7,.2,1)" });
      anim(el.querySelector(".kick-b"), [{ opacity: 0, letterSpacing: "1em", filter: "blur(8px)" }, { opacity: 1, letterSpacing: ".5em", filter: "blur(0px)" }], { delay: 900, duration: 1400 });
      anim(el.querySelector(".pilar"), [{ opacity: 0, transform: "translateY(10px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: 1100, duration: 1200 });
      el.querySelectorAll(".nome .ln-n").forEach((n, i) => anim(n, [{ opacity: 0, transform: "translateY(.3em) scale(1.05)", filter: "blur(14px) brightness(1.8)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }],
        { delay: 1400 + i * 350, duration: 1500, easing: "cubic-bezier(.2,.7,.2,1)" }));
      surge(el.querySelector(".loja-v"), 2400, 900, 8);
      el.querySelectorAll(".nv").forEach((n, i) => { morph(n, 2700 + i * 200, 1000); surge(n.querySelector("b"), 3000 + i * 200, 800, 6); surge(n.querySelector("small"), 3100 + i * 200, 800, 4); });
      confete(el, { d0: 600, dur: +d.confete_ms || 9000, qtd: d.grande ? 220 : 150 });
    };
  };

  /* -------- RANKING OFICIAL -------- */
  R.ranking = (s, el) => {
    const d = s.dados;
    el.classList.add("t-ranking");
    el.appendChild(cabecalho(d));
    const it = (d.itens || []).slice(0, 15), rot = d.rotulos || [];
    const cols = it.length > 10 ? 3 : (it.length > 5 ? 2 : 1);
    const g = h("div", "rk c" + cols);
    g.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    g.style.gridTemplateRows = cols === 1 ? `repeat(${it.length || 1},84px)` : `repeat(${Math.ceil(it.length / cols) || 1},1fr)`;
    g.style.gridAutoFlow = "column";
    it.forEach((x, i) => {
      const ok = x.ok === true || x.ok === "true" ? `<i class="okv">${CHECK}</i>` : (x.ok === false || x.ok === "false" ? `<i class="nok"></i>` : "");
      g.appendChild(h("div", "lin vidro" + (i === 0 ? " pri" : "") + (i < 3 ? " top m" + (i + 1) : ""), `<span class="brilho" style="--d:${i === 0 ? 2.6 : 9999}s"></span>
        <span class="ps">${i + 1}º</span><span class="qm"><b>${esc(x.nome)}</b><small>${esc(x.loja || "")}</small></span>
        <span class="vs1"><b>${esc(x.v1 || "")}</b>${x.v2 || x.v3 || ok ? `<small>${ok}${x.v2 ? `<em>${esc(x.v2)}</em>${rot[1] ? ` ${esc(rot[1])}` : ""}` : ""}${x.v3 ? ` · <em>${esc(x.v3)}</em>${rot[2] ? ` ${esc(rot[2])}` : ""}` : ""}</small>` : ""}</span>`));
    });
    el.appendChild(g);
    if (rot[0]) el.querySelector(".cab").insertAdjacentHTML("beforeend", `<div class="leg-rk"><b>Valor em destaque:</b> ${esc(rot[0])}</div>`);
    return () => {
      animaCab(el.querySelector(".cab"));
      surge(el.querySelector(".leg-rk"), 900, 800, 6);
      g.querySelectorAll(".lin").forEach((l, i) => {
        const dl = 300 + i * 90;
        morph(l, dl, 900);
        anim(l.querySelector(".ps"), POP, { delay: dl + 350, duration: 650 });
        anim(l.querySelector(".qm"), [{ opacity: 0, transform: "translateX(12px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 400, duration: 700 });
        surge(l.querySelector(".vs1"), dl + 500, 700, 0);
      });
      faiscas(g.querySelector(".lin.pri"), [[10, 20], [90, 70]], 1400, 600);
    };
  };

  /* -------- TRILHA SONORA POR SLIDE -------- */
  let trilhaEl = null, trilhaChave = "";
  function fadeAudio(a, para, ms, fim) {
    const de = a.volume, t0 = performance.now();
    (function f(t) { const k = Math.min(1, (t - t0) / ms); try { a.volume = Math.max(0, Math.min(1, de + (para - de) * k)); } catch (e) {} if (k < 1) requestAnimationFrame(f); else fim && fim(); })(t0);
  }
  function trilha(s, remontagem) {
    if (PREVIEW) return;
    const espera = s && s.audio && s.audio_no_clique && passo < SMPassos(s) - 1;   // toca só quando o passador avançar
    const arq = (s && !espera && s.audio) || "";
    const chave = arq ? arq + "|" + s.id + "|" + (s.audio_inicio || 0) : "";
    const continua = trilhaEl && arq && (chave === trilhaChave || (s.audio_continuar && trilhaEl._arq === arq));
    if (continua) {                                                // mesma música: continua tocando
      trilhaChave = chave;
      const vol = s.audio_volume == null ? 1 : +s.audio_volume; if (Math.abs(trilhaEl.volume - vol) > .01) fadeAudio(trilhaEl, vol, 500);
      return;
    }
    if (remontagem && !arq && !trilhaEl) return;
    if (trilhaEl) { const a = trilhaEl; fadeAudio(a, 0, +((s && s.audio_saida) || 900), () => { a.pause(); a.removeAttribute("src"); a.load(); }); trilhaEl = null; trilhaChave = ""; }
    if (!arq) return;
    const a = new Audio(); a.preload = "auto"; a.src = arq; a.loop = s.audio_loop !== false; a.volume = 0;
    const ini = +s.audio_inicio || 0, vol = s.audio_volume == null ? 1 : +s.audio_volume;
    const comeca = () => { if (ini) try { a.currentTime = ini; } catch (e) {} if (liberado) a.play().then(() => fadeAudio(a, vol, +s.audio_entrada || 900)).catch(() => {}); };
    if (a.readyState >= 1) comeca(); else a.addEventListener("loadedmetadata", comeca, { once: true });
    a._vol = vol; a._ent = +s.audio_entrada || 900; a._arq = arq; a._id = Math.random().toString(36).slice(2, 7);
    trilhaEl = a; trilhaChave = chave;
  }

  /* =================================================== INTERLOJAS (v15) */
  const ESCUDO = (cor1, cor2, sigla) => `<svg class="escudo" viewBox="0 0 100 116"><defs><linearGradient id="gE${cor1.slice(1)}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${cor1}"/><stop offset="1" stop-color="${cor2}"/></linearGradient></defs>
    <path d="M50 3 92 16v38c0 28-18 48-42 59C26 102 8 82 8 54V16z" fill="url(#gE${cor1.slice(1)})" stroke="rgba(255,255,255,.85)" stroke-width="3"/>
    <path d="M50 12 84 22v32c0 23-14 40-34 50-20-10-34-27-34-50V22z" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>
    <text x="50" y="66" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="30" fill="#fff">${esc(sigla)}</text></svg>`;
  const BOLA = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#fff" stroke="#1a1a1a" stroke-width="1"/><path d="M12 7.2l3.3 2.4-1.3 3.9h-4l-1.3-3.9z" fill="#1a1a1a"/><path d="M12 7.2V3.5M15.3 9.6l3.6-1.2M14 13.5l2.3 3.1M10 13.5l-2.3 3.1M8.7 9.6 5.1 8.4" stroke="#1a1a1a" stroke-width="1"/></svg>';

  /* -------- PLACAR: loja contra loja, jogos diários, pontos acumulados -------- */
  R.placar = (s, el) => {
    const d = s.dados;
    el.classList.add("t-placar");
    el.appendChild(cabecalho(d));
    const A = d.time_a || {}, B = d.time_b || {};
    const chips = (d.itens || []).slice(0, 4);
    const st = h("div", "palco-pl", `
      <div class="jogo vidro"><span class="brilho" style="--d:2.2s"></span>
        <div class="tm a">${ESCUDO("#8E5BFF", "#3B1C8C", A.sigla || "A")}<b>${esc(A.nome || "")}</b></div>
        <div class="pl"><span class="g ga">0</span><i>×</i><span class="g gb">0</span><small>${esc(d.rotulo_placar || "")}</small></div>
        <div class="tm b">${ESCUDO("#B5F23D", "#2F7A14", B.sigla || "B")}<b>${esc(B.nome || "")}</b></div>
      </div>
      <div class="chips-pl">${chips.map(c => `<div class="ch vidro"><span class="bola">${icone(c.icone)}</span><span><b>${esc(c.titulo)}</b>${c.texto ? `<small>${esc(c.texto)}</small>` : ""}</span></div>`).join("")}</div>`);
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      const j = st.querySelector(".jogo"); morph(j, 250, 1100);
      anim(st.querySelector(".tm.a"), [{ opacity: 0, transform: "translateX(-60px) rotate(-8deg)" }, { opacity: 1, transform: "none" }], { delay: 650, duration: 900 });
      anim(st.querySelector(".tm.b"), [{ opacity: 0, transform: "translateX(60px) rotate(8deg)" }, { opacity: 1, transform: "none" }], { delay: 650, duration: 900 });
      anim(st.querySelector(".pl i"), POP, { delay: 1100, duration: 700 });
      surge(st.querySelector(".pl small"), 1300, 700, 4);
      const ga = st.querySelector(".ga"), gb = st.querySelector(".gb"), na = +A.gols || 0, nb = +B.gols || 0;
      if (ESTATICO) { ga.textContent = na; gb.textContent = nb; }
      else {
        const meu = contador; let k = 0; const seq = [];
        for (let i = 0; i < Math.max(na, nb); i++) { if (i < na) seq.push("a"); if (i < nb) seq.push("b"); }
        seq.forEach((q, i) => setTimeout(() => {
          if (meu !== contador) return;
          const alvo = q === "a" ? ga : gb; alvo.textContent = +alvo.textContent + 1;
          alvo.animate([{ transform: "scale(1.5)", color: "#fff", textShadow: "0 0 30px #B5F23D" }, { transform: "none" }], { duration: 500, easing: "cubic-bezier(.2,.7,.2,1)" });
          k++;
        }, 1500 + i * 330));
      }
      st.querySelectorAll(".ch").forEach((c, i) => { morph(c, 1600 + i * 180, 900); anim(c.querySelector(".bola"), POP, { delay: 2000 + i * 180, duration: 700 }); });
    };
  };

  /* -------- GOLS: cada pilar que bate a meta do dia é gol -------- */
  R.gols = (s, el) => {
    const d = s.dados;
    el.classList.add("t-gols");
    el.appendChild(cabecalho(d));
    const meta = +d.meta || 100, ps = (d.pilares || []).slice(0, 9);
    const esc_ = Math.max(160, ...ps.map(p => +p.pct || 0)) * 1.05;
    const st = h("div", "palco-g vidro", `<span class="brilho" style="--d:2.5s"></span>
      <div class="topo-g"><b>${esc(d.loja || "")}</b><span class="tot"><small>GOLS</small><em>0</em></span></div>
      <div class="lin-g cab-g"><span>Pilar</span><span>% da meta do dia</span><span>Gol</span></div>
      ${ps.map(p => { const v = +p.pct || 0, ok = v >= meta; return `<div class="lin-g${ok ? " ok" : ""}"><span class="nm">${esc(p.nome)}</span>
        <span class="tr"><i style="--w:${Math.min(100, v / esc_ * 100)}%"></i><em>${String(p.pct).replace(".", ",")}%</em></span><span class="gl">${ok ? BOLA : "<s>—</s>"}</span></div>`; }).join("")}
      <span class="linha-meta" style="--f:${meta / esc_}"><em>meta ${meta}%</em></span>`);
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(st, 200, 1000);
      surge(st.querySelector(".topo-g"), 600, 700, 6);
      surge(st.querySelector(".linha-meta"), 900, 700, 0);
      const tot = st.querySelector(".tot em"); let g = 0;
      st.querySelectorAll(".lin-g:not(.cab-g)").forEach((r, i) => {
        const dl = 900 + i * 380;
        surge(r.querySelector(".nm"), dl, 500, 0);
        const bar = r.querySelector(".tr i");
        anim(bar, [{ width: "0%" }, { width: getComputedStyle(bar).getPropertyValue("--w") }], { delay: dl, duration: 700, easing: "cubic-bezier(.2,.7,.2,1)" });
        surge(r.querySelector(".tr em"), dl + 400, 400, 0);
        const gl = r.querySelector(".gl");
        if (r.classList.contains("ok")) {
          anim(gl, [{ opacity: 0, transform: "translateX(-90px) rotate(-360deg) scale(.6)" }, { opacity: 1, transform: "none" }], { delay: dl + 500, duration: 600, easing: "cubic-bezier(.2,.7,.2,1)" });
          if (ESTATICO) { g++; tot.textContent = g; }
          else { const meu = contador; setTimeout(() => { if (meu !== contador) return; g++; tot.textContent = g; tot.animate([{ transform: "scale(1.6)" }, { transform: "none" }], { duration: 450 }); r.animate([{ background: "rgba(181,242,61,.35)" }, { background: "rgba(181,242,61,.08)" }], { duration: 900, fill: "forwards" }); }, dl + 1050); }
        } else surge(gl, dl + 500, 400, 0);
      });
    };
  };

  /* -------- REGIÕES: com Fixa × sem Fixa, exemplos com barras e marcas de 100% e 150% -------- */
  R.regioes = (s, el) => {
    const d = s.dados;
    el.classList.add("t-regioes");
    el.appendChild(cabecalho(d));
    const ex = (d.exemplos || []).slice(0, 4), lim = (d.limites || [100, 150]).map(Number), esc_ = +d.escala || 180;
    const st = h("div", "palco-r", `
      <div class="vs-r"><div class="rg a vidro">${ESCUDO("#8E5BFF", "#3B1C8C", "C/F")}<b>${esc(d.regiao_a || "")}</b><small>${esc(d.regiao_a_txt || "")}</small></div>
        <i>VS</i><div class="rg b vidro">${ESCUDO("#B5F23D", "#2F7A14", "S/F")}<b>${esc(d.regiao_b || "")}</b><small>${esc(d.regiao_b_txt || "")}</small></div></div>
      <div class="ex-r vidro"><span class="brilho" style="--d:2.8s"></span>
        <div class="escala">${lim.map(l => `<span style="left:${l / esc_ * 100}%">${l}%</span>`).join("")}</div>
        ${ex.map(e => `<div class="le"><span class="q">${esc(e.loja)}</span><span class="tr">${lim.map(l => `<b style="left:${l / esc_ * 100}%"></b>`).join("")}<i style="--w:${Math.min(100, (+e.pct || 0) / esc_ * 100)}%"></i><em>${esc(e.pct)}%</em></span>
          <span class="gs">${Array.from({ length: +e.gols || 0 }, () => BOLA).join("")}<small>${+e.gols || 0} ${(+e.gols || 0) === 1 ? "gol" : "gols"}</small></span></div>`).join("")}
      </div>`);
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      anim(st.querySelector(".rg.a"), [{ opacity: 0, transform: "translateX(-40px)" }, { opacity: 1, transform: "none" }], { delay: 300, duration: 900 });
      anim(st.querySelector(".rg.b"), [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }], { delay: 300, duration: 900 });
      anim(st.querySelector(".vs-r>i"), POP, { delay: 800, duration: 700 });
      morph(st.querySelector(".ex-r"), 900, 1000);
      surge(st.querySelector(".escala"), 1300, 600, 0);
      st.querySelectorAll(".le").forEach((r, i) => {
        const dl = 1500 + i * 650, bar = r.querySelector(".tr i");
        surge(r.querySelector(".q"), dl, 500, 0);
        anim(bar, [{ width: "0%" }, { width: getComputedStyle(bar).getPropertyValue("--w") }], { delay: dl + 100, duration: 900, easing: "cubic-bezier(.2,.7,.2,1)" });
        surge(r.querySelector(".tr em"), dl + 700, 400, 0);
        r.querySelectorAll(".gs svg").forEach((b, k) => anim(b, [{ opacity: 0, transform: "translateY(-30px) rotate(-200deg)" }, { opacity: 1, transform: "none" }], { delay: dl + 900 + k * 200, duration: 600, easing: "cubic-bezier(.2,.7,.2,1)" }));
        surge(r.querySelector(".gs small"), dl + 1000, 500, 0);
      });
    };
  };

  /* -------- PONTOS: vitória, empate, derrota, gol extra -------- */
  R.pontos = (s, el) => {
    const d = s.dados;
    el.classList.add("t-pontos");
    el.appendChild(cabecalho(d));
    const it = (d.itens || []).slice(0, 6);
    const st = h("div", "palco-pt", it.map(x => `<div class="lp vidro ${esc(x.tom || "")}"><span class="brilho" style="--d:9999s"></span>
      <span class="ic">${icone(x.icone || "trofeu")}</span><span class="tx"><b>${esc(x.rotulo)}</b>${x.texto ? `<small>${md(x.texto)}</small>` : ""}</span>
      <span class="pt"><em>${esc(x.pts)}</em><small>${esc(x.unidade || "pts")}</small></span></div>`).join(""));
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      st.querySelectorAll(".lp").forEach((r, i) => {
        const dl = 350 + i * 220;
        morph(r, dl, 900);
        anim(r.querySelector(".ic"), POP, { delay: dl + 400, duration: 700 });
        surge(r.querySelector(".tx"), dl + 450, 700, 8);
        anim(r.querySelector(".pt"), [{ opacity: 0, transform: "scale(1.8)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 600, duration: 700, easing: "cubic-bezier(.2,.7,.2,1)" });
      });
    };
  };

  /* =================================================== v16 · RESULTADOS, FALAMOS→FIZEMOS, SUBMETER, ESCALA, COORDENADORES */

  /* -------- PÓDIO: vagas na Convenção Vivo por colocação no PPL -------- */
  R.podio = (s, el) => {
    const d = s.dados;
    el.classList.add("t-podio");
    el.appendChild(cabecalho(d));
    const it = (d.itens || []).slice(0, 3);                 // [1º, 2º, 3º]
    const ordem = [1, 0, 2].filter(i => it[i]);              // desenha 2º | 1º | 3º
    const alt = [1, .74, .54];
    const st = h("div", "palco-pd", ordem.map(i => `<div class="col-pd p${i + 1}" style="--h:${alt[i]}">
        <div class="vg"><div class="num"></div><small>${esc(it[i].rotulo || "")}</small><div class="tk">${Array.from({ length: +it[i].vagas || 0 }, () => `<i>${icone("estrela")}</i>`).join("")}</div></div>
        <div class="degrau"><b>${esc(it[i].posicao || (i + 1) + "º")}</b><span>${esc(it[i].texto || "lugar")}</span></div></div>`).join("") +
      (d.nota ? `<div class="nota-pd">${md(d.nota)}</div>` : ""));
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      st.querySelectorAll(".col-pd").forEach((c, k) => {
        const i = ordem[k], dl = i === 0 ? 1300 : i === 1 ? 500 : 900;
        anim(c.querySelector(".degrau"), [{ transform: "scaleY(0)" }, { transform: "none" }], { delay: dl, duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
        surge(c.querySelector(".degrau b"), dl + 500, 600, 10);
        anim(c.querySelector(".vg"), [{ opacity: 0, transform: "translateY(20px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 500, duration: 900 });
        conta(c.querySelector(".num"), +it[i].vagas || 0, { suf: "", d: dl + 600, dur: 900 });
        c.querySelectorAll(".tk i").forEach((t, j) => anim(t, POP, { delay: dl + 900 + j * 160, duration: 600 }));
        if (i === 0) faiscas(c, [[20, 10], [80, 30], [50, 0]], dl + 1000, 300, 1.2);
      });
      surge(st.querySelector(".nota-pd"), 2300, 900, 8);
    };
  };

  /* -------- PLAQUINHAS: troféu em destaque + quem ainda tem chance -------- */
  R.plaquinhas = (s, el) => {
    const d = s.dados;
    el.classList.add("t-plaq");
    if ((d.lojas || []).length > 6) el.classList.add("dens");
    const lojas = (d.lojas || []).map(l => ({ nome: l.nome, meses: listaTxt(l.meses) })).sort((a, b) => b.meses.length - a.meses.length);
    const rest = Math.max(0, +d.restantes || 0), max = lojas.length ? lojas[0].meses.length : 0;
    lojas.forEach(l => { l.n = l.meses.length; l.vivo = l.n + rest >= max; l.lider = l.n === max; });
    el.innerHTML = `<div class="trof"><div class="spot"></div><img src="${esc(d.trofeu || "")}" alt=""><div class="base-luz"></div></div>
      <div class="info-pq"><div class="cab-in">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}${titulo(d.titulo)}${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}</div>
        <div class="lista-pq">${lojas.map(l => `<div class="lq ${l.vivo ? "vivo" : "fora"}${l.lider ? " lider" : ""}">
          <span class="nm">${esc(l.nome)}</span><span class="pl">${l.meses.map(m => `<i title="${esc(m)}"><em>${esc(m.slice(0, 3))}</em></i>`).join("")}${Array.from({ length: l.vivo ? rest : 0 }, () => `<i class="falta">?</i>`).join("")}</span>
          <span class="qt">${l.n}</span><span class="st">${l.lider ? esc(d.rotulo_lider || "Líder") : l.vivo ? esc(d.rotulo_vivo || "Ainda no game") : ""}</span></div>`).join("")}</div></div>`;
    return () => {
      const tr = el.querySelector(".trof img");
      anim(tr, [{ opacity: 0, transform: "translateY(40px) scale(.92)", filter: "blur(10px) brightness(1.8)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }], { delay: 200, duration: 1600, easing: "cubic-bezier(.2,.7,.2,1)" });
      anim(el.querySelector(".spot"), [{ opacity: 0, transform: "scaleX(.3)" }, { opacity: 1, transform: "none" }], { delay: 100, duration: 1400 });
      faiscas(el.querySelector(".trof"), [[30, 20], [72, 12], [62, 70], [26, 60]], 1400, 450, 1.3);
      animaCab(el.querySelector(".cab-in"), 300);
      el.querySelectorAll(".lq").forEach((l, i) => {
        const dl = 800 + i * 160;
        anim(l, [{ opacity: 0, transform: "translateX(24px)" }, { opacity: l.classList.contains("fora") ? .42 : 1, transform: "none" }], { delay: dl, duration: 700 });
        l.querySelectorAll(".pl i").forEach((p, k) => anim(p, [{ opacity: 0, transform: "translateY(-10px) rotateX(90deg)" }, { opacity: 1, transform: "none" }], { delay: dl + 250 + k * 90, duration: 500 }));
        surge(l.querySelector(".st"), dl + 700, 600, 0);
      });
    };
  };

  /* -------- VOCÊS FALARAM → O QUE FIZEMOS -------- */
  R.falamos = (s, el) => {
    const d = s.dados;
    el.classList.add("t-falamos");
    const nums = (d.numeros || []).slice(0, 3), fotos = listaTxt(d.fotos).slice(0, 6), leg = listaTxt(d.legendas);
    if (fotos.length > 4 || d.fotos_grandes) el.classList.add("fotos-g");
    el.innerHTML = `<div class="fal vidro"><span class="aspas">“</span><div class="kick">${esc(d.rotulo_falaram || "O que vocês falaram")}</div><div class="q">${md(d.falaram || "")}</div>${d.contador ? `<div class="ct">${esc(d.contador)}</div>` : ""}</div>
      <div class="seta"><i></i></div>
      <div class="fiz"><div class="kick">${esc(d.rotulo_fizemos || "O que já fizemos")}</div><div class="ft">${md(d.fizemos || "")}</div>${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}
        ${nums.length ? `<div class="nums-f">${nums.map(n => `<div class="nf"><b class="num"></b><small>${esc(n.rotulo)}</small></div>`).join("")}</div>` : ""}
        ${fotos.length ? `<div class="fotos-f">${fotos.map((f, i) => `<i style="background-image:url('${esc(f)}')">${leg[i] ? `<em>${esc(leg[i])}</em>` : ""}</i>`).join("")}</div>` : ""}</div>`;
    caber(el.querySelector(".fal .q"), 360, 210, 40, 22);
    return () => {
      const f = el.querySelector(".fal");
      morph(f, 150, 1000);
      surge(f.querySelector(".kick"), 500, 700, 0);
      anim(f.querySelector(".aspas"), POP, { delay: 450, duration: 700 });
      anim(f.querySelector(".q"), [{ opacity: 0, filter: "blur(8px)", transform: "translateY(10px)" }, { opacity: 1, filter: "blur(0px)", transform: "none" }], { delay: 650, duration: 900 });
      surge(f.querySelector(".ct"), 900, 600, 0);
      anim(el.querySelector(".seta i"), [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 1300, duration: 800, easing: "cubic-bezier(.2,.8,.2,1)" });
      const z = el.querySelector(".fiz");
      surge(z.querySelector(".kick"), 1700, 700, 0);
      anim(z.querySelector(".ft"), [{ opacity: 0, filter: "blur(12px)", transform: "translateX(20px)" }, { opacity: 1, filter: "blur(0px)", transform: "none" }], { delay: 1850, duration: 1100 });
      surge(z.querySelector(".txt"), 2200, 800, 8);
      z.querySelectorAll(".nf").forEach((n, i) => { const it = nums[i], p = numPct(it.v) || { n: 0, dec: 0, suf: "" }; const pre = String(it.v).trim().startsWith("+") ? "+" : "";
        surge(n, 2400 + i * 200, 700, 10); conta(n.querySelector("b"), p.n, { dec: p.dec, suf: p.suf.replace("+", ""), d: 2400 + i * 200, dur: 1200 }); if (pre) setTimeout(() => { const b = n.querySelector("b"); if (b && !b.textContent.startsWith("+")) b.insertAdjacentText("afterbegin", "+"); }, ESTATICO ? 0 : 3700 + i * 200); });
      z.querySelectorAll(".fotos-f i").forEach((p, i) => anim(p, [{ opacity: 0, transform: "translateY(16px) scale(.94)" }, { opacity: 1, transform: "none" }], { delay: 2500 + i * 150, duration: 800 }));
      faiscas(z, [[4, 10], [60, 4]], 2200, 500);
    };
  };

  /* -------- FLUXO: submeter a promoção -------- */
  R.fluxo = (s, el) => {
    const d = s.dados;
    el.classList.add("t-fluxo");
    el.appendChild(cabecalho(d));
    const et = (d.etapas || []).slice(0, 5), av = (d.avaliacao || []).slice(0, 3);
    const st = h("div", "palco-fx", `<div class="etapas">${et.map((e, i) => `${i ? '<span class="lig"><i></i></span>' : ""}<div class="et${i === 1 ? " foco" : ""}"><span class="ic">${icone(e.icone || "check")}</span><b>${esc(e.titulo)}</b>${e.texto ? `<small>${esc(e.texto)}</small>` : ""}</div>`).join("")}</div>
      ${av.length ? `<div class="aval vidro"><span class="brilho" style="--d:2.6s"></span><div class="kick">${esc(d.titulo_avaliacao || "")}</div><div class="its">${av.map(a => `<div class="ia"><span class="ok">${CHECK}</span><span><b>${esc(a.titulo)}</b>${a.texto ? `<small>${esc(a.texto)}</small>` : ""}</span></div>`).join("")}</div></div>` : ""}
      ${d.alerta ? `<div class="alerta"><span class="ic">${icone("alerta")}</span><b>${md(d.alerta)}</b></div>` : ""}`);
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      st.querySelectorAll(".et").forEach((e, i) => { const dl = 400 + i * 450; morph(e, dl, 900); anim(e.querySelector(".ic"), POP, { delay: dl + 350, duration: 700 }); surge(e.querySelector("b"), dl + 400, 700, 6); surge(e.querySelector("small"), dl + 500, 700, 6); });
      st.querySelectorAll(".lig i").forEach((l, i) => anim(l, [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 700 + i * 450, duration: 500 }));
      const a = st.querySelector(".aval"); if (a) { const d0 = 400 + et.length * 450; morph(a, d0, 900); surge(a.querySelector(".kick"), d0 + 300, 600, 0); a.querySelectorAll(".ia").forEach((x, i) => { surge(x, d0 + 450 + i * 200, 700, 8); anim(x.querySelector(".ok"), POP, { delay: d0 + 600 + i * 200, duration: 600 }); }); }
      const al = st.querySelector(".alerta"); if (al) { const d1 = 900 + et.length * 450 + 700; anim(al, [{ opacity: 0, transform: "scale(1.08)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: d1, duration: 900 });
        if (!ESTATICO) setTimeout(() => al.classList.add("pulsa"), d1 + 900); }
    };
  };

  /* -------- ESCALA: exemplo de loja com rodízio de folgas -------- */
  R.escala = (s, el) => {
    const d = s.dados;
    el.classList.add("t-escala");
    el.appendChild(cabecalho(d));
    const dias = listaTxt(d.dias || "SEG;TER;QUA;QUI;SEX;SÁB;DOM"), pess = (d.pessoas || []).slice(0, 7);
    const fixa = listaTxt(d.folga_todos || "DOM").map(x => x.toUpperCase());
    const st = h("div", "palco-es vidro", `<span class="brilho" style="--d:3s"></span>
      <div class="gr" style="grid-template-columns:150px repeat(${dias.length},1fr) 70px">
        <span></span>${dias.map(x => `<span class="hd${fixa.includes(x.toUpperCase()) ? " todos" : ""}">${esc(x)}</span>`).join("")}<span class="hd">Escala</span>
        ${pess.map(p => { const fg = listaTxt(p.folga).map(x => x.toUpperCase()); let t = 0, f = 0;
          const cel = dias.map(x => { const off = fixa.includes(x.toUpperCase()) || fg.includes(x.toUpperCase()); off ? f++ : t++; return `<span class="c ${off ? "fg" : "tb"}${fixa.includes(x.toUpperCase()) ? " todos" : ""}">${off ? esc(d.rotulo_folga || "Folga") : ""}</span>`; }).join("");
          return `<span class="nm">${esc(p.nome)}</span>${cel}<span class="tt">${t}x${f}</span>`; }).join("")}
      </div>
      ${d.legenda ? `<div class="leg">${md(d.legenda)}</div>` : ""}`);
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      morph(st, 200, 1000);
      st.querySelectorAll(".hd").forEach((x, i) => surge(x, 500 + i * 60, 500, 0));
      const ncol = dias.length;
      st.querySelectorAll(".nm").forEach((x, i) => surge(x, 700 + i * 120, 600, 0));
      st.querySelectorAll(".c").forEach((c, k) => { const r = Math.floor(k / ncol), col = k % ncol, dl = 800 + col * 110 + r * 60;
        anim(c, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { delay: dl, duration: 450 });
        if (c.classList.contains("fg")) anim(c, [{ boxShadow: "0 0 0 rgba(125,227,182,0)" }, { boxShadow: "0 0 24px rgba(125,227,182,.7)" }, { boxShadow: "0 0 8px rgba(125,227,182,.3)" }], { delay: dl + 1400 + (c.classList.contains("todos") ? 300 : 0), duration: 1400, fill: "none" }); });
      st.querySelectorAll(".tt").forEach((x, i) => anim(x, POP, { delay: 2400 + i * 120, duration: 600 }));
      surge(st.querySelector(".leg"), 2700, 800, 6);
    };
  };

  /* -------- COORDENADORES no estilo "speakers intro" -------- */
  const nomeCurto = n => String(n || "").trim();
  R.speakers_intro = (s, el) => {
    const d = s.dados;
    el.classList.add("t-spk", "intro");
    const it = (d.itens || []).slice(0, 5);
    el.innerHTML = `<div class="gig">${esc(d.fundo_texto || "")}</div>
      <div class="faixas">${it.map((p, i) => `<div class="fx-p" style="--i:${i}"><div class="ft" style="background-image:url('${esc(p.foto)}')"></div><div class="nm-p"><b>${esc(p.apelido || nomeCurto(p.nome).split(" ")[0])}</b><small>${esc(p.cargo || "")}</small></div></div>`).join("")}</div>
      <div class="tt-spk"><div class="kick">${esc(d.sobretitulo || "")}</div><h1>${esc(d.titulo || "")}</h1></div>
      <div class="riscos"><i></i><i></i><i></i><i></i></div>`;
    return () => {
      fxVideo(el, "midia/speakers/explosao.mp4", { delay: 0 });
      el.querySelectorAll(".fx-p").forEach((p, i) => { anim(p, [{ clipPath: "polygon(20% 0,20% 0,0 100%,0 100%)", opacity: .2 }, { clipPath: "polygon(20% 0,100% 0,80% 100%,0 100%)", opacity: 1 }], { delay: 300 + i * 200, duration: 1100, easing: "cubic-bezier(.7,0,.2,1)" });
        anim(p.querySelector(".ft"), [{ transform: "scale(1.25)" }, { transform: "scale(1.05)" }], { delay: 300 + i * 200, duration: 4000, easing: "cubic-bezier(.2,.7,.2,1)" });
        surge(p.querySelector(".nm-p"), 1300 + i * 200, 700, 10); });
      anim(el.querySelector(".tt-spk h1"), [{ opacity: 0, transform: "skewX(-10deg) translateX(-60px)", filter: "blur(10px)" }, { opacity: 1, transform: "skewX(-10deg)", filter: "blur(0px)" }], { delay: 1600, duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
      surge(el.querySelector(".tt-spk .kick"), 1900, 700, 0);
      anim(el.querySelector(".gig"), [{ opacity: 0, transform: "translateX(-80px)" }, { opacity: 1, transform: "none" }], { delay: 200, duration: 3000 });
      el.querySelectorAll(".riscos i").forEach((r, i) => anim(r, [{ transform: "translate(-120%,120%) rotate(-55deg)", opacity: 0 }, { opacity: 1, offset: .3 }, { transform: "translate(120%,-120%) rotate(-55deg)", opacity: 0 }], { delay: 200 + i * 260, duration: 1500, easing: "ease-in-out", fill: "none" }));
    };
  };
  R.speaker = (s, el) => {
    const d = s.dados;
    el.classList.add("t-spk", d.lado === "direita" ? "dir" : "esq");
    const lj = listaTxt(d.lojas);
    el.innerHTML = `<div class="gig">${esc(d.fundo_texto || "")}</div>
      <div class="foto-s"><div class="ft" style="background-image:url('${esc(d.foto)}');background-position:${esc(d.foto_posicao || "50% 30%")}"></div><div class="riscos"><i></i><i></i><i></i></div></div>
      <div class="tx-s"><div class="kick">${esc(d.sobretitulo || "")}</div><h1>${esc(d.nome || "")}</h1><div class="cg">${esc(d.cargo || "")}</div>
        ${lj.length ? `<div class="lj-s"><span class="lb">${esc(d.rotulo_lojas || "Lojas")} · ${lj.length}</span><div class="chips-s">${lj.map(x => `<span>${esc(x)}</span>`).join("")}</div></div>` : ""}</div>`;
    const h1 = el.querySelector(".tx-s h1"); caber(h1, 830, 170, +d.tamanho || 84, 40);
    return () => {
      fxVideo(el, "midia/speakers/explosao.mp4", { delay: 100 });
      fxVideo(el, "midia/speakers/faiscas.mp4", { delay: 900, cls: "fx-video fx-baixo" });
      const fs = el.querySelector(".foto-s");
      anim(fs, [{ clipPath: d.lado === "direita" ? "polygon(100% 0,100% 0,100% 100%,100% 100%)" : "polygon(0 0,0 0,0 100%,0 100%)" }, { clipPath: "polygon(0 0,100% 0,100% 100%,0 100%)" }], { delay: 150, duration: 1100, easing: "cubic-bezier(.7,0,.2,1)" });
      anim(fs.querySelector(".ft"), [{ transform: "scale(1.22)", filter: "grayscale(1) contrast(1.1) brightness(1.6)" }, { transform: "scale(1.04)", filter: "grayscale(1) contrast(1.1) brightness(1)" }], { delay: 150, duration: 5000, easing: "cubic-bezier(.2,.7,.2,1)" });
      fs.querySelectorAll(".riscos i").forEach((r, i) => anim(r, [{ transform: "translate(-140%,140%) rotate(-55deg)", opacity: 0 }, { opacity: 1, offset: .35 }, { transform: "translate(140%,-140%) rotate(-55deg)", opacity: 0 }], { delay: 700 + i * 240, duration: 1300, easing: "ease-in-out", fill: "none" }));
      const t = el.querySelector(".tx-s");
      surge(t.querySelector(".kick"), 800, 700, 0);
      anim(h1, [{ opacity: 0, transform: "skewX(-10deg) translateX(" + (d.lado === "direita" ? "-" : "") + "70px)", filter: "blur(12px)" }, { opacity: 1, transform: "skewX(-10deg)", filter: "blur(0px)" }], { delay: 900, duration: 1000, easing: "cubic-bezier(.2,.8,.2,1)" });
      anim(t.querySelector(".cg"), [{ opacity: 0, letterSpacing: ".6em" }, { opacity: 1, letterSpacing: ".28em" }], { delay: 1400, duration: 1000 });
      surge(t.querySelector(".lb"), 1800, 600, 0);
      t.querySelectorAll(".chips-s span").forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(10px) skewX(-10deg)" }, { opacity: 1, transform: "skewX(-10deg)" }], { delay: 1900 + i * 90, duration: 600 }));
      anim(el.querySelector(".gig"), [{ opacity: 0, transform: "translateX(" + (d.lado === "direita" ? "" : "-") + "90px)" }, { opacity: 1, transform: "none" }], { delay: 200, duration: 3500 });
    };
  };

  /* -------- COMPARATIVO: até 3 cartões lado a lado (escritório, rua, shopping…) -------- */
  R.comparativo = (s, el) => {
    const d = s.dados;
    el.classList.add("t-comp");
    el.appendChild(cabecalho(d));
    const cs = (d.cartoes || []).slice(0, 3);
    const st = h("div", "palco-c n" + cs.length, cs.map((c, i) => `<div class="cc vidro${c.destaque ? " foco" : ""}"><span class="brilho" style="--d:${2.4 + i * .4}s"></span>
        <div class="topo"><span class="ic">${icone(c.icone || "loja")}</span><b>${md(c.titulo || "")}</b></div>
        ${(c.linhas || [1, 2, 3].map(k => ({ rotulo: c["rotulo" + k], texto: c["texto" + k] })).filter(l => l.rotulo || l.texto)).map(l => `<div class="lc"><small>${esc(l.rotulo || "")}</small><span>${md(l.texto || "")}</span></div>`).join("")}</div>`).join(""));
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      st.querySelectorAll(".cc").forEach((c, i) => { const dl = 350 + i * 260; morph(c, dl, 1000); anim(c.querySelector(".ic"), POP, { delay: dl + 350, duration: 700 }); surge(c.querySelector(".topo b"), dl + 400, 700, 6);
        c.querySelectorAll(".lc").forEach((l, k) => { surge(l, dl + 650 + k * 180, 700, 8); }); });
    };
  };

  /* =================================================== v17 · SUPER COORDENADORES (heróis) */
  let _tinta = null;
  const TINTA = () => _tinta || (_tinta = [0, 1, 2].map(j => Array.from({ length: 38 }, (_, k) => { const i = new Image(); i.src = `midia/herois/tinta/${j}_${String(k).padStart(2, "0")}.png`; return i; })));
  const smJ = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  /* revela a imagem recortada dentro de um canvas com manchas de tinta (como no modelo "heroes") */
  function tinta(cv, src, { atraso = 0, dur = 1300, sem = 0 } = {}) {
    const img = new Image(); img.src = src;
    const ctx = cv.getContext("2d");
    const pronto = () => {
      const k = Math.min(1, 680 / (img.naturalHeight || 1000));          // resolução suficiente para o telão, menos trabalho por quadro
      const W = Math.round((img.naturalWidth || 800) * k), H = Math.round((img.naturalHeight || 1000) * k);
      /* v28: o brilho em volta da foto é desenhado uma vez dentro do canvas (antes era um filtro CSS recalculado a cada quadro) */
      const P = 34, cs = getComputedStyle(cv), hc = parseFloat(cs.height) || 540, bt = parseFloat(cs.bottom) || 0;
      cv.width = W + 2 * P; cv.height = H + 2 * P;
      cv.style.height = (hc * (H + 2 * P) / H) + "px"; cv.style.bottom = (bt - hc * P / H) + "px";
      const cor = (cs.getPropertyValue("--cor") || "#E2A544").trim() || "#E2A544";
      ctx.translate(P, P);
      const brilho = () => {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        ctx.save(); ctx.shadowColor = cor; ctx.shadowBlur = 24; ctx.globalAlpha = .75; ctx.drawImage(img, 0, 0, W, H); ctx.restore();
        ctx.save(); ctx.shadowColor = "rgba(255,255,255,.45)"; ctx.shadowBlur = 3; ctx.drawImage(img, 0, 0, W, H); ctx.restore();
      };
      if (ESTATICO) { brilho(); return; }
      const sq = TINTA();
      const manchas = [{ s: sq[sem % 3], x: .5, y: .22, k: 2.1, d: 0 }, { s: sq[(sem + 1) % 3], x: .35, y: .62, k: 1.9, d: .12 }, { s: sq[(sem + 2) % 3], x: .68, y: .78, k: 2.0, d: .22 }];
      const t0 = performance.now() + atraso;
      const quadro = agora => {
        if (!cv.isConnected) return;
        const u = (agora - t0) / dur;
        if (u >= 1) { brilho(); return; }
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.clearRect(-P, -P, W + 2 * P, H + 2 * P);
        if (u > 0) {
          manchas.forEach(b => { const v = (u - b.d) / (1 - b.d); if (v <= 0) return; const f = b.s[Math.min(37, Math.floor(v * 1.3 * 37))]; const S = Math.max(W, H) * b.k;
            if (f.complete && f.naturalWidth) ctx.drawImage(f, b.x * W - S / 2, b.y * H - S / 2, S, S); });
          const g = smJ((u - .42) / .58); if (g > 0) { ctx.globalAlpha = g; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
          ctx.globalCompositeOperation = "source-in"; ctx.drawImage(img, 0, 0, W, H);
        }
        requestAnimationFrame(quadro);
      };
      requestAnimationFrame(quadro);
    };
    if (img.complete && img.naturalWidth) pronto(); else img.addEventListener("load", pronto, { once: true });
  }
  const letrasSpan = t => String(t || "").split(/\s+/).filter(Boolean).map(w => `<span class="pw">${[...w].map(c => `<span class="lt">${esc(c)}</span>`).join("")}</span>`).join(" ");

  /* -------- os 4 juntos: continua do fim da abertura (SUPER no mesmo lugar) -------- */
  R.herois_time = (s, el) => {
    const d = s.dados;
    el.classList.add("t-hero-time");
    const it = (d.itens || []).slice(0, 5);
    el.innerHTML = `<img class="sup-metal" src="${esc(d.titulo_img || "midia/herois/super_metal.png")}" alt="">
      <div class="linha-h">${it.map((p, i) => `<div class="hx" style="--cor:${esc(p.cor || "#E03A2F")};--i:${i}"><div class="aura"></div><canvas></canvas>
        <div class="np"><b>${esc(p.apelido || "")}</b><small>${esc(p.cargo || "")}</small></div></div>`).join("")}</div>
      ${d.rodape ? `<div class="rod-h">${esc(d.rodape)}</div>` : ""}`;
    el.querySelectorAll(".hx canvas").forEach((c, i) => tinta(c, it[i].foto, { atraso: 500 + i * 380, dur: 1250, sem: i }));
    return () => {
      const sm = el.querySelector(".sup-metal");
      anim(sm, [{ opacity: 1, transform: "none" }, { opacity: .55, transform: "translateY(-6px) scale(1.06)" }], { delay: 300, duration: 2400, easing: "cubic-bezier(.2,.7,.2,1)" });
      fxVideo(el, "midia/speakers/explosao.webm", { delay: 350, cls: "fx-video alfa" });
      el.querySelectorAll(".hx").forEach((x, i) => {
        const dl = 500 + i * 380;
        anim(x.querySelector(".aura"), [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "none" }], { delay: dl, duration: 1100 });
        anim(x.querySelector("canvas"), [{ transform: "translateY(40px) scale(1.08)", filter: "brightness(2.2) blur(6px)" }, { transform: "none", filter: "brightness(1) blur(0px)" }], { delay: dl, duration: 1300, easing: "cubic-bezier(.2,.7,.2,1)" });
        anim(x.querySelector(".np"), [{ opacity: 0, transform: "translateY(16px)", letterSpacing: ".3em" }, { opacity: 1, transform: "none", letterSpacing: "normal" }], { delay: dl + 800, duration: 800 });
      });
      fxVideo(el, "midia/speakers/faiscas.webm", { delay: 1200, cls: "fx-video alfa fx-baixo" });
      surge(el.querySelector(".rod-h"), 2600, 800, 6);
    };
  };

  /* -------- cada coordenador: herói colorido, recorte integrado, textos animados -------- */
  R.heroi = (s, el) => {
    const d = s.dados;
    const dir = d.lado === "direita";
    el.classList.add("t-heroi", dir ? "dir" : "esq");
    el.style.setProperty("--cor", d.cor || "#E03A2F");
    el.style.setProperty("--cor2", d.cor2 || "#F2B24A");
    const lj = listaTxt(d.lojas);
    el.innerHTML = `<div class="gig-h">${esc(d.fundo_texto || "")}</div>
      <div class="foto-h"><div class="aura"></div><div class="raio"></div><canvas></canvas><div class="chao"></div></div>
      <div class="tx-h"><div class="kick">${esc(d.sobretitulo || "")}</div><h1>${letrasSpan(d.nome)}</h1><div class="trilho"><i></i></div><div class="cg">${esc(d.cargo || "")}</div>
        ${lj.length ? `<div class="lj-h"><span class="lb">${esc(d.rotulo_lojas || "Lojas")} · ${lj.length}</span><div class="chips-h">${lj.map(x => `<span>${esc(x)}</span>`).join("")}</div></div>` : ""}</div>`;
    const h1 = el.querySelector(".tx-h h1"); caber(h1, 800, 170, +d.tamanho || 88, 40);
    tinta(el.querySelector(".foto-h canvas"), d.foto, { atraso: 250, dur: 1300, sem: (+d.semente || 0) });
    return () => {
      fxVideo(el, "midia/speakers/explosao.webm", { delay: 150, cls: "fx-video alfa" });
      fxVideo(el, "midia/speakers/faiscas.webm", { delay: 900, cls: "fx-video alfa fx-baixo" });
      const f = el.querySelector(".foto-h");
      anim(f.querySelector(".aura"), [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "none" }], { delay: 200, duration: 1200, easing: "cubic-bezier(.2,.7,.2,1)" });
      anim(f.querySelector(".raio"), [{ opacity: 0, transform: "scaleY(0)" }, { opacity: 1, transform: "scaleY(1)", offset: .3 }, { opacity: 0, transform: "scaleY(1.1)" }], { delay: 150, duration: 1200, fill: "none" });
      anim(f.querySelector("canvas"), [{ transform: "translateY(50px) scale(1.1)", filter: "brightness(2.4) blur(8px)" }, { transform: "none", filter: "brightness(1) blur(0px)" }], { delay: 250, duration: 1500, easing: "cubic-bezier(.2,.7,.2,1)" });
      anim(el.querySelector(".gig-h"), [{ opacity: 0, transform: `translateX(${dir ? "" : "-"}120px) skewX(-10deg)` }, { opacity: 1, transform: "skewX(-10deg)" }], { delay: 100, duration: 3200, easing: "cubic-bezier(.2,.7,.2,1)" });
      const t = el.querySelector(".tx-h");
      surge(t.querySelector(".kick"), 700, 700, 0);
      t.querySelectorAll("h1 .lt").forEach((l, i) => anim(l, [{ opacity: 0, transform: "translateY(-60px) scale(1.6)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }],
        { delay: 850 + i * 38, duration: 650, easing: "cubic-bezier(.2,.8,.2,1.2)" }));
      const n = t.querySelectorAll("h1 .lt").length;
      if (!ESTATICO) setTimeout(() => h1.classList.add("varre"), 850 + n * 38 + 500);
      anim(t.querySelector(".trilho i"), [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 1100 + n * 30, duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
      anim(t.querySelector(".cg"), [{ opacity: 0, letterSpacing: ".7em", filter: "blur(6px)" }, { opacity: 1, letterSpacing: ".3em", filter: "blur(0px)" }], { delay: 1300 + n * 30, duration: 1000 });
      surge(t.querySelector(".lb"), 1700 + n * 30, 600, 0);
      t.querySelectorAll(".chips-h span").forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(14px) skewX(-10deg) scale(.9)" }, { opacity: 1, transform: "skewX(-10deg)" }], { delay: 1800 + n * 30 + i * 85, duration: 600, easing: "cubic-bezier(.2,.8,.2,1.3)" }));
    };
  };

  /* =================================================== v18 · INTERLOJAS: APRESENTAÇÃO DOS TIMES */
  /* efeitos sonoros sintetizados (sem arquivo): deslocamento na entrada e impacto quando o escudo trava */
  function sfx(tipo, atraso = 0, vol = .5) {
    if (PREVIEW || ESTATICO || !liberado) return;
    const ac = ctxAudio(); if (!ac) return;
    const t0 = ac.currentTime + atraso / 1000;
    const ruido = dur => { const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; };
    const saida = ac.createGain(); saida.gain.value = vol * ((cfg.geral && cfg.geral.volume_efeitos != null) ? +cfg.geral.volume_efeitos : 1); saida.connect(ac.destination);
    if (tipo === "whoosh") {
      const n = ruido(.6), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = "bandpass"; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t0); f.frequency.exponentialRampToValueAtTime(4200, t0 + .35); f.frequency.exponentialRampToValueAtTime(900, t0 + .58);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.55, t0 + .22); g.gain.exponentialRampToValueAtTime(.001, t0 + .58);
      n.connect(f); f.connect(g); g.connect(saida); n.start(t0); n.stop(t0 + .62);
    } else {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + .35);
      g.gain.setValueAtTime(.95, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .5);
      o.connect(g); g.connect(saida); o.start(t0); o.stop(t0 + .55);
      const n = ruido(.25), f = ac.createBiquadFilter(), g2 = ac.createGain();
      f.type = "lowpass"; f.frequency.value = 2600; g2.gain.setValueAtTime(.5, t0); g2.gain.exponentialRampToValueAtTime(.001, t0 + .22);
      n.connect(f); f.connect(g2); g2.connect(saida); n.start(t0); n.stop(t0 + .25);
    }
  }
  const ehLider = f => /gerente/i.test(String(f || ""));
  const siglaLoja = n => { const w = String(n || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().split(/\s+/).filter(x => !/^(DE|DA|DO|DAS|DOS|E)$/.test(x));
    return w.length > 1 ? (w[0][0] + w[1].slice(0, 2)).slice(0, 3) : (w[0] || "").slice(0, 3); };
  const escudoSVG = (sigla, cor) => `<svg viewBox="0 0 200 230" class="esc-svg"><defs>
      <linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A7BD8"/><stop offset=".55" stop-color="#0D3F86"/><stop offset="1" stop-color="#061D44"/></linearGradient>
      <linearGradient id="eb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9FBFF"/><stop offset=".5" stop-color="${esc(cor)}"/><stop offset="1" stop-color="#1A6FD0"/></linearGradient></defs>
      <path d="M100 6 L186 30 L186 112 C186 168 146 204 100 224 C54 204 14 168 14 112 L14 30 Z" fill="url(#eg)" stroke="url(#eb)" stroke-width="7"/>
      <path d="M100 24 L170 44 L170 112 C170 158 138 188 100 205 C62 188 30 158 30 112 L30 44 Z" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>
      <path d="M30 78 L170 78" stroke="rgba(255,255,255,.18)" stroke-width="2"/>
      <text x="100" y="150" text-anchor="middle" font-family="BebasNeue" font-size="78" fill="#fff" letter-spacing="2">${esc(sigla)}</text>
      <text x="100" y="62" text-anchor="middle" font-family="Inter" font-weight="800" font-size="15" fill="${esc(cor)}" letter-spacing="3">★ ★ ★</text></svg>`;
  const ondas = (n = 11) => { let p = ""; for (let i = 0; i < n; i++) { const a = 26 + i * 2.2, ph = i * .32; let d = "";
      for (let x = 0; x <= 600; x += 12) { const y = 60 + Math.sin(x / 95 + ph) * a * Math.sin(x / 600 * Math.PI); d += (x ? "L" : "M") + x + " " + y.toFixed(1); }
      p += `<path d="${d}"/>`; } return `<svg viewBox="0 0 600 120" preserveAspectRatio="none" class="ondas-svg">${p}</svg>`; };
  const BRACADEIRA = `<span class="cap"><i>C</i></span>`;

  R.time = (s, el) => {
    const d = s.dados;
    const dir = d.lado === "direita";
    el.classList.add("t-time", dir ? "dir" : "esq");
    el.style.setProperty("--tc", d.cor || "#39D3FF");
    const ps = (d.pessoas || []).filter(p => p && (p.nome || "").trim());
    const nivel = f => /geral/i.test(f) ? 0 : /vendas/i.test(f) ? 1 : /operacional/i.test(f) ? 2 : 3;
    const lid = ps.filter(p => ehLider(p.funcao)).map((p, i) => [p, i]).sort((a, b) => nivel(a[0].funcao) - nivel(b[0].funcao) || a[1] - b[1]).map(x => x[0]);
    const out = ps.filter(p => !ehLider(p.funcao));
    const n = out.length, cols = n <= 4 ? 1 : n <= 8 ? 2 : 3;
    const tam = ps.length <= 5 ? "g" : ps.length <= 9 ? "m" : "p";
    el.classList.add("tam-" + tam);
    const esc_ = d.escudo ? `<img src="${esc(d.escudo)}" alt="">` : escudoSVG(d.sigla || siglaLoja(d.loja), d.cor || "#39D3FF");
    el.innerHTML = `<div class="luz-cima"></div>
      <div class="hud">
        <div class="ondas o1">${ondas()}</div><div class="ondas o2">${ondas(8)}</div>
        <div class="moldura"></div><div class="moldura m2"></div>
        ${[0, 1, 2, 3, 4, 5].map(i => `<i class="qd q${i}"></i>`).join("")}<i class="anel a1"></i><i class="anel a2"></i><i class="ponto p1"></i><i class="ponto p2"></i>
        <div class="escudo">${[0, 1, 2].map(i => `<div class="tira t${i}">${esc_}</div>`).join("")}</div>
        <div class="placa-num"><b>${String(d.numero || "").padStart(2, "0")}</b><small>${esc(d.total ? "de " + d.total : "")}</small></div>
        <div class="placa-nome"><b>${esc(d.loja || "")}</b><small>${esc([d.coordenacao, d.regiao].filter(Boolean).join(" · "))}</small></div>
        <div class="chev">${'<i><svg viewBox="0 0 12 16"><polyline points="2,2 9,8 2,14"/></svg></i>'.repeat(7)}</div>
      </div>
      <div class="escal">
        <div class="tit-esc"><span>${esc(d.rotulo || "Escalação")}</span><em>${ps.length} ${ps.length === 1 ? "jogador" : "jogadores"}</em></div>
        ${lid.length ? `<div class="lid n${lid.length >= 4 ? "4" : lid.length}">${lid.map(p => `<div class="cl">${BRACADEIRA}<div class="tx"><b>${esc(p.nome)}</b><small>${esc(p.funcao)}</small></div></div>`).join("")}</div>` : ""}
        ${n ? `<div class="grp c${cols}">${out.map(p => `<div class="cj"><b>${esc(p.nome)}</b><small>${esc(p.funcao)}</small></div>`).join("")}</div>` : ""}
      </div>
      <div class="glitch">${Array.from({ length: 22 }, () => "<i></i>").join("")}</div>
      <div class="voos">${Array.from({ length: 9 }, () => "<i></i>").join("")}</div>
      <i class="luz-diag"></i>`;
    // nomes muito longos: reduz só o necessário
    el.querySelectorAll(".cl b, .cj b").forEach(b => { let f = parseFloat(getComputedStyle(b).fontSize); while (b.scrollWidth > b.clientWidth + 1 && f > 12) { f -= 1; b.style.fontSize = f + "px"; } });
    const nb = el.querySelector(".placa-nome b"); let fn = parseFloat(getComputedStyle(nb).fontSize); while (nb.scrollWidth > nb.clientWidth + 1 && fn > 24) { fn -= 2; nb.style.fontSize = fn + "px"; }
    return () => {
      const lado = dir ? -1 : 1, rnd = (a, b) => a + Math.random() * (b - a);
      sfx("whoosh", 0, .45); sfx("impacto", 560, .55);
      // câmera atravessando as placas
      el.querySelectorAll(".voos i").forEach((v, i) => { const ang = rnd(0, Math.PI * 2), r = rnd(260, 760);
        v.style.left = rnd(30, 70) + "%"; v.style.top = rnd(30, 70) + "%";
        anim(v, [{ opacity: 0, transform: "translate(-50%,-50%) skewX(-18deg) scale(.15)" }, { opacity: .9, offset: .25 }, { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(ang) * r}px), calc(-50% + ${Math.sin(ang) * r * .5}px)) skewX(-18deg) scale(${rnd(2.2, 3.6)})` }],
          { delay: i * 25, duration: 650, easing: "cubic-bezier(.5,0,.9,.6)", fill: "none" }); });
      anim(el.querySelector(".luz-diag"), [{ transform: `translateX(${-900 * lado}px) rotate(18deg)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: `translateX(${900 * lado}px) rotate(18deg)`, opacity: 0 }], { delay: 60, duration: 600, easing: "cubic-bezier(.6,0,.3,1)", fill: "none" });
      // HUD entra pela lateral com aceleração e parada firme
      const hud = el.querySelector(".hud");
      anim(hud, [{ transform: `translateX(${-160 * lado}px) scale(1.08)`, opacity: 0, filter: "blur(10px)" }, { opacity: 1, offset: .35 }, { transform: "none", opacity: 1, filter: "blur(0px)" }], { delay: 120, duration: 620, easing: "cubic-bezier(.8,0,.15,1)" });
      // escudo em 3 faixas que se alinham
      el.querySelectorAll(".escudo .tira").forEach((t, i) => { const dx = (i % 2 ? -1 : 1) * rnd(260, 420);
        anim(t, [{ transform: `translateX(${dx}px)`, opacity: 0, filter: "blur(8px) brightness(2)" }, { opacity: 1, offset: .2 }, { transform: `translateX(${-dx * .03}px)`, filter: "blur(0px) brightness(1.4)", offset: .85 }, { transform: "none", opacity: 1, filter: "blur(0px) brightness(1)" }],
          { delay: 220 + i * 70, duration: 420, easing: "cubic-bezier(.9,0,.1,1)" }); });
      anim(el.querySelector(".escudo"), [{ transform: "scale(1)" }, { transform: "scale(1.06)", offset: .25 }, { transform: "scale(1)" }], { delay: 600, duration: 380, easing: "ease-out" });
      // estilhaços em faixas (glitch)
      el.querySelectorAll(".glitch i").forEach((g, i) => { const cores = ["var(--tc)", "#FFFFFF", "#FF7A3D", "#0D63C9"];
        g.style.background = cores[i % 4]; g.style.width = rnd(30, 190) + "px"; g.style.height = rnd(6, 22) + "px";
        g.style.left = (dir ? rnd(1020, 1380) : rnd(160, 520)) + "px"; g.style.top = rnd(80, 420) + "px";
        const d0 = rnd(80, 520), sx = rnd(-120, 120);
        anim(g, [{ opacity: 0, transform: `translateX(${sx}px)` }, { opacity: .95, transform: `translateX(${sx * .4}px)`, offset: .2 }, { opacity: .95, transform: `translateX(${-sx * .3}px)`, offset: .6 }, { opacity: 0, transform: "translateX(0)" }],
          { delay: d0, duration: rnd(120, 260), easing: "steps(3)", fill: "none" }); });
      // elementos do HUD
      el.querySelectorAll(".moldura").forEach((m, i) => anim(m, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { delay: 420 + i * 120, duration: 520, easing: "cubic-bezier(.7,0,.2,1)" }));
      el.querySelectorAll(".ondas path").forEach((p, i) => { const L = 900; p.style.strokeDasharray = L; anim(p, [{ strokeDashoffset: L * lado }, { strokeDashoffset: 0 }], { delay: 450 + i * 22, duration: 900, easing: "cubic-bezier(.4,0,.2,1)" }); });
      el.querySelectorAll(".qd").forEach((q, i) => anim(q, [{ opacity: 0, transform: "skewX(-18deg) scale(.2) rotate(30deg)" }, { opacity: 1, transform: "skewX(-18deg)" }], { delay: 520 + i * 60, duration: 500, easing: "cubic-bezier(.2,.8,.2,1.3)" }));
      el.querySelectorAll(".anel,.ponto").forEach((q, i) => anim(q, POP, { delay: 640 + i * 70, duration: 500 }));
      const pn = el.querySelector(".placa-num"), pm = el.querySelector(".placa-nome");
      anim(pn, [{ opacity: 0, transform: `translateX(${-120 * lado}px) skewX(-14deg)` }, { opacity: 1, transform: "skewX(-14deg)" }], { delay: 600, duration: 450, easing: "cubic-bezier(.8,0,.15,1)" });
      anim(pm, [{ opacity: 0, transform: `translateX(${140 * lado}px) skewX(-14deg)` }, { opacity: 1, transform: "skewX(-14deg)" }], { delay: 680, duration: 480, easing: "cubic-bezier(.8,0,.15,1)" });
      anim(pm.querySelector("b"), [{ opacity: 0, letterSpacing: ".3em" }, { opacity: 1, letterSpacing: ".02em" }], { delay: 760, duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" });
      el.querySelectorAll(".chev i").forEach((c, i) => anim(c, [{ opacity: 0, transform: `translateX(${-14 * lado}px)` }, { opacity: 1, transform: "none" }], { delay: 800 + i * 45, duration: 300 }));
      // escalação: lideranças primeiro, depois o grupo
      const esq = el.querySelector(".escal");
      anim(esq.querySelector(".tit-esc"), [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }], { delay: 950, duration: 500, easing: "cubic-bezier(.7,0,.2,1)" });
      let t = 1150;
      esq.querySelectorAll(".cl").forEach((c, i) => { anim(c, [{ opacity: 0, transform: `translateX(${60 * lado}px) skewX(-10deg)` }, { opacity: 1, transform: "skewX(-10deg)" }], { delay: t + i * 140, duration: 520, easing: "cubic-bezier(.8,0,.15,1)" });
        anim(c.querySelector(".cap"), [{ opacity: 0, transform: "scale(2.2) rotate(-25deg)" }, { opacity: 1, transform: "none" }], { delay: t + i * 140 + 260, duration: 520, easing: "cubic-bezier(.2,.8,.2,1.4)" }); });
      t += esq.querySelectorAll(".cl").length * 140 + (lid.length ? 380 : 0);
      esq.querySelectorAll(".cj").forEach((c, i) => anim(c, [{ opacity: 0, transform: `translateY(14px) skewX(-10deg)`, filter: "blur(4px)" }, { opacity: 1, transform: "skewX(-10deg)", filter: "blur(0px)" }],
        { delay: t + Math.floor(i / cols) * 150 + (i % cols) * 50, duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" }));
    };
  };

  /* -------- abertura de cada coordenação (região + lojas) -------- */
  R.time_grupo = (s, el) => {
    const d = s.dados;
    el.classList.add("t-tgrupo");
    const lj = listaTxt(d.lojas);
    el.innerHTML = `<div class="luz-cima"></div>${d.foto ? `<div class="cf"><img src="${esc(d.foto)}" alt=""></div>` : ""}
      <div class="tx-g"><div class="kick">${esc(d.sobretitulo || "")}</div><h1>${md(d.titulo || "")}</h1><div class="rg">${esc(d.regiao || "")}</div>
        <div class="lj-g">${lj.map((x, i) => `<span><em>${String(i + 1).padStart(2, "0")}</em>${esc(x)}</span>`).join("")}</div></div>
      <div class="voos">${Array.from({ length: 9 }, () => "<i></i>").join("")}</div><i class="luz-diag"></i>`;
    return () => {
      sfx("whoosh", 0, .4);
      const rnd = (a, b) => a + Math.random() * (b - a);
      el.querySelectorAll(".voos i").forEach((v, i) => { const ang = rnd(0, Math.PI * 2), r = rnd(260, 760); v.style.left = rnd(30, 70) + "%"; v.style.top = rnd(30, 70) + "%";
        anim(v, [{ opacity: 0, transform: "translate(-50%,-50%) skewX(-18deg) scale(.15)" }, { opacity: .9, offset: .25 }, { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(ang) * r}px), calc(-50% + ${Math.sin(ang) * r * .5}px)) skewX(-18deg) scale(${rnd(2.2, 3.6)})` }],
          { delay: i * 25, duration: 650, easing: "cubic-bezier(.5,0,.9,.6)", fill: "none" }); });
      anim(el.querySelector(".luz-diag"), [{ transform: "translateX(-900px) rotate(18deg)", opacity: 0 }, { opacity: 1, offset: .3 }, { transform: "translateX(900px) rotate(18deg)", opacity: 0 }], { delay: 60, duration: 600, fill: "none" });
      const cf = el.querySelector(".cf"); if (cf) anim(cf, [{ opacity: 0, transform: "translateX(-60px) scale(1.06)", filter: "blur(8px) brightness(1.8)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }], { delay: 200, duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
      const t = el.querySelector(".tx-g");
      surge(t.querySelector(".kick"), 350, 600, 0);
      anim(t.querySelector("h1"), [{ opacity: 0, transform: "translateX(60px) skewX(-10deg)", filter: "blur(10px)" }, { opacity: 1, transform: "skewX(-10deg)", filter: "blur(0px)" }], { delay: 450, duration: 700, easing: "cubic-bezier(.8,0,.15,1)" });
      anim(t.querySelector(".rg"), [{ opacity: 0, letterSpacing: ".6em" }, { opacity: 1, letterSpacing: ".28em" }], { delay: 800, duration: 800 });
      t.querySelectorAll(".lj-g span").forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(12px) skewX(-10deg)" }, { opacity: 1, transform: "skewX(-10deg)" }], { delay: 1000 + i * 80, duration: 500, easing: "cubic-bezier(.2,.8,.2,1.3)" }));
    };
  };

  /* =================================================== v21 · PPL: medalhas com o resultado */
  R.ppl = (s, el) => {
    const d = s.dados;
    el.classList.add("t-ppl");
    const it = (d.itens || []).slice(0, 3);
    const nos = Math.max(0, Math.min(it.length - 1, (+d.nossa_posicao || 2) - 1));
    const ordem = [1, 0, 2].filter(i => it[i]);                          // prata | ouro | bronze
    const metal = ["ouro", "prata", "bronze"];
    const vn = it.map(x => (numPct(x.valor) || { n: 0 }).n);
    const dif = nos > 0 && vn[0] ? (vn[0] - vn[nos]) : 0;
    const fmtPP = v => v.toFixed(1).replace(".", ",");
    el.appendChild(cabecalho(d));
    const pa = h("div", "ppl-nos vidro", `<span class="brilho" style="--d:3s"></span><b>${esc(it[nos] ? it[nos].nome : "")}</b>
      <div class="cols"><div><small>${esc(d.rotulo_posicao || "Sua posição")}</small><em class="pos">${nos + 1}º</em></div><div><small>${esc(d.rotulo_resultado || "Seu resultado")}</small><em class="res"></em></div>
      ${it[nos] && it[nos].vagas ? `<div><small>${esc(d.rotulo_vagas || "Convenção Vivo")}</small><em>${+it[nos].vagas} ${+it[nos].vagas === 1 ? "vaga" : "vagas"}</em></div>` : ""}</div>`);
    el.querySelector(".cab").appendChild(pa);
    const st = h("div", "palco-ppl", ordem.map(i => { const x = it[i];
      return `<div class="med-c m-${metal[i]}${i === nos ? " nos" : ""}" data-i="${i}">
        <div class="fita"><i></i><i></i></div><div class="argola"></div>
        <div class="med"><div class="corda"></div><div class="disco"><b>${i + 1}</b></div><span class="reflexo"></span></div>
        <div class="placa"><small>${esc(x.nome || "")}</small><b class="v"></b></div>
        ${x.vagas ? `<div class="vg-chip">${+x.vagas} ${+x.vagas === 1 ? "vaga" : "vagas"}</div>` : ""}
        ${i === nos ? `<div class="tag-nos">${esc(d.rotulo_nos || "Nós")}</div>` : ""}</div>`; }).join("") +
      (dif > 0 && d.texto_diferenca !== "" ? `<div class="gap-ppl"><i></i><span>${esc((d.texto_diferenca || "faltam {x} p.p. para o 1º").replace("{x}", fmtPP(dif)))}</span></div>` : ""));
    el.appendChild(st);
    return () => {
      animaCab(el.querySelector(".cab"));
      const del = { 2: 500, 1: 1150, 0: 1800 };
      st.querySelectorAll(".med-c").forEach(c => {
        const i = +c.dataset.i, dl = del[i] || 500, p = numPct(it[i].valor) || { n: 0, dec: 0, suf: "" };
        anim(c, [{ transform: "translateY(-620px) rotate(0deg)" }, { transform: "translateY(18px) rotate(7deg)", offset: .55 }, { transform: "translateY(-4px) rotate(-4deg)", offset: .72 }, { transform: "translateY(0) rotate(2deg)", offset: .86 }, { transform: "none" }],
          { delay: dl, duration: 1500, easing: "cubic-bezier(.3,.1,.3,1)" });
        anim(c.querySelector(".placa"), [{ opacity: 0, transform: "translateY(16px) scale(.92)" }, { opacity: 1, transform: "none" }], { delay: dl + 900, duration: 600, easing: "cubic-bezier(.2,.8,.2,1.3)" });
        conta(c.querySelector(".v"), p.n, { dec: p.dec, suf: p.suf, d: dl + 900, dur: 1300 });
        surge(c.querySelector(".vg-chip"), dl + 1500, 600, 8);
        if (!ESTATICO) setTimeout(() => c.classList.add("brilha"), dl + 1300);
        if (i === 0) faiscas(c, [[30, 30], [70, 40], [50, 10], [20, 60]], dl + 1200, 260, 1.3);
      });
      const n = st.querySelector(".med-c.nos");
      if (n) { anim(n.querySelector(".tag-nos"), [{ opacity: 0, transform: "translateY(-10px) scale(1.4)" }, { opacity: 1, transform: "none" }], { delay: 3500, duration: 700, easing: "cubic-bezier(.2,.8,.2,1.4)" });
        if (!ESTATICO) setTimeout(() => n.classList.add("pulsa"), 3600); }
      const g = st.querySelector(".gap-ppl");
      if (g) { anim(g.querySelector("i"), [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 3900, duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }); surge(g.querySelector("span"), 4200, 700, 6); }
      const pv = el.querySelector(".ppl-nos");
      morph(pv, 2600, 900); const rp = numPct(it[nos] && it[nos].valor) || { n: 0, dec: 0, suf: "" };
      conta(pv.querySelector(".res"), rp.n, { dec: rp.dec, suf: rp.suf, d: 2900, dur: 1300 });
      anim(pv.querySelector(".pos"), POP, { delay: 2900, duration: 700 });
    };
  };

  /* =================================================== v23 · LINHA DO TEMPO (um momento por clique) */
  const midiaFrame = (src, cls) => /\.(mp4|webm|mov)$/i.test(src)
    ? `<div class="lf ${cls}" data-src="${esc(src)}"><video src="${esc(src)}" muted loop playsinline preload="auto"></video></div>`
    : src ? `<div class="lf ${cls}" data-src="${esc(src)}"><i style="background-image:url('${esc(src)}')"></i></div>`
      : `<div class="lf ${cls} vazio"><span>${icone("pessoas")}<small>foto a adicionar</small></span></div>`;
  /* v24: cada foto aparece inteira (sem cortar ninguém). Mede a proporção real de cada foto/vídeo e escolhe o
     arranjo que dá mais área: uma fileira cruzando a linha ou duas fileiras (acima e abaixo da linha). */
  const medeMidia = src => new Promise(res => {
    if (/\.(mp4|webm|mov)$/i.test(src)) { const v = document.createElement("video"); v.muted = true; v.preload = "metadata"; v.onloadedmetadata = () => res(v.videoWidth / v.videoHeight || 1.5); v.onerror = () => res(1.5); v.src = src; }
    else { const im = new Image(); im.onload = () => res(im.naturalWidth / im.naturalHeight || 1.5); im.onerror = () => res(1.5); im.src = src; }
    setTimeout(() => res(1.5), 2500);
  });
  function diagramaFotos(pg, ars) {
    const fr = [...pg.querySelectorAll(".lf")]; if (!fr.length) return;
    const X0 = 668, LW = 830, G = 22, n = fr.length;
    const fileira = (idx, hMax, ref, cima) => {
      const sa = idx.reduce((s, i) => s + ars[i], 0), hh = Math.min(hMax, (LW - G * (idx.length - 1)) / sa);
      const larg = sa * hh + G * (idx.length - 1); let x = X0 + (LW - larg) / 2;
      return idx.map((i, j) => { const w = ars[i] * hh, r = { i, x, w, h: hh, y: cima === null ? ref - hh / 2 + (j % 2 ? 16 : -16) * (idx.length > 1) : cima ? ref - hh : ref }; x += w + G; return r; });
    };
    const opcoes = [fileira([...Array(n).keys()], 450, 262, null)];
    for (let j = 1; j < n; j++) {
      const de = [...Array(n).keys()];
      opcoes.push(fileira(de.slice(0, j), 262, 286, true).concat(fileira(de.slice(j), 172, 316, false)));
    }
    const nota = o => { const a = o.map(r => r.w * r.h); return a.reduce((s, v) => s + v, 0) + 1.5 * a.length * Math.min(...a); };
    const nt = o => nota(o) * (o === opcoes[0] ? 1.2 : 1); const melhor = opcoes.slice().sort((p, q) => nt(q) - nt(p))[0];
    melhor.forEach(r => Object.assign(fr[r.i].style, { left: r.x + "px", top: Math.max(18, r.y) + "px", width: r.w + "px", height: r.h + "px" }));
  }
  async function preparaFotos(el) {
    for (const pg of el.querySelectorAll(".lt-pg:not(.intro)")) {
      const fr = [...pg.querySelectorAll(".lf[data-src]")];
      diagramaFotos(pg, await Promise.all(fr.map(f => medeMidia(f.dataset.src))));
    }
  }
  R.linha_tempo = (s, el) => {
    const d = s.dados;
    el.classList.add("t-ltempo");
    const ps = (d.paradas || []).filter(p => p && (p.titulo || p.ano));
    const N = ps.length, PW = 1536;
    const bok = Array.from({ length: 9 }, (_, i) => `<i class="bk b${i % 3}" style="left:${(i * 173) % 100}%;top:${(i * 61) % 90}%;--t:${7 + (i % 4) * 2}s;--dx:${(i % 2 ? 1 : -1) * (30 + i * 6)}px"></i>`).join("");
    const pag = (p, k) => {
      const lado = k % 2 ? "a" : "b";                                    // alterna em cima/embaixo como no modelo
      const fs = listaTxt(p.fotos).slice(0, 4);
      return `<div class="lt-pg lado-${lado}" data-k="${k + 1}" style="left:${(k + 1) * PW}px">
        <i class="nodo"></i><i class="haste"></i>
        <div class="tx-lt"><span class="aspas">“</span><h2>${md(p.titulo || "")}</h2>${p.texto ? `<p>${md(p.texto)}</p>` : ""}</div>
        <div class="pilula"><b>${esc(p.ano || "")}</b>${p.tag ? `<em>${esc(p.tag)}</em>` : ""}</div>
        ${fs.length ? fs.map((f, i) => midiaFrame(f, "f" + i)).join("") : `<div class="marco"><i class="aro"></i><b>${esc(p.ano || "")}</b>${p.tag ? `<small>${esc(p.tag)}</small>` : ""}<span class="ic">${icone(p.icone || "estrela")}</span></div>`}
        <span class="pts"><i></i><i></i><i></i></span>
      </div>`;
    };
    el.innerHTML = `<div class="lt-bg">${bok}</div>
      <div class="lt-cam"><div class="lt-trilho" style="width:${(N + 1 + (d.fecho ? 1 : 0)) * PW}px">
        <div class="lt-linha"><i class="base"></i><i class="cheia"></i></div>
        <div class="lt-pg intro" data-k="0" style="left:0">
          <div class="circ"><i class="anel a1"></i><i class="anel a2"></i><div class="ft" style="background-image:url('${esc(d.foto_intro || "")}')"></div><i class="pt p1"></i><i class="pt p2"></i></div>
          <div class="tx-in"><div class="kick">${esc(d.sobretitulo || "")}</div><h1>${md(d.titulo || "")}</h1><div class="nm">${esc(d.nome || "")}</div></div>
        </div>
        ${ps.map(pag).join("")}
        ${d.fecho ? `<div class="lt-pg fecho" data-k="${N + 1}" style="left:${(N + 1) * PW}px"><i class="nodo-f"></i><div class="fx-q"><span class="aspas">“</span><p>${md(d.fecho)}</p></div></div>` : ""}
      </div></div>
      <div class="lt-progresso">${ps.map((p, k) => `<span data-k="${k + 1}"><i></i><small>${esc(p.ano || "")}</small></span>`).join("")}</div>`;
    preparaFotos(el);
    const tr = el.querySelector(".lt-trilho"), cam = el.querySelector(".lt-cam"), cheia = el.querySelector(".lt-linha .cheia");
    let atualK = -1;
    const xDe = k => -k * PW;
    const entra = (pg, dl, anima) => {
      pg.classList.add("ativo");
      pg.querySelectorAll("video").forEach(v => { try { v.currentTime = 0; v.play().catch(() => {}); } catch (e) {} });
      if (!anima) return;
      if (pg.classList.contains("intro")) {
        anim(pg.querySelector(".circ"), [{ opacity: 0, transform: "scale(.3) rotate(-40deg)" }, { opacity: 1, transform: "none" }], { delay: dl, duration: 1100, easing: "cubic-bezier(.2,.8,.2,1.2)" });
        pg.querySelectorAll(".anel").forEach((a, i) => anim(a, [{ strokeDashoffset: 1, opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { delay: dl + 200 + i * 200, duration: 1000 }));
        surge(pg.querySelector(".kick"), dl + 500, 700, 0);
        anim(pg.querySelector("h1"), [{ opacity: 0, transform: "translateX(-40px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 650, duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
        surge(pg.querySelector(".nm"), dl + 900, 800, 6);
        return;
      }
      if (pg.classList.contains("fecho")) {
        anim(pg.querySelector(".nodo-f"), [{ transform: "translate(-50%,-50%) scale(0)" }, { transform: "translate(-50%,-50%) scale(1.6)", offset: .6 }, { transform: "translate(-50%,-50%) scale(1)" }], { delay: dl, duration: 800 });
        anim(pg.querySelector(".fx-q"), [{ opacity: 0, transform: "translateY(30px) scale(.94)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 200, duration: 1200, easing: "cubic-bezier(.2,.8,.2,1)" });
        faiscas(pg, [[50, 40]], dl + 500, 0, 1);
        return;
      }
      const mc = pg.querySelector(".marco");
      if (mc) {
        anim(mc.querySelector("b"), [{ opacity: 0, transform: "scale(.6)", filter: "blur(12px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 200, duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" });
        anim(mc.querySelector(".aro"), [{ opacity: 0, transform: "scale(.4) rotate(-90deg)" }, { opacity: 1, transform: "none" }], { delay: dl + 100, duration: 1300, easing: "cubic-bezier(.2,.8,.2,1)" });
        anim(mc.querySelector(".ic"), POP, { delay: dl + 700, duration: 650 });
        const sm = mc.querySelector("small"); if (sm) surge(sm, dl + 800, 700, 8);
      }
      anim(pg.querySelector(".nodo"), [{ transform: "translate(-50%,-50%) scale(0)" }, { transform: "translate(-50%,-50%) scale(1.5)", offset: .6 }, { transform: "translate(-50%,-50%) scale(1)" }], { delay: dl, duration: 600, easing: "ease-out" });
      anim(pg.querySelector(".haste"), [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { delay: dl + 250, duration: 450, easing: "cubic-bezier(.2,.8,.2,1)" });
      anim(pg.querySelector(".pilula"), [{ opacity: 0, transform: "scale(.4)", borderRadius: "50%" }, { opacity: 1, transform: "scale(1.06)", offset: .7 }, { opacity: 1, transform: "none" }], { delay: dl + 450, duration: 650, easing: "cubic-bezier(.2,.8,.2,1.3)" });
      const em = pg.querySelector(".pilula em"); if (em) anim(em, [{ opacity: 0, transform: "scale(0) rotate(-30deg)" }, { opacity: 1, transform: "none" }], { delay: dl + 850, duration: 500, easing: "cubic-bezier(.2,.8,.2,1.5)" });
      pg.querySelectorAll(".lf").forEach((f, i) => {
        anim(f, [{ opacity: 0, transform: "scale(.55)", clipPath: "inset(40% 40% round 60px)" }, { opacity: 1, transform: "scale(1.03)", clipPath: "inset(0% 0% round 30px)", offset: .7 }, { opacity: 1, transform: "none", clipPath: "inset(0% 0% round 30px)" }],
          { delay: dl + 150 + i * 160, duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
        const m = f.querySelector("i,video"); if (m) anim(m, [{ transform: "scale(1.18)" }, { transform: "scale(1)", offset: .16 }, { transform: "scale(1.035)" }], { delay: dl + 150 + i * 160, duration: 11000, easing: "linear" });
      });
      const tx = pg.querySelector(".tx-lt");
      anim(tx.querySelector(".aspas"), [{ opacity: 0, transform: "translateY(20px) scale(.5)" }, { opacity: 1, transform: "none" }], { delay: dl + 300, duration: 600, easing: "cubic-bezier(.2,.8,.2,1.3)" });
      anim(tx.querySelector("h2"), [{ opacity: 0, transform: "translateX(-50px)", clipPath: "inset(0 100% 0 0)" }, { opacity: 1, transform: "none", clipPath: "inset(0 0 0 0)" }], { delay: dl + 400, duration: 800, easing: "cubic-bezier(.7,0,.2,1)" });
      surge(tx.querySelector("p"), dl + 750, 800, 8);
      pg.querySelectorAll(".pts i").forEach((p, i) => anim(p, POP, { delay: dl + 900 + i * 90, duration: 400 }));
    };
    const sai = (pg, anima) => {
      pg.classList.remove("ativo");
      pg.querySelectorAll("video").forEach(v => { try { v.pause(); } catch (e) {} });
      if (!anima) return;
      pg.querySelectorAll(".lf,.tx-lt,.pilula,.marco,.fx-q").forEach((x, i) => anim(x, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.7) translateX(-60px)" }], { delay: i * 40, duration: 550, easing: "cubic-bezier(.6,0,.8,.4)", fill: "none" }));
    };
    el._passo = (n, animar, inicial) => {
      const k = Math.max(0, Math.min(N + (d.fecho ? 1 : 0), n)), anima = animar && !ESTATICO;
      if (k === atualK) return;
      const ant = atualK; atualK = k;
      const pgs = el.querySelectorAll(".lt-pg");
      if (ant >= 0 && pgs[ant]) sai(pgs[ant], anima && !inicial);
      const alvo = `translateX(${xDe(k)}px)`;
      const prog = N ? Math.min(1, Math.max(0, k) / N) : 0;
      el.querySelectorAll(".lt-progresso span").forEach(sp => sp.classList.toggle("on", +sp.dataset.k <= k));
      if (anima && !inicial && ant >= 0) {
        const de = `translateX(${xDe(ant)}px)`;
        anim(tr, [{ transform: de }, { transform: alvo }], { duration: 1500, easing: "cubic-bezier(.75,0,.25,1)" });
        anim(cam, [{ transform: "scale(1)", filter: "blur(0px)" }, { transform: "scale(.9)", filter: "blur(1.5px)", offset: .5 }, { transform: "scale(1)", filter: "blur(0px)" }], { duration: 1500, easing: "ease-in-out", fill: "none" });
        anim(cheia, [{ transform: `scaleX(${Math.min(1, ant / N) || 0})` }, { transform: `scaleX(${prog})` }], { duration: 1500, easing: "cubic-bezier(.75,0,.25,1)" });
        el.querySelectorAll(".bk").forEach((b, i) => anim(b, [{ translate: "0 0" }, { translate: `${-120 - i * 30}px 0` }, { translate: "0 0" }], { duration: 1500, easing: "ease-in-out", fill: "none" }));
        tr.style.transform = alvo; cheia.style.transform = `scaleX(${prog})`;
        entra(pgs[k], 800, true);
      } else {
        tr.style.transform = alvo; cheia.style.transform = `scaleX(${prog})`;
        entra(pgs[k], inicial ? 300 : 0, anima);
      }
    };
    return () => {
      anim(el.querySelector(".lt-linha"), [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { delay: 100, duration: 1400, easing: "cubic-bezier(.7,0,.2,1)" });
      el.querySelectorAll(".bk").forEach((b, i) => anim(b, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "none" }], { delay: 200 + i * 90, duration: 900 }));
      surge(el.querySelector(".lt-progresso"), 900, 800, 6);
    };
  };

  /* =================================================== v23 · EQUIPE (gráfico / lista / frase com gerentes recortados) */
  const pessoaHTML = (p, i, lado) => {
    const foto = p && p.foto;
    return `<div class="pz pz-${lado} n${i}" style="--i:${i}">
      <i class="aura"></i><i class="raios"></i>
      <span class="part">${Array.from({ length: 6 }, (_, k) => `<i style="--x:${(k * 37) % 100}%;--d:${(k * 0.53) % 3.2}s;--s:${2 + (k % 3)}px"></i>`).join("")}</span>
      ${foto ? `<img src="${esc(foto)}" alt="">` : `<div class="sem-foto">${icone("pessoas")}<small>[INSERIR FOTO]</small></div>`}
      <div class="tag-nome"><b>${esc((p && p.nome) || "[INSERIR NOME]")}</b>${p && p.cargo ? `<small>${esc(p.cargo)}</small>` : ""}</div>
    </div>`;
  };
  R.equipe = (s, el) => {
    const d = s.dados, modo = d.modo || "lista";
    el.classList.add("t-equipe", "modo-" + modo);
    const esq = (d.pessoas_esq || []).slice(0, 3), dir = (d.pessoas_dir || []).slice(0, 3);
    const fundos = listaTxt(d.fundo_fotos);
    const serie = (d.serie || []).filter(x => x && (x.rotulo || x.valor !== ""));
    const nums = serie.map(x => parseFloat(String(x.valor).replace(",", ".")));
    const maxV = Math.max(1, ...nums.filter(n => !isNaN(n)));
    const PH = [46, 72, 90, 60];
    let miolo = "";
    const numOk = serie.length && nums.every(n => !isNaN(n));
    if (modo === "grafico" && numOk) {
      /* v24: barras com sinal (crescimento positivo sobe em dourado, queda desce em magenta) */
      const AH = 214, pMax = Math.max(0, ...nums), nMax = Math.max(0, ...nums.map(n => -n));
      const tot = pMax + nMax || 1; let base = nMax ? Math.max(.24, nMax / tot) : 0; base = AH * (1 - base);
      const kpx = Math.min(pMax ? (base - 34) / pMax : 1e9, nMax ? (AH - base - 30) / nMax : 1e9);
      el.classList.add("graf-sinal");
      miolo = `<div class="eq-graf2" style="--n:${serie.length}"><i class="zero" style="top:${base}px"></i>${serie.map((x, i) => {
        const n = nums[i], hpx = Math.max(4, Math.abs(n) * kpx);
        const pos = n >= 0, st = pos ? `bottom:${AH - base}px;height:${hpx}px` : `top:${base}px;height:${hpx}px`;
        const vt = pos ? `bottom:${AH - base + hpx + 6}px` : `top:${base + hpx + 6}px`;
        return `<div class="b2 ${pos ? "pos" : "neg"}"><div class="area"><div class="col" style="${st}"><i class="brilho"></i></div><div class="val" style="${vt}" data-n="${n}"></div></div><small>${esc(x.rotulo || "")}</small></div>`;
      }).join("")}</div>${d.destaque ? `<div class="eq-dest"><b>${md(d.destaque)}</b>${d.destaque_rotulo ? `<small>${esc(d.destaque_rotulo)}</small>` : ""}</div>` : ""}${d.nota ? `<div class="eq-nota">${md(d.nota)}</div>` : ""}`;
    } else if (modo === "grafico") {
      miolo = `<div class="eq-graf">${serie.map((x, i) => {
        const n = nums[i], ok = !isNaN(n);
        return `<div class="bar ${ok ? "" : "ph"}"><div class="val">${ok ? "" : esc(String(x.valor || "[INSERIR]"))}</div><div class="col" style="--h:${ok ? Math.max(6, n / maxV * 100) : PH[i % 4]}%"><i class="brilho"></i></div><small>${esc(x.rotulo || "")}</small></div>`;
      }).join("")}</div>${d.destaque ? `<div class="eq-dest"><b>${md(d.destaque)}</b>${d.destaque_rotulo ? `<small>${esc(d.destaque_rotulo)}</small>` : ""}</div>` : ""}${d.nota ? `<div class="eq-nota">${md(d.nota)}</div>` : ""}`;
    } else if (modo === "lista") {
      miolo = `<ul class="eq-lista">${listaTxt(d.itens).map((t, i) => `<li><span class="nb">${String(i + 1).padStart(2, "0")}</span><span class="tx">${md(t)}</span></li>`).join("")}</ul>`;
    }
    const temFrase = !!(d.frase && String(d.frase).trim());
    el.innerHTML = `${fundos.length ? "" : "<!--sem-mosaico-->"}<div class="eq-fundo${fundos.length ? "" : " vazio"}">${fundos.map((f, i) => `<i style="background-image:url('${esc(f)}');--r:${(i % 2 ? 1 : -1) * (3 + i % 3)}deg;--t:${18 + i * 3}s"></i>`).join("")}</div>
      <div class="eq-vinheta"></div>
      <div class="eq-cena">
        <div class="eq-lado esq">${esq.map((p, i) => pessoaHTML(p, i, "esq")).join("")}</div>
        <div class="eq-centro">
          ${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}
          ${titulo(d.titulo)}
          ${miolo}
          ${temFrase ? `<blockquote class="eq-frase ${d.frase_no_clique ? "espera" : ""}"><span class="aspas">“</span><p>${md(d.frase)}</p>${d.autor ? `<cite>${esc(d.autor)}</cite>` : ""}</blockquote>` : ""}
        </div>
        <div class="eq-lado dir">${dir.map((p, i) => pessoaHTML(p, i, "dir")).join("")}</div>
      </div>
      ${d.entrada_imersiva ? `<div class="eq-imersao">${Array.from({ length: 28 }, (_, i) => `<i style="--a:${i * (360 / 28)}deg;--d:${(i * 0.037) % .35}s"></i>`).join("")}<b class="flash"></b></div>` : ""}`;
    const cena = el.querySelector(".eq-cena"), fr = el.querySelector(".eq-frase");
    const mostraFrase = (anima, dl = 0) => {
      if (!fr) return;
      fr.classList.add("on");
      if (!anima) { fr.style.opacity = 1; return; }
      if (modo === "frase") anim(el.querySelector(".eq-centro .tit"), [{ transform: "none" }, { transform: "translateY(-18px) scale(.82)" }], { delay: dl, duration: 900, easing: "cubic-bezier(.7,0,.2,1)" });
      anim(fr, [{ opacity: 0, transform: "translateY(30px) scale(.94)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { delay: dl + 200, duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" });
      anim(fr.querySelector(".aspas"), [{ opacity: 0, transform: "scale(0) rotate(-30deg)" }, { opacity: 1, transform: "none" }], { delay: dl + 350, duration: 700, easing: "cubic-bezier(.2,.8,.2,1.5)" });
      faiscas(el.querySelector(".eq-centro"), [[50, 60]], dl + 400, 0, 1);
      el.querySelectorAll(".pz .aura").forEach((a, i) => anim(a, [{ opacity: .7, transform: "scale(1)" }, { opacity: 1, transform: "scale(1.25)" }, { opacity: .7, transform: "scale(1)" }], { delay: dl + i * 80, duration: 1400, fill: "none" }));
    };
    if (fr && d.frase_no_clique) {
      el._passo = (n, animar) => {
        if (n >= 1 && !fr.classList.contains("on")) mostraFrase(animar && !ESTATICO);
        else if (n < 1 && fr.classList.contains("on")) { [fr, ...fr.querySelectorAll("*"), el.querySelector(".eq-centro .tit")].forEach(x => x && x.getAnimations().forEach(a => a.cancel())); fr.classList.remove("on"); fr.style.opacity = ""; }
      };
    }
    return () => {
      let d0 = 0;
      const im = el.querySelector(".eq-imersao");
      if (im) {
        im.querySelectorAll("i").forEach(l => anim(l, [{ transform: `rotate(var(--a)) translateX(900px) scaleX(.2)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: `rotate(var(--a)) translateX(0px) scaleX(1.4)`, opacity: 0 }], { delay: 0, duration: 900, easing: "cubic-bezier(.6,0,.9,.4)" }));
        anim(im.querySelector(".flash"), [{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1500 });
        anim(cena, [{ transform: "scale(1.5)", filter: "blur(14px) brightness(2)", opacity: 0 }, { opacity: 0, offset: .45 }, { transform: "scale(1)", filter: "blur(0px) brightness(1)", opacity: 1 }], { duration: 2000, easing: "cubic-bezier(.2,.8,.2,1)" });
        d0 = 900;
      }
      el.querySelectorAll(".eq-fundo i").forEach((f, i) => anim(f, [{ opacity: 0, transform: `rotate(var(--r)) scale(1.3)` }, { opacity: 1, transform: `rotate(var(--r)) scale(1)` }], { delay: d0 + i * 70, duration: 1600 }));
      el.querySelectorAll(".pz").forEach((p, i) => {
        const de = p.classList.contains("pz-esq") ? -1 : 1, dl = d0 + 250 + i * 160;
        anim(p.querySelector("img,.sem-foto"), [{ opacity: 0, transform: `translateX(${de * 120}px) scale(.9)`, filter: "blur(10px) brightness(3)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }], { delay: dl, duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" });
        anim(p.querySelector(".aura"), [{ opacity: 0, transform: "scale(.3)" }, { opacity: .7, transform: "scale(1)" }], { delay: dl, duration: 1300 });
        anim(p.querySelector(".raios"), [{ opacity: 0, transform: "rotate(-30deg) scale(.5)" }, { opacity: 1, transform: "none" }], { delay: dl + 200, duration: 1400 });
        anim(p.querySelector(".tag-nome"), [{ opacity: 0, transform: "translateY(16px)", clipPath: "inset(0 50% 0 50%)" }, { opacity: 1, transform: "none", clipPath: "inset(0 0 0 0)" }], { delay: dl + 650, duration: 700, easing: "cubic-bezier(.7,0,.2,1)" });
      });
      surge(el.querySelector(".eq-centro .kick"), d0 + 150, 800, 10);
      linhas(el.querySelector(".eq-centro .tit"), d0 + 250);
      el.querySelectorAll(".eq-graf .bar").forEach((b, i) => {
        const dl = d0 + 800 + i * 220, col = b.querySelector(".col");
        anim(col, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { delay: dl, duration: 1300, easing: "cubic-bezier(.2,.9,.25,1)" });
        anim(b.querySelector("small"), [{ opacity: 0 }, { opacity: 1 }], { delay: dl, duration: 600 });
        const v = b.querySelector(".val"), n = nums[i];
        if (!isNaN(n)) conta(v, n, { dec: String(serie[i].valor).includes(",") ? 1 : 0, suf: serie[i].sufixo || "", d: dl, dur: 1400 });
        else anim(v, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { delay: dl + 900, duration: 600 });
      });
      el.querySelectorAll(".eq-graf2 .b2").forEach((b, i) => {
        const dl = d0 + 700 + i * 140, col = b.querySelector(".col"), v = b.querySelector(".val"), n = +v.dataset.n;
        anim(col, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { delay: dl, duration: 1100, easing: "cubic-bezier(.2,.9,.25,1)" });
        anim(b.querySelector("small"), [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { delay: dl, duration: 600 });
        const sinal = n > 0 ? "+" : n < 0 ? "−" : "";
        v.innerHTML = `<em>${sinal}</em><span></span>`;
        conta(v.querySelector("span"), Math.abs(n), { dec: 1, suf: "%", d: dl, dur: 1300 });
        anim(v, [{ opacity: 0, transform: "translateY(10px) scale(.8)" }, { opacity: 1, transform: "none" }], { delay: dl + 150, duration: 600, easing: "cubic-bezier(.2,.8,.2,1.4)" });
        if (n === Math.max(...nums)) setTimeout(() => { if (!ESTATICO) faiscas(b, [[50, 10]], 0, 0, 1); b.classList.add("top"); }, ESTATICO ? 0 : dl + 1200);
      });
      const zr = el.querySelector(".eq-graf2 .zero"); if (zr) anim(zr, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { delay: d0 + 500, duration: 900, easing: "cubic-bezier(.7,0,.2,1)" });
      const ds = el.querySelector(".eq-dest"); if (ds) anim(ds, POP, { delay: d0 + 1800, duration: 700 });
      surge(el.querySelector(".eq-nota"), d0 + 2000, 800, 6);
      el.querySelectorAll(".eq-lista li").forEach((li, i) => {
        const dl = d0 + 900 + i * 380;
        anim(li, [{ opacity: 0, transform: "translateX(-40px)", clipPath: "inset(0 100% 0 0 round 16px)" }, { opacity: 1, transform: "none", clipPath: "inset(0 0% 0 0 round 16px)" }], { delay: dl, duration: 800, easing: "cubic-bezier(.7,0,.2,1)" });
        anim(li.querySelector(".nb"), POP, { delay: dl + 250, duration: 600 });
      });
      if (fr && !d.frase_no_clique) mostraFrase(true, d0 + 1000);
      if (fr && d.frase_no_clique && fr.classList.contains("on")) fr.style.opacity = 1;
    };
  };

  /* =================================================== v23 · EVOLUÇÃO SP (destaques um por clique) */
  R.evolucao = (s, el) => {
    const d = s.dados;
    el.classList.add("t-evolucao");
    if (!d.fundo_img) el.classList.add("sem-fundo");
    const lojas = (d.lojas || []).filter(l => l && (l.foto || l.nome));
    const dest = (d.destaques || []).filter(x => x && (x.titulo || x.texto));
    const icos = ["foguete", "trofeu", "estrela", "pessoas", "loja"];
    el.innerHTML = `<div class="ev-bg" style="background-image:url('${esc(d.fundo_img || "")}')"></div><div class="ev-veu"></div>
      <div class="ev-luz"></div>
      <div class="ev-esq">
        ${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}
        ${titulo(d.titulo)}
        ${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}
        <div class="ev-lojas">${lojas.map((l, i) => `<figure style="--i:${i}"><i style="background-image:url('${esc(l.foto || "")}')"></i><figcaption>${esc(l.nome || "")}</figcaption></figure>`).join("")}</div>
      </div>
      <div class="ev-dir">${dest.map((x, i) => `<div class="ev-card" data-k="${i + 1}"><span class="ic">${icone(x.icone || icos[i % 5])}</span><div><b>${md(x.titulo || "")}</b>${x.texto ? `<p>${md(x.texto)}</p>` : ""}</div>${x.dado ? `<span class="dado">${md(x.dado)}</span>` : ""}<span class="nk">${String(i + 1).padStart(2, "0")}</span></div>`).join("")}</div>
      ${d.fecho ? `<div class="ev-fecho"><i class="linha-l"></i><p>${md(d.fecho)}</p><i class="linha-r"></i></div>` : ""}`;
    const cards = [...el.querySelectorAll(".ev-card")], fe = el.querySelector(".ev-fecho");
    let atual = 0;
    const mostra = (k, anima) => {
      cards.forEach((c, i) => {
        const on = i < k, foco = i === k - 1;
        const era = c.classList.contains("on");
        c.classList.toggle("on", on); c.classList.toggle("foco", foco && (!fe || k <= cards.length));
        if (on && !era) {
          if (anima) {
            anim(c, [{ opacity: 0, transform: "translateX(80px) scale(.9)", clipPath: "inset(0 0 0 100% round 18px)" }, { opacity: 1, transform: "none", clipPath: "inset(0 0 0 0% round 18px)" }], { duration: 850, easing: "cubic-bezier(.7,0,.2,1)" });
            anim(c.querySelector(".ic"), POP, { delay: 300, duration: 650 });
            faiscas(c, [[6, 50]], 350, 0, .6);
          } else c.style.opacity = 1;
        }
        if (!on && era) { c.getAnimations({ subtree: true }).forEach(x => x.cancel()); c.style.opacity = ""; }
      });
      if (fe) {
        const on = k > cards.length;
        if (on && !fe.classList.contains("on")) {
          fe.classList.add("on"); el.classList.add("fecho-on");
          if (anima) {
            anim(fe, [{ opacity: 0, transform: "translateY(40px)", filter: "blur(12px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 1200, easing: "cubic-bezier(.2,.8,.2,1)" });
            fe.querySelectorAll(".linha-l,.linha-r").forEach(l => anim(l, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { delay: 300, duration: 1100 }));
          } else fe.style.opacity = 1;
        } else if (!on && fe.classList.contains("on")) { fe.getAnimations({ subtree: true }).forEach(x => x.cancel()); fe.classList.remove("on"); el.classList.remove("fecho-on"); fe.style.opacity = ""; }
      }
    };
    el._passo = (n, animar) => { atual = n; mostra(n, animar && !ESTATICO); };
    return () => {
      anim(el.querySelector(".ev-bg"), [{ opacity: 0, transform: "scale(1.25)", filter: "blur(10px)" }, { opacity: 1, transform: "scale(1.05)", filter: "blur(0px)" }], { duration: 2200, easing: "cubic-bezier(.2,.8,.2,1)" });
      anim(el.querySelector(".ev-luz"), [{ transform: "translateX(-120%) skewX(-20deg)" }, { transform: "translateX(260%) skewX(-20deg)" }], { delay: 600, duration: 1800, easing: "ease-in-out" });
      surge(el.querySelector(".ev-esq .kick"), 300, 800, 10);
      linhas(el.querySelector(".ev-esq .tit"), 450);
      surge(el.querySelector(".ev-esq .txt"), 1000, 900, 10);
      el.querySelectorAll(".ev-lojas figure").forEach((f, i) => {
        anim(f, [{ opacity: 0, transform: "translateY(40px) rotate(-6deg) scale(.8)" }, { opacity: 1, transform: "none" }], { delay: 1300 + i * 180, duration: 900, easing: "cubic-bezier(.2,.8,.2,1.2)" });
      });
    };
  };

  /* =================================================== v24 · PERFIL (apresentação pessoal do coordenador) */
  R.perfil = (s, el) => {
    const d = s.dados;
    el.classList.add("t-perfil");
    const itens = (d.itens || []).filter(x => x && (x.rotulo || x.texto));
    const grupos = (d.grupos || []).filter(g => g && (g.titulo || g.chips));
    el.innerHTML = `<div class="pf-foto"><i class="aura"></i><i class="raios"></i>${d.foto ? `<img src="${esc(d.foto)}" alt="">` : ""}</div>
      <div class="pf-meio">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}<h1>${md(d.nome || "")}</h1>
        <div class="pf-itens">${itens.map(x => `<div class="pf-it"><span class="ic">${icone(x.icone || "estrela")}</span><div><small>${esc(x.rotulo || "")}</small><b>${md(x.texto || "")}</b></div></div>`).join("")}</div></div>
      <div class="pf-dir">${grupos.map(g => `<div class="pf-g"><h3>${esc(g.titulo || "")}</h3><div class="chips">${listaTxt(g.chips).map(c => `<span>${esc(c)}</span>`).join("")}</div></div>`).join("")}</div>`;
    return () => {
      const im = el.querySelector(".pf-foto img");
      if (im) anim(im, [{ opacity: 0, transform: "translateX(-80px) scale(.94)", filter: "blur(10px) brightness(2.5)" }, { opacity: 1, transform: "none", filter: "blur(0px) brightness(1)" }], { delay: 150, duration: 1200, easing: "cubic-bezier(.2,.8,.2,1)" });
      anim(el.querySelector(".pf-foto .aura"), [{ opacity: 0, transform: "scale(.4)" }, { opacity: .8, transform: "none" }], { delay: 100, duration: 1400 });
      surge(el.querySelector(".pf-meio .kick"), 300, 800, 10);
      anim(el.querySelector(".pf-meio h1"), [{ opacity: 0, transform: "translateX(-40px)", clipPath: "inset(0 100% 0 0)" }, { opacity: 1, transform: "none", clipPath: "inset(0 0 0 0)" }], { delay: 450, duration: 900, easing: "cubic-bezier(.7,0,.2,1)" });
      el.querySelectorAll(".pf-it").forEach((x, i) => { anim(x, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { delay: 900 + i * 180, duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }); anim(x.querySelector(".ic"), POP, { delay: 1000 + i * 180, duration: 600 }); });
      el.querySelectorAll(".pf-g").forEach((g, gi) => {
        surge(g.querySelector("h3"), 1500 + gi * 500, 700, 8);
        g.querySelectorAll(".chips span").forEach((c, i) => anim(c, [{ opacity: 0, transform: "scale(.6) translateY(10px)" }, { opacity: 1, transform: "none" }], { delay: 1650 + gi * 500 + i * 110, duration: 600, easing: "cubic-bezier(.2,.8,.2,1.4)" }));
      });
    };
  };

  /* =================================================== v24 · VÍDEO VERTICAL (grito de guerra / provocação) */
  R.video_vertical = (s, el) => {
    const d = s.dados;
    el.classList.add("t-vvert");
    el.innerHTML = `<div class="vv-bg"></div><div class="vv-tx">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}${titulo(d.titulo)}${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}</div>
      <div class="vv-tel"><i class="brilho"></i><div class="tela"></div></div>`;
    const tela = el.querySelector(".tela"), bg = el.querySelector(".vv-bg");
    if (PREVIEW) { tela.innerHTML = `<div class="rot">▶ VÍDEO</div>`; }
    else if (d.arquivo) {
      const v = h("video"); v.src = d.arquivo; v.playsInline = true; v.preload = "auto"; v.loop = d.ao_terminar === "repetir";
      v.volume = Math.max(0, Math.min(1, d.volume == null ? 1 : +d.volume)); tela.appendChild(v); videoEl = v;
      const b = { play: () => Promise.resolve(), pause() {}, set currentTime(x) {} };   // v28: fundo é uma imagem desfocada pronta (um vídeo desfocado custava muito)
      bg.style.backgroundImage = `url('${esc(d.fundo_img || d.arquivo.replace(/\.mp4$/i, "_fundo.jpg"))}')`;
      const atraso = (d.atraso_video == null ? 1 : +d.atraso_video) * 1000, meu = contador;
      setTimeout(() => { if (meu !== contador) return; b.play().catch(() => {}); if (liberado) tocar(v); else v.play().catch(() => {}); }, ESTATICO ? 0 : atraso);
      v.addEventListener("play", () => { try { b.currentTime = v.currentTime; } catch (e) {} });
      v.addEventListener("ended", () => { if (d.ao_terminar === "avancar") navegar(+1); b.pause(); });
    }
    return () => {
      anim(el.querySelector(".vv-tel"), [{ opacity: 0, transform: "translateY(60px) rotate(4deg) scale(.85)" }, { opacity: 1, transform: "none" }], { delay: 200, duration: 1100, easing: "cubic-bezier(.2,.8,.2,1.15)" });
      anim(bg, [{ opacity: 0 }, { opacity: 1 }], { duration: 1500 });
      surge(el.querySelector(".vv-tx .kick"), 300, 800, 10);
      linhas(el.querySelector(".vv-tx .tit"), 450);
      surge(el.querySelector(".vv-tx .txt"), 1000, 900, 10);
    };
  };

  /* =================================================== v25 · NÚMERO EM DESTAQUE (anel + texto, padrão das coordenações) */
  R.destaque_num = (s, el) => {
    const d = s.dados;
    el.classList.add("t-dnum");
    const n = parseFloat(String(d.valor || "0").replace(",", ".")) || 0, pct = Math.max(0, Math.min(100, d.anel == null ? n : +d.anel));
    const R0 = 150, C = 2 * Math.PI * R0;
    el.innerHTML = `<div class="dn-anel"><svg viewBox="0 0 360 360"><defs><linearGradient id="dnG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3D6"/><stop offset=".45" stop-color="#EDCA83"/><stop offset="1" stop-color="#975626"/></linearGradient></defs>
        <circle class="trilho" cx="180" cy="180" r="${R0}"/><circle class="arco" cx="180" cy="180" r="${R0}" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - pct / 100)}"/></svg>
        <i class="giro"></i><div class="num"><b></b><small>${esc(d.sufixo == null ? "%" : d.sufixo)}</small></div></div>
      <div class="dn-tx">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}${titulo(d.titulo)}${d.texto ? `<p class="txt">${md(d.texto)}</p>` : ""}</div>`;
    const b = el.querySelector(".num b");
    return () => {
      const arco = el.querySelector(".arco");
      anim(el.querySelector(".dn-anel"), [{ opacity: 0, transform: "scale(.7) rotate(-20deg)" }, { opacity: 1, transform: "none" }], { delay: 100, duration: 1000, easing: "cubic-bezier(.2,.8,.2,1.2)" });
      anim(arco, [{ strokeDashoffset: C }, { strokeDashoffset: C * (1 - pct / 100) }], { delay: 500, duration: 2000, easing: "cubic-bezier(.2,.8,.2,1)" });
      conta(b, n, { dec: String(d.valor).includes(",") ? 1 : 0, d: 500, dur: 2000 });
      surge(el.querySelector(".dn-tx .kick"), 400, 800, 10);
      linhas(el.querySelector(".dn-tx .tit"), 600);
      surge(el.querySelector(".dn-tx .txt"), 1300, 900, 10);
      setTimeout(() => { if (!ESTATICO) faiscas(el.querySelector(".dn-anel"), [[50, 4]], 0, 0, 1); }, ESTATICO ? 0 : 2400);
    };
  };

  /* =================================================== v26 · PILARES DO ANO (linha do tempo mês a mês, 1 mês por clique) */
  const stPilar = v => { v = String(v || "").trim().toUpperCase(); return v === "E" ? "e" : v === "P" ? "p" : v === "X" ? "x" : v === "N" ? "n" : "-"; };
  R.pilares_ano = (s, el) => {
    const d = s.dados;
    el.classList.add("t-pilares");
    const pil = listaTxt(d.pilares), ms = (d.meses || []).filter(m => m && m.mes);
    const M = ms.length, P = pil.length;
    const grade = ms.map(m => { const v = String(m.valores || "").split(/[;,\s]+/).filter(Boolean); return pil.map((_, j) => stPilar(v[j])); });
    const X0 = 262, X1 = 1170, cw = (X1 - X0) / Math.max(1, M), Y0 = 168, rh = Math.min(46, 316 / Math.max(1, P));
    const icoP = ["pessoas", "casa", "escudo", "estrela", "cartao", "foguete", "check", "grafico"];
    const totE = j => grade.reduce((a, g) => a + (g[j] === "e" ? 1 : 0), 0);
    const mesesFechados = grade.filter(g => g.some(x => x === "e" || x === "n")).length;
    const totalE = grade.reduce((a, g) => a + g.filter(x => x === "e").length, 0);
    const cel = (st) => st === "e" ? `<span class="ok">${icone("check")}</span>` : st === "n" ? `<span class="no"><i></i></span>` : st === "p" ? `<span class="pj"><i></i></span>` : st === "x" ? `<span class="npj"><i></i></span>` : "";
    el.innerHTML = `<div class="pa-top">${d.sobretitulo ? `<div class="kick">${esc(d.sobretitulo)}</div>` : ""}${titulo(d.titulo)}</div>
      <div class="pa-leg"><span><b class="ok"></b>Entregue</span><span><b class="no"></b>Não entregue</span><span><b class="pj"></b>Projeta</span><span><b class="npj"></b>Não projeta</span></div>
      <div class="pa-grade">
        <div class="pa-cursor" style="width:${cw}px;left:${X0}px"></div>
        <div class="pa-linha" style="left:${X0 + cw / 2}px;width:${cw * (M - 1)}px"><i class="cheia"></i></div>
        ${ms.map((m, i) => { const n7 = grade[i].filter(x => x === "e").length; return `<div class="pa-mes" data-i="${i}" style="left:${X0 + i * cw}px;width:${cw}px"><i class="nd"></i><b>${esc(String(m.mes).slice(0, 3))}</b>${n7 === P && P ? `<em class="perf">${P}/${P}</em>` : ""}</div>`; }).join("")}
        ${pil.map((p, j) => `<div class="pa-pil" data-j="${j}" style="top:${Y0 + j * rh}px;height:${rh}px"><span class="ic">${icone(icoP[j % icoP.length])}</span><b>${esc(p)}</b></div>`).join("")}
        ${grade.map((g, i) => g.map((st, j) => `<div class="pa-c st-${st}" data-i="${i}" data-j="${j}" style="left:${X0 + i * cw}px;top:${Y0 + j * rh}px;width:${cw}px;height:${rh}px">${cel(st)}</div>`).join("")).join("")}
        <div class="pa-dir">
          <div class="pa-tot"><b class="n">0</b><small>${esc(d.rotulo_total || "entregas no ano")}</small><em>${esc((d.rotulo_base || "de {x} possíveis").replace("{x}", mesesFechados * P))}</em></div>
          ${pil.map((p, j) => `<div class="pa-r" data-j="${j}" style="top:${Y0 + j * rh}px;height:${rh}px"><i class="bar"><i style="width:0%"></i></i><b class="v">0</b></div>`).join("")}
        </div>
      </div>
      <div class="pa-detalhe"></div>
      ${d.fecho ? `<div class="pa-fecho">${md(d.fecho)}</div>` : ""}`;
    const cont = j => el.querySelector(`.pa-r[data-j="${j}"]`);
    let atual = -1;
    const conta_ = (k) => {   // k = meses revelados
      for (let j = 0; j < P; j++) {
        let n = 0; for (let i = 0; i < k; i++) if (grade[i][j] === "e") n++;
        const r = cont(j); r.querySelector(".v").textContent = n; r.querySelector(".bar i").style.width = (mesesFechados ? n / mesesFechados * 100 : 0) + "%";
      }
      let t = 0; for (let i = 0; i < k; i++) t += grade[i].filter(x => x === "e").length;
      el.querySelector(".pa-tot .n").textContent = t;
    };
    const detalhe = (i) => {
      const dt = el.querySelector(".pa-detalhe");
      if (i < 0 || i >= M) { dt.classList.remove("on"); return; }
      const g = grade[i], e = g.filter(x => x === "e").length, pj = g.filter(x => x === "p").length;
      dt.innerHTML = g.some(x => x === "e" || x === "n") ? `<b>${esc(ms[i].mes)}</b><span>${e} de ${P} pilares entregues</span>` : `<b>${esc(ms[i].mes)}</b><span>Projeção: ${pj} de ${P} pilares</span>`;
      dt.style.left = Math.min(1180 - 120, Math.max(X0, X0 + i * cw + cw / 2 - 120)) + "px";
      dt.classList.add("on");
    };
    const mostra = (k, anima) => {   // k = 0 intro, 1..M meses, M+1 resumo
      const reveal = Math.min(k, M);
      el.querySelectorAll(".pa-c").forEach(c => {
        const i = +c.dataset.i, on = i < reveal, era = c.classList.contains("on");
        c.classList.toggle("on", on);
        if (on && !era && anima && i === reveal - 1) {
          const sp = c.firstElementChild; if (sp) anim(sp, [{ opacity: 0, transform: "scale(0) rotate(-40deg)" }, { opacity: 1, transform: "scale(1.25)", offset: .7 }, { opacity: 1, transform: "none" }], { delay: 120 + +c.dataset.j * 70, duration: 520, easing: "cubic-bezier(.2,.8,.2,1.4)", fill: "none" });
        }
      });
      el.querySelectorAll(".pa-mes").forEach(m => { const i = +m.dataset.i; m.classList.toggle("on", i < reveal); m.classList.toggle("atual", i === reveal - 1 && k <= M); });
      const cur = el.querySelector(".pa-cursor");
      cur.style.transform = `translateX(${Math.max(0, reveal - 1) * cw}px)`; cur.classList.toggle("on", k >= 1 && k <= M);
      el.querySelector(".pa-linha .cheia").style.transform = `scaleX(${M > 1 ? Math.max(0, reveal - 1) / (M - 1) : 0})`;
      if (anima && k >= 1 && k <= M) {
        const ultimo = reveal - 1, g = grade[ultimo];
        g.forEach((st, j) => { if (st === "e") setTimeout(() => { const r = cont(j); anim(r.querySelector(".v"), POP, { duration: 450, fill: "none" }); }, 200 + j * 70); });
        setTimeout(() => conta_(reveal), 250);
        if (g.every(x => x === "e")) { const pf = el.querySelector(`.pa-mes[data-i="${ultimo}"] .perf`); if (pf) { anim(pf, [{ opacity: 0, transform: "translateY(10px) scale(.5)" }, { opacity: 1, transform: "none" }], { delay: 650, duration: 600, easing: "cubic-bezier(.2,.8,.2,1.5)" }); faiscas(el.querySelector(`.pa-mes[data-i="${ultimo}"]`), [[50, 0]], 700, 0, .8); } }
        detalhe(ultimo);
      } else { conta_(reveal); detalhe(k >= 1 && k <= M ? reveal - 1 : -1); }
      const fim = k > M;
      el.classList.toggle("resumo", fim);
      if (fim) {
        const mx = Math.max(...pil.map((_, j) => totE(j)));
        el.querySelectorAll(".pa-r, .pa-pil").forEach(r => r.classList.toggle("lider", totE(+r.dataset.j) === mx));
        if (anima) { anim(el.querySelector(".pa-tot .n"), [{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 700, fill: "none" }); const f = el.querySelector(".pa-fecho"); if (f) anim(f, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { delay: 300, duration: 800 }); }
      } else el.querySelectorAll(".lider").forEach(r => r.classList.remove("lider"));
    };
    el._passo = (n, animar) => { atual = n; mostra(n, animar && !ESTATICO); };
    // interativo: clicar num mês mostra o detalhe do mês; clicar num pilar destaca a linha
    el.querySelectorAll(".pa-mes").forEach(m => m.addEventListener("click", ev => { ev.stopPropagation(); const i = +m.dataset.i; el.querySelectorAll(".pa-c").forEach(c => c.classList.toggle("foco-m", +c.dataset.i === i)); detalhe(i); }));
    el.querySelectorAll(".pa-pil").forEach(p => p.addEventListener("click", ev => { ev.stopPropagation(); const j = +p.dataset.j, on = !p.classList.contains("foco"); el.querySelectorAll(".pa-pil,.pa-r").forEach(x => x.classList.toggle("foco", on && +x.dataset.j === j)); el.querySelectorAll(".pa-c").forEach(c => c.classList.toggle("foco-p", on && +c.dataset.j === j)); el.classList.toggle("com-foco", on); }));
    return () => {
      surge(el.querySelector(".pa-top .kick"), 150, 700, 10);
      linhas(el.querySelector(".pa-top .tit"), 250);
      surge(el.querySelector(".pa-leg"), 700, 700, 6);
      el.querySelectorAll(".pa-pil").forEach((p, j) => anim(p, [{ opacity: 0, transform: "translateX(-30px)" }, { opacity: 1, transform: "none" }], { delay: 400 + j * 70, duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" }));
      el.querySelectorAll(".pa-mes").forEach((m, i) => anim(m, [{ opacity: 0, transform: "translateY(-12px)" }, { opacity: 1, transform: "none" }], { delay: 500 + i * 45, duration: 500 }));
      anim(el.querySelector(".pa-linha"), [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { delay: 500, duration: 1100, easing: "cubic-bezier(.7,0,.2,1)" });
      el.querySelectorAll(".pa-r").forEach((r, j) => anim(r, [{ opacity: 0, transform: "translateX(30px)" }, { opacity: 1, transform: "none" }], { delay: 600 + j * 70, duration: 600 }));
      surge(el.querySelector(".pa-tot"), 700, 700, 8);
    };
  };

  /* =================================================== FUNDO / CENA */
  const fundos = { liquido: $("#bgLiquido"), particulas: $("#bgParticulas"), premiacao: $("#bgPremio"), estadio1: $("#bgEstadio1"), estadio2: $("#bgEstadio2"), speakers: $("#bgSpeakers"), herois: $("#bgHerois") };
  if (PREVIEW) Object.values(fundos).forEach(v => { v.removeAttribute("autoplay"); v.pause(); v.preload = "none"; v.src = ""; v.poster = v.dataset.poster; });
  /* v24: fundo em vídeo por coordenação (loop). Trocar de coordenação = transição de faixas + flash */
  const bgC = $("#bgCoord"), cvs = [...bgC.querySelectorAll("video")];
  function fundoCoord(src) {
    if (!src) {
      bgC.classList.remove("on");
      if (!PREVIEW) setTimeout(() => { if (!bgC.classList.contains("on")) cvs.forEach(v => { try { v.pause(); } catch (e) {} }); }, 1700);
      return;
    }
    const estavaOn = bgC.classList.contains("on");
    bgC.classList.add("on");
    const ativo = cvs.find(v => v.classList.contains("on"));
    if (ativo && ativo.dataset.src === src) { if (!PREVIEW && ativo.paused) ativo.play().catch(() => {}); return; }
    const novo = cvs.find(v => v !== ativo) || cvs[0];
    novo.dataset.src = src;
    if (PREVIEW) { novo.removeAttribute("src"); novo.poster = src.replace(/\.mp4$/, ".jpg"); }
    else { novo.poster = src.replace(/\.mp4$/, ".jpg"); novo.src = src; try { novo.currentTime = 0; } catch (e) {} novo.play().catch(() => {}); }
    novo.style.zIndex = 2; if (ativo) ativo.style.zIndex = 1;
    novo.classList.add("on");
    if (ativo && estavaOn && !PREVIEW) {
      novo.animate([{ clipPath: "polygon(0 0,0 0,0 100%,0 100%)", transform: "scale(1.12)", filter: "blur(10px) brightness(1.8)" },
        { clipPath: "polygon(0 0,100% 0,100% 100%,0 100%)", transform: "scale(1)", filter: "blur(0px) brightness(1)" }], { duration: 1300, easing: "cubic-bezier(.75,0,.25,1)" });
      ativo.animate([{ transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(.94) translateX(-60px)", filter: "brightness(.5)" }], { duration: 1300, easing: "cubic-bezier(.75,0,.25,1)", fill: "forwards" });
      bgC.querySelector(".cflash").animate([{ opacity: 0, transform: "translateX(-30%) skewX(-18deg)" }, { opacity: 1, offset: .5 }, { opacity: 0, transform: "translateX(130%) skewX(-18deg)" }], { duration: 1300, easing: "cubic-bezier(.75,0,.25,1)" });
      setTimeout(() => { if (!ativo.classList.contains("on")) { ativo.getAnimations().forEach(a => a.cancel()); } }, 1500);
    }
    if (ativo) { ativo.classList.remove("on"); if (!PREVIEW) setTimeout(() => { if (!ativo.classList.contains("on")) try { ativo.pause(); } catch (e) {} }, 1600); }
  }
  function aplicarFundo(s) {
    const tipo = s.fundo || "liquido";
    Object.entries(fundos).forEach(([k, v]) => {
      const on = k === tipo;
      v.classList.toggle("on", on);
      if (!PREVIEW) {
        if (on && v.paused) v.play().catch(() => {});
        if (!on && !v.paused) setTimeout(() => { if (!v.classList.contains("on")) v.pause(); }, 1700);   // economiza processamento
      }
    });
    $("#fundoEscuro").classList.toggle("on", tipo === "escuro");
    fundoCoord(tipo === "coordenacao" ? (s.fundo_video || "midia/coordenacao/bg_luiz.mp4") : null);
    const veu = $("#veu");
    veu.classList.remove("centro");
    const esc_ = s.escurecimento != null ? +s.escurecimento : (cfg.geral && cfg.geral.escurecimento != null ? +cfg.geral.escurecimento : .62);
    veu.style.opacity = s.tipo === "video" ? 0 : Math.max(0, Math.min(1, esc_ / .62));
  }

  /* pré-aquecimento: enquanto um slide está no ar, carrega e decodifica imagens do próximo e prepara os números dourados */
  const aquecidos = new Set();
  function preaquecer(i) {
    const s = slidesAtivos()[i]; if (!s || PREVIEW) return;
    const json = JSON.stringify(s);
    (json.match(/midia\/[^"]+?\.(?:jpg|jpeg|png|webp)/gi) || []).concat((json.match(/app\/[^"]+?\.png/gi) || [])).forEach(src => {
      if (aquecidos.has(src)) return; aquecidos.add(src); const im = new Image(); im.decoding = "async"; im.src = src; if (im.decode) im.decode().catch(() => {}); });
    const cb = window.requestIdleCallback || (f => setTimeout(f, 200));
    if (s.tipo === "anuncio" && window.Ouro3D) {                     // um glifo por vez, sem travar a animação do slide atual
      const tam = +s.dados.tamanho_numero || 230, gl = [...new Set(String(s.dados.valor || "0123456789%").replace(/\s/g, "") + "0123456789")];
      const tarefas = [() => ouroAjustado(limpo(s.dados.titulo).toUpperCase(), { max: 1380, tam: +s.dados.tamanho || 96, track: 2 })].concat(gl.map(c => () => Ouro3D.texto(c, { tam, track: -2 })));
      const um = () => { const f = tarefas.shift(); if (!f) return; try { f(); } catch (e) {} cb(um); };
      setTimeout(() => cb(um), 600);
    }
  }
  function slidesAtivos() { return cfg.slides.filter(s => s.ativo !== false); }

  function montar(s, { animar = true, fade = 0 } = {}) {
    contador++;
    anims.length = 0;
    if (videoEl) { const v = videoEl; try { v.pause(); } catch (e) {} setTimeout(() => { try { v.removeAttribute("src"); v.load(); } catch (e) {} }, fade + 50); videoEl = null; }
    const antigos = [...cena.children];
    if (fade > 0) {
      antigos.forEach(o => { o.style.zIndex = 1; o.animate([{ opacity: getComputedStyle(o).opacity }, { opacity: 0 }], { duration: fade * .7, easing: "ease-in", fill: "forwards" }); setTimeout(() => o.remove(), fade); });
    } else antigos.forEach(o => o.remove());
    if (!s) { trilha(null); return; }
    aplicarFundo(s);
    trilha(s, !animar);
    if (!PREVIEW) { const prox = atual + 1; setTimeout(() => preaquecer(prox), 900); }
    /* v28: num slide de vídeo, o fundo em vídeo fica parado (economiza decodificação: o vídeo do slide fica liso) */
    if (!PREVIEW && /^(retrospectiva|video|video_vertical)$/.test(s.tipo) && s.dados && s.dados.arquivo) {
      const meu = contador;
      setTimeout(() => { if (meu === contador) document.querySelectorAll("#fundo video").forEach(v => { try { v.pause(); } catch (e) {} }); }, (fade || 0) + 1500);
    }
    const el = h("div", "slide fundo-" + (s.fundo || "liquido"));
    el.dataset.id = s.id;
    el.style.zIndex = 2;
    cena.appendChild(el);
    if (fade > 0) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fade, easing: "ease-out" });
    const fn = R[s.tipo];
    if (!fn) { el.innerHTML = `<div class="cab"><div class="kick">Tipo desconhecido</div></div>`; return; }
    ESTATICO = !animar;
    const play = fn(s, el);
    if (el._passo) el._passo(passo, animar, true);
    if (play) play();
    ESTATICO = false;
    requestAnimationFrame(() => el.classList.add("vivo"));
  }

  function irPara(i, { animar = true, transicao = true } = {}) {
    const lista = slidesAtivos();
    if (!lista.length) { cena.innerHTML = ""; return; }
    i = Math.max(0, Math.min(lista.length - 1, i));
    const s = lista[i];
    const dur = (cfg.geral && +cfg.geral.transicao) || 1000;
    document.documentElement.style.setProperty("--vt-dur", dur + "ms");
    atual = i;
    montar(s, { animar, fade: transicao && !PREVIEW_SEM_VT ? Math.min(1400, Math.max(300, dur * .8)) : 0 });
  }
  const PREVIEW_SEM_VT = Q.get("preview") === "2";   // miniatura do próximo slide: sem transição

  /* navegação: com o painel aberto, quem decide é o painel; sem painel, o telão navega sozinho */
  function navegar(dir) {
    if (PREVIEW) return;
    const lista = slidesAtivos(), s = lista[atual], n = SMPassos(s);
    const a0 = atual, p0 = passo;
    if (dir > 0) { if (passo < n - 1) mudarPasso(passo + 1); else if (atual < lista.length - 1) { passo = 0; irPara(atual + 1); } }
    else { if (passo > 0) mudarPasso(passo - 1); else if (atual > 0) { passo = Math.max(0, SMPassos(lista[atual - 1]) - 1); irPara(atual - 1); } }
    if (atual === a0 && passo === p0) return;
    SMBus.enviar({ tipo: "pos", atual, passo, seq: novoSeq(), papel: PAPEL });   // o painel acompanha
    status();
  }
  function mudarPasso(n, animar = true) {
    passo = n;
    const sA = slidesAtivos()[atual]; if (sA && sA.audio_no_clique) trilha(sA);
    const el = cena.lastElementChild;
    if (el && el._passo) el._passo(passo, animar, false);
  }

  /* =================================================== ESCALA / TELA */
  function modoTela() {          // a tecla E grava uma escolha local, que vale até o painel mudar o modo de saída
    const base = window.SM_ONLINE ? "ajustar" : ((cfg.tela || {}).modo || "ajustar"); let o = null;
    try { o = JSON.parse(localStorage.getItem("sm_tela_modo_local") || "null"); } catch (e) {}
    return o && o.base === base ? o.modo : base;
  }
  function escala() {
    const t = cfg.tela || {}, modo = PREVIEW ? "ajustar" : modoTela();
    if (modo === "pixel") {
      palco.style.transform = `translate(${+t.offsetX || 0}px,${+t.offsetY || 0}px)`;
    } else if (modo === "preencher") {            // v28: ocupa a janela inteira (sem bordas pretas), mesmo que a proporção não seja 3:1
      palco.style.transform = `scale(${innerWidth / 1536},${innerHeight / 512})`;
    } else {
      const k = Math.min(innerWidth / 1536, innerHeight / 512);
      const x = (innerWidth - 1536 * k) / 2, y = (innerHeight - 512 * k) / 2;
      palco.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    }
    $("#guias").classList.toggle("on", !!(cfg.geral && cfg.geral.guias));
  }
  addEventListener("resize", escala);
  document.addEventListener("fullscreenchange", () => setTimeout(escala, 60));
  try { new ResizeObserver(escala).observe(document.documentElement); } catch (e) {}

  /* =================================================== COMUNICAÇÃO */
  function status() {
    const v = videoEl;
    SMBus.enviar({ tipo: "status", papel: PAPEL, atual, passo, seq, preto, liberado,
      video: v ? { t: v.currentTime || 0, d: v.duration || 0, pausado: v.paused, mudo: v.muted, vol: v.volume } : null });
  }
  setInterval(() => { if (!PREVIEW) status(); }, 500);

  SMBus.ouvir(m => {
    if (!m) return;
    if (m.alvo && m.alvo !== PAPEL && !(m.alvo === "principal" && PAPEL !== "preview-2")) return;
    if (m.tipo === "painel") { painelVisto = Date.now(); return; }
    if (m.tipo === "estado") {
      if (PAPEL !== "preview-2") {
        const ms = +m.seq || 0;
        if (ms && ms < seq) { if (!PREVIEW) SMBus.enviar({ tipo: "pos", atual, passo, seq, papel: PAPEL }); return; }   // painel atrasado: ignora e mostra onde o telão está
        if (ms) seq = ms;
      }
      const np = +m.passo || 0;
      if (m.crono !== undefined) crono = m.crono;
      const novoHash = hashOf(m.config);
      const antes = hashOf(slidesAtivos()[atual] || null) + hashOf(cfg.geral || {});
      let mudouCfg = novoHash !== cfgHash;
      if (mudouCfg) {
        cfg = m.config; cfgHash = novoHash; escala();
        mudouCfg = antes !== hashOf(slidesAtivos()[atual] || null) + hashOf(cfg.geral || {});
      }
      preto = !!m.preto; $("#preto").classList.toggle("on", preto);
      if (m.atual !== atual || m.forcar) { passo = np; irPara(m.atual, { animar: !m.estatico && !PREVIEW, transicao: m.atual !== atual && !PREVIEW }); }   // v28: miniaturas do painel sem animação (não disputam o processador com o telão)
      else if (mudouCfg) {
        const s = slidesAtivos()[atual];
        passo = np;
        if (s && (s.tipo === "video" || s.tipo === "retrospectiva") && videoEl && !PREVIEW) aplicarFundo(s);   // não reinicia o vídeo em edição
        else montar(s, { animar: false });
      } else if (np !== passo) mudarPasso(np, !PREVIEW);
    } else if (m.tipo === "replay") {
      irPara(atual, { animar: true, transicao: false });
    } else if (m.tipo === "video" && (videoEl || trilhaEl)) {
      const v = videoEl || trilhaEl;
      if (m.acao === "play") tocar(v);
      if (m.acao === "pause") v.pause();
      if (m.acao === "reiniciar") { v.currentTime = 0; tocar(v); }
      if (m.acao === "seek") v.currentTime = +m.t || 0;
      if (m.acao === "volume") v.volume = Math.max(0, Math.min(1, +m.v));
      if (m.acao === "mudo") v.muted = !v.muted;
    } else if (m.tipo === "fechar" && !PREVIEW) {
      window.close();
    } else if (m.tipo === "som" && !PREVIEW) { tocarAlarme(m.som || "sino");
    } else if (m.tipo === "ping") status();
  });

  /* teclado no telão (passador ligado ao computador do telão) */
  addEventListener("keydown", e => {
    if (PREVIEW) return;
    if (!liberado && (e.key === "Enter" || e.key === " ")) { liberar(); return; }
    if (!liberado && e.key === "Escape") { pedirFechar(); return; }
    const k = e.key;
    if (k === "F5" || (e.ctrlKey && (k === "r" || k === "R"))) { e.preventDefault(); return; }   // passadores enviam F5: não recarregar
    if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter", "MediaTrackNext"].includes(k)) { e.preventDefault(); navegar(+1); }
    if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace", "MediaTrackPrevious"].includes(k)) { e.preventDefault(); navegar(-1); }
    if (k === "b" || k === "B" || k === ".") SMBus.enviar({ tipo: "cmd", acao: "preto", papel: PAPEL });
    if (k === "f" || k === "F") telaCheia();
    if (k === "Escape") { e.preventDefault(); pedirFechar(); }
    if (k === "c" || k === "C") document.body.classList.toggle("cursor");
    if (k === "l" || k === "L") {                 // v28: modo leve para computadores mais fracos
      const on = !document.body.classList.contains("leve"); document.body.classList.toggle("leve", on);
      try { localStorage.setItem("sm_leve", on ? "1" : "0"); } catch (e) {}
      aviso(on ? "Modo leve ligado (menos efeitos, mais fluidez)" : "Modo leve desligado (todos os efeitos)");
    }
    if (k === "e" || k === "E") {                 // v28: alterna entre preencher a tela (sem bordas) e manter a proporção 3:1
      const novo = modoTela() === "preencher" ? "ajustar" : "preencher";
      try { localStorage.setItem("sm_tela_modo_local", JSON.stringify({ modo: novo, base: (cfg.tela || {}).modo || "ajustar" })); } catch (e) {}
      escala(); aviso(novo === "preencher" ? "Tela: preencher tudo (sem bordas)" : "Tela: proporção 3:1 (com bordas)");
    }
  });

  function aviso(txt) {
    let a = document.getElementById("avisoTela");
    if (!a) { a = document.createElement("div"); a.id = "avisoTela"; document.body.appendChild(a); }
    a.textContent = txt; a.classList.add("on"); clearTimeout(a._t); a._t = setTimeout(() => a.classList.remove("on"), 2200);
  }
  function telaCheia() {
    const d = document.documentElement;
    if (!document.fullscreenElement) { if (d.requestFullscreen) d.requestFullscreen().catch(() => {}); }
    else document.exitFullscreen().catch(() => {});
  }
  /* cursor aparece ao mover o mouse e some depois de 2 s parado */
  let tCursor = null;
  addEventListener("mousemove", () => {
    if (PREVIEW) return;
    document.body.classList.remove("semcursor");
    clearTimeout(tCursor); tCursor = setTimeout(() => document.body.classList.add("semcursor"), 2000);
  });
  /* ESC: pressionar duas vezes seguidas fecha o telão */
  let escEm = 0;
  function pedirFechar() {
    if (window.SM_ONLINE) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return; }
    const agora = Date.now();
    if (agora - escEm < 2500) {
      SMBus.enviar({ tipo: "status", papel: PAPEL, fechado: true });
      window.close();
      setTimeout(() => { aviso("Para fechar, use o X da janela."); }, 300);
      return;
    }
    escEm = agora;
    aviso("Pressione ESC novamente para fechar o telão");
  }
  function aviso(t) {
    let a = document.getElementById("aviso");
    if (!a) { a = h("div"); a.id = "aviso"; document.body.appendChild(a); }
    a.textContent = t; a.classList.add("on");
    clearTimeout(a._t); a._t = setTimeout(() => a.classList.remove("on"), 2400);
  }
  function mostrarPortao(on) { const p = $("#portao"); if (p) p.style.display = on ? "flex" : "none"; }
  function liberar() {
    liberado = true; mostrarPortao(false); ctxAudio();
    if (videoEl) tocar(videoEl);
    if (trilhaEl && trilhaEl.paused) trilhaEl.play().then(() => fadeAudio(trilhaEl, trilhaEl._vol, trilhaEl._ent)).catch(() => {});
    Object.values(fundos).forEach(v => { if (v.classList.contains("on")) v.play().catch(() => {}); });
    status();
  }
  if (!PREVIEW) {
    $("#portao").addEventListener("click", e => { e.stopPropagation(); liberar(); });
    /* clique no telão avança (botão esquerdo) e volta (botão direito) */
    $("#palco").addEventListener("click", () => { if (liberado && !(cfg.geral && cfg.geral.clique_avanca === false)) navegar(+1); });
    addEventListener("contextmenu", e => { e.preventDefault(); if (liberado && !(cfg.geral && cfg.geral.clique_avanca === false)) navegar(-1); });
    mostrarPortao(!liberado);
    if (!liberado) {          // se o navegador já permite som automático, não precisa do clique
      try {
        const t = document.createElement("audio");
        t.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
        const pr = t.play();
        if (pr && pr.then) pr.then(() => { if (!liberado) liberar(); }).catch(() => {});
      } catch (e) {}
    }
    // janela aberta fora da área visível: traz de volta
    setTimeout(() => {
      try {
        const L = screen.availLeft || 0, T = screen.availTop || 0;
        const fora = window.screenX > L + screen.availWidth - 80 || window.screenX + window.outerWidth < L + 80 || window.screenY > T + screen.availHeight - 80;
        if (fora) window.moveTo(L + 20, T + 20);
      } catch (e) {}
    }, 600);
  } else mostrarPortao(false);

  /* =================================================== ONLINE: barra de controle para quem assiste */
  if (window.SM_ONLINE && !PREVIEW) {
    const bar = h("div", "", `<button class="cb" data-a="ant" aria-label="Voltar">‹</button><button class="cb cont" data-a="lista"><b>1</b> / <span>1</span></button><button class="cb" data-a="prox" aria-label="Avançar">›</button><button class="cb" data-a="tela" aria-label="Tela cheia">⛶</button>`);
    bar.id = "ctlOnline"; document.body.appendChild(bar);
    const lst = h("div"); lst.id = "listaOnline"; document.body.appendChild(lst);
    const abreLista = () => {
      const L = slidesAtivos();
      lst.innerHTML = `<div class="lw"><div class="lh"><b>Slides</b><button class="cb" data-a="fecha">✕</button></div><ol>${L.map((s, i) => `<li data-i="${i}" class="${i === atual ? "on" : ""}">${esc(String(s.nome || s.id).replace(/\s*\(.*?\)\s*$/, ""))}</li>`).join("")}</ol></div>`;
      lst.classList.add("on"); const on = lst.querySelector("li.on"); if (on) on.scrollIntoView({ block: "center" });
    };
    lst.addEventListener("click", e => {
      e.stopPropagation();
      const li = e.target.closest("li"); if (li) { passo = 0; irPara(+li.dataset.i); }
      if (li || e.target.closest('[data-a="fecha"]') || e.target === lst) lst.classList.remove("on");
    });
    bar.addEventListener("click", e => {
      e.stopPropagation(); const b = e.target.closest("[data-a]"); if (!b) return;
      if (!liberado) liberar();
      const a = b.dataset.a;
      if (a === "ant") navegar(-1); else if (a === "prox") navegar(+1); else if (a === "tela") telaCheia(); else if (a === "lista") abreLista();
    });
    let tBar = null;
    const mostraBar = () => { bar.classList.add("on"); clearTimeout(tBar); tBar = setTimeout(() => bar.classList.remove("on"), 2800); };
    addEventListener("mousemove", mostraBar); addEventListener("touchstart", mostraBar, { passive: true }); mostraBar();
    setInterval(() => { bar.querySelector("b").textContent = atual + 1; bar.querySelector("span").textContent = slidesAtivos().length; }, 300);
    /* celular: arrastar para o lado avança/volta */
    let x0 = null;
    addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    addEventListener("touchend", e => { if (x0 == null || !liberado) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) navegar(dx < 0 ? +1 : -1); }, { passive: true });
  }

  /* =================================================== INÍCIO */
  cfgHash = hashOf(cfg);
  escala();
  /* fontes carregadas antes do primeiro slide: o ajuste automático do tamanho dos títulos depende delas */
  let iniciou = false;
  const comecar = () => { if (iniciou) return; iniciou = true; irPara(atual, { animar: true, transicao: false }); };
  try {
    Promise.all(["300", "500", "700", "800", "900"].map(w => document.fonts.load(`${w} 40px Montserrat`))
      .concat(["200 italic 30px Montserrat", "300 italic 30px Montserrat", "800 40px Inter", "600 16px Inter", "400 40px BebasNeue"].map(f => document.fonts.load(f))))
      .then(comecar, comecar);
  } catch (e) { comecar(); }
  setTimeout(comecar, 1500);
  SMBus.enviar({ tipo: "ola", papel: PAPEL });
  window.SMTelao = { irPara: (i, o) => { passo = (o && o.passo) || 0; irPara(i, o); }, cfg: () => cfg, atual: () => atual, passo: () => passo, navegar, mudarPasso,
    trilha: () => trilhaEl && { arq: trilhaEl._arq, t: +trilhaEl.currentTime.toFixed(1), parado: trilhaEl.paused, vol: +trilhaEl.volume.toFixed(2), loop: trilhaEl.loop, id: trilhaEl._id } };
})();
