import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ConflictError } from '@/core/error'
import { createTestDb } from '@/core/testing'
import { createProjectRepository } from './project.repository'

const MISSING_ID = 'missing-id'

const makeRepo = async () => createProjectRepository(await createTestDb())

describe('createProjectRepository', () => {
  it('creates an open project with a UUID', async () => {
    const repo = await makeRepo()

    const project = await repo.create({ name: 'Home' })

    expect(z.uuid().safeParse(project.id).success).toBe(true)
    expect(project).toMatchObject({ name: 'Home', archived: false })
    expect(project.createdAt).toBeInstanceOf(Date)
  })

  it('reads a stored project back by id', async () => {
    const repo = await makeRepo()
    const project = await repo.create({ name: 'Home' })

    await expect(repo.findById(project.id)).resolves.toEqual(project)
  })

  it('lists projects in creation order', async () => {
    const repo = await makeRepo()
    await repo.create({ name: 'Home' })
    await repo.create({ name: 'Work' })

    const projects = await repo.findAll()

    expect(projects.map((project) => project.name)).toEqual(['Home', 'Work'])
  })

  it('P2: finds a project by name ignoring case', async () => {
    const repo = await makeRepo()
    const project = await repo.create({ name: 'Home' })

    await expect(repo.findByName('HOME')).resolves.toEqual(project)
  })

  it('P2: the unique index refuses a duplicate name on create and rename', async () => {
    const repo = await makeRepo()
    await repo.create({ name: 'Home' })
    const work = await repo.create({ name: 'Work' })

    await expect(repo.create({ name: 'HOME' })).rejects.toBeInstanceOf(ConflictError)
    await expect(repo.update(work.id, { name: 'home' })).rejects.toBeInstanceOf(ConflictError)
  })

  it('returns null when no project matches by id or name', async () => {
    const repo = await makeRepo()

    await expect(repo.findById(MISSING_ID)).resolves.toBeNull()
    await expect(repo.findByName('Nowhere')).resolves.toBeNull()
  })

  it('maps archived 0/1 to a boolean and keeps the name', async () => {
    const repo = await makeRepo()
    const project = await repo.create({ name: 'Home' })

    const updated = await repo.update(project.id, { archived: true })

    expect(updated).toMatchObject({ name: 'Home', archived: true })
  })

  it('changes the name and keeps archived', async () => {
    const repo = await makeRepo()
    const project = await repo.create({ name: 'Home' })

    const updated = await repo.update(project.id, { name: 'House' })

    expect(updated).toMatchObject({ name: 'House', archived: false })
  })

  it('returns null when updating a missing project', async () => {
    const repo = await makeRepo()

    await expect(repo.update(MISSING_ID, { name: 'House' })).resolves.toBeNull()
  })

  it('removes a project and returns true, or false when it is missing', async () => {
    const repo = await makeRepo()
    const project = await repo.create({ name: 'Home' })

    await expect(repo.remove(project.id)).resolves.toBe(true)
    await expect(repo.remove(project.id)).resolves.toBe(false)
  })
})
