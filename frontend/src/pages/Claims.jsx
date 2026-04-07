import { useState, useEffect, useCallback, useMemo } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext.jsx';
import { useToast } from '../hooks/useToast.js';
import { ToastContainer } from '../components/ToastContainer.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ChainProcessVisualizer } from '../components/ChainProcessVisualizer.jsx';
import { FlowGraph } from '../components/FlowGraph.jsx';
import { delay } from '../utils/delay.js';
import { normalizeClaim, normalizePolicy, safeFormatEther } from '../utils/formatters.js';

const TYPE_LABELS = ['Health', 'Vehicle', 'Life', 'Property'];
const TYPE_ICONS = ['🏥', '🚗', '💎', '🏠'];
const CLAIM_STATUS = ['Pending', 'Approved', 'Rejected'];
const CLAIM_BADGE = ['badge-pending', 'badge-approved', 'badge-rejected'];

function formatDate(ts) {
  if (!ts || ts === 0n) return '—';
  return new Date(Number(ts) * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function Claims() {
  const { account, contract, connectWallet } = useWallet();
  const { toasts, success, error, remove } = useToast();

  const [policies, setPolicies] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(false);
  const [txLoading, setTxLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [process, setProcess] = useState({ step: 0, txHash: null });
  const [form, setForm] = useState({ policyId: '', description: '', amount: '' });

  const selectedPolicy = useMemo(
    () => policies.find((policy) => String(policy.id) === String(form.policyId)) ?? null,
    [form.policyId, policies]
  );

  const loadData = useCallback(async () => {
    if (!contract || !account) return;

    setLoading(true);
    try {
      const policyIds = await contract.getUserPolicies(account);
      const claimIds = await contract.getUserClaims(account);
      const now = BigInt(Math.floor(Date.now() / 1000));

      const policyList = await Promise.all(policyIds.map((id) => contract.getPolicy(id)));
      const claimList = await Promise.all(claimIds.map((id) => contract.getClaim(id)));

      setPolicies(
        policyList
          .map((policy, index) => normalizePolicy(policy, policyIds[index]))
          .filter((policy) => policy.status === 0n && policy.endDate > now)
      );
      setClaims(claimList.map((claim, index) => normalizeClaim(claim, claimIds[index])).reverse());
    } catch (err) {
      console.error(err);
      error('Load Error', 'Failed to load claims data.');
    } finally {
      setLoading(false);
    }
  }, [account, contract, error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFileClaim = async (event) => {
    event.preventDefault();
    if (!form.policyId || !form.description || !form.amount) return;

    setTxLoading(true);
    setProcess({ step: 1, txHash: null });

    try {
      const amountWei = ethers.parseEther(form.amount);
      if (selectedPolicy && amountWei > selectedPolicy.coverageAmount) {
        error(
          'Claim Amount Too High',
          `This policy covers up to ${safeFormatEther(selectedPolicy.coverageAmount)} ETH.`
        );
        setTxLoading(false);
        setProcess({ step: 0, txHash: null });
        return;
      }

      await delay(1100);
      const transaction = await contract.fileClaim(form.policyId, form.description, amountWei);

      setProcess({ step: 2, txHash: transaction.hash });
      success('Claim Submitted', 'Your claim has entered the review lane.');
      await delay(1800);
      setProcess({ step: 3, txHash: transaction.hash });

      await transaction.wait();
      setProcess({ step: 4, txHash: transaction.hash });
      await delay(2100);
      setForm({ policyId: '', description: '', amount: '' });
      setShowForm(false);
      await loadData();
    } catch (err) {
      console.error(err);
      error('Claim Failed', (err.reason || err.message || 'Transaction failed').slice(0, 120));
    } finally {
      setTxLoading(false);
    }
  };

  if (!account) {
    return (
      <div className="page-content">
        <div className="container" style={{ paddingTop: 60 }}>
          <div className="empty-state">
            <div className="empty-icon">🔗</div>
            <h3>Connect Your Wallet</h3>
            <p>Connect MetaMask to file claims and watch the review path play out.</p>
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
        <Reveal className="claims-hero">
          <div>
            <p className="section-label">Claims center</p>
            <h1>Insurance Claims</h1>
            <p>
              Filing a claim moves through wallet signing, relay propagation, review queue intake,
              and final resolution.
            </p>
          </div>

          <div className="claims-hero__actions">
            <button className="btn btn-primary" onClick={() => setShowForm((current) => !current)}>
              {showForm ? 'Close Claim Form' : 'File New Claim'}
            </button>
            <button className="btn btn-outline" onClick={loadData} disabled={loading}>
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

        <Reveal delay={100}>
          <FlowGraph
            eyebrow="Claim route"
            title="Claim submission routes"
            accent="#2dd4bf"
            activeStage={process.step}
            status={process.txHash ? 'success' : 'live'}
            minHeight={390}
            nodes={[
              { id: 'policy', icon: '🛡️', label: 'Active policy', caption: `${policies.length} eligible`, x: 110, y: 260, state: 'active' },
              { id: 'wallet', icon: '👛', label: 'Wallet signer', caption: process.step >= 1 ? 'claim signed' : 'awaiting form', x: 310, y: 140, state: process.step >= 1 ? 'active' : undefined },
              { id: 'relay', icon: '📡', label: 'Relay cluster', caption: process.step >= 2 ? 'claim broadcast' : 'standby', x: 500, y: 140, state: process.step >= 2 ? 'active' : undefined },
              { id: 'queue', icon: '🛰️', label: 'Review queue', caption: process.step >= 3 ? 'pending intake' : 'awaiting tx', x: 720, y: 250, state: process.step >= 3 ? 'active' : undefined },
              { id: 'history', icon: '📚', label: 'Claim history', caption: `${claims.length} tracked`, x: 520, y: 430, state: process.step >= 4 ? 'success' : undefined },
              { id: 'result', icon: '📋', label: 'Claim record', caption: process.step >= 4 ? 'stored state' : 'pending result', x: 870, y: 430, state: process.step >= 4 ? 'success' : 'active' },
            ]}
            connections={[
              { id: 'policy-wallet', from: 'policy', to: 'wallet', color: '#8b5cf6', stage: 1, label: 'Claim intent' },
              { id: 'wallet-relay', from: 'wallet', to: 'relay', color: '#22d3ee', stage: 2, label: 'Signed claim' },
              { id: 'relay-queue', from: 'relay', to: 'queue', color: '#fb923c', stage: 3, label: 'Queue intake' },
              { id: 'queue-history', from: 'queue', to: 'history', color: '#34d399', stage: 4, label: 'History update' },
              { id: 'history-result', from: 'history', to: 'result', color: '#a78bfa', stage: 4, label: 'Claim record' },
            ]}
          />
        </Reveal>

        <Reveal delay={160}>
          <ChainProcessVisualizer
            eyebrow="Claim choreography"
            title="Claim submission sequence"
            description="Submission, relay propagation, review queue placement, and final state resolution run in order."
            steps={[
              { icon: '📝', label: 'Claim drafted', detail: 'Policy and requested amount are packaged into the claim.' },
              { icon: '👛', label: 'Wallet signs', detail: 'The user confirms the claim request with their wallet.' },
              { icon: '📡', label: 'Claim broadcasts', detail: 'The request propagates and becomes a chain-visible event.' },
              { icon: '🛰️', label: 'Review queue updates', detail: 'The admin lane receives the new pending claim.' },
              { icon: '📚', label: 'Claim record updates', detail: 'The claim history and status cards refresh with the latest state.' },
            ]}
            activeStep={process.step}
            accent="#2dd4bf"
            txHash={process.txHash}
            status={process.txHash ? 'success' : 'live'}
            metrics={[
              { label: 'Active policies', value: String(policies.length) },
              { label: 'Claims tracked', value: String(claims.length) },
            ]}
          />
        </Reveal>

        {showForm ? (
          <Reveal delay={220}>
            <div className="glass-card claim-form-card">
              <div className="dashboard-section__header">
                <div>
                  <p className="section-label">New claim</p>
                  <h2>Submit a claim into the protocol</h2>
                </div>
              </div>

              <form onSubmit={handleFileClaim} className="claim-form">
                <div className="claim-form__grid">
                  <div className="form-group">
                    <label className="form-label">Policy</label>
                    <select
                      className="form-select"
                      value={form.policyId}
                      onChange={(event) => setForm((current) => ({ ...current, policyId: event.target.value }))}
                      required
                    >
                      <option value="">Select active policy</option>
                      {policies.map((policy) => (
                        <option key={String(policy.id)} value={String(policy.id)}>
                          #{String(policy.id)} · {TYPE_ICONS[Number(policy.policyType)]}{' '}
                          {TYPE_LABELS[Number(policy.policyType)]} · {safeFormatEther(policy.coverageAmount)} ETH
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Claim amount (ETH)</label>
                    <input
                      className="form-input"
                      type="number"
                      min="0.001"
                      max={selectedPolicy ? safeFormatEther(selectedPolicy.coverageAmount) : undefined}
                      step="0.001"
                      placeholder={selectedPolicy ? `Max ${safeFormatEther(selectedPolicy.coverageAmount)}` : '0.05'}
                      value={form.amount}
                      onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                      required
                    />
                    {selectedPolicy ? (
                      <p style={{ color: 'var(--t-secondary)', fontSize: 12 }}>
                        Coverage cap: {safeFormatEther(selectedPolicy.coverageAmount)} ETH
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Claim description</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Describe what happened, when it occurred, and why this policy should respond."
                    value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                    minLength={20}
                    required
                  />
                </div>

                <div className="claim-form__actions">
                  <button type="submit" className="btn btn-primary" disabled={txLoading || policies.length === 0}>
                    {txLoading ? (
                      <>
                        <span className="spinner" />
                        Submitting
                      </>
                    ) : (
                      'Submit Claim'
                    )}
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </Reveal>
        ) : null}

        <Reveal delay={240}>
          <div className="glass-card dashboard-section">
            <div className="dashboard-section__header">
              <div>
                <p className="section-label">Claims history</p>
                <h2>Every submitted claim, with visible status</h2>
              </div>
            </div>

            {loading ? (
              <div className="section-loading">
                <span className="spinner" />
                <p>Loading claims from chain...</p>
              </div>
            ) : claims.length === 0 ? (
              <div className="empty-state" style={{ padding: '36px 24px' }}>
                <div className="empty-icon" style={{ fontSize: 42 }}>
                  📋
                </div>
                <h3>No Claims Yet</h3>
                <p>Your claims history will appear here as soon as one is filed.</p>
              </div>
            ) : (
              <div className="claim-list">
                {claims.map((claim) => (
                  <article key={String(claim.id)} className="claim-card">
                    <div className="claim-card__header">
                      <div>
                        <strong>Claim #{String(claim.id)}</strong>
                        <p>
                          Policy #{String(claim.policyId)} · Filed {formatDate(claim.filedAt)}
                        </p>
                      </div>
                      <span className={`badge ${CLAIM_BADGE[Number(claim.status)]}`}>
                        <span className="pulse-dot" />
                        {CLAIM_STATUS[Number(claim.status)]}
                      </span>
                    </div>

                    <p className="claim-card__description">{claim.description}</p>

                    <div className="claim-card__meta">
                      <ClaimMeta label="Amount" value={`${safeFormatEther(claim.claimAmount)} ETH`} />
                      {claim.resolvedAt > 0n ? (
                        <ClaimMeta label="Resolved" value={formatDate(claim.resolvedAt)} />
                      ) : null}
                      {claim.status === 2n && claim.rejectionReason ? (
                        <ClaimMeta label="Reason" value={claim.rejectionReason} color="var(--a-red)" />
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </div>

      <ToastContainer toasts={toasts} remove={remove} />
    </div>
  );
}

function ClaimMeta({ label, value, color }) {
  return (
    <div className="claim-meta">
      <span>{label}</span>
      <strong style={{ color: color || 'var(--t-primary)' }}>{value}</strong>
    </div>
  );
}
