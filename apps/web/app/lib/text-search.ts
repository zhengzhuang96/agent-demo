export function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9\u4e00-\u9fff]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
}

export function rankContexts(query: string, contexts: string[]) {
  const queryTokens = Array.from(new Set(tokenize(query)))
  return contexts
    .map((ctx) => {
      const docTokens = new Set(tokenize(ctx))
      let score = 0
      for (const token of queryTokens) {
        if (docTokens.has(token)) score += 1
      }
      return { ctx, score }
    })
    .sort((a, b) => b.score - a.score)
}
