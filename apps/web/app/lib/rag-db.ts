import pg from 'pg'

const EMBEDDING_DIMS = 1024

let _pool: pg.Pool | null = null

function getPool(): pg.Pool {
  if (_pool) return _pool

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')

  _pool = new pg.Pool({ connectionString })
  return _pool
}

let _schemaEnsured = false

export async function ensureRagSchema(): Promise<void> {
  if (_schemaEnsured) return

  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS rag_chunks (
        id BIGSERIAL PRIMARY KEY,
        board_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        title TEXT NOT NULL,
        source TEXT NOT NULL,
        content TEXT NOT NULL,
        embedding vector(${EMBEDDING_DIMS}) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (board_id, document_id, chunk_index)
      );
    `)
    await client.query(
      'CREATE INDEX IF NOT EXISTS idx_rag_chunks_board_id ON rag_chunks(board_id);'
    )
    await client.query(
      'CREATE INDEX IF NOT EXISTS idx_rag_chunks_document_id ON rag_chunks(document_id);'
    )
    await client.query(
      'CREATE INDEX IF NOT EXISTS idx_rag_chunks_embedding_hnsw ' +
      'ON rag_chunks USING hnsw (embedding vector_cosine_ops);'
    )
    _schemaEnsured = true
  } finally {
    client.release()
  }
}

export async function indexChunks(
  boardId: string,
  documentId: string,
  title: string,
  source: string,
  chunks: string[],
  embeddings: number[][]
): Promise<void> {
  await ensureRagSchema()

  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('BEGIN')

    await client.query(
      'DELETE FROM rag_chunks WHERE board_id = $1 AND document_id = $2',
      [boardId, documentId]
    )

    for (let i = 0; i < chunks.length; i++) {
      const embStr = '[' + embeddings[i].join(',') + ']'
      await client.query(
        `INSERT INTO rag_chunks
         (board_id, document_id, chunk_index, title, source, content, embedding)
         VALUES ($1, $2, $3, $4, $5, $6, $7::vector)`,
        [boardId, documentId, i, title, source, chunks[i], embStr]
      )
    }

    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

export interface RetrievedChunk {
  documentId: string
  title: string
  source: string
  content: string
  score: number
}

export async function retrieveChunks(
  boardId: string,
  queryEmbedding: number[],
  topK: number
): Promise<RetrievedChunk[]> {
  await ensureRagSchema()

  const pool = getPool()
  const embStr = '[' + queryEmbedding.join(',') + ']'

  const result = await pool.query(
    `SELECT document_id, title, source, content,
            1 - (embedding <=> $1::vector) AS score
     FROM rag_chunks
     WHERE board_id = $2
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    [embStr, boardId, Math.max(1, Math.min(topK, 10))]
  )

  return result.rows.map((row) => ({
    documentId: row.document_id,
    title: row.title,
    source: row.source,
    content: row.content,
    score: Math.round(parseFloat(row.score) * 10000) / 10000,
  }))
}

export async function deleteChunks(boardId: string, documentId: string): Promise<void> {
  const pool = getPool()
  await pool.query(
    'DELETE FROM rag_chunks WHERE board_id = $1 AND document_id = $2',
    [boardId, documentId]
  )
}
