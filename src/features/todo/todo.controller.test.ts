import express from 'express'
import { DatabaseSync } from 'node:sqlite'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import type { Todo } from '@/core/database/models'
import { createTables } from '@/core/database/models'
import { errorHandler } from '@/core/http'
import { ERRORS, HttpStatus } from '@/shared/consts'
import type { AppResponse } from '@/shared/types'
import { createTodoController } from './todo.controller'
import { createTodoRepository } from './todo.repository'
import { createTodoRouter } from './todo.routes'
import { createTodoService } from './todo.service'

const MISSING_ID = '00000000-0000-4000-8000-000000000000'

const buildApp = async (titles: string[] = []) => {
  const db = new DatabaseSync(':memory:')
  createTables(db)
  const todoRepo = createTodoRepository(db)

  const seeded: Todo[] = []
  for (const title of titles) seeded.push(await todoRepo.create({ title }))

  const app = express()
  app.use(express.json())
  app.use('/todos', createTodoRouter(createTodoController(createTodoService({ todoRepo }))))
  app.use(errorHandler)
  return { app, seeded }
}

describe('POST /todos', () => {
  it('returns 201 with the created todo and a trimmed title', async () => {
    const { app } = await buildApp()
    const res = await request(app).post('/todos').send({ title: '  Buy milk  ' })
    const body = res.body as AppResponse<Todo>

    expect(res.status).toBe(HttpStatus.CREATED)
    expect(body.data).toMatchObject({ title: 'Buy milk', done: false })
  })

  it('returns 422 when the title is blank', async () => {
    const { app } = await buildApp()
    const res = await request(app).post('/todos').send({ title: '   ' })
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
    expect(body.message).toBe(ERRORS.requiredField('Title'))
  })

  it('returns 409 when the title already exists', async () => {
    const { app, seeded } = await buildApp(['Existing'])
    const existing = seeded[0]

    const res = await request(app).post('/todos').send({ title: existing.title })

    expect(res.status).toBe(HttpStatus.CONFLICT)
  })
})

describe('GET /todos', () => {
  it('returns 200 with every todo', async () => {
    const { app, seeded } = await buildApp(['Existing'])
    const res = await request(app).get('/todos')
    const body = res.body as AppResponse<Todo[]>

    expect(res.status).toBe(HttpStatus.OK)
    expect(body.data).toMatchObject([{ id: seeded[0].id, title: 'Existing' }])
  })
})

describe('GET /todos/:id', () => {
  it('returns 422 when the id is not a UUID', async () => {
    const { app } = await buildApp()
    const res = await request(app).get('/todos/not-a-uuid')

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
  })

  it('returns 404 when the todo does not exist', async () => {
    const { app } = await buildApp(['Existing'])
    const res = await request(app).get(`/todos/${MISSING_ID}`)
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.NOT_FOUND)
    expect(body.message).toBe(ERRORS.notFound('Todo'))
  })
})

describe('PATCH /todos/:id/toggle', () => {
  it('returns 200 with done flipped', async () => {
    const { app, seeded } = await buildApp(['Existing'])
    const existing = seeded[0]

    const res = await request(app).patch(`/todos/${existing.id}/toggle`)
    const body = res.body as AppResponse<Todo>

    expect(res.status).toBe(HttpStatus.OK)
    expect(body.data?.done).toBe(true)
  })
})

describe('DELETE /todos/:id', () => {
  it('returns 200 and the todo is gone afterwards', async () => {
    const { app, seeded } = await buildApp(['Existing'])
    const existing = seeded[0]

    const res = await request(app).delete(`/todos/${existing.id}`)
    expect(res.status).toBe(HttpStatus.OK)

    const after = await request(app).get(`/todos/${existing.id}`)
    expect(after.status).toBe(HttpStatus.NOT_FOUND)
  })
})
