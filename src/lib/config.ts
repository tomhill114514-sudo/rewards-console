type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

export function getPath(obj: unknown, path: string): unknown {
    let cur: unknown = obj
    for (const key of path.split('.')) {
        if (!isObj(cur)) return undefined
        cur = cur[key]
    }
    return cur
}

/** Immutable nested set; untouched branches keep their identity. */
export function setPath<T extends Obj>(obj: T, path: string, value: unknown): T {
    const [key, ...rest] = path.split('.')
    const child = isObj(obj[key]) ? (obj[key] as Obj) : {}
    return { ...obj, [key]: rest.length ? setPath(child, rest.join('.'), value) : value }
}

/** The smallest merge-patch that turns `before` into `after` (arrays compared as whole values). */
export function diffPatch(before: Obj, after: Obj): Obj {
    const patch: Obj = {}
    for (const key of Object.keys(after)) {
        const a = before[key]
        const b = after[key]
        if (isObj(a) && isObj(b)) {
            const sub = diffPatch(a, b)
            if (Object.keys(sub).length) patch[key] = sub
        } else if (JSON.stringify(a) !== JSON.stringify(b)) patch[key] = b
    }
    return patch
}

export function countChanges(before: Obj, after: Obj): number {
    const walk = (p: Obj): number => Object.values(p).reduce<number>((n, v) => n + (isObj(v) ? walk(v) : 1), 0)
    return walk(diffPatch(before, after))
}

const DURATION_RE = /^\d*\.?\d+ *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w)?$/i

/** Durations as the script's `ms` parser accepts them, e.g. 30sec, 1min, 2h. */
export const isDuration = (value: string): boolean => DURATION_RE.test(value.trim()) && value.trim() !== ''
