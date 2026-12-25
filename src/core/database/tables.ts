import type { Database } from './open'

// Structure only: rules and queries stay in the module that owns the table (ARCHITECTURE §2)

const PROJECTS = `CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE, -- backs P2
  archived INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL
)`

// projectId: plain FK; P5 lets T5 delete the todos before the project, so it holds on every engine
const TODOS = `CREATE TABLE todos (
  id TEXT PRIMARY KEY,
  projectId TEXT NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  UNIQUE (projectId, title) -- backs T2
)`

const TABLES = [PROJECTS, TODOS] // a referenced table before the one that references it

/** (empty db) → every table of the app; migrations replace it on a persistent DB. */
export const createTables = (db: Database) => {
  for (const ddl of TABLES) db.exec(ddl)
}
