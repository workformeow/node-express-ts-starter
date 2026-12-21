import { db } from '@/core/database'
import { createTodoController } from './todo.controller'
import { createTodoRepository } from './todo.repository'
import { createTodoRouter } from './todo.routes'
import { createTodoService } from './todo.service'

const todoRepo = createTodoRepository(db)
const todoService = createTodoService({ todoRepo })
const todoController = createTodoController(todoService)

export const todoRouter = createTodoRouter(todoController)
