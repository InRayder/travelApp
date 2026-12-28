/**
 * 劇本殺的難度，全部用算的。App（src/utils/scriptLevel.ts）和伺服器（檢查 Claude 寫的劇本）共用。
 * why 是推理表：[第幾題, 可以排除的選項, 需要的本子句子]。句子代號是「角色、章、第幾句」；公用文件大家都看得到，不列。
 * 兇手劇本的 E1 到 E8 是第幾件撿到的東西，要問對人才算數。
 * 純 JS，型別寫在 scriptLevel.d.ts。
 */
const lines = (s) => s.roles.flatMap((r, i) => r.ch.flatMap((c, k) => c.map((l, n) => ({ k: `${i}${k}${n}`, r: i, c: k, l }))))

/** 每題最少要哪幾句才答得出來 */
export function needsOf(s, why) {
    return s.q.map(([, o, a], q) => {
        const all = o.map((_, i) => i).filter(i => i !== a)
        let sets = [[new Set(), new Set()]]
        for (const [, out, need] of why.filter(w => w[0] === q)) sets = sets.concat(sets.map(([x, y]) => [new Set([...x, ...out]), new Set([...y, ...(need ? need.split(' ') : [])])]))
        const full = sets.filter(([x]) => all.every(i => x.has(i))).map(x => [...x[1]].sort()).sort((x, y) => x.length - y.length), min = []
        for (const b of full) if (!min.some(m => m.every(k => b.includes(k)))) min.push(b)
        return min
    })
}

/** 滿分 100：亂貼解不開 60 分、要湊的句子多 25 分、重點藏得深 15 分。有兇手和共犯會說謊，再加 10 分。推不出答案的劇本是 null */
export function levelFrom(s, why) {
    const N = needsOf(s, why), L = lines(s), n = s.roles.length, per = n === 2 ? 2 : 1
    if (N.some(m => !m.length)) return null
    let few = null
    for (const a of N[0].slice(0, 12)) for (const b of N[1].slice(0, 12)) for (const c of N[2].slice(0, 12)) { const u = new Set([...a, ...b, ...c]); if (!few || u.size < few.size) few = u }
    const sum = few.size, who = new Set([...few].map(k => s.crime ? s.crime.ev[+k[1] - 1].by : k[0])).size, share = L.filter(x => /^!?\*/.test(x.l)).length / L.length
    // 試玩四千場：每個人照規定的句數貼，十次有四次挑到重要的，其他隨便貼；兇手劇本是十次有六次問對人。固定亂數，每次算都一樣
    let seed = 7
    const rnd = (m) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * m) }
    const G = 4000, pool = s.roles.map((_, r) => [1, 2, 3].map(c => L.filter(x => x.r === r && x.c <= c && !/^\*?!/.test(x.l))))
    let win = 0
    for (let g = 0; g < G; g++) {
        const K = new Set()
        s.crime?.ev.forEach((_, e) => { if (rnd(10) < 6) K.add(`E${e + 1}`) })
        if (!s.crime) for (let r = 0; r < n; r++) for (let t = 0; t < 4 * per + 1; t++) {
            const av = pool[r][Math.min(2, Math.floor(t / per))].filter(x => !K.has(x.k)), key = av.filter(x => x.l[0] === '*'), l = rnd(10) < 4 && key.length ? key : av
            if (l.length) K.add(l[rnd(l.length)].k)
        }
        if (N.every(m => m.some(b => b.every(k => K.has(k))))) win++
    }
    const p = win / G, lim = (v) => Math.max(0, Math.min(1, v))
    const pt = Math.round((1 - p) * 60 + lim((sum - 2) / 4) * 25 + lim((.35 - share) / .25) * 15 + (s.crime ? 10 : 0))
    return { pt, lv: pt < 20 ? 0 : pt < 35 ? 1 : pt < 55 ? 2 : pt < 75 ? 3 : 4, sum, who, key: +share.toFixed(3), chars: Math.round(L.reduce((t, x) => t + x.l.length, 0) / n), p }
}
