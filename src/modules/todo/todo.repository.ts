import { randomUUID } from 'node:crypto'
import { connectionFor, isUniqueViolation } from '@/core/database'
import type { Database } from '@/core/database'
import { ConflictError } from '@/core/error'
import { TODO_MESSAGE } from './todo.const'
import type { Todo } from './todo.model'
import type { NewTodo, TodoChanges, TodoFilter } from './todo.type'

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

// T2: two requests can both pass the service's check; the unique index stops the second
const asTitleConflict = (error: unknown, title?: string) =>
  isUniqueViolation(error) ? new ConflictError(TODO_MESSAGE.TITLE_TAKEN, { title }) : error

export const createTodoRepository = (db: Database) => {
  // Runs on the open transaction, if the caller is inside one
  const prepare = (query: string) => connectionFor(db).prepare(query)

  // {} → every todo; { projectId } → that project's todos
  const findAll = async ({ projectId }: TodoFilter = {}): Promise<Todo[]> => {
    const query =
      'SELECT * FROM todos WHERE ($projectId IS NULL OR projectId = $projectId) ORDER BY createdAt'
    const rows = prepare(query).all({ projectId: projectId ?? null }) as TodoRow[]
    return rows.map(mapTodo)
  }

  const findById = async (id: string): Promise<Todo | null> => {
    const row = prepare('SELECT * FROM todos WHERE id = ?').get(id) as TodoRow | undefined
    return row ? mapTodo(row) : null
  }

  // T2: titles are unique per project
  const findByTitle = async (projectId: string, title: string): Promise<Todo | null> => {
    const query = 'SELECT * FROM todos WHERE projectId = ? AND title = ?'
    const row = prepare(query).get(projectId, title) as TodoRow | undefined
    return row ? mapTodo(row) : null
  }

  const create = async ({ projectId, title }: NewTodo): Promise<Todo> => {
    const query =
      'INSERT INTO todos (id, projectId, title, createdAt) VALUES (?, ?, ?, ?) RETURNING *'
    const createdAt = new Date().toISOString()
    try {
      const row = prepare(query).get(randomUUID(), projectId, title, createdAt) as TodoRow
      return mapTodo(row)
    } catch (error) {
      throw asTitleConflict(error, title)
    }
  }

  const update = async (id: string, changes: TodoChanges): Promise<Todo | null> => {
    const title = changes.title ?? null
    const done = changes.done === undefined ? null : Number(changes.done)
    const query =
      'UPDATE todos SET title = COALESCE(?, title), done = COALESCE(?, done) WHERE id = ? RETURNING *'

    try {
      const row = prepare(query).get(title, done, id) as TodoRow | undefined
      return row ? mapTodo(row) : null
    } catch (error) {
      throw asTitleConflict(error, changes.title)
    }
  }

  const remove = async (id: string): Promise<boolean> => {
    const result = prepare('DELETE FROM todos WHERE id = ?').run(id)
    return result.changes > 0
  }

  // T5: deletes a project's todos; returns how many
  const removeByProject = async (projectId: string): Promise<number> => {
    const result = prepare('DELETE FROM todos WHERE projectId = ?').run(projectId)
    return Number(result.changes)
  }

  return { findAll, findById, findByTitle, create, update, remove, removeByProject }
}

export type TodoRepository = ReturnType<typeof createTodoRepository>
