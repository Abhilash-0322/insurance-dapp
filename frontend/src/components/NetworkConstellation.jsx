function parsePercent(value) {
  if (typeof value === 'number') return value;
  return Number.parseFloat(String(value).replace('%', ''));
}

export function NetworkConstellation({
  title,
  subtitle,
  nodes,
  accent = '#7d7cff',
  caption = 'Realtime trust rails visualized',
}) {
  const normalizedNodes = nodes.map((node) => ({
    ...node,
    x: parsePercent(node.left),
    y: parsePercent(node.top),
  }));

  const connections = normalizedNodes
    .filter((node) => typeof node.connectTo === 'number' && normalizedNodes[node.connectTo])
    .map((node) => ({
      from: normalizedNodes[node.connectTo],
      to: node,
    }));

  return (
    <section className="constellation-card" style={{ '--constellation-accent': accent }}>
      <div className="constellation-card__intro">
        <div>
          <p className="section-label">{title}</p>
          <h3>{subtitle}</h3>
        </div>
        <div className="constellation-card__badge">
          <span className="pulse-dot" />
          {caption}
        </div>
      </div>

      <div className="constellation-stage">
        <svg className="constellation-stage__lines" viewBox="0 0 100 100" preserveAspectRatio="none">
          {connections.map((connection) => (
            <line
              key={`${connection.from.id}-${connection.to.id}`}
              x1={connection.from.x}
              y1={connection.from.y}
              x2={connection.to.x}
              y2={connection.to.y}
            />
          ))}
        </svg>

        <div className="constellation-stage__ring ring-a" />
        <div className="constellation-stage__ring ring-b" />
        <div className="constellation-stage__ring ring-c" />

        {normalizedNodes.map((node, index) => (
          <div
            key={node.id}
            className={`constellation-node ${node.state ? `is-${node.state}` : ''}`}
            style={{
              top: `${node.y}%`,
              left: `${node.x}%`,
              animationDelay: `${index * 0.25}s`,
            }}
          >
            <div className="constellation-node__core">{node.icon}</div>
            <div className="constellation-node__label">
              <strong>{node.label}</strong>
              <span>{node.caption}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
