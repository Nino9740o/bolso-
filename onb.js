/* Bolso — personalização inicial: cada usuário monta o seu plano */
'use strict';
const BILLS = [
  ['aluguel', 'Aluguel', 'Moradia', 5], ['cond', 'Condomínio', 'Moradia', 10], ['luz', 'Luz', 'Contas', 10], ['agua', 'Água', 'Contas', 10],
  ['net', 'Internet', 'Contas', 15], ['cel', 'Celular', 'Contas', 15], ['gas', 'Gás', 'Contas', 20], ['carro', 'Prestação do carro/moto', 'Transporte', 10],
  ['seguro', 'Seguro do carro', 'Transporte', 10], ['saude', 'Plano de saúde', 'Saúde', 10], ['acad', 'Academia', 'Saúde', 5], ['escola', 'Escola / faculdade / curso', 'Educação', 10],
  ['stream', 'Streaming (Netflix, Spotify…)', 'Contas', 15]
];
const GOALS = ['Reserva de emergência', 'Quitar dívidas', 'Viagem', 'Comprar algo', 'Investir', 'Só quero controlar'];
const SPLIT = [['Mercado', .30], ['Alimentação', .12], ['Transporte', .18], ['Lazer', .10], ['Compras', .10], ['Saúde', .08], ['Outros', .12]];
let W, step = 0;
const STEPS = ['nome', 'renda', 'empresa', 'contas', 'cartao', 'divida', 'objetivo', 'plano'];

function openOnb() {
  const me = S.me || {};
  const mb = {}; mine(S.bills).filter(b => b.src === 'onb' && b.t !== 'in' && b.key).forEach(b => mb[b.key] = { on: true, v: b.v, day: b.day });
  const oc = S.cards.filter(c => c.p === 'pessoal').map(c => ({ id: c.id, n: c.n, close: c.close, due: c.due, lim: c.lim || '' }));
  W = { nome: me.nome || '', rendaTipo: me.rendaTipo || '', renda: me.renda || '', diaRenda: me.diaRenda || 5, empresa: me.empresa ?? null,
    bills: mb, outras: me.outras || [], temCartao: me.temCartao ?? (oc.length ? true : null), cards: oc.length ? oc : [{ n: '', close: 3, due: 10, lim: '' }],
    divida: Object.assign({ tem: null, parcela: '', dia: 10, total: '' }, me.divida || {}), objetivo: me.objetivo || '', alvo: me.alvo || '', guardar: me.guardar ?? '' };
  step = 0; S.prof = 'pessoal'; drawOnb(); $('onb').hidden = false; document.body.style.overflow = 'hidden';
}
function closeOnb() { $('onb').hidden = true; document.body.style.overflow = ''; }
const fixedSum = () => Object.entries(W.bills).filter(([, b]) => b.on).reduce((s, [, b]) => s + (num(b.v) || 0), 0) + W.outras.reduce((s, o) => s + (num(o.v) || 0), 0) + (W.divida.tem ? num(W.divida.parcela) || 0 : 0);

