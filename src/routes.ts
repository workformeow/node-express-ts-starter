import { Router } from 'express'
import { docsRouter } from '@/modules/docs'
import { healthRouter } from '@/modules/health'
import { projectRouter } from '@/modules/project'
import { todoRouter } from '@/modules/todo'

const router = Router()

router.use('/health', healthRouter)
router.use('/projects', projectRouter)
router.use('/todos', todoRouter)
router.use('/docs', docsRouter)

router.get('/', (_req, res) => res.redirect('/docs'))

export const mainRoutes = router
