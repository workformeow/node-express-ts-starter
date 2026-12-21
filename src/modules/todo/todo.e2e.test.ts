import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '@/app'
import type { Project } from '@/modules/project'
import type { Todo } from '@/modules/todo'
import { HttpStatus } from '@/shared/consts'
import type { AppResponse } from '@/shared/types'

const app = createApp()

describe('todos API', () => {
  it('runs a todo through create → read → toggle → delete', async () => {
    const project = await request(app).post('/projects').send({ name: 'E2E todo journey' })
    const projectId = ((project.body as AppResponse<Project>).data as Project).id

    const created = await request(app).post('/todos').send({ projectId, title: 'Smoke test' })
    expect(created.status).toBe(HttpStatus.CREATED)
    const { id } = (created.body as AppResponse<Todo>).data as Todo

    const found = await request(app).get(`/todos/${id}`)
    expect((found.body as AppResponse<Todo>).data?.title).toBe('Smoke test')

    const toggled = await request(app).patch(`/todos/${id}/toggle`)
    expect((toggled.body as AppResponse<Todo>).data?.done).toBe(true)

    const removed = await request(app).delete(`/todos/${id}`)
    expect(removed.status).toBe(HttpStatus.OK)

    const gone = await request(app).get(`/todos/${id}`)
    expect(gone.status).toBe(HttpStatus.NOT_FOUND)
  })

  it("T5: deleting a project through the API deletes its todos (app's real wiring)", async () => {
    const project = await request(app).post('/projects').send({ name: 'E2E project deletion' })
    const projectId = ((project.body as AppResponse<Project>).data as Project).id
    const created = await request(app).post('/todos').send({ projectId, title: 'Goes with it' })
    const { id } = (created.body as AppResponse<Todo>).data as Todo

    const removed = await request(app).delete(`/projects/${projectId}`)
    expect(removed.status).toBe(HttpStatus.OK)

    const gone = await request(app).get(`/todos/${id}`)
    expect(gone.status).toBe(HttpStatus.NOT_FOUND)
  })
})
