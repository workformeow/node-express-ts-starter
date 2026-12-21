import type { Todo } from '@/core/database/models'
import { ConflictError, NotFoundError } from '@/core/error'
import { ERRORS } from '@/shared/consts'
import type { TodoRepository } from './todo.repository'
import type { NewTodo } from './todo.type'

export interface TodoServiceDeps {
  todoRepo: TodoRepository
}

export const createTodoService = ({ todoRepo }: TodoServiceDeps) => {
  const getById = async (id: string) => {
    const todo = await todoRepo.findById(id)
    if (!todo) throw new NotFoundError('Todo', { id })

    return todo
  }

  const list = async (): Promise<Todo[]> => todoRepo.findAll()

  const create = async (data: NewTodo) => {
    if (await todoRepo.findByTitle(data.title)) {
      throw new ConflictError(ERRORS.alreadyExists('Todo title'), {
        title: data.title,
      })
    }
    return todoRepo.create(data)
  }

  const toggle = async (id: string): Promise<Todo> => {
    const todo = await getById(id) // needs the current `done` to flip it
    const updated = await todoRepo.update(id, { done: !todo.done })
    if (!updated) throw new NotFoundError('Todo', { id })

    return updated
  }

  const remove = async (id: string) => {
    if (!(await todoRepo.remove(id))) throw new NotFoundError('Todo', { id })
  }

  return { list, getById, create, toggle, remove }
}

export type TodoService = ReturnType<typeof createTodoService>
