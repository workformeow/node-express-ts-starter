import { describe, expect, it } from 'vitest'
import { createTestDb } from '@/core/testing'
import { createProjectModule, PROJECT_TABLE } from '@/modules/project'
import { createTodoModule } from './index'
import { TODO_TABLE } from './todo.model'
import { createTodoRepository } from './todo.repository'

const setup = async () => {
  const db = createTestDb(PROJECT_TABLE, TODO_TABLE)
  const project = createProjectModule(db)
  const home = await project.projectService.create({ name: 'Home' })
  const work = await project.projectService.create({ name: 'Work' })

  return { db, project, home, work, todoRepo: createTodoRepository(db) }
}

describe('createTodoModule', () => {
  it("T5: deleting a project deletes its todos and keeps other projects' todos", async () => {
    const { db, project, home, work, todoRepo } = await setup()
    createTodoModule(db, project)
    await todoRepo.create({ projectId: home.id, title: 'Buy milk' })
    await todoRepo.create({ projectId: work.id, title: 'Ship it' })

    await project.projectService.remove(home.id)

    const left = await todoRepo.findAll()
    expect(left.map((todo) => todo.title)).toEqual(['Ship it'])
  })

  it('without the T5 subscriber, the deferred foreign key keeps the project (safety net)', async () => {
    const { project, home, todoRepo } = await setup() // createTodoModule never called
    await todoRepo.create({ projectId: home.id, title: 'Buy milk' })

    await expect(project.projectService.remove(home.id)).rejects.toThrow(/FOREIGN KEY/)
    await expect(project.projectService.getById(home.id)).resolves.toMatchObject({ name: 'Home' })
    await expect(todoRepo.findAll()).resolves.toHaveLength(1)
  })
})
