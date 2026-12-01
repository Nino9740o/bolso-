/* Bolso — controle financeiro (PWA, dados no aparelho) */
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pad = n => String(n).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const num = s => { s = String(s || '').replace(/[^\d,.-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const v = parseFloat(s); return isFinite(v) ? Math.round(v * 100) / 100 : NaN; };
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const ym = d => d.slice(0, 7);
const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const daysIn = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };
const monthName = (m, opt = { month: 'long', year: 'numeric' }) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('pt-BR', opt); };
const fmtD = d => `${d.slice(8)}/${d.slice(5, 7)}`;

const CATS = {
  pessoal: { out: ['Moradia', 'Mercado', 'Alimentação', 'Transporte', 'Contas', 'Saúde', 'Lazer', 'Compras', 'Educação', 'Dívidas', 'Reserva', 'Outros'], in: ['Salário', 'Clientes', 'Vendas', 'Extra', 'Outros'] },
  empresa: { out: ['Anúncios', 'Ferramentas', 'Impostos', 'Fornecedores', 'Pró-labore', 'Equipe', 'Transporte', 'Alimentação', 'Contas', 'Reserva', 'Outros'], in: ['Clientes', 'Vendas', 'Outros'] }
};
const KEY = 'bolso-v1';
const blank = () => ({ v: 1, me: null, prof: 'pessoal', tx: [], bills: [], cards: [], goals: [], bud: { pessoal: {}, empresa: {} }, cardPaid: {}, set: { remind: false, hour: 20, voiceReply: true, lastNotif: '' } });
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
S = Object.assign(blank(), S); S.set = Object.assign(blank().set, S.set); S.bud = Object.assign({ pessoal: {}, empresa: {} }, S.bud);
let view = ym(todayStr()), tab = location.hash.slice(1) || 'home', txType = 'out', q = '';
if (!['home', 'tx', 'bills', 'goals', 'rep'].includes(tab)) tab = 'home';

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Não consegui salvar no aparelho'); }
  syncSW();
}
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
const P = () => S.prof;
const cats = t => CATS[P()][t];
const mine = a => a.filter(x => x.p === P());

/* ---------- cartão: fatura ---------- */
function invoiceOf(card, date) { // devolve mês de vencimento da fatura (YYYY-MM)
  const d = Number(date.slice(8)); let closeM = ym(date);
  if (d >= card.close) closeM = addMonths(closeM, 1);
  return card.due > card.close ? closeM : addMonths(closeM, 1);
}
function invoiceTotal(card, m) { return S.tx.filter(t => t.card === card.id && t.inv === m).reduce((a, t) => a + t.v, 0); }
function cardOpen(card) { // total em aberto (faturas não pagas)
  const months = [...new Set(S.tx.filter(t => t.card === card.id).map(t => t.inv))];
  return months.filter(m => !S.cardPaid[card.id + '|' + m]).reduce((a, m) => a + invoiceTotal(card, m), 0);
}

/* ---------- números do mês ---------- */
function monthTx(m = view) { return S.tx.filter(t => t.p === P() && ym(t.dt) === m); }
function totals(m = view) {
  const tx = monthTx(m); let inn = 0, out = 0; const by = {};
  tx.forEach(t => { if (t.t === 'in') inn += t.v; else { out += t.v; by[t.c] = (by[t.c] || 0) + t.v; } });
  return { tx, inn, out, bal: inn - out, by };
}
function billsDue(m = view) {
  return mine(S.bills).map(b => { const day = Math.min(b.day, daysIn(m)); const date = `${m}-${pad(day)}`; return { ...b, date, paidTx: (b.paid || {})[m], novo: !!(b.since && date < b.since) }; });
}
function alerts() {
  const out = [], t = todayStr(), m = ym(t);
  billsDue(m).filter(b => !b.paidTx && !b.novo && b.t === 'in').forEach(b => { if (b.date <= t) out.push({ k: 'green', h: `Dia de receber: ${b.n}`, s: brl(b.v) + ' · toque quando o dinheiro cair', a: `pay:${b.id}` }); });
  billsDue(m).filter(b => !b.paidTx && !b.novo && b.t !== 'in').forEach(b => {
    const diff = Math.round((new Date(b.date) - new Date(t)) / 864e5);
    if (diff < 0) out.push({ k: 'red', h: `${b.n} venceu dia ${fmtD(b.date)}`, s: brl(b.v) + ' · toque para marcar como paga', a: `pay:${b.id}` });
    else if (diff <= 3) out.push({ k: '', h: `${b.n} vence ${diff === 0 ? 'hoje' : diff === 1 ? 'amanhã' : 'em ' + diff + ' dias'}`, s: brl(b.v) + ' · toque para marcar como paga', a: `pay:${b.id}` });
  });
  mine(S.cards).forEach(c => {
    const inv = invoiceTotal(c, m); const due = `${m}-${pad(Math.min(c.due, daysIn(m)))}`;
    const diff = Math.round((new Date(due) - new Date(t)) / 864e5);
    if (inv > 0 && !S.cardPaid[c.id + '|' + m] && diff <= 5) out.push({ k: diff < 0 ? 'red' : '', h: `Fatura ${c.n} ${diff < 0 ? 'vencida' : 'vence ' + (diff === 0 ? 'hoje' : 'dia ' + fmtD(due))}`, s: brl(inv), a: `inv:${c.id}|${m}` });
    if (c.lim && cardOpen(c) > c.lim * 0.85) out.push({ k: 'red', h: `${c.n} perto do limite`, s: `${brl(cardOpen(c))} de ${brl(c.lim)}` });
  });
  const { by } = totals(m); const bud = S.bud[P()];
  Object.keys(bud).forEach(c => { if ((by[c] || 0) > bud[c]) out.push({ k: 'red', h: `Passou do limite em ${c}`, s: `${brl(by[c])} de ${brl(bud[c])}` }); });
  return out;
}

