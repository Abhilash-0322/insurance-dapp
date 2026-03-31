import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../context/WalletContext.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ChainProcessVisualizer } from '../components/ChainProcessVisualizer.jsx';
import { NetworkConstellation } from '../components/NetworkConstellation.jsx';

const HERO_METRICS = [
  { value: '$4.2M', label: 'visible treasury secured on-chain' },
  { value: '84s', label: 'average claim decision simulation loop' },
  { value: '0', label: 'opaque middle-layer handoffs' },
];

const PRODUCT_PILLARS = [
  {
    title: 'Underwriting you can watch happen',
    text: 'Every premium payment, status update, and treasury shift is surfaced as a living interface instead of a black box.',
  },
  {
    title: 'Startup story built into the product',
    text: 'The landing page explains the why, while the app itself shows the mechanics, risk rails, and payout choreography in motion.',
  },
  {
    title: 'Blockchain made legible',
    text: 'Wallet intent, mempool submission, contract execution, and treasury settlement become visual steps users can follow in real time.',
  },
];

const STORY_CHAPTERS = [
  {
    eyebrow: 'Chapter one',
    title: 'Premiums stop disappearing into paperwork.',
    body:
      'ChainShield turns every premium into a visible capital stream. Customers can see when money enters the system, how coverage is activated, and how treasury strength evolves over time.',
    bullets: [
      'User intent originates in the wallet, not in a hidden portal.',
      'Smart contracts own the ruleset, so coverage activation is deterministic.',
      'Treasury health becomes a product surface founders can actually demo.',
    ],
    metrics: [
      { label: 'Narrative', value: 'Capital formation' },
      { label: 'Visual', value: 'Wallet to treasury beam' },
    ],
    steps: [
      { icon: '👛', label: 'Wallet signs', detail: 'The customer authorizes the premium from the interface.' },
      { icon: '📡', label: 'Intent propagates', detail: 'The purchase request is broadcast into the network layer.' },
      { icon: '🧠', label: 'Contract validates', detail: 'Coverage rules are enforced against the policy contract.' },
      { icon: '🏦', label: 'Treasury updates', detail: 'Premium value becomes visible liquidity inside the protocol.' },
    ],
  },
  {
    eyebrow: 'Chapter two',
    title: 'Claims become a cinematic trust moment.',
    body:
      'Instead of asking users to trust a spinner, the interface narrates each claim through review lanes, evidence intake, approval logic, and payout readiness.',
    bullets: [
      'Claims appear as events moving through approval checkpoints.',
      'Risk review becomes an understandable operations timeline.',
      'The payout route is visual before funds actually settle.',
    ],
    metrics: [
      { label: 'Narrative', value: 'Trust in motion' },
      { label: 'Visual', value: 'Claim queue to payout rail' },
    ],
    steps: [
      { icon: '📝', label: 'Claim filed', detail: 'The user packages the request and amount into a chain-ready action.' },
      { icon: '🛰️', label: 'Review lane opens', detail: 'The system flags the claim for admin review and policy validation.' },
      { icon: '⚖️', label: 'Decision executes', detail: 'Approval or rejection is written as a contract-backed state change.' },
      { icon: '💸', label: 'Settlement broadcasts', detail: 'Approved payouts route directly to the claimant wallet.' },
    ],
  },
  {
    eyebrow: 'Chapter three',
    title: 'Founders get a demoable operating system, not just a form flow.',
    body:
      'The experience sells the startup itself: visible treasury, measurable automation, and a claims command center that makes operational leverage feel real.',
    bullets: [
      'The landing page pitches the thesis with bold motion and sticky visuals.',
      'The dashboard behaves like a protocol control room.',
      'Admin actions feel like network orchestration, not spreadsheet work.',
    ],
    metrics: [
      { label: 'Narrative', value: 'Startup readiness' },
      { label: 'Visual', value: 'Protocol command center' },
    ],
    steps: [
      { icon: '📈', label: 'Signal surfaces', detail: 'Policy volume, active liquidity, and claim queues stay visible.' },
      { icon: '🪄', label: 'Automation expands', detail: 'Operators resolve work through guided blockchain flows.' },
      { icon: '🌐', label: 'Brand scales', detail: 'The interface itself becomes proof of transparent infrastructure.' },
      { icon: '🚀', label: 'Growth story lands', detail: 'Investors and customers can understand the protocol in seconds.' },
    ],
  },
];

