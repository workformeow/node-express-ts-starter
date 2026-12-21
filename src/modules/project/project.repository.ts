import { randomUUID } from 'node:crypto'
import type { Project } from './project.model'
import type { NewProject, ProjectChanges } from './project.type'
import type { DatabaseSync } from 'node:sqlite'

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

export const createProjectRepository = (db: DatabaseSync) => {
  const findAll = async (): Promise<Project[]> => {
    const query = 'SELECT * FROM projects ORDER BY createdAt'
    const rows = db.prepare(query).all() as ProjectRow[]
    return rows.map(mapProject)
  }

  const findById = async (id: string): Promise<Project | null> => {
    const query = 'SELECT * FROM projects WHERE id = ?'
    const row = db.prepare(query).get(id) as ProjectRow | undefined
    return row ? mapProject(row) : null
  }

  // P2: 'home' finds 'Home'
  const findByName = async (name: string): Promise<Project | null> => {
    const query = 'SELECT * FROM projects WHERE name = ? COLLATE NOCASE'
    const row = db.prepare(query).get(name) as ProjectRow | undefined
    return row ? mapProject(row) : null
  }

  const create = async ({ name }: NewProject): Promise<Project> => {
    const query = 'INSERT INTO projects (id, name, createdAt) VALUES (?, ?, ?) RETURNING *'
    const row = db.prepare(query).get(randomUUID(), name, new Date().toISOString()) as ProjectRow
    return mapProject(row)
  }

  const update = async (id: string, changes: ProjectChanges): Promise<Project | null> => {
    const name = changes.name ?? null
    const archived = changes.archived === undefined ? null : Number(changes.archived)
    const query =
      'UPDATE projects SET name = COALESCE(?, name), archived = COALESCE(?, archived) WHERE id = ? RETURNING *'

    const row = db.prepare(query).get(name, archived, id) as ProjectRow | undefined
    return row ? mapProject(row) : null
  }

  const remove = async (id: string) => {
    const query = 'DELETE FROM projects WHERE id = ?'
    const result = db.prepare(query).run(id)

    return result.changes > 0
  }

  return { findAll, findById, findByName, create, update, remove }
}

export type ProjectRepository = ReturnType<typeof createProjectRepository>
