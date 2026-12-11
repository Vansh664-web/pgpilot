export default function Home() {
  return (
    <main className="wrap">
      <nav className="nav">
        <div className="logo"><span className="mark">P</span> PGPilot</div>
        <span className="pill">India-first PG SaaS + Marketplace</span>
      </nav>
      <section className="hero">
        <div>
          <span className="badge">Built for PG owners, tenants & operators</span>
          <h1>Discover. Manage. <span className="accent">Grow.</span></h1>
          <p className="lead">PGPilot is the all-in-one platform for PG management and accommodation discovery. Manage properties, beds, tenants, rent, complaints, and bookings — while tenants find verified places to stay.</p>
          <div className="cta">
            <a className="btn primary" href="mailto:hello@pgpilot.in">Get early access</a>
            <a className="btn" href="https://github.com/Vansh664-web/pgpilot">View project</a>
          </div>
        </div>
        <div className="panel">
          <div className="stats">
            <div className="stat"><div className="k">For Owners</div><div className="v">Property & rent operations</div></div>
            <div className="stat"><div className="k">For Tenants</div><div className="v">Search, book & pay</div></div>
            <div className="stat"><div className="k">For Managers</div><div className="v">Roles & daily workflows</div></div>
            <div className="stat"><div className="k">Platform</div><div className="v">Secure multi-tenant SaaS</div></div>
          </div>
        </div>
      </section>
      <section className="section">
        <h2>One platform, complete PG operations</h2>
        <p>Core modules planned and being built with real security, real data, and real workflows.</p>
      </section>
      <section className="grid">
        <div className="card"><h3>Owner Studio</h3><p>Properties, floors, rooms, beds, tenants, bookings, staff permissions, and activity logs.</p></div>
        <div className="card"><h3>Rent & Finance</h3><p>Invoices, payments, deposits, expenses, refunds, and clear revenue reporting.</p></div>
        <div className="card"><h3>Marketplace</h3><p>City/locality search, verified listings, enquiries, visits, and booking requests.</p></div>
        <div className="card"><h3>Tenant Portal</h3><p>Rent, receipts, documents, complaints, announcements, and stay details in one place.</p></div>
        <div className="card"><h3>AI Assistant</h3><p>Grounded answers for owners and tenants using permission-checked business tools and RAG.</p></div>
        <div className="card"><h3>Secure by design</h3><p>Supabase Postgres + RLS, RBAC, audit logs, verified payments, and tenant isolation.</p></div>
      </section>
      <footer className="footer">
        <div>© {new Date().getFullYear()} PGPilot. All rights reserved.</div>
        <div>Early build • Live product in progress</div>
      </footer>
    </main>
  );
}
