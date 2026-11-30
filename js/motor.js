// Motor de análise do SpaceHealth AI (demonstrativo).
// Regras simples e interpretáveis: linha de base individual (mediana + MAD),
// desvio robusto, tendência por regressão linear e verificação de qualidade dos dados.
// Os limites aqui são demonstrativos; em uso real devem ser definidos pela equipe médica da missão.

export const SISTEMAS = {
  cardio: 'Cardiovascular',
  metabolico: 'Metabólico e nutricional',
  musculo: 'Musculoesquelético',
  mental: 'Psicológico e sono',
  ambiente: 'Ambiente e exposição',
};

// faixa = limites físicos plausíveis da medição (fora disso = provável falha de sensor/digitação).
// preocupa = direção da mudança que merece atenção ('alta', 'baixa' ou 'ambas').
export const INDICADORES = {
  fc: { nome: 'Frequência cardíaca de repouso', curto: 'FC repouso', unidade: 'bpm', sistema: 'cardio', faixa: [25, 220], preocupa: 'ambas', casas: 0, escalaMin: 2 },
  vfc: { nome: 'Variabilidade da frequência cardíaca (RMSSD)', curto: 'VFC', unidade: 'ms', sistema: 'cardio', faixa: [3, 250], preocupa: 'baixa', casas: 0, escalaMin: 3 },
  pas: { nome: 'Pressão arterial sistólica', curto: 'PA sistólica', unidade: 'mmHg', sistema: 'cardio', faixa: [60, 250], preocupa: 'ambas', casas: 0, escalaMin: 3 },
  pad: { nome: 'Pressão arterial diastólica', curto: 'PA diastólica', unidade: 'mmHg', sistema: 'cardio', faixa: [30, 150], preocupa: 'ambas', casas: 0, escalaMin: 2 },
  spo2: { nome: 'Oxigenação sanguínea (SpO₂)', curto: 'SpO₂', unidade: '%', sistema: 'cardio', faixa: [70, 100], preocupa: 'baixa', casas: 0, escalaMin: 1 },
  temp: { nome: 'Temperatura corporal', curto: 'Temperatura', unidade: '°C', sistema: 'metabolico', faixa: [34, 42], preocupa: 'ambas', casas: 1, escalaMin: 0.2 },
  agua: { nome: 'Hidratação (ingestão de água)', curto: 'Hidratação', unidade: 'L', sistema: 'metabolico', faixa: [0, 8], preocupa: 'baixa', casas: 1, escalaMin: 0.2 },
  massa: { nome: 'Massa corporal', curto: 'Massa', unidade: 'kg', sistema: 'metabolico', faixa: [35, 150], preocupa: 'ambas', casas: 1, escalaMin: 0.4 },
  exercicio: { nome: 'Exercício resistido e aeróbico', curto: 'Exercício', unidade: 'min', sistema: 'musculo', faixa: [0, 300], preocupa: 'baixa', casas: 0, escalaMin: 8 },
  forca: { nome: 'Força de preensão (teste de bordo)', curto: 'Força', unidade: 'kgf', sistema: 'musculo', faixa: [5, 90], preocupa: 'baixa', casas: 1, escalaMin: 0.8, periodico: 3 },
  sono: { nome: 'Duração do sono', curto: 'Sono', unidade: 'h', sistema: 'mental', faixa: [0, 14], preocupa: 'baixa', casas: 1, escalaMin: 0.3 },
  qsono: { nome: 'Qualidade do sono (autorrelato 1–5)', curto: 'Qualidade do sono', unidade: '/5', sistema: 'mental', faixa: [1, 5], preocupa: 'baixa', casas: 0, escalaMin: 0.5 },
  humor: { nome: 'Humor (autorrelato 1–5)', curto: 'Humor', unidade: '/5', sistema: 'mental', faixa: [1, 5], preocupa: 'baixa', casas: 0, escalaMin: 0.5 },
  estresse: { nome: 'Estresse percebido (autorrelato 1–5)', curto: 'Estresse', unidade: '/5', sistema: 'mental', faixa: [1, 5], preocupa: 'alta', casas: 0, escalaMin: 0.5 },
  fadiga: { nome: 'Fadiga (autorrelato 1–5)', curto: 'Fadiga', unidade: '/5', sistema: 'mental', faixa: [1, 5], preocupa: 'alta', casas: 0, escalaMin: 0.5 },
  radiacao: { nome: 'Dose de radiação diária (dosímetro)', curto: 'Radiação', unidade: 'mGy', sistema: 'ambiente', faixa: [0, 50], preocupa: 'alta', casas: 2, escalaMin: 0.05 },
  co2: { nome: 'CO₂ na cabine', curto: 'CO₂', unidade: 'mmHg', sistema: 'ambiente', faixa: [0, 20], preocupa: 'alta', casas: 1, escalaMin: 0.3 },
  tcabine: { nome: 'Temperatura da cabine', curto: 'Temp. cabine', unidade: '°C', sistema: 'ambiente', faixa: [10, 35], preocupa: 'ambas', casas: 1, escalaMin: 0.5 },
};

export const LIMIARES = { atencao: 2, alerta: 3, diasSeguidos: 3, diasBase: 7, janelaTendencia: 7 };

export const AVISO =
  'Informação educativa e demonstrativa. Não é diagnóstico nem recomendação clínica. ' +
  'Siga o protocolo médico aprovado da missão e consulte a equipe médica responsável.';

export function valido(chave, v) {
  const ind = INDICADORES[chave];
  return typeof v === 'number' && Number.isFinite(v) && v >= ind.faixa[0] && v <= ind.faixa[1];
}

export function qualidade(chave, v) {
  if (v === null || v === undefined || v === '') return 'ausente';
  return valido(chave, v) ? 'ok' : 'falha';
}

export function mediana(xs) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function mad(xs) {
  const m = mediana(xs);
  return mediana(xs.map((x) => Math.abs(x - m)));
}

export function serie(dados, chave, ate = dados.length - 1) {
  const out = [];
  for (let i = 0; i <= ate && i < dados.length; i++) {
    const v = dados[i][chave];
    if (valido(chave, v)) out.push({ i, dia: dados[i].dia, v });
  }
  return out;
}

// Linha de base individual: primeiros N valores válidos do próprio astronauta.
export function linhaDeBase(dados, chave, ate = dados.length - 1, n = LIMIARES.diasBase) {
  const vals = serie(dados, chave, ate).slice(0, n).map((p) => p.v);
  if (vals.length < 3) return null;
  const med = mediana(vals);
  const escala = Math.max(1.4826 * mad(vals), INDICADORES[chave].escalaMin);
  return { mediana: med, escala, n: vals.length };
}

export function desvio(valor, base) {
  if (!base || !Number.isFinite(valor)) return null;
  return (valor - base.mediana) / base.escala;
}

// Desvio "na direção que preocupa" (positivo = pior).
export function desvioPreocupante(chave, z) {
  if (z === null) return null;
  const p = INDICADORES[chave].preocupa;
  if (p === 'alta') return z;
  if (p === 'baixa') return -z;
  return Math.abs(z);
}

export function regressao(pontos) {
  const n = pontos.length;
  if (n < 3) return null;
  const mx = pontos.reduce((s, p) => s + p.x, 0) / n;
  const my = pontos.reduce((s, p) => s + p.y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const p of pontos) {
    sxy += (p.x - mx) * (p.y - my);
    sxx += (p.x - mx) ** 2;
    syy += (p.y - my) ** 2;
  }
  if (sxx === 0) return null;
  const inclinacao = sxy / sxx;
  const r2 = syy === 0 ? 0 : (sxy * sxy) / (sxx * syy);
  return { inclinacao, intercepto: my - inclinacao * mx, r2 };
}

