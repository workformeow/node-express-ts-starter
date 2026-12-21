import { describe, expect, it } from 'vitest'
import { ConflictError } from '@/core/error'
import { assertTitleFree, toggle } from './todo.domain'
import type { Todo } from './todo.model'

const makeTodo = (fields: Partial<Todo> = {}): Todo => ({
  id: '00000000-0000-4000-8000-000000000001',
  projectId: '00000000-0000-4000-8000-0000000000aa',
  title: 'Buy milk',
  done: false,
  createdAt: new Date(0),
  ...fields,
})

describe('assertTitleFree', () => {
  it('T2: accepts a title no todo has', () => {
    expect(() => assertTitleFree('Buy milk', null)).not.toThrow()
  })

  it('T2: refuses a title another todo has, naming it in metadata', () => {
    const match = makeTodo({ title: 'Buy milk' })

    const check = () => assertTitleFree('Buy milk', match)

    expect(check).toThrow(ConflictError)
    expect(check).toThrow(expect.objectContaining({ metadata: { title: 'Buy milk' } }))
  })
})

describe('toggle', () => {
  it('T4: marks an undone todo done', () => {
    expect(toggle(makeTodo({ done: false }))).toEqual({ done: true })
  })

  it('T4: marks a done todo undone', () => {
    expect(toggle(makeTodo({ done: true }))).toEqual({ done: false })
  })
})
