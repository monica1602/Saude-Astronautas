import {
  INDICADORES, SISTEMAS, AVISO, ROTULO_ESTADO, ICONE_ESTADO, ROTULO_PRIORIDADE,
  avaliar, avaliarTodos, gerarAlertas, explicar, fmt, compararPeriodos, correlacao,
  resumoSistemas, paraCSV, pacoteSincronizacao, linhaDeBase, valido,
} from './motor.js';
import { ASTRONAUTA, gerarDados } from './dados.js';
import { graficoLinha } from './grafico.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CH_REG = 'spacehealth-registros';
const CH_EV = 'spacehealth-eventos';
const CH_FILA = 'spacehealth-fila';

const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

const base = gerarDados();
let dados = [];
let dia = 0;
let sistemaSel = 'cardio';

function montarDados() {
  dados = [...base, ...ler(CH_REG, [])];
}

function registrarEvento(tipo, texto) {
  const ev = ler(CH_EV, []);
  ev.push({ quando: new Date().toISOString(), diaMissao: dados[dia]?.dia, tipo, texto });
  gravar(CH_EV, ev.slice(-200));
  renderEventos();
}

function selo(estado, rotulo = ROTULO_ESTADO[estado]) {
  return `<span class="selo ${estado}">${ICONE_ESTADO[estado] ?? ''} ${esc(rotulo)}</span>`;
}

function setaTendencia(a) {
  if (!a.tend || a.tend.sentido === 'estável') return '→ estável';
  return a.tend.sentido === 'subindo' ? '↗ subindo' : '↘ caindo';
}

// ---------- Barra da missão ----------
function renderBarra() {
  $('#m-nome').textContent = `${ASTRONAUTA.funcao} ${ASTRONAUTA.nome}`;
  $('#m-missao').textContent = ASTRONAUTA.missao;
  const r = $('#dia');
  r.max = dados.length - 1;
  r.value = dia;
  const d = dados[dia];
  $('#dia-txt').textContent = `${d.dia} (${d.data.split('-').reverse().join('/')})${d.origemPadrao === 'manual' ? ' — registro manual' : ''}`;
  const off = $('#offline').checked;
  const fila = ler(CH_FILA, []);
  $('#con').innerHTML = off
    ? `<span class="selo alerta">✕ Sem comunicação</span> <span class="mini">${fila.length} pacote(s) na fila</span>`
    : '<span class="selo estavel">✓ Conectado</span> <span class="mini">atraso simulado: 12 min por sentido</span>';
}