export function tendencia(dados, chave, ate, janela = LIMIARES.janelaTendencia) {
  const pts = serie(dados, chave, ate).filter((p) => p.i > ate - janela);
  const r = regressao(pts.map((p) => ({ x: p.i, y: p.v })));
  if (!r) return null;
  const base = linhaDeBase(dados, chave, ate);
  const porSemana = r.inclinacao * 7;
  const relevante = base ? Math.abs(porSemana) >= base.escala * 1.5 && r2Ok(r.r2) : false;
  let sentido = 'estável';
  if (relevante) sentido = r.inclinacao > 0 ? 'subindo' : 'caindo';
  return { ...r, porSemana, sentido, n: pts.length };
}

function r2Ok(r2) {
  return r2 >= 0.5;
}

export function avaliar(dados, chave, ate = dados.length - 1) {
  const ind = INDICADORES[chave];
  // Medições periódicas (ex.: a cada 3 dias): usa a última medição dentro do intervalo previsto.
  if (ind.periodico && (dados[ate]?.[chave] ?? null) === null) {
    for (let i = ate - 1; i >= 0 && i > ate - ind.periodico; i--) {
      if ((dados[i][chave] ?? null) !== null) return { ...avaliar(dados, chave, i), ultimoDia: dados[i].dia };
    }
  }
  const reg = dados[ate] || {};
  const q = qualidade(chave, reg[chave]);
  const base = linhaDeBase(dados, chave, ate);
  const tend = tendencia(dados, chave, ate);
  const res = { chave, ind, valor: reg[chave], qualidade: q, base, tend, z: null, zp: null, seguidos: 0, estado: 'estavel', origem: reg.origem?.[chave] || reg.origemPadrao || 'sensor' };
  if (q === 'ausente') { res.estado = 'sem_dados'; return res; }
  if (q === 'falha') { res.estado = 'falha'; return res; }
  if (!base) { res.estado = 'sem_base'; return res; }
  res.z = desvio(reg[chave], base);
  res.zp = desvioPreocupante(chave, res.z);
  // Dias consecutivos (incluindo hoje) com desvio preocupante >= limiar de atenção.
  for (let i = ate; i >= 0; i--) {
    const v = dados[i][chave];
    if (!valido(chave, v)) {
      if (ind.periodico && (v ?? null) === null) continue;
      break;
    }
    const zp = desvioPreocupante(chave, desvio(v, base));
    if (zp >= LIMIARES.atencao) res.seguidos++;
    else break;
  }
  if (res.zp >= LIMIARES.alerta || res.seguidos >= LIMIARES.diasSeguidos) res.estado = 'alerta';
  else if (res.zp >= LIMIARES.atencao || (tend && tend.sentido !== 'estável' && desvioPreocupante(chave, tend.inclinacao) > 0)) res.estado = 'atencao';
  return res;
}

export function avaliarTodos(dados, ate = dados.length - 1) {
  return Object.keys(INDICADORES).map((k) => avaliar(dados, k, ate));
}

export const ROTULO_ESTADO = {
  estavel: 'Estável',
  atencao: 'Atenção',
  alerta: 'Alerta',
  sem_dados: 'Sem medição',
  falha: 'Falha de sensor',
  sem_base: 'Sem linha de base',
};

export const ICONE_ESTADO = { estavel: '✓', atencao: '!', alerta: '▲', sem_dados: '–', falha: '✕', sem_base: '?' };

export function fmt(chave, v) {
  if (!Number.isFinite(v)) return '—';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: INDICADORES[chave].casas, maximumFractionDigits: INDICADORES[chave].casas });
}

