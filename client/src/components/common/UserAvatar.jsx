import './UserAvatar.css';

export default function UserAvatar({ user, size = 'small' }) {
  const initials = String(user?.username || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('');

  return (
    <span className={`user-avatar user-avatar--${size}`} aria-hidden="true">
      {user?.avatar ? <img src={user.avatar} alt="" /> : initials || '?'}
    </span>
  );
}