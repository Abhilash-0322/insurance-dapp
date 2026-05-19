import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useWallet } from '../context/WalletContext.jsx';
import { chainConfig } from '../config/chain.js';

export default function Navbar() {
  const { account, connectWallet, disconnectWallet, isOwner, loading, chainId } = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const shortAddress = account ? `${account.slice(0, 6)}…${account.slice(-4)}` : null;
  const expectedChainId = chainConfig.chainId;
  const expectedChainName = chainConfig.chainName;
  const isExpectedChain = chainId === expectedChainId;

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <NavLink to="/" className="navbar-logo" onClick={() => setMenuOpen(false)}>
          <div className="logo-icon">🛡️</div>
          <div>
            <span className="logo-text">
              Chain<span>Shield</span>
            </span>
            <small>transparent insurance protocol</small>
          </div>
        </NavLink>

        <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
          <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
            Dashboard
          </NavLink>
          <NavLink to="/buy-policy" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
            Buy Policy
          </NavLink>
          <NavLink to="/my-policies" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
            My Policies
          </NavLink>
          <NavLink to="/claims" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
            Claims
          </NavLink>
          {isOwner ? (
            <NavLink to="/admin" className={({ isActive }) => `nav-link admin-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              Admin
            </NavLink>
          ) : null}
        </div>

        <div className="navbar-wallet">
          <div className="navbar-signal">
            <span className="pulse-dot" />
            <strong>{account ? 'Protocol live' : 'Awaiting wallet'}</strong>
          </div>

          {account ? (
            <div className="wallet-info">
              {!isExpectedChain ? (
                <div className="network-warn" title={`Connect MetaMask to ${expectedChainName} (${expectedChainId})`}>
                  Wrong network: {chainId ?? 'unknown'}
                </div>
              ) : null}

              <button
                className="wallet-btn connected"
                onClick={() => {
                  disconnectWallet();
                  navigate('/');
                }}
              >
                <span className="wallet-dot" />
                {shortAddress}
              </button>
            </div>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={connectWallet} disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" />
                  Connecting
                </>
              ) : (
                'Connect Wallet'
              )}
            </button>
          )}

          <button className="hamburger" onClick={() => setMenuOpen((value) => !value)} aria-label="menu">
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>
    </nav>
  );
}