/* ---------- topo ---------- */
function renderTop() {
  $('hello').textContent = S.me && S.me.nome ? `Olá, ${S.me.nome}` : '';
  $('prof').hidden = !!(S.me && !S.me.empresa) && P() === 'pessoal';
  $('prof').innerHTML = ['pessoal', 'empresa'].map(p => `<button data-p="${p}" class="${p === P() ? 'on' : ''}">${p === 'pessoal' ? 'Pessoal' : 'Empresa'}</button>`).join('');
  const ml = monthName(view); $('mlabel').textContent = ml[0].toUpperCase() + ml.slice(1);
  const { inn, out, bal, by } = totals();
  $('saldo').textContent = brl(bal); $('saldo').classList.toggle('neg', bal < 0);
  $('fin').textContent = brl(inn); $('fout').textContent = brl(out);
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; $('ftop').textContent = top ? top[0] : '—';
  const tot = Math.max(inn, out) || 1;
  $('flow').innerHTML = `<i style="width:${Math.min(out, inn) / tot * 100}%;background:#e6f5c8"></i>` + (out > inn ? `<i style="width:${(out - inn) / tot * 100}%;background:#ff6f59"></i>` : '');
  let note = '';
  if (view === ym(todayStr())) {
    const pend = billsDue().filter(b => !b.paidTx && !b.novo && b.t !== 'in').reduce((a, b) => a + b.v, 0);
    const left = daysIn(view) - new Date().getDate() + 1, free = bal - pend;
    if (inn > 0) note = free > 0 ? dailyNote(free, left, pend) : `Atenção: faltam ${brl(-free)} para fechar o mês${pend ? ' contando as contas a pagar' : ''}.`;
    else note = S.me && S.me.renda ? `Quando sua renda cair, toque no microfone e fale: "recebi ${Math.round(S.me.renda)} de salário".` : 'Comece lançando o que entrou este mês. Toque no microfone e fale, por exemplo: "recebi 2500 de salário".';
  } else note = inn || out ? `Você gastou ${Math.round(out / (inn || out) * 100)}% do que entrou.` : 'Sem lançamentos neste mês.';
  $('note').textContent = note;
}