const SCR = {
  nome: () => ({ t: 'Vamos montar o Bolso do seu jeito', p: 'Leva uns 2 minutos. Tudo fica só no seu celular.', b: `<label>Como você quer ser chamado?<input id="o-nome" value="${esc(W.nome)}" placeholder="Seu nome" autocomplete="given-name" maxlength="30"></label>` }),
  renda: () => ({ t: `${W.nome ? esc(W.nome) + ', como' : 'Como'} você ganha dinheiro?`, p: 'Isso define quanto você tem para usar no mês.', b: `
    ${[['fixo', 'Salário fixo', 'Recebo o mesmo valor todo mês'], ['variavel', 'Renda variável', 'Autônomo, comissão, clientes, vendas'], ['ambos', 'Os dois', 'Tenho um fixo e um extra']].map(([k, h, s]) => `<button class="opt ${W.rendaTipo === k ? 'on' : ''}" data-o="rendaTipo:${k}"><span><b>${h}</b><small>${s}</small></span></button>`).join('')}
    ${W.rendaTipo ? `<label>${W.rendaTipo === 'fixo' ? 'Quanto cai na sua conta por mês (líquido)?' : W.rendaTipo === 'ambos' ? 'Quanto ganha por mês somando tudo, em média?' : 'Quanto ganha por mês, em média? (pense nos últimos 3 meses)'}<input id="o-renda" inputmode="decimal" placeholder="R$ 0,00" value="${W.renda ? String(W.renda).replace('.', ',') : ''}"></label>` : ''}
    ${W.rendaTipo && W.rendaTipo !== 'variavel' ? `<label>Que dia o salário cai?<input id="o-dia" type="number" min="1" max="31" value="${W.diaRenda}"></label>` : ''}` }),
  empresa: () => ({ t: 'Você tem empresa ou MEI?', p: 'Se tiver, o Bolso separa o dinheiro da empresa do seu dinheiro pessoal.', b: `
    <button class="opt ${W.empresa === true ? 'on' : ''}" data-o="empresa:1"><span><b>Sim</b><small>Quero o perfil Empresa separado</small></span></button>
    <button class="opt ${W.empresa === false ? 'on' : ''}" data-o="empresa:0"><span><b>Não</b><small>Só finanças pessoais</small></span></button>` }),
  contas: () => ({ t: 'Quais contas você paga todo mês?', p: 'Marque as que tem e coloque o valor aproximado e o dia de vencimento.', b: `
    ${BILLS.map(([k, n, , d]) => { const b = W.bills[k] || {}; return `<div class="bill ${b.on ? 'on' : ''}"><button class="bt" data-bill="${k}"><i>${b.on ? '✓' : ''}</i>${n}</button>
    ${b.on ? `<div class="bf"><label>Valor (R$)<input inputmode="decimal" data-bv="${k}" value="${b.v ? String(b.v).replace('.', ',') : ''}" placeholder="0,00"></label><label>Vence dia<input type="number" min="1" max="31" data-bd="${k}" value="${b.day || d}"></label></div>` : ''}</div>`; }).join('')}
    ${W.outras.map((o, i) => `<div class="bill on"><div class="bf"><label>Outra conta<input data-on="${i}" value="${esc(o.n)}" placeholder="Nome"></label><label>Valor (R$)<input inputmode="decimal" data-ov="${i}" value="${o.v ? String(o.v).replace('.', ',') : ''}"></label></div><div class="bf"><label>Vence dia<input type="number" min="1" max="31" data-od="${i}" value="${o.day || 10}"></label><button class="btn alt sm" style="align-self:end" data-orm="${i}">Remover</button></div></div>`).join('')}
    <button class="btn alt" data-add="outra">+ Outra conta fixa</button>
    <p class="hint">Total de contas fixas: <b>${brl(fixedSum() - (W.divida.tem ? num(W.divida.parcela) || 0 : 0))}</b></p>` }),
  cartao: () => ({ t: 'Você usa cartão de crédito?', p: 'O Bolso calcula a fatura e as parcelas pra você não levar susto.', b: `
    <div class="chips"><button class="chip ${W.temCartao === true ? 'on' : ''}" data-o="temCartao:1">Sim</button><button class="chip ${W.temCartao === false ? 'on' : ''}" data-o="temCartao:0">Não</button></div>
    ${W.temCartao ? W.cards.map((c, i) => `<div class="bill on"><label>Nome do cartão<input data-cn="${i}" value="${esc(c.n)}" placeholder="Ex.: Nubank"></label>
      <div class="bf"><label>Fecha dia<input type="number" min="1" max="31" data-cc="${i}" value="${c.close}"></label><label>Vence dia<input type="number" min="1" max="31" data-cd="${i}" value="${c.due}"></label></div>
      <label style="margin-top:8px">Limite (opcional)<input inputmode="decimal" data-cl="${i}" value="${c.lim ? String(c.lim).replace('.', ',') : ''}" placeholder="R$ 0,00"></label>
      ${W.cards.length > 1 ? `<button class="btn alt sm" style="margin-top:8px" data-crm="${i}">Remover</button>` : ''}</div>`).join('') + (W.cards.length < 4 ? '<button class="btn alt" data-add="card">+ Outro cartão</button>' : '') : ''}
    ${W.temCartao ? '<p class="hint">Não sabe o dia que fecha? Olhe no app do banco, em "Fatura". Normalmente é uns 7 dias antes do vencimento.</p>' : ''}` }),
  divida: () => ({ t: 'Tem alguma dívida ou empréstimo?', p: 'Sem julgamento. Saber o tamanho dela é o primeiro passo para sair.', b: `
    <div class="chips"><button class="chip ${W.divida.tem === true ? 'on' : ''}" data-o="divida:1">Tenho</button><button class="chip ${W.divida.tem === false ? 'on' : ''}" data-o="divida:0">Não tenho</button></div>
    ${W.divida.tem ? `<div class="bf" style="display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:10px"><label>Parcela por mês (R$)<input inputmode="decimal" id="o-dp" value="${W.divida.parcela ? String(W.divida.parcela).replace('.', ',') : ''}"></label><label>Vence dia<input type="number" min="1" max="31" id="o-dd" value="${W.divida.dia}"></label></div>
    <label>Quanto deve no total, mais ou menos? (opcional)<input inputmode="decimal" id="o-dt" value="${W.divida.total ? String(W.divida.total).replace('.', ',') : ''}"></label>
    <p class="hint">Se for dívida de cartão ou cheque especial sem parcela fixa, coloque quanto consegue pagar por mês.</p>` : ''}` }),
  objetivo: () => { const sug = Math.max(0, Math.round(((num(W.renda) || 0) * 0.1) / 10) * 10);
    return { t: 'Qual o seu objetivo agora?', p: 'Escolha o principal. Dá pra criar outros depois em Metas.', b: `
    <div class="chips">${GOALS.map(g => `<button class="chip ${W.objetivo === g ? 'on' : ''}" data-g="${esc(g)}">${g}</button>`).join('')}</div>
    ${W.objetivo && W.objetivo !== 'Só quero controlar' ? `<label>${W.objetivo === 'Quitar dívidas' ? 'Quanto quer quitar (R$)' : 'Quanto quer juntar (R$)'}<input inputmode="decimal" id="o-alvo" value="${W.alvo ? String(W.alvo).replace('.', ',') : (W.objetivo === 'Reserva de emergência' ? Math.round(fixedSum() * 6) || '' : W.objetivo === 'Quitar dívidas' && W.divida.total ? String(W.divida.total).replace('.', ',') : '')}"></label>` : ''}
    <label>Quanto consegue guardar por mês? (R$)<input inputmode="decimal" id="o-g" value="${W.guardar !== '' ? String(W.guardar).replace('.', ',') : ''}" placeholder="${sug ? 'Sugestão: ' + brl(sug) : '0,00'}"></label>
    <p class="hint">${W.objetivo === 'Reserva de emergência' ? 'Uma reserva boa cobre uns 6 meses das suas contas fixas. ' : ''}Começar com pouco e manter todo mês vale mais do que um valor alto que você não sustenta.</p>` }; },
  plano: () => {
    const renda = num(W.renda) || 0, fixos = fixedSum(), g = num(W.guardar) || 0, livre = renda - fixos - g;
    const split = SPLIT.map(([c, p]) => [c, Math.max(0, Math.round(livre * p / 10) * 10)]);
    return { t: `Pronto${W.nome ? ', ' + esc(W.nome) : ''}! Esse é o seu plano`, p: 'O Bolso vai te avisar quando passar de algum limite. Dá pra mudar tudo depois.', b: `
    <div class="plan" style="margin:0"><div class="pr"><span>Renda ${W.rendaTipo === 'variavel' ? 'média' : 'por mês'}</span><span>${brl(renda)}</span></div>
    <div class="pr"><span>Contas fixas${W.divida.tem ? ' + dívida' : ''}</span><span>− ${brl(fixos)}</span></div>
    ${g ? `<div class="pr"><span>Guardar</span><span>− ${brl(g)}</span></div>` : ''}
    <div class="pr tot"><span>Livre para o dia a dia</span><span class="${livre < 0 ? 'redt' : ''}">${brl(livre)}</span></div>
    ${livre > 0 ? `<p class="hint">Isso dá uns ${brl(livre / 30)} por dia.</p>` : ''}</div>
    ${livre < 0 ? `<div class="warnbox">Suas contas${g ? ' e o que quer guardar' : ''} passam da renda em <b>${brl(-livre)}</b>. ${g ? 'Comece guardando menos e ' : ''}veja se dá pra cortar ou renegociar alguma conta. Toque em Voltar para ajustar.</div>`
      : `<div class="okbox"><b class="ttl">Seus limites sugeridos por mês</b>${split.filter(([, v]) => v > 0).map(([c, v]) => `<div class="pr"><span>${c}</span><span>${brl(v)}</span></div>`).join('')}</div>`}
    ${W.objetivo && W.objetivo !== 'Só quero controlar' && num(W.alvo) > 0 && g > 0 ? `<div class="okbox">Guardando ${brl(g)} por mês, você chega em <b>${brl(num(W.alvo))}</b> em uns <b>${Math.ceil(num(W.alvo) / g)} meses</b> (${esc(W.objetivo.toLowerCase())}).</div>` : ''}` };
  }
};
function drawOnb() {
  const k = STEPS[step], s = SCR[k]();
  $('onb').innerHTML = `<div class="oh"><div class="prog"><i style="width:${(step + 1) / STEPS.length * 100}%"></i></div><small>Passo ${step + 1} de ${STEPS.length}</small><h2>${s.t}</h2><p>${s.p}</p></div>
  <div class="ob">${s.b}</div>
  <div class="of">${step ? '<button class="btn alt" data-nav="-1">Voltar</button>' : (S.me ? '<button class="btn alt" data-nav="x">Cancelar</button>' : '')}<button class="btn" data-nav="1">${k === 'plano' ? 'Começar a usar' : 'Continuar'}</button></div>`;
  $('onb').scrollTop = 0;
}
function readOnb() { // copia os campos da tela atual para W
  const v = id => $(id)?.value;
  if ($('o-nome')) W.nome = v('o-nome').trim();
  if ($('o-renda')) W.renda = num(v('o-renda')) || '';
  if ($('o-dia')) W.diaRenda = Math.max(1, Math.min(31, Number(v('o-dia')) || 5));
  document.querySelectorAll('[data-bv]').forEach(i => W.bills[i.dataset.bv].v = num(i.value) || '');
  document.querySelectorAll('[data-bd]').forEach(i => W.bills[i.dataset.bd].day = Math.max(1, Math.min(31, Number(i.value) || 10)));
  document.querySelectorAll('[data-on]').forEach(i => W.outras[i.dataset.on].n = i.value.trim());
  document.querySelectorAll('[data-ov]').forEach(i => W.outras[i.dataset.ov].v = num(i.value) || '');
  document.querySelectorAll('[data-od]').forEach(i => W.outras[i.dataset.od].day = Math.max(1, Math.min(31, Number(i.value) || 10)));
  document.querySelectorAll('[data-cn]').forEach(i => W.cards[i.dataset.cn].n = i.value.trim());
  document.querySelectorAll('[data-cc]').forEach(i => W.cards[i.dataset.cc].close = Math.max(1, Math.min(31, Number(i.value) || 3)));
  document.querySelectorAll('[data-cd]').forEach(i => W.cards[i.dataset.cd].due = Math.max(1, Math.min(31, Number(i.value) || 10)));
  document.querySelectorAll('[data-cl]').forEach(i => W.cards[i.dataset.cl].lim = num(i.value) || '');
  if ($('o-dp')) W.divida.parcela = num(v('o-dp')) || '';
  if ($('o-dd')) W.divida.dia = Math.max(1, Math.min(31, Number(v('o-dd')) || 10));
  if ($('o-dt')) W.divida.total = num(v('o-dt')) || '';
  if ($('o-alvo')) W.alvo = num(v('o-alvo')) || '';
  if ($('o-g')) W.guardar = $('o-g').value.trim() === '' ? '' : (num(v('o-g')) || 0);
}
function validOnb() {
  const k = STEPS[step];
  if (k === 'nome' && !W.nome) return 'Digite seu nome';
  if (k === 'renda' && !W.rendaTipo) return 'Escolha como você ganha';
  if (k === 'renda' && !(W.renda > 0)) return 'Coloque quanto ganha por mês';
  if (k === 'empresa' && W.empresa === null) return 'Escolha sim ou não';
  if (k === 'contas') { const bad = Object.entries(W.bills).find(([, b]) => b.on && !(b.v > 0)); if (bad) return 'Coloque o valor de ' + BILLS.find(x => x[0] === bad[0])[1]; if (W.outras.some(o => !o.n || !(o.v > 0))) return 'Complete nome e valor da outra conta'; }
  if (k === 'cartao' && W.temCartao === null) return 'Escolha sim ou não';
  if (k === 'cartao' && W.temCartao && W.cards.some(c => !c.n)) return 'Dê um nome ao cartão';
  if (k === 'divida' && W.divida.tem === null) return 'Escolha uma opção';
  if (k === 'divida' && W.divida.tem && !(W.divida.parcela > 0)) return 'Coloque quanto paga por mês';
  if (k === 'objetivo' && !W.objetivo) return 'Escolha um objetivo';
  return '';
}
$('onb').addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return;
  readOnb();
  const d = el.dataset;
  if (d.nav) {
    if (d.nav === 'x') return closeOnb();
    if (d.nav === '-1') { step--; return drawOnb(); }
    const err = validOnb(); if (err) return toast(err);
    if (STEPS[step] === 'plano') return finishOnb();
    step++; return drawOnb();
  }
  if (d.o) { const [k, v] = d.o.split(':'); if (k === 'rendaTipo') W.rendaTipo = v; else if (k === 'divida') W.divida.tem = v === '1'; else W[k] = v === '1'; }
  if (d.bill) { const b = W.bills[d.bill] || (W.bills[d.bill] = { on: false, v: '', day: BILLS.find(x => x[0] === d.bill)[3] }); b.on = !b.on; }
  if (d.add === 'outra') W.outras.push({ n: '', v: '', day: 10 });
  if (d.add === 'card') W.cards.push({ n: '', close: 3, due: 10, lim: '' });
  if (d.orm) W.outras.splice(Number(d.orm), 1);
  if (d.crm) W.cards.splice(Number(d.crm), 1);
  if (d.g) W.objetivo = d.g;
  const y = $('onb').scrollTop; drawOnb(); $('onb').scrollTop = y;
});
$('onb').addEventListener('input', e => { if (e.target.matches('[data-bv],[data-ov],#o-dp')) { readOnb(); const h = $('onb').querySelector('.ob .hint b'); if (h && STEPS[step] === 'contas') h.textContent = brl(fixedSum() - (W.divida.tem ? num(W.divida.parcela) || 0 : 0)); } });
$('onb').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); $('onb').querySelector('[data-nav="1"]').click(); } });

