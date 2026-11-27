import { Outlet, Link } from 'react-router-dom';
export default function AuthLayout() {
  return (
    <>
      <div className="brand-bar">
        <Link className="brand" to="/">
          Satta-<span>Matkaz</span>.com
        </Link>
      </div>
      <div className="nav-band">
        <Link to="/">HOME</Link>
      </div>
      <Outlet />
    </>
  );
}
