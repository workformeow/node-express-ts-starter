export const PROJECT_TABLE = `CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL
)`

export interface Project {
  id: string
  name: string
  archived: boolean
  createdAt: Date
}
