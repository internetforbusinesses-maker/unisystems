import { useState } from "react";

type IconName =
  | "arrow"
  | "box"
  | "chart"
  | "check"
  | "chevron"
  | "close"
  | "cloud"
  | "menu"
  | "people"
  | "sale"
  | "shield"
  | "store";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    arrow: <><path d="M5 12h14m-5-5 5 5-5 5" /></>,
    box: <><path d="m3 7 9 5 9-5-9-5-9 5Z" /><path d="m3 7 9 5v10l9-5V7M12 12v10" /></>,
    chart: <><path d="M4 19V9m6 10V5m6 14v-7m4 7H2" /><path d="m4 7 6-4 6 6 4-3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m8 10 4 4 4-4" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    cloud: <path d="M17.5 19H7a5 5 0 1 1 1.5-9.8A6 6 0 0 1 20 12a3.5 3.5 0 0 1-2.5 7Z" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    people: <><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><path d="M18 8a4 4 0 0 1 0 7m5 6v-2a4 4 0 0 0-3-3.7" /></>,
    sale: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 4v5m8-5v5M8 14h3" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
    store: <><path d="M3 10v11h18V10M5 4h14l2 6H3l2-6Z" /><path d="M8 21v-6h8v6" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const benefits = [
  { icon: "sale" as IconName, title: "Fast, simple checkout", text: "Process sales, discounts, returns, and multiple payment methods without slowing down the queue." },
  { icon: "box" as IconName, title: "Live stock control", text: "Know exactly what is on hand, what is moving, and what needs your attention across every location." },
  { icon: "chart" as IconName, title: "Reports that make sense", text: "Turn daily sales into clear, useful insights you can act on without wrestling with spreadsheets." },
  { icon: "store" as IconName, title: "Multi-store ready", text: "Manage every branch from one connected workspace while keeping each store running independently." },
  { icon: "people" as IconName, title: "Built for your team", text: "Give every team member the right access, track activity, and keep your operation accountable." },
  { icon: "cloud" as IconName, title: "Access from anywhere", text: "Stay connected to your business whether you are behind the counter, at home, or on the move." },
];

