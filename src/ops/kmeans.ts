function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i]
    sum += diff * diff
  }
  return Math.sqrt(sum)
}

function vectorMean(vectors: number[][]): number[] {
  if (vectors.length === 0) return []
  const dims = vectors[0].length
  const result = new Array(dims).fill(0)
  for (const vec of vectors) {
    for (let i = 0; i < dims; i++) {
      result[i] += vec[i]
    }
  }
  return result.map((v) => v / vectors.length)
}

export interface KMeansResult {
  assignments: number[]
  centroids: number[][]
}

export function kmeans(vectors: number[][], k: number, maxIterations = 20): KMeansResult {
  if (k <= 0) throw new Error("k must be greater than 0")
  if (k > vectors.length) throw new Error("k cannot be greater than the number of vectors")
  if (vectors.length === 0) return { assignments: [], centroids: [] }

  // Initialize centroids by selecting the first k distinct vectors.
  const centroids = vectors.slice(0, k)
  const assignments = new Array(vectors.length).fill(0)

  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false

    // Assign each vector to the nearest centroid.
    for (let i = 0; i < vectors.length; i++) {
      let bestCluster = 0
      let bestDistance = Infinity
      for (let j = 0; j < k; j++) {
        const distance = euclideanDistance(vectors[i], centroids[j])
        if (distance < bestDistance) {
          bestDistance = distance
          bestCluster = j
        }
      }
      if (assignments[i] !== bestCluster) {
        assignments[i] = bestCluster
        changed = true
      }
    }

    // Update centroids.
    for (let j = 0; j < k; j++) {
      const clusterVectors = vectors.filter((_, i) => assignments[i] === j)
      if (clusterVectors.length > 0) {
        centroids[j] = vectorMean(clusterVectors)
      }
    }

    if (!changed) break
  }

  return { assignments, centroids }
}
