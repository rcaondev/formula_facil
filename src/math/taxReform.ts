import type { Formula, FormulaInput } from '@/types/formula'
import { ensure, fmtMoney, fmtPercent, inp, rate, step, t, tm, tp } from './format'

/**
 * Reforma Tributária do Consumo (EC 132/2023, LC 214/2025): CBS e IBS.
 * Calculadoras educativas. As alíquotas padrão são as do ano-teste de 2026;
 * a partir de 2027 as alíquotas de referência são fixadas por resolução do Senado.
 */

const AVISO = 'Simulação educativa: não substitui a apuração oficial nem serve para emitir documento fiscal.'
const comAviso = (nota?: string) => (nota ? `${nota} ${AVISO}` : AVISO)

const money = (key: string, symbol: string, label: string, def: number, extra: Partial<FormulaInput> = {}) =>
  inp(key, symbol, label, 'currency', def, { min: 0, ...extra })

const HINT_2026 = 'Padrão: alíquota do ano-teste de 2026 (LC 214/2025).'
const aliqCBS = rate('cbs', 'CBS', 'Alíquota da CBS', 0.9, { min: 0, hint: HINT_2026 })
const aliqUF = rate('ibsUF', 'IBS_{UF}', 'Alíquota do IBS estadual', 0.05, { min: 0, hint: HINT_2026 })
const aliqMun = rate('ibsMun', 'IBS_{Mun}', 'Alíquota do IBS municipal', 0.05, { min: 0, hint: HINT_2026 })
const reducao = rate('red', 'p_{red}', 'Redução de alíquota', 0, {
  min: 0,
  hint: 'Ex.: 30% (profissões regulamentadas), 60% (saúde, educação), 100% (cesta básica).',
})

