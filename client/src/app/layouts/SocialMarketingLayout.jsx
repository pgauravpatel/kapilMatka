import { Outlet, useLocation } from 'react-router-dom';
import useSocialContacts from '../hooks/useSocialContacts';
import './SocialMarketingLayout.css';

const channels = [
  {
    id: 'whatsapp',
    label: 'Join WhatsApp channel',
    className: 'whatsapp',
    getHref: contacts => contacts?.whatsappNumber
      ? `https://wa.me/${contacts.whatsappNumber.replace(/\D/g, '')}`
      : null,
    path: 'M16 3.2A12.6 12.6 0 0 0 5.2 22.3L3.5 28.5l6.3-1.6A12.6 12.6 0 1 0 16 3.2Zm0 22.9c-2 0-3.9-.5-5.6-1.6l-.4-.2-3.7 1 1-3.6-.3-.4a10.3 10.3 0 1 1 9 4.8Zm5.7-7.7c-.3-.1-1.8-.9-2.1-1s-.5-.1-.7.2-.8 1-1 1.2-.4.2-.7.1a8.4 8.4 0 0 1-2.5-1.5 9.2 9.2 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.8s1.2 3.2 1.4 3.4a11.5 11.5 0 0 0 4.4 4c.6.2 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4 0-.2-.2-.3-.5-.4Z',
  },
  {
    id: 'telegram',
    label: 'Join Telegram channel',
    className: 'telegram',
    getHref: contacts => contacts?.telegramChannelUrl || null,
    path: 'M27.5 5.2 23.8 26c-.3 1.5-1.1 1.9-2.3 1.2l-6.4-4.7-3.1 3c-.3.3-.6.6-1.2.6l.5-6.5 11.8-10.7c.5-.5-.1-.7-.7-.3L7.8 17.8l-6.3-2c-1.4-.4-1.4-1.4.3-2L26.4 4c1.2-.4 2.2.3 1.1 1.2Z',
  },
];

export function SocialChannelButtons({ contacts, placement }) {
  const links = channels.map(channel => {
    const href = channel.getHref(contacts);

    return (
      <a
        className={`marketing-channel-link marketing-channel-${channel.className}${placement === 'floating' ? ' is-floating' : ''}`}
        href={href}
        key={`${placement}-${channel.id}`}
        rel={href ? 'noopener noreferrer' : undefined}
        target={href ? '_blank' : undefined}
        aria-label={href ? channel.label : `${channel.label}, not configured`}
        aria-disabled={!href}
        tabIndex={href ? 0 : -1}
        title={href ? channel.label : `${channel.label} is not configured`}
      >
        <span className={`marketing-channel-icon${placement === 'floating' ? ' is-floating' : ''}`}>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d={channel.path} />
          </svg>
        </span>
        <span className={`marketing-channel-copy${placement === 'floating' ? ' is-floating' : ''}`}>
          <span>{placement === 'floating' ? channel.label.replace(' channel', '') : channel.label}</span>
          {placement === 'floating' && (
            <span className="marketing-channel-hurry">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M13.2 2 5 13h5l-.8 9L19 10h-5l-.8-8Z" />
              </svg>
              Hurry up!
            </span>
          )}
        </span>
      </a>
    );
  });

  if (!links.some(Boolean)) return null;
  return (
    <div
      className={`social-marketing-links${placement === 'floating' ? ' social-marketing-floaters' : ''}`}
      aria-label={placement === 'floating' ? 'Quick channel links' : 'Social channels'}
    >
      {links}
    </div>
  );
}

export default function SocialMarketingLayout() {
  const contacts = useSocialContacts();
  const { pathname } = useLocation();

  const hasChannels = channels.some(channel => channel.getHref(contacts));
  const isHomePage = pathname === '/' || pathname === '/market-owner';
  const isStandalonePage = [
    '/login',
    '/register',
    '/forgot-password',
    '/admin/email-configuration',
  ].includes(pathname);

  return (
    <div className="social-marketing-layout">
      {hasChannels && !isHomePage && (
        <aside className="social-marketing-banner social-marketing-banner-top" aria-label="Join our channels">
          <span>Get updates on your favorite channel</span>
          <SocialChannelButtons contacts={contacts} placement="top" />
        </aside>
      )}
      <Outlet />
      {hasChannels && isStandalonePage && (
        <aside className="social-marketing-banner social-marketing-banner-bottom" aria-label="Follow our channels">
          <span>Stay connected for the latest updates</span>
          <SocialChannelButtons contacts={contacts} placement="bottom" />
        </aside>
      )}
      {hasChannels && (
        <SocialChannelButtons contacts={contacts} placement="floating" />
      )}
    </div>
  );
}