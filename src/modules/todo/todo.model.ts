export const TODO_TABLE = `CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL
)`

export interface Todo {
  id: string
  title: string
  done: boolean
  createdAt: Date
}