// ---------- Tela 1 ----------
function renderPainel() {
  const al = gerarAlertas(dados, dia);
  $('#nav-qtd').textContent = al.filter((a) => a.prioridade !== 'baixa').length || '';
  $('#p-alertas').innerHTML = al.length
    ? al.slice(0, 3).map((a) => `<div class="alerta-item ${a.prioridade}"><h3>${selo(a.prioridade === 'alta' ? 'alerta' : a.prioridade === 'media' ? 'atencao' : 'sem_dados', ROTULO_PRIORIDADE[a.prioridade])} ${esc(a.titulo)}</h3></div>`).join('') + `<a href="#alertas">Ver todos os alertas e orientações (${al.length})</a>`
    : '<p class="vazio">Nenhum alerta neste dia.</p>';

  const rs = resumoSistemas(dados, dia);
  $('#p-sistemas').innerHTML = Object.entries(rs).map(([k, r]) => `<button class="sistema" data-sistema="${k}" type="button"><span>${esc(SISTEMAS[k])}</span>${selo(r.estado)}</button>`).join('');
  $('#p-sistemas').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { sistemaSel = b.dataset.sistema; location.hash = 'corpo'; }));

  const av = avaliarTodos(dados, dia);
  $('#p-indicadores').innerHTML = av.map((a) => `
    <button class="ind ${a.estado}" data-ind="${a.chave}" type="button" title="${esc(explicar(a))}">
      <div class="nome">${esc(a.ind.curto)}</div>
      <div class="v">${a.estado === 'falha' ? '✕' : esc(fmt(a.chave, a.valor))} <small>${esc(a.ind.unidade)}</small></div>
      <div class="linha">${selo(a.estado)}<span>${a.estado === 'falha' || a.estado === 'sem_dados' ? '' : setaTendencia(a)}</span></div>
      <div class="linha"><span>${a.ultimoDia ? `medido no dia ${a.ultimoDia}` : `origem: ${esc(a.origem)}`}</span><span>${a.base ? `base ${esc(fmt(a.chave, a.base.mediana))}` : ''}</span></div>
    </button>`).join('');
  $('#p-indicadores').querySelectorAll('.ind').forEach((b) => b.addEventListener('click', () => { $('#h-ind').value = b.dataset.ind; location.hash = 'historico'; }));

  const d = dados[dia];
  const tarefas = [
    ['Medir FC e VFC ao acordar', valido('fc', d.fc) && valido('vfc', d.vfc)],
    ['Registrar humor, estresse e fadiga', valido('humor', d.humor) && valido('fadiga', d.fadiga)],
    ['Registrar o sono da noite anterior', valido('sono', d.sono)],
    ['Sessão de exercício prevista no plano da missão', valido('exercicio', d.exercicio) && d.exercicio > 0],
    ['Registrar ingestão de água', valido('agua', d.agua)],
  ];
  if ((d.dia - ASTRONAUTA.diaInicial) % 3 === 0) tarefas.push(['Teste de força de preensão (a cada 3 dias)', valido('forca', d.forca)]);
  if (d.spo2 !== null && d.spo2 !== undefined && !valido('spo2', d.spo2)) tarefas.unshift(['Repetir medição de SpO₂ (falha do sensor)', false]);
  if (d.temp === null || d.temp === undefined) tarefas.push(['Medir temperatura corporal (não registrada)', false]);
  $('#p-tarefas').innerHTML = tarefas.map(([t, ok]) => `<li class="${ok ? 'feita' : ''}">${ok ? '☑' : '☐'} ${esc(t)}${ok ? ' <span class="mini">(feito)</span>' : ''}</li>`).join('');

  const ini = Math.max(0, dia - 13), meio = Math.max(0, dia - 6);
  const linhas = ['sono', 'fc', 'vfc', 'fadiga', 'humor', 'exercicio'].map((k) => {
    const c = compararPeriodos(dados, k, [ini, meio - 1], [meio, dia]);
    const dif = Number.isFinite(c.diferenca) ? `${c.diferenca > 0 ? '+' : ''}${fmt(k, c.diferenca)}` : '—';
    return `<tr><td>${esc(INDICADORES[k].curto)}</td><td class="num">${esc(fmt(k, c.a))}</td><td class="num">${esc(fmt(k, c.b))}</td><td class="num">${esc(dif)} ${esc(INDICADORES[k].unidade)}</td></tr>`;
  }).join('');
  $('#p-semana').innerHTML = `<table><thead><tr><th>Média</th><th class="num">7 dias anteriores</th><th class="num">Últimos 7 dias</th><th class="num">Diferença</th></tr></thead><tbody>${linhas}</tbody></table>`;
}

// ---------- Tela 2 ----------
function renderCorpo() {
  const rs = resumoSistemas(dados, dia);
  document.querySelectorAll('[data-sistema]').forEach((el) => {
    if (!el.closest('#svg-corpo') && !el.classList.contains('regiao-btn')) return;
    const s = el.dataset.sistema;
    el.classList.toggle('sel', s === sistemaSel);
    el.classList.toggle('alerta', rs[s].estado === 'alerta');
    el.classList.toggle('atencao', rs[s].estado === 'atencao');
    el.setAttribute('aria-pressed', String(s === sistemaSel));
  });
  const r = rs[sistemaSel];
  $('#c-detalhe').innerHTML = `<h2>${esc(SISTEMAS[sistemaSel])} ${selo(r.estado)}</h2>` + r.lista.map((a) => `
    <div class="cartao" style="background:var(--painel2)">
      <h3>${esc(a.ind.nome)} ${selo(a.estado)}</h3>
      <p>${esc(explicar(a))}</p>
      <div class="grafico">${graficoLinha(dados, a.chave, dia, { altura: 110, largura: 520, compacto: true })}</div>
    </div>`).join('') + '<p class="mini">Limites demonstrativos. Valores de referência específicos para astronautas devem ser definidos pela equipe médica da missão.</p>';
}

// ---------- Tela 3 ----------
function renderHistorico() {
  const k = $('#h-ind').value;
  const k2 = $('#h-ind2').value;
  let html = `<h2>${esc(INDICADORES[k].nome)} (${esc(INDICADORES[k].unidade)})</h2><div class="grafico">${graficoLinha(dados, k, dia)}</div>`;
  if (k2 && k2 !== k) html += `<h2>${esc(INDICADORES[k2].nome)} (${esc(INDICADORES[k2].unidade)})</h2><div class="grafico">${graficoLinha(dados, k2, dia, { altura: 180 })}</div>`;
  $('#h-grafico').innerHTML = html;

  const b = linhaDeBase(dados, k, dia);
  const c = compararPeriodos(dados, k, [0, 6], [Math.max(7, dia - 6), dia]);
  const a = avaliar(dados, k, dia);
  $('#h-periodos').innerHTML = `<table><tbody>
    <tr><th>Primeira semana (linha de base)</th><td class="num">${esc(fmt(k, c.a))} ${esc(INDICADORES[k].unidade)}</td></tr>
    <tr><th>Últimos 7 dias</th><td class="num">${esc(fmt(k, c.b))} ${esc(INDICADORES[k].unidade)}</td></tr>
    <tr><th>Diferença</th><td class="num">${Number.isFinite(c.diferenca) ? (c.diferenca > 0 ? '+' : '') + esc(fmt(k, c.diferenca)) : '—'}</td></tr>
    <tr><th>Variação habitual (linha de base ± 2)</th><td class="num">${b ? `${esc(fmt(k, b.mediana - 2 * b.escala))} a ${esc(fmt(k, b.mediana + 2 * b.escala))}` : '—'}</td></tr>
    <tr><th>Tendência (7 dias)</th><td class="num">${a.tend ? `${setaTendencia(a)} (${a.tend.porSemana > 0 ? '+' : ''}${esc(fmt(k, a.tend.porSemana))}/semana; R² ${a.tend.r2.toFixed(2).replace('.', ',')})` : '—'}</td></tr>
  </tbody></table>`;

  const outros = k2 && k2 !== k ? [k2] : Object.keys(INDICADORES).filter((x) => x !== k);
  const cors = outros.map((o) => ({ o, c: correlacao(dados, k, o, dia) })).filter((x) => x.c).sort((x, y) => Math.abs(y.c.r) - Math.abs(x.c.r)).slice(0, k2 ? 1 : 4);
  $('#h-corr').innerHTML = (cors.length
    ? `<table><thead><tr><th>Com</th><th class="num">Correlação (r)</th><th class="num">Dias</th></tr></thead><tbody>${cors.map((x) => `<tr><td>${esc(INDICADORES[x.o].curto)}</td><td class="num">${x.c.r.toFixed(2).replace('.', ',')}</td><td class="num">${x.c.n}</td></tr>`).join('')}</tbody></table>`
    : '<p class="vazio">Dados insuficientes.</p>') +
    '<p class="mini"><b>Correlação não é causalidade.</b> Dois indicadores podem mudar juntos por um terceiro fator (ex.: mudança de turno). Use para levantar perguntas, não para concluir causas.</p>';

  const chaves = [k, ...(k2 && k2 !== k ? [k2] : [])];
  $('#h-tabela').innerHTML = `<table><thead><tr><th>Dia</th><th>Data</th>${chaves.map((c2) => `<th class="num">${esc(INDICADORES[c2].curto)} (${esc(INDICADORES[c2].unidade)})</th>`).join('')}<th>Origem</th></tr></thead><tbody>${dados.slice(0, dia + 1).map((d) => `<tr><td>${d.dia}</td><td>${d.data}</td>${chaves.map((c2) => `<td class="num">${valido(c2, d[c2]) ? esc(fmt(c2, d[c2])) : d[c2] === null || d[c2] === undefined ? '—' : `✕ inválido (${esc(d[c2])})`}</td>`).join('')}<td>${esc(d.origem?.[k] || d.origemPadrao)}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- Tela 4 ----------
function renderBemEstar() {
  const prox = dados[dados.length - 1].dia + 1;
  $('#f-dia').textContent = prox;
  $('#b-grafico').innerHTML = ['humor', 'qsono', 'estresse', 'fadiga'].map((k) => `<h3>${esc(INDICADORES[k].curto)}</h3><div class="grafico">${graficoLinha(dados, k, dia, { altura: 100, largura: 520, compacto: true })}</div>`).join('');
}

function salvarRegistro(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const regs = ler(CH_REG, []);
  const ult = regs.length ? regs[regs.length - 1] : base[base.length - 1];
  const prox = new Date(Date.parse(ult.data) + 86400000).toISOString().slice(0, 10);
  const num = (n) => { const v = f.get(n); return v === '' || v === null ? null : Number(String(v).replace(',', '.')); };
  const reg = { dia: ult.dia + 1, data: prox, origemPadrao: 'manual', origem: {}, sintomas: f.getAll('sintomas'), nota: String(f.get('nota') || '').trim() };
  for (const k of ['humor', 'qsono', 'estresse', 'fadiga']) reg[k] = num(k);
  for (const k of ['sono', 'agua', 'fc', 'temp']) reg[k] = num(k);
  const invalidos = ['sono', 'agua', 'fc', 'temp'].filter((k) => reg[k] !== null && !valido(k, reg[k]));
  if (invalidos.length) {
    $('#f-msg').textContent = `Verifique: ${invalidos.map((k) => INDICADORES[k].curto).join(', ')} fora da faixa possível.`;
    return;
  }
  regs.push(reg);
  if (!gravar(CH_REG, regs)) {
    $('#f-msg').textContent = 'Não foi possível salvar: o armazenamento do navegador está indisponível ou cheio. Seus dados continuam no formulário.';
    return;
  }
  montarDados();
  dia = dados.length - 1;
  registrarEvento('registro', `Registro manual do dia ${reg.dia} salvo${reg.sintomas.length ? ` (sintomas: ${reg.sintomas.join(', ')})` : ''}.`);
  ev.target.reset();
  ev.target.querySelectorAll('output').forEach((o) => { o.textContent = '3'; });
  $('#f-msg').textContent = `Registro do dia ${reg.dia} salvo neste aparelho. Medições de sensores não registradas aparecem como “sem medição”.`;
  renderTudo();
}

// ---------- Tela 5 ----------
function renderAlertas() {
  const al = gerarAlertas(dados, dia);
  $('#a-lista').innerHTML = al.length ? al.map((a) => `
    <article class="alerta-item ${a.prioridade}">
      <h3>${selo(a.prioridade === 'alta' ? 'alerta' : a.prioridade === 'media' ? 'atencao' : 'sem_dados', ROTULO_PRIORIDADE[a.prioridade])} ${esc(a.titulo)}</h3>
      <p><b>O que mudou:</b> ${esc(a.explicacao)}</p>
      ${a.indicadores.length > 1 ? `<p class="mini">Indicadores envolvidos: ${a.indicadores.map((k) => esc(INDICADORES[k].curto)).join(' · ')}</p>` : ''}
      <p class="acao"><b>Próximo passo (protocolo aprovado):</b> ${esc(a.acao)}</p>
      <div class="acoes" style="margin-top:.5rem">
        <button class="botao sec" type="button" data-decisao="acompanhar" data-alerta="${esc(a.titulo)}">Acompanhar nos próximos dias</button>
        <button class="botao sec" type="button" data-decisao="encaminhar" data-alerta="${esc(a.titulo)}">Encaminhar à equipe médica</button>
      </div>
      <p class="aviso">${esc(AVISO)}</p>
    </article>`).join('') : '<p class="vazio">Nenhum alerta neste dia. Continue os registros de rotina.</p>';
  $('#a-lista').querySelectorAll('[data-decisao]').forEach((b) => b.addEventListener('click', () => {
    const enc = b.dataset.decisao === 'encaminhar';
    registrarEvento('decisao', `${enc ? 'Encaminhado à equipe médica' : 'Marcado para acompanhamento'}: ${b.dataset.alerta}.`);
    b.parentElement.innerHTML = `<span class="selo estavel">✓ ${enc ? 'Encaminhado — incluído no próximo pacote para a Terra' : 'Em acompanhamento'}</span>`;
  }));
}

// ---------- Tela 6 ----------
function renderRelatorio() {
  const d = dados[dia];
  const ini = Math.max(0, dia - 6);
  const av = avaliarTodos(dados, dia);
  const al = gerarAlertas(dados, dia);
  let falhas = 0, ausentes = 0;
  for (let i = ini; i <= dia; i++) for (const k of Object.keys(INDICADORES)) {
    const v = dados[i][k];
    if (v === null || v === undefined) { if (!INDICADORES[k].periodico) ausentes++; } else if (!valido(k, v)) falhas++;
  }
  const notas = dados.slice(ini, dia + 1).filter((x) => x.nota || x.sintomas?.length);
  $('#r-conteudo').innerHTML = `
    <p class="mini"><b>DADOS FICTÍCIOS — DEMONSTRAÇÃO.</b> ${esc(AVISO)}</p>
    <h2>Resumo — ${esc(ASTRONAUTA.funcao)} ${esc(ASTRONAUTA.nome)}</h2>
    <p>${esc(ASTRONAUTA.missao)}. Período: dias ${dados[ini].dia} a ${d.dia} (${dados[ini].data} a ${d.data}).</p>
    <h3>Alertas do dia ${d.dia}</h3>
    ${al.length ? `<ul>${al.map((a) => `<li><b>${esc(ROTULO_PRIORIDADE[a.prioridade])}:</b> ${esc(a.titulo)} — ${esc(a.explicacao)}</li>`).join('')}</ul>` : '<p>Nenhum.</p>'}
    <h3>Indicadores</h3>
    <div class="tabela-rolagem"><table><thead><tr><th>Indicador</th><th class="num">Valor</th><th class="num">Linha de base</th><th>Estado</th><th>Tendência (7 dias)</th><th>Origem</th></tr></thead><tbody>
    ${av.map((a) => `<tr><td>${esc(a.ind.curto)} (${esc(a.ind.unidade)})</td><td class="num">${a.estado === 'falha' ? `✕ ${esc(a.valor)}` : esc(fmt(a.chave, a.valor))}</td><td class="num">${a.base ? esc(fmt(a.chave, a.base.mediana)) : '—'}</td><td>${selo(a.estado)}</td><td>${a.estado === 'falha' || a.estado === 'sem_dados' ? '—' : setaTendencia(a)}${a.tend && a.tend.sentido !== 'estável' ? ` (${a.tend.porSemana > 0 ? '+' : ''}${esc(fmt(a.chave, a.tend.porSemana))}/sem.)` : ''}</td><td>${esc(a.ultimoDia ? `teste (dia ${a.ultimoDia})` : a.origem)}</td></tr>`).join('')}
    </tbody></table></div>
    <h3>Qualidade dos dados (últimos 7 dias)</h3>
    <p>${falhas} valor(es) inválido(s) ignorado(s) · ${ausentes} medição(ões) diária(s) ausente(s).</p>
    <h3>Sintomas e anotações</h3>
    ${notas.length ? `<ul>${notas.map((x) => `<li>Dia ${x.dia}: ${x.sintomas?.length ? `sintomas: ${esc(x.sintomas.join(', '))}. ` : ''}${esc(x.nota)}</li>`).join('')}</ul>` : '<p>Nenhum registro.</p>'}
    <h3>Limitações</h3>
    <p class="mini">Linha de base calculada com os 7 primeiros dias válidos (mediana e desvio absoluto mediano). Regras demonstrativas, sem validação clínica. Não substitui avaliação por profissional de saúde.</p>`;
}

function renderEventos() {
  const ev = ler(CH_EV, []);
  const el = $('#r-eventos');
  if (!el) return;
  el.innerHTML = ev.length ? ev.slice().reverse().map((e) => `<li><b>${esc(new Date(e.quando).toLocaleString('pt-BR'))}</b> (dia ${esc(e.diaMissao)}) — ${esc(e.texto)}</li>`).join('') : '<li class="vazio">Nenhum evento ainda.</li>';
}

function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function prepararSync() {
  const p = pacoteSincronizacao(dados, dia, ler(CH_EV, []));
  const kb = (p.tamanhoBytes / 1024).toFixed(1).replace('.', ',');
  if ($('#offline').checked) {
    const fila = ler(CH_FILA, []);
    fila.push(p);
    gravar(CH_FILA, fila);
    $('#r-msg').textContent = `Sem comunicação: pacote (${kb} KB, ${p.mensagens.length} mensagens) guardado na fila. Será enviado quando a conexão voltar.`;
    registrarEvento('sync', `Pacote de sincronização colocado na fila (${kb} KB).`);
  } else {
    $('#r-msg').textContent = `Pacote enviado (simulação): ${kb} KB, ${p.mensagens.length} mensagens em ordem de prioridade. Chegada estimada à Terra em 12 min.`;
    registrarEvento('sync', `Pacote de sincronização enviado (simulação, ${kb} KB).`);
    baixar(`spacehealth-sync-dia-${p.diaMissao}.json`, JSON.stringify(p, null, 2), 'application/json');
  }
  renderBarra();
}

// ---------- Navegação ----------
function mostrarTela() {
  const id = (location.hash || '#painel').slice(1);
  const telas = [...document.querySelectorAll('.tela')];
  const alvo = telas.find((t) => t.id === id) || telas[0];
  telas.forEach((t) => t.classList.toggle('ativa', t === alvo));
  document.querySelectorAll('#nav a').forEach((a) => {
    if (a.getAttribute('href') === `#${alvo.id}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  renderTela(alvo.id);
}

function renderTela(id) {
  ({ painel: renderPainel, corpo: renderCorpo, historico: renderHistorico, bemestar: renderBemEstar, alertas: renderAlertas, relatorio: renderRelatorio })[id]?.();
}

function renderTudo() {
  renderBarra();
  renderPainel();
  mostrarTela();
  renderEventos();
}

function iniciar() {
  montarDados();
  dia = dados.length - 1;
  const opts = Object.entries(INDICADORES).map(([k, i]) => `<option value="${k}">${esc(i.curto)}</option>`).join('');
  $('#h-ind').innerHTML = opts;
  $('#h-ind').value = 'sono';
  $('#h-ind2').insertAdjacentHTML('beforeend', opts);
  $('#h-ind2').value = 'vfc';
  $('#h-ind').addEventListener('change', renderHistorico);
  $('#h-ind2').addEventListener('change', renderHistorico);

  $('#dia').addEventListener('input', (e) => { dia = Number(e.target.value); renderTudo(); });
  const enviarFila = () => {
    const fila = ler(CH_FILA, []);
    if (!fila.length) return false;
    registrarEvento('sync', `Conexão restabelecida: ${fila.length} pacote(s) da fila enviados (simulação).`);
    gravar(CH_FILA, []);
    $('#r-msg').textContent = `Conexão restabelecida: ${fila.length} pacote(s) enviados.`;
    return true;
  };
  if (!$('#offline').checked) enviarFila();
  $('#offline').addEventListener('change', (e) => {
    if (!e.target.checked) {
      if (!enviarFila()) registrarEvento('conexao', 'Conexão restabelecida.');
    } else registrarEvento('conexao', 'Perda de comunicação simulada. Funções essenciais continuam disponíveis.');
    renderBarra();
  });

  document.querySelectorAll('#svg-corpo .regiao, .regiao-btn').forEach((el) => {
    const sel = () => { sistemaSel = el.dataset.sistema; renderCorpo(); };
    el.addEventListener('click', sel);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel(); } });
  });

  const form = $('#f-registro');
  form.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => { r.nextElementSibling.textContent = r.value; }));
  form.addEventListener('submit', salvarRegistro);
  $('#f-limpar').addEventListener('click', () => {
    if (!confirm('Apagar todos os registros manuais e o histórico de eventos deste navegador? Os dados fictícios da demonstração continuam.')) return;
    localStorage.removeItem(CH_REG);
    localStorage.removeItem(CH_EV);
    localStorage.removeItem(CH_FILA);
    montarDados();
    dia = dados.length - 1;
    $('#f-msg').textContent = 'Registros apagados.';
    renderTudo();
  });

  $('#r-sync').addEventListener('click', prepararSync);
  $('#r-json').addEventListener('click', () => { baixar('spacehealth-dados.json', JSON.stringify({ aviso: 'DADOS FICTÍCIOS', astronauta: ASTRONAUTA, dados }, null, 2), 'application/json'); registrarEvento('exportacao', 'Dados exportados em JSON.'); });
  $('#r-csv').addEventListener('click', () => { baixar('spacehealth-dados.csv', paraCSV(dados), 'text/csv'); registrarEvento('exportacao', 'Dados exportados em CSV.'); });
  $('#r-imprimir').addEventListener('click', () => { location.hash = 'relatorio'; registrarEvento('relatorio', 'Relatório impresso/salvo em PDF.'); setTimeout(() => window.print(), 50); });
  $('#r-revisao').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    registrarEvento('revisao', `Revisão por ${String(f.get('quem')).trim()}: ${String(f.get('parecer')).trim()}`);
    e.target.reset();
    $('#r-msg').textContent = 'Revisão registrada no histórico de eventos.';
  });

  window.addEventListener('hashchange', mostrarTela);
  renderTudo();
}

iniciar();
