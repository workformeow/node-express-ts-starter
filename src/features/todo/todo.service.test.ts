import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Todo } from '@/core/database/models'
import { createTables } from '@/core/database/models'
import { ConflictError, NotFoundError } from '@/core/error'
import { createTodoRepository } from './todo.repository'
import { createTodoService } from './todo.service'

const MISSING_ID = '00000000-0000-4000-8000-000000000000'

const setup = async (titles: string[] = []) => {
  const db = new DatabaseSync(':memory:')
  createTables(db)
  const todoRepo = createTodoRepository(db)

  const seeded: Todo[] = []
  for (const title of titles) seeded.push(await todoRepo.create({ title }))

  return { service: createTodoService({ todoRepo }), seeded }
}

describe('list', () => {
  it('returns every stored todo', async () => {
    const { service, seeded } = await setup(['Existing'])

    await expect(service.list()).resolves.toEqual(seeded)
  })
})

describe('getById', () => {
  it('returns the todo when it exists', async () => {
    const { service } = await setup(['Existing'])
    const list = await service.list()
    const existing = list[0]

    await expect(service.getById(existing.id)).resolves.toEqual(existing)
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup(['Existing'])

    await expect(service.getById(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('create', () => {
  it('creates a todo that starts as not done', async () => {
    const { service } = await setup(['Existing'])
    const todo = await service.create({ title: 'Write tests' })

    expect(todo).toMatchObject({ title: 'Write tests', done: false })
    expect(todo.id).toEqual(expect.any(String))
  })

  it('throws ConflictError when the title already exists', async () => {
    const { service, seeded } = await setup(['Existing'])
    const existing = seeded[0]

    await expect(service.create({ title: existing.title })).rejects.toBeInstanceOf(ConflictError)
  })
})

describe('toggle', () => {
  it('flips done on each call', async () => {
    const { service, seeded } = await setup(['Existing'])
    const existing = seeded[0]

    await expect(service.toggle(existing.id)).resolves.toMatchObject({ done: true })
    await expect(service.toggle(existing.id)).resolves.toMatchObject({ done: false })
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup(['Existing'])
    await expect(service.toggle(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('remove', () => {
  it('deletes the todo so it can no longer be found', async () => {
    const { service, seeded } = await setup(['Existing'])
    const existing = seeded[0]

    await service.remove(existing.id)
    await expect(service.getById(existing.id)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup(['Existing'])
    await expect(service.remove(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})
