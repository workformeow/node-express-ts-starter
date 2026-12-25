import { randomUUID } from 'node:crypto'
import { connectionFor, isUniqueViolation } from '@/core/database'
import type { Database } from '@/core/database'
import { ConflictError } from '@/core/error'
import { PROJECT_MESSAGE } from './project.const'
import type { Project } from './project.model'
import type { NewProject, ProjectChanges } from './project.type'

type ProjectRow = {
  id: string
  name: string
  archived: number
  createdAt: string
}

const mapProject = (row: ProjectRow): Project => ({
  id: row.id,
  name: row.name,
  archived: row.archived === 1,
  createdAt: new Date(row.createdAt),
})

// P2: two requests can both pass the service's check; the unique index stops the second
const asNameConflict = (error: unknown, name?: string) =>
  isUniqueViolation(error) ? new ConflictError(PROJECT_MESSAGE.NAME_TAKEN, { name }) : error

export const createProjectRepository = (db: Database) => {
  // Runs on the open transaction, if the caller is inside one
  const prepare = (query: string) => connectionFor(db).prepare(query)

  const findAll = async (): Promise<Project[]> => {
    const rows = prepare('SELECT * FROM projects ORDER BY createdAt').all() as ProjectRow[]
    return rows.map(mapProject)
  }

  const findById = async (id: string): Promise<Project | null> => {
    const row = prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined
    return row ? mapProject(row) : null
  }

  // P2: 'home' finds 'Home'
  const findByName = async (name: string): Promise<Project | null> => {
    const query = 'SELECT * FROM projects WHERE name = ? COLLATE NOCASE'
    const row = prepare(query).get(name) as ProjectRow | undefined
    return row ? mapProject(row) : null
  }

  const create = async ({ name }: NewProject): Promise<Project> => {
    const query = 'INSERT INTO projects (id, name, createdAt) VALUES (?, ?, ?) RETURNING *'
    try {
      const row = prepare(query).get(randomUUID(), name, new Date().toISOString()) as ProjectRow
      return mapProject(row)
    } catch (error) {
      throw asNameConflict(error, name)
    }
  }

  const update = async (id: string, changes: ProjectChanges): Promise<Project | null> => {
    const name = changes.name ?? null
    const archived = changes.archived === undefined ? null : Number(changes.archived)
    const query =
      'UPDATE projects SET name = COALESCE(?, name), archived = COALESCE(?, archived) WHERE id = ? RETURNING *'

    try {
      const row = prepare(query).get(name, archived, id) as ProjectRow | undefined
      return row ? mapProject(row) : null
    } catch (error) {
      throw asNameConflict(error, changes.name)
    }
  }

  const remove = async (id: string): Promise<boolean> => {
    const result = prepare('DELETE FROM projects WHERE id = ?').run(id)
    return result.changes > 0
  }

  return { findAll, findById, findByName, create, update, remove }
}

export type ProjectRepository = ReturnType<typeof createProjectRepository>