export const taxReformFormulas: Formula[] = [
  {
    id: 'rt-base',
    category: 'reforma-tributaria',
    name: 'Base de cálculo da CBS e do IBS',
    description: 'Valor da operação sobre o qual incidem a CBS e o IBS: o preço com os acréscimos cobrados do comprador, menos descontos e menos os tributos antigos que não entram na base durante a transição.',
    latex:
      '\\begin{aligned} BC = {} & V_{prod} + \\text{Frete} + \\text{Seguro} + \\text{Outras} \\\\ & - \\text{Desc} - \\text{Excl} + IS \\end{aligned}',
    inputs: [
      money('prod', 'V_{prod}', 'Valor do produto ou serviço', 1000),
      money('frete', '\\text{Frete}', 'Frete cobrado do comprador', 30),
      money('seguro', '\\text{Seg}', 'Seguro', 0),
      money('outras', '\\text{Outras}', 'Outras despesas acessórias', 0),
      money('desc', '\\text{Desc}', 'Descontos concedidos', 10),
      money('excl', '\\text{Excl}', 'Tributos atuais excluídos da base (ICMS, ISS, PIS/Cofins)', 180, {
        hint: 'Durante a transição, os tributos que serão extintos não entram na base da CBS e do IBS.',
      }),
      money('is', 'IS', 'Imposto Seletivo da operação', 0, { hint: 'Só para produtos sujeitos ao IS (ex.: bebidas, cigarros). O IS integra a base.' }),
    ],
    compute: ({ prod, frete, seguro, outras, desc, excl, is }) => {
      const bruto = prod + frete + seguro + outras
      const bc = bruto - desc - excl + is
      ensure(bc >= 0, 'As exclusões são maiores que o valor da operação: a base de cálculo ficaria negativa.')
      return {
        label: 'Base de cálculo', symbol: 'BC', value: bc, kind: 'currency',
        note: AVISO,
        steps: [
          step('Valor da operação', `${tm(prod)} + ${tm(frete)} + ${tm(seguro)} + ${tm(outras)} = ${tm(bruto)}`),
          step('Exclusões da base', `${tm(desc)} + ${tm(excl)} = ${tm(desc + excl)}`),
          step('Resultado', `BC = ${tm(bruto)} - ${tm(desc + excl)} + ${tm(is)} = ${tm(bc)}`),
        ],
        table: {
          columns: ['Componente', 'Efeito', 'Valor'],
          rows: [
            ['Valor do produto ou serviço', '+', fmtMoney(prod)],
            ['Frete', '+', fmtMoney(frete)],
            ['Seguro', '+', fmtMoney(seguro)],
            ['Outras despesas acessórias', '+', fmtMoney(outras)],
            ['Descontos', '−', fmtMoney(-desc)],
            ['Tributos atuais excluídos', '−', fmtMoney(-excl)],
            ['Imposto Seletivo', '+', fmtMoney(is)],
            ['Base de cálculo da CBS e do IBS', '=', fmtMoney(bc)],
          ],
          highlight: 7,
        },
      }
    },
  },
  {
    id: 'rt-aliq-efetiva',
    category: 'reforma-tributaria',
    name: 'Alíquota efetiva com redução',
    description: 'Alguns bens e serviços pagam só uma parte da alíquota cheia. A redução é um percentual que se aplica sobre a alíquota, não sobre o preço.',
    latex: 'a_{efet} = a \\times (1 - p_{red})',
    inputs: [
      rate('a', 'a', 'Alíquota nominal', 0.9, { min: 0, hint: HINT_2026 + ' Use a da CBS, a do IBS ou a soma das duas.' }),
      rate('red', 'p_{red}', 'Redução de alíquota', 60, { min: 0, hint: reducao.hint }),
    ],
    compute: ({ a, red }) => {
      ensure(red <= 1, 'A redução não pode passar de 100%.')
      const f = 1 - red
      const ef = a * f
      return {
        label: 'Alíquota efetiva', symbol: 'a_{efet}', value: ef, kind: 'percent',
        note: comAviso(red >= 1 ? 'Redução de 100%: alíquota zero (como na cesta básica nacional).' : undefined),
        steps: [
          step('Taxas na forma decimal', `a = ${tp(a)} = ${t(a, 8)}, \\quad p_{red} = ${tp(red)} = ${t(red, 6)}`),
          step('Fator de redução', `1 - ${t(red, 6)} = ${t(f, 6)}`),
          step('Resultado', `a_{efet} = ${t(a, 8)} \\times ${t(f, 6)} = ${t(ef, 8)} = ${tp(ef)}`),
        ],
      }
    },
  },
  {
    id: 'rt-item',
    category: 'reforma-tributaria',
    name: 'CBS e IBS de uma operação',
    description: 'Calcula a CBS (federal) e o IBS (estadual e municipal) sobre a base de cálculo, já aplicando a redução de alíquota, quando houver.',
    latex: '\\text{Tributo} = BC \\times a \\times (1 - p_{red})',
    inputs: [money('bc', 'BC', 'Base de cálculo', 840, { hint: 'Calcule em "Base de cálculo da CBS e do IBS".' }), aliqCBS, aliqUF, aliqMun, reducao],
    compute: ({ bc, cbs, ibsUF, ibsMun, red }) => {
      ensure(red <= 1, 'A redução não pode passar de 100%.')
      const f = 1 - red
      const vCBS = bc * cbs * f
      const vUF = bc * ibsUF * f
      const vMun = bc * ibsMun * f
      const total = vCBS + vUF + vMun
      const carga = bc > 0 ? total / bc : 0
      const xf = red > 0 ? ` \\times ${t(f, 6)}` : ''
      return {
        label: 'CBS + IBS da operação', symbol: '\\text{Total}', value: total, kind: 'currency',
        note: comAviso(`Carga sobre a base: ${fmtPercent(carga, 4)}. CBS ${fmtMoney(vCBS)}, IBS ${fmtMoney(vUF + vMun)}.`),
        steps: [
          ...(red > 0 ? [step('Fator de redução', `1 - ${t(red, 6)} = ${t(f, 6)}`)] : []),
          step('CBS', `${tm(bc)} \\times ${tp(cbs)}${xf} = ${tm(vCBS)}`),
          step('IBS estadual', `${tm(bc)} \\times ${tp(ibsUF)}${xf} = ${tm(vUF)}`),
          step('IBS municipal', `${tm(bc)} \\times ${tp(ibsMun)}${xf} = ${tm(vMun)}`),
          step('Resultado', `${tm(vCBS)} + ${tm(vUF)} + ${tm(vMun)} = ${tm(total)}`),
        ],
        table: {
          columns: ['Tributo', 'Alíquota nominal', 'Alíquota efetiva', 'Valor'],
          rows: [
            ['CBS', fmtPercent(cbs, 4), fmtPercent(cbs * f, 4), fmtMoney(vCBS)],
            ['IBS estadual', fmtPercent(ibsUF, 4), fmtPercent(ibsUF * f, 4), fmtMoney(vUF)],
            ['IBS municipal', fmtPercent(ibsMun, 4), fmtPercent(ibsMun * f, 4), fmtMoney(vMun)],
            ['Total', fmtPercent(cbs + ibsUF + ibsMun, 4), fmtPercent((cbs + ibsUF + ibsMun) * f, 4), fmtMoney(total)],
          ],
          highlight: 3,
        },
      }
    },
  },
  {
    id: 'rt-nao-cumulatividade',
    category: 'reforma-tributaria',
    name: 'Não cumulatividade: débito menos crédito',
    description: 'A empresa recolhe o imposto das suas vendas (débito) menos o imposto que já veio embutido nas suas compras (crédito). Na prática, paga só sobre o valor que agregou.',
    latex: '\\text{A pagar} = \\underbrace{V_{vendas} \\times a}_{\\text{débito}} - \\underbrace{V_{compras} \\times a}_{\\text{crédito}}',
    inputs: [
      money('vendas', 'V_{vendas}', 'Base das vendas do período', 100000),
      money('compras', 'V_{compras}', 'Base das compras com crédito', 60000, {
        hint: 'Compras de insumos, mercadorias e serviços usados na atividade, com o imposto pago pelo fornecedor.',
      }),
      rate('a', 'a', 'Alíquota (CBS + IBS)', 1, { min: 0, hint: 'Padrão: 0,9% de CBS + 0,1% de IBS, do ano-teste de 2026.' }),
    ],
    compute: ({ vendas, compras, a }) => {
      const deb = vendas * a
      const cred = compras * a
      const saldo = deb - cred
      const pagar = Math.max(saldo, 0)
      return {
        label: 'Imposto a recolher', symbol: '\\text{A pagar}', value: pagar, kind: 'currency',
        note: comAviso(
          saldo < 0
            ? `Os créditos superam os débitos: fica um saldo credor de ${fmtMoney(-saldo)} para os próximos períodos (ou ressarcimento).`
            : `É o mesmo que aplicar a alíquota só sobre o valor agregado de ${fmtMoney(vendas - compras)}.`,
        ),
        steps: [
          step('Débito nas vendas', `${tm(vendas)} \\times ${tp(a)} = ${tm(deb)}`),
          step('Crédito nas compras', `${tm(compras)} \\times ${tp(a)} = ${tm(cred)}`),
          step('Resultado', `${tm(deb)} - ${tm(cred)} = ${tm(saldo)}${saldo < 0 ? ' \\Rightarrow \\text{saldo credor}' : ''}`),
        ],
        table: {
          columns: ['Item', 'Base', 'Imposto'],
          rows: [
            ['Vendas (débito)', fmtMoney(vendas), fmtMoney(deb)],
            ['Compras (crédito)', fmtMoney(-compras), fmtMoney(-cred)],
            ['Valor agregado / saldo', fmtMoney(vendas - compras), fmtMoney(saldo)],
          ],
          highlight: 2,
        },
      }
    },
  },
  {
    id: 'rt-por-dentro',
    category: 'reforma-tributaria',
    name: 'Alíquota por fora × por dentro',
    description: 'CBS e IBS são cobrados "por fora": a alíquota incide sobre o preço sem o próprio tributo. Calcula quanto essa alíquota representa "por dentro", ou seja, como fatia do preço final.',
    latex: 'a_{dentro} = \\dfrac{a_{fora}}{1 + a_{fora}}',
    inputs: [
      money('v', 'V', 'Valor sem o tributo', 100, { min: 0, exclusiveMin: true }),
      rate('a', 'a_{fora}', 'Alíquota por fora', 25, { min: 0, hint: 'Valor ilustrativo: troque pela alíquota que quiser comparar.' }),
    ],
    compute: ({ v, a }) => {
      const imp = v * a
      const preco = v + imp
      const dentro = imp / preco
      return {
        label: 'Alíquota por dentro equivalente', symbol: 'a_{dentro}', value: dentro, kind: 'percent',
        note: comAviso(`Preço final de ${fmtMoney(preco)}, dos quais ${fmtMoney(imp)} são tributo: ${fmtPercent(dentro, 2)} do preço.`),
        steps: [
          step('Imposto na operação', `${tm(v)} \\times ${tp(a)} = ${tm(imp)}`),
          step('Preço com tributo', `${tm(v)} + ${tm(imp)} = ${tm(preco)}`),
          step('Resultado', `a_{dentro} = \\dfrac{${tm(imp)}}{${tm(preco)}} = ${t(dentro, 6)} = ${tp(dentro, 2)}`),
        ],
      }
    },
  },
]