const HERO_NODES = [
  { id: 'wallet', icon: '👛', label: 'Customer wallet', caption: 'intent + signature', top: 20, left: 20, state: 'active' },
  { id: 'mempool', icon: '📡', label: 'Network relay', caption: 'transaction propagation', top: 32, left: 54, state: 'active', connectTo: 0 },
  { id: 'contract', icon: '🧠', label: 'Policy contract', caption: 'underwriting rules', top: 56, left: 50, state: 'success', connectTo: 1 },
  { id: 'treasury', icon: '🏦', label: 'Protocol treasury', caption: 'visible reserve pool', top: 78, left: 74, state: 'success', connectTo: 2 },
  { id: 'payout', icon: '💸', label: 'Payout rail', caption: 'claim settlement', top: 74, left: 24, state: 'active', connectTo: 2 },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { account, connectWallet } = useWallet();
  const chapterRefs = useRef([]);
  const [activeChapter, setActiveChapter] = useState(0);
  const [stepPulse, setStepPulse] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Number(entry.target.getAttribute('data-index'));
            setActiveChapter(index);
          }
        });
      },
      {
        threshold: 0.45,
        rootMargin: '-10% 0px -30% 0px',
      }
    );

    const elements = chapterRefs.current.filter(Boolean);
    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setStepPulse(0);
    const steps = STORY_CHAPTERS[activeChapter].steps;
    const intervalId = window.setInterval(() => {
      setStepPulse((current) => (current + 1) % steps.length);
    }, 1400);

    return () => window.clearInterval(intervalId);
  }, [activeChapter]);

  const activeStory = STORY_CHAPTERS[activeChapter];

  return (
    <div className="landing-shell">
      <section className="landing-hero">
        <div className="container landing-hero__grid">
          <Reveal className="landing-hero__copy">
            <span className="hero-kicker">On-chain insurance with a founder-grade story</span>
            <h1>
              Make the dapp feel like a live protocol,
              <span> not a static form.</span>
            </h1>
            <p className="landing-hero__lede">
              ChainShield now tells the startup story in motion: premiums become visible capital,
              claims turn into cinematic trust moments, and every blockchain interaction is narrated
              as it moves through the system.
            </p>

            <div className="landing-hero__actions">
              {account ? (
                <button className="btn btn-primary btn-lg" onClick={() => navigate('/buy-policy')}>
                  Launch Coverage Flow
                </button>
              ) : (
                <button className="btn btn-primary btn-lg" onClick={connectWallet}>
                  Connect Wallet & Enter
                </button>
              )}
              <button className="btn btn-outline btn-lg" onClick={() => navigate('/dashboard')}>
                Open Control Room
              </button>
            </div>

            <div className="hero-metric-strip">
              {HERO_METRICS.map((metric) => (
                <div key={metric.label} className="hero-metric-strip__item">
                  <strong>{metric.value}</strong>
                  <span>{metric.label}</span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={140}>
            <div className="landing-hero__visual-stack">
              <NetworkConstellation
                title="Protocol map"
                subtitle="The blockchain choreography is part of the product now."
                accent="#7d7cff"
                caption="Every intent leaves a visible trail"
                nodes={HERO_NODES}
              />

              <div className="hero-floating-panels">
                <div className="hero-floating-panel">
                  <span>Premium in</span>
                  <strong>Treasury balance blooms the moment coverage activates.</strong>
                </div>
                <div className="hero-floating-panel">
                  <span>Claim out</span>
                  <strong>Approvals show each review hop before payout hits the wallet.</strong>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="landing-section">
        <div className="container">
          <Reveal className="section-heading">
            <p className="section-label">What changed</p>
            <h2>A startup landing page that sells the protocol thesis.</h2>
            <p>
              The visuals now act like a pitch deck in motion: bolder atmosphere, scroll-activated
              storytelling, and clear product-market narrative for a potential startup.
            </p>
          </Reveal>

          <div className="startup-pillars">
            {PRODUCT_PILLARS.map((pillar, index) => (
              <Reveal key={pillar.title} delay={index * 120}>
                <article className="story-card">
                  <span className="story-card__index">0{index + 1}</span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section landing-section--story">
        <div className="container story-shell">
          <div className="story-scroll">
            <Reveal className="section-heading">
              <p className="section-label">Scroll narrative</p>
              <h2>Walk investors and users through the protocol as they scroll.</h2>
              <p>
                Each chapter activates a different operating scene on the right, so the story keeps
                moving while the message stays grounded in real chain mechanics.
              </p>
            </Reveal>

            {STORY_CHAPTERS.map((chapter, index) => (
              <article
                key={chapter.title}
                ref={(element) => {
                  chapterRefs.current[index] = element;
                }}
                data-index={index}
                className={`story-chapter ${activeChapter === index ? 'is-active' : ''}`}
              >
                <span>{chapter.eyebrow}</span>
                <h3>{chapter.title}</h3>
                <p>{chapter.body}</p>
                <ul>
                  {chapter.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="story-sticky">
            <Reveal>
              <div className="story-sticky__panel">
                <div className="story-sticky__meta">
                  {activeStory.metrics.map((metric) => (
                    <div key={metric.label} className="story-sticky__metric">
                      <span>{metric.label}</span>
                      <strong>{metric.value}</strong>
                    </div>
                  ))}
                </div>

                <ChainProcessVisualizer
                  eyebrow={activeStory.eyebrow}
                  title={activeStory.title}
                  description={activeStory.body}
                  steps={activeStory.steps}
                  activeStep={stepPulse}
                  accent={activeChapter === 0 ? '#7d7cff' : activeChapter === 1 ? '#2dd4bf' : '#f97316'}
                  metrics={[
                    { label: 'Active scene', value: `${activeChapter + 1} / ${STORY_CHAPTERS.length}` },
                    { label: 'Motion state', value: 'Scroll-synced' },
                  ]}
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="container">
          <Reveal className="section-heading">
            <p className="section-label">Startup operating model</p>
            <h2>The product journey is now designed like a protocol command center.</h2>
            <p>
              The live app surfaces what is happening during coverage purchases, policy management,
              claim filing, and admin decisions, so users can watch the chain interactions unfold.
            </p>
          </Reveal>

          <div className="experience-grid">
            <Reveal delay={80}>
              <article className="experience-card">
                <span>Buy flow</span>
                <h3>Selection turns into a visible purchase pipeline.</h3>
                <p>Wallet signature, mempool, contract execution, treasury update, coverage live.</p>
              </article>
            </Reveal>
            <Reveal delay={180}>
              <article className="experience-card">
                <span>Claims flow</span>
                <h3>Users see review choreography instead of waiting in the dark.</h3>
                <p>Each submission flows through evidence intake, review, settlement, and status sync.</p>
              </article>
            </Reveal>
            <Reveal delay={280}>
              <article className="experience-card">
                <span>Admin flow</span>
                <h3>Approvals and rejections feel like protocol operations, not back office clicks.</h3>
                <p>Decision paths show policy validation, treasury checks, contract execution, and outcome.</p>
              </article>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="landing-cta">
        <div className="container">
          <Reveal className="landing-cta__panel">
            <p className="section-label">Ready to demo</p>
            <h2>Open the dapp and watch the blockchain story render itself.</h2>
            <p>
              Internal chain interactions stay visible while the product is in use, which gives the
              startup story the kind of clarity a strong demo needs.
            </p>
            <div className="landing-hero__actions">
              <button className="btn btn-primary btn-lg" onClick={() => navigate('/dashboard')}>
                Enter Dashboard
              </button>
              <button className="btn btn-outline btn-lg" onClick={() => navigate('/claims')}>
                Explore Claims Engine
              </button>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
