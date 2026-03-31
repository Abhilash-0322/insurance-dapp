function resolveStatusLabel(status) {
  if (status === 'success') return 'Synced';
  if (status === 'warning') return 'Attention';
  return 'Live route';
}

export function FlowGraph({
  eyebrow,
  title,
  status = 'live',
  accent = '#7d7cff',
  nodes,
  connections,
  activeStage = 0,
  minHeight = 460,
}) {
  const nodeMap = Object.fromEntries(nodes.map((node) => [node.id, node]));

  return (
    <section className="flow-graph-panel" style={{ '--flow-accent': accent, '--flow-height': `${minHeight}px` }}>
      <div className="flow-graph-panel__header">
        <div>
          {eyebrow ? <p className="section-label">{eyebrow}</p> : null}
          <h2>{title}</h2>
        </div>
        <div className={`flow-graph-panel__status is-${status}`}>
          <span className="pulse-dot" />
          {resolveStatusLabel(status)}
        </div>
      </div>

      <div className="flow-graph-panel__legend">
        {connections.map((connection) => (
          <div key={connection.id} className="flow-graph-legend__item">
            <span style={{ '--legend-color': connection.color }} />
            <strong>{connection.label}</strong>
          </div>
        ))}
      </div>

      <div className="flow-graph">
        <svg className="flow-graph__lines" viewBox="0 0 1000 620" preserveAspectRatio="none">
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
                  className={`flow-graph__line ${isComplete ? 'is-complete' : isActive ? 'is-active' : ''}`}
                  style={{ '--line-color': connection.color }}
                />
                {(isComplete || isActive) ? (
                  <circle r="5.5" className="flow-graph__pulse" style={{ '--line-color': connection.color }}>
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

        <div className="flow-graph__backdrop flow-graph__backdrop--a" />
        <div className="flow-graph__backdrop flow-graph__backdrop--b" />

        {nodes.map((node) => (
          <article
            key={node.id}
            className={`flow-graph-node ${node.state ? `is-${node.state}` : ''}`}
            style={{ left: `${node.x / 10}%`, top: `${node.y / 6.2}%` }}
          >
            <div className="flow-graph-node__core">{node.icon}</div>
            <div className="flow-graph-node__copy">
              <strong>{node.label}</strong>
              <span>{node.caption}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
