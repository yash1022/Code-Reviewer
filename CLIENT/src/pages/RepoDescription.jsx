import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import './RepoDescription.css'
import apiClient from '../shared/api/axios.js'  

function RepoDescription() {
  const { owner, repo } = useParams()
  const decodedOwner = owner ? decodeURIComponent(owner) : ''
  const decodedRepo = repo ? decodeURIComponent(repo) : ''
  const [pullRequests, setPullRequests] = useState([]);
  const [pullRequestsLoading, setPullRequestsLoading] = useState(false);
  const [pullRequestsError, setPullRequestsError] = useState('');
  const [reviewedFiles, setReviewedFiles] = useState([]);
  const [reviewedFilesLoading, setReviewedFilesLoading] = useState(false);
  const [reviewedFilesError, setReviewedFilesError] = useState('');

  const formatDate = (value) => {
    if (!value) {
      return 'Not available'
    }

    return new Date(value).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  useEffect(()=>{
    const fetchPullRequests = async()=>{
      if (!decodedOwner || !decodedRepo) {
        setPullRequestsError('Repository details are missing.')
        return
      }

      try {
        setPullRequestsLoading(true)
        setPullRequestsError('')

        const response = await apiClient.get(
          `features/repos/${encodeURIComponent(decodedOwner)}/${encodeURIComponent(decodedRepo)}/pulls`,
        )

        const responseData = response.data?.data
        setPullRequests(Array.isArray(responseData) ? responseData : [])
      } catch (error) {
        setPullRequests([])
        setPullRequestsError(
          error.response?.data?.message || 'Failed to load open pull requests.',
        )
      } finally {
        setPullRequestsLoading(false)
      }
    }

    fetchPullRequests()
  },[decodedOwner, decodedRepo])

  useEffect(() => {
    const fetchReviewedFiles = async () => {
      if (!decodedOwner || !decodedRepo) {
        setReviewedFilesError('Repository details are missing.')
        return
      }

      try {
        setReviewedFilesLoading(true)
        setReviewedFilesError('')

        const response = await apiClient.get(
          `features/repos/${encodeURIComponent(decodedOwner)}/${encodeURIComponent(decodedRepo)}/reviews`,
        )

        const responseData = response.data?.data
        setReviewedFiles(Array.isArray(responseData) ? responseData : [])
      } catch (error) {
        setReviewedFiles([])
        setReviewedFilesError(
          error.response?.data?.message || 'Failed to load reviewed files.',
        )
      } finally {
        setReviewedFilesLoading(false)
      }
    }

    fetchReviewedFiles()
  }, [decodedOwner, decodedRepo])

  const formatScore = (score) => {
    const numericScore = Number(score)

    return Number.isFinite(numericScore) ? `${numericScore}/10` : 'Not available'
  }

  return (
    <main className="repo-description-page">
      <div className="container">
        <header className="repo-description-header">
          <div>
            <p className="eyebrow">Repository overview</p>
            <h1>AI Code Reviewer</h1>
            <p className="subcopy">{decodedOwner}/{decodedRepo}</p>
          </div>
          <div className="repo-description-actions">
            <Link className="btn-secondary" to="/dashboard">
              Back to repos
            </Link>
            <Link className="btn-primary" to={`/repos/${encodeURIComponent(decodedOwner)}/${encodeURIComponent(decodedRepo)}`}>
              View files
            </Link>
          </div>
        </header>

        <section className="repo-description-grid">
          <div className="overview-panel reviewed-files-panel">
            <div className="panel-heading">
              <p className="panel-kicker">Reviewed Files</p>
              <h2>{reviewedFiles.length} files reviewed so far</h2>
            </div>

            {reviewedFilesLoading ? (
              <p className="repo-data-state">Loading reviewed files...</p>
            ) : reviewedFilesError ? (
              <p className="repo-data-state">{reviewedFilesError}</p>
            ) : reviewedFiles.length > 0 ? (
              <div className="reviewed-file-list">
                {reviewedFiles.map((file) => (
                  <Link
                    className="reviewed-file-card"
                    key={file.filePath}
                    to={`/repos/${encodeURIComponent(decodedOwner)}/${encodeURIComponent(decodedRepo)}/code/${encodeURIComponent(file.filePath)}`}
                  >
                    <div>
                      <strong>{file.filePath}</strong>
                      <span>{file.verdict?.replaceAll('_', ' ') || 'Review completed'}</span>
                    </div>
                    <span className="reviewed-file-score">{formatScore(file.score)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="repo-data-state">No files have been reviewed in this repository yet.</p>
            )}
          </div>

          <div className="overview-panel pull-requests-panel">
            <div className="panel-heading">
              <p className="panel-kicker">Open Pull Requests</p>
              <h2>{pullRequests.length} awaiting review</h2>
            </div>

            {pullRequestsLoading ? (
              <p className="repo-data-state">Loading open pull requests...</p>
            ) : pullRequestsError ? (
              <p className="repo-data-state">{pullRequestsError}</p>
            ) : pullRequests.length > 0 ? (
              <div className="pull-request-list">
                {pullRequests.map((pullRequest) => (
                  <article className="pull-request-card" key={pullRequest.number}>
                    <div className="pull-request-heading">
                      <div>
                        <span className="pull-request-number">#{pullRequest.number}</span>
                        <h3>{pullRequest.title}</h3>
                      </div>
                      <a
                        className="btn-secondary pull-request-link"
                        href={pullRequest.link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View on GitHub
                      </a>
                    </div>
                    <div className="pull-request-meta">
                      <span>Author: {pullRequest.author}</span>
                      <span>From: {pullRequest.sourceBranch}</span>
                      <span>Into: {pullRequest.targetBranch}</span>
                      <span>Created: {formatDate(pullRequest.createdAt)}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="repo-data-state">No open pull requests found.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

export default RepoDescription
