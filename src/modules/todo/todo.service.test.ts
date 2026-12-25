import { describe, expect, it } from 'vitest'
import { BusinessRuleError, ConflictError, NotFoundError } from '@/core/error'
import { createTestDb } from '@/core/testing'
import { createProjectModule } from '@/modules/project'
import { TODO_MESSAGE } from './todo.const'
import { createTodoRepository } from './todo.repository'
import { createTodoService } from './todo.service'

const MISSING_ID = '00000000-0000-4000-8000-000000000000'

// todo wired on a fresh DB with the real project module (no mocks)
const setup = async () => {
  const db = await createTestDb()
  const { projectService } = createProjectModule(db)
  const home = await projectService.create({ name: 'Home' })
  const service = createTodoService({ todoRepo: createTodoRepository(db), projectService })

  return { service, projectService, home }
}

describe('list', () => {
  it('returns every stored todo', async () => {
    const { service, home } = await setup()
    const todo = await service.create({ projectId: home.id, title: 'Buy milk' })

    await expect(service.list()).resolves.toEqual([todo])
  })

  it("returns only the filtered project's todos", async () => {
    const { service, projectService, home } = await setup()
    const work = await projectService.create({ name: 'Work' })
    await service.create({ projectId: home.id, title: 'Buy milk' })
    const shipIt = await service.create({ projectId: work.id, title: 'Ship it' })

    await expect(service.list({ projectId: work.id })).resolves.toEqual([shipIt])
  })
})

describe('getById', () => {
  it('returns the todo when it exists', async () => {
    const { service, home } = await setup()
    const todo = await service.create({ projectId: home.id, title: 'Buy milk' })

    await expect(service.getById(todo.id)).resolves.toEqual(todo)
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup()

    await expect(service.getById(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('create', () => {
  it('creates a todo in its project that starts as not done', async () => {
    const { service, home } = await setup()

    const todo = await service.create({ projectId: home.id, title: 'Buy milk' })

    expect(todo).toMatchObject({ projectId: home.id, title: 'Buy milk', done: false })
  })

  it('T2: throws ConflictError when the project already has the title', async () => {
    const { service, home } = await setup()
    await service.create({ projectId: home.id, title: 'Buy milk' })

    const duplicate = service.create({ projectId: home.id, title: 'Buy milk' })

    await expect(duplicate).rejects.toBeInstanceOf(ConflictError)
  })

  it('T2: only one of two simultaneous creates gets the title', async () => {
    const { service, home } = await setup()
    const data = { projectId: home.id, title: 'Buy milk' }

    const results = await Promise.allSettled([service.create(data), service.create(data)])

    expect(results).toEqual([
      expect.objectContaining({ status: 'fulfilled' }),
      {
        status: 'rejected',
        reason: new ConflictError(TODO_MESSAGE.TITLE_TAKEN, { title: data.title }),
      },
    ])
  })

  it('T2: accepts a title another project already has', async () => {
    const { service, projectService, home } = await setup()
    const work = await projectService.create({ name: 'Work' })
    await service.create({ projectId: home.id, title: 'Buy milk' })

    const todo = await service.create({ projectId: work.id, title: 'Buy milk' })

    expect(todo.projectId).toBe(work.id)
  })

  it('T3: throws NotFoundError when the project does not exist', async () => {
    const { service } = await setup()

    const create = service.create({ projectId: MISSING_ID, title: 'Buy milk' })

    await expect(create).rejects.toBeInstanceOf(NotFoundError)
  })

  it('T3: throws BusinessRuleError when the project is archived (P3)', async () => {
    const { service, projectService, home } = await setup()
    await projectService.archive(home.id)

    const create = service.create({ projectId: home.id, title: 'Buy milk' })

    await expect(create).rejects.toBeInstanceOf(BusinessRuleError)
  })
})

describe('toggle', () => {
  it('T4: flips done on each call', async () => {
    const { service, home } = await setup()
    const todo = await service.create({ projectId: home.id, title: 'Buy milk' })

    await expect(service.toggle(todo.id)).resolves.toMatchObject({ done: true })
    await expect(service.toggle(todo.id)).resolves.toMatchObject({ done: false })
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup()

    await expect(service.toggle(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('remove', () => {
  it('deletes the todo so it can no longer be found', async () => {
    const { service, home } = await setup()
    const todo = await service.create({ projectId: home.id, title: 'Buy milk' })

    await service.remove(todo.id)

    await expect(service.getById(todo.id)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup()

    await expect(service.remove(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('removeByProject', () => {
  it("T5: deletes the project's todos, keeps other projects' todos and returns the count", async () => {
    const { service, projectService, home } = await setup()
    const work = await projectService.create({ name: 'Work' })
    await service.create({ projectId: home.id, title: 'Buy milk' })
    await service.create({ projectId: home.id, title: 'Pay rent' })
    const shipIt = await service.create({ projectId: work.id, title: 'Ship it' })

    const removed = await service.removeByProject(home.id)

    expect(removed).toBe(2)
    await expect(service.list()).resolves.toEqual([shipIt])
  })

  it('returns 0 when the project has no todos', async () => {
    const { service, home } = await setup()

    await expect(service.removeByProject(home.id)).resolves.toBe(0)
  })
})
