import { useState } from "react";
import { Outlet, Link } from "react-router-dom";
import { X } from "lucide-react";
import { TopNav } from "./TopNav";
import { Sidebar } from "./Sidebar";
import { useAuth } from "../../context/AuthContext";

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-canvas">
      <div className="workspace-header"><div className="mx-auto max-w-[1360px] px-4 sm:px-8"><TopNav onMenuClick={() => setMobileOpen(true)} /></div></div>
      {user?.email === "abcd@gmail.com" && <div className="demo-banner"><span>DEMO WORKSPACE</span> Fictional sample data. <Link to="/register">Create your own to start fresh <span aria-hidden="true">↗</span></Link></div>}
      {mobileOpen && <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation" onKeyDown={e => e.key === "Escape" && setMobileOpen(false)}><button className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/><div className="absolute left-0 top-0 h-full"><Sidebar onNavigate={() => setMobileOpen(false)}/><button className="absolute right-2 top-2 p-2" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div></div>}
      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-8 sm:py-10"><Outlet key={user?.id}/></main>
      <footer className="workspace-footer">TTP CRM <span>Thoughtful tools for better relationships.</span></footer>
    </div>
  );
}
