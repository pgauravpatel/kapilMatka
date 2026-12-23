import { Fragment, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { apiError } from '../services/api';
import { useAuth } from '../app/providers/AuthProvider';
import AdminDashboardTabs from '../components/admin/AdminDashboardTabs';
import './AdminDashboard.css';

const RichTextEditor = lazy(() => import('../components/common/RichTextEditor'));
const blankAdmin = { username: '', email: '', mobile: '', password: '' };
const blankFreeGame = { date: '', title: '', notice: '', label: 'OPEN TO CLOSE', rowsText: '' };
const blankMarket = {
  name: '', slug: '', openTime: '', closeTime: '', resultDays: 7,
  owner: { username: '', email: '', mobile: '', password: '' },
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [userCounts, setUserCounts] = useState({ total: 0, active: 0 });
  const [admins, setAdmins] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [composerForumType, setComposerForumType] = useState('guessing');
  const [composerSettings, setComposerSettings] = useState({ guessing: { ankLimit: 10, jodiLimit: 10, panelLimit: 10 }, experts: { ankLimit: 10, jodiLimit: 10, panelLimit: 10 } });
  const [savingComposerSettings, setSavingComposerSettings] = useState(false);
  const [userPage, setUserPage] = useState(1);
  const [userPages, setUserPages] = useState(1);
  const [adminForm, setAdminForm] = useState(blankAdmin);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [adminEditForm, setAdminEditForm] = useState({ username: '', email: '', mobile: '', password: '' });
  const [marketForm, setMarketForm] = useState(blankMarket);
  const [socialContacts, setSocialContacts] = useState({ whatsappNumber: '', telegramChannelUrl: '' });
  const [savingSocialContacts, setSavingSocialContacts] = useState(false);
  const [goldenAnk, setGoldenAnk] = useState('');
  const [savingGoldenAnk, setSavingGoldenAnk] = useState(false);
  const [noticeBoard, setNoticeBoard] = useState({ content: '', footerText: '', phoneNumber: '' });
  const [savingNoticeBoard, setSavingNoticeBoard] = useState(false);
  const [freeGameSections, setFreeGameSections] = useState([]);
  const [freeGameForm, setFreeGameForm] = useState(blankFreeGame);
  const [editingFreeGame, setEditingFreeGame] = useState(null);
  const [savingFreeGame, setSavingFreeGame] = useState(false);
  const [editingMarketHighlight, setEditingMarketHighlight] = useState(null);
  const [marketHighlightContent, setMarketHighlightContent] = useState('');
  const [savingMarketHighlight, setSavingMarketHighlight] = useState(false);
  const [savingHighlightToggle, setSavingHighlightToggle] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isSuperadmin = user?.role === 'superadmin';
  const requestedTab = searchParams.get('tab');
  const allowedTabs = isSuperadmin ? ['settings', 'users', 'markets', 'admins'] : ['settings', 'users', 'markets'];
  const activeTab = allowedTabs.includes(requestedTab) ? requestedTab : 'settings';

  const load = useCallback(async () => {
    setError('');
    try {
      const requests = [
        api.get('/admin/users', { params: { search, limit: 100, page: userPage } }),
        api.get('/markets/manage'),
        api.get('/results/live'),
        api.get('/free-games/manage'),
        api.get('/notice-board'),
        api.get('/forum-composer-settings/guessing'),
        api.get('/forum-composer-settings/experts'),
      ];
      if (isSuperadmin) requests.push(api.get('/admin/admins'), api.get('/social-contacts'));
      const [usersResult, marketsResult, liveResultsResult, freeGamesResult, noticeBoardResult, guessingComposerResult, expertsComposerResult, adminsResult, socialContactsResult] = await Promise.allSettled(requests);
      const errors = [];
      if (usersResult.status === 'fulfilled') {
        setUsers(usersResult.value.data.data.users || []);
        setUserCounts(usersResult.value.data.data.counts || { total: 0, active: 0 });
        setUserPages(usersResult.value.data.data.pagination?.pages || 1);
      } else errors.push(apiError(usersResult.reason));
      if (marketsResult.status === 'fulfilled') {
        setMarkets(marketsResult.value.data.data.markets || []);
      } else errors.push(apiError(marketsResult.reason));
      if (liveResultsResult.status === 'fulfilled') {
        const currentGoldenAnk = liveResultsResult.value.data.data.entries?.find(entry => entry.key === 'golden-ank');
        setGoldenAnk(currentGoldenAnk?.result || '');
      }
      if (freeGamesResult.status === 'fulfilled') {
        setFreeGameSections(freeGamesResult.value.data.data.sections || []);
      } else errors.push(apiError(freeGamesResult.reason));
      if (noticeBoardResult.status === 'fulfilled') {
        setNoticeBoard(noticeBoardResult.value.data.data.noticeBoard);
      } else errors.push(apiError(noticeBoardResult.reason));
      const nextComposerSettings = {};
      if (guessingComposerResult.status === 'fulfilled') nextComposerSettings.guessing = guessingComposerResult.value.data.data.settings;
      else errors.push(apiError(guessingComposerResult.reason));
      if (expertsComposerResult.status === 'fulfilled') nextComposerSettings.experts = expertsComposerResult.value.data.data.settings;
      else errors.push(apiError(expertsComposerResult.reason));
      if (nextComposerSettings.guessing && nextComposerSettings.experts) setComposerSettings(nextComposerSettings);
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

  const toggleMarketHighlight = async (market, isHighlighted) => {
    setError('');
    setSavingHighlightToggle(market._id);
    try {
      const result = await api.patch(`/markets/${market._id}`, { isHighlighted });
      const updatedMarket = result.data.data.market;
      setMarkets(current => current.map(item => item._id === market._id ? { ...item, isHighlighted: updatedMarket.isHighlighted } : item));
      setMessage(`${market.name} row ${isHighlighted ? 'highlighted' : 'highlight removed'}.`);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingHighlightToggle(null);
    }
  };

  const editMarketHighlight = (market) => {
    setEditingMarketHighlight(market._id);
    setMarketHighlightContent(market.highlightDetails || '');
  };

  const saveMarketHighlight = async (event, market) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSavingMarketHighlight(true);
    try {
      const result = await api.patch(`/markets/${market._id}`, { highlightDetails: marketHighlightContent });
      const updatedMarket = result.data.data.market;
      setMarkets(current => current.map(item => item._id === market._id ? { ...item, highlightDetails: updatedMarket.highlightDetails } : item));
      setEditingMarketHighlight(null);
      setMessage(`${market.name} details saved.`);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingMarketHighlight(false);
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

  const saveGoldenAnk = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSavingGoldenAnk(true);
    try {
      const result = await api.patch('/results/live/golden-ank', { result: goldenAnk });
      setGoldenAnk(result.data.data.goldenAnk);
      setMessage('Golden Ank updated.');
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingGoldenAnk(false);
    }
  };

  const saveNoticeBoard = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSavingNoticeBoard(true);
    try {
      const result = await api.put('/notice-board', noticeBoard);
      setNoticeBoard(result.data.data.noticeBoard);
      setMessage('Notice Board updated.');
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingNoticeBoard(false);
    }
  };

  const saveFreeGame = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSavingFreeGame(true);
    const rows = freeGameForm.rowsText
      .split(/\r?\n/)
      .map(row => row.trim())
      .filter(Boolean)
      .map(row => row.split(/[\s,]+/).filter(Boolean));
    const payload = {
      date: freeGameForm.date,
      title: freeGameForm.title,
      notice: freeGameForm.notice,
      label: freeGameForm.label,
      rows,
    };
    try {
      if (editingFreeGame) {
        await api.patch(`/free-games/${editingFreeGame}`, payload);
        setMessage('Game section updated.');
      } else {
        await api.post('/free-games', payload);
        setMessage('Game section added.');
      }
      setFreeGameForm(blankFreeGame);
      setEditingFreeGame(null);
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingFreeGame(false);
    }
  };

  const editFreeGame = (section) => {
    setEditingFreeGame(section._id);
    setFreeGameForm({
      date: section.date,
      title: section.title,
      notice: section.notice || '',
      label: section.label || 'OPEN TO CLOSE',
      rowsText: (section.rows || []).map(row => row.join(' ')).join('\n'),
    });
  };

  const deleteFreeGame = async (section) => {
    if (!window.confirm(`Delete the ${section.title} game section?`)) return;
    setError('');
    setMessage('');
    try {
      await api.delete(`/free-games/${section._id}`);
      if (editingFreeGame === section._id) {
        setEditingFreeGame(null);
        setFreeGameForm(blankFreeGame);
      }
      setMessage('Game section deleted.');
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const setOwnerField = (field, value) => {
    setMarketForm(current => ({ ...current, owner: { ...current.owner, [field]: value } }));
  };

  const saveComposerSettings = async (event) => {
    event.preventDefault();
    setSavingComposerSettings(true);
    setError('');
    setMessage('');
    try {
      const settings = composerSettings[composerForumType];
      await api.put(`/forum-composer-settings/${composerForumType}`, settings);
      setMessage(`${composerForumType === 'guessing' ? 'Guessing' : 'Expert'} post field limits saved.`);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSavingComposerSettings(false);
    }
  };

  return (
    <main className="page-wrap">
      <h1>{isSuperadmin ? 'Superadmin' : 'Admin'} Management</h1>
      <AdminDashboardTabs isSuperadmin={isSuperadmin} activeTab={activeTab} />
      {error && <div className="panel error-text" role="alert">{error}</div>}
      {message && <div className="panel" role="status">{message}</div>}

      {activeTab === 'settings' && <div className="admin-tab-content">
      <section className="panel">
        <h2>Forum Post Composer</h2>
        <form onSubmit={saveComposerSettings} className="admin-form">
          <label>Forum type
            <select className="input" value={composerForumType} onChange={event => setComposerForumType(event.target.value)}>
              <option value="guessing">Guessing forum</option><option value="experts">Expert forum</option>
            </select>
          </label>
          {[
            ['ankLimit', 'Maximum Ank fields'],
            ['jodiLimit', 'Maximum Jodi fields'],
            ['panelLimit', 'Maximum Panel fields'],
          ].map(([field, label]) => <label key={field}>{label}
            <input className="input" type="number" min="0" max="10" step="1" value={composerSettings[composerForumType][field]} onChange={event => setComposerSettings(current => ({ ...current, [composerForumType]: { ...current[composerForumType], [field]: Number(event.target.value) } }))} required />
          </label>)}
          <button className="primary-btn" type="submit" disabled={savingComposerSettings}>{savingComposerSettings ? 'Saving...' : 'Save Forum Limits'}</button>
        </form>
      </section>
      <section className="panel">
        <h2>Notice Board</h2>
        <form onSubmit={saveNoticeBoard} className="admin-form notice-board-form">
          <label className="notice-board-content-field">Notice text
            <textarea className="input" value={noticeBoard.content} onChange={event => setNoticeBoard({ ...noticeBoard, content: event.target.value })} rows={8} maxLength={4000} required />
          </label>
          <label>Text below Call Now
            <input className="input" value={noticeBoard.footerText} onChange={event => setNoticeBoard({ ...noticeBoard, footerText: event.target.value })} maxLength={200} />
          </label>
          <label>Call Now phone / WhatsApp number
            <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+919876543210" value={noticeBoard.phoneNumber} onChange={event => setNoticeBoard({ ...noticeBoard, phoneNumber: event.target.value })} minLength={7} maxLength={20} required />
          </label>
          <button className="primary-btn" type="submit" disabled={savingNoticeBoard}>{savingNoticeBoard ? 'Saving...' : 'Save Notice Board'}</button>
        </form>
      </section>

      <section className="panel">
        <h2>Golden Ank</h2>
        <form onSubmit={saveGoldenAnk} className="admin-form">
          <label>Golden Ank result
            <input className="input" aria-label="Golden Ank result" inputMode="numeric" autoComplete="off" placeholder="2-7-0-5" value={goldenAnk} onChange={event => setGoldenAnk(event.target.value)} pattern="[0-9]-[0-9]-[0-9]-[0-9]" title="Enter four digits separated by hyphens, for example 2-7-0-5" required />
          </label>
          <button className="primary-btn" type="submit" disabled={savingGoldenAnk}>{savingGoldenAnk ? 'Saving...' : 'Save Golden Ank'}</button>
        </form>
      </section>

      <section className="panel">
        <h2>Free Open Close Game Zone</h2>
        <form onSubmit={saveFreeGame} className="admin-form free-game-form">
          <label>Date
            <input className="input" type="date" value={freeGameForm.date} onChange={event => setFreeGameForm({ ...freeGameForm, date: event.target.value })} required />
          </label>
          <label>Game title
            <input className="input" value={freeGameForm.title} onChange={event => setFreeGameForm({ ...freeGameForm, title: event.target.value })} maxLength={80} required />
          </label>
          <label>Result label
            <input className="input" value={freeGameForm.label} onChange={event => setFreeGameForm({ ...freeGameForm, label: event.target.value })} maxLength={80} required />
          </label>
          <label>Announcement (optional)
            <input className="input" placeholder="Free game 1 baje aayega" value={freeGameForm.notice} onChange={event => setFreeGameForm({ ...freeGameForm, notice: event.target.value })} maxLength={160} />
          </label>
          <label className="free-game-rows-field">Number rows, one row per line
            <textarea className="input" placeholder={'0 5\n03 08 53 58\n488 456'} value={freeGameForm.rowsText} onChange={event => setFreeGameForm({ ...freeGameForm, rowsText: event.target.value })} rows={4} />
          </label>
          <div className="free-game-form-actions">
            <button className="primary-btn" type="submit" disabled={savingFreeGame}>{savingFreeGame ? 'Saving...' : editingFreeGame ? 'Save Changes' : 'Add Game Section'}</button>
            {editingFreeGame && <button className="secondary-btn" type="button" onClick={() => { setEditingFreeGame(null); setFreeGameForm(blankFreeGame); }}>Cancel</button>}
          </div>
        </form>
        <div className="chart-table-wrap">
          <table className="chart-table">
            <thead><tr><th>Date</th><th>Title</th><th>Rows</th><th>Actions</th></tr></thead>
            <tbody>{freeGameSections.map(section => <tr key={section._id}>
              <td>{section.date}</td><td>{section.title}</td><td>{section.rows?.length || 0}</td>
              <td><div className="admin-actions"><button className="secondary-btn" type="button" onClick={() => editFreeGame(section)}>Edit</button>{' '}<button className="secondary-btn" type="button" onClick={() => deleteFreeGame(section)}>Delete</button></div></td>
            </tr>)}</tbody>
          </table>
        </div>
        {freeGameSections.length === 0 && <p>No game sections have been added.</p>}
      </section>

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
      </div>}

      {activeTab === 'users' && <div className="admin-tab-content">
      <section className="panel">
        <h2>User and Permission Management</h2>
        <div className="admin-user-counts" aria-label="User account counts">
          <div><span>Total Users</span><strong>{userCounts.total}</strong></div>
          <div><span>Active Users</span><strong>{userCounts.active}</strong></div>
        </div>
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
      </div>}

      {isSuperadmin && activeTab === 'admins' && <div className="admin-tab-content"><section className="panel">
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
      </section></div>}

      {activeTab === 'markets' && <div className="admin-tab-content">
      <section className="panel">
        <h2>Create Market and Market Owner</h2>
        <form onSubmit={createMarket} className="admin-form">
          <input className="input" placeholder="Market name" value={marketForm.name} onChange={event => setMarketForm({ ...marketForm, name: event.target.value })} required />
          <input className="input" placeholder="Market slug (e.g. kalyan-morning)" value={marketForm.slug} onChange={event => setMarketForm({ ...marketForm, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} required />
          <input className="input" placeholder="Open time (optional)" value={marketForm.openTime} onChange={event => setMarketForm({ ...marketForm, openTime: event.target.value })} />
          <input className="input" placeholder="Close time (optional)" value={marketForm.closeTime} onChange={event => setMarketForm({ ...marketForm, closeTime: event.target.value })} />
          <label className="market-result-days-field">Result days per week
            <select className="input" value={marketForm.resultDays} onChange={event => setMarketForm({ ...marketForm, resultDays: Number(event.target.value) })}>
              <option value={7}>Monday-Sunday (7 days)</option>
              <option value={6}>Monday-Saturday (6 days)</option>
              <option value={5}>Monday-Friday (5 days)</option>
            </select>
          </label>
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
            <thead><tr><th>Market</th><th>Slug</th><th>Result Days</th><th>Market Owner</th><th>Status</th><th>Highlight</th><th>Extra Details</th><th>Action</th></tr></thead>
            <tbody>{markets.map(market => <Fragment key={market._id}>
              <tr>
                <td>{market.name}</td><td>{market.slug}</td><td>{market.resultDays || 7} days</td><td>{market.owner?.username || 'Unassigned'}</td><td>{market.isActive ? 'Active' : 'Inactive'}</td>
                <td><label className="market-highlight-toggle" aria-label={`Highlight ${market.name} result row`}>
                  <input type="checkbox" checked={!!market.isHighlighted} disabled={savingHighlightToggle === market._id} onChange={event => toggleMarketHighlight(market, event.target.checked)} />
                  <span aria-hidden="true" />
                </label></td>
                <td><button className="secondary-btn" type="button" onClick={() => editMarketHighlight(market)}>{market.highlightDetails ? 'Edit Details' : 'Add Details'}</button></td>
                <td>{market.isActive
                  ? <button className="secondary-btn" onClick={() => deactivateMarket(market)}>Deactivate</button>
                  : <button className="secondary-btn" onClick={() => setMarketActive(market, true)}>Activate</button>}</td>
              </tr>
              {editingMarketHighlight === market._id && <tr><td colSpan={8}>
                <form className="market-highlight-form" onSubmit={event => saveMarketHighlight(event, market)}>
                  <h3>{market.name} extra details</h3>
                  <Suspense fallback={<div className="rich-text-editor-loading">Loading editor...</div>}>
                    <RichTextEditor key={market._id} content={marketHighlightContent} onChange={html => setMarketHighlightContent(html)} allowLists />
                  </Suspense>
                  <div className="market-highlight-form-actions">
                    <button className="primary-btn" type="submit" disabled={savingMarketHighlight}>{savingMarketHighlight ? 'Saving...' : 'Save Details'}</button>
                    <button className="secondary-btn" type="button" onClick={() => setEditingMarketHighlight(null)}>Cancel</button>
                  </div>
                </form>
              </td></tr>}
            </Fragment>)}</tbody>
          </table>
        </div>
      </section>
      </div>}
    </main>
  );
}
