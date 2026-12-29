// SPDX-License-Identifier: GPL-3.0-only

// Reserve two monospace cells for CJK and emoji. Keep ordinary log lines O(1)
// in allocations, including the very long lines produced by mod loaders.
const wide = /[\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff01-\uff60\u{1f300}-\u{1faff}\u{20000}-\u{3ffff}]/u

export function wrappedLogRows(text: string, columns: number): number {
	if (!/[\r\n\t]/.test(text) && !wide.test(text)) {
		return Math.max(1, Math.ceil(text.length / columns))
	}
	let rows = 1
	let used = 0
	let carriageReturn = false
	for (const char of text) {
		if (char === '\r' || char === '\n') {
			if (char === '\r' || !carriageReturn) rows++
			carriageReturn = char === '\r'
			used = 0
			continue
		}
		carriageReturn = false
		const cells = char === '\t' ? 4 - (used % 4) : wide.test(char) ? 2 : 1
		if (used && used + cells > columns) {
			rows++
			used = 0
		}
		used += cells
	}
	return rows
}
