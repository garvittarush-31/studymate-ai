import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Code, LayoutDashboard, Library, LogOut, Menu, Plus, UserRound, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./ui";
import { useWarp } from "./Warp";

const links = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/notes", label: "My notes", icon: Library, end: true },
  { to: "/notes/new", label: "Add notes", icon: Plus },
  { to: "/code", label: "Code Explainer", icon: Code },
  { to: "/profile", label: "Profile", icon: UserRound },
];

function NavItems({ onNavigate }) {
  const warp = useWarp();
  return (
    <nav className="flex flex-col gap-1">
      {links.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={(e) => {
            // "Add notes" opens with the warp-jump animation
            if (to === "/notes/new" && e.button === 0 && !e.ctrlKey && !e.metaKey) {
              e.preventDefault();
              warp(e.currentTarget, to, label);
            }
            onNavigate?.();
          }}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
              isActive
                ? "bg-ink-soft font-semibold text-graphite shadow-[inset_3px_0_0_var(--color-ink-strong)] [&>svg]:text-ink"
                : "font-medium text-muted hover:bg-white/5 hover:text-graphite"
            }`
          }
        >
          <Icon className="h-[18px] w-[18px]" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function UserBox({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = user?.name?.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="flex items-center gap-3 border-t border-line pt-4">
      <Link to="/profile" onClick={onNavigate} className="group flex min-w-0 flex-1 items-center gap-3" title="Edit profile">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-strong font-display text-sm font-extrabold text-white">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold group-hover:text-ink">{user?.name}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
        </div>
      </Link>
      <button
        onClick={() => { logout(); navigate("/"); }}
        className="rounded-lg p-2 text-muted hover:bg-pen-soft hover:text-pen"
        aria-label="Log out"
        title="Log out"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-line bg-paper p-5 lg:flex">
        <div className="space-y-8">
          <Logo />
          <NavItems />
        </div>
        <UserBox />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-space/95 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-ink-soft" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-72 flex-col justify-between border-l border-line bg-paper p-5">
            <div className="space-y-8">
              <div className="flex items-center justify-between">
                <Logo />
                <button onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-ink-soft" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavItems onNavigate={() => setOpen(false)} />
            </div>
            <UserBox onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 lg:py-12">
        <Outlet />
      </main>
    </div>
  );
}
