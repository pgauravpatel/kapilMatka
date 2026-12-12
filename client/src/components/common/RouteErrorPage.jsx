import { Link, useRouteError } from 'react-router-dom';

export default function RouteErrorPage() {
  const error = useRouteError();
  const status = error?.status;

  return (
    <main className="route-error-page">
      <div className="route-error-card" role="alert">
        <h1>{status ? `Error ${status}` : 'Page could not be loaded'}</h1>
        <p>
          Something went wrong while loading this page. Reload it to try again.
        </p>
        <div className="route-error-actions">
          <button
            className="primary-btn"
            onClick={() => window.location.reload()}
            type="button"
          >
            Reload page
          </button>
          <Link className="secondary-btn" to="/">
            Go to home
          </Link>
        </div>
      </div>
    </main>
  );
}
