import type { Formula, FormulaInput } from '@/types/formula'
import { ensure, fmtMoney, fmtNumber, fmtPercent, inp, rate, rateStep, step, t, tm, tp } from './format'

const positive = { min: 0, exclusiveMin: true }
const money = (key: string, symbol: string, label: string, def: number, extra: Partial<FormulaInput> = {}) =>
  inp(key, symbol, label, 'currency', def, { min: 0, ...extra })

const diasAno = inp('dias', 'd', 'Dias do período', 'integer', 365, {
  min: 1,
  hint: 'Use 365 para o ano civil ou 360 para o ano comercial.',
})
const prazo = (key: string, symbol: string, label: string, def: number) =>
  inp(key, symbol, label, 'number', def, { min: 0, hint: 'Em dias.' })

const PC = money('PC', 'PC', 'Passivo circulante', 150000, positive)
const AC = money('AC', 'AC', 'Ativo circulante', 300000)
const RL = money('RL', 'RL', 'Receita líquida', 425000, positive)
const LL = inp('LL', 'LL', 'Lucro líquido', 'currency', 46200, { hint: 'Use valor negativo em caso de prejuízo.' })

/** Índice de liquidez: quantos reais de ativo para cada R$ 1 de dívida. */
const liquidezNota = (x: number) =>
  `Para cada R$ 1,00 de dívida, a empresa tem R$ ${fmtNumber(x, 2)} em ativos. ` +
  (x >= 1 ? 'Índice acima de 1: os ativos considerados cobrem as dívidas.' : 'Índice abaixo de 1: os ativos considerados não cobrem as dívidas.')

/** Prazo médio genérico: (saldo médio ÷ fluxo do período) × dias. */
function prazoMedio(
  o: {
    simbolo: string
    saldo: number
    saldoTex: string
    fluxo: number
    fluxoTex: string
    dias: number
    proporcao: string
    giroNota: (giro: string) => string
  },
  label: string,
) {
  const r = o.saldo / o.fluxo
  const v = r * o.dias
  const giro = o.fluxo / o.saldo
  return {
    label, symbol: o.simbolo, value: v, kind: 'days' as const,
    note: o.saldo > 0 ? o.giroNota(fmtNumber(giro, 2)) : undefined,
    steps: [
      step(o.proporcao, `\\dfrac{${o.saldoTex}}{${o.fluxoTex}} = \\dfrac{${tm(o.saldo)}}{${tm(o.fluxo)}} = ${t(r, 6)}`),
      step('Resultado', `${o.simbolo} = ${t(r, 6)} \\times ${o.dias} = ${t(v, 2)} \\text{ dias}`),
    ],
  }
}

/** Margens sobre a receita líquida (bruta, operacional, líquida). */
function margem(id: string, name: string, sym: string, numSym: string, numLabel: string, def: number, description: string): Formula {
  return {
    id,
    category: 'analise-balancos',
    name: `${name} (${sym})`,
    description,
    latex: `${sym} = \\dfrac{\\text{${numLabel}}}{\\text{Receita líquida}}`,
    inputs: [inp('num', numSym, numLabel, 'currency', def, { hint: 'Use valor negativo em caso de prejuízo.' }), RL],
    compute: ({ num, RL }) => {
      const x = num / RL
      return {
        label: name, symbol: sym, value: x, kind: 'percent',
        note: `De cada R$ 100 de receita líquida, sobram R$ ${fmtNumber(x * 100, 2)} como ${numLabel.toLowerCase()}.`,
        steps: [
          step('Substituindo os valores', `${sym} = \\dfrac{${tm(num)}}{${tm(RL)}}`),
          step('Resultado', `${sym} = ${t(x, 6)} = ${tp(x, 2)}`),
        ],
      }
    },
  }
}

