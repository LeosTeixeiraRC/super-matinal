/* Canal de comunicação entre PAINEL e TELÃO — 100% offline.
   Usa três caminhos ao mesmo tempo (o que estiver disponível no navegador):
   1) postMessage direto entre as janelas (quando o painel abre o telão)
   2) BroadcastChannel
   3) evento "storage" do localStorage                                     */
(function () {
  const NOME = "supermatinal10";
  const vistos = new Set();
  const ouvintes = [];
  const meuId = Math.random().toString(36).slice(2);
  const janelas = new Set();
  let bc = null;
  try { bc = new BroadcastChannel(NOME); bc.onmessage = e => receber(e.data); } catch (e) {}

  function receber(m) {
    if (!m || m.__sm !== NOME || m.de === meuId || vistos.has(m.id)) return;
    vistos.add(m.id);
    if (vistos.size > 500) vistos.clear();
    ouvintes.forEach(f => { try { f(m.msg, m); } catch (e) { console.error(e); } });
  }
  window.addEventListener("message", e => receber(e.data));
  window.addEventListener("storage", e => {
    if (e.key === NOME + "_msg" && e.newValue) { try { receber(JSON.parse(e.newValue)); } catch (_) {} }
  });

  function enviar(msg) {
    const env = { __sm: NOME, id: meuId + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7), de: meuId, msg };
    try { bc && bc.postMessage(env); } catch (e) {}
    janelas.forEach(w => { try { if (w && !w.closed) w.postMessage(env, "*"); else janelas.delete(w); } catch (e) {} });
    try { if (window.opener && !window.opener.closed) window.opener.postMessage(env, "*"); } catch (e) {}
    try { if (window.parent && window.parent !== window) window.parent.postMessage(env, "*"); } catch (e) {}
    try {
      const s = JSON.stringify(env);
      if (s.length < 1500000) localStorage.setItem(NOME + "_msg", s);
    } catch (e) {}
  }

  window.SMBus = {
    enviar,
    ouvir: f => ouvintes.push(f),
    registrarJanela: w => w && janelas.add(w),
    id: meuId
  };

  /* quantos cliques (passos) cada slide tem antes de ir para o próximo */
  window.SMPassos = function (s) {
    if (!s || !s.dados) return 1;
    return passosBase(s) + (s.audio && s.audio_no_clique ? 1 : 0);
  };
  function passosBase(s) {
    const d = s.dados, n = a => (a || []).length;
    switch (s.tipo) {
      case "premissas": return n(d.itens) + 2;
      case "hino": return d.modo === "completo" ? 1 : Math.max(1, (d.estrofes || []).filter(x => String(x.texto || "").trim()).length);
      case "mapa": return 2 + n(d.proximos);
      case "coordenadores": return d.revelar === "todos" ? 1 : Math.max(1, n(d.itens));
      case "vencedores": return n(d.itens) + 1;
      case "pilares_ano": return 2 + (d.meses || []).filter(m => m && m.mes).length;
      case "linha_tempo": return 1 + (d.paradas || []).filter(p => p && (p.titulo || p.ano)).length + (String(d.fecho || "").trim() ? 1 : 0);
      case "equipe": return d.frase_no_clique && String(d.frase || "").trim() ? 2 : 1;
      case "evolucao": return 1 + (d.destaques || []).filter(x => x && (x.titulo || x.texto)).length + (String(d.fecho || "").trim() ? 1 : 0);
      default: return 1;
    }
  }

  /* inclui na configuração salva os slides novos do padrão (mesmo sem mudança de versão).
     "conhecidos" guarda os ids já vistos: um slide apagado no painel não volta sozinho. */
  function incluirNovos(c) {
    const pad = window.CONFIG_PADRAO.slides;
    const conhecidos = new Set(c.conhecidos || c.slides.map(x => x.id));
    let mudou = !c.conhecidos;
    pad.forEach((x, i) => {
      if (conhecidos.has(x.id)) return;
      if (!c.slides.some(y => y.id === x.id)) {
        let pos = 0;
        for (let k = i - 1; k >= 0; k--) { const j = c.slides.findIndex(y => y.id === pad[k].id); if (j >= 0) { pos = j + 1; break; } }
        c.slides.splice(pos, 0, JSON.parse(JSON.stringify(x)));
      }
      conhecidos.add(x.id); mudou = true;
    });
    c.conhecidos = [...conhecidos];
    return mudou;
  }

  /* armazenamento da configuração editada */
  const CHAVE = NOME + "_config_v1";
  window.SMConfig = {
    carregar() {
      try {
        const s = localStorage.getItem(CHAVE);
        if (s) {
          const c = JSON.parse(s);
          if (c && c.slides && c.versao === window.CONFIG_PADRAO.versao) { if (incluirNovos(c)) localStorage.setItem(CHAVE, JSON.stringify(c)); return c; }
          const RG = window.CONFIG_PADRAO.reorganizar;
          if (c && c.slides && c.versao >= 2 && RG && c.versao < RG.versao) {
            /* nova ordem do roteiro: segue a ordem padrão, mantendo o conteúdo editado de cada slide */
            const pad = window.CONFIG_PADRAO.slides, velhos = c.slides, porId = {};
            velhos.forEach(x => porId[x.id] = x);
            const nova = pad.map(x => {
              const v = porId[x.id];
              if (!v) return JSON.parse(JSON.stringify(x));
              const oc = Array.isArray(RG.ocultar) ? RG.ocultar : Object.entries(RG.ocultar || {}).filter(([k]) => c.versao < +k).flatMap(([, l]) => l);
              if (oc.includes(x.id)) v.ativo = false;
              if (RG.substituir && RG.substituir[x.id]) Object.assign(v, JSON.parse(JSON.stringify(RG.substituir[x.id])));
              return v;
            });
            velhos.forEach((x, i) => {                    // slides criados no painel: ficam depois do vizinho de antes
              if (pad.some(y => y.id === x.id)) return;
              let pos = nova.length;
              for (let k = i - 1; k >= 0; k--) { const j = nova.indexOf(velhos[k]); if (j >= 0) { pos = j + 1; break; } }
              nova.splice(pos, 0, x);
            });
            c.slides = nova;
          }
          if (c && c.slides && c.versao >= 2) {          // atualização: preserva as edições e inclui os slides novos
            const pad = window.CONFIG_PADRAO.slides, ids = new Set(c.slides.map(x => x.id));
            pad.forEach((x, i) => {
              if (ids.has(x.id)) return;
              let pos = 0;
              for (let k = i - 1; k >= 0; k--) { const j = c.slides.findIndex(y => y.id === pad[k].id); if (j >= 0) { pos = j + 1; break; } }
              c.slides.splice(pos, 0, JSON.parse(JSON.stringify(x))); ids.add(x.id);
            });
            (window.CONFIG_PADRAO.atualizacoes || []).forEach(u => {
              if (u.v && c.versao >= u.v) return;
              if (u.tela) { c.tela = Object.assign(c.tela || {}, u.tela); return; }   // v28: modo de saída da tela
              if (u.excluir_ocultos) { c.slides = c.slides.filter(x => x.ativo !== false); return; }   // v26: apaga slides ocultos
              const sl = c.slides.find(x => x.id === u.id); if (!sl || !sl.dados) return;
              if (u.depois_de) {                          // muda a ordem de um slide sem mexer no conteúdo
                const ref = c.slides.find(x => x.id === u.depois_de); if (!ref || ref === sl) return;
                c.slides.splice(c.slides.indexOf(sl), 1); c.slides.splice(c.slides.indexOf(ref) + 1, 0, sl); return;
              }
              if (u.remover_item_id) { const l = sl.dados[u.lista || "itens"]; if (Array.isArray(l)) sl.dados[u.lista || "itens"] = l.filter(x => !(x && x.id === u.remover_item_id)); return; }
              if (u.slide) { Object.assign(sl, JSON.parse(JSON.stringify(u.slide))); return; }
              const alvo = u.item_id != null ? (sl.dados[u.lista || "itens"] || []).find(x => x && x.id === u.item_id)
                : u.indice != null ? (sl.dados[u.lista || "itens"] || [])[u.indice]
                : u.item != null ? (sl.dados.itens || [])[u.item] : sl.dados;
              if (alvo && u.limpar) { alvo[u.campo] = []; return; }
              if (alvo && u.forcar) { alvo[u.campo] = JSON.parse(JSON.stringify(u.para)); return; }
              if (alvo && (alvo[u.campo] == null ? "" : alvo[u.campo]) === u.de) alvo[u.campo] = u.para;
            });
            c.versao = window.CONFIG_PADRAO.versao;
            incluirNovos(c);
            localStorage.setItem(CHAVE, JSON.stringify(c));
            return c;
          }
          if (c && c.slides) { localStorage.setItem(CHAVE + "_backup_v" + (c.versao || 1), s); window.SM_CONFIG_ATUALIZADA = true; }
        }
      } catch (e) {}
      return JSON.parse(JSON.stringify(window.CONFIG_PADRAO));
    },
    salvar(c) { try { localStorage.setItem(CHAVE, JSON.stringify(c)); return true; } catch (e) { return false; } },
    limpar() { try { localStorage.removeItem(CHAVE); } catch (e) {} }
  };
})();
