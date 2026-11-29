import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, ChevronDown, User, LogOut, Sparkles, ArrowUpRight } from "lucide-react";
import { Avatar, Dropdown, DropdownItem, DropdownLabel, DropdownSeparator } from "../ui";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../lib/utils";
const LINKS = [
  { to: "/workspace", label: "AI workspace", end: true },
  { to: "/leads", label: "Leads" },
  { to: "/pipeline", label: "Pipeline" },
  { to: "/contacts", label: "People" },
  { to: "/tasks", label: "Follow-ups" },
  { to: "/notes", label: "Notes" },
  { to: "/database", label: "Database" },
];
export function TopNav({ onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="flex min-h-20 items-center gap-4">
      <Link to="/" className="site-brand shrink-0"><span className="brand-mark"><Sparkles size={19}/></span>TTP<span className="brand-suffix">CRM</span></Link>
      <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Workspace navigation">
        {LINKS.map(({to,label,end}) => <NavLink key={to} to={to} end={end} className={({isActive}) => cn("rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",isActive ? "bg-brand-50 text-brand-800" : "text-ink-soft hover:bg-surface-muted hover:text-ink")}>{label}</NavLink>)}
      </nav>
      <div className="ml-auto flex items-center gap-3">
        <span className="hidden text-xs text-ink-soft xl:block">{user?.company || "My workspace"}</span>
        <Dropdown trigger={<button aria-label="Account menu" className="flex items-center gap-2 rounded-full border border-line bg-surface p-1 pr-2"><Avatar name={user?.name} size="sm"/><ChevronDown className="h-3.5 w-3.5 text-ink-soft"/></button>}>
          <DropdownLabel>{user?.email}</DropdownLabel><DropdownSeparator/>
          <DropdownItem onClick={() => navigate("/settings")}><User size={16}/>Account details</DropdownItem>
          <DropdownItem onClick={() => navigate("/")}><ArrowUpRight size={16}/>Visit website</DropdownItem>
          <DropdownItem danger onClick={() => { logout(); navigate("/"); }}><LogOut size={16}/>Log out</DropdownItem>
        </Dropdown>
        <button onClick={onMenuClick} className="rounded-lg p-2 text-ink-soft hover:bg-surface-muted lg:hidden" aria-label="Open menu"><Menu size={22}/></button>
      </div>
    </header>
  );
}