/* ---------- telas ---------- */
const V = {};
V.home = () => {
  const al = alerts(); const { out, by, tx } = totals(); const bud = S.bud[P()];
  const list = [...new Set([...Object.keys(by), ...Object.keys(bud)])].sort((a, b) => (by[b] || 0) - (by[a] || 0));
  const recent = [...tx].sort((a, b) => b.dt.localeCompare(a.dt) || b.id.localeCompare(a.id)).slice(0, 5);
  return `<div class="install" id="inst"><p>Instale o Bolso na tela inicial para abrir como app.</p><button class="btn sm" data-act="install">Instalar</button></div>
  ${planCard()}
  ${al.length ? `<div class="sec"><h2>Atenção</h2>${al.map(a => `<div class="alert ${a.k}" ${a.a ? `data-act="${esc(a.a)}" role="button" tabindex="0"` : ''}><div class="d">${esc(a.h)}<small>${esc(a.s)}</small></div></div>`).join('')}</div>` : ''}
  <div class="sec"><h2>Gastos por categoria</h2>${list.length ? `<div class="cats">${list.map(c => catRow(c, by[c] || 0, bud[c], out)).join('')}</div>` : '<p class="empty">Seus gastos aparecem aqui, separados por categoria.</p>'}</div>
  <div class="sec"><h2>Últimos lançamentos <button class="link" data-go="tx">Ver tudo</button></h2>${txList(recent, 'Nenhum lançamento neste mês. Toque em + ou no microfone.')}</div>`;
};
function planLivre() { // dinheiro livre do mês pelo plano (renda - contas fixas - guardar)
  if (!S.me || P() !== 'pessoal' || !(S.me.renda > 0)) return null;
  const fixos = mine(S.bills).filter(b => b.t !== 'in').reduce((s, b) => s + b.v, 0);
  return S.me.renda - fixos - (S.me.guardar || 0);
}
function dailyNote(free, left, pend) {
  const liv = planLivre();
  const planDay = liv > 0 ? liv / daysIn(view) : null; // ritmo do plano
  const desc = pend ? `, já descontando ${brl(pend)} de contas a pagar` : '';
  if (left <= 1) {
    const nm = addMonths(view, 1);
    return `Último dia do mês: sobraram ${brl(free)}${desc}. Guarde o que sobrou${liv > 0 ? ` — em ${monthName(nm, { month: 'long' })} seu limite é ${brl(liv / daysIn(nm))} por dia` : ''}.`;
  }
  let daily = free / left; const byPlan = planDay && planDay < daily;
  if (byPlan) daily = planDay;
  return `Dá pra gastar até ${brl(daily)} por dia nos próximos ${left} dias${byPlan ? ', seguindo seu plano' : ''}${desc}.`;
}
function planCard() {
  if (!S.me || P() !== 'pessoal' || !(S.me.renda > 0)) return '';
  const fixos = mine(S.bills).filter(b => b.t !== 'in').reduce((s, b) => s + b.v, 0);
  const guardar = S.me.guardar || 0, livre = S.me.renda - fixos - guardar;
  const gastoVar = monthTx().filter(t => t.t === 'out' && !t.bill && t.c !== 'Reserva').reduce((s, t) => s + t.v, 0);
  const p = livre > 0 ? gastoVar / livre * 100 : 100;
  return `<div class="plan"><h2>Seu plano do mês</h2>
  <div class="pr"><span>Renda ${S.me.rendaTipo === 'variavel' ? 'média' : 'prevista'}</span><span>${brl(S.me.renda)}</span></div>
  <div class="pr"><span>Contas fixas</span><span>− ${brl(fixos)}</span></div>
  ${guardar ? `<div class="pr"><span>Guardar${S.me.objetivo ? ' (' + esc(S.me.objetivo) + ')' : ''}</span><span>− ${brl(guardar)}</span></div>` : ''}
  <div class="pr tot"><span>Livre para o dia a dia</span><span class="${livre < 0 ? 'redt' : ''}">${brl(livre)}</span></div>
  ${livre > 0 ? `<div class="meter"><i class="${p > 100 ? 'over' : p > 80 ? 'warn' : ''}" style="width:${Math.min(p, 100)}%"></i></div><p class="hint">Você já usou ${brl(gastoVar)} do livre (${Math.round(p)}%).</p>` : '<p class="hint">Suas contas fixas e o que quer guardar passam da sua renda. Toque em ⚙️ › Refazer para ajustar o plano.</p>'}</div>`;
}
function catRow(c, v, b, out) {
  const p = b ? v / b * 100 : (out ? v / out * 100 : 0); const cls = b ? (p > 100 ? 'over' : p > 80 ? 'warn' : '') : '';
  return `<div class="cat"><div class="r"><span>${esc(c)}</span><span class="${cls === 'over' ? 'redt' : ''}">${brl(v)}${b ? ' de ' + brl(b) : ''}</span></div>
  <div class="meter"><i class="${cls}" style="width:${Math.min(p, 100)}%"></i></div>
  <button class="link" data-act="bud:${esc(c)}">${b ? (p > 100 ? 'Passou ' + brl(v - b) : 'Restam ' + brl(b - v)) + ' · editar limite' : 'Definir limite'}</button></div>`;
}
function txList(arr, empty) {
  if (!arr.length) return `<p class="empty">${empty}</p>`;
  return `<ul class="list">${arr.map(t => { const card = t.card ? S.cards.find(c => c.id === t.card) : null;
    return `<li><span class="ic ${t.t}">${esc((t.c || '?').slice(0, 2))}</span><div class="d">${esc(t.d || t.c)}${t.parc ? ' (' + esc(t.parc) + ')' : ''}<small>${fmtD(t.dt)} · ${esc(t.c)}${card ? ' · ' + esc(card.n) : ''}</small></div>
    <span class="v ${t.t}">${t.t === 'in' ? '+' : '−'} ${brl(t.v)}</span><button class="x" data-act="del:${esc(t.id)}" aria-label="Apagar">×</button></li>`; }).join('')}</ul>`;
}
V.tx = () => {
  const all = monthTx().sort((a, b) => b.dt.localeCompare(a.dt) || b.id.localeCompare(a.id));
  const f = all.filter(t => !q || `${t.d} ${t.c} ${t.v}`.toLowerCase().includes(q));
  return `<div class="sec"><h2>Extrato de ${esc(monthName(view, { month: 'long' }))}</h2>
  <div class="tools"><input id="q" placeholder="Buscar" value="${esc(q)}" aria-label="Buscar"><button class="btn alt sm" data-act="csv">Copiar CSV</button></div>
  ${txList(f, q ? 'Nada encontrado.' : 'Sem lançamentos neste mês.')}</div>`;
};
V.bills = () => {
  const all = billsDue().sort((a, b) => a.date.localeCompare(b.date));
  const bl = all.filter(b => b.t !== 'in'), inc = all.filter(b => b.t === 'in');
  const pend = bl.filter(b => !b.paidTx && !b.novo).reduce((a, b) => a + b.v, 0);
  return `<div class="sec"><h2>Cartões <button class="link" data-act="newcard">+ Cartão</button></h2>
  ${mine(S.cards).map(c => { const inv = invoiceTotal(c, view), paid = S.cardPaid[c.id + '|' + view], open = cardOpen(c);
    return `<div class="cc"><div class="t"><b>${esc(c.n)}</b><small>fecha dia ${c.close} · vence dia ${c.due}</small></div>
    <small>Fatura de ${esc(monthName(view, { month: 'long' }))}${paid ? ' · paga' : ''}</small><div class="amt">${brl(inv)}</div>
    ${c.lim ? `<small>Usado ${brl(open)} de ${brl(c.lim)}</small><div class="meter"><i style="width:${Math.min(open / c.lim * 100, 100)}%"></i></div>` : ''}
    <div class="row">${inv > 0 ? `<button data-act="inv:${c.id}|${view}">${paid ? 'Desmarcar pagamento' : 'Marcar fatura paga'}</button>` : ''}<button data-act="cardtx:${c.id}">Ver compras</button><button data-act="delcard:${c.id}">Excluir</button></div></div>`; }).join('') || '<p class="empty">Cadastre seu cartão para acompanhar a fatura e as compras parceladas.</p>'}</div>
  ${inc.length ? `<div class="sec"><h2>Receitas fixas</h2><ul class="list">${inc.map(b => `<li><span class="ic in">${pad(Number(b.date.slice(8)))}</span><div class="d">${esc(b.n)}<small>todo dia ${b.day}</small></div><span class="v in">${brl(b.v)}</span>
  <button class="btn sm ${b.paidTx ? 'alt' : ''}" data-act="pay:${b.id}">${b.paidTx ? 'Recebi ✓' : 'Recebi'}</button><button class="x" data-act="delbill:${b.id}" aria-label="Excluir receita">×</button></li>`).join('')}</ul></div>` : ''}
  <div class="sec"><h2>Contas fixas <button class="link" data-act="newbill">+ Conta</button></h2>
  ${bl.length ? `<p class="hint" style="margin:0 0 6px">${pend ? 'Falta pagar ' + brl(pend) + ' este mês.' : 'Todas pagas este mês.'}</p><ul class="list">${bl.map(b => `<li><span class="ic out">${pad(Number(b.date.slice(8)))}</span><div class="d">${esc(b.n)}<small>${esc(b.c)} · todo dia ${b.day}${b.novo && !b.paidTx ? ' · já passou este mês' : ''}</small></div><span class="v">${brl(b.v)}</span>
  <button class="btn sm ${b.paidTx ? 'alt' : ''}" data-act="pay:${b.id}">${b.paidTx ? 'Paga ✓' : 'Pagar'}</button><button class="x" data-act="delbill:${b.id}" aria-label="Excluir conta">×</button></li>`).join('')}</ul>` : '<p class="empty">Cadastre aluguel, luz, internet, mensalidades… O Bolso avisa antes de vencer.</p>'}</div>`;
};
V.goals = () => `<div class="sec"><h2>Metas e cofrinhos <button class="link" data-act="newgoal">+ Meta</button></h2>
  ${mine(S.goals).map(g => { const p = g.target ? g.saved / g.target * 100 : 0; let extra = '';
    if (g.until && g.saved < g.target) { const months = Math.max(1, (Number(g.until.slice(0, 4)) - new Date().getFullYear()) * 12 + Number(g.until.slice(5, 7)) - (new Date().getMonth() + 1)); extra = ` · guarde ${brl((g.target - g.saved) / months)}/mês até ${monthName(g.until.slice(0, 7), { month: 'short', year: 'numeric' })}`; }
    return `<div class="goal"><div class="t"><b>${esc(g.n)}</b><span>${Math.floor(p)}%</span></div><p class="hint" style="margin:2px 0 8px">${brl(g.saved)} de ${brl(g.target)}${esc(extra)}</p>
    <div class="meter"><i style="width:${Math.min(p, 100)}%"></i></div><div class="row"><button class="btn sm" data-act="dep:${g.id}">Guardar</button><button class="btn sm alt" data-act="wd:${g.id}">Retirar</button><button class="btn sm alt" data-act="delgoal:${g.id}">Excluir</button></div></div>`; }).join('') || '<p class="empty">Crie um cofrinho: reserva de emergência, viagem, notebook novo… O Bolso calcula quanto guardar por mês.</p>'}</div>`;
