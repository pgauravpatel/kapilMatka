import { useRef, useState } from 'react';
import { Outlet, Link, NavLink } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import UserAvatar from '../../components/common/UserAvatar';
import { SocialChannelButtons } from './SocialMarketingLayout';
import useSocialContacts from '../hooks/useSocialContacts';
import './MainLayout.css';

export default function MainLayout(){
 const {user,logout}=useAuth();
 const socialContacts=useSocialContacts();
 const [profileMenuOpen,setProfileMenuOpen]=useState(false);
 const profileMenuRef=useRef(null);
 const handleLogout=async()=>{await logout();window.location.assign('/')};
 const handleShellPointerDown=event=>{
  if(profileMenuOpen&&!profileMenuRef.current?.contains(event.target))setProfileMenuOpen(false);
 };
 const dashboardPath=user?.role==='marketOwner'?'/market-owner':user&&['admin','superadmin'].includes(user.role)?'/admin':null;
 const isMarketOwner=user?.role==='marketOwner';
 return <div className="app-shell" onClickCapture={handleShellPointerDown}>
    <div className="brand-bar"><Link className="brand-logo-link" to="/" aria-label="Kapil Matka home"><img className="brand-logo" src="/Glossy%20Green%20Matka%20Logo%20Banner.png" alt="Kapil Matka" /></Link></div>
  <nav className={`nav-band${user ? ' is-authenticated' : ''}`}><NavLink to="/">HOME</NavLink><NavLink to="/guessing-forum">GUESSING FORUM</NavLink><NavLink to="/experts-forum">EXPERT FORUM</NavLink>{user?<div className="nav-auth-actions"><div className="profile-menu" ref={profileMenuRef}><button className="secondary-btn profile-menu-trigger" type="button" aria-label={`Open ${user.username} profile menu`} aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={()=>setProfileMenuOpen(open=>!open)}><UserAvatar user={user}/><span aria-hidden="true">⌄</span></button>{profileMenuOpen&&<div className="profile-menu-dropdown" role="menu"><div className="profile-menu-header"><UserAvatar user={user}/><strong>{user.username}</strong></div><Link role="menuitem" to="/account" onClick={()=>setProfileMenuOpen(false)}>Profile</Link>{dashboardPath&&<Link role="menuitem" to={dashboardPath} onClick={()=>setProfileMenuOpen(false)}>Dashboard</Link>}{isMarketOwner&&<Link role="menuitem" to="/market-owner/results" onClick={()=>setProfileMenuOpen(false)}>Manage Market Results</Link>}</div>}</div><Link to="/account/rewards">REWARD</Link><button className="secondary-btn" onClick={handleLogout}>LOGOUT</button></div>:<div className="nav-auth-actions"><Link to="/login">LOGIN</Link><Link to="/register">REGISTER</Link></div>}</nav>
  <main className="main-content"><Outlet/></main>
  <footer className="footer-main"><SocialChannelButtons contacts={socialContacts} placement="footer"/><div className="footer-links"><Link to="/">TRICK</Link> <Link to="/markets/kalyan/chart">MATKA CHART</Link> <Link to="/">SITEMAP</Link></div><div><Link to="/">ABOUT US</Link> &nbsp; <Link to="/">TERMS &amp; CONDITIONS</Link> &nbsp; <Link to="/">PRIVACY POLICY</Link> &nbsp; <Link to="/account">CONTACT</Link></div><div className="footer-card"><b>Kapil-Matka.Net</b><span>ALL RIGHTS RESERVED (2026)</span><strong>SITE OWNER<br/>Kapil Sir</strong></div></footer>
 </div>
}
