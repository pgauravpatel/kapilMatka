import { useState } from 'react';
import { Outlet, Link, NavLink } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import './MainLayout.css';

export default function MainLayout(){
 const {user,logout}=useAuth();
 const [profileMenuOpen,setProfileMenuOpen]=useState(false);
 const handleLogout=async()=>{await logout();window.location.assign('/')};
 const dashboardPath=user?.role==='marketOwner'?'/market-owner':user&&['admin','superadmin'].includes(user.role)?'/admin':null;
 const isMarketOwner=user?.role==='marketOwner';
 return <>
    <div className="brand-bar"><Link className="brand" to="/">Kapil-<span>Matka</span>.com</Link><span className="brand-tagline">SATTA MATKA FAST RESULTS</span></div>
  <nav className="nav-band"><NavLink to="/">HOME</NavLink><NavLink to="/guessing-forum">GUESSING FORUM</NavLink><NavLink to="/experts-forum">EXPERT FORUM</NavLink>{user?<div className="nav-auth-actions"><div className="profile-menu"><button className="secondary-btn profile-menu-trigger" type="button" aria-expanded={profileMenuOpen} onClick={()=>setProfileMenuOpen(open=>!open)}>{user.username} <span aria-hidden="true">⌄</span></button>{profileMenuOpen&&<div className="profile-menu-dropdown"><Link to="/account" onClick={()=>setProfileMenuOpen(false)}>Profile</Link>{dashboardPath&&<Link to={dashboardPath} onClick={()=>setProfileMenuOpen(false)}>Dashboard</Link>}{isMarketOwner&&<Link to="/market-owner/results" onClick={()=>setProfileMenuOpen(false)}>Manage Market Results</Link>}</div>}</div><Link to="/account/rewards">REWARD</Link><button className="secondary-btn" onClick={handleLogout}>LOGOUT</button></div>:<div className="nav-auth-actions"><Link to="/login">LOGIN</Link><Link to="/register">REGISTER</Link></div>}</nav>
  <main className="main-content"><Outlet/></main>
  <footer className="footer-main"><div className="footer-links"><Link to="/">TRICK</Link> <Link to="/markets/kalyan/chart">MATKA CHART</Link> <Link to="/">SITEMAP</Link></div><div><Link to="/">ABOUT US</Link> &nbsp; <Link to="/">TERMS &amp; CONDITIONS</Link> &nbsp; <Link to="/">PRIVACY POLICY</Link> &nbsp; <Link to="/account">CONTACT</Link></div><div className="footer-card"><b>Kapil-Matka.Net</b><span>ALL RIGHTS RESERVED (2026)</span><strong>SITE OWNER<br/>VIJAY SIR</strong></div></footer>
 </>
}
