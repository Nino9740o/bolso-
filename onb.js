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


/* ---------- personalização por voz ---------- */
const ASK = {
  nome: 'Oi! Vamos montar o seu Bolso. Como você quer ser chamado?',
  renda: () => `${W.nome ? W.nome + ', como' : 'Como'} você ganha dinheiro? Diga se é salário fixo ou renda variável, quanto ganha por mês e o dia que cai.`,
  empresa: 'Você tem empresa ou MEI? Responda sim ou não.',
  contas: 'Quais contas você paga todo mês? Fale o nome, o valor e o dia. Por exemplo: aluguel 900 dia 5, luz 150, internet 100 dia 15. Quando terminar, diga continuar.',
  cartao: 'Você usa cartão de crédito? Se usar, diga o banco, o dia que fecha, o dia que vence e o limite.',
  divida: 'Tem alguma dívida ou empréstimo? Se tiver, diga quanto paga por mês e quanto deve no total.',
  objetivo: 'Qual o seu objetivo agora? Reserva de emergência, quitar dívidas, viagem, comprar algo ou investir? E quanto consegue guardar por mês?',
  plano: () => { const livre = (num(W.renda) || 0) - fixedSum() - (num(W.guardar) || 0); return livre >= 0 ? `Pronto! Sobram ${brl(livre)} por mês para o dia a dia. Diga começar para salvar o seu plano.` : `Atenção: suas contas passam da renda em ${brl(-livre)}. Diga voltar para ajustar, ou começar para salvar assim mesmo.`; }
};
const EX = {
  nome: '"Meu nome é Angelo"', renda: '"Salário fixo de 3.500, cai dia 5" ou "Sou autônomo, ganho uns 4 mil"', empresa: '"Sim, tenho MEI" ou "Não"',
  contas: '"Aluguel 900 dia 5, luz 150 dia 10, internet 100" — depois "continuar"', cartao: '"Nubank, fecha dia 3, vence dia 10, limite 2 mil" ou "Não uso"',
  divida: '"Pago 250 por mês, devo uns 3 mil" ou "Não tenho"', objetivo: '"Reserva de emergência, consigo guardar 300 por mês"', plano: '"Começar" ou "Voltar"'
};
const BKW = { aluguel: /aluguel/, cond: /condom[ií]nio/, luz: /\bluz\b|energia/, agua: /[áa]gua/, net: /internet|wi-?fi|\bnet\b/, cel: /celular|telefone|plano do cel/, gas: /\bg[áa]s\b/,
  carro: /presta[çc][ãa]o|financiamento|parcela do (carro|moto)|\bcarro\b|\bmoto\b/, seguro: /seguro/, saude: /plano de sa[úu]de|conv[êe]nio/, acad: /academia/, escola: /escola|faculdade|curso|mensalidade/, stream: /netflix|spotify|streaming|globoplay|disney|amazon prime|youtube/ };
const BANKS = ['nubank', 'inter', 'itaú', 'itau', 'bradesco', 'santander', 'caixa', 'c6', 'banco do brasil', 'mercado pago', 'picpay', 'next', 'neon', 'will', 'original', 'pan', 'sicoob', 'sicredi', 'pagbank', 'ourocard', 'riachuelo', 'renner', 'magalu', 'havan', 'porto'];
const YES = /\b(sim|tenho|tem|uso|possuo|claro|isso|tenho sim|uso sim)\b/, NO = /\b(n[ãa]o|nenhum|nenhuma|nada|n[ãa]o tenho|n[ãa]o uso)\b/;
const GO = /\b(continuar|continua|pr[óo]ximo|pr[óo]xima|seguir|avan[çc]ar|pode ir|pronto|s[óo] isso|t[áa] certo|isso mesmo|confirmo|come[çc]ar|salvar|ok|beleza)\b/;
function prep(s) {
  s = ' ' + s.toLowerCase().replace(/r\$\s*/g, '').replace(/quinto dia [úu]til/g, 'dia 5').replace(/primeiro dia/g, 'dia 1') + ' ';
  Object.entries(NUMW).forEach(([w, n]) => { if (w === 'um' || w === 'uma') s = s.replace(new RegExp(`dia ${w}(?=\\s)`, 'g'), `dia ${n}`); else s = s.replace(new RegExp(`(^|\\s)${w}(?=\\s)`, 'g'), `$1${n}`); });
  s = s.replace(/(\d+)\s+e\s+(\d+)(?=\s)/g, (m, a, b) => Number(a) >= 100 && Number(b) < Number(a) ? String(Number(a) + Number(b)) : m);
  s = s.replace(/(\d+(?:,\d+)?)\s*mil(?:\s*e\s*(\d{1,3}))?/g, (m, a, b) => String(Math.round(parseFloat(a.replace(',', '.')) * 1000) + (b ? Number(b) : 0)));
  s = s.replace(/(^|\s)mil(?:\s*e\s*(\d{1,3}))?(?=\s)/g, (m, p, b) => p + String(1000 + (b ? Number(b) : 0)));
  return s;
}
function nums(s) { // números com posição; marca os que são "dia X" ou parcelas
  const out = []; const re = /(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/g; let m;
  while ((m = re.exec(s))) { const before = s.slice(Math.max(0, m.index - 12), m.index);
    out.push({ v: parseFloat(m[1].replace(/\./g, '').replace(',', '.')), i: m.index, day: /dia\s*$|dias?\s+$/.test(before), x: /^\s*(x|vezes|meses|parcelas)/.test(s.slice(m.index + m[1].length)) }); }
  return out;
}
const money = s => nums(s).filter(n => !n.day && !n.x);
const dayOf = (s, re = /dia\s*(\d{1,2})/) => { const m = s.match(re); return m ? Math.max(1, Math.min(31, Number(m[1]))) : null; };
function segments(s, finders) { // divide a fala em pedaços, um por item encontrado
  const hits = []; finders.forEach(([k, re]) => { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(s))) hits.push({ k, i: m.index }); });
  hits.sort((a, b) => a.i - b.i); const seen = new Set();
  return hits.filter(h => !seen.has(h.k) && seen.add(h.k)).map((h, j, arr) => ({ k: h.k, t: s.slice(h.i, arr[j + 1] ? arr[j + 1].i : s.length) }));
}
const VP = {
  nome(s, raw) {
    let n = raw.replace(/^(oi|ol[áa])[,!]?\s*/i, '').replace(/^(meu nome [ée]|eu sou o|eu sou a|eu sou|sou o|sou a|me chama de|pode me chamar de|me chamo|aqui [ée] o|aqui [ée] a)\s+/i, '').replace(/[.!?]/g, '').trim();
    n = n.split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    if (!n) return; W.nome = n.slice(0, 30); return `Prazer, ${W.nome}!`;
  },
  renda(s) {
    if (/os dois|ambos|fixo e (um )?extra|e tamb[ée]m/.test(s)) W.rendaTipo = 'ambos';
    else if (/vari[áa]vel|aut[ôo]nomo|depende|comiss[ãa]o|freela|clientes?|vendas?|por conta|uber|bico/.test(s)) W.rendaTipo = 'variavel';
    else if (/fixo|sal[áa]rio|carteira|clt|registrad|aposentad|pens[ãa]o|bolsa/.test(s)) W.rendaTipo = 'fixo';
    const v = money(s).sort((a, b) => b.v - a.v)[0]; if (v) W.renda = v.v;
    const d = dayOf(s); if (d) W.diaRenda = d;
    if (!W.rendaTipo && W.renda) W.rendaTipo = 'fixo';
    if (!W.rendaTipo && !v) return;
    return `${W.rendaTipo === 'variavel' ? 'Renda variável' : W.rendaTipo === 'ambos' ? 'Fixo mais extra' : 'Salário fixo'}${W.renda ? ' de ' + brl(W.renda) : ''}${W.rendaTipo !== 'variavel' && d ? ', cai dia ' + d : ''}.`;
  },
  empresa(s) { if (/\bmei\b|empresa|cnpj/.test(s) && !NO.test(s) || YES.test(s) && !NO.test(s)) W.empresa = true; else if (NO.test(s)) W.empresa = false; else return; return W.empresa ? 'Certo, vou separar o perfil Empresa.' : 'Certo, só finanças pessoais.'; },
  contas(s) {
    const segs = segments(s, Object.entries(BKW)); const got = [];
    segs.forEach(({ k, t }) => { const b = W.bills[k] || (W.bills[k] = { on: true, v: '', day: BILLS.find(x => x[0] === k)[3] }); b.on = true;
      const v = money(t)[0]; if (v) b.v = v.v; const d = dayOf(t); if (d) b.day = d; got.push(BILLS.find(x => x[0] === k)[1].split(' (')[0] + (b.v ? ' ' + brl(b.v) : ' (sem valor)')); });
    if (!got.length) return /nenhuma|n[ãa]o (tenho|pago)/.test(s) ? 'Sem contas fixas.' : undefined;
    return 'Anotei: ' + got.join(', ') + '.';
  },
  cartao(s) {
    if (NO.test(s) && !/fecha|vence|limite/.test(s) && !BANKS.some(b => s.includes(b))) { W.temCartao = false; return 'Sem cartão.'; }
    const segs = segments(s, BANKS.map(b => [b, new RegExp(b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))]));
    if (!segs.length && /fecha|vence|limite|cart[ãa]o|sim|uso|tenho/.test(s)) segs.push({ k: 'cartão', t: s });
    if (!segs.length) return;
    W.temCartao = true; const nc = W.cards.filter(c => c.n);
    segs.forEach(({ k, t }) => { const name = k === 'itau' ? 'Itaú' : k.replace(/\b\w/g, c => c.toUpperCase());
      let c = nc.find(x => x.n.toLowerCase() === name.toLowerCase()); if (!c) { c = { n: name, close: 3, due: 10, lim: '' }; nc.push(c); }
      const cl = dayOf(t, /fecha(?:mento)?\s*(?:[ée]\s*)?(?:no\s*)?(?:dia\s*)?(\d{1,2})/); if (cl) c.close = cl;
      const du = dayOf(t, /vence(?:imento)?\s*(?:[ée]\s*)?(?:no\s*)?(?:dia\s*)?(\d{1,2})/); if (du) c.due = du;
      const lm = t.match(/limite\s*(?:[ée]\s*)?(?:de\s*)?([\d.,]+)/); if (lm) c.lim = parseFloat(lm[1].replace(/\./g, '').replace(',', '.')); });
    W.cards = nc.length ? nc : [{ n: '', close: 3, due: 10, lim: '' }];
    return 'Anotei: ' + nc.map(c => `${c.n}, fecha dia ${c.close}, vence dia ${c.due}${c.lim ? ', limite ' + brl(c.lim) : ''}`).join('; ') + '.';
  },
  divida(s) {
    if (NO.test(s) && !money(s).length) { W.divida.tem = false; return 'Sem dívidas. Ótimo!'; }
    const ms = money(s); if (!ms.length && !YES.test(s)) return; W.divida.tem = true;
    const pm = s.match(/(?:parcela|pago|por m[êe]s|mensal)[^\d]{0,20}([\d.,]+)|([\d.,]+)\s*(?:reais\s*)?(?:por m[êe]s|mensal|de parcela)/);
    const tm = s.match(/(?:devo|total|d[íi]vida de|ao todo|no total)[^\d]{0,20}([\d.,]+)|([\d.,]+)\s*(?:reais\s*)?(?:no total|ao todo)/);
    const pv = pm && parseFloat((pm[1] || pm[2]).replace(/\./g, '').replace(',', '.')), tv = tm && parseFloat((tm[1] || tm[2]).replace(/\./g, '').replace(',', '.'));
    if (pv) W.divida.parcela = pv; if (tv) W.divida.total = tv;
    if (!pv && !tv && ms.length) { const sorted = [...ms].sort((a, b) => a.v - b.v); W.divida.parcela = sorted[0].v; if (sorted.length > 1) W.divida.total = sorted[sorted.length - 1].v; }
    const d = dayOf(s); if (d) W.divida.dia = d;
    return `Dívida: parcela ${W.divida.parcela ? brl(W.divida.parcela) : '(sem valor)'}${W.divida.total ? ', total ' + brl(W.divida.total) : ''}.`;
  },
  objetivo(s) {
    const map = [[/reserva|emerg[êe]ncia|imprevisto/, 'Reserva de emergência'], [/quitar|pagar (as |minhas )?d[íi]vidas|sair das d[íi]vidas/, 'Quitar dívidas'], [/viag|viajar|f[ée]rias/, 'Viagem'], [/comprar|carro|moto|casa|celular|notebook/, 'Comprar algo'], [/investir|investimento|aplicar/, 'Investir'], [/s[óo] (quero )?controlar|organizar/, 'Só quero controlar']];
    const g = map.find(([re]) => re.test(s)); if (g) W.objetivo = g[1];
    const gm = s.match(/(?:guardar|guardo|poupar|separar|economizar)[^\d]{0,25}([\d.,]+)|([\d.,]+)\s*(?:reais\s*)?(?:por m[êe]s|todo m[êe]s|mensal)/);
    const gv = gm && parseFloat((gm[1] || gm[2]).replace(/\./g, '').replace(',', '.')); if (gv) W.guardar = gv;
    const am = s.match(/(?:juntar|chegar (?:a|em)|meta de|total de|custa|preciso de)[^\d]{0,20}([\d.,]+)/);
    const av = am && parseFloat(am[1].replace(/\./g, '').replace(',', '.')); if (av) W.alvo = av;
    if (!g && !gv && !av) return;
    return `${W.objetivo || 'Objetivo'}${W.alvo ? ', meta ' + brl(W.alvo) : ''}${gv ? ', guardar ' + brl(gv) + ' por mês' : ''}.`;
  },
  plano() { }
};
let vrec = null, vmode = false;
function sayOnb(text, then) {
  if (!('speechSynthesis' in window)) { then && then(); return; }
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; u.rate = 1.05; let done = false; const fin = () => { if (!done) { done = true; then && then(); } };
    u.onend = fin; u.onerror = fin; speechSynthesis.speak(u); setTimeout(fin, Math.min(20000, 1500 + text.length * 75)); } catch (e) { then && then(); }
}
function askStep(pre = '') { const a = ASK[STEPS[step]]; sayOnb((pre ? pre + ' ' : '') + (typeof a === 'function' ? a() : a), () => { if (vmode && !$('onb').hidden) listenOnb(); }); }
function setHeard(t, cls = '') { const h = $('vheard'); if (h) { h.textContent = t; h.className = 'vheard ' + cls; } }
function listenOnb() {
  if (!SR) { toast('Seu navegador não reconhece voz. Use o Chrome.'); return; }
  if (vrec) { vrec.stop(); return; }
  try { speechSynthesis.cancel(); } catch (e) { }
  vrec = new SR(); vrec.lang = 'pt-BR'; vrec.interimResults = false;
  $('vmic')?.classList.add('rec'); if (!$('vheard')?.textContent) setHeard('Ouvindo… pode falar.');
  vrec.onresult = e => handleOnbVoice(e.results[0][0].transcript);
  vrec.onerror = e => setHeard(e.error === 'not-allowed' ? 'Permita o microfone e toque no botão para falar.' : e.error === 'no-speech' ? 'Não ouvi nada. Toque no microfone e fale.' : 'Toque no microfone e fale de novo.', 'err');
  vrec.onend = () => { $('vmic')?.classList.remove('rec'); vrec = null; };
  try { vrec.start(); } catch (e) { vrec = null; $('vmic')?.classList.remove('rec'); }
}
function handleOnbVoice(raw) {
  readOnb(); const s = prep(raw), k = STEPS[step];
  if (/\b(digitar|teclado|escrever)\b/.test(s)) { vmode = false; drawOnb(); toast('Modo digitar'); return; }
  if (/^\s*(voltar|volta|anterior)\b/.test(s)) { if (step) { step--; drawOnb(); } return; }
  const pureGo = /^\s*(e\s+)?(pode\s+)?(continuar|continua|pr[óo]xim[oa]|pronto|come[çc]ar|salvar|ok|beleza|seguir|avan[çc]ar|s[óo] isso|isso mesmo|t[áa] certo|confirmo|isso|certo)[\s.!]*$/.test(s);
  const msg = pureGo ? undefined : VP[k](s, raw);
  const go = GO.test(s) && (!msg || /^\s*(continuar|pr[óo]ximo|pronto|come[çc]ar|salvar|ok|s[óo] isso|pode)/.test(s) || k === 'plano');
  if (go) { const err = validOnb(); if (err) { drawOnb(); setHeard(`Ouvi: "${raw}". ${err}.`, 'err'); sayOnb(err + '.', () => vmode && listenOnb()); return; }
    if (k === 'plano') return finishOnb(); step++; drawOnb(); return; }
  drawOnb();
  if (!msg) { setHeard(`Ouvi: "${raw}", mas não entendi. Tente: ${EX[k]}`, 'err'); sayOnb('Não entendi. Pode repetir?', () => vmode && listenOnb()); return; }
  if (k === 'empresa' || (k === 'cartao' && W.temCartao === false) || (k === 'divida' && W.divida.tem === false)) { lastMsg = msg; step++; drawOnb(true); setHeard(`Ouvi: "${raw}" — ${msg}`, 'ok'); return; }
  setHeard(`Ouvi: "${raw}" — ${msg}`, 'ok');
  const err = validOnb();
  sayOnb(msg + (err ? ' ' + err + '.' : k === 'contas' ? ' Fale mais contas ou diga continuar.' : ' Se estiver certo, diga continuar.'), () => vmode && listenOnb());
}
/* liga os controles de voz em cada tela */
const _drawOnb = drawOnb;
drawOnb = function (quiet) {
  try { vrec && vrec.abort(); } catch (e) { } vrec = null;
  _drawOnb();
  const k = STEPS[step], ob = $('onb').querySelector('.ob');
  const box = document.createElement('div'); box.className = 'vbox';
  box.innerHTML = step === 0 && !vmode && !W.modoEscolhido
    ? `<p class="vq">Como prefere configurar?</p><div class="vmodes"><button class="opt" data-vm="1"><span><b>Falar</b><small>Eu pergunto em voz alta e você responde</small></span></button><button class="opt" data-vm="0"><span><b>Digitar</b><small>Preencher os campos com o teclado</small></span></button></div>`
    : `<div class="vrow"><button class="vmic ${vmode ? 'big' : ''}" id="vmic" aria-label="Responder falando"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
      <div class="vtxt"><b>${vmode ? 'Responda falando' : 'Prefere falar?'}</b><small>Ex.: ${esc(EX[k])}</small></div>${vmode ? '<button class="link" data-vm="0">Digitar</button>' : ''}</div><div class="vheard" id="vheard"></div>`;
  ob.prepend(box);
  if (vmode) askStep(quiet === true ? lastMsg : '');
};
let lastMsg = '';
$('onb').addEventListener('click', e => {
  const vm = e.target.closest('[data-vm]'); if (vm) { e.stopPropagation(); W.modoEscolhido = true; vmode = vm.dataset.vm === '1'; try { speechSynthesis.cancel(); } catch (x) { } drawOnb(); if (!vmode) setTimeout(() => $('o-nome')?.focus(), 50); return; }
  if (e.target.closest('#vmic')) { e.stopPropagation(); if (!vmode) { vmode = true; W.modoEscolhido = true; drawOnb(); } else listenOnb(); }
}, true);
const _closeOnb = closeOnb; closeOnb = function () { vmode = false; try { vrec && vrec.abort(); speechSynthesis.cancel(); } catch (e) { } _closeOnb(); };
window.__bolso.onb = { prep, VP: (k, t) => { const r = VP[k](prep(t), t); return { r, W: JSON.parse(JSON.stringify(W)) }; }, reset: () => { openOnb(); } };

/* abre a personalização na primeira vez */
if (!S.me) openOnb();
