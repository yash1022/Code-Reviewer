import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './Dashboard.css'
import apiClient from '../shared/api/axios.js'

function Dashboard() {
  const [repositories, setRepositories] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [showNext, setShowNext] = useState(false);
    const [showPrev, setShowPrev] = useState(false);

    const fetchRepos = useCallback(async(page)=>{
      try {
        setLoading(true);
        setError('');

        const result = await apiClient.get("features/repos",{
          params:{
            page: page || 1,
            limit:10
          }
        });

        const {
          data: responseData,
          pagination: paginationData = {},
          message,
        } = result.data;

        console.log(message);

        const data = Array.isArray(responseData)
          ? responseData
          : responseData
              ? [responseData]
              : [];

        setShowNext(paginationData.hasNextPage);
        setShowPrev(paginationData.hasPrevPage);
        setPage(paginationData.currentPage || 1);


        

        setRepositories(data);
      } catch {
        setError('Failed to load repository details.');
        setRepositories([]);
      } finally {
        setLoading(false);
      }
    }, [])

    useEffect(()=> {
        const timerId = window.setTimeout(() => {
          fetchRepos(1);
        }, 0);

        return () => window.clearTimeout(timerId);
    },[fetchRepos]);

    const formatDate = (value) => {
      if (!value) {
        return 'Not available';
      }

      return new Date(value).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }

    const handleRefresh = () => {
      fetchRepos(page);
    }

    const handleNextPage = ()=>{

      if(showNext)
      {
        const nextPage = page+1;
        fetchRepos(nextPage);
      }

    }


    const handlePrevPage = ()=>{
      if(showPrev)
      {
        const prevPage = page-1;
        fetchRepos(prevPage);
      }
    }


    
  return (
    <div className="dashboard-page">
      <div className="container">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">Dashboard</p>
            <h1>Your GitHub repositories</h1>
            <h1>Page {page}</h1>
            <p className="subcopy">
              Live repository cards from GitHub for the connected account.
            </p>
          </div>
          <button className="btn-secondary" type="button" onClick={handleRefresh}>
            Refresh repos
          </button>
        </header>

        <section className="repo-grid">
          {loading ? (
            <div className="repo-card repo-card-state">Loading repository details...</div>
          ) : error ? (
            <div className="repo-card repo-card-state">{error}</div>
          ) : repositories.length > 0 ? (
            repositories.map((repo) => {
              const owner = repo.owner?.login || repo.full_name?.split('/')?.[0]
              const repoPath = owner && repo.name
                ? `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo.name)}`
                : '/dashboard'
              const repoDescriptionPath = owner && repo.name
                ? `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo.name)}/description`
                : '/dashboard'

              return (
              <article
                className="repo-card"
                key={repo.id ?? repo.node_id ?? repo.full_name ?? repo.html_url}
              >
                <div className="repo-title-row">
                  <div>
                    <p className="repo-owner">{repo.owner?.login || repo.full_name?.split('/')?.[0] || 'GitHub'}</p>
                    <h3>{repo.name}</h3>
                  </div>
                  <span className="repo-pill">{repo.private ? 'Private' : 'Public'}</span>
                </div>

                <div className="repo-meta">
                  <span>{repo.language || 'Language not set'}</span>
                  <span className="repo-divider"></span>
                  <span>Updated {formatDate(repo.updated_at)}</span>
                </div>

                <div className="repo-footer">
                  <span>Created {formatDate(repo.created_at)}</span>
                  <span>ID: {repo.id}</span>
                </div>

                <div className="repo-actions">
                  <Link className="btn-primary repo-action" to={repoDescriptionPath}>
                    View overview
                  </Link>
                  <Link className="btn-secondary repo-action" to={repoPath}>
                    View files
                  </Link>
                </div>
              </article>
              )
            })
          ) : (
            <div className="repo-card repo-card-state">No repository data available.</div>
          )}
        </section>

        <div className="pagination-controls pagination-controls-bottom" aria-label="Repository pagination controls">
          {showPrev && (
            <button className="btn-secondary" type="button" onClick={handlePrevPage}>
              Previous
            </button>
          )}
          {showNext && (
            <button className="btn-secondary" type="button" onClick={handleNextPage} disabled={loading}>
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default Dashboard
