import { Router } from 'express'
import { fetchContent, fetchDescription, fetchGithubRepos, fetchGithubTrees, prepareGithubRepo, fetchGithubPullRequests, fetchReviewedFiles, fetchGithubReposTest } from '../CONTROLLER/features.Controller.js'
import { authMiddleware } from '../MIDDLEWARE/auth.Middleware.js'
import { asyncHandler } from '../UTILS/asyncHandler.Utils.js'
import rateLimiter from '../MIDDLEWARE/rateLimiter.Middleware.js'


const router = Router()

router.get('/', (req, res) => {
  res.json({ ok: true, service: 'feature' })
})

router.get('/repos', authMiddleware ,rateLimiter, asyncHandler(fetchGithubRepos));  
router.get('/repos/:owner/:repo/trees', authMiddleware, rateLimiter, asyncHandler(fetchGithubTrees)); 
router.post('/repos/:owner/:repo/prepare', authMiddleware, rateLimiter, asyncHandler(prepareGithubRepo));
router.get('/repos/:owner/:repo/pulls', authMiddleware, rateLimiter, asyncHandler(fetchGithubPullRequests));
router.get('/repos/:owner/:repo/reviews', authMiddleware, rateLimiter, asyncHandler(fetchReviewedFiles));
router.get('/repos/:owner/:repo/:path/content',authMiddleware,rateLimiter,asyncHandler(fetchContent));
router.get('/repos/:repo/desc',authMiddleware,rateLimiter,asyncHandler(fetchDescription));
router.get('/repos/test',rateLimiter,asyncHandler(fetchGithubReposTest));



export default router;
