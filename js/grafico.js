// Gráficos em SVG puro (sem bibliotecas), para funcionar offline.
import { INDICADORES, linhaDeBase, valido, fmt, LIMIARES } from './motor.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function graficoLinha(dados, chave, ate, { altura = 240, largura = 760, marcarDia = true, compacto = false } = {}) {
  const ind = INDICADORES[chave];
  const base = linhaDeBase(dados, chave, ate);
  const pts = [];
  const falhas = [];
  for (let i = 0; i <= ate; i++) {
    const v = dados[i][chave];
    if (valido(chave, v)) pts.push({ i, v, manual: (dados[i].origem?.[chave] || dados[i].origemPadrao) === 'manual' });
    else if (v !== null && v !== undefined) falhas.push(i);
  }
  const m = compacto ? { e: 34, d: 8, t: 8, b: 18 } : { e: 46, d: 14, t: 14, b: 30 };
  const W = largura, H = altura;
  if (!pts.length) return `<p class="vazio">Sem medições válidas de ${esc(ind.curto)} até este dia.</p>`;
  let min = Math.min(...pts.map((p) => p.v));
  let max = Math.max(...pts.map((p) => p.v));
  if (base) { min = Math.min(min, base.mediana - LIMIARES.atencao * base.escala); max = Math.max(max, base.mediana + LIMIARES.atencao * base.escala); }
  const folga = (max - min || 1) * 0.08;
  min -= folga; max += folga;
  const n = Math.max(ate, 1);
  const x = (i) => m.e + (i / n) * (W - m.e - m.d);
  const y = (v) => m.t + (1 - (v - min) / (max - min)) * (H - m.t - m.b);
  let s = `<svg xmlns="${NS}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${ind.nome}: ${pts.length} medições até o dia ${dados[ate].dia}`)}">`;
  if (base) {
    const y1 = y(base.mediana + LIMIARES.atencao * base.escala), y2 = y(base.mediana - LIMIARES.atencao * base.escala);
    s += `<rect x="${m.e}" y="${y1}" width="${W - m.e - m.d}" height="${y2 - y1}" fill="#4fd18b" opacity=".12"/>`;
    s += `<line x1="${m.e}" x2="${W - m.d}" y1="${y(base.mediana)}" y2="${y(base.mediana)}" stroke="#4fd18b" stroke-dasharray="4 4" opacity=".7"/>`;
    if (!compacto) s += `<text x="${W - m.d}" y="${y(base.mediana) - 4}" text-anchor="end">linha de base ${esc(fmt(chave, base.mediana))}</text>`;
  }
  const ticks = 4;
  for (let k = 0; k <= ticks; k++) {
    const v = min + ((max - min) * k) / ticks;
    s += `<line x1="${m.e}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="#24405f" opacity=".5"/>`;
    s += `<text x="${m.e - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmt(chave, v))}</text>`;
  }
  if (!compacto) {
    const passo = Math.max(1, Math.ceil(n / 10));
    for (let i = 0; i <= ate; i += passo) s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${dados[i].dia}</text>`;
  }
  // linha com quebras onde há falhas/ausências
  let d = '';
  pts.forEach((p, k) => { d += `${k && pts[k - 1].i === p.i - 1 ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`; });
  s += `<path d="${d}" fill="none" stroke="#5ec8f2" stroke-width="2.2"/>`;
  for (const p of pts) {
    s += `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="${compacto ? 2.2 : 3.4}" fill="${p.manual ? '#07111f' : '#5ec8f2'}" stroke="#5ec8f2" stroke-width="1.6"><title>Dia ${dados[p.i].dia}: ${esc(fmt(chave, p.v))} ${esc(ind.unidade)}${p.manual ? ' (manual)' : ''}</title></circle>`;
  }
  for (const i of falhas) {
    const yy = H - m.b - 6;
    s += `<text x="${x(i)}" y="${yy}" text-anchor="middle" fill="#e2c2ff" style="fill:#e2c2ff;font-size:13px">✕<title>Dia ${dados[i].dia}: valor inválido (${esc(dados[i][chave])}) ignorado</title></text>`;
  }
  if (marcarDia) s += `<line x1="${x(ate)}" x2="${x(ate)}" y1="${m.t}" y2="${H - m.b}" stroke="#f5c542" opacity=".6"/>`;
  return s + '</svg>';
}
