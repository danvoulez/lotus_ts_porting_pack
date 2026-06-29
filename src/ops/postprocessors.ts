import type {
  SemanticExtractOutput,
  SemanticFilterOutput,
  SemanticMapOutput,
  SemanticMapPostprocessOutput,
  SemanticExtractPostprocessOutput,
  SemanticFilterPostprocessOutput,
} from "../types/core.js"

export function filterPostprocess(
  rawOutputs: string[],
  defaultValue = true,
  outputTokens: [string, string] = ["True", "False"]
): SemanticFilterPostprocessOutput {
  const [positiveToken, negativeToken] = outputTokens
  const outputs: boolean[] = []
  const explanations: Array<string | null> = []

  for (const raw of rawOutputs) {
    const norm = raw.trim().toLowerCase()
    if (norm.includes(positiveToken.toLowerCase())) outputs.push(true)
    else if (norm.includes(negativeToken.toLowerCase())) outputs.push(false)
    else outputs.push(defaultValue)
    explanations.push(null)
  }
  return { rawOutputs, outputs, explanations }
}

export function mapPostprocess(rawOutputs: string[]): SemanticMapPostprocessOutput {
  return {
    rawOutputs,
    outputs: rawOutputs.map((x) => x.trim()),
    explanations: rawOutputs.map(() => null),
  }
}

export function extractPostprocess(rawOutputs: string[], keys: string[]): SemanticExtractPostprocessOutput {
  return {
    rawOutputs,
    outputs: rawOutputs.map((raw) => {
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>
        return Object.fromEntries(keys.map((k) => [k, parsed[k] == null ? null : String(parsed[k])]))
      } catch {
        return Object.fromEntries(keys.map((k) => [k, null]))
      }
    }),
    explanations: rawOutputs.map(() => null),
  }
}
