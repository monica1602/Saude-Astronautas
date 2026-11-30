import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/motor.js';
import { gerarDados } from '../js/dados.js';
import { CRITERIOS, SOLUCOES, ranking, pontuacao } from '../js/projeto.js';

const dados = gerarDados();
const idx = (dia) => dados.findIndex((d) => d.dia === dia);

test('dados sintéticos são determinísticos e têm 30 dias', () => {
  assert.equal(dados.length, 30);
  assert.deepEqual(gerarDados(), dados);
  assert.equal(dados[0].dia, 112);
});

test('mediana e MAD', () => {
  assert.equal(M.mediana([3, 1, 2]), 2);
  assert.equal(M.mediana([4, 1, 2, 3]), 2.5);
  assert.equal(M.mad([1, 2, 3, 4, 100]), 1);
});

test('qualidade identifica ausentes e falhas de sensor', () => {
  assert.equal(M.qualidade('spo2', null), 'ausente');
  assert.equal(M.qualidade('spo2', 0), 'falha');
  assert.equal(M.qualidade('spo2', 97), 'ok');
  assert.equal(M.avaliar(dados, 'spo2', idx(132)).estado, 'falha');
  assert.equal(M.avaliar(dados, 'temp', idx(123)).estado, 'sem_dados');
});

test('valor inválido não entra na linha de base nem na série', () => {
  const d = gerarDados();
  d[0].spo2 = 0;
  assert.ok(M.serie(d, 'spo2').every((p) => p.v > 0));
  assert.ok(M.linhaDeBase(d, 'spo2').mediana >= 94);
});

test('regressão linear', () => {
  const r = M.regressao([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
  assert.equal(r.inclinacao, 2);
  assert.equal(r.intercepto, 1);
  assert.equal(r.r2, 1);
});

test('linha de base estável: sem alertas no início da missão', () => {
  for (let dia = 112; dia <= 119; dia++) {
    assert.ok(!M.gerarAlertas(dados, idx(dia)).some((a) => a.id === 'padrao-sono-fadiga'), `dia ${dia}`);
  }
});

test('evento solar simulado gera alerta de radiação', () => {
  const a = M.gerarAlertas(dados, idx(120));
  assert.ok(a.some((x) => x.id === 'alerta-radiacao' && x.prioridade === 'alta'));
});

test('mudança gradual vira padrão combinado e depois prioridade alta', () => {
  assert.ok(!M.gerarAlertas(dados, idx(130)).some((a) => a.id === 'padrao-sono-fadiga'));
  const d131 = M.gerarAlertas(dados, idx(131)).find((a) => a.id === 'padrao-sono-fadiga');
  assert.equal(d131.prioridade, 'media');
  const d133 = M.gerarAlertas(dados, idx(133)).find((a) => a.id === 'padrao-sono-fadiga');
  assert.equal(d133.prioridade, 'alta');
  assert.ok(d133.indicadores.includes('vfc') && d133.indicadores.length >= 3);
  assert.equal(M.gerarAlertas(dados, idx(141))[0].id, 'padrao-sono-fadiga');
});

test('falha do oxímetro gera alerta de dado inválido', () => {
  assert.ok(M.gerarAlertas(dados, idx(132)).some((a) => a.id === 'falha-spo2'));
});

test('medição periódica usa a última medição dentro do intervalo', () => {
  const a = M.avaliar(dados, 'forca', idx(141));
  assert.notEqual(a.estado, 'sem_dados');
  assert.ok(a.ultimoDia);
});

test('alertas sempre trazem explicação e próximo passo', () => {
  for (let i = 0; i < dados.length; i++) {
    for (const a of M.gerarAlertas(dados, i)) {
      assert.ok(a.explicacao.length > 10 && a.acao.length > 10);
      assert.ok(['alta', 'media', 'baixa'].includes(a.prioridade));
    }
  }
});

test('correlação sono × VFC é positiva nos dados simulados', () => {
  assert.ok(M.correlacao(dados, 'sono', 'vfc').r > 0.5);
});

test('CSV e pacote de sincronização', () => {
  const csv = M.paraCSV(dados).split('\n');
  assert.equal(csv.length, 31);
  assert.ok(csv[0].startsWith('dia,data,fc'));
  const p = M.pacoteSincronizacao(dados, idx(141));
  assert.equal(p.diaMissao, 141);
  assert.equal(p.mensagens[0].prioridade, 'alta');
  assert.match(p.aviso, /FICTÍCIOS/);
  assert.ok(p.tamanhoBytes > 0);
});

test('pesos somam 100% e ranking coloca o dashboard em primeiro', () => {
  assert.equal(CRITERIOS.reduce((s, c) => s + c.peso, 0), 100);
  assert.equal(SOLUCOES.length, 10);
  assert.ok(SOLUCOES.every((s) => s.notas.length === CRITERIOS.length && s.notas.every((n) => n >= 1 && n <= 5)));
  assert.equal(pontuacao([5, 5, 5, 5, 5, 5, 5, 5, 5, 5]), 5);
  assert.equal(ranking()[0].id, 1);
});

test('linha de base usa só dias até o dia exibido', () => {
  assert.equal(M.avaliar(dados, 'fc', 0).estado, 'sem_base');
  assert.equal(M.linhaDeBase(dados, 'fc', 1), null);
  assert.equal(M.linhaDeBase(dados, 'fc', 2).n, 3);
});

test('alerta isolado de sono/recuperação não some sem padrão combinado', () => {
  const d = gerarDados().slice(0, 10);
  d[9] = { ...d[9], fc: 90 };
  const al = M.gerarAlertas(d, 9);
  assert.ok(!al.some((a) => a.id === 'padrao-sono-fadiga'));
  assert.ok(al.some((a) => a.id === 'alerta-fc'));
});

test('medição ausente interrompe a contagem de dias seguidos', () => {
  const d = gerarDados().slice(0, 12);
  const b = M.linhaDeBase(d, 'fc');
  const v = Math.round(b.mediana + 2.5 * b.escala);
  d[9] = { ...d[9], fc: v }; d[10] = { ...d[10], fc: null }; d[11] = { ...d[11], fc: v };
  assert.equal(M.avaliar(d, 'fc', 11).seguidos, 1);
});
