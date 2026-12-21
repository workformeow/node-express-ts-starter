// projectId: deferred FK, checked at commit, so P5 can delete the project before T5 deletes its todos
export const TODO_TABLE = `CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  projectId TEXT NOT NULL REFERENCES projects(id) DEFERRABLE INITIALLY DEFERRED,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL
)`

export interface Todo {
  id: string
  projectId: string
  title: string
  done: boolean
  createdAt: Date
}
