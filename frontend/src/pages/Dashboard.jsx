import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { ChainProcessVisualizer } from '../components/ChainProcessVisualizer.jsx';
import { FlowGraph } from '../components/FlowGraph.jsx';
import { normalizeClaim, normalizePolicy, safeFormatEther } from '../utils/formatters.js';

const TYPE_LABELS = ['Health', 'Vehicle', 'Life', 'Property'];
const TYPE_ICONS = ['🏥', '🚗', '💎', '🏠'];

export default function Dashboard() {
  const { account, contract, connectWallet } = useWallet();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    totalPolicies: 0,
    totalClaims: 0,
    balance: '0',
    activePolicies: 0,
    pendingClaims: 0,
  });
  const [recentPolicies, setRecentPolicies] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!contract || !account) return;
    setLoading(true);
    try {
      const [totalPolicies, totalClaims, balance] = await Promise.all([
        contract.getTotalPolicies(),
        contract.getTotalClaims(),
        contract.getContractBalance(),
      ]);

      const userPolicyIds = await contract.getUserPolicies(account);
      const userClaimIds = await contract.getUserClaims(account);

      const recentIds = userPolicyIds.slice(-4).reverse();
      const policies = await Promise.all(recentIds.map((id) => contract.getPolicy(id)));
      const normalizedPolicies = policies.map((policy, index) => normalizePolicy(policy, recentIds[index]));
      const now = BigInt(Math.floor(Date.now() / 1000));

      let pending = 0;
      for (const claimId of userClaimIds) {
        const claim = normalizeClaim(await contract.getClaim(claimId), claimId);
        if (claim.status === 0n) pending += 1;
      }

      setStats({
        totalPolicies: Number(totalPolicies),
        totalClaims: Number(totalClaims),
        balance: safeFormatEther(balance),
        activePolicies: normalizedPolicies.filter((policy) => policy.status === 0n && policy.endDate > now).length,
        pendingClaims: pending,
      });

      setRecentPolicies(normalizedPolicies);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [account, contract]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!account) {
    return (
      <div className="page-content">
        <div className="container" style={{ paddingTop: 60 }}>
          <div className="empty-state">
            <div className="empty-icon">🔗</div>
            <h3>Connect Your Wallet</h3>
            <p>Connect MetaMask to unlock the control room and track the protocol live.</p>
            <button className="btn btn-primary" onClick={connectWallet}>
              Connect Wallet
            </button>
          </div>
        </div>
      </div>
    );
  }

  const controlRoomNodes = [
    { id: 'wallet', icon: '👛', label: 'Wallet session', caption: 'connected account', x: 110, y: 250, state: 'active' },
    { id: 'policies', icon: '🛡️', label: 'Policy vault', caption: `${stats.activePolicies} active`, x: 320, y: 130, state: 'success' },
    { id: 'claims', icon: '📋', label: 'Claims queue', caption: `${stats.pendingClaims} pending`, x: 320, y: 390, state: stats.pendingClaims ? 'active' : 'success' },
    { id: 'platform', icon: '🌐', label: 'Protocol state', caption: `${stats.totalPolicies} policies`, x: 640, y: 140, state: 'active' },
    { id: 'treasury', icon: '🏦', label: 'Treasury', caption: `${Number(stats.balance).toFixed(3)} ETH`, x: 860, y: 260, state: 'success' },
    { id: 'view', icon: '🖥️', label: 'Control room', caption: 'synced board', x: 640, y: 460, state: loading ? 'active' : 'success' },
  ];

  const controlRoomConnections = [
    { id: 'wallet-policies', from: 'wallet', to: 'policies', color: '#8b5cf6', stage: 1, label: 'Policy reads' },
    { id: 'wallet-claims', from: 'wallet', to: 'claims', color: '#22d3ee', stage: 2, label: 'Claim reads' },
    { id: 'policies-platform', from: 'policies', to: 'platform', color: '#34d399', stage: 3, label: 'Coverage state' },
    { id: 'claims-view', from: 'claims', to: 'view', color: '#38bdf8', stage: 3, label: 'Queue state' },
    { id: 'platform-treasury', from: 'platform', to: 'treasury', color: '#fb923c', stage: 4, label: 'Liquidity read' },
    { id: 'platform-view', from: 'platform', to: 'view', color: '#a78bfa', stage: 4, label: 'Board sync' },
  ];

  return (
    <div className="page-content page-scene">
      <div className="container">
        <Reveal className="control-room">
          <div className="control-room__copy">
            <p className="section-label">Overview</p>
            <h1>Protocol Control Room</h1>
            <p>
              Wallet state, policy activity, claim pressure, and treasury liquidity move through one
              coordinated route map.
            </p>

            <div className="wallet-banner">
              <div className="wallet-banner-icon">🔗</div>
              <div className="wallet-banner-text">
                <h3>Connected Wallet</h3>
                <p style={{ fontFamily: 'monospace', fontSize: 13 }}>{account}</p>
              </div>
            </div>

            <div className="control-room__actions">
              <button className="btn btn-primary" onClick={() => navigate('/buy-policy')}>
                Launch Purchase Flow
              </button>
              <button className="btn btn-outline" onClick={() => navigate('/claims')}>
                Open Claims Engine
              </button>
              <button className="btn btn-outline" onClick={loadData} disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner" />
                    Syncing
                  </>
                ) : (
                  'Refresh Signals'
                )}
              </button>
            </div>
          </div>

          <FlowGraph
            eyebrow="Live map"
            title="Protocol state routes"
            accent="#22d3ee"
            nodes={controlRoomNodes}
            connections={controlRoomConnections}
            activeStage={loading ? 2 : 4}
            status={loading ? 'live' : 'success'}
            minHeight={430}
          />
        </Reveal>

        <Reveal delay={120}>
          <div className="grid-4" style={{ marginBottom: 32 }}>
            <div className="stat-card">
              <div className="stat-icon">🛡️</div>
              <div className="stat-value">{loading ? '…' : stats.activePolicies}</div>
              <div className="stat-label">Active Policies</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">📋</div>
              <div className="stat-value">{loading ? '…' : stats.pendingClaims}</div>
              <div className="stat-label">Pending Claims</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">🌐</div>
              <div className="stat-value">{loading ? '…' : stats.totalPolicies}</div>
              <div className="stat-label">Platform Policies</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">💰</div>
              <div className="stat-value">{loading ? '…' : Number(stats.balance).toFixed(3)}</div>
              <div className="stat-label">Treasury Balance (ETH)</div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={180}>
          <ChainProcessVisualizer
            eyebrow="System heartbeat"
            title="How the dashboard reads the protocol"
            description="Wallet, policy state, claim queue, treasury balance, and board sync move in a fixed read order."
            steps={[
              { icon: '👛', label: 'Wallet session', detail: 'Detect the current user and signer context.' },
              { icon: '🛡️', label: 'Policy scan', detail: 'Read current policies and compute active coverage.' },
              { icon: '📋', label: 'Claim scan', detail: 'Check pending and resolved claim queues.' },
              { icon: '🏦', label: 'Treasury read', detail: 'Measure live contract liquidity for payouts.' },
              { icon: '🖥️', label: 'Board sync', detail: 'Refresh the control room with the current protocol state.' },
            ]}
            activeStep={loading ? 2 : 4}
            accent="#22d3ee"
            metrics={[
              { label: 'Wallet state', value: 'Connected' },
              { label: 'Refresh mode', value: loading ? 'Reading chain' : 'Synced' },
            ]}
            status={loading ? 'live' : 'success'}
          />
        </Reveal>

        <Reveal delay={240}>
          <div className="glass-card dashboard-section">
            <div className="dashboard-section__header">
              <div>
                <p className="section-label">Recent activity</p>
                <h2>Latest policy positions</h2>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => navigate('/my-policies')}>
                View portfolio
              </button>
            </div>

            {loading ? (
              <div className="section-loading">
                <span className="spinner" />
                <p>Reading policy cards from chain...</p>
              </div>
            ) : recentPolicies.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 24px' }}>
                <div className="empty-icon" style={{ fontSize: 42 }}>
                  🛡️
                </div>
                <h3>No Policies Yet</h3>
                <p>Purchase your first coverage plan to populate the command center.</p>
                <button className="btn btn-primary btn-sm" onClick={() => navigate('/buy-policy')}>
                  Buy Policy
                </button>
              </div>
            ) : (
              <div className="recent-list">
                {recentPolicies.map((policy) => {
                  const now = BigInt(Math.floor(Date.now() / 1000));
                  const expired = policy.endDate < now;
                  const badgeClass =
                    policy.status === 2n ? 'badge-cancelled' : expired ? 'badge-expired' : 'badge-active';
                  const statusLabel = policy.status === 2n ? 'Cancelled' : expired ? 'Expired' : 'Active';

                  return (
                    <article key={String(policy.id)} className="recent-card">
                      <div className="recent-card__icon">{TYPE_ICONS[Number(policy.policyType)]}</div>
                      <div className="recent-card__body">
                        <strong>
                          {TYPE_LABELS[Number(policy.policyType)]} Policy #{String(policy.id)}
                        </strong>
                        <p>
                          Coverage {safeFormatEther(policy.coverageAmount)} ETH · Premium{' '}
                          {safeFormatEther(policy.premiumAmount)} ETH / month
                        </p>
                      </div>
                      <span className={`badge ${badgeClass}`}>
                        <span className="pulse-dot" />
                        {statusLabel}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
