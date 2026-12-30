import { useState, type ReactNode } from 'react';
import { ChevronDown, PanelsTopLeft } from 'lucide-react';
import './workspace.css';

export default function WorkspaceNav({ label, current, children }: {
  label: string;
  current: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <div className="dash-tabs">
    <button type="button" className="workspace-toggle" aria-expanded={open}
      aria-controls="workspace-menu" onClick={() => setOpen(!open)}>
      <PanelsTopLeft size={18}/>{current}<ChevronDown size={18}/>
    </button>
    <nav aria-label={label} id="workspace-menu" data-open={open}
      onClick={event => {
        if ((event.target as Element).closest('a,button')) setOpen(false);
      }}>
      {children}
    </nav>
  </div>;
}
