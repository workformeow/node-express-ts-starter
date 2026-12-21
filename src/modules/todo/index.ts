import { createTables, db } from '@/core/database'
import { createTodoController } from './todo.controller'
import { TODO_TABLE } from './todo.model'
import { createTodoRepository } from './todo.repository'
import { createTodoRouter } from './todo.routes'
import { createTodoService } from './todo.service'

createTables(db, TODO_TABLE)

const todoRepo = createTodoRepository(db)
const todoService = createTodoService({ todoRepo })
const todoController = createTodoController(todoService)

export const todoRouter = createTodoRouter(todoController)
export type { Todo } from './todo.model'
