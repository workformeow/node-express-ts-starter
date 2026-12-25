import { describe, expect, it, vi } from 'vitest'
import { BusinessRuleError, ConflictError, NotFoundError } from '@/core/error'
import { createTestDb } from '@/core/testing'
import { createProjectModule } from './index'
import { PROJECT_MESSAGE } from './project.const'

const MISSING_ID = '00000000-0000-4000-8000-000000000000'

// The module wired as index.ts wires the app, on a fresh DB with its own bus
const setup = async () => {
  const db = await createTestDb()
  const { projectService, projectEvents } = createProjectModule(db)

  return { service: projectService, events: projectEvents }
}

describe('create', () => {
  it('creates an open project', async () => {
    const { service } = await setup()

    await expect(service.create({ name: 'Home' })).resolves.toMatchObject({
      name: 'Home',
      archived: false,
    })
  })

  it('P2: throws ConflictError when the name exists in another case', async () => {
    const { service } = await setup()
    await service.create({ name: 'Home' })

    await expect(service.create({ name: 'HOME' })).rejects.toBeInstanceOf(ConflictError)
  })
})

describe('concurrent writes', () => {
  it('P2: only one of two simultaneous creates gets the name', async () => {
    const { service } = await setup()

    const results = await Promise.allSettled([
      service.create({ name: 'Home' }),
      service.create({ name: 'home' }),
    ])

    expect(results).toEqual([
      expect.objectContaining({ status: 'fulfilled' }),
      {
        status: 'rejected',
        reason: new ConflictError(PROJECT_MESSAGE.NAME_TAKEN, { name: 'home' }),
      },
    ])
  })
})

describe('getById and getOpenById', () => {
  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup()

    await expect(service.getById(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
    await expect(service.getOpenById(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('P3: getOpenById refuses an archived project that getById still returns', async () => {
    const { service } = await setup()
    const project = await service.create({ name: 'Home' })
    await service.archive(project.id)

    await expect(service.getById(project.id)).resolves.toMatchObject({ archived: true })
    await expect(service.getOpenById(project.id)).rejects.toBeInstanceOf(BusinessRuleError)
  })
})

describe('rename', () => {
  it('renames an open project', async () => {
    const { service } = await setup()
    const project = await service.create({ name: 'Home' })

    await expect(service.rename(project.id, 'House')).resolves.toMatchObject({ name: 'House' })
  })

  it("P2: allows a change of case to the project's own name", async () => {
    const { service } = await setup()
    const project = await service.create({ name: 'Home' })

    await expect(service.rename(project.id, 'HOME')).resolves.toMatchObject({ name: 'HOME' })
  })

  it('P2: throws ConflictError when another project has the name', async () => {
    const { service } = await setup()
    await service.create({ name: 'Home' })
    const work = await service.create({ name: 'Work' })

    await expect(service.rename(work.id, 'home')).rejects.toBeInstanceOf(ConflictError)
  })

  it('P3: throws BusinessRuleError for an archived project', async () => {
    const { service } = await setup()
    const project = await service.create({ name: 'Home' })
    await service.archive(project.id)

    await expect(service.rename(project.id, 'House')).rejects.toBeInstanceOf(BusinessRuleError)
  })
})

describe('archive', () => {
  it('P4: archives, and archiving again still succeeds', async () => {
    const { service } = await setup()
    const project = await service.create({ name: 'Home' })

    await expect(service.archive(project.id)).resolves.toMatchObject({ archived: true })
    await expect(service.archive(project.id)).resolves.toMatchObject({ archived: true })
  })

  it('throws NotFoundError when the id is unknown', async () => {
    const { service } = await setup()

    await expect(service.archive(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('remove', () => {
  it('P5: deletes the project and publishes project.deleted with its id', async () => {
    const { service, events } = await setup()
    const project = await service.create({ name: 'Home' })
    const onDeleted = vi.fn<(payload: { projectId: string }) => void>()
    events.subscribe('project.deleted', onDeleted)

    await service.remove(project.id)

    expect(onDeleted).toHaveBeenCalledWith({ projectId: project.id })
    await expect(service.getById(project.id)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('P5: keeps the project when a subscriber fails (one transaction)', async () => {
    const { service, events } = await setup()
    const project = await service.create({ name: 'Home' })
    events.subscribe('project.deleted', () => {
      throw new Error('cleanup failed')
    })

    await expect(service.remove(project.id)).rejects.toThrow('cleanup failed')
    await expect(service.getById(project.id)).resolves.toEqual(project)
  })

  it('throws NotFoundError and publishes nothing when the id is unknown', async () => {
    const { service, events } = await setup()
    const onDeleted = vi.fn<() => void>()
    events.subscribe('project.deleted', onDeleted)

    await expect(service.remove(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError)
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