function finishOnb() {
  const p = 'pessoal';
  // remove o que a personalização anterior criou (lançamentos ficam)
  const oldPaid = {}, oldSince = {}; S.bills.filter(b => b.p === p && b.src === 'onb').forEach(b => { oldPaid[b.key || b.n] = b.paid || {}; oldSince[b.key || b.n] = b.since; });
  const sinceOf = k => oldSince[k] || todayStr();
  S.bills = S.bills.filter(b => !(b.p === p && b.src === 'onb'));
  S.goals = S.goals.filter(g => !(g.p === p && g.src === 'onb' && !g.saved));
  BILLS.forEach(([k, n, c]) => { const b = W.bills[k]; if (b && b.on && b.v > 0) S.bills.push({ id: uid(), p, n, v: b.v, day: b.day, c, paid: oldPaid[k] || {}, since: sinceOf(k), src: 'onb', key: k }); });
  W.outras.forEach(o => S.bills.push({ id: uid(), p, n: o.n, v: o.v, day: o.day, c: 'Contas', paid: oldPaid[o.n] || {}, since: sinceOf(o.n), src: 'onb' }));
  if (W.divida.tem) S.bills.push({ id: uid(), p, n: 'Parcela da dívida', v: W.divida.parcela, day: W.divida.dia, c: 'Dívidas', paid: oldPaid.divida || {}, since: sinceOf('divida'), src: 'onb', key: 'divida' });
  if (W.rendaTipo !== 'variavel') S.bills.push({ id: uid(), p, t: 'in', n: 'Salário', v: W.renda, day: W.diaRenda, c: 'Salário', paid: oldPaid.salario || {}, since: sinceOf('salario'), src: 'onb', key: 'salario' });
  if (W.temCartao) {
    const keep = new Set();
    W.cards.forEach(c => { const ex = c.id && S.cards.find(x => x.id === c.id);
      if (ex) { Object.assign(ex, { n: c.n, close: c.close, due: c.due, lim: num(c.lim) || 0 }); keep.add(ex.id); }
      else { const id = uid(); S.cards.push({ id, p, n: c.n, close: c.close, due: c.due, lim: num(c.lim) || 0 }); keep.add(id); } });
    S.cards = S.cards.filter(c => c.p !== p || keep.has(c.id) || S.tx.some(t => t.card === c.id));
  }
  const g = num(W.guardar) || 0, alvo = num(W.alvo) || 0;
  if (W.objetivo && W.objetivo !== 'Só quero controlar' && alvo > 0 && !S.goals.some(x => x.p === p && x.n === W.objetivo)) {
    let until = ''; if (g > 0) until = addMonths(ym(todayStr()), Math.ceil(alvo / g)) + '-01';
    S.goals.push({ id: uid(), p, n: W.objetivo, target: alvo, saved: 0, until, src: 'onb' });
  }
  const livre = W.renda - fixedSum() - g;
  if (livre > 0) {
    const fixedBy = {}; S.bills.filter(b => b.p === p && b.t !== 'in').forEach(b => fixedBy[b.c] = (fixedBy[b.c] || 0) + b.v);
    const bud = {}; SPLIT.forEach(([c, pc]) => { const v = Math.round(livre * pc / 10) * 10 + (fixedBy[c] || 0); if (v > 0) bud[c] = v; });
    S.bud[p] = bud;
  }
  S.me = { nome: W.nome, rendaTipo: W.rendaTipo, renda: W.renda, diaRenda: W.diaRenda, empresa: !!W.empresa, temCartao: !!W.temCartao, divida: W.divida, objetivo: W.objetivo, alvo, guardar: g, outras: W.outras, em: todayStr() };
  save(); closeOnb(); setTab('home'); toast(`Tudo pronto, ${W.nome}! Seu plano está no Início.`);
}

/* abre a personalização na primeira vez */
if (!S.me) openOnb();
