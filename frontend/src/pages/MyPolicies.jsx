import { useState, useEffect, useCallback, useMemo } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext.jsx';
import { useToast } from '../hooks/useToast.js';
import { ToastContainer } from '../components/ToastContainer.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ChainProcessVisualizer } from '../components/ChainProcessVisualizer.jsx';
import { FlowGraph } from '../components/FlowGraph.jsx';
import { delay } from '../utils/delay.js';
import { normalizePolicy, safeFormatEther } from '../utils/formatters.js';

const TYPE_LABELS = ['Health', 'Vehicle', 'Life', 'Property'];
const TYPE_ICONS = ['🏥', '🚗', '💎', '🏠'];

function formatDate(ts) {
  if (!ts) return '—';
  return new Date(Number(ts) * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function StatusBadge({ status, expired }) {
  if (status === 2) return <span className="badge badge-cancelled"><span className="pulse-dot" />Cancelled</span>;
  if (expired) return <span className="badge badge-expired"><span className="pulse-dot" />Expired</span>;
  return <span className="badge badge-active"><span className="pulse-dot" />Active</span>;
}

function PolicyModal({ policy, onClose, onPayPremium, onCancel, onRenew, loading }) {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const expired = policy.endDate < now;
  const type = Number(policy.policyType);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            {TYPE_ICONS[type]} Policy #{String(policy.id)}
          </div>
          <button className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="detail-list">
          <DetailRow label="Coverage" value={`${safeFormatEther(policy.coverageAmount)} ETH`} />
          <DetailRow label="Premium" value={`${safeFormatEther(policy.premiumAmount)} ETH / month`} />
          <DetailRow label="Total paid" value={`${safeFormatEther(policy.totalPremiumPaid)} ETH`} />
          <DetailRow label="Start" value={formatDate(policy.startDate)} />
          <DetailRow label="End" value={formatDate(policy.endDate)} />
          <DetailRow label="Next premium due" value={formatDate(policy.nextPremiumDue)} />
          <DetailRow label="Status" value={<StatusBadge status={Number(policy.status)} expired={expired} />} />
        </div>

        <div className="modal-actions">
          {policy.status === 0n && !expired ? (
            <>
              <button className="btn btn-primary" onClick={onPayPremium} disabled={loading}>
                {loading ? <span className="spinner" /> : 'Pay Premium'}
              </button>
              <button className="btn btn-danger" onClick={onCancel} disabled={loading}>
                Cancel Policy
              </button>
            </>
          ) : null}

          {(expired || policy.status === 1n) && policy.status !== 2n ? (
            <button className="btn btn-success" onClick={onRenew} disabled={loading}>
              {loading ? <span className="spinner" /> : 'Renew Policy'}
            </button>
          ) : null}

          <button className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="detail-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const PROCESS_CONFIG = {
  idle: {
    title: 'Portfolio choreography',
    description: 'Manage renewals, premium top-ups, and policy cancellations with a visible chain execution sequence.',
    accent: '#7d7cff',
    steps: [
      { icon: '📂', label: 'Policy selected', detail: 'The holder opens a live policy and chooses an action.' },
      { icon: '👛', label: 'Wallet confirms', detail: 'The account signs the next premium, renewal, or cancellation intent.' },
      { icon: '📡', label: 'Transaction propagates', detail: 'The action starts moving through the network.' },
      { icon: '🧠', label: 'Contract updates state', detail: 'Coverage status, due dates, or cancellation state change on-chain.' },
      { icon: '🖥️', label: 'Portfolio sync', detail: 'The portfolio refreshes with the resulting policy posture.' },
    ],
  },
  pay: {
    title: 'Premium payment in motion',
    description: 'Premium, relay, contract update, and portfolio sync run in order.',
    accent: '#22d3ee',
  },
  cancel: {
    title: 'Cancellation flow',
    description: 'Users can now watch the status shift from active coverage to contract-backed cancellation.',
    accent: '#fb7185',
  },
  renew: {
    title: 'Renewal flow',
    description: 'Renewals visibly extend the policy lifecycle and update the portfolio state.',
    accent: '#34d399',
  },
};

export default function MyPolicies() {
  const { account, contract, connectWallet } = useWallet();
  const { toasts, success, error, remove } = useToast();

  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [txLoading, setTxLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [process, setProcess] = useState({ mode: 'idle', step: 0, txHash: null });

  const loadPolicies = useCallback(async () => {
    if (!contract || !account) return;

    setLoading(true);
    try {
      const ids = await contract.getUserPolicies(account);
      const list = await Promise.all(ids.map((id) => contract.getPolicy(id)));
      setPolicies(list.map((policy, index) => normalizePolicy(policy, ids[index])).reverse());
    } catch (err) {
      console.error(err);
      error('Load Error', 'Could not load your policies.');
    } finally {
      setLoading(false);
    }
  }, [account, contract, error]);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  const runPolicyAction = useCallback(
    async ({ mode, action, successTitle, successMessage }) => {
      if (!selected || !contract) return;

      setTxLoading(true);
      setProcess({ mode, step: 1, txHash: null });

      try {
        await delay(1000);
        const transaction = await action();
        setProcess({ mode, step: 2, txHash: transaction.hash });
        await delay(1700);
        setProcess({ mode, step: 3, txHash: transaction.hash });
        await transaction.wait();
        setProcess({ mode, step: 4, txHash: transaction.hash });
        success(successTitle, successMessage);
        await delay(1900);
        await loadPolicies();
        setSelected(null);
      } catch (err) {
        console.error(err);
        error('Transaction Failed', (err.reason || err.message || 'Transaction failed').slice(0, 120));
      } finally {
        setTxLoading(false);
      }
    },
    [contract, error, loadPolicies, selected, success]
  );

  const handlePayPremium = () =>
    runPolicyAction({
      mode: 'pay',
      action: () => contract.payPremium(selected.id, { value: selected.premiumAmount }),
      successTitle: 'Premium Paid',
      successMessage: 'Coverage dates were refreshed on-chain.',
    });

  const handleCancel = () =>
    runPolicyAction({
      mode: 'cancel',
      action: () => contract.cancelPolicy(selected.id),
      successTitle: 'Policy Cancelled',
      successMessage: 'The policy has been marked cancelled in the contract.',
    });

  const handleRenew = () =>
    runPolicyAction({
      mode: 'renew',
      action: () => contract.renewPolicy(selected.id, { value: selected.premiumAmount }),
      successTitle: 'Policy Renewed',
      successMessage: 'The policy is active again for another coverage window.',
    });

  const now = BigInt(Math.floor(Date.now() / 1000));

  const filteredPolicies = policies.filter((policy) => {
    if (filter === 'active') return policy.status === 0n && policy.endDate > now;
    if (filter === 'expired') return policy.endDate < now && policy.status !== 2n;
    if (filter === 'cancelled') return policy.status === 2n;
    return true;
  });

  const summary = useMemo(
    () => ({
      total: policies.length,
      active: policies.filter((policy) => policy.status === 0n && policy.endDate > now).length,
      expired: policies.filter((policy) => policy.endDate < now && policy.status !== 2n).length,
      cancelled: policies.filter((policy) => policy.status === 2n).length,
    }),
    [now, policies]
  );

  if (!account) {
    return (
      <div className="page-content">
        <div className="container" style={{ paddingTop: 60 }}>
          <div className="empty-state">
            <div className="empty-icon">🔗</div>
            <h3>Connect Your Wallet</h3>
            <p>Connect to manage your policy flows with live chain visualizations.</p>
            <button className="btn btn-primary" onClick={connectWallet}>
              Connect Wallet
            </button>
          </div>
        </div>
        <ToastContainer toasts={toasts} remove={remove} />
      </div>
    );
  }

  const processConfig = PROCESS_CONFIG[process.mode];
  const portfolioNodes = [
    { id: 'policy', icon: '🛡️', label: 'Policy record', caption: selected ? `#${String(selected.id)}` : `${summary.total} total`, x: 110, y: 260, state: 'active' },
    { id: 'wallet', icon: '👛', label: 'Wallet signer', caption: process.mode === 'idle' ? 'awaiting action' : process.mode, x: 300, y: 130, state: process.step >= 1 ? 'active' : undefined },
    { id: 'relay', icon: '📡', label: 'Relay path', caption: process.step >= 2 ? 'transaction moving' : 'standby', x: 500, y: 130, state: process.step >= 2 ? 'active' : undefined },
    { id: 'contract', icon: '🧠', label: 'Policy contract', caption: process.step >= 3 ? 'state update' : 'awaiting tx', x: 700, y: 250, state: process.step >= 3 ? 'active' : undefined },
    { id: 'timeline', icon: '📆', label: 'Coverage dates', caption: selected ? formatDate(selected.endDate) : 'renewal lane', x: 500, y: 430, state: process.step >= 4 ? 'success' : undefined },
    { id: 'portfolio', icon: '🗂️', label: 'Portfolio view', caption: `${filter} filter`, x: 860, y: 430, state: process.step >= 4 ? 'success' : 'active' },
  ];
  const portfolioConnections = [
    { id: 'policy-wallet', from: 'policy', to: 'wallet', color: '#8b5cf6', stage: 1, label: 'Action intent' },
    { id: 'wallet-relay', from: 'wallet', to: 'relay', color: '#22d3ee', stage: 2, label: 'Signed tx' },
    { id: 'relay-contract', from: 'relay', to: 'contract', color: '#fb923c', stage: 3, label: 'Execution route' },
    { id: 'contract-timeline', from: 'contract', to: 'timeline', color: '#34d399', stage: 4, label: 'Coverage dates' },
    { id: 'timeline-portfolio', from: 'timeline', to: 'portfolio', color: '#a78bfa', stage: 4, label: 'Portfolio sync' },
  ];

  return (
    <div className="page-content page-scene">
      <div className="container">
        <Reveal className="portfolio-hero">
          <div className="portfolio-hero__header">
            <p className="section-label">Portfolio</p>
            <h1>My Policies</h1>
            <p>
              Manage renewals, premium payments, and cancellations with the route from signer to
              contract state visible beside the portfolio.
            </p>
          </div>

          <div className="portfolio-summary">
            <div className="portfolio-summary__item">
              <strong>{summary.total}</strong>
              <span>Total policies</span>
            </div>
            <div className="portfolio-summary__item">
              <strong>{summary.active}</strong>
              <span>Active coverages</span>
            </div>
            <div className="portfolio-summary__item">
              <strong>{summary.expired}</strong>
              <span>Expired windows</span>
            </div>
            <div className="portfolio-summary__item">
              <strong>{summary.cancelled}</strong>
              <span>Cancelled contracts</span>
            </div>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <FlowGraph
            eyebrow="Policy route"
            title="Policy action routes"
            accent={processConfig.accent}
            nodes={portfolioNodes}
            connections={portfolioConnections}
            activeStage={process.step}
            status={process.txHash ? 'success' : 'live'}
            minHeight={390}
          />
        </Reveal>

        <Reveal delay={160}>
          <ChainProcessVisualizer
            eyebrow="Policy actions"
            title={processConfig.title}
            description={processConfig.description}
            steps={PROCESS_CONFIG.idle.steps}
            activeStep={process.step}
            accent={processConfig.accent}
            txHash={process.txHash}
            status={process.txHash ? 'success' : 'live'}
            metrics={[
              { label: 'Filter', value: filter },
              { label: 'Selected action', value: process.mode },
            ]}
          />
        </Reveal>

        <Reveal delay={220}>
          <div className="toolbar">
            <div className="toolbar__group">
              {['all', 'active', 'expired', 'cancelled'].map((value) => (
                <button
                  key={value}
                  className={`btn btn-sm ${filter === value ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setFilter(value)}
                >
                  {value}
                </button>
              ))}
            </div>

            <button className="btn btn-outline btn-sm" onClick={loadPolicies} disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" />
                  Refreshing
                </>
              ) : (
                'Refresh'
              )}
            </button>
          </div>
        </Reveal>

        <Reveal delay={240}>
          {loading ? (
            <div className="glass-card section-loading">
              <span className="spinner" />
              <p>Loading policy states from chain...</p>
            </div>
          ) : filteredPolicies.length === 0 ? (
            <div className="empty-state glass-card" style={{ padding: '48px 24px' }}>
              <div className="empty-icon">🛡️</div>
              <h3>No Policies Found</h3>
              <p>The current filter does not have any matching policy positions.</p>
            </div>
          ) : (
            <div className="portfolio-list">
              {filteredPolicies.map((policy) => {
                const expired = policy.endDate < now;
                const type = Number(policy.policyType);

                return (
                  <article key={String(policy.id)} className="portfolio-row glass-card" onClick={() => setSelected(policy)}>
                    <div className="portfolio-row__identity">
                      <span className="portfolio-row__icon">{TYPE_ICONS[type]}</span>
                      <div>
                        <strong>{TYPE_LABELS[type]} Insurance</strong>
                        <p>Policy #{String(policy.id)}</p>
                      </div>
                    </div>

                    <div className="portfolio-row__metrics">
                      <div>
                        <span>Coverage</span>
                        <strong>{safeFormatEther(policy.coverageAmount)} ETH</strong>
                      </div>
                      <div>
                        <span>Premium</span>
                        <strong>{safeFormatEther(policy.premiumAmount)} ETH / mo</strong>
                      </div>
                      <div>
                        <span>Ends</span>
                        <strong>{formatDate(policy.endDate)}</strong>
                      </div>
                    </div>

                    <div className="portfolio-row__status">
                      <StatusBadge status={Number(policy.status)} expired={expired} />
                      <span className="portfolio-row__chevron">›</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Reveal>
      </div>

      {selected ? (
        <PolicyModal
          policy={selected}
          onClose={() => setSelected(null)}
          onPayPremium={handlePayPremium}
          onCancel={handleCancel}
          onRenew={handleRenew}
          loading={txLoading}
        />
      ) : null}

      <ToastContainer toasts={toasts} remove={remove} />
    </div>
  );
}