V.rep = () => {
  const ms = [...Array(6)].map((_, i) => addMonths(view, i - 5)); const tt = ms.map(m => totals(m));
  const max = Math.max(1, ...tt.map(t => Math.max(t.inn, t.out)));
  const cur = tt[5], prev = tt[4];
  const diff = prev.out ? (cur.out - prev.out) / prev.out * 100 : 0;
  const avgOut = tt.reduce((a, t) => a + t.out, 0) / 6, saved = cur.inn ? (cur.inn - cur.out) / cur.inn * 100 : 0;
  const topTx = [...cur.tx].filter(t => t.t === 'out').sort((a, b) => b.v - a.v).slice(0, 5);
  const byc = Object.entries(cur.by).sort((a, b) => b[1] - a[1]);
  return `<div class="sec"><h2>Resumo de ${esc(monthName(view, { month: 'long' }))}</h2><div class="kpis">
  <div class="kpi"><small>Você guardou</small><b class="${saved < 0 ? 'redt' : ''}">${cur.inn ? Math.round(saved) + '%' : '—'}</b></div>
  <div class="kpi"><small>Gastos vs mês anterior</small><b class="${diff > 0 ? 'redt' : ''}">${prev.out ? (diff > 0 ? '+' : '') + Math.round(diff) + '%' : '—'}</b></div>
  <div class="kpi"><small>Média de gastos (6 meses)</small><b>${brl(avgOut)}</b></div>
  <div class="kpi"><small>Gasto médio por dia</small><b>${brl(cur.out / (view === ym(todayStr()) ? new Date().getDate() : daysIn(view)))}</b></div></div></div>
  <div class="sec"><h2>Últimos 6 meses</h2><div class="card"><div class="bars">${tt.map((t, i) => `<div class="col"><div class="pair"><i style="height:${t.inn / max * 100}%;background:var(--ok)"></i><i style="height:${t.out / max * 100}%;background:var(--coral)"></i></div><small>${esc(monthName(ms[i], { month: 'short' }).replace('.', ''))}</small></div>`).join('')}</div>
  <div class="legend"><span><i style="background:var(--ok)"></i>Entrou</span><span><i style="background:var(--coral)"></i>Saiu</span></div></div></div>
  <div class="sec"><h2>Para onde foi o dinheiro</h2>${byc.length ? `<div class="cats">${byc.map(([c, v]) => `<div class="cat"><div class="r"><span>${esc(c)}</span><span>${brl(v)} · ${Math.round(v / cur.out * 100)}%</span></div><div class="meter"><i style="width:${v / byc[0][1] * 100}%"></i></div></div>`).join('')}</div>` : '<p class="empty">Sem gastos neste mês.</p>'}</div>
  <div class="sec"><h2>Maiores gastos</h2>${txList(topTx, 'Sem gastos neste mês.')}</div>`;
};
function render() {
  renderTop();
  document.body.className = 't-' + tab;
  $('main').innerHTML = V[tab]();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'home' && deferredInstall) $('inst')?.classList.add('on');
  const qi = $('q'); if (qi) qi.oninput = () => { q = qi.value.trim().toLowerCase(); const pos = qi.selectionStart; render(); const n = $('q'); n.focus(); n.setSelectionRange(pos, pos); };
}

/* ---------- folhas (formulários) ---------- */
function sheet(html, onSubmit) {
  $('sheetin').innerHTML = html; $('sheet').classList.add('on');
  const f = $('sheetin').querySelector('form');
  if (f) f.onsubmit = e => { e.preventDefault(); if (onSubmit(new FormData(f), f) !== false) closeSheet(); };
  $('sheetin').querySelector('[data-close]')?.addEventListener('click', closeSheet);
  setTimeout(() => $('sheetin').querySelector('input[autofocus]')?.focus(), 60);
}
function closeSheet() { $('sheet').classList.remove('on'); }
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
const opts = (arr, sel) => arr.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('');

function openAdd(pre = {}) {
  txType = pre.t || 'out';
  const cards = mine(S.cards);
  const html = () => `<form><h3>${txType === 'out' ? 'Novo gasto' : 'Nova entrada'}</h3><div class="f">
  <div class="heard ${pre.heard ? 'on' : ''}">Ouvi: "${esc(pre.heard || '')}" — confira e salve.</div>
  <div class="seg"><button type="button" data-t="out" class="${txType === 'out' ? 'on' : ''}">Gasto</button><button type="button" data-t="in" class="${txType === 'in' ? 'on' : ''}">Entrada</button></div>
  <div class="row2"><label>Valor (R$)<input name="v" inputmode="decimal" placeholder="0,00" value="${pre.v ? String(pre.v).replace('.', ',') : ''}" ${pre.v ? '' : 'autofocus'} required></label>
  <label>Data<input name="dt" type="date" value="${pre.dt || todayStr()}" required></label></div>
  <label>Descrição<input name="d" maxlength="60" placeholder="Ex.: mercado, gasolina, cliente X" value="${esc(pre.d || '')}"></label>
  <label>Categoria<select name="c">${opts(cats(txType), pre.c || 'Outros')}</select></label>
  ${txType === 'out' && cards.length ? `<div class="row2"><label>Pagamento<select name="card"><option value="">Débito / Pix / dinheiro</option>${cards.map(c => `<option value="${c.id}" ${pre.card === c.id ? 'selected' : ''}>Cartão ${esc(c.n)}</option>`).join('')}</select></label>
  <label>Parcelas<select name="n">${[...Array(24)].map((_, i) => `<option value="${i + 1}" ${pre.n === i + 1 ? 'selected' : ''}>${i + 1}x</option>`).join('')}</select></label></div>` : ''}
  <div class="acts"><button type="button" class="btn alt" data-close>Cancelar</button><button class="btn">Salvar</button></div></div></form>`;
  const submit = fd => {
    const v = num(fd.get('v')); if (!(v > 0)) { toast('Digite um valor válido'); return false; }
    addTx({ t: txType, v, d: (fd.get('d') || '').trim(), c: fd.get('c'), dt: fd.get('dt') || todayStr(), card: fd.get('card') || '', n: Number(fd.get('n') || 1) });
  };
  const draw = () => { sheet(html(), submit); $('sheetin').querySelectorAll('.seg button').forEach(b => b.onclick = () => { const f = $('sheetin').querySelector('form'); pre = { ...pre, v: f.v.value, d: f.d.value, dt: f.dt.value, t: b.dataset.t, c: undefined }; txType = b.dataset.t; draw(); }); };
  draw();
}
function addTx({ t, v, d, c, dt, card, n = 1 }) {
  const grp = uid(); const cd = card ? S.cards.find(x => x.id === card) : null;
  if (cd && n > 1) {
    const each = Math.round(v / n * 100) / 100;
    for (let i = 0; i < n; i++) {
      const m = addMonths(ym(dt), i); const day = Math.min(Number(dt.slice(8)), daysIn(m)); const di = `${m}-${pad(day)}`;
      const val = i === n - 1 ? Math.round((v - each * (n - 1)) * 100) / 100 : each;
      S.tx.push({ id: uid(), p: P(), t, v: val, d, c, dt: di, card, inv: invoiceOf(cd, di), parc: `${i + 1}/${n}`, grp });
    }
  } else S.tx.push({ id: uid(), p: P(), t, v, d, c, dt, ...(cd ? { card, inv: invoiceOf(cd, dt) } : {}) });
  view = ym(dt); save(); render();
  toast(t === 'out' ? `Gasto de ${brl(v)} lançado${n > 1 ? ' em ' + n + 'x' : ''}` : `Entrada de ${brl(v)} lançada`);
}

