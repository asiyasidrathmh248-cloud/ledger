import { CheckSquare, ReceiptText, BarChart3, Settings } from 'lucide-react';
import type { TabId } from '../types';

interface NavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
}

const ITEMS: { id: TabId; label: string; Icon: typeof CheckSquare }[] = [
  { id: 'tasks', label: 'Tasks', Icon: CheckSquare },
  { id: 'expenses', label: 'Expenses', Icon: ReceiptText },
  { id: 'reports', label: 'Reports', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function BottomNav({ activeTab, onChange }: NavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <div className="bottom-nav-inner">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              id={`nav-mobile-${id}`}
              type="button"
              className={`bottom-nav-item ${active ? 'active' : ''}`}
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
            >
              <span className="nav-icon-wrap">
                <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function DesktopNav({ activeTab, onChange }: NavProps) {
  return (
    <nav className="desktop-nav" aria-label="Primary navigation">
      {ITEMS.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            id={`nav-desktop-${id}`}
            type="button"
            className={`desktop-nav-btn ${active ? 'active' : ''}`}
            onClick={() => onChange(id)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={15} strokeWidth={active ? 2.2 : 1.8} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
