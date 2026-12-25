import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { errorHandler } from '@/core/http'
import { createTestDb } from '@/core/testing'
import { ERRORS, HttpStatus } from '@/shared/consts'
import type { AppResponse } from '@/shared/types'
import { createProjectModule } from './index'
import { PROJECT_MESSAGE } from './project.const'
import type { Project } from './project.model'

const MISSING_ID = '00000000-0000-4000-8000-000000000000'

const buildApp = async () => {
  const { projectRouter } = createProjectModule(await createTestDb())

  const app = express()
  app.use(express.json())
  app.use('/projects', projectRouter)
  app.use(errorHandler)
  return app
}

const createProject = async (app: express.Express, name = 'Home') => {
  const res = await request(app).post('/projects').send({ name })
  return (res.body as AppResponse<Project>).data as Project
}

describe('POST /projects', () => {
  it('returns 201 with the created project and a trimmed name', async () => {
    const app = await buildApp()

    const res = await request(app).post('/projects').send({ name: '  Home ' })
    const body = res.body as AppResponse<Project>

    expect(res.status).toBe(HttpStatus.CREATED)
    expect(body.data).toMatchObject({ name: 'Home', archived: false })
  })

  it('P1: returns 422 when the name is blank', async () => {
    const app = await buildApp()

    const res = await request(app).post('/projects').send({ name: ' ' })
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
    expect(body.message).toBe(ERRORS.requiredField('Name'))
  })

  it('P2: returns 409 when the name exists in another case', async () => {
    const app = await buildApp()
    await createProject(app, 'Home')

    const res = await request(app).post('/projects').send({ name: 'home' })

    expect(res.status).toBe(HttpStatus.CONFLICT)
  })
})

describe('GET /projects and /projects/:id', () => {
  it('returns 200 with every project, then one by id', async () => {
    const app = await buildApp()
    const project = await createProject(app)

    const all = await request(app).get('/projects')
    const one = await request(app).get(`/projects/${project.id}`)

    expect((all.body as AppResponse<Project[]>).data).toMatchObject([{ id: project.id }])
    expect((one.body as AppResponse<Project>).data).toMatchObject({ id: project.id })
  })

  it('returns 404 for an unknown id and 422 for a non-UUID', async () => {
    const app = await buildApp()

    const missing = await request(app).get(`/projects/${MISSING_ID}`)
    const invalid = await request(app).get('/projects/not-a-uuid')

    expect(missing.status).toBe(HttpStatus.NOT_FOUND)
    expect(invalid.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
  })
})

describe('PATCH /projects/:id', () => {
  it('returns 200 with the new name', async () => {
    const app = await buildApp()
    const project = await createProject(app)

    const res = await request(app).patch(`/projects/${project.id}`).send({ name: 'House' })

    expect(res.status).toBe(HttpStatus.OK)
    expect((res.body as AppResponse<Project>).data?.name).toBe('House')
  })

  it('P3: returns 422 with the archived message for an archived project', async () => {
    const app = await buildApp()
    const project = await createProject(app)
    await request(app).patch(`/projects/${project.id}/archive`)

    const res = await request(app).patch(`/projects/${project.id}`).send({ name: 'House' })
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
    expect(body.message).toBe(PROJECT_MESSAGE.ARCHIVED)
  })
})

describe('PATCH /projects/:id/archive', () => {
  it('P4: returns 200 with archived true', async () => {
    const app = await buildApp()
    const project = await createProject(app)

    const res = await request(app).patch(`/projects/${project.id}/archive`)

    expect(res.status).toBe(HttpStatus.OK)
    expect((res.body as AppResponse<Project>).data?.archived).toBe(true)
  })
})

describe('DELETE /projects/:id', () => {
  it('returns 200 and the project is gone afterwards', async () => {
    const app = await buildApp()
    const project = await createProject(app)

    const res = await request(app).delete(`/projects/${project.id}`)
    const after = await request(app).get(`/projects/${project.id}`)

    expect(res.status).toBe(HttpStatus.OK)
    expect(after.status).toBe(HttpStatus.NOT_FOUND)
  })

  it('returns 404 when the project does not exist', async () => {
    const app = await buildApp()

    const res = await request(app).delete(`/projects/${MISSING_ID}`)

    expect(res.status).toBe(HttpStatus.NOT_FOUND)
  })
})
