import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="loading" style={{ textAlign: 'center' }}>
      <div>
        <h1 className="display display--lg">Page not found</h1>
        <p className="muted" style={{ margin: '12px 0 20px' }}>
          That address doesn’t exist.
        </p>
        <Link className="btn" href="/studio">
          Go to the studio
        </Link>
      </div>
    </div>
  );
}
