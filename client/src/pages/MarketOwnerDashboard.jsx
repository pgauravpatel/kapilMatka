import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiError } from '../services/api';
import './AdminDashboard.css';

function indiaToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const blankResult = () => ({
  phase: 'open',
  resultDate: indiaToday(),
  openResult: '',
  openPanel: '',
  closeResult: '',
  closePanel: '',
  jodi: '',
});

export default function MarketOwnerDashboard() {
  const [market, setMarket] = useState(null);
  const [results, setResults] = useState([]);
  const [form, setForm] = useState(blankResult);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await api.get('/market-owner/market');
      setMarket(response.data.data.market);
      setResults(response.data.data.results || []);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const publish = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    const fields = form.phase === 'open'
      ? { openResult: form.openResult, openPanel: form.openPanel }
      : { closeResult: form.closeResult, closePanel: form.closePanel, jodi: form.jodi };
    try {
      await api.post('/market-owner/results', { ...fields, phase: form.phase, resultDate: form.resultDate });
      setMessage('Result published successfully.');
      setForm(current => ({ ...blankResult(), phase: current.phase }));
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const setField = (field, value) => setForm(current => ({ ...current, [field]: value }));

  return <main className="page-wrap">
    <h1>Market Management</h1>
    {loading && <div className="panel">Loading assigned market...</div>}
    {error && <div className="panel error-text" role="alert">{error}</div>}
    {message && <div className="panel" role="status">{message}</div>}
    {market && <>
      <section className="panel">
        <h2>{market.name}</h2>
        <p>Results published here are limited to your assigned market.</p>
        <Link className="secondary-btn" to={`/markets/${market.slug}/chart`}>View Market Chart</Link>
      </section>
      <section className="panel">
        <h2>Publish Result</h2>
        <form onSubmit={publish} className="admin-form">
          <label>Result phase
            <select className="input" value={form.phase} onChange={event => setField('phase', event.target.value)}>
              <option value="open">Open</option><option value="close">Close</option>
            </select>
          </label>
          <label>Result date
            <input className="input" type="date" value={form.resultDate} onChange={event => setField('resultDate', event.target.value)} required />
          </label>
          {form.phase === 'open' ? <>
            <label>Open result (one digit)
              <input className="input" inputMode="numeric" maxLength={1} value={form.openResult} onChange={event => setField('openResult', event.target.value)} />
            </label>
            <label>Open panel (three digits)
              <input className="input" inputMode="numeric" maxLength={3} value={form.openPanel} onChange={event => setField('openPanel', event.target.value)} />
            </label>
          </> : <>
            <label>Close result (one digit)
              <input className="input" inputMode="numeric" maxLength={1} value={form.closeResult} onChange={event => setField('closeResult', event.target.value)} />
            </label>
            <label>Close panel (three digits)
              <input className="input" inputMode="numeric" maxLength={3} value={form.closePanel} onChange={event => setField('closePanel', event.target.value)} />
            </label>
            <label>Jodi (two digits)
              <input className="input" inputMode="numeric" maxLength={2} value={form.jodi} onChange={event => setField('jodi', event.target.value)} />
            </label>
          </>}
          <button className="primary-btn">Publish Result</button>
        </form>
      </section>
      <section className="panel">
        <h2>Recent Results</h2>
        <div className="chart-table-wrap"><table className="chart-table">
          <thead><tr><th>Date</th><th>Open Panel</th><th>Open</th><th>Jodi</th><th>Close</th><th>Close Panel</th></tr></thead>
          <tbody>{results.map(result => <tr key={result._id}>
            <td>{new Date(result.resultDate).toLocaleDateString()}</td><td>{result.openPanel || '---'}</td><td>{result.openResult || '---'}</td>
            <td>{result.jodi || '---'}</td><td>{result.closeResult || '---'}</td><td>{result.closePanel || '---'}</td>
          </tr>)}</tbody>
        </table></div>
        {results.length === 0 && <p>No results have been published for this market.</p>}
      </section>
    </>}
  </main>;
}
