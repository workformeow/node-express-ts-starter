import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createTestDb } from '@/core/testing'
import { PROJECT_TABLE } from './project.model'
import { createProjectRepository } from './project.repository'

const MISSING_ID = 'missing-id'

const makeRepo = () => createProjectRepository(createTestDb(PROJECT_TABLE))

describe('createProjectRepository', () => {
  it('creates an open project with a UUID', async () => {
    const repo = makeRepo()

    const project = await repo.create({ name: 'Home' })

    expect(z.uuid().safeParse(project.id).success).toBe(true)
    expect(project).toMatchObject({ name: 'Home', archived: false })
    expect(project.createdAt).toBeInstanceOf(Date)
  })

  it('reads a stored project back by id', async () => {
    const repo = makeRepo()
    const project = await repo.create({ name: 'Home' })

    await expect(repo.findById(project.id)).resolves.toEqual(project)
  })

  it('lists projects in creation order', async () => {
    const repo = makeRepo()
    await repo.create({ name: 'Home' })
    await repo.create({ name: 'Work' })

    const projects = await repo.findAll()

    expect(projects.map((project) => project.name)).toEqual(['Home', 'Work'])
  })

  it('P2: finds a project by name ignoring case', async () => {
    const repo = makeRepo()
    const project = await repo.create({ name: 'Home' })

    await expect(repo.findByName('HOME')).resolves.toEqual(project)
  })

  it('returns null when no project matches by id or name', async () => {
    const repo = makeRepo()

    await expect(repo.findById(MISSING_ID)).resolves.toBeNull()
    await expect(repo.findByName('Nowhere')).resolves.toBeNull()
  })

  it('maps archived 0/1 to a boolean and keeps the name', async () => {
    const repo = makeRepo()
    const project = await repo.create({ name: 'Home' })

    const updated = await repo.update(project.id, { archived: true })

    expect(updated).toMatchObject({ name: 'Home', archived: true })
  })

  it('changes the name and keeps archived', async () => {
    const repo = makeRepo()
    const project = await repo.create({ name: 'Home' })

    const updated = await repo.update(project.id, { name: 'House' })

    expect(updated).toMatchObject({ name: 'House', archived: false })
  })

  it('returns null when updating a missing project', async () => {
    const repo = makeRepo()

    await expect(repo.update(MISSING_ID, { name: 'House' })).resolves.toBeNull()
  })

  it('removes a project and returns true, or false when it is missing', async () => {
    const repo = makeRepo()
    const project = await repo.create({ name: 'Home' })

    await expect(repo.remove(project.id)).resolves.toBe(true)
    await expect(repo.remove(project.id)).resolves.toBe(false)
  })
})
