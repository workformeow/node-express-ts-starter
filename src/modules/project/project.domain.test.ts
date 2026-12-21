import { describe, expect, it } from 'vitest'
import { BusinessRuleError, ConflictError } from '@/core/error'
import { archive, assertNameFree, assertOpen } from './project.domain'
import type { Project } from './project.model'

const makeProject = (fields: Partial<Project> = {}): Project => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Home',
  archived: false,
  createdAt: new Date(0),
  ...fields,
})

describe('assertNameFree', () => {
  it('P2: accepts a name no project has', () => {
    expect(() => assertNameFree('Home', null)).not.toThrow()
  })

  it('P2: refuses a name another project has', () => {
    const other = makeProject({ id: '00000000-0000-4000-8000-000000000002', name: 'home' })

    expect(() => assertNameFree('Home', other)).toThrow(ConflictError)
  })

  it("P2: accepts the project's own name when renaming it", () => {
    const own = makeProject({ name: 'home' })

    expect(() => assertNameFree('Home', own, own.id)).not.toThrow()
  })
})

describe('assertOpen', () => {
  it('P3: accepts an open project', () => {
    expect(() => assertOpen(makeProject({ archived: false }))).not.toThrow()
  })

  it('P3: refuses an archived project', () => {
    expect(() => assertOpen(makeProject({ archived: true }))).toThrow(BusinessRuleError)
  })
})

describe('archive', () => {
  it('P4: always yields archived, so archiving twice is fine', () => {
    expect(archive()).toEqual({ archived: true })
  })
})
