import { Link, useLocation } from 'react-router-dom';

const baseTabs = [
  { id: 'settings', label: 'Settings', to: '/admin' },
  { id: 'users', label: 'Users', to: '/admin?tab=users' },
  { id: 'markets', label: 'Markets', to: '/admin?tab=markets' },
];

export default function AdminDashboardTabs({ isSuperadmin, activeTab }) {
  const location = useLocation();
  const tabs = isSuperadmin
    ? [...baseTabs, { id: 'admins', label: 'Admin Accounts', to: '/admin?tab=admins' }, { id: 'email', label: 'Email Configuration', to: '/admin/email-configuration' }]
    : baseTabs;
  const selectedTab = location.pathname === '/admin/email-configuration' ? 'email' : activeTab;

  return (
    <nav className="admin-dashboard-tabs" aria-label="Admin dashboard sections">
      {tabs.map(tab => (
        <Link
          key={tab.id}
          to={tab.to}
          className={selectedTab === tab.id ? 'is-active' : ''}
          aria-current={selectedTab === tab.id ? 'page' : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}