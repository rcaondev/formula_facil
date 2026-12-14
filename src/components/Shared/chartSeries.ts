import type { TableData } from '@/types/formula'

/** Quais colunas da tabela viram séries do gráfico (empilhadas). Vazio = sem gráfico. */
export function chartSeries(data: TableData): string[] {
  const cols = data.columns
  if (cols.includes('Amortização') && cols.includes('Juros')) return ['Amortização', 'Juros']
  if (cols.includes('Valor presente')) return ['Valor presente']
  if (cols.includes('Valor contábil')) return ['Valor contábil']
  return []
}
