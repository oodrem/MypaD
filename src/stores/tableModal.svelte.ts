import type { TableModel } from '../markdown/table'

export interface TableModalRequest {
  table: TableModel
  resolve: (result: TableModel | null) => void
}

export const tableModalState = $state<{ current: TableModalRequest | null }>({
  current: null,
})

export function openTableModal(table: TableModel): Promise<TableModel | null> {
  return new Promise((resolve) => {
    tableModalState.current = {
      table: {
        rows: table.rows.map((r) => [...r]),
        aligns: [...table.aligns],
      },
      resolve: (res) => {
        tableModalState.current = null
        resolve(res)
      },
    }
  })
}
