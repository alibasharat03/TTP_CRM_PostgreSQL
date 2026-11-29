import { Routes, Route, Navigate, Link } from "react-router-dom";
import { Sparkles, ArrowUpRight, ArrowRight, ScanLine, Mail, Layers, Check, ShieldCheck } from "lucide-react";
import { AppLayout } from "./components/layout/AppLayout";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import { useAuth } from "./context/AuthContext";
import Contacts from "./pages/Contacts";
import Notes from "./pages/Notes";
import Tasks from "./pages/Tasks";
import Leads from "./pages/Leads";
import Pipeline from "./pages/Pipeline";
import Dashboard from "./pages/Dashboard";
import Database from "./pages/Database";

function Landing() {
  const { user } = useAuth();
  return (
    <div className="landing-page">
      <header className="site-header">
        <Link to="/" className="site-brand"><span className="brand-mark"><Sparkles size={20} /></span>TTP<span className="brand-suffix">CRM</span></Link>
        <nav className="hidden items-center gap-8 text-sm text-ink-soft md:flex" aria-label="Main navigation">
          <a href="#features">What you can do</a><a href="#how-it-works">How it works</a>
        </nav>
        <Link to={user ? "/workspace" : "/login"} className="site-nav-cta">{user ? "Open workspace" : "Sign in"}<ArrowUpRight size={16}/></Link>
      </header>
      <main>
        <section className="landing-hero">
          <div className="animate-fade-up">
            <span className="eyebrow"><span className="status-dot"/> YOUR AI SALES COMPANION</span>
            <h1>Good relationships.<br/><span>Smarter next moves.</span></h1>
            <p className="hero-description">Turn scattered leads into a clear plan. Understand your opportunities, write thoughtful emails, and keep every follow-up in one calm workspace.</p>
            <div className="hero-actions">
              <Link to={user ? "/workspace" : "/register"} className="site-primary">{user ? "Open my workspace" : "Start your workspace"}<ArrowUpRight size={18}/></Link>
              <Link to="/login?demo=1" className="site-secondary">Explore the demo<ArrowRight size={16}/></Link>
            </div>
            <p className="hero-footnote"><ShieldCheck size={15}/> Your own workspace. Your own relationships.</p>
          </div>
          <div className="hero-preview" aria-label="Illustrative AI lead analysis preview">
            <div className="preview-topline"><span className="flex items-center gap-2"><Sparkles size={16}/> A LITTLE CLARITY, ON DEMAND</span><span className="preview-label">Example</span></div>
            <div className="preview-lead"><span className="preview-avatar">AK</span><div><strong>Ayesha Khan</strong><p>Northstar Digital · Proposal</p></div><span className="preview-priority">High priority</span></div>
            <div className="preview-analysis"><span className="eyebrow"><ScanLine size={14}/> LEAD BRIEF</span><h2>A promising conversation.<br/>A clear next step.</h2><p>Budget is confirmed and a revised scope has been requested. Confirm the kickoff date before sending the final proposal.</p><div className="preview-next"><span><Check size={15}/></span><div><small>SUGGESTED NEXT MOVE</small><p>Share the revised scope and two kickoff options.</p></div></div></div>
            <div className="preview-bottom"><Mail size={16}/><span>From insight to a thoughtful follow-up.</span><ArrowUpRight size={17}/></div>
            <p className="preview-disclaimer">Illustrative example. Actual AI responses use your lead details.</p>
          </div>
        </section>
        <section id="features" className="landing-features">
          <div className="section-intro"><span className="eyebrow">LESS ADMIN. MORE MOMENTUM.</span><h2>A little intelligence.<br/>Across your entire sales day.</h2></div>
          <div className="feature-grid">
            {[
              { icon: ScanLine, n: "01", title: "Read between the leads", text: "Get a concise lead brief, an indicative risk score, and one useful next action." },
              { icon: Mail, n: "02", title: "Find the right words", text: "Draft a personal sales email from your lead notes. Set the tone, review, and copy." },
              { icon: Layers, n: "03", title: "See the bigger picture", text: "Keep deals, people and follow-ups together. Ask AI to assess your pipeline." },
            ].map(({icon: Icon, n, title, text}) => <article key={n} className="feature-card"><div className="feature-card-top"><Icon size={23}/><span>{n}</span></div><h3>{title}</h3><p>{text}</p></article>)}
          </div>
        </section>
        <section id="how-it-works" className="landing-process">
          <div><span className="eyebrow">YOUR WORKFLOW, WITH A CO-PILOT</span><h2>Bring the context.<br/>Find your next move.</h2><Link to="/register" className="inline-flex items-center gap-2 font-semibold text-brand-700">Create a fresh workspace<ArrowRight size={17}/></Link></div>
          <div className="process-steps">{[["01", "Add your people", "Start with a lead, a company, and what you know so far."], ["02", "Ask for a clearer view", "Analyse a lead, draft an email, or review your pipeline."], ["03", "Make it happen", "Review AI suggestions, move your deals, and plan the follow-up."]].map(([n,title,text]) => <div key={n}><span>{n}</span><section><h3>{title}</h3><p>{text}</p></section></div>)}</div>
        </section>
      </main>
      <footer className="site-footer"><span className="font-semibold">TTP CRM <span className="font-normal text-ink-soft">/ A clearer way to grow.</span></span><span>© {new Date().getFullYear()} Time To Program</span></footer>
    </div>
  );
}

function Settings() {
  const { user } = useAuth();
  return <section className="card max-w-2xl border border-line p-6 sm:p-8"><span className="eyebrow">YOUR WORKSPACE</span><h1 className="mt-3 text-3xl font-bold">Account details</h1><dl className="mt-8 grid gap-6 sm:grid-cols-2">{[["Name",user?.name],["Email",user?.email],["Company",user?.company || "Not set"],["Workspace",user?.email === "abcd@gmail.com" ? "Shared demo · fictional sample data" : "Personal · your own data"]].map(([label,value]) => <div key={label}><dt className="text-sm text-ink-soft">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}</dl><p className="mt-8 border-t border-line pt-5 text-sm leading-relaxed text-ink-soft">AI suggestions are generated from the information you provide. Review assessments and email drafts before using them.</p></section>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/workspace" element={<Dashboard />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/contacts" element={<Contacts />} />
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/database" element={<Database />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
