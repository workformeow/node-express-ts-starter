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

const notFound = (id: string) => new NotFoundError('Todo', { id })

export const createTodoService = ({ todoRepo, projectService }: TodoServiceDeps) => {
  const list = async (filter: TodoFilter = {}): Promise<Todo[]> => todoRepo.findAll(filter)

  const getById = async (id: string): Promise<Todo> => {
    const todo = await todoRepo.findById(id)
    if (!todo) throw notFound(id)

    return todo
  }

  const create = async (data: NewTodo): Promise<Todo> => {
    await projectService.getOpenById(data.projectId) // T3: 404, or 422 if archived (P3)
    todoDomain.assertTitleFree(data.title, await todoRepo.findByTitle(data.projectId, data.title))

    return todoRepo.create(data)
  }

  const toggle = async (id: string): Promise<Todo> => {
    const todo = await getById(id)
    const updated = await todoRepo.update(id, todoDomain.toggle(todo))
    if (!updated) throw notFound(id)

    return updated
  }

  const remove = async (id: string) => {
    const removed = await todoRepo.remove(id)
    if (!removed) throw notFound(id)
  }

  // T5: reacts to project.deleted, inside project's transaction (P5); returns how many
  const removeByProject = async (projectId: string): Promise<number> =>
    todoRepo.removeByProject(projectId)

  return { list, getById, create, toggle, remove, removeByProject }
}

export type TodoService = ReturnType<typeof createTodoService>
