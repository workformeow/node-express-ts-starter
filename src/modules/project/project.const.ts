import { ERRORS } from '@/shared/consts'

export const PROJECT_MESSAGE = {
  ARCHIVED: 'Project is archived and read-only',
  NAME_TAKEN: ERRORS.alreadyExists('Project name'),
} as const
