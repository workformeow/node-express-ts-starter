import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '@/app'
import type { Project } from '@/modules/project'
import { HttpStatus } from '@/shared/consts'
import type { AppResponse } from '@/shared/types'

const app = createApp()
const PROJECTS_PATH = '/projects'

describe('projects API', () => {
  it('runs a project through create → rename → archive → delete', async () => {
    const created = await request(app).post(PROJECTS_PATH).send({ name: 'E2E project journey' })
    expect(created.status).toBe(HttpStatus.CREATED)
    const { id } = (created.body as AppResponse<Project>).data as Project

    const renamed = await request(app)
      .patch(`${PROJECTS_PATH}/${id}`)
      .send({ name: 'E2E project journey, renamed' })
    expect((renamed.body as AppResponse<Project>).data?.name).toBe('E2E project journey, renamed')

    const archived = await request(app).patch(`${PROJECTS_PATH}/${id}/archive`)
    expect((archived.body as AppResponse<Project>).data?.archived).toBe(true)

    const removed = await request(app).delete(`${PROJECTS_PATH}/${id}`)
    expect(removed.status).toBe(HttpStatus.OK)

    const gone = await request(app).get(`${PROJECTS_PATH}/${id}`)
    expect(gone.status).toBe(HttpStatus.NOT_FOUND)
  })
})
