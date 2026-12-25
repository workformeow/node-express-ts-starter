import { BusinessRuleError, ConflictError } from '@/core/error'
import { PROJECT_MESSAGE } from './project.const'
import type { Project } from './project.model'
import type { ProjectChanges } from './project.type'

// P2: ('Home', null) → ok; ('Home', project 'home') → ConflictError, unless that project is ownId
export const assertNameFree = (name: string, match: Project | null, ownId?: string) => {
  if (match && match.id !== ownId) {
    throw new ConflictError(PROJECT_MESSAGE.NAME_TAKEN, { name })
  }
}

// P3: { archived: true } → BusinessRuleError; { archived: false } → ok
export const assertOpen = (project: Project) => {
  if (project.archived) {
    throw new BusinessRuleError(PROJECT_MESSAGE.ARCHIVED, { projectId: project.id })
  }
}

// P4: any project → { archived: true } (archiving twice is fine)
export const archive = (): ProjectChanges => ({ archived: true })
