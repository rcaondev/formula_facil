# formulafácil

Calculadoras de **Matemática Financeira**, **Análise de Balanços** e **Reforma Tributária** com passo a passo. Você escolhe a fórmula na barra lateral, informa os parâmetros e vê o resultado, o desenvolvimento da conta passo a passo e, quando faz sentido, uma tabela e um gráfico.

🔗 **No ar:** https://formula-facil-wine.vercel.app

---

## 👨‍💻 Autoria e Propriedade Intelectual
* **Autor:** Rodrigo Caon ([rodrigocaon.com.br](https://rodrigocaon.com.br))
* **Propriedade Intelectual:** Todos os direitos de código, arquitetura, design e regras de negócio pertencem exclusivamente ao autor Rodrigo Caon.

---

## 📚 Conteúdo (77 fórmulas)

| Categoria | Fórmulas |
|---|---|
| Juros Simples | 5 |
| Descontos Simples | 5 |
| Juros Compostos | 6 |
| Descontos Compostos | 4 |
| Conversão de Taxas | 5 |
| Séries Uniformes | 10 |
| Sistemas de Amortização | 7 |
| Análise de Investimentos | 6 |
| Inflação e Depreciação | 5 |
| Análise de Balanços | 19 |
| Reforma Tributária (CBS e IBS, simulação educativa) | 5 |

A lista completa, com as expressões, está em [`formulas.md`](formulas.md).

Cada fórmula traz:
* **Conceito** ("Entenda o conceito"): a ideia, quando usar e um exemplo;
* **Passo a passo guiado**, com uma explicação em linguagem simples para cada etapa;
* **Tabela e gráfico** quando há evolução no tempo (amortização, fluxos de caixa, depreciação, DRE).

---

## 🛠️ Tech Stack
* **Framework:** Vue.js 3 (Composition API com `<script setup>`)
* **Linguagem:** TypeScript
* **Estilização:** Tailwind CSS 4
* **Fórmulas:** KaTeX
* **Build Tool:** Vite
* **Deploy:** Vercel (cada push na `main` publica automaticamente)

---

## ▶️ Rodando localmente

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run build    # checagem de tipos + build de produção em dist/
```

---

## 📐 Estrutura

```text
src/
├── assets/main.css              # tema (branco + azul), estilos globais
├── components/
│   ├── Layout/                  # Header, Sidebar
│   ├── Calculator/              # FormulaSelector, InputGroup, ResultDisplay, StepPlayer
│   └── Shared/                  # MathTex, FitMath, DataTable, TableChart, CashflowEditor, Concept*
├── math/
│   ├── format.ts                # formatação pt-BR, helpers de LaTeX e fábricas de inputs
│   ├── simpleInterest.ts        # juros e descontos simples
│   ├── compoundInterest.ts      # juros e descontos compostos, taxas
│   ├── annuities.ts             # séries uniformes
│   ├── amortization.ts          # Price, SAC, SAM
│   ├── investments.ts           # VPL, TIR, payback, IL, ROI
│   ├── inflation.ts             # inflação e depreciação
│   ├── balanceSheet.ts          # análise de balanços (AV/AH, prazos, ciclos, DRE, liquidez, margens, ROA/ROE)
│   ├── taxReform.ts             # reforma tributária (CBS/IBS: base, alíquota efetiva, débito × crédito)
│   ├── concepts.ts              # conceito de cada fórmula
│   ├── narrative.ts             # explicação didática de cada passo
│   └── index.ts                 # registro de categorias e fórmulas
├── types/formula.ts             # tipos Formula, FormulaInput, FormulaResult…
├── views/HomeView.vue           # tela da calculadora
├── App.vue                      # roteamento por hash (/#id-da-formula)
└── main.ts
```

### Como adicionar uma fórmula
1. Crie o objeto `Formula` no arquivo de `src/math/` da categoria (id, inputs, `latex` e `compute`, que devolve o valor e os passos).
2. Se for uma categoria nova, registre-a em `src/math/index.ts`, em `src/types/formula.ts` (`CategoryId`) e dê um glifo em `FormulaSelector.vue`.
3. Escreva o conceito em `src/math/concepts.ts` e, para rótulos de passo novos, a explicação em `src/math/narrative.ts`.
4. Atualize `formulas.md`.
