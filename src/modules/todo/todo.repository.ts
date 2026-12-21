import { randomUUID } from 'node:crypto'
import type { Todo } from './todo.model'
import type { NewTodo, TodoChanges, TodoFilter } from './todo.type'
import type { DatabaseSync } from 'node:sqlite'

type TodoRow = {
  id: string
  projectId: string
  title: string
  done: number
  createdAt: string
}

const mapTodo = (row: TodoRow): Todo => ({
  id: row.id,
  projectId: row.projectId,
  title: row.title,
  done: row.done === 1,
  createdAt: new Date(row.createdAt),
})

export const createTodoRepository = (db: DatabaseSync) => {
  // {} → every todo; { projectId } → that project's todos
  const findAll = async ({ projectId }: TodoFilter = {}): Promise<Todo[]> => {
    const query = 'SELECT * FROM todos WHERE (? IS NULL OR projectId = ?) ORDER BY createdAt'
    const rows = db.prepare(query).all(projectId ?? null, projectId ?? null) as TodoRow[]
    return rows.map(mapTodo)
  }

  const findById = async (id: string): Promise<Todo | null> => {
    const query = 'SELECT * FROM todos WHERE id = ?'
    const row = db.prepare(query).get(id) as TodoRow | undefined
    return row ? mapTodo(row) : null
  }

  // T2: titles are unique per project
  const findByTitle = async (projectId: string, title: string): Promise<Todo | null> => {
    const query = 'SELECT * FROM todos WHERE projectId = ? AND title = ?'
    const row = db.prepare(query).get(projectId, title) as TodoRow | undefined
    return row ? mapTodo(row) : null
  }

  const create = async ({ projectId, title }: NewTodo): Promise<Todo> => {
    const query =
      'INSERT INTO todos (id, projectId, title, createdAt) VALUES (?, ?, ?, ?) RETURNING *'
    const row = db
      .prepare(query)
      .get(randomUUID(), projectId, title, new Date().toISOString()) as TodoRow
    return mapTodo(row)
  }

  const update = async (id: string, body: TodoChanges): Promise<Todo | null> => {
    const title = body.title ?? null
    const done = body.done === undefined ? null : Number(body.done)
    const query =
      'UPDATE todos SET title = COALESCE(?, title), done = COALESCE(?, done) WHERE id = ? RETURNING *'

    const row = db.prepare(query).get(title, done, id) as TodoRow | undefined
    return row ? mapTodo(row) : null
  }

  const remove = async (id: string) => {
    const query = 'DELETE FROM todos WHERE id = ?'
    const result = db.prepare(query).run(id)

    return result.changes > 0
  }

  // T5: deletes a project's todos; returns how many
  const removeByProject = async (projectId: string): Promise<number> => {
    const query = 'DELETE FROM todos WHERE projectId = ?'
    const result = db.prepare(query).run(projectId)

    return Number(result.changes)
  }

  return { findAll, findById, findByTitle, create, update, remove, removeByProject }
}

export type TodoRepository = ReturnType<typeof createTodoRepository>
