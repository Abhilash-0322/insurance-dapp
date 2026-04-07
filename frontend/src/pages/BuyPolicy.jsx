import { useMemo, useRef, useState } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext.jsx';
import { useToast } from '../hooks/useToast.js';
import { ToastContainer } from '../components/ToastContainer.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ChainProcessVisualizer } from '../components/ChainProcessVisualizer.jsx';
import { delay } from '../utils/delay.js';

const POLICIES = [
  {
    type: 0,
    label: 'Health',
    icon: '🏥',
    premium: '0.005',
    coverage: '0.25',
    color: '#34d399',
    tag: 'Immediate care shield',
    features: ['Hospital events', 'Emergency care', 'Specialist network', 'Mental wellness'],
  },
  {
    type: 1,
    label: 'Vehicle',
    icon: '🚗',
    premium: '0.008',
    coverage: '0.32',
    color: '#7d7cff',
    tag: 'Mobility protection rail',
    features: ['Accident cover', 'Theft protection', 'Third party liability', 'Roadside support'],
  },
  {
    type: 2,
    label: 'Life',
    icon: '💎',
    premium: '0.010',
    coverage: '1.00',
    color: '#fb923c',
    tag: 'High-value family buffer',
    features: ['Death benefit', 'Terminal illness', 'Permanent disability', 'Estate continuity'],
    popular: true,
  },
  {
    type: 3,
    label: 'Property',
    icon: '🏠',
    premium: '0.006',
    coverage: '0.36',
    color: '#22d3ee',
    tag: 'Asset hardening layer',
    features: ['Fire and flood cover', 'Burglary recovery', 'Structural damage', 'Contents protection'],
  },
];

const STAGE_COPY = [
  {
    title: 'Coverage staged',
    text: 'The selected policy is loaded into the purchase route with premium and coverage values locked in.',
  },
  {
    title: 'Route focus lock',
    text: 'The purchase graph takes over first so the transaction path is clearly visible before signing begins.',
  },
  {
    title: 'Wallet handshake',
    text: 'The wallet signer opens and the transaction intent is prepared for broadcast.',
  },
  {
    title: 'Broadcast propagation',
    text: 'The signed transaction moves across the relay cluster toward contract execution.',
  },
  {
    title: 'Contract execution',
    text: 'The policy contract validates the premium rules and commits the new policy record.',
  },
  {
    title: 'Treasury + coverage sync',
    text: 'Reserve capital updates, ledger state settles, and coverage becomes live.',
  },
];

function PurchaseFlowGraph({ nodes, connections, activeStage, selectedPolicy, purchaseStatus }) {
  const nodeMap = Object.fromEntries(nodes.map((node) => [node.id, node]));

  return (
    <section className="purchase-graph-panel">
      <div className="purchase-graph-panel__header">
        <div>
          <p className="section-label">Purchase Graph</p>
          <h2>{selectedPolicy.label} capital flow</h2>
        </div>
        <div className={`purchase-graph-panel__status is-${purchaseStatus}`}>
          <span className="pulse-dot" />
          {purchaseStatus === 'success'
            ? 'Coverage live'
            : purchaseStatus === 'warning'
              ? 'Route paused'
              : 'Route armed'}
        </div>
      </div>

      <div className="purchase-graph-panel__legend">
        {connections.map((connection) => (
          <div key={connection.id} className="purchase-graph-legend__item">
            <span style={{ '--legend-color': connection.color }} />
            <strong>{connection.label}</strong>
          </div>
        ))}
      </div>

      <div className="purchase-graph">
        <svg className="purchase-graph__lines" viewBox="0 0 1000 620" preserveAspectRatio="none">
          {connections.map((connection) => {
            const from = nodeMap[connection.from];
            const to = nodeMap[connection.to];
            const isComplete = activeStage > connection.stage;
            const isActive = activeStage === connection.stage;

            if (!from || !to) return null;

            return (
              <g key={connection.id}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  className={`purchase-graph__line ${isComplete ? 'is-complete' : isActive ? 'is-active' : ''}`}
                  style={{ '--line-color': connection.color }}
                />
                {(isComplete || isActive) ? (
                  <circle r="6" className="purchase-graph__pulse" style={{ '--line-color': connection.color }}>
                    <animateMotion
                      dur={isActive ? '2.2s' : '2.8s'}
                      repeatCount="indefinite"
                      path={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
                    />
                  </circle>
                ) : null}
              </g>
            );
          })}
        </svg>

        <div className="purchase-graph__backdrop purchase-graph__backdrop--a" />
        <div className="purchase-graph__backdrop purchase-graph__backdrop--b" />
        <div className="purchase-graph__backdrop purchase-graph__backdrop--c" />

        {nodes.map((node) => (
          <article
            key={node.id}
            className={`purchase-graph-node ${node.state ? `is-${node.state}` : ''}`}
            style={{ left: `${node.x / 10}%`, top: `${node.y / 6.2}%` }}
          >
            <div className="purchase-graph-node__core">{node.icon}</div>
            <div className="purchase-graph-node__copy">
              <strong>{node.label}</strong>
              <span>{node.caption}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function BuyPolicy() {
  const { account, contract, connectWallet } = useWallet();
  const { toasts, success, error, remove } = useToast();
  const [selected, setSelected] = useState(2);
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState(null);
  const [purchaseStage, setPurchaseStage] = useState(0);
  const [purchaseStatus, setPurchaseStatus] = useState('live');
  const [showTheater, setShowTheater] = useState(false);
  const theaterRef = useRef(null);

  const selectedPolicy = useMemo(() => POLICIES[selected] ?? POLICIES[2], [selected]);
  const activeCopy = STAGE_COPY[purchaseStage] ?? STAGE_COPY[0];

  const purchaseSteps = [
    { icon: '🪪', label: 'Coverage selected', detail: 'The chosen product and premium amount are staged on the route.' },
    { icon: '🎬', label: 'Route locks in', detail: 'The purchase graph settles and the transaction path becomes the focus.' },
    { icon: '👛', label: 'Wallet signs', detail: 'MetaMask confirms the premium transfer with a deliberate delay to make the step readable.' },
    { icon: '📡', label: 'Transaction broadcasts', detail: 'The blockchain relay path lights up as the signed intent propagates through multiple nodes.' },
    { icon: '🧠', label: 'Policy contract executes', detail: 'Coverage rules run inside the policy contract and mint the policy record.' },
    { icon: '🏦', label: 'Treasury and coverage sync', detail: 'Reserve capital updates, ledger state settles, and coverage becomes live.' },
  ];

  const networkNodes = useMemo(() => {
    const active = (index) => purchaseStage === index;
    const complete = (index) => purchaseStage > index;

    const stageState = (index) => {
      if (complete(index)) return 'success';
      if (active(index)) return purchaseStatus === 'warning' ? 'warning' : 'active';
      return undefined;
    };

    return [
      {
        id: 'user',
        icon: '👤',
        label: 'User intent',
        caption: selectedPolicy.label,
        x: 100,
        y: 300,
        state: purchaseStage > 0 ? 'success' : 'active',
      },
      {
        id: 'wallet',
        icon: '👛',
        label: 'Wallet signer',
        caption: purchaseStage >= 2 ? 'signature lane' : 'awaiting click',
        x: 260,
        y: 180,
        state: stageState(2),
      },
      {
        id: 'relay-a',
        icon: '📡',
        label: 'Relay node A',
        caption: purchaseStage >= 3 ? 'mempool relay' : 'standby',
        x: 470,
        y: 110,
        state: stageState(3),
      },
      {
        id: 'relay-b',
        icon: '🛰️',
        label: 'Relay node B',
        caption: purchaseStage >= 3 ? 'consensus fanout' : 'standby',
        x: 470,
        y: 300,
        state: stageState(3),
      },
      {
        id: 'relay-c',
        icon: '🌐',
        label: 'Relay node C',
        caption: purchaseStage >= 3 ? 'cross-node gossip' : 'standby',
        x: 470,
        y: 490,
        state: stageState(3),
      },
      {
        id: 'contract',
        icon: '🧠',
        label: 'Policy contract',
        caption: purchaseStage >= 4 ? 'rule execution' : 'awaiting tx',
        x: 700,
        y: 220,
        state: stageState(4),
      },
      {
        id: 'storage',
        icon: '🧾',
        label: 'Ledger state',
        caption: purchaseStage >= 4 ? 'policy written' : 'idle storage',
        x: 880,
        y: 120,
        state: stageState(4),
      },
      {
        id: 'treasury',
        icon: '🏦',
        label: 'Treasury pool',
        caption: purchaseStage >= 5 ? 'capital updated' : 'reserve idle',
        x: 890,
        y: 340,
        state: stageState(5),
      },
      {
        id: 'coverage',
        icon: selectedPolicy.icon,
        label: `${selectedPolicy.label} policy`,
        caption: purchaseStage >= 5 ? 'coverage live' : 'waiting activation',
        x: 890,
        y: 520,
        state: stageState(5),
      },
    ];
  }, [purchaseStage, purchaseStatus, selectedPolicy]);

  const graphConnections = useMemo(
    () => [
      { id: 'intent-wallet', from: 'user', to: 'wallet', color: '#8b5cf6', stage: 2, label: 'Intent signature' },
      { id: 'wallet-relay-a', from: 'wallet', to: 'relay-a', color: '#22d3ee', stage: 3, label: 'Primary relay' },
      { id: 'wallet-relay-b', from: 'wallet', to: 'relay-b', color: '#38bdf8', stage: 3, label: 'Consensus relay' },
      { id: 'wallet-relay-c', from: 'wallet', to: 'relay-c', color: '#34d399', stage: 3, label: 'Gossip relay' },
      { id: 'relay-a-contract', from: 'relay-a', to: 'contract', color: '#f59e0b', stage: 4, label: 'Execution lane A' },
      { id: 'relay-b-contract', from: 'relay-b', to: 'contract', color: '#fb7185', stage: 4, label: 'Execution lane B' },
      { id: 'relay-c-contract', from: 'relay-c', to: 'contract', color: '#a78bfa', stage: 4, label: 'Execution lane C' },
      { id: 'contract-storage', from: 'contract', to: 'storage', color: '#c084fc', stage: 4, label: 'Ledger write' },
      { id: 'contract-treasury', from: 'contract', to: 'treasury', color: '#f97316', stage: 5, label: 'Reserve update' },
      { id: 'storage-coverage', from: 'storage', to: 'coverage', color: selectedPolicy.color, stage: 5, label: 'Coverage live' },
    ],
    [selectedPolicy.color]
  );

  const scrollToTheater = async () => {
    theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    await delay(1300);
  };

  const handlePurchase = async () => {
    if (!contract || selected === null || loading) return;

    setShowTheater(true);
    setLoading(true);
    setTxHash(null);
    setPurchaseStatus('live');
    setPurchaseStage(0);

    try {
      await scrollToTheater();
      await delay(1200);
      setPurchaseStage(1);

      await delay(2400);
      setPurchaseStage(2);

      await delay(1800);
      const premiumWei = ethers.parseEther(selectedPolicy.premium);
      const transaction = await contract.purchasePolicy(selectedPolicy.type, { value: premiumWei });

      setTxHash(transaction.hash);
      setPurchaseStage(3);
      success('Transaction Submitted', `${selectedPolicy.label} coverage has entered the network graph.`);

      await delay(2500);
      setPurchaseStage(4);

      const receipt = await transaction.wait();
      setTxHash(receipt.hash);

      await delay(2800);
      setPurchaseStage(5);
      setPurchaseStatus('success');
      success('Policy Purchased', `${selectedPolicy.label} insurance is now active on-chain.`);
      await delay(1700);
    } catch (err) {
      console.error(err);
      setPurchaseStatus('warning');
      error('Purchase Failed', (err.reason || err.message || 'Transaction failed').slice(0, 120));
    } finally {
      setLoading(false);
    }
  };

  if (!account) {
    return (
      <div className="page-content">
        <div className="container" style={{ paddingTop: 60 }}>
          <div className="empty-state">
            <div className="empty-icon">🔗</div>
            <h3>Connect Your Wallet</h3>
            <p>Connect MetaMask to unlock the animated purchase pipeline.</p>
            <button className="btn btn-primary" onClick={connectWallet}>
              Connect Wallet
            </button>
          </div>
        </div>
        <ToastContainer toasts={toasts} remove={remove} />
      </div>
    );
  }

  return (
    <div className="page-content page-scene">
      <div className="container">
        <Reveal>
          <section ref={theaterRef} className={`purchase-theater ${showTheater ? 'is-engaged' : ''}`}>
            <div className="purchase-theater__intro">
              <div className="purchase-theater__copy">
                <p className="section-label">Live Purchase Pipeline</p>
                <h1>Policy purchase as a visible chain event.</h1>
                <p>
                  Wallet signature, relay propagation, contract execution, ledger write, reserve
                  update, and live coverage are laid out on one graph with each route separated by
                  its own color.
                </p>

                <div className="purchase-theater__metrics">
                  <div className="purchase-theater__metric">
                    <span>Selected product</span>
                    <strong>{selectedPolicy.label}</strong>
                  </div>
                  <div className="purchase-theater__metric">
                    <span>Premium</span>
                    <strong>{selectedPolicy.premium} ETH</strong>
                  </div>
                  <div className="purchase-theater__metric">
                    <span>Coverage</span>
                    <strong>{selectedPolicy.coverage} ETH</strong>
                  </div>
                </div>

                <div className="purchase-theater__rail">
                  {STAGE_COPY.map((stage, index) => (
                    <div
                      key={stage.title}
                      className={`purchase-rail-stop ${
                        purchaseStage > index ? 'is-complete' : purchaseStage === index ? 'is-active' : ''
                      }`}
                    >
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <strong>{stage.title}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="purchase-theater__signal glass-card">
                <span className={`purchase-theater__status is-${purchaseStatus}`}>
                  <span className="pulse-dot" />
                  {purchaseStatus === 'success'
                    ? 'Purchase synced'
                    : purchaseStatus === 'warning'
                      ? 'Flow interrupted'
                      : loading
                        ? 'Chain flow in motion'
                        : 'Waiting for purchase'}
                </span>
                <strong>{activeCopy.title}</strong>
                <p>{activeCopy.text}</p>
                {txHash ? (
                  <div className="purchase-theater__hash">
                    <span>Transaction hash</span>
                    <strong>{txHash.slice(0, 18)}...{txHash.slice(-8)}</strong>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="purchase-theater__visuals">
              <PurchaseFlowGraph
                nodes={networkNodes}
                connections={graphConnections}
                activeStage={purchaseStage}
                selectedPolicy={selectedPolicy}
                purchaseStatus={purchaseStatus}
              />
            </div>

            <div className="purchase-theater__feed purchase-theater__feed--wide">
                <div className={`purchase-feed-card ${purchaseStage >= 1 ? 'is-on' : ''}`}>
                  <span>Stage 01</span>
                  <strong>The theatre claims the screen before the transaction starts.</strong>
                </div>
                <div className={`purchase-feed-card ${purchaseStage >= 2 ? 'is-on' : ''}`}>
                  <span>Stage 02</span>
                  <strong>User intent becomes wallet handshake.</strong>
                </div>
                <div className={`purchase-feed-card ${purchaseStage >= 3 ? 'is-on' : ''}`}>
                  <span>Stage 03</span>
                  <strong>Signed transaction fans out across relay nodes.</strong>
                </div>
                <div className={`purchase-feed-card ${purchaseStage >= 4 ? 'is-on' : ''}`}>
                  <span>Stage 04</span>
                  <strong>Policy contract validates premium and writes state.</strong>
                </div>
                <div className={`purchase-feed-card ${purchaseStage >= 5 ? 'is-on' : ''}`}>
                  <span>Stage 05</span>
                  <strong>Treasury and coverage nodes pulse live together.</strong>
                </div>
            </div>

            <div className="purchase-theater__event-log">
              {STAGE_COPY.map((stage, index) => (
                <div
                  key={stage.title}
                  className={`purchase-log-item ${
                    purchaseStage > index ? 'is-complete' : purchaseStage === index ? 'is-active' : ''
                  }`}
                >
                  <div className="purchase-log-item__dot" />
                  <div>
                    <span>{String(index + 1).padStart(2, '0')} / protocol event</span>
                    <strong>{stage.title}</strong>
                    <p>{stage.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <ChainProcessVisualizer
              eyebrow="Execution timeline"
              title={`${selectedPolicy.label} purchase choreography`}
              description="The purchase moves from wallet to relay cluster, then into contract execution, ledger settlement, reserve update, and active coverage."
              steps={purchaseSteps}
              activeStep={purchaseStage}
              accent={selectedPolicy.color}
              txHash={txHash}
              metrics={[
                { label: 'Purchase mode', value: showTheater ? 'Live theatre' : 'Preview' },
                { label: 'Stage', value: `${purchaseStage + 1} / ${STAGE_COPY.length}` },
              ]}
              status={purchaseStatus}
            />
          </section>
        </Reveal>

        <Reveal delay={120}>
          <div className="purchase-selection">
            <div className="purchase-selection__header">
              <div>
                <p className="section-label">Choose Coverage</p>
                <h2>Stage the product before you fire the transaction.</h2>
              </div>
              <p>
                Selecting a plan reloads the route with the exact premium, coverage amount, and
                policy endpoint for the next transaction.
              </p>
            </div>

            <div className="policy-grid">
              {POLICIES.map((policy) => (
                <article
                  key={policy.label}
                  className={`policy-card ${selected === policy.type ? 'selected' : ''}`}
                  style={{ '--policy-accent': policy.color }}
                  onClick={() => {
                    if (!loading) {
                      setSelected(policy.type);
                      setPurchaseStage(0);
                      setPurchaseStatus('live');
                      setTxHash(null);
                    }
                  }}
                >
                  {policy.popular ? <div className="policy-card__badge">Most visual impact</div> : null}
                  <div className="policy-card__topline">
                    <span className="policy-card__icon">{policy.icon}</span>
                    <span>{policy.tag}</span>
                  </div>

                  <h3>{policy.label} Insurance</h3>
                  <div className="policy-card__price">
                    <strong>{policy.premium}</strong>
                    <span>ETH / month</span>
                  </div>
                  <p className="policy-card__coverage">Coverage up to {policy.coverage} ETH</p>

                  <ul className="policy-card__features">
                    {policy.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>

                  <div className="policy-card__footer">
                    <span className={`policy-card__select ${selected === policy.type ? 'is-selected' : ''}`}>
                      {selected === policy.type ? 'Loaded into theatre' : 'Load into theatre'}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={220}>
          <div className="glass-card purchase-panel">
            <div className="purchase-panel__summary">
              <span className="purchase-panel__icon">{selectedPolicy.icon}</span>
              <div>
                <h3>{selectedPolicy.label} Insurance</h3>
                <p>
                  Premium {selectedPolicy.premium} ETH · Coverage {selectedPolicy.coverage} ETH ·
                  365 day activation window
                </p>
              </div>
            </div>

            <div className="purchase-panel__story">
              <strong>What happens when the user clicks purchase</strong>
              <p>
                The page scrolls back to the route, pauses, then runs the wallet, relay cluster,
                contract, ledger, reserve, and coverage sequence with slower pacing.
              </p>
            </div>

            <button className="btn btn-primary btn-lg" onClick={handlePurchase} disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" />
                  Running chain theatre
                </>
              ) : (
                `Purchase for ${selectedPolicy.premium} ETH`
              )}
            </button>
          </div>
        </Reveal>
      </div>

      <ToastContainer toasts={toasts} remove={remove} />
    </div>
  );
}
