// projectId: plain FK; P5 lets T5 delete the todos before the project, so it holds on every engine
export const TODO_TABLE = `CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  projectId TEXT NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  UNIQUE (projectId, title) -- backs T2
)`

export interface Todo {
  id: string
  projectId: string
  title: string
  done: boolean
  createdAt: Date
}
