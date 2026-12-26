// Character-level Levenshtein distance (iterative, single-row DP).
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

// 准确率 = 1 − 编辑距离 / max(目标长度, 输入长度)，夹在 [0, 1]。
export function chineseAccuracy(target: string, input: string): number {
  const maxLen = Math.max(target.length, input.length);
  if (maxLen === 0) return 1;
  const lev = levenshtein(target, input);
  return Math.min(1, Math.max(0, 1 - lev / maxLen));
}
