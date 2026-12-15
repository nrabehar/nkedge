import { compileScript } from './run-script'
import type { CompiledScript } from './run-script'

const CACHE_LIMIT = 64
const cache = new Map<string, CompiledScript>()

export const compileCached = (source: string): CompiledScript => {
	const hit = cache.get(source)
	if (hit) {
		cache.delete(source)
		cache.set(source, hit)
		return hit
	}
	const compiled = compileScript(source)
	cache.set(source, compiled)
	const oldest = cache.keys().next()
	if (cache.size > CACHE_LIMIT && !oldest.done) cache.delete(oldest.value)
	return compiled
}
