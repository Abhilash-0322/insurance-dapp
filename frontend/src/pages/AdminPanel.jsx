import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext.jsx';
import { useToast } from '../hooks/useToast.js';
import { ToastContainer } from '../components/ToastContainer.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ChainProcessVisualizer } from '../components/ChainProcessVisualizer.jsx';
import { FlowGraph } from '../components/FlowGraph.jsx';
import { delay } from '../utils/delay.js';
import { normalizeClaim, safeFormatEther } from '../utils/formatters.js';

function formatDate(ts) {
  if (!ts || ts === 0n) return '—';
  return new Date(Number(ts) * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const PROCESS_STEPS = [
  { icon: '📥', label: 'Claim selected', detail: 'An operator opens the next pending claim for review.' },
  { icon: '🔍', label: 'Policy and treasury checked', detail: 'Coverage and liquidity are verified before action.' },
  { icon: '👛', label: 'Owner wallet signs', detail: 'The admin wallet authorizes the approve or reject call.' },
  { icon: '🧠', label: 'Contract executes decision', detail: 'The claim outcome is written to chain and payout may settle.' },
  { icon: '🗂️', label: 'Operations board syncs', detail: 'The queue and resolved history refresh with the new claim state.' },
];

const PROCESS_CONFIG = {
  idle: {
    title: 'Claims command center',
    description: 'Owner review, treasury checks, contract execution, and claim settlement run in one route.',
    accent: '#7d7cff',
  },
  approve: {
    title: 'Approval pipeline',
    description: 'Approvals now visibly route through treasury validation and on-chain settlement.',
    accent: '#34d399',
  },
  reject: {
    title: 'Rejection pipeline',
    description: 'Rejections now render as an explicit contract-backed decision path with reason capture.',
    accent: '#fb7185',
  },
};

export default function AdminPanel() {
  const { account, contract, isOwner, connectWallet } = useWallet();
  const { toasts, success, error, remove } = useToast();

  const [pendingClaims, setPendingClaims] = useState([]);
  const [resolvedClaims, setResolvedClaims] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, balance: '0' });
  const [loading, setLoading] = useState(false);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [tab, setTab] = useState('pending');
  const [process, setProcess] = useState({ mode: 'idle', step: 0, txHash: null });

  const loadData = useCallback(async () => {
    if (!contract) return;

    setLoading(true);
    try {
      const totalClaims = Number(await contract.getTotalClaims());
      const balance = await contract.getContractBalance();

      const claims = [];
      for (let index = 1; index <= totalClaims; index += 1) {
        const claim = await contract.getClaim(index);
        claims.push(normalizeClaim(claim, BigInt(index)));
      }

      const pending = claims.filter((claim) => claim.status === 0n);
      const resolved = claims.filter((claim) => claim.status !== 0n).reverse();

      setPendingClaims(pending);
      setResolvedClaims(resolved);
      setStats({
        total: totalClaims,
        pending: pending.length,
        approved: claims.filter((claim) => claim.status === 1n).length,
        rejected: claims.filter((claim) => claim.status === 2n).length,
        balance: safeFormatEther(balance),
      });
    } catch (err) {
      console.error(err);
      error('Load Error', 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [contract, error]);

  useEffect(() => {
    if (isOwner) loadData();
  }, [isOwner, loadData]);

  const runAdminAction = useCallback(
    async ({ mode, action, successTitle, successMessage }) => {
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
        await delay(2100);
        await loadData();
      } catch (err) {
        console.error(err);
        error('Action Failed', (err.reason || err.message || 'Transaction failed').slice(0, 120));
      }
    },
    [error, loadData, success]
  );

  const handleApprove = async (claimId) => {
    const claim = pendingClaims.find((item) => item.id === claimId);
    const balance = await contract.getContractBalance();
    if (balance < claim.claimAmount) {
      error('Insufficient Funds', 'The contract balance is lower than the requested payout.');
      return;
    }

    runAdminAction({
      mode: 'approve',
      action: () => contract.approveClaim(claimId),
      successTitle: 'Claim Approved',
      successMessage: `Claim #${String(claimId)} has been approved and settled.`,
    });
  };

  const handleReject = async () => {
    if (!rejectModal || !rejectReason.trim()) return;

    await runAdminAction({
      mode: 'reject',
      action: () => contract.rejectClaim(rejectModal, rejectReason.trim()),
      successTitle: 'Claim Rejected',
      successMessage: `Claim #${String(rejectModal)} has been rejected.`,
    });

    setRejectModal(null);
    setRejectReason('');
  };

  if (!account) {
    return (
      <div className="page-content">
        <div className="container" style={{ paddingTop: 60 }}>
          <div className="empty-state">
            <div className="empty-icon">🔗</div>
            <h3>Connect Your Wallet</h3>
            <p>Connect your admin wallet to open the claims command center.</p>
            <button className="btn btn-primary" onClick={connectWallet}>
              Connect Wallet
            </button>
          </div>
        </div>
        <ToastContainer toasts={toasts} remove={remove} />
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="page-content">
        <div className="container" style={{ paddingTop: 60 }}>
          <div className="empty-state">
            <div className="empty-icon">🔒</div>
            <h3>Access Denied</h3>
            <p>The admin panel is limited to the contract owner account.</p>
          </div>
        </div>
        <ToastContainer toasts={toasts} remove={remove} />
      </div>
    );
  }

  const processConfig = PROCESS_CONFIG[process.mode];
  const displayClaims = tab === 'pending' ? pendingClaims : resolvedClaims;
  const adminNodes = [
    { id: 'queue', icon: '📥', label: 'Pending queue', caption: `${stats.pending} waiting`, x: 110, y: 250, state: 'active' },
    { id: 'policy', icon: '🛡️', label: 'Policy check', caption: 'coverage validation', x: 320, y: 140, state: 'success' },
    { id: 'owner', icon: '👛', label: 'Owner wallet', caption: 'decision signature', x: 520, y: 140, state: process.step >= 2 ? 'active' : undefined },
    { id: 'contract', icon: '🧠', label: 'Claim contract', caption: process.step >= 3 ? 'decision execution' : 'awaiting action', x: 720, y: 260, state: process.step >= 3 ? 'active' : undefined },
    { id: 'treasury', icon: '🏦', label: 'Treasury check', caption: `${Number(stats.balance).toFixed(3)} ETH`, x: 520, y: 430, state: process.step >= 1 ? 'success' : undefined },
    { id: 'settlement', icon: '💸', label: 'Settlement rail', caption: process.step >= 4 ? 'result written' : 'pending result', x: 890, y: 430, state: process.step >= 4 ? 'success' : 'active' },
  ];
  const adminConnections = [
    { id: 'queue-policy', from: 'queue', to: 'policy', color: '#8b5cf6', stage: 1, label: 'Claim intake' },
    { id: 'policy-owner', from: 'policy', to: 'owner', color: '#22d3ee', stage: 2, label: 'Owner sign' },
    { id: 'owner-contract', from: 'owner', to: 'contract', color: '#fb923c', stage: 3, label: 'Decision call' },
    { id: 'policy-treasury', from: 'policy', to: 'treasury', color: '#34d399', stage: 1, label: 'Liquidity check' },
    { id: 'contract-settlement', from: 'contract', to: 'settlement', color: '#a78bfa', stage: 4, label: 'Settlement result' },
  ];

  return (
    <div className="page-content page-scene">
      <div className="container">
        <Reveal className="admin-hero">
          <div className="admin-hero__copy">
            <p className="section-label">Administration</p>
            <h1>Claims Command Center</h1>
            <p>
              Owner review, liquidity checks, contract execution, and settlement routes stay visible
              across the command center.
            </p>
          </div>

          <FlowGraph
            eyebrow="Decision rail"
            title="Claim decision routes"
            accent="#fb923c"
            nodes={adminNodes}
            connections={adminConnections}
            activeStage={process.step}
            status={process.txHash ? 'success' : 'live'}
            minHeight={420}
          />
        </Reveal>

        <Reveal delay={100}>
          <div className="grid-4" style={{ marginBottom: 32 }}>
            <div className="stat-card">
              <div className="stat-icon">📋</div>
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Total Claims</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">⏳</div>
              <div className="stat-value">{stats.pending}</div>
              <div className="stat-label">Pending Review</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">✅</div>
              <div className="stat-value">{stats.approved}</div>
              <div className="stat-label">Approved</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">💰</div>
              <div className="stat-value">{Number(stats.balance).toFixed(3)}</div>
              <div className="stat-label">Treasury (ETH)</div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={180}>
          <ChainProcessVisualizer
            eyebrow="Decision sequence"
            title={processConfig.title}
            description={processConfig.description}
            steps={PROCESS_STEPS}
            activeStep={process.step}
            accent={processConfig.accent}
            txHash={process.txHash}
            metrics={[
              { label: 'Active tab', value: tab },
              { label: 'Claims waiting', value: String(stats.pending) },
            ]}
            status={process.txHash ? 'success' : 'live'}
          />
        </Reveal>

        <Reveal delay={240}>
          <div className="toolbar">
            <div className="toolbar__group">
              <button
                className={`btn btn-sm ${tab === 'pending' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTab('pending')}
              >
                Pending ({stats.pending})
              </button>
              <button
                className={`btn btn-sm ${tab === 'resolved' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTab('resolved')}
              >
                Resolved ({stats.approved + stats.rejected})
              </button>
            </div>

            <button className="btn btn-outline btn-sm" onClick={loadData} disabled={loading}>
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

        <Reveal delay={280}>
          {loading ? (
            <div className="glass-card section-loading">
              <span className="spinner" />
              <p>Loading claims command center...</p>
            </div>
          ) : displayClaims.length === 0 ? (
            <div className="empty-state glass-card" style={{ padding: '48px 24px' }}>
              <div className="empty-icon">🎉</div>
              <h3>{tab === 'pending' ? 'No Pending Claims' : 'No Resolved Claims'}</h3>
              <p>{tab === 'pending' ? 'All claims are currently processed.' : 'Resolved decisions will appear here.'}</p>
            </div>
          ) : (
            <div className="admin-list">
              {displayClaims.map((claim) => (
                <article key={String(claim.id)} className="admin-card glass-card">
                  <div className="admin-card__header">
                    <div>
                      <div className="admin-card__title">
                        <strong>Claim #{String(claim.id)}</strong>
                        {claim.status === 0n ? (
                          <span className="badge badge-pending"><span className="pulse-dot" />Pending</span>
                        ) : claim.status === 1n ? (
                          <span className="badge badge-approved"><span className="pulse-dot" />Approved</span>
                        ) : (
                          <span className="badge badge-rejected"><span className="pulse-dot" />Rejected</span>
                        )}
                      </div>
                      <p>
                        Policy #{String(claim.policyId)} · {claim.claimant.slice(0, 8)}...
                        {claim.claimant.slice(-4)} · Filed {formatDate(claim.filedAt)}
                      </p>
                    </div>

                    <div className="admin-card__amount">
                      <strong>{safeFormatEther(claim.claimAmount)} ETH</strong>
                      <span>Requested payout</span>
                    </div>
                  </div>

                  <p className="admin-card__description">{claim.description}</p>

                  {claim.status === 2n && claim.rejectionReason ? (
                    <div className="admin-card__reason">
                      <span>Rejection reason</span>
                      <strong>{claim.rejectionReason}</strong>
                    </div>
                  ) : null}

                  {claim.status === 0n ? (
                    <div className="admin-card__actions">
                      <button className="btn btn-success" onClick={() => handleApprove(claim.id)}>
                        Approve & Pay
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => {
                          setRejectModal(claim.id);
                          setRejectReason('');
                        }}
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <p className="admin-card__resolved">Resolved {formatDate(claim.resolvedAt)}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </Reveal>
      </div>

      {rejectModal !== null ? (
        <div className="modal-overlay" onClick={() => setRejectModal(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Reject Claim #{String(rejectModal)}</div>
              <button className="modal-close" onClick={() => setRejectModal(null)}>
                ✕
              </button>
            </div>

            <div className="form-group">
              <label className="form-label">Rejection reason</label>
              <textarea
                className="form-textarea"
                placeholder="Explain why the claim is being rejected."
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                required
              />
            </div>

            <div className="modal-actions">
              <button className="btn btn-danger" onClick={handleReject} disabled={!rejectReason.trim()}>
                Confirm Reject
              </button>
              <button className="btn btn-outline" onClick={() => setRejectModal(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ToastContainer toasts={toasts} remove={remove} />
    </div>
  );
}
