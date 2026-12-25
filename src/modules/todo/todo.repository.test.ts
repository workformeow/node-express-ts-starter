import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ConflictError } from '@/core/error'
import { createTestDb } from '@/core/testing'
import { createProjectModule } from '@/modules/project'
import { createTodoRepository } from './todo.repository'
import type { Todo } from './todo.model'

const MISSING_ID = 'missing-id'

// A repo on a fresh DB, plus two projects to file todos under
const setup = async () => {
  const db = await createTestDb()
  const { projectService } = createProjectModule(db)
  const home = await projectService.create({ name: 'Home' })
  const work = await projectService.create({ name: 'Work' })

  return { db, repo: createTodoRepository(db), home, work }
}

describe('createTodoRepository', () => {
  it('creates an undone todo with a UUID in its project', async () => {
    const { repo, home } = await setup()

    const todo = await repo.create({ projectId: home.id, title: 'Buy milk' })

    expect(z.uuid().safeParse(todo.id).success).toBe(true)
    expect(todo).toMatchObject({ projectId: home.id, title: 'Buy milk', done: false })
    expect(todo.createdAt).toBeInstanceOf(Date)
  })

  it('reads a stored todo back by id', async () => {
    const { repo, home } = await setup()

    const todo = await repo.create({ projectId: home.id, title: 'Buy milk' })

    await expect(repo.findById(todo.id)).resolves.toEqual(todo)
  })

  it('returns an empty list when there are no todos', async () => {
    const { repo } = await setup()

    await expect(repo.findAll()).resolves.toEqual([])
  })

  it('lists every stored todo without a filter', async () => {
    const { repo, home, work } = await setup()
    await repo.create({ projectId: home.id, title: 'Buy milk' })
    await repo.create({ projectId: work.id, title: 'Ship it' })

    const todos: Todo[] = await repo.findAll()

    expect(todos.map((todo) => todo.title)).toEqual(['Buy milk', 'Ship it'])
  })

  it("lists only one project's todos when filtered by projectId", async () => {
    const { repo, home, work } = await setup()
    await repo.create({ projectId: home.id, title: 'Buy milk' })
    await repo.create({ projectId: work.id, title: 'Ship it' })

    const todos = await repo.findAll({ projectId: work.id })

    expect(todos.map((todo) => todo.title)).toEqual(['Ship it'])
  })

  it('T2: finds a todo by title within its project only', async () => {
    const { repo, home, work } = await setup()
    const todo = await repo.create({ projectId: home.id, title: 'Buy milk' })

    await expect(repo.findByTitle(home.id, 'Buy milk')).resolves.toEqual(todo)
    await expect(repo.findByTitle(work.id, 'Buy milk')).resolves.toBeNull()
  })

  it('T2: the unique index refuses a duplicate title on create and update', async () => {
    const { repo, home } = await setup()
    await repo.create({ projectId: home.id, title: 'Buy milk' })
    const rent = await repo.create({ projectId: home.id, title: 'Pay rent' })

    const create = repo.create({ projectId: home.id, title: 'Buy milk' })
    const update = repo.update(rent.id, { title: 'Buy milk' })

    await expect(create).rejects.toBeInstanceOf(ConflictError)
    await expect(update).rejects.toBeInstanceOf(ConflictError)
  })

  it('returns null when no todo matches by id', async () => {
    const { repo } = await setup()

    await expect(repo.findById(MISSING_ID)).resolves.toBeNull()
  })

  it('changes the title and keeps done', async () => {
    const { repo, home } = await setup()
    const todo = await repo.create({ projectId: home.id, title: 'Buy milk' })

    const updated = await repo.update(todo.id, { title: 'Buy oat milk' })

    expect(updated).toMatchObject({ title: 'Buy oat milk', done: false })
  })

  it('changes done and keeps the title', async () => {
    const { repo, home } = await setup()
    const todo = await repo.create({ projectId: home.id, title: 'Buy milk' })

    const updated = await repo.update(todo.id, { done: true })

    expect(updated).toMatchObject({ title: 'Buy milk', done: true })
  })

  it('returns null when updating a missing todo', async () => {
    const { repo } = await setup()

    await expect(repo.update(MISSING_ID, { done: true })).resolves.toBeNull()
  })

  it('removes a todo and returns true', async () => {
    const { repo, home } = await setup()
    const todo = await repo.create({ projectId: home.id, title: 'Buy milk' })

    await expect(repo.remove(todo.id)).resolves.toBe(true)
    await expect(repo.findById(todo.id)).resolves.toBeNull()
  })

  it('returns false when removing a missing todo', async () => {
    const { repo } = await setup()

    await expect(repo.remove(MISSING_ID)).resolves.toBe(false)
  })

  it("T5: removes only one project's todos and returns how many", async () => {
    const { repo, home, work } = await setup()
    await repo.create({ projectId: home.id, title: 'Buy milk' })
    await repo.create({ projectId: home.id, title: 'Water plants' })
    await repo.create({ projectId: work.id, title: 'Ship it' })

    const removed = await repo.removeByProject(home.id)

    expect(removed).toBe(2)
    expect((await repo.findAll()).map((todo) => todo.title)).toEqual(['Ship it'])
  })

  it('refuses a todo whose project does not exist (foreign key)', async () => {
    const { repo } = await setup()

    await expect(repo.create({ projectId: MISSING_ID, title: 'Orphan' })).rejects.toThrow(
      /foreign key/i
    )
  })

  it('stores titles with quotes as plain text', async () => {
    const { repo, home } = await setup()
    const title = `"O'Brien's list"`

    const todo = await repo.create({ projectId: home.id, title })

    await expect(repo.findByTitle(home.id, title)).resolves.toEqual(todo)
  })
})
