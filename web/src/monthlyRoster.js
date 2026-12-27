// Each unit of flow fills one class. Costs compare lexicographically, so no
// number of lower-priority improvements can buy a higher-priority violation.
// [over limit, △, negative coverage, load pairs, negative remote, secretary, adjacent]
const zero = [0, 0, 0, 0, 0, 0, 0]

function compare(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
  return 0
}

function connect(from, to, cost = zero) {
  const edge = { from, to, cost, open: true }
  const back = { from: to, to: from, cost: cost.map(x => -x), open: false, reverse: edge }
  edge.reverse = back
  from.push(edge)
  to.push(back)
  return edge
}

// Shortest augmenting paths. Reverse edges let a later class move a teacher
// to another day or class, including when all their monthly slots are full.
function fill(source, sink) {
  let cost = zero
  let filled = 0
  while (true) {
    const distance = new Map([[source, zero]])
    const previous = new Map()
    const queue = [source]
    const queued = new Set(queue)
    for (const node of queue) {
      queued.delete(node)
      const base = distance.get(node)
      for (const edge of node) {
        if (!edge.open) continue
        const next = edge.cost === zero ? base : edge.cost.map((v, i) => base[i] + v)
        if (distance.has(edge.to) && compare(next, distance.get(edge.to)) >= 0) continue
        distance.set(edge.to, next)
        previous.set(edge.to, edge)
        if (!queued.has(edge.to)) {
          queue.push(edge.to)
          queued.add(edge.to)
        }
      }
    }
    if (!previous.has(sink)) return [-filled, ...cost]
    for (let node = sink; node !== source;) {
      const edge = previous.get(node)
      edge.open = false
      edge.reverse.open = true
      node = edge.from
    }
    filled++
    cost = cost.map((v, i) => v + distance.get(sink)[i])
  }
}

function solve(days, teachers, blocked, anchors = null, parity = 0) {
  const source = [], sink = []
  const month = new Map()
  const choices = []
  for (const { name, limit } of teachers) {
    const node = []
    month.set(name, node)
    const fixed = days.filter(day => day.fixed.has(name)).length
    // Marginal costs 0,1,2,... minimize the sum of squared monthly loads
    // for a fixed number of slots. Reserve future manual lessons up front.
    for (let n = fixed; n < days.length; n++) {
      connect(node, sink, [Number(limit != null && n + 1 > limit), 0, n === 0 ? -1 : 0, n, 0, 0, 0])
    }
  }
  for (const day of days) {
    const slots = day.classes.map(cls => {
      const node = []
      connect(source, node)
      return { cls, node }
    })
    for (const candidate of day.candidates) {
      if (blocked.has(candidate)) continue
      const { teacher, maybe } = candidate
      const anchored = anchors && day.index % 2 === parity
      if (anchored && !anchors[day.index].has(teacher.name)) continue
      const adjacent = anchors && !anchored
        ? [day.index - 1, day.index + 1].filter(i => anchors[i]?.has(teacher.name)).length
        : 0
      const daily = []
      const meeting = day.session.meeting
      // The single outgoing edge enforces at most one class per teacher/day.
      connect(daily, month.get(teacher.name), [
        0, Number(maybe), 0, 0, meeting && teacher.remote ? -1 : 0, meeting && teacher.skipMeeting ? 1 : 0, adjacent,
      ])
      for (const { cls, node } of slots) {
        if (teacher.classes.includes(cls)) choices.push({ day, cls, candidate, edge: connect(node, daily) })
      }
    }
  }
  const score = fill(source, sink).slice(0, -1)
  const plan = new Map(days.map(day => [day.session, {}]))
  const roster = days.map(day => new Map([...day.fixed].map(name => [name, null])))
  for (const { day, cls, candidate, edge } of choices) {
    if (edge.open) continue
    const { name } = candidate.teacher
    plan.get(day.session)[cls] = name
    roster[day.index].set(name, candidate)
  }
  const alternatives = new Set()
  let repeats = 0, triples = 0
  for (let i = 1; i < roster.length; i++) {
    for (const [name, candidate] of roster[i]) {
      if (!roster[i - 1].has(name)) continue
      repeats++
      if (roster[i - 2]?.has(name)) triples++
      const previous = roster[i - 1].get(name)
      if (previous) alternatives.add(previous)
      if (candidate) alternatives.add(candidate)
    }
  }
  return { score, plan, roster, streaks: [repeats, triples], alternatives, blocked }
}

export function planMonthlyRoster(days, teachers, rng) {
  // Rotate the starting point even without randomization. With equal
  // availability this seeds a round-robin instead of repeating the same prefix.
  const order = teachers.map(t => t.name)
  if (rng) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = order[i]
      order[i] = order[j]
      order[j] = tmp
    }
  }
  let id = 0
  for (const day of days) {
    day.candidates.sort((a, b) => order.indexOf(a.teacher.name) - order.indexOf(b.teacher.name))
    for (const candidate of day.candidates) candidate.id = id++
    order.push(...order.splice(0, day.classes.length))
  }
  let best = solve(days, teachers, new Set())
  // Holding alternate days fixed makes every neighboring pair an edge cost.
  // This can break several streaks at once while retaining the primary score.
  const lowerBound = days.reduce((sum, day, i) => {
    if (!i) return sum
    const pair = [days[i - 1], day]
    const available = new Set(pair.flatMap(d => [...d.fixed, ...d.candidates.map(c => c.teacher.name)]))
    return sum + Math.max(0, best.roster[i - 1].size + best.roster[i].size - available.size)
  }, 0)
  const optimal = result => result.streaks[0] === lowerBound && !result.streaks[1]
  function spaceLessons(result) {
    for (const parity of [1, 0]) {
      if (optimal(result)) break
      const next = solve(days, teachers, result.blocked, result.roster, parity)
      if (compare(next.streaks, result.streaks) < 0) result = next
    }
    return result
  }
  best = spaceLessons(best)
  // Consecutive teaching depends on pairs of slots. Try removing either end
  // and rematching the entire month, never sacrificing the optimal flow score.
  // Bound this secondary search for interactive editing on large rosters.
  const queue = [best]
  const seen = new Set()
  const essential = new Set()
  for (const current of queue) {
    for (const candidate of current.alternatives) {
      if (optimal(best) || seen.size >= 16) return best.plan
      if (essential.has(candidate)) continue
      const blocked = new Set([...current.blocked, candidate])
      const key = [...blocked].map(c => c.id).sort((a, b) => a - b).join(',')
      if (seen.has(key)) continue
      seen.add(key)
      let next = solve(days, teachers, blocked)
      if (compare(next.score, best.score) !== 0) {
        if (blocked.size === 1) essential.add(candidate)
        continue
      }
      next = spaceLessons(next)
      if (compare(next.streaks, best.streaks) < 0) best = next
      queue.push(next)
    }
  }
  return best.plan
}
