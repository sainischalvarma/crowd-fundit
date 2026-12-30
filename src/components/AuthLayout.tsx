import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Brand } from './Navbar';
import AuthArt from './AuthArt';
import './auth.css';

export default function AuthLayout({ signup, children }: { signup?: boolean; children: ReactNode }) {
  const { state, search } = useLocation();
  const role = new URLSearchParams(search).get('role') === 'creator' ? '?role=creator' : '';
  return <div className="auth-shell">
    <header>
      <Brand />
      <Link to="/"><ArrowLeft size={16}/> Back to home</Link>
    </header>
    <div className="auth-frame">
      <AuthArt />
      <div className="auth-content">
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p>{signup ? 'Support a cause or start your own fundraiser.' : 'Sign in to manage your donations and fundraisers.'}</p>
        {children}
        <p className="auth-switch">
          {signup ? 'Already have an account? ' : 'New to CrowdFundIt? '}
          <Link state={state} to={(signup ? '/login' : '/signup') + role}>{signup ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </div>
    </div>
    <footer>
      {import.meta.env.MODE === 'demo' && <span>Practice mode · No real payments</span>}
      <Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link>
    </footer>
  </div>;
}
