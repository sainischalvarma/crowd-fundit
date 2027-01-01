import {useLanguage} from '../hooks/useLanguage';
import { Link } from 'react-router-dom';
import { Brand } from './Navbar';
export default function Footer() {
  const {t}=useLanguage();
  return <footer className="foot"><div className="wrap"><Brand/><Link to="/product-tour">{t('Product tour')}</Link><Link to="/explore">{t('Explore')}</Link><Link to="/explore?saved=1">{t('Saved campaigns')}</Link> <Link to="/about">{t('About CrowdFundIt')}</Link><Link to="/help">{t('Help centre')}</Link><Link to="/status">{t('Service status')}</Link><Link to="/terms">{t('Terms')}</Link><Link to="/privacy">{t('Privacy')}</Link><span>© {new Date().getFullYear()} CrowdFundIt</span></div></footer>;
}
