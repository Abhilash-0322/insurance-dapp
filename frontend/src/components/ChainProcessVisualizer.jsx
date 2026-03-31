function shortHash(hash) {
  if (!hash) return null;
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
}

export function ChainProcessVisualizer({
  eyebrow,
  title,
  description,
  steps,
  activeStep = 0,
  accent = '#7d7cff',
  status = 'live',
  txHash,
  metrics = [],
  compact = false,
}) {
  const clampedStep = Math.max(0, Math.min(activeStep, steps.length - 1));

  return (
    <section
      className={`chain-process ${compact ? 'is-compact' : ''}`}
      style={{ '--process-accent': accent }}
    >
      <div className="chain-process__header">
        <div>
          {eyebrow ? <p className="chain-process__eyebrow">{eyebrow}</p> : null}
          <h3>{title}</h3>
          {description ? <p className="chain-process__description">{description}</p> : null}
        </div>

        <div className="chain-process__meta">
          <div className={`chain-process__status is-${status}`}>
            <span className="chain-process__status-dot" />
            <span>{status === 'success' ? 'Synced' : status === 'warning' ? 'Attention' : 'Live flow'}</span>
          </div>
          {txHash ? (
            <div className="chain-process__hash">
              <span>Tx hash</span>
              <strong>{shortHash(txHash)}</strong>
            </div>
          ) : null}
        </div>
      </div>

      {metrics.length > 0 ? (
        <div className="chain-process__metrics">
          {metrics.map((metric) => (
            <div key={metric.label} className="chain-process__metric">
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </div>
          ))}
        </div>
      ) : null}

      <div className="chain-process__steps">
        {steps.map((step, index) => {
          const isComplete = index < clampedStep;
          const isActive = index === clampedStep;

          return (
            <div
              key={step.label}
              className={`chain-process__step ${
                isComplete ? 'is-complete' : isActive ? 'is-active' : 'is-idle'
              }`}
            >
              <div className="chain-process__connector" />
              <div className="chain-process__node">
                <span className="chain-process__icon">{step.icon}</span>
                <div>
                  <strong>{step.label}</strong>
                  <p>{step.detail}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
