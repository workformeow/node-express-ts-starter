import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { ERRORS, HttpStatus, SUCCESS } from '@/shared/consts'
import type { AppResponse } from '@/shared/types'
import { createApp } from './app'

const app = createApp()

describe('createApp', () => {
  it('serves /health', async () => {
    const res = await request(app).get('/health')
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.OK)
    expect(body.message).toBe(SUCCESS.OK)
  })

  it('turns a malformed JSON body into a 400', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Content-Type', 'application/json')
      .send('{"title": ')
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.BAD_REQUEST)
    expect(body.message).toBe(ERRORS.INVALID_JSON_BODY)
  })

  it('turns a body over the size limit into a 413', async () => {
    const res = await request(app)
      .post('/todos')
      .send({ title: 'x'.repeat(200_000) })
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.PAYLOAD_TOO_LARGE)
    expect(body.message).toBe(ERRORS.PAYLOAD_TOO_LARGE)
  })

  it('turns an unsupported body charset into a 415', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Content-Type', 'application/json; charset=latin1')
      .send('{}')
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
    expect(body.message).toBe(ERRORS.UNSUPPORTED_BODY_ENCODING)
  })

  it('turns an unsupported body encoding into a 415', async () => {
    const res = await request(app)
      .post('/todos')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'unknown')
      .send('{}')
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
    expect(body.message).toBe(ERRORS.UNSUPPORTED_BODY_ENCODING)
  })

  it('turns a badly encoded URL into a 400', async () => {
    const res = await request(app).get('/todos/%E0%A4%A')
    const body = res.body as AppResponse<undefined>

    expect(res.status).toBe(HttpStatus.BAD_REQUEST)
    expect(body.message).toBe(ERRORS.INVALID_URL)
  })

  it('returns a JSON 404 for an unknown path', async () => {
    const notFound = await request(app).get('/unknown')
    const body = notFound.body as AppResponse<undefined>

    expect(notFound.status).toBe(HttpStatus.NOT_FOUND)
    expect(body.message).toBe(ERRORS.notFound('Route'))
  })

  it('returns a JSON 404 for a method the route does not have', async () => {
    const notFound = await request(app).put('/todos/1')
    const body = notFound.body as AppResponse<undefined>

    expect(notFound.status).toBe(HttpStatus.NOT_FOUND)
    expect(body.message).toBe(ERRORS.notFound('Route'))
  })
})