export function explicar(a) {
  const { ind, chave } = a;
  if (a.estado === 'sem_dados') return `Não há medição de ${ind.curto.toLowerCase()} neste dia. Verifique se a medição estava prevista.`;
  if (a.estado === 'falha') return `O valor registrado (${a.valor}) está fora da faixa física possível para ${ind.curto.toLowerCase()}. Provável falha de sensor ou de digitação: o valor foi ignorado nas análises. Repita a medição.`;
  if (a.estado === 'sem_base') return 'Ainda não há medições suficientes para formar sua linha de base pessoal.';
  const dir = a.z > 0 ? 'acima' : 'abaixo';
  let t = `Hoje: ${fmt(chave, a.valor)} ${ind.unidade}. Sua linha de base pessoal é ${fmt(chave, a.base.mediana)} ${ind.unidade}`;
  t += Math.abs(a.z) < 1 ? ', e o valor está dentro da variação habitual.' : `; o valor está ${Math.abs(a.z).toFixed(1).replace('.', ',')} unidades de variação ${dir} do habitual.`;
  if (a.seguidos >= 2) t += ` Mudança na direção de atenção há ${a.seguidos} dias seguidos.`;
  if (a.tend && a.tend.sentido !== 'estável') t += ` Tendência nos últimos ${a.tend.n} dias: ${a.tend.sentido} (${a.tend.porSemana > 0 ? '+' : ''}${fmt(chave, a.tend.porSemana)} ${ind.unidade}/semana).`;
  return t;
}

const MENTAL_SONO_CARDIO = ['sono', 'qsono', 'fadiga', 'humor', 'estresse', 'vfc', 'fc'];

// Gera alertas demonstrativos ordenados por prioridade.
export function gerarAlertas(dados, ate = dados.length - 1) {
  const av = avaliarTodos(dados, ate);
  const alertas = [];
  const candidatos = av.filter((a) => MENTAL_SONO_CARDIO.includes(a.chave) && (a.estado === 'alerta' || a.estado === 'atencao'));
  const alterados = candidatos.length >= 3 ? candidatos : [];
  if (alterados.length) {
    const fortes = alterados.filter((a) => a.estado === 'alerta').length;
    alertas.push({
      id: 'padrao-sono-fadiga',
      prioridade: fortes >= 2 ? 'alta' : 'media',
      titulo: 'Padrão combinado: sono, recuperação e bem-estar',
      indicadores: alterados.map((a) => a.chave),
      explicacao:
        `${alterados.length} indicadores relacionados mudaram juntos em relação à sua linha de base: ` +
        alterados.map((a) => a.ind.curto).join(', ') +
        '. Isoladamente cada mudança parece pequena; juntas, formam um padrão que merece acompanhamento.',
      acao: 'Consulte o protocolo aprovado de sono e fadiga. Registre sintomas hoje e inclua este alerta no próximo pacote de comunicação com a equipe médica.',
    });
  }
  for (const a of av) {
    if (a.estado === 'falha') {
      alertas.push({ id: `falha-${a.chave}`, prioridade: 'media', titulo: `Dado inválido: ${a.ind.curto}`, indicadores: [a.chave], explicacao: explicar(a), acao: 'Verifique o sensor/equipamento e repita a medição. Não tome decisões com base neste valor.' });
    } else if (a.estado === 'alerta' && !alterados.includes(a)) {
      alertas.push({ id: `alerta-${a.chave}`, prioridade: 'alta', titulo: `${a.ind.curto} fora do seu padrão`, indicadores: [a.chave], explicacao: explicar(a), acao: 'Repita a medição. Se a mudança persistir, siga o protocolo médico aprovado e registre o evento.' });
    } else if (a.estado === 'atencao' && !alterados.includes(a)) {
      alertas.push({ id: `atencao-${a.chave}`, prioridade: 'baixa', titulo: `${a.ind.curto}: acompanhar`, indicadores: [a.chave], explicacao: explicar(a), acao: 'Continue acompanhando. Nenhuma ação imediata é sugerida pelo software.' });
    }
  }
  const sintomas = dados[ate]?.sintomas || [];
  if (sintomas.length) {
    alertas.push({ id: 'sintomas', prioridade: sintomas.length >= 3 ? 'media' : 'baixa', titulo: 'Sintomas registrados hoje', indicadores: [], explicacao: `Você registrou: ${sintomas.join(', ')}.`, acao: 'Compare com o protocolo aprovado de sintomas. Sintomas que o protocolo classifica como urgentes devem ser comunicados imediatamente.' });
  }
  const ordem = { alta: 0, media: 1, baixa: 2 };
  return alertas.sort((x, y) => ordem[x.prioridade] - ordem[y.prioridade]);
}

