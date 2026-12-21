import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { errorHandler } from '@/core/http'
import { createTestDb } from '@/core/testing'
import { createProjectModule, PROJECT_TABLE } from '@/modules/project'
import { ERRORS, HttpStatus } from '@/shared/consts'
import type { AppResponse } from '@/shared/types'
import { createTodoModule } from './index'
import { TODO_TABLE } from './todo.model'
import type { Todo } from './todo.model'

const MISSING_ID = '00000000-0000-4000-8000-000000000000'

// The todo router on a fresh DB, wired exactly as index.ts wires the app
const buildApp = async () => {
  const db = createTestDb(PROJECT_TABLE, TODO_TABLE)
  const project = createProjectModule(db)
  const { todoRouter } = createTodoModule(db, project)
  const home = await project.projectService.create({ name: 'Home' })

  const app = express()
  app.use(express.json())
  app.use('/todos', todoRouter)
  app.use(errorHandler)
  return { app, home, projectService: project.projectService }
}

const createTodo = async (app: express.Express, projectId: string, title = 'Buy milk') => {
  const res = await request(app).post('/todos').send({ projectId, title })
  return (res.body as AppResponse<Todo>).data as Todo
}

describe('POST /todos', () => {
  it('returns 201 with the created todo and a trimmed title', async () => {
    const { app, home } = await buildApp()

    const res = await request(app).post('/todos').send({ projectId: home.id, title: '  Buy milk ' })
    const body = res.body as AppResponse<Todo>

    expect(res.status).toBe(HttpStatus.CREATED)
    expect(body.data).toMatchObject({ projectId: home.id, title: 'Buy milk', done: false })
  })

  it('T1: returns 422 when the title is blank', async () => {
    const { app, home } = await buildApp()

    const res = await request(app).post('/todos').send({ projectId: home.id, title: '   ' })
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
    expect(body.message).toBe(ERRORS.requiredField('Title'))
  })

  it('returns 422 when projectId is not a UUID', async () => {
    const { app } = await buildApp()

    const res = await request(app).post('/todos').send({ projectId: 'nope', title: 'Buy milk' })

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
  })

  it('T2: returns 409 when the project already has the title', async () => {
    const { app, home } = await buildApp()
    await createTodo(app, home.id)

    const res = await request(app).post('/todos').send({ projectId: home.id, title: 'Buy milk' })

    expect(res.status).toBe(HttpStatus.CONFLICT)
  })

  it('T3: returns 404 when the project does not exist', async () => {
    const { app } = await buildApp()

    const res = await request(app).post('/todos').send({ projectId: MISSING_ID, title: 'Buy milk' })
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.NOT_FOUND)
    expect(body.message).toBe(ERRORS.notFound('Project'))
  })

  it('T3: returns 422 when the project is archived', async () => {
    const { app, home, projectService } = await buildApp()
    await projectService.archive(home.id)

    const res = await request(app).post('/todos').send({ projectId: home.id, title: 'Buy milk' })

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
  })
})

describe('GET /todos', () => {
  it('returns 200 with every todo', async () => {
    const { app, home } = await buildApp()
    const todo = await createTodo(app, home.id)

    const res = await request(app).get('/todos')
    const body = res.body as AppResponse<Todo[]>

    expect(res.status).toBe(HttpStatus.OK)
    expect(body.data).toMatchObject([{ id: todo.id, title: 'Buy milk' }])
  })

  it("returns 200 with only the filtered project's todos", async () => {
    const { app, home, projectService } = await buildApp()
    const work = await projectService.create({ name: 'Work' })
    await createTodo(app, home.id, 'Buy milk')
    await createTodo(app, work.id, 'Ship it')

    const res = await request(app).get('/todos').query({ projectId: work.id })
    const body = res.body as AppResponse<Todo[]>

    expect(res.status).toBe(HttpStatus.OK)
    expect(body.data?.map((todo) => todo.title)).toEqual(['Ship it'])
  })

  it('returns 422 when the projectId filter is not a UUID', async () => {
    const { app } = await buildApp()

    const res = await request(app).get('/todos').query({ projectId: 'nope' })

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
  })
})

describe('GET /todos/:id', () => {
  it('returns 422 when the id is not a UUID', async () => {
    const { app } = await buildApp()

    const res = await request(app).get('/todos/not-a-uuid')

    expect(res.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY)
  })

  it('returns 404 when the todo does not exist', async () => {
    const { app } = await buildApp()

    const res = await request(app).get(`/todos/${MISSING_ID}`)
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.NOT_FOUND)
    expect(body.message).toBe(ERRORS.notFound('Todo'))
  })
})

describe('PATCH /todos/:id/toggle', () => {
  it('T4: returns 200 with done flipped', async () => {
    const { app, home } = await buildApp()
    const todo = await createTodo(app, home.id)

    const res = await request(app).patch(`/todos/${todo.id}/toggle`)
    const body = res.body as AppResponse<Todo>

    expect(res.status).toBe(HttpStatus.OK)
    expect(body.data?.done).toBe(true)
  })
})

describe('DELETE /todos/:id', () => {
  it('returns 200 and the todo is gone afterwards', async () => {
    const { app, home } = await buildApp()
    const todo = await createTodo(app, home.id)

    const res = await request(app).delete(`/todos/${todo.id}`)
    const after = await request(app).get(`/todos/${todo.id}`)

    expect(res.status).toBe(HttpStatus.OK)
    expect(after.status).toBe(HttpStatus.NOT_FOUND)
  })
})
