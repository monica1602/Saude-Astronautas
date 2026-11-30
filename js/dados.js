// Dados FICTÍCIOS e sintéticos para demonstração. Não representam nenhum astronauta real
// e não podem ser usados como evidência clínica.

export const ASTRONAUTA = {
  nome: 'Lia Moraes (fictícia)',
  funcao: 'Comandante',
  missao: 'Ares Demo — trânsito Terra → Marte (missão simulada)',
  tripulacao: 4,
  diaInicial: 112,
};

function prng(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const arred = (v, c) => Math.round(v * 10 ** c) / 10 ** c;
const limita = (v, a, b) => Math.min(b, Math.max(a, v));

// 30 dias de registros. A partir do dia 17 (índice 16) o sono piora gradualmente,
// e a recuperação (VFC, FC de repouso) e o bem-estar acompanham essa mudança.
export function gerarDados(dias = 30, semente = 2026) {
  const r = prng(semente);
  const ruido = (amp) => (r() * 2 - 1) * amp;
  const inicio = new Date(Date.UTC(2031, 2, 3));
  const out = [];
  for (let i = 0; i < dias; i++) {
    const p = Math.max(0, i - 16); // dias desde o início da mudança gradual
    const data = new Date(inicio.getTime() + i * 86400000).toISOString().slice(0, 10);
    const d = {
      dia: ASTRONAUTA.diaInicial + i,
      data,
      origemPadrao: 'sensor',
      origem: { qsono: 'manual', humor: 'manual', estresse: 'manual', fadiga: 'manual', agua: 'manual', forca: 'teste' },
      fc: arred(58 + ruido(1.5) + p * 0.75, 0),
      vfc: arred(52 + ruido(3) - p * 1.6, 0),
      pas: arred(116 + ruido(3), 0),
      pad: arred(74 + ruido(2), 0),
      spo2: arred(limita(97.5 + ruido(0.8), 94, 100), 0),
      temp: arred(36.6 + ruido(0.15), 1),
      agua: arred(2.4 + ruido(0.25) - p * 0.02, 1),
      massa: arred(63.4 + ruido(0.25) - i * 0.01, 1),
      exercicio: arred(140 + ruido(10) - (p > 6 ? 25 : 0), 0),
      forca: i % 3 === 0 ? arred(34 + ruido(0.6), 1) : null,
      sono: arred(7.3 + ruido(0.25) - p * 0.11, 1),
      qsono: arred(limita(4 + ruido(0.4) - p * 0.17, 1, 5), 0),
      humor: arred(limita(4 + ruido(0.4) - p * 0.12, 1, 5), 0),
      estresse: arred(limita(2 + ruido(0.4) + p * 0.13, 1, 5), 0),
      fadiga: arred(limita(2 + ruido(0.4) + p * 0.17, 1, 5), 0),
      radiacao: arred(0.48 + ruido(0.03), 2),
      co2: arred(2.6 + ruido(0.2) + (i >= 14 ? 0.05 * (i - 14) : 0), 1),
      tcabine: arred(22.5 + ruido(0.4), 1),
      sintomas: [],
      nota: '',
    };
    out.push(d);
  }
  // Eventos do cenário (todos fictícios).
  out[8].radiacao = 1.9; // evento solar simulado: abrigo na área protegida
  out[8].nota = 'Treino de abrigo durante evento solar simulado.';
  out[11].temp = null; // medição não realizada
  out[20].spo2 = 0; // falha do oxímetro (valor impossível)
  out[20].nota = 'Oxímetro desconectou durante a medição da manhã.';
  out[23].sintomas = ['dor de cabeça leve'];
  out[26].sintomas = ['dificuldade para adormecer', 'cansaço ao acordar'];
  out[29].sintomas = ['dificuldade para adormecer', 'cansaço ao acordar', 'irritabilidade'];
  out[29].nota = 'Tenho dormido mal desde a mudança de turno da semana passada.';
  return out;
}
