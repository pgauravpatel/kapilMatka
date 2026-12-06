import { useCallback, useEffect, useState } from 'react';
import api, { apiError } from '../services/api';
import { useAuth } from '../app/providers/AuthProvider';
import { Link } from 'react-router-dom';
import './AdminDashboard.css';

const blankAdmin = { username: '', email: '', mobile: '', password: '' };
const blankMarket = {
  name: '', slug: '', openTime: '', closeTime: '',
  owner: { username: '', email: '', mobile: '', password: '' },
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [userPage, setUserPage] = useState(1);
  const [userPages, setUserPages] = useState(1);
  const [adminForm, setAdminForm] = useState(blankAdmin);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [adminEditForm, setAdminEditForm] = useState({ username: '', email: '', mobile: '', password: '' });
  const [marketForm, setMarketForm] = useState(blankMarket);
  const [socialContacts, setSocialContacts] = useState({ whatsappNumber: '', telegramChannelUrl: '' });
  const [savingSocialContacts, setSavingSocialContacts] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isSuperadmin = user?.role === 'superadmin';

  const load = useCallback(async () => {
    setError('');
    try {
      const requests = [
        api.get('/admin/users', { params: { search, limit: 100, page: userPage } }),
        api.get('/markets/manage'),
      ];
      if (isSuperadmin) requests.push(api.get('/admin/admins'), api.get('/social-contacts'));
      const [usersResult, marketsResult, adminsResult, socialContactsResult] = await Promise.allSettled(requests);
      const errors = [];
      if (usersResult.status === 'fulfilled') {
        setUsers(usersResult.value.data.data.users || []);
        setUserPages(usersResult.value.data.data.pagination?.pages || 1);
      } else errors.push(apiError(usersResult.reason));
      if (marketsResult.status === 'fulfilled') {
        setMarkets(marketsResult.value.data.data.markets || []);
      } else errors.push(apiError(marketsResult.reason));
      if (adminsResult?.status === 'fulfilled') {
        setAdmins(adminsResult.value.data.data.users || []);
      } else if (adminsResult?.status === 'rejected') errors.push(apiError(adminsResult.reason));
      if (socialContactsResult?.status === 'fulfilled') {
        setSocialContacts(socialContactsResult.value.data.data.socialContacts);
      } else if (socialContactsResult?.status === 'rejected') errors.push(apiError(socialContactsResult.reason));
      setError(errors.join(' '));
    } catch (requestError) {
      setError(apiError(requestError));
    }
  }, [isSuperadmin, search, userPage]);

  useEffect(() => { load(); }, [load]);

  const updateUserRole = async (target, role) => {
    setError('');
    setMessage('');
    try {
      await api.patch(`/admin/users/${target._id}/role`, { role });
      setMessage(`${target.username} is now ${role === 'expert' ? 'an Expert User' : 'a Normal User'}.`);
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const updateUserStatus = async (target, status) => {
    setError('');
    try {
      await api.patch(`/admin/users/${target._id}/status`, { status });
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const createAdmin = async (event) => {
    event.preventDefault();
    if (creatingAdmin) return;
    setError('');
    setMessage('');
    setCreatingAdmin(true);
    try {
      await api.post('/admin/admins', adminForm);
      setAdminForm(blankAdmin);
      setMessage('Admin account created.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setCreatingAdmin(false);
    }
  };

  const updateAdminStatus = async (admin, status) => {
    setError('');
    try {
      await api.patch(`/admin/admins/${admin._id}`, { status });
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const editAdmin = (admin) => {
    setEditingAdmin(admin._id);
    setAdminEditForm({ username: admin.username, email: admin.email, mobile: admin.mobile, password: '' });
  };

  const saveAdminEdit = async (event) => {
    event.preventDefault();
    setError('');
    const changes = { username: adminEditForm.username, email: adminEditForm.email, mobile: adminEditForm.mobile };
    if (adminEditForm.password) changes.password = adminEditForm.password;
    try {
      await api.patch(`/admin/admins/${editingAdmin}`, changes);
      setEditingAdmin(null);
      setMessage('Admin account updated.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const deleteAdmin = async (admin) => {
    if (!window.confirm(`Delete admin account ${admin.username}?`)) return;
    setError('');
    try {
      await api.delete(`/admin/admins/${admin._id}`);
      setMessage('Admin account deleted.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const createMarket = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/markets', marketForm);
      setMarketForm(blankMarket);
      setMessage('Market and Market Owner account created.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const deactivateMarket = async (market) => {
    if (!window.confirm(`Deactivate ${market.name} and its Market Owner account?`)) return;
    setError('');
    try {
      await api.delete(`/markets/${market._id}`);
      setMessage('Market deactivated.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const setMarketActive = async (market, isActive) => {
    setError('');
    try {
      await api.patch(`/markets/${market._id}`, { isActive });
      setMessage(isActive ? 'Market activated.' : 'Market deactivated.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const saveSocialContacts = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSavingSocialContacts(true);
    try {
      const result = await api.put('/social-contacts', socialContacts);
      setSocialContacts(result.data.data.socialContacts);
      setMessage('Social contact settings saved.');
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingSocialContacts(false);
    }
  };

  const setOwnerField = (field, value) => {
    setMarketForm(current => ({ ...current, owner: { ...current.owner, [field]: value } }));
  };

  return (
    <main className="page-wrap">
      <h1>{isSuperadmin ? 'Superadmin' : 'Admin'} Management</h1>
      {isSuperadmin && <p><Link className="secondary-btn" to="/admin/email-configuration">Email Configuration</Link></p>}
      {error && <div className="panel error-text" role="alert">{error}</div>}
      {message && <div className="panel" role="status">{message}</div>}

      {isSuperadmin && <section className="panel">
        <h2>Social Contact Settings</h2>
        <form onSubmit={saveSocialContacts} className="admin-form">
          <label>WhatsApp number with country code
            <input className="input" type="tel" autoComplete="off" placeholder="+919876543210" value={socialContacts.whatsappNumber} onChange={event => setSocialContacts({ ...socialContacts, whatsappNumber: event.target.value })} maxLength={20} />
          </label>
          <label>Telegram channel link
            <input className="input" type="url" autoComplete="url" placeholder="https://t.me/channelname" value={socialContacts.telegramChannelUrl} onChange={event => setSocialContacts({ ...socialContacts, telegramChannelUrl: event.target.value })} maxLength={500} />
          </label>
          <button className="primary-btn" type="submit" disabled={savingSocialContacts}>{savingSocialContacts ? 'Saving...' : 'Save Social Contacts'}</button>
        </form>
      </section>}

      <section className="panel">
        <h2>User and Permission Management</h2>
        <input className="input" placeholder="Search username, email, or mobile" value={search} onChange={event => { setSearch(event.target.value); setUserPage(1); }} />
        <div className="chart-table-wrap">
          <table className="chart-table">
            <thead><tr><th>Username</th><th>Email</th><th>Mobile</th><th>Role</th><th>Status</th><th>Permission</th><th>Actions</th></tr></thead>
            <tbody>{users.map(target => {
              const isNormalAccount = ['user', 'expert'].includes(target.role);
              return <tr key={target._id}>
                <td>{target.username}</td><td>{target.email}</td><td>{target.mobile}</td>
                <td>{target.role}</td><td>{target.status}</td>
                <td>{target.role === 'expert' || target.expertsForumPostingEnabled ? 'Guessing + Expert forums' : 'Guessing forum'}</td>
                <td>{isNormalAccount ? <div className="admin-actions">
                  <select className="input" aria-label={`Role for ${target.username}`} value={target.role} onChange={event => updateUserRole(target, event.target.value)}>
                    <option value="user">Normal User</option><option value="expert">Expert User</option>
                  </select>
                  <select className="input" aria-label={`Status for ${target.username}`} value={target.status} onChange={event => updateUserStatus(target, event.target.value)}>
                    <option value="active">Active</option><option value="disabled">Deactivated</option><option value="banned">Banned</option>
                  </select>
                </div> : 'Managed separately'}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {users.length === 0 && <p>No users found.</p>}
        {userPages > 1 && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 10 }}>
          <button className="secondary-btn" disabled={userPage <= 1} onClick={() => setUserPage(page => page - 1)}>Previous</button>
          <span>Page {userPage} of {userPages}</span>
          <button className="secondary-btn" disabled={userPage >= userPages} onClick={() => setUserPage(page => page + 1)}>Next</button>
        </div>}
      </section>

      {isSuperadmin && <section className="panel">
        <h2>Admin Accounts</h2>
        <form onSubmit={createAdmin} className="admin-form">
          <input className="input" placeholder="Username" autoComplete="off" value={adminForm.username} onChange={event => setAdminForm({ ...adminForm, username: event.target.value })} required minLength={3} maxLength={30} />
          <input className="input" placeholder="Email" type="email" autoComplete="off" value={adminForm.email} onChange={event => setAdminForm({ ...adminForm, email: event.target.value })} required />
          <input className="input" placeholder="Mobile" autoComplete="off" value={adminForm.mobile} onChange={event => setAdminForm({ ...adminForm, mobile: event.target.value })} required />
          <input className="input" placeholder="Temporary password" type="password" autoComplete="new-password" value={adminForm.password} onChange={event => setAdminForm({ ...adminForm, password: event.target.value })} required minLength={8} maxLength={72} />
          <button className="primary-btn" type="submit" disabled={creatingAdmin}>{creatingAdmin ? 'Creating Admin...' : 'Create Admin'}</button>
        </form>
        <div className="chart-table-wrap">
          <table className="chart-table">
            <thead><tr><th>Username</th><th>Email</th><th>Mobile</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{admins.map(admin => <tr key={admin._id}>
              <td>{admin.username}</td><td>{admin.email}</td><td>{admin.mobile}</td><td>{admin.status}</td>
              <td><button className="secondary-btn" onClick={() => editAdmin(admin)}>Edit</button>{' '}
                <button className="secondary-btn" onClick={() => updateAdminStatus(admin, admin.status === 'active' ? 'disabled' : 'active')}>{admin.status === 'active' ? 'Deactivate' : 'Activate'}</button>{' '}
                <button className="secondary-btn" onClick={() => deleteAdmin(admin)}>Delete</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        {editingAdmin && <form onSubmit={saveAdminEdit} className="admin-form">
          <input className="input" aria-label="Admin username" value={adminEditForm.username} onChange={event => setAdminEditForm({ ...adminEditForm, username: event.target.value })} required minLength={3} maxLength={30} />
          <input className="input" aria-label="Admin email" type="email" value={adminEditForm.email} onChange={event => setAdminEditForm({ ...adminEditForm, email: event.target.value })} required />
          <input className="input" aria-label="Admin mobile" value={adminEditForm.mobile} onChange={event => setAdminEditForm({ ...adminEditForm, mobile: event.target.value })} required />
          <input className="input" aria-label="Reset admin password (optional)" type="password" autoComplete="new-password" placeholder="New password (optional)" value={adminEditForm.password} onChange={event => setAdminEditForm({ ...adminEditForm, password: event.target.value })} minLength={8} maxLength={72} />
          <button className="primary-btn">Save Admin Changes</button>
          <button type="button" className="secondary-btn" onClick={() => setEditingAdmin(null)}>Cancel</button>
        </form>}
        {admins.length === 0 && <p>No Admin accounts have been created.</p>}
      </section>}

      <section className="panel">
        <h2>Create Market and Market Owner</h2>
        <form onSubmit={createMarket} className="admin-form">
          <input className="input" placeholder="Market name" value={marketForm.name} onChange={event => setMarketForm({ ...marketForm, name: event.target.value })} required />
          <input className="input" placeholder="Market slug (e.g. kalyan-morning)" value={marketForm.slug} onChange={event => setMarketForm({ ...marketForm, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} required />
          <input className="input" placeholder="Open time (optional)" value={marketForm.openTime} onChange={event => setMarketForm({ ...marketForm, openTime: event.target.value })} />
          <input className="input" placeholder="Close time (optional)" value={marketForm.closeTime} onChange={event => setMarketForm({ ...marketForm, closeTime: event.target.value })} />
          <h3>Market Owner login</h3>
          <input className="input" placeholder="Owner username" autoComplete="off" value={marketForm.owner.username} onChange={event => setOwnerField('username', event.target.value)} required minLength={3} maxLength={30} />
          <input className="input" placeholder="Owner email" type="email" autoComplete="off" value={marketForm.owner.email} onChange={event => setOwnerField('email', event.target.value)} required />
          <input className="input" placeholder="Owner mobile" autoComplete="off" value={marketForm.owner.mobile} onChange={event => setOwnerField('mobile', event.target.value)} required />
          <input className="input" placeholder="Owner password" type="password" autoComplete="new-password" value={marketForm.owner.password} onChange={event => setOwnerField('password', event.target.value)} required minLength={8} maxLength={72} />
          <button className="primary-btn">Create Market</button>
        </form>
      </section>

      <section className="panel">
        <h2>Markets</h2>
        <div className="chart-table-wrap">
          <table className="chart-table">
            <thead><tr><th>Market</th><th>Slug</th><th>Market Owner</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{markets.map(market => <tr key={market._id}>
              <td>{market.name}</td><td>{market.slug}</td><td>{market.owner?.username || 'Unassigned'}</td><td>{market.isActive ? 'Active' : 'Inactive'}</td>
              <td>{market.isActive
                ? <button className="secondary-btn" onClick={() => deactivateMarket(market)}>Deactivate</button>
                : <button className="secondary-btn" onClick={() => setMarketActive(market, true)}>Activate</button>}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
