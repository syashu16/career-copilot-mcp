/**
 * Local embedding utilities using @xenova/transformers
 * Provides semantic similarity capabilities without external API calls
 */

import { pipeline } from "@xenova/transformers";
import { embeddingCache } from './cache.js';

// Lazy singleton for the embedding model
let embedder: any = null;
let isLoading = false;

/**
 * Initialize the embedding model (lazy loading)
 */
async function getEmbedder() {
  if (embedder) {
    return embedder;
  }

  if (isLoading) {
    // Wait for existing loading to complete
    while (isLoading) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return embedder;
  }

  try {
    isLoading = true;
    console.log('Loading embedding model (this may take a moment on first run)...');
    
    embedder = await pipeline(
      "feature-extraction", 
      "Xenova/all-MiniLM-L6-v2",
      {
        // Cache the model locally
        cache_dir: './.cache/transformers'
      }
    );
    
    console.log('Embedding model loaded successfully');
    return embedder;
  } catch (error) {
    console.error('Failed to load embedding model:', error);
    throw new Error('Embedding model initialization failed');
  } finally {
    isLoading = false;
  }
}

/**
 * Generate embeddings for an array of texts
 */
export async function embed(texts: string[]): Promise<number[][]> {
  if (!texts || texts.length === 0) {
    return [];
  }

  // Check cache first
  const cacheKey = `embed:${JSON.stringify(texts)}`;
  const cached = embeddingCache.get<number[][]>(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const model = await getEmbedder();
    const results: number[][] = [];

    for (const text of texts) {
      if (!text || text.trim().length === 0) {
        results.push(new Array(384).fill(0)); // MiniLM-L6-v2 has 384 dimensions
        continue;
      }

      // Truncate text to prevent memory issues
      const truncatedText = text.slice(0, 512);
      
      const output = await model(truncatedText);
      
      // Extract the embedding vector
      // The model returns a tensor, we need to convert to array and average pool
      const embedding = averagePool(output);
      results.push(embedding);
    }

    // Cache the results
    embeddingCache.set(cacheKey, results);
    
    return results;
  } catch (error) {
    console.error('Embedding generation failed:', error);
    // Return zero vectors as fallback
    return texts.map(() => new Array(384).fill(0));
  }
}

/**
 * Generate embedding for a single text
 */
export async function embedSingle(text: string): Promise<number[]> {
  const results = await embed([text]);
  return results[0] || new Array(384).fill(0);
}

/**
 * Average pooling for transformer output
 */
function averagePool(output: any): number[] {
  const data = Array.from(output.data as Float32Array);
  const dims = output.dims;
  
  if (dims.length !== 3) {
    throw new Error('Unexpected tensor dimensions');
  }
  
  const [batchSize, seqLength, hiddenSize] = dims;
  const embedding = new Array(hiddenSize).fill(0);
  
  // Average pool over sequence length
  for (let i = 0; i < seqLength; i++) {
    for (let j = 0; j < hiddenSize; j++) {
      embedding[j] += data[i * hiddenSize + j];
    }
  }
  
  // Normalize by sequence length
  for (let j = 0; j < hiddenSize; j++) {
    embedding[j] /= seqLength;
  }
  
  return embedding;
}

/**
 * Calculate cosine similarity between two vectors
 */
export function cosine(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  
  if (denominator === 0) {
    return 0;
  }

  return dotProduct / denominator;
}

/**
 * Calculate Euclidean distance between two vectors
 */
export function euclideanDistance(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length) {
    return Infinity;
  }

  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }

  return Math.sqrt(sum);
}

/**
 * Find most similar texts to a query
 */
export async function findSimilar(
  query: string, 
  candidates: string[], 
  topK: number = 5
): Promise<Array<{ text: string; similarity: number; index: number }>> {
  if (!candidates.length) {
    return [];
  }

  const allTexts = [query, ...candidates];
  const embeddings = await embed(allTexts);
  
  const queryEmbedding = embeddings[0];
  const candidateEmbeddings = embeddings.slice(1);

  const similarities = candidateEmbeddings.map((embedding, index) => ({
    text: candidates[index],
    similarity: cosine(queryEmbedding, embedding),
    index
  }));

  return similarities
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}

/**
 * Batch embedding with progress callback
 */
export async function embedBatch(
  texts: string[], 
  batchSize: number = 10,
  onProgress?: (completed: number, total: number) => void
): Promise<number[][]> {
  const results: number[][] = [];
  
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const batchEmbeddings = await embed(batch);
    results.push(...batchEmbeddings);
    
    if (onProgress) {
      onProgress(Math.min(i + batchSize, texts.length), texts.length);
    }
  }
  
  return results;
}

/**
 * Preload the embedding model (useful for warming up)
 */
export async function preloadModel(): Promise<void> {
  try {
    await getEmbedder();
    console.log('Embedding model preloaded');
  } catch (error) {
    console.error('Failed to preload embedding model:', error);
  }
}

/**
 * Get model information
 */
export function getModelInfo(): { name: string; dimensions: number; loaded: boolean } {
  return {
    name: "all-MiniLM-L6-v2",
    dimensions: 384,
    loaded: embedder !== null
  };
}