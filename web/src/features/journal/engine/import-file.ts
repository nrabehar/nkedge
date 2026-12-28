import { detectTable, type DetectedTable } from './import-columns'
import { decodeFile, readTable } from './table-reader'

const MAX_BYTES = 20 * 1024 * 1024

export type FileProblem = 'unreadable' | 'large' | 'excel'
export type ReadFile = { name: string; table: DetectedTable } | { problem: FileProblem }

const isExcel = (name: string, bytes: Uint8Array): boolean =>
	/\.xlsx?$/i.test(name) && (bytes[0] === 0x50 || bytes[0] === 0xd0)

export const readImportFile = async (file: File): Promise<ReadFile> => {
	if (file.size > MAX_BYTES) return { problem: 'large' }
	const bytes = new Uint8Array(await file.arrayBuffer())
	if (isExcel(file.name, bytes)) return { problem: 'excel' }
	const table = detectTable(readTable(decodeFile(bytes)))
	return table ? { name: file.name, table } : { problem: 'unreadable' }
}