export const balanceSheetFormulas: Formula[] = [
  {
    id: 'bal-av',
    category: 'analise-balancos',
    name: 'Análise vertical (AV)',
    description: 'Quanto uma conta ou grupo representa do total do ativo, em percentual.',
    latex: 'AV(\\%) = \\dfrac{\\text{Conta ou grupo}}{\\text{Total do Ativo}} \\times 100',
    inputs: [
      money('conta', '\\text{Conta}', 'Valor da conta ou grupo', 120000),
      money('ativo', 'AT', 'Total do ativo', 800000, positive),
    ],
    compute: ({ conta, ativo }) => {
      const r = conta / ativo
      return {
        label: 'Participação no ativo', symbol: 'AV', value: r, kind: 'percent',
        steps: [
          step('Participação no total', `\\dfrac{${tm(conta)}}{${tm(ativo)}} = ${t(r, 6)}`),
          step('Resultado', `AV = ${t(r, 6)} \\times 100 = ${tp(r, 2)}`),
        ],
      }
    },
  },
  {
    id: 'bal-ah',
    category: 'analise-balancos',
    name: 'Análise horizontal (AH)',
    description: 'Quanto uma conta cresceu ou caiu de um período para outro, tomando um ano como base.',
    latex: 'AH(\\%) = \\left(\\dfrac{\\text{Valor do ano}}{\\text{Valor do ano-base}} - 1\\right) \\times 100',
    inputs: [
      inp('atual', 'V_t', 'Valor no ano analisado', 'currency', 500000),
      inp('base', 'V_0', 'Valor no ano-base', 'currency', 420000, { min: 0, exclusiveMin: true }),
    ],
    compute: ({ atual, base }) => {
      const idx = atual / base
      const v = idx - 1
      return {
        label: 'Variação no período', symbol: 'AH', value: v, kind: 'percent',
        note: `Número-índice: ${fmtNumber(idx * 100, 2)} (ano-base = 100).`,
        steps: [
          step('Número-índice', `\\dfrac{${tm(atual)}}{${tm(base)}} = ${t(idx, 6)}`),
          step('Resultado', `AH = (${t(idx, 6)} - 1) \\times 100 = ${tp(v, 2)}`),
        ],
      }
    },
  },
  {
    id: 'bal-pmre',
    category: 'analise-balancos',
    name: 'Prazo médio de renovação de estoques (PMRE)',
    description: 'Quantos dias, em média, o estoque fica parado na empresa até ser vendido.',
    latex: 'PMRE = \\dfrac{\\text{Estoque médio}}{\\text{Custo das vendas}} \\times 365',
    inputs: [
      money('estoque', '\\bar{E}', 'Estoque médio', 35000, { hint: 'Média entre o estoque inicial e o final: (inicial + final) ÷ 2.' }),
      money('cmv', 'CMV', 'Custo das vendas', 255000, positive),
      diasAno,
    ],
    compute: ({ estoque, cmv, dias }) =>
      prazoMedio(
        {
          simbolo: 'PMRE', saldo: estoque, saldoTex: '\\bar{E}', fluxo: cmv, fluxoTex: 'CMV', dias,
          proporcao: 'Estoque sobre custo das vendas',
          giroNota: (g) => `O estoque gira ${g} vezes no período (custo das vendas ÷ estoque médio).`,
        },
        'Prazo médio de estocagem',
      ),
  },
  {
    id: 'bal-pmrv',
    category: 'analise-balancos',
    name: 'Prazo médio de recebimento de vendas (PMRV)',
    description: 'Quantos dias, em média, a empresa espera para receber o que vendeu a prazo.',
    latex: 'PMRV = \\dfrac{\\text{Duplicatas a receber médias}}{\\text{Receita bruta}} \\times 365',
    inputs: [
      money('dup', '\\bar{DR}', 'Duplicatas a receber (média)', 60000, { hint: 'Média entre o saldo inicial e o final de clientes.' }),
      money('rb', 'RB', 'Receita bruta de vendas', 500000, positive),
      diasAno,
    ],
    compute: ({ dup, rb, dias }) =>
      prazoMedio(
        {
          simbolo: 'PMRV', saldo: dup, saldoTex: '\\bar{DR}', fluxo: rb, fluxoTex: 'RB', dias,
          proporcao: 'Duplicatas sobre receita bruta',
          giroNota: (g) => `As contas a receber giram ${g} vezes no período.`,
        },
        'Prazo médio de recebimento',
      ),
  },
  {
    id: 'bal-pmpc',
    category: 'analise-balancos',
    name: 'Prazo médio de pagamento de compras (PMPC)',
    description: 'Quantos dias, em média, a empresa leva para pagar os fornecedores.',
    latex: 'PMPC = \\dfrac{\\text{Fornecedores médio}}{\\text{Compras}} \\times 365',
    inputs: [
      money('forn', '\\bar{F}', 'Fornecedores (média)', 40000, { hint: 'Média entre o saldo inicial e o final de fornecedores.' }),
      money('compras', 'C', 'Compras do período', 260000, positive),
      diasAno,
    ],
    compute: ({ forn, compras, dias }) =>
      prazoMedio(
        {
          simbolo: 'PMPC', saldo: forn, saldoTex: '\\bar{F}', fluxo: compras, fluxoTex: 'C', dias,
          proporcao: 'Fornecedores sobre compras',
          giroNota: (g) => `A conta de fornecedores gira ${g} vezes no período.`,
        },
        'Prazo médio de pagamento',
      ),
  },
  {
    id: 'bal-co',
    category: 'analise-balancos',
    name: 'Ciclo operacional (CO)',
    description: 'Tempo total entre a compra da mercadoria e o recebimento da venda: estocagem mais recebimento.',
    latex: 'CO = PMRE + PMRV',
    inputs: [prazo('pmre', 'PMRE', 'Prazo médio de renovação de estoques', 50), prazo('pmrv', 'PMRV', 'Prazo médio de recebimento de vendas', 44)],
    compute: ({ pmre, pmrv }) => {
      const co = pmre + pmrv
      return {
        label: 'Ciclo operacional', symbol: 'CO', value: co, kind: 'days',
        steps: [
          step('Substituindo os valores', `CO = ${t(pmre, 2)} + ${t(pmrv, 2)}`),
          step('Resultado', `CO = ${t(co, 2)} \\text{ dias}`),
        ],
      }
    },
  },
  {
    id: 'bal-cf',
    category: 'analise-balancos',
    name: 'Ciclo financeiro (CF)',
    description: 'Dias entre o pagamento ao fornecedor e o recebimento do cliente: o período que a empresa precisa financiar com recursos próprios ou de terceiros.',
    latex: 'CF = PMRE + PMRV - PMPC',
    inputs: [
      prazo('pmre', 'PMRE', 'Prazo médio de renovação de estoques', 50),
      prazo('pmrv', 'PMRV', 'Prazo médio de recebimento de vendas', 44),
      prazo('pmpc', 'PMPC', 'Prazo médio de pagamento de compras', 56),
    ],
    compute: ({ pmre, pmrv, pmpc }) => {
      const co = pmre + pmrv
      const cf = co - pmpc
      return {
        label: 'Ciclo financeiro', symbol: 'CF', value: cf, kind: 'days',
        note:
          cf > 0
            ? `Durante ${fmtNumber(cf, 2)} dias a empresa já pagou o fornecedor e ainda não recebeu do cliente: esse intervalo precisa ser financiado (capital de giro).`
            : 'Ciclo financeiro zero ou negativo: os fornecedores financiam todo o ciclo operacional.',
        steps: [
          step('Ciclo operacional', `CO = ${t(pmre, 2)} + ${t(pmrv, 2)} = ${t(co, 2)}`),
          step('Resultado', `CF = ${t(co, 2)} - ${t(pmpc, 2)} = ${t(cf, 2)} \\text{ dias}`),
        ],
        table: {
          columns: ['Etapa', 'Dias', 'Acumulado'],
          rows: [
            ['Compra da mercadoria', '0', '0'],
            ['Estocagem (PMRE)', fmtNumber(pmre, 2), fmtNumber(pmre, 2)],
            ['Recebimento das vendas (PMRV)', fmtNumber(pmrv, 2), fmtNumber(co, 2)],
            ['Pagamento ao fornecedor (PMPC)', fmtNumber(pmpc, 2), `dia ${fmtNumber(pmpc, 2)}`],
            ['Ciclo financeiro (CO − PMPC)', fmtNumber(cf, 2), '—'],
          ],
          highlight: 4,
        },
      }
    },
  },
  {
    id: 'bal-ce',
    category: 'analise-balancos',
    name: 'Composição das exigibilidades (CE)',
    description: 'Quanto das dívidas totais vence no curto prazo (passivo circulante).',
    latex: 'CE = \\dfrac{PC}{PC + PNC}',
    inputs: [PC, money('PNC', 'PNC', 'Passivo não circulante', 250000)],
    compute: ({ PC, PNC }) => {
      const total = PC + PNC
      const ce = PC / total
      return {
        label: 'Composição das exigibilidades', symbol: 'CE', value: ce, kind: 'percent',
        note: `${fmtPercent(ce, 2)} das dívidas vencem em até 12 meses. Quanto maior, mais pressão sobre o caixa no curto prazo.`,
        steps: [
          step('Passivo total (exigível)', `PC + PNC = ${tm(PC)} + ${tm(PNC)} = ${tm(total)}`),
          step('Resultado', `CE = \\dfrac{${tm(PC)}}{${tm(total)}} = ${t(ce, 6)} = ${tp(ce, 2)}`),
        ],
      }
    },
  },
  {
    id: 'bal-dre',
    category: 'analise-balancos',
    name: 'Demonstração do resultado (DRE)',
    description: 'Parte da receita bruta e desconta, em cascata, deduções, custos, despesas, resultado financeiro e tributos sobre o lucro até chegar ao lucro líquido.',
    latex:
      '\\begin{aligned} RL &= RB - \\text{Ded} \\\\ LB &= RL - CMV \\\\ RO &= LB - DO \\\\ LAIR &= RO \\pm RF \\\\ LL &= LAIR - \\text{IR} \\end{aligned}',
    inputs: [
      money('rb', 'RB', 'Receita bruta', 500000),
      money('ded', '\\text{Ded}', 'Deduções (impostos sobre vendas, devoluções, abatimentos)', 75000),
      money('cmv', 'CMV', 'Custo das mercadorias / serviços vendidos', 255000),
      money('dop', 'DO', 'Despesas operacionais (vendas, administrativas)', 90000),
      inp('rf', 'RF', 'Resultado financeiro', 'currency', -10000, {
        hint: 'Receitas menos despesas financeiras. Use valor negativo quando as despesas forem maiores.',
      }),
      rate('ir', '\\text{IR}', 'Alíquota de IR e CSLL', 34, {
        min: 0,
        hint: '34% = 15% de IR + 10% de adicional + 9% de CSLL (lucro real, simplificado).',
      }),
    ],
    compute: ({ rb, ded, cmv, dop, rf, ir }) => {
      ensure(ir < 1, 'A alíquota de IR e CSLL precisa ser menor que 100%.')
      const rl = rb - ded
      const lb = rl - cmv
      const ro = lb - dop
      const lair = ro + rf
      const prov = lair > 0 ? lair * ir : 0
      const ll = lair - prov
      const pct = (x: number) => (rl !== 0 ? fmtPercent(x / rl, 2) : '—')
      const sinal = rf < 0 ? '-' : '+'
      return {
        label: 'Lucro líquido do exercício', symbol: 'LL', value: ll, kind: 'currency',
        note:
          ll >= 0
            ? `Margem líquida de ${pct(ll)} sobre a receita líquida.`
            : 'Prejuízo no exercício: sem lucro tributável, não há provisão de IR e CSLL.',
        steps: [
          step('Receita líquida', `RL = ${tm(rb)} - ${tm(ded)} = ${tm(rl)}`),
          step('Lucro bruto', `LB = ${tm(rl)} - ${tm(cmv)} = ${tm(lb)}`),
          step('Resultado operacional', `RO = ${tm(lb)} - ${tm(dop)} = ${tm(ro)}`),
          step('Lucro antes do IR e CSLL', `LAIR = ${tm(ro)} ${sinal} ${tm(Math.abs(rf))} = ${tm(lair)}`),
          ...(lair > 0 ? [rateStep('\\text{IR}', ir)] : []),
          step(
            'Provisão de IR e CSLL',
            lair > 0 ? `${tm(lair)} \\times ${t(ir, 6)} = ${tm(prov)}` : `LAIR \\le 0 \\Rightarrow \\text{provisão} = 0`,
          ),
          step('Resultado', `LL = ${tm(lair)} - ${tm(prov)} = ${tm(ll)}`),
        ],
        table: {
          columns: ['Linha da DRE', 'Valor', '% da receita líquida'],
          rows: [
            ['Receita bruta', fmtMoney(rb), pct(rb)],
            ['(−) Deduções', fmtMoney(-ded), pct(-ded)],
            ['(=) Receita líquida', fmtMoney(rl), pct(rl)],
            ['(−) Custo das vendas', fmtMoney(-cmv), pct(-cmv)],
            ['(=) Lucro bruto', fmtMoney(lb), pct(lb)],
            ['(−) Despesas operacionais', fmtMoney(-dop), pct(-dop)],
            ['(=) Resultado operacional', fmtMoney(ro), pct(ro)],
            ['(±) Resultado financeiro', fmtMoney(rf), pct(rf)],
            ['(=) Lucro antes do IR e CSLL', fmtMoney(lair), pct(lair)],
            ['(−) Provisão de IR e CSLL', fmtMoney(-prov), pct(-prov)],
            ['(=) Lucro líquido', fmtMoney(ll), pct(ll)],
          ],
          highlight: 10,
        },
      }
    },
  },
  {
    id: 'bal-eg',
    category: 'analise-balancos',
    name: 'Endividamento geral (EG)',
    description: 'Parcela do capital total da empresa que vem de terceiros (dívidas).',
    latex: 'EG = \\dfrac{\\text{Passivo}}{\\text{Passivo} + PL}',
    inputs: [
      money('passivo', 'P', 'Passivo exigível (PC + PNC)', 400000),
      inp('pl', 'PL', 'Patrimônio líquido', 'currency', 400000),
    ],
    compute: ({ passivo, pl }) => {
      const total = passivo + pl
      ensure(total > 0, 'Passivo + PL precisa ser maior que zero.')
      const eg = passivo / total
      return {
        label: 'Endividamento geral', symbol: 'EG', value: eg, kind: 'percent',
        note:
          pl < 0
            ? 'PL negativo (passivo a descoberto): as dívidas superam todo o ativo.'
            : `${fmtPercent(eg, 2)} dos recursos vêm de terceiros e ${fmtPercent(1 - eg, 2)} dos sócios.`,
        steps: [
          step('Capital total', `\\text{Passivo} + PL = ${tm(passivo)} + ${tm(pl)} = ${tm(total)}`),
          step('Resultado', `EG = \\dfrac{${tm(passivo)}}{${tm(total)}} = ${t(eg, 6)} = ${tp(eg, 2)}`),
        ],
      }
    },
  },
  {
    id: 'bal-ili',
    category: 'analise-balancos',
    name: 'Índice de liquidez imediata (ILI)',
    description: 'Quanto a empresa tem em caixa e equivalentes para cada R$ 1 de dívida de curto prazo.',
    latex: 'ILI = \\dfrac{\\text{Disponibilidades}}{PC}',
    inputs: [money('disp', 'D', 'Disponibilidades (caixa, bancos, aplicações de liquidez imediata)', 45000), PC],
    compute: ({ disp, PC }) => {
      const ili = disp / PC
      return {
        label: 'Liquidez imediata', symbol: 'ILI', value: ili, kind: 'number',
        note: `Para cada R$ 1,00 de dívida de curto prazo, há R$ ${fmtNumber(ili, 2)} disponíveis imediatamente.`,
        steps: [
          step('Substituindo os valores', `ILI = \\dfrac{${tm(disp)}}{${tm(PC)}}`),
          step('Resultado', `ILI = ${t(ili, 4)}`),
        ],
      }
    },
  },
  {
    id: 'bal-lc',
    category: 'analise-balancos',
    name: 'Liquidez corrente (LC)',
    description: 'Quanto a empresa tem de ativos de curto prazo para cada R$ 1 de dívida de curto prazo.',
    latex: 'LC = \\dfrac{AC}{PC}',
    inputs: [AC, PC],
    compute: ({ AC, PC }) => {
      const x = AC / PC
      return {
        label: 'Liquidez corrente', symbol: 'LC', value: x, kind: 'number',
        note: liquidezNota(x),
        steps: [
          step('Substituindo os valores', `LC = \\dfrac{${tm(AC)}}{${tm(PC)}}`),
          step('Resultado', `LC = ${t(x, 4)}`),
        ],
      }
    },
  },
  {
    id: 'bal-ls',
    category: 'analise-balancos',
    name: 'Liquidez seca (LS)',
    description: 'Como a liquidez corrente, mas sem contar os estoques, que ainda precisam ser vendidos para virar dinheiro.',
    latex: 'LS = \\dfrac{AC - \\text{Estoques}}{PC}',
    inputs: [AC, money('est', 'E', 'Estoques', 120000), PC],
    compute: ({ AC, est, PC }) => {
      ensure(est <= AC, 'Os estoques fazem parte do ativo circulante: não podem ser maiores que ele.')
      const sem = AC - est
      const x = sem / PC
      return {
        label: 'Liquidez seca', symbol: 'LS', value: x, kind: 'number',
        note: liquidezNota(x),
        steps: [
          step('Ativo circulante sem estoques', `${tm(AC)} - ${tm(est)} = ${tm(sem)}`),
          step('Resultado', `LS = \\dfrac{${tm(sem)}}{${tm(PC)}} = ${t(x, 4)}`),
        ],
      }
    },
  },
  {
    id: 'bal-lg',
    category: 'analise-balancos',
    name: 'Liquidez geral (LG)',
    description: 'Capacidade de pagar todas as dívidas, de curto e longo prazo, com o ativo circulante e o realizável a longo prazo.',
    latex: 'LG = \\dfrac{AC + RLP}{PC + PNC}',
    inputs: [AC, money('RLP', 'RLP', 'Realizável a longo prazo', 50000), PC, money('PNC', 'PNC', 'Passivo não circulante', 250000)],
    compute: ({ AC, RLP, PC, PNC }) => {
      const ativos = AC + RLP
      const dividas = PC + PNC
      const x = ativos / dividas
      return {
        label: 'Liquidez geral', symbol: 'LG', value: x, kind: 'number',
        note: liquidezNota(x),
        steps: [
          step('Ativos realizáveis', `AC + RLP = ${tm(AC)} + ${tm(RLP)} = ${tm(ativos)}`),
          step('Passivo total (exigível)', `PC + PNC = ${tm(PC)} + ${tm(PNC)} = ${tm(dividas)}`),
          step('Resultado', `LG = \\dfrac{${tm(ativos)}}{${tm(dividas)}} = ${t(x, 4)}`),
        ],
      }
    },
  },
  margem('bal-mb', 'Margem bruta', 'MB', 'LB', 'Lucro bruto', 170000,
    'Quanto sobra de cada R$ 1 de receita líquida depois de pagar o custo do que foi vendido.'),
  margem('bal-mo', 'Margem operacional', 'MO', 'RO', 'Resultado operacional', 80000,
    'Quanto sobra de cada R$ 1 de receita líquida depois dos custos e das despesas da operação.'),
  margem('bal-ml', 'Margem líquida', 'ML', 'LL', 'Lucro líquido', 46200,
    'Quanto sobra de cada R$ 1 de receita líquida como lucro final, depois de juros e tributos.'),
  {
    id: 'bal-roa',
    category: 'analise-balancos',
    name: 'Retorno sobre o ativo (ROA)',
    description: 'Quanto de lucro a empresa gera com tudo o que tem investido em ativos.',
    latex: 'ROA = \\dfrac{\\text{Lucro líquido}}{\\text{Ativo total}}',
    inputs: [LL, money('AT', 'AT', 'Ativo total', 800000, positive)],
    compute: ({ LL, AT }) => {
      const x = LL / AT
      return {
        label: 'Retorno sobre o ativo', symbol: 'ROA', value: x, kind: 'percent',
        note: `Cada R$ 100 de ativos geraram R$ ${fmtNumber(x * 100, 2)} de lucro no período.`,
        steps: [
          step('Substituindo os valores', `ROA = \\dfrac{${tm(LL)}}{${tm(AT)}}`),
          step('Resultado', `ROA = ${t(x, 6)} = ${tp(x, 2)}`),
        ],
      }
    },
  },
  {
    id: 'bal-roe',
    category: 'analise-balancos',
    name: 'Retorno sobre o patrimônio líquido (ROE)',
    description: 'Quanto de lucro a empresa gera sobre o capital investido pelos sócios.',
    latex: 'ROE = \\dfrac{\\text{Lucro líquido}}{PL}',
    inputs: [LL, money('PL', 'PL', 'Patrimônio líquido', 400000, positive)],
    compute: ({ LL, PL }) => {
      const x = LL / PL
      return {
        label: 'Retorno sobre o patrimônio líquido', symbol: 'ROE', value: x, kind: 'percent',
        note: `Cada R$ 100 dos sócios renderam R$ ${fmtNumber(x * 100, 2)} de lucro no período. Compare com o que renderiam em outra aplicação.`,
        steps: [
          step('Substituindo os valores', `ROE = \\dfrac{${tm(LL)}}{${tm(PL)}}`),
          step('Resultado', `ROE = ${t(x, 6)} = ${tp(x, 2)}`),
        ],
      }
    },
  },
]
