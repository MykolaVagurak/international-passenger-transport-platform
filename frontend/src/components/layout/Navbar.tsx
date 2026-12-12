import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bus,
  Car,
  ClipboardCheck,
  Grid3X3,
  LayoutDashboard,
  Map,
  Search,
  ShieldCheck,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

const ROLE_META: Array<{
  role: UserRole;
  label: string;
  defaultPath: string;
  icon: React.ReactNode;
}> = [
  {
    role: 'passenger',
    label: 'Пасажир',
    defaultPath: '/',
    icon: <UserIcon className="h-3.5 w-3.5" />,
  },
  {
    role: 'dispatcher',
    label: 'Диспетчер / Перевізник',
    defaultPath: '/dispatcher',
    icon: <ShieldCheck className="h-3.5 w-3.5" />,
  },
  {
    role: 'driver',
    label: 'Водій',
    defaultPath: '/driver',
    icon: <ClipboardCheck className="h-3.5 w-3.5" />,
  },
];

export const Navbar: React.FC = () => {
  const { users, currentUser, switchRole, switchUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleRoleSwitch = (role: UserRole, defaultPath: string) => {
    switchRole(role);
    navigate(defaultPath);
  };

  const roleUsers = currentUser
    ? users.filter((u) => u.role === currentUser.role)
    : [];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Bus className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">
              EuroLine Transit
            </div>
            <div className="text-[11px] text-slate-500">
              Міжнародні пасажирські перевезення
            </div>
          </div>
        </Link>

        {/* Navigation links based on active role */}
        <nav className="flex items-center gap-1">
          {currentUser?.role === 'passenger' && (
            <>
              <NavTab
                to="/"
                active={location.pathname === '/' || location.pathname.startsWith('/trips/')}
                icon={<Search className="h-4 w-4" />}
                label="Пошук рейсів"
              />
              <NavTab
                to="/transfer"
                active={location.pathname === '/transfer'}
                icon={<Car className="h-4 w-4" />}
                label="Індивідуальний трансфер"
              />
              <NavTab
                to="/my-tickets"
                active={location.pathname === '/my-tickets'}
                icon={<Ticket className="h-4 w-4" />}
                label="Мої квитки"
              />
            </>
          )}

          {currentUser?.role === 'dispatcher' && (
            <>
              <NavTab
                to="/dispatcher"
                active={location.pathname === '/dispatcher'}
                icon={<LayoutDashboard className="h-4 w-4" />}
                label="Аналітика"
              />
              <NavTab
                to="/dispatcher/layout"
                active={location.pathname === '/dispatcher/layout'}
                icon={<Grid3X3 className="h-4 w-4" />}
                label="Конструктор салону"
              />
              <NavTab
                to="/dispatcher/routes"
                active={location.pathname === '/dispatcher/routes'}
                icon={<Map className="h-4 w-4" />}
                label="Маршрути і рейси"
              />
              <NavTab
                to="/dispatcher/transfers"
                active={location.pathname === '/dispatcher/transfers'}
                icon={<Car className="h-4 w-4" />}
                label="Трансфери"
              />
            </>
          )}

          {currentUser?.role === 'driver' && (
            <NavTab
              to="/driver"
              active={location.pathname.startsWith('/driver')}
              icon={<ClipboardCheck className="h-4 w-4" />}
              label="Посадка пасажирів"
            />
          )}
        </nav>

        {/* Role switcher + demo user selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="group"
            aria-label="Перемикач ролей"
          >
            {ROLE_META.map((item) => {
              const active = currentUser?.role === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => handleRoleSwitch(item.role, item.defaultPath)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {currentUser && roleUsers.length > 1 && (
            <select
              value={currentUser.id}
              onChange={(e) => switchUser(e.target.value)}
              title="Обрати тестовий акаунт цієї ролі (зручно для перевірки конфліктів блокування)"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              {roleUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    </header>
  );
};

const NavTab: React.FC<{
  to: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
}> = ({ to, active, icon, label }) => (
  <Link
    to={to}
    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      active
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    {icon}
    {label}
  </Link>
);
