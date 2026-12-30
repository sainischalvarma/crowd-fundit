import { lazy, Suspense, useEffect, useState } from 'react';
const Globe = lazy(() => import('./Globe'));

export default function AuthArt() {
  const [wide, setWide] = useState(() => matchMedia('(min-width: 941px)').matches);
  useEffect(() => {
    const screen = matchMedia('(min-width: 941px)');
    const update = () => setWide(screen.matches);
    screen.addEventListener('change', update);
    return () => screen.removeEventListener('change', update);
  }, []);
  if (!wide) return null;
  return <aside className="auth-art">
    <div className="auth-message">Good things<br/><em>start together.</em></div>
    <Suspense fallback={<div className="planet loading-planet"/>}><Globe/></Suspense>
    <p>Drag the globe to explore</p>
  </aside>;
}
