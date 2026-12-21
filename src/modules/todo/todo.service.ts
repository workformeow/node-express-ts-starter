import { NotFoundError } from '@/core/error'
import type { ProjectService } from '@/modules/project'
import * as todoDomain from './todo.domain'
import type { Todo } from './todo.model'
import type { TodoRepository } from './todo.repository'
import type { NewTodo, TodoFilter } from './todo.type'

export interface TodoServiceDeps {
  todoRepo: TodoRepository
  projectService: Pick<ProjectService, 'getOpenById'>
}

export const createTodoService = ({ todoRepo, projectService }: TodoServiceDeps) => {
  const getById = async (id: string) => {
    const todo = await todoRepo.findById(id)
    if (!todo) throw new NotFoundError('Todo', { id })

    return todo
  }

  const list = async (filter: TodoFilter = {}): Promise<Todo[]> => todoRepo.findAll(filter)

  const create = async (data: NewTodo) => {
    await projectService.getOpenById(data.projectId) // T3: 404, or 422 if archived (P3)
    const match = await todoRepo.findByTitle(data.projectId, data.title)
    todoDomain.assertTitleFree(data.title, match)

    return todoRepo.create(data)
  }

  const toggle = async (id: string): Promise<Todo> => {
    const todo = await getById(id)
    const updated = await todoRepo.update(id, todoDomain.toggle(todo))
    if (!updated) throw new NotFoundError('Todo', { id })

    return updated
  }

  const remove = async (id: string) => {
    if (!(await todoRepo.remove(id))) throw new NotFoundError('Todo', { id })
  }

  return { list, getById, create, toggle, remove }
}

export type TodoService = ReturnType<typeof createTodoService>