/* ---------- ações ---------- */
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]'); if (go) { setTab(go.dataset.go); return; }
  const tb = e.target.closest('#tabs button'); if (tb) { setTab(tb.dataset.tab); return; }
  const pb = e.target.closest('#prof button'); if (pb) { S.prof = pb.dataset.p; save(); render(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const [a, arg] = el.dataset.act.split(/:(.*)/s);
  ACT[a]?.(arg, el);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.alert[data-act]')) e.target.click(); if (e.key === 'Escape') closeSheet(); });
function setTab(t) { tab = t; history.replaceState(null, '', '#' + t); render(); scrollTo({ top: 0 }); }
let lastDeleted = null;
const ACT = {
  del(id) {
    const t = S.tx.find(x => x.id === id); if (!t) return;
    if (t.grp && S.tx.filter(x => x.grp === t.grp).length > 1) {
      sheet(`<h3>Apagar compra parcelada?</h3><p class="hint">${esc(t.d || t.c)} — ${esc(t.parc)}</p><div class="acts"><button class="btn alt" id="d1">Só esta parcela</button><button class="btn red" id="d2">Todas as parcelas</button></div>`);
      $('d1').onclick = () => { S.tx = S.tx.filter(x => x.id !== id); save(); render(); closeSheet(); };
      $('d2').onclick = () => { S.tx = S.tx.filter(x => x.grp !== t.grp); save(); render(); closeSheet(); };
      return;
    }
    lastDeleted = t; S.tx = S.tx.filter(x => x.id !== id);
    S.bills.forEach(b => Object.keys(b.paid || {}).forEach(m => { if (b.paid[m] === id) delete b.paid[m]; }));
    save(); render(); toast('Lançamento apagado');
  },
  bud(c) {
    const cur = S.bud[P()][c];
    sheet(`<form><h3>Limite: ${esc(c)}</h3><div class="f"><label>Máximo por mês (R$)<input name="v" inputmode="decimal" autofocus placeholder="Vazio = sem limite" value="${cur ? String(cur).replace('.', ',') : ''}"></label>
    <div class="acts"><button type="button" class="btn alt" data-close>Cancelar</button><button class="btn">Salvar</button></div></div></form>`, fd => { const v = num(fd.get('v')); if (v > 0) S.bud[P()][c] = v; else delete S.bud[P()][c]; save(); render(); });
  },
  csv() {
    const rows = [['data', 'perfil', 'tipo', 'categoria', 'descricao', 'valor']].concat(monthTx().map(t => [t.dt, t.p, t.t === 'in' ? 'entrada' : 'gasto', t.c, '"' + (t.d || '').replace(/"/g, '""') + '"', String(t.v).replace('.', ',')]));
    navigator.clipboard.writeText(rows.map(r => r.join(';')).join('\n')).then(() => toast('CSV copiado'), () => toast('Não deu para copiar'));
  },
  newbill() {
    sheet(`<form><h3>Nova conta fixa</h3><div class="f"><label>Nome<input name="n" autofocus required placeholder="Ex.: Aluguel, Luz, Internet"></label>
    <div class="row2"><label>Valor (R$)<input name="v" inputmode="decimal" required></label><label>Vence todo dia<input name="day" type="number" min="1" max="31" required value="10"></label></div>
    <label>Categoria<select name="c">${opts(cats('out'), 'Contas')}</select></label>
    <div class="acts"><button type="button" class="btn alt" data-close>Cancelar</button><button class="btn">Salvar</button></div></div></form>`, fd => {
      const v = num(fd.get('v')), day = Math.max(1, Math.min(31, Number(fd.get('day')))); if (!(v > 0)) { toast('Valor inválido'); return false; }
      S.bills.push({ id: uid(), p: P(), n: fd.get('n').trim(), v, day, c: fd.get('c'), paid: {}, since: todayStr() }); save(); render(); toast('Conta cadastrada');
    });
  },
  pay(id) {
    const b = S.bills.find(x => x.id === id); if (!b) return; const m = tab === 'home' ? ym(todayStr()) : view; b.paid = b.paid || {};
    if (b.paid[m]) { S.tx = S.tx.filter(t => t.id !== b.paid[m]); delete b.paid[m]; toast('Pagamento desfeito'); }
    else { const t = { id: uid(), p: b.p, t: b.t === 'in' ? 'in' : 'out', v: b.v, d: b.n, c: b.c, dt: m === ym(todayStr()) ? todayStr() : `${m}-${pad(Math.min(b.day, daysIn(m)))}`, bill: b.id }; S.tx.push(t); b.paid[m] = t.id; toast(b.t === 'in' ? `${b.n} recebido — lançado no extrato` : `${b.n} paga — lançada no extrato`); }
    save(); render();
  },
  delbill(id) { S.bills = S.bills.filter(b => b.id !== id); save(); render(); toast('Conta removida (lançamentos mantidos)'); },
  newcard() {
    sheet(`<form><h3>Novo cartão</h3><div class="f"><label>Nome<input name="n" autofocus required placeholder="Ex.: Nubank, Inter"></label>
    <div class="row2"><label>Fecha dia<input name="close" type="number" min="1" max="31" required value="3"></label><label>Vence dia<input name="due" type="number" min="1" max="31" required value="10"></label></div>
    <label>Limite (R$, opcional)<input name="lim" inputmode="decimal"></label>
    <div class="acts"><button type="button" class="btn alt" data-close>Cancelar</button><button class="btn">Salvar</button></div></div></form>`, fd => {
      S.cards.push({ id: uid(), p: P(), n: fd.get('n').trim(), close: Number(fd.get('close')), due: Number(fd.get('due')), lim: num(fd.get('lim')) || 0 }); save(); render(); toast('Cartão cadastrado');
    });
  },
  inv(arg) { S.cardPaid[arg] ? delete S.cardPaid[arg] : (S.cardPaid[arg] = true); save(); render(); toast(S.cardPaid[arg] ? 'Fatura marcada como paga' : 'Pagamento desmarcado'); },
  cardtx(id) {
    const c = S.cards.find(x => x.id === id); const arr = S.tx.filter(t => t.card === id && t.inv === view).sort((a, b) => b.dt.localeCompare(a.dt));
    sheet(`<h3>Fatura ${esc(c.n)} · ${esc(monthName(view, { month: 'long' }))}</h3>${txList(arr, 'Nenhuma compra nesta fatura.')}<div class="acts"><button class="btn alt" data-close>Fechar</button></div>`);
  },
  delcard(id) {
    sheet(`<h3>Excluir cartão?</h3><p class="hint">As compras continuam no extrato, mas sem fatura.</p><div class="acts"><button class="btn alt" data-close>Cancelar</button><button class="btn red" id="dc">Excluir</button></div>`);
    $('dc').onclick = () => { S.cards = S.cards.filter(c => c.id !== id); S.tx.forEach(t => { if (t.card === id) { delete t.card; delete t.inv; } }); save(); render(); closeSheet(); };
  },
  newgoal() {
    sheet(`<form><h3>Nova meta</h3><div class="f"><label>Nome<input name="n" autofocus required placeholder="Ex.: Reserva de emergência"></label>
    <div class="row2"><label>Quanto quer juntar (R$)<input name="t" inputmode="decimal" required></label><label>Até quando (opcional)<input name="u" type="month"></label></div>
    <div class="acts"><button type="button" class="btn alt" data-close>Cancelar</button><button class="btn">Criar</button></div></div></form>`, fd => {
      const t = num(fd.get('t')); if (!(t > 0)) { toast('Valor inválido'); return false; }
      S.goals.push({ id: uid(), p: P(), n: fd.get('n').trim(), target: t, saved: 0, until: fd.get('u') || '' }); save(); render(); toast('Meta criada');
    });
  },
  dep(id) { goalMove(id, 1); }, wd(id) { goalMove(id, -1); },
  delgoal(id) { S.goals = S.goals.filter(g => g.id !== id); save(); render(); },
  install() { deferredInstall?.prompt(); deferredInstall = null; render(); },
  settings: openSettings
};
function goalMove(id, sign) {
  const g = S.goals.find(x => x.id === id);
  sheet(`<form><h3>${sign > 0 ? 'Guardar em' : 'Retirar de'} ${esc(g.n)}</h3><div class="f"><label>Valor (R$)<input name="v" inputmode="decimal" autofocus required></label>
  <p class="hint">${sign > 0 ? 'Sai do saldo do mês como "Reserva".' : 'Volta para o saldo como entrada.'}</p>
  <div class="acts"><button type="button" class="btn alt" data-close>Cancelar</button><button class="btn">Confirmar</button></div></div></form>`, fd => {
    const v = num(fd.get('v')); if (!(v > 0)) { toast('Valor inválido'); return false; }
    if (sign < 0 && v > g.saved) { toast('Valor maior que o guardado'); return false; }
    g.saved = Math.round((g.saved + sign * v) * 100) / 100;
    S.tx.push({ id: uid(), p: P(), t: sign > 0 ? 'out' : 'in', v, d: (sign > 0 ? 'Guardado: ' : 'Retirado: ') + g.n, c: sign > 0 ? 'Reserva' : 'Outros', dt: todayStr() });
    save(); render(); toast(g.saved >= g.target ? 'Meta alcançada! Parabéns.' : 'Feito');
  });
}
$('addbtn').onclick = () => openAdd();
$('gear').onclick = openSettings;
$('prev').onclick = () => { view = addMonths(view, -1); render(); };
$('next').onclick = () => { view = addMonths(view, 1); render(); };

/* ---------- ajustes, backup, notificações ---------- */
function openSettings() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  sheet(`<h3>Ajustes</h3>
  <div class="sw"><p>Meu perfil e plano<small>${S.me ? 'Renda, contas, cartões e objetivo que você informou.' : 'Personalize o Bolso com seus dados.'}</small></p><button class="btn sm" id="reonb">${S.me ? 'Refazer' : 'Começar'}</button></div>
  <div class="sw"><p>Lembretes e avisos<small>${perm === 'denied' ? 'Notificações bloqueadas no navegador — libere nas configurações do site.' : perm === 'unsupported' ? 'Este navegador não suporta notificações.' : 'Contas vencendo, fatura e lembrete diário de lançar gastos.'}</small></p><button class="tg ${S.set.remind ? 'on' : ''}" id="tgr" aria-label="Lembretes"></button></div>
  <div class="sw"><p>Horário do lembrete diário<small>Quando o Bolso te lembra de anotar os gastos do dia.</small></p><select id="hr" style="width:110px">${[...Array(24)].map((_, h) => `<option value="${h}" ${h === S.set.hour ? 'selected' : ''}>${pad(h)}:00</option>`).join('')}</select></div>
  <div class="sw"><p>Resposta falada<small>O Bolso responde em voz quando você pergunta o saldo.</small></p><button class="tg ${S.set.voiceReply ? 'on' : ''}" id="tgv" aria-label="Resposta falada"></button></div>
  <div class="sw"><p>Testar notificação</p><button class="btn sm alt" id="tn">Enviar teste</button></div>
  <div class="sw"><p>Backup<small>Seus dados ficam só neste aparelho. Faça backup de vez em quando.</small></p><div style="display:flex;flex-direction:column;gap:6px;flex:none"><button class="btn sm alt" id="exp">Salvar</button><button class="btn sm alt" id="imp">Restaurar</button></div></div>
  <div class="sw"><p>Apagar tudo<small>Remove todos os lançamentos, contas, cartões e metas.</small></p><button class="btn sm red" id="wipe">Apagar</button></div>
  <p class="hint">Comandos de voz: "gastei 45 no mercado", "paguei 120 de luz", "recebi 3000 de salário", "comprei tênis de 300 no cartão em 3 vezes", "qual meu saldo?", "quanto gastei com alimentação?"</p>
  <p class="hint">Bolso · versão 1.2</p>
  <div class="acts"><button class="btn alt" data-close>Fechar</button></div>`);
  $('tgr').onclick = async () => {
    if (!S.set.remind) { if (!('Notification' in window)) return toast('Sem suporte a notificações aqui'); const p = await Notification.requestPermission(); if (p !== 'granted') return toast('Permissão negada'); S.set.remind = true; await registerPeriodic(); }
    else S.set.remind = false;
    save(); $('tgr').classList.toggle('on', S.set.remind); toast(S.set.remind ? 'Lembretes ativados' : 'Lembretes desativados');
  };
  $('reonb').onclick = () => { closeSheet(); openOnb(); };
  $('hr').onchange = e => { S.set.hour = Number(e.target.value); save(); };
  $('tgv').onclick = () => { S.set.voiceReply = !S.set.voiceReply; save(); $('tgv').classList.toggle('on', S.set.voiceReply); };
  $('tn').onclick = async () => { if (window.Notification?.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return toast('Permita as notificações'); notify('Bolso', 'As notificações estão funcionando.'); };
  $('exp').onclick = () => { const b = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `bolso-backup-${todayStr()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Backup salvo em Downloads'); };
  $('imp').onclick = () => $('importf').click();
  $('wipe').onclick = () => { sheet(`<h3>Apagar tudo?</h3><p class="hint">Isso não pode ser desfeito. Faça um backup antes, se quiser.</p><div class="acts"><button class="btn alt" data-close>Cancelar</button><button class="btn red" id="wy">Apagar tudo</button></div>`); $('wy').onclick = () => { const set = S.set; S = blank(); S.set = set; save(); render(); closeSheet(); toast('Tudo apagado'); }; };
}
$('importf').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.tx)) throw 0; S = Object.assign(blank(), d); save(); render(); closeSheet(); toast('Backup restaurado'); } catch (err) { toast('Arquivo de backup inválido'); }
  e.target.value = '';
};
async function notify(title, body, tag = 'bolso') {
  try { const reg = await navigator.serviceWorker?.ready; if (reg) return reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { url: './#home' } }); } catch (e) { }
  try { new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch (e) { }
}
function summaryMsgs() {
  const prof0 = S.prof; const msgs = [];
  ['pessoal', 'empresa'].forEach(p => { S.prof = p; alerts().forEach(a => msgs.push((p === 'empresa' ? '[Empresa] ' : '') + a.h + ' — ' + a.s.split(' · ')[0])); });
  S.prof = prof0; return msgs;
}
async function syncSW() { // guarda um resumo para o service worker usar nos avisos em segundo plano
  try { const c = await caches.open('bolso-data'); const today = todayStr(); const hasToday = S.tx.some(t => t.dt === today);
    await c.put('summary.json', new Response(JSON.stringify({ remind: S.set.remind, hour: S.set.hour, msgs: summaryMsgs(), hasToday, day: today }), { headers: { 'content-type': 'application/json' } })); } catch (e) { }
}
async function registerPeriodic() {
  try { const reg = await navigator.serviceWorker.ready; if ('periodicSync' in reg) { const st = await navigator.permissions.query({ name: 'periodic-background-sync' }); if (st.state === 'granted') await reg.periodicSync.register('bolso-lembrete', { minInterval: 6 * 36e5 }); } } catch (e) { }
}
function checkOnOpen() { // avisos ao abrir o app (uma vez por dia)
  if (!S.set.remind || window.Notification?.permission !== 'granted') return;
  const t = todayStr(); if (S.set.lastNotif === t) return;
  const msgs = summaryMsgs(); if (msgs.length) { notify(`Bolso: ${msgs.length} aviso${msgs.length > 1 ? 's' : ''}`, msgs.slice(0, 3).join('\n'), 'bolso-avisos'); S.set.lastNotif = t; save(); }
}

/* ---------- voz ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const NUMW = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, duzentos: 200, trezentos: 300, quinhentos: 500 };
const KW = [
  [/mercado|supermercado|feira|atacad|hortifruti|açougue|acougue/, 'Mercado'], [/ifood|delivery|lanche|restaurante|almo[çc]o|janta|pizza|a[çc]a[ií]|padaria|hamb[uú]rguer|caf[eé]/, 'Alimentação'],
  [/gasolina|combust|uber|99|[ôo]nibus|estacionamento|oficina|ped[áa]gio|moto|carro/, 'Transporte'], [/aluguel|condom[ií]nio|iptu/, 'Moradia'],
  [/luz|energia|[áa]gua|internet|celular|telefone|netflix|spotify|streaming|assinatura|g[áa]s/, 'Contas'], [/farm[áa]cia|rem[ée]dio|m[ée]dico|consulta|dentista|exame|academia/, 'Saúde'],
  [/cinema|bar|cerveja|show|viagem|passeio|festa|jogo/, 'Lazer'], [/roupa|t[êe]nis|shopee|shein|mercado livre|amazon|presente|loja/, 'Compras'], [/curso|faculdade|escola|livro/, 'Educação'],
  [/empr[ée]stimo|d[íi]vida|juros|acordo/, 'Dívidas'], [/an[úu]ncio|tr[áa]fego|meta ads|facebook ads|google ads|impulsionar/, 'Anúncios'], [/ferramenta|software|canva|dom[ií]nio|hospedagem|wix|chatgpt|claude/, 'Ferramentas'],
  [/imposto|\bdas\b|mei|nota fiscal/, 'Impostos'], [/fornecedor/, 'Fornecedores'], [/pr[óo].?labore/, 'Pró-labore'], [/freela|equipe|funcion[áa]rio/, 'Equipe'],
  [/sal[áa]rio/, 'Salário'], [/cliente|site|projeto/, 'Clientes'], [/vend/, 'Vendas'], [/reserva|guardei|poupan[çc]a/, 'Reserva']
];
function parseVoice(raw) {
  let s = ' ' + raw.toLowerCase().replace(/r\$\s*/g, '') + ' ';
  s = s.replace(/\b(\d+)\s*mil\b/g, (m, a) => String(a * 1000)).replace(/\bmil\b/g, '1000');
  if (!/\d/.test(s)) Object.entries(NUMW).forEach(([w, n]) => { s = s.replace(new RegExp(`(^|\\s)${w}(?=\\s)`, 'g'), `$1${n}`); });
  s = s.replace(/(\d+) e (\d+)(?= (reais|real|conto|no|na|de|em|com|pro|pra))/g, (m, a, b) => String(Number(a) + Number(b)));
  const out = { t: /(recebi|ganhei|entrou|caiu|vendi|faturei|me pagaram|pix de entrada|recebimento)/.test(s) ? 'in' : 'out' };
  const parc = s.match(/(?:em|parcelad[oa] em)\s*(\d{1,2})\s*(?:x|vezes|parcelas)|(\d{1,2})\s*x\b/);
  if (parc) out.n = Number(parc[1] || parc[2]);
  const s2 = parc ? s.replace(parc[0], ' ') : s;
  const all = [...s2.matchAll(/(\d+(?:[.,]\d{3})*(?:[,.]\d{1,2})?)\s*(reais|real|conto|pila)?(?:\s*e\s*(\d{1,2})\s*centavos)?/g)].map(m => { m[2] = m[3]; return m; });
  const vm = all.find(m => /reais|real|conto|pila/.test(m[0])) || all.sort((a, b) => num(b[1]) - num(a[1]))[0];
  if (vm) { let v = num(vm[1].replace(/\.(?=\d{3}\b)/g, '')); if (vm[1].includes('.') && !vm[1].includes(',') && /\.\d{1,2}$/.test(vm[1])) v = parseFloat(vm[1]); if (vm[2]) v += Number(vm[2]) / 100; out.v = Math.round(v * 100) / 100; }
  if (/cart[ãa]o|cr[ée]dito/.test(s)) { const cs = mine(S.cards); const named = cs.find(c => s.includes(c.n.toLowerCase())); out.card = (named || cs[0])?.id; }
  if (/ontem/.test(s)) { const d = new Date(); d.setDate(d.getDate() - 1); out.dt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  const list = cats(out.t); for (const [re, c] of KW) if (re.test(s) && list.includes(c)) { out.c = c; break; }
  if (!out.c) out.c = 'Outros';
  let d = s2.replace(vm ? vm[0] : '', ' ').replace(/\b(gastei|paguei|comprei|recebi|ganhei|entrou|caiu|vendi|faturei|reais|real|conto|no cart[ãa]o( de cr[ée]dito)?|cart[ãa]o|ontem|hoje|com|de|do|da|no|na|em|pro|pra|para|um|uma|o|a|e|x|vezes|parcelas|parcelado)\b/g, ' ').replace(/\s+/g, ' ').trim();
  out.d = d ? d[0].toUpperCase() + d.slice(1) : out.c;
  return out;
}
function speak(text) {
  if (!S.set.voiceReply || !('speechSynthesis' in window)) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { }
}
function answer(s) {
  const m = ym(todayStr()); const tt = totals(m);
  if (/saldo|quanto (eu )?tenho|sobrou|sobra/.test(s)) { const msg = `Seu saldo ${P() === 'empresa' ? 'da empresa ' : ''}em ${monthName(m, { month: 'long' })} é ${brl(tt.bal)}. Entrou ${brl(tt.inn)} e saiu ${brl(tt.out)}.`; toast(msg); speak(msg); return true; }
  if (/quanto (eu )?gastei|meus gastos|gastei quanto/.test(s)) {
    const c = KW.find(([re, c]) => re.test(s) && cats('out').includes(c))?.[1] || cats('out').find(c => s.includes(c.toLowerCase()));
    const msg = c ? `Você gastou ${brl(tt.by[c] || 0)} com ${c} este mês.` : `Você gastou ${brl(tt.out)} este mês.`; toast(msg); speak(msg); return true;
  }
  if (/(contas|o que) (a |pra |para )?(pagar|vence)|vencendo/.test(s)) { const pend = billsDue(m).filter(b => !b.paidTx && !b.novo && b.t !== 'in'); const msg = pend.length ? `Falta pagar ${pend.length} conta${pend.length > 1 ? 's' : ''}: ${pend.map(b => b.n + ' dia ' + b.day).join(', ')}. Total ${brl(pend.reduce((a, b) => a + b.v, 0))}.` : 'Todas as contas deste mês estão pagas.'; toast(msg); speak(msg); return true; }
  if (/fatura/.test(s)) { const cs = mine(S.cards); const msg = cs.length ? cs.map(c => `Fatura ${c.n}: ${brl(invoiceTotal(c, m))}`).join('. ') : 'Você ainda não cadastrou cartão.'; toast(msg); speak(msg); return true; }
  if (/(abrir|mostrar|ver) (o )?(extrato|relat[óo]rio|metas|contas)/.test(s)) { setTab(/extrato/.test(s) ? 'tx' : /relat/.test(s) ? 'rep' : /metas/.test(s) ? 'goals' : 'bills'); return true; }
  if (/empresa/.test(s) && /(mudar|trocar|ir|abrir)/.test(s)) { S.prof = 'empresa'; save(); render(); toast('Perfil Empresa'); return true; }
  if (/pessoal/.test(s) && /(mudar|trocar|ir|abrir)/.test(s)) { S.prof = 'pessoal'; save(); render(); toast('Perfil Pessoal'); return true; }
  return false;
}
let rec = null;
$('micbtn').onclick = () => {
  if (!SR) { toast('Seu navegador não tem reconhecimento de voz. Use o Chrome.'); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = false; rec.maxAlternatives = 1;
  $('micbtn').classList.add('rec'); toast('Pode falar…');
  rec.onresult = e => { const txt = e.results[0][0].transcript; handleVoice(txt); };
  rec.onerror = e => toast(e.error === 'not-allowed' ? 'Permita o uso do microfone' : e.error === 'no-speech' ? 'Não ouvi nada. Tente de novo.' : 'Erro no microfone');
  rec.onend = () => { $('micbtn').classList.remove('rec'); rec = null; };
  try { rec.start(); } catch (e) { rec = null; $('micbtn').classList.remove('rec'); }
};
function handleVoice(txt) {
  const s = txt.toLowerCase();
  if (answer(s)) return;
  const p = parseVoice(txt);
  if (!p.v) { toast(`Ouvi "${txt}", mas não entendi o valor.`); openAdd({ heard: txt, t: p.t, c: p.c, d: p.d }); return; }
  openAdd({ ...p, heard: txt });
}
window.__bolso = { parseVoice, invoiceOf, S: () => S };

/* ---------- instalação e service worker ---------- */
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (tab === 'home') $('inst')?.classList.add('on'); });
addEventListener('appinstalled', () => { deferredInstall = null; toast('Bolso instalado!'); render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => { syncSW(); if (S.set.remind) registerPeriodic(); checkOnOpen(); }).catch(() => { });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { checkOnOpen(); render(); } });
const params = new URLSearchParams(location.search);
render();
if (S.me && params.get('acao') === 'novo') openAdd();
if (params.get('acao') === 'voz') setTimeout(() => $('micbtn').click(), 400);
