import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const signOut = () => {
    logout();
    qc.clear();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">Shree Traders</div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/orders">Sales orders</NavLink>
          <NavLink to="/invoices">Invoices</NavLink>
          <NavLink to="/customers">Customers</NavLink>
          <NavLink to="/products">Products and stock</NavLink>
          {isAdmin && <NavLink to="/activity">Activity log</NavLink>}
        </nav>
        <div className="sidebar-foot">
          <div>{user.name}</div>
          <div className="muted-light">{user.role === 'admin' ? 'Admin' : 'Sales user'}</div>
          <button className="btn btn-ghost-light" onClick={signOut}>Log out</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
