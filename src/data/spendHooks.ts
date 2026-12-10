import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clearSpendData, loadSpendData, normalizeSpendRows, parseCSV, saveSpendData, type SpendRowPartial } from '@/data/spendData'

const SPEND_KEY = 'spend-data'

export function useSpendData() {
  return useQuery<SpendRowPartial[], Error>({
    queryKey: [SPEND_KEY],
    queryFn: () => loadSpendData(),
    staleTime: 0,
  })
}

export function useUploadSpendData() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const text = await file.text()
      const raw = parseCSV(text)
      if (!raw.length) throw new Error('No data rows found in the uploaded file. Check that the CSV has a header row and at least one data row.')
      const rows = normalizeSpendRows(raw)
      if (!rows.length) throw new Error('No valid rows found. Ensure the file has material_id and plant columns.')
      const existing = loadSpendData()
      // Merge column-wise by material + plant + supplier. All three templates
      // include these keys, so themed uploads enrich the same records in any order.
      const byKey = new Map(existing.map((row) => [`${row.material_id}\u0000${row.plant}\u0000${row.vendor_name ?? ''}`, row]))
      for (const row of rows) {
        const key = `${row.material_id}\u0000${row.plant}\u0000${row.vendor_name ?? ''}`
        const previous = byKey.get(key)
        if (!previous) {
          byKey.set(key, row)
          continue
        }
        const merged = { ...previous }
        for (const [field, value] of Object.entries(row)) {
          if (value !== undefined && value !== '') (merged as Record<string, unknown>)[field] = value
        }
        byKey.set(key, merged)
      }
      const mergedRows = [...byKey.values()]
      const serialized = JSON.stringify(mergedRows)
      if (serialized.length > 4_500_000) throw new Error('This browser storage limit is about 4.5 MB. Upload a smaller subset or split the file by division.')
      saveSpendData(mergedRows)
      return { total: rows.length, merged: mergedRows.length }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [SPEND_KEY] })
    },
  })
}

export function useClearSpendData() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      clearSpendData()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [SPEND_KEY] })
    },
  })
}
