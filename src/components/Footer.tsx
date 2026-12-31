import { Link } from 'react-router-dom';
import { Brand } from './Navbar';
export default function Footer() {
  return <footer className="foot"><div className="wrap"><Brand/><Link to="/product-tour">Product tour</Link><Link to="/explore">Explore</Link><Link to="/explore?saved=1">Saved campaigns</Link> {import.meta.env.MODE!=='showcase' && <Link to="/support">Help centre</Link>}<Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><span>© {new Date().getFullYear()} CrowdFundIt</span></div></footer>;
}
