import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import UserAvatar from '../components/common/UserAvatar';
import api, { apiError } from '../services/api';
import './UserProfilePage.css';

function compressAvatar(file) {
	return createImageBitmap(file).then(bitmap => {
		const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(bitmap.width * scale));
		canvas.height = Math.max(1, Math.round(bitmap.height * scale));
		canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		bitmap.close?.();
		for (const quality of [0.86, 0.78, 0.7, 0.62]) {
			const dataUrl = canvas.toDataURL('image/jpeg', quality);
			const encoded = dataUrl.split(',')[1] || '';
			if (Math.ceil(encoded.length * 3 / 4) <= 256 * 1024) return dataUrl;
		}
		throw new Error('This photo is too large to upload. Choose a smaller image.');
	});
}

export default function UserProfilePage({ rewards: viewRewards = false }) {
	const { user, setUser } = useAuth();
	const [history, setHistory] = useState([]);
	const [balance, setBalance] = useState(user?.pointsBalance || 0);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const [photoDraft, setPhotoDraft] = useState('');
	const [hasPhotoDraft, setHasPhotoDraft] = useState(false);
	const [savingPhoto, setSavingPhoto] = useState(false);
	const fileInput = useRef(null);

	useEffect(() => {
		if (!viewRewards) return;
		setLoading(true);
		api.get('/rewards/history')
			.then(res => {
				setHistory(res.data.data.transactions || []);
				setBalance(res.data.data.pointsBalance || 0);
			})
			.catch(requestError => setError(apiError(requestError)))
			.finally(() => setLoading(false));
	}, [viewRewards]);

	const selectPhoto = async (event) => {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		setError('');
		if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
			setError('Choose an image smaller than 8 MB.');
			return;
		}
		try {
			setPhotoDraft(await compressAvatar(file));
			setHasPhotoDraft(true);
		} catch (requestError) {
			setError(requestError.message || 'Unable to prepare this photo.');
		}
	};

	const savePhoto = async (avatar = photoDraft) => {
		setSavingPhoto(true);
		setError('');
		try {
			const response = await api.patch('/auth/me/avatar', { avatar });
			setUser(response.data.data.user);
			setPhotoDraft('');
			setHasPhotoDraft(false);
		} catch (requestError) {
			setError(apiError(requestError));
		} finally {
			setSavingPhoto(false);
		}
	};

	if (viewRewards) return <div className="page-wrap"><h1>Reward History</h1>{loading && <p>Loading reward history...</p>}{error && <p className="error-text">{error}</p>}<p><b>Current points: {balance}</b></p><div className="chart-table-wrap"><table className="chart-table"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Points</th></tr></thead><tbody>{history.map(transaction => <tr key={transaction._id}><td>{new Date(transaction.createdAt).toLocaleString()}</td><td>{transaction.type}</td><td>{transaction.type === 'congratulation' ? 'Forum post congratulation' : 'Reward adjustment'}</td><td>+{transaction.points}</td></tr>)}</tbody></table>{!loading && !error && history.length === 0 && <p>No reward transactions yet.</p>}</div><Link className="secondary-btn" to="/account">← Profile</Link></div>;

	const shownUser = hasPhotoDraft ? { ...user, avatar: photoDraft || '' } : user;
	return (
		<main className="page-wrap user-profile-page">
			<h1>My Account</h1>
			<section className="profile-card">
				<div className="profile-card__identity">
					<UserAvatar user={shownUser} size="large" />
					<div className="profile-card__name"><h2>{user?.username}</h2><span>{user?.role}</span></div>
				</div>
				<div className="profile-card__photo-actions">
					<input ref={fileInput} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectPhoto} />
					<button className="primary-btn" type="button" onClick={() => fileInput.current?.click()} disabled={savingPhoto}>{user?.avatar ? 'Change photo' : 'Add profile photo'}</button>
					{user?.avatar && !hasPhotoDraft && <button className="secondary-btn" type="button" onClick={() => savePhoto(null)} disabled={savingPhoto}>Remove photo</button>}
					{hasPhotoDraft && <><button className="secondary-btn" type="button" onClick={() => savePhoto()} disabled={savingPhoto}>{savingPhoto ? 'Saving...' : 'Save photo'}</button><button className="secondary-btn" type="button" onClick={() => { setPhotoDraft(''); setHasPhotoDraft(false); }}>Cancel</button></>}
				</div>
				{error && <p className="profile-card__error" role="alert">{error}</p>}
				<dl className="profile-details">
					<div><dt>Email</dt><dd>{user?.email}</dd></div>
					<div><dt>Mobile</dt><dd>{user?.mobile}</dd></div>
					<div><dt>Points</dt><dd>{user?.pointsBalance || 0}</dd></div>
				</dl>
				<Link className="secondary-btn profile-card__rewards" to="/account/rewards">View Reward History</Link>
			</section>
		</main>
	);
}