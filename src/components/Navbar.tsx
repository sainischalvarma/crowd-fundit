import {useRecords} from '../services/operations';
import { NotificationBell } from './Notifications';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Moon, Sun, Menu, X, LogOut, Heart, ArrowUpRight } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '../contexts/AuthContext';

export function Brand() {
  return <Link className="brand" to="/" aria-label="CrowdFundIt">
    <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
      <path fill="#00ab77" d="M19 36C6 27 1 21 2 13Q4 3 14 5L20 9 26 5Q36 3 38 13C40 21 33 28 19 36Z"/>
      <path fill="#006a53" d="M19 36C8 28 1 20 2 13Q4 3 14 5C10 15 22 19 30 19Q31 26 19 36"/>
      <circle cx="20" cy="14" r="3.7" fill="white"/><path d="M11 17Q20 19 20 28Q20 20 29 17" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"/>
    </svg>
    <span>CrowdFund<b>It</b></span>
  </Link>;
}

export default function Navbar() {
  const { user, logout }=useAuth();
  const avatar=useRecords<{avatar:string}>('/profile/photo',!!user,false).data?.avatar;
  const { resolvedTheme, setTheme }=useTheme();
  const [open,setOpen]=useState(false);
  const [notice,setNotice]=useState(false);
  const location=useLocation();
  useEffect(()=>{
    setOpen(false);setNotice(false);
    if (location.hash==='#how') document.getElementById('how')?.scrollIntoView();
    else window.scrollTo(0,0);
  },[location]);
  const preview=import.meta.env.MODE==='showcase';
  const dark=resolvedTheme==='dark';
  return <header className="mast" onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);setNotice(false);}}}>
    <div className="wrap mast-inner">
      <Brand />
      <nav aria-label="Main" id="site-links" className={'site-links '+(open?'expanded':'')}>
        {user && <NavLink to={'/'+user.role+'-dashboard'}>Dashboard</NavLink>}
        <NavLink to="/explore">Explore</NavLink>
        {!preview && !user && <Link to="/product-tour">Product tour</Link>}
        {!user && <Link to="/#how">How it works</Link>}
        {user && (user.role==='admin'?<Link to="/admin-dashboard?tab=analytics">Analytics</Link>:<NavLink to="/analytics">Analytics</NavLink>)}
        {!preview && (!user || user.role==='creator') && <Link to={user?'/create-campaign':'/signup?role=creator'}>Start fundraising</Link>}
        {!preview && !user && <Link to="/signup" className="mobile-link">Sign up</Link>}
        <Link to="/explore?saved=1" className="mobile-link">Saved campaigns</Link>
        {user && <Link className="mobile-link" to="/profile">My profile</Link>}
        {user && <button className="mobile-link" onClick={()=>{logout();setOpen(false);}}>Sign out</button>}
      </nav>
      <div className="mast-actions">
        {user && <NotificationBell/>}
        <Link to="/explore?saved=1" className="icon-btn hide-small" aria-label="Saved campaigns"><Heart size={19}/></Link>
        <button className="icon-btn" aria-label={dark?'Use light theme':'Use dark theme'} onClick={()=>setTheme(dark?'light':'dark')}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
        {preview ? <Link className="btn-hero compact" to="/product-tour">Product tour</Link> : user ? <><Link className="portrait" to="/profile" aria-label="My profile">{avatar?<img className="rounded-full w-full h-full object-cover" src={avatar} alt=""/>:user.name[0]}</Link><button className="icon-btn hide-small" aria-label="Sign out" onClick={logout}><LogOut size={18}/></button></> :
          <><Link className="signin" to="/login">Log in</Link><Link className="btn-hero compact" to="/signup">Sign up <ArrowUpRight size={17}/></Link></>}
        <button className="icon-btn burger" aria-controls="site-links" aria-expanded={open} aria-label="Menu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      </div>
    </div>
    {preview && <div className="practice"><Link className="rounded-full bg-card border px-3 py-1 pointer-events-auto" to="/product-tour">Preview · Fictional data only</Link></div>}
    {import.meta.env.MODE==='demo' && <div className="practice"><button aria-expanded={notice} onClick={()=>setNotice(!notice)}>Practice mode · No real payments</button>
      {notice && <div>Practice data stays on this computer after restarts. Use fictional details and files only.</div>}</div>}
  </header>;
}