export const ROTULO_PRIORIDADE = { alta: 'Prioridade alta', media: 'Prioridade média', baixa: 'Prioridade baixa' };

export function media(xs) {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN;
}

// Compara a média de dois períodos (índices inclusivos).
export function compararPeriodos(dados, chave, a, b) {
  const pega = ([i, f]) => serie(dados, chave, f).filter((p) => p.i >= i).map((p) => p.v);
  const ma = media(pega(a));
  const mb = media(pega(b));
  return { a: ma, b: mb, diferenca: mb - ma };
}

// Correlação de Pearson entre dois indicadores (apenas dias com ambos válidos).
export function correlacao(dados, k1, k2, ate = dados.length - 1) {
  const pares = [];
  for (let i = 0; i <= ate; i++) {
    if (valido(k1, dados[i][k1]) && valido(k2, dados[i][k2])) pares.push([dados[i][k1], dados[i][k2]]);
  }
  if (pares.length < 5) return null;
  const mx = media(pares.map((p) => p[0]));
  const my = media(pares.map((p) => p[1]));
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pares) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (!sxx || !syy) return null;
  return { r: sxy / Math.sqrt(sxx * syy), n: pares.length };
}

export function resumoSistemas(dados, ate = dados.length - 1) {
  const av = avaliarTodos(dados, ate);
  const peso = { alerta: 3, falha: 2, atencao: 1, estavel: 0, sem_dados: 0, sem_base: 0 };
  const out = {};
  for (const s of Object.keys(SISTEMAS)) {
    const lista = av.filter((a) => a.ind.sistema === s);
    const pior = lista.reduce((p, a) => (peso[a.estado] > peso[p.estado] ? a : p), lista[0]);
    out[s] = { estado: pior.estado, lista };
  }
  return out;
}

export function paraCSV(dados) {
  const chaves = Object.keys(INDICADORES);
  const cab = ['dia', 'data', ...chaves, 'sintomas', 'nota', 'origem'];
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const linhas = dados.map((d) => [d.dia, d.data, ...chaves.map((k) => d[k]), (d.sintomas || []).join(' | '), d.nota || '', d.origemPadrao || 'sensor'].map(esc).join(','));
  return [cab.join(','), ...linhas].join('\n');
}

// Pacote de sincronização com a Terra: mensagens ordenadas por prioridade, com tamanho estimado.
export function pacoteSincronizacao(dados, ate, eventos = []) {
  const alertas = gerarAlertas(dados, ate);
  const ultimos = dados.slice(Math.max(0, ate - 6), ate + 1);
  const pacote = {
    tipo: 'spacehealth-sync/1',
    aviso: 'DADOS FICTÍCIOS — demonstração. ' + AVISO,
    gerado: new Date().toISOString(),
    diaMissao: dados[ate]?.dia,
    mensagens: [
      ...alertas.map((a) => ({ prioridade: a.prioridade, tipo: 'alerta', titulo: a.titulo, texto: a.explicacao })),
      { prioridade: 'baixa', tipo: 'resumo', titulo: 'Resumo dos últimos 7 dias', dados: ultimos },
      { prioridade: 'baixa', tipo: 'auditoria', titulo: 'Registro de eventos', eventos },
    ],
  };
  pacote.tamanhoBytes = new TextEncoder().encode(JSON.stringify(pacote)).length;
  return pacote;
}