const faqs = [
  ["Is UniSystems suitable for a small store?", "Yes. UniSystems is designed to be simple enough for a single independent store and powerful enough to support growing multi-location businesses."],
  ["Can I use my existing hardware?", "In many cases, yes. Our team will review your current setup and recommend the simplest path to get your store running on UniSystems."],
  ["Does it support multiple branches?", "Yes. You can manage sales, inventory, users, and reporting across multiple stores from one connected workspace."],
  ["Will my team receive training?", "Absolutely. Every setup includes guided onboarding so your team can start selling confidently from day one."],
];

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [submitted, setSubmitted] = useState(false);

  return (
    <main>
      <div className="announcement">
        <span>Built for South African retailers</span>
        <a href="#contact">Book your free product walkthrough <Icon name="arrow" size={14} /></a>
      </div>

      <header className="site-header">
        <a className="logo-link" href="#" aria-label="UniSystems home">
          <img src="/brand/unisystems-logo.svg" alt="UniSystems — Smart POS. Stronger Business." />
        </a>
        <nav className={menuOpen ? "main-nav open" : "main-nav"} aria-label="Main navigation">
          <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
          <a href="#platform" onClick={() => setMenuOpen(false)}>Platform</a>
          <a href="#customers" onClick={() => setMenuOpen(false)}>Customers</a>
          <a href="#pricing" onClick={() => setMenuOpen(false)}>Pricing</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>FAQ</a>
        </nav>
        <div className="header-actions">
          <button className="login-button">Log in</button>
          <a className="button small" href="#contact">Book a demo <Icon name="arrow" size={16} /></a>
        </div>
        <button className="menu-button" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name={menuOpen ? "close" : "menu"} />
        </button>
      </header>

      <section className="hero" id="platform">
        <div className="hero-copy">
          <div className="eyebrow"><span /> SMART POS. STRONGER BUSINESS.</div>
          <h1>Run your store.<br /><em>Grow with clarity.</em></h1>
          <p>UniSystems brings sales, inventory, customers, and reporting together in one simple point-of-sale platform built for modern retail.</p>
          <div className="hero-actions">
            <a className="button" href="#contact">Book a free demo <Icon name="arrow" size={18} /></a>
            <a className="secondary-button" href="#features">Explore features</a>
          </div>
          <div className="hero-notes">
            <span><Icon name="check" size={14} /> Guided setup</span>
            <span><Icon name="check" size={14} /> Local support</span>
            <span><Icon name="check" size={14} /> No hidden fees</span>
          </div>
        </div>
        <div className="hero-product">
          <div className="product-window">
            <div className="window-bar"><i /><i /><i /><span>UniSystems workspace</span></div>
            <img src="/brand/pos-screen.png" alt="UniSystems point of sale screen showing products and a current sale" />
          </div>
          <div className="product-toast">
            <span><Icon name="check" size={15} /></span>
            <div><strong>Sale completed</strong><small>Inventory updated automatically</small></div>
          </div>
          <div className="product-stat"><small>NET SALES TODAY</small><strong>R 24 860,40</strong><span>↑ 18.4%</span></div>
        </div>
      </section>

      <section className="customer-bar" id="customers">
        <p>Helping ambitious retailers work smarter every day</p>
        <div><strong>THE CORNER MARKET</strong><strong>morrow goods</strong><strong>NORTH &amp; MAIN</strong><strong>UBUNTU JWA BATHO</strong><strong>FIELD SUPPLY CO.</strong></div>
      </section>

      <section className="benefits section" id="features">
        <div className="section-heading">
          <div><span className="section-label">EVERYTHING IN ONE PLACE</span><h2>The tools to run retail.<br /><em>Without the complexity.</em></h2></div>
          <p>Spend less time managing systems and more time serving customers, supporting your team, and building your business.</p>
        </div>
        <div className="benefit-grid">
          {benefits.map((benefit) => (
            <article key={benefit.title}>
              <span className="benefit-icon"><Icon name={benefit.icon} /></span>
              <h3>{benefit.title}</h3>
              <p>{benefit.text}</p>
              <a href="#contact">Learn more <Icon name="arrow" size={15} /></a>
            </article>
          ))}
        </div>
      </section>

      <section className="feature-showcase">
        <div className="showcase-copy">
          <span className="section-label light">A CLEAR VIEW OF YOUR BUSINESS</span>
          <h2>Know what is happening.<br /><em>Know what comes next.</em></h2>
          <p>Your dashboard turns store activity into a clear, live picture of performance—so you can make decisions with confidence.</p>
          <ul>
            <li><span><Icon name="check" size={14} /></span><div><strong>Live business overview</strong><small>Sales, returns, stock alerts, and recent activity in one place.</small></div></li>
            <li><span><Icon name="check" size={14} /></span><div><strong>Useful performance reports</strong><small>Understand what sells, when it sells, and where to focus next.</small></div></li>
            <li><span><Icon name="check" size={14} /></span><div><strong>Clear next steps</strong><small>See the tasks and stock issues that need attention first.</small></div></li>
          </ul>
          <a className="button white" href="#contact">See the platform <Icon name="arrow" size={17} /></a>
        </div>
        <div className="showcase-visual">
          <div className="dashboard-frame"><img src="/brand/overview-screen.png" alt="UniSystems store overview dashboard" /></div>
          <div className="report-card">
            <span><Icon name="chart" size={19} /></span>
            <div><small>SALES THIS WEEK</small><strong>R 86 420</strong><em>12% above last week</em></div>
          </div>
        </div>
      </section>

      <section className="steps section">
        <div className="steps-heading"><span className="section-label">SIMPLE FROM DAY ONE</span><h2>Up and running in<br />three clear steps.</h2></div>
        <div className="step-list">
          <article><b>01</b><div><h3>Tell us about your store</h3><p>We learn how your business works and recommend the right setup.</p></div></article>
          <article><b>02</b><div><h3>We get everything ready</h3><p>Your products, users, and settings are configured with guided support.</p></div></article>
          <article><b>03</b><div><h3>Start selling smarter</h3><p>Your team gets practical training and help when you need it.</p></div></article>
        </div>
      </section>

      <section className="testimonial section">
        <div className="quote-mark">“</div>
        <blockquote>UniSystems gives us the clarity to make decisions quickly. The team knows what to do, and I can see how the business is performing without being at the store.</blockquote>
        <div className="quote-author"><span>JM</span><div><strong>Joseph M.</strong><small>Independent retailer, Northern Cape</small></div></div>
        <div className="quote-metric"><strong>12 hrs</strong><span>saved on admin<br />every month</span></div>
      </section>

      <section className="pricing section" id="pricing">
        <div className="pricing-intro">
          <span className="section-label">STRAIGHTFORWARD PRICING</span>
          <h2>Start with what you need.<br /><em>Grow when you are ready.</em></h2>
          <p>Every UniSystems plan includes guided onboarding, secure cloud access, and support from a real person.</p>
        </div>
        <div className="pricing-card">
          <span className="plan-label">UNISYSTEMS POS</span>
          <h3>One simple plan.<br />Built around your store.</h3>
          <p>Pricing is tailored to your number of locations, registers, and the tools your team needs.</p>
          <ul>
            <li><Icon name="check" size={15} /> Point of sale and payments</li>
            <li><Icon name="check" size={15} /> Products and inventory</li>
            <li><Icon name="check" size={15} /> Sales and performance reports</li>
            <li><Icon name="check" size={15} /> User roles and permissions</li>
            <li><Icon name="check" size={15} /> Onboarding and local support</li>
          </ul>
          <a className="button full" href="#contact">Get your quote <Icon name="arrow" size={17} /></a>
          <small>No obligation. We will recommend the simplest fit.</small>
        </div>
      </section>

      <section className="faq section" id="faq">
        <div><span className="section-label">FREQUENTLY ASKED QUESTIONS</span><h2>Good questions.<br /><em>Clear answers.</em></h2><p>Still need help? <a href="#contact">Talk to our team.</a></p></div>
        <div className="faq-list">
          {faqs.map(([question, answer], index) => (
            <article className={openFaq === index ? "open" : ""} key={question}>
              <button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index}>
                {question}<span><Icon name="chevron" size={18} /></span>
              </button>
              <div><p>{answer}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="contact-copy">
          <img src="/brand/unisystems-symbol.svg" alt="" />
          <span className="section-label light">LET'S TALK ABOUT YOUR STORE</span>
          <h2>Ready to run a<br /><em>stronger business?</em></h2>
          <p>Book a short, practical walkthrough. We will show you how UniSystems fits your operation and answer your questions.</p>
          <div className="contact-points"><span><Icon name="shield" size={18} /> No obligation</span><span><Icon name="people" size={18} /> Personal walkthrough</span></div>
        </div>
        <form className="contact-form" onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}>
          {submitted ? (
            <div className="success-message"><span><Icon name="check" size={30} /></span><h3>Thank you.</h3><p>We have received your request and will be in touch shortly.</p></div>
          ) : (
            <>
              <h3>Book your free demo</h3><p>Tell us a little about your business.</p>
              <label>Full name<input required placeholder="Your name" /></label>
              <label>Business name<input required placeholder="Your business" /></label>
              <div className="form-row"><label>Email address<input required type="email" placeholder="you@business.co.za" /></label><label>Phone number<input required type="tel" placeholder="+27" /></label></div>
              <label>Number of stores<select defaultValue=""><option value="" disabled>Select an option</option><option>1 store</option><option>2–5 stores</option><option>6+ stores</option></select></label>
              <button className="button full" type="submit">Request my demo <Icon name="arrow" size={17} /></button>
              <small>By submitting, you agree that our team may contact you about UniSystems.</small>
            </>
          )}
        </form>
      </section>

      <footer>
        <div className="footer-main">
          <div className="footer-brand"><img src="/brand/unisystems-logo.svg" alt="UniSystems" /><p>A simpler way to sell, manage, and grow.</p></div>
          <div><strong>Product</strong><a href="#features">Point of sale</a><a href="#features">Inventory</a><a href="#features">Reports</a><a href="#features">Multi-store</a></div>
          <div><strong>Company</strong><a href="#customers">Why UniSystems</a><a href="#contact">Contact</a><a href="#faq">Support</a></div>
          <div><strong>Get started</strong><a href="#contact">Book a demo</a><a href="#pricing">Pricing</a><button>Log in</button></div>
        </div>
        <div className="footer-bottom"><span>© 2026 UniSystems. All rights reserved.</span><p>SMART POS. STRONGER BUSINESS.</p><div><a href="#">Privacy</a><a href="#">Terms</a></div></div>
      </footer>
    </main>
  );
}
