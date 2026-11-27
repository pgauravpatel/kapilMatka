export default function MarketNameControls({name,href,onJodi,onPanel,mode='both'}) {
  return (
    <div className="market-name-controls">
      <a className="market-name" href={href}>{name}</a>
      <div className="market-chart-controls" role="group" aria-label="Chart mode">
        <button type="button" className={mode === 'jodi' ? 'primary-btn active' : 'secondary-btn'} onClick={onJodi}>Jodi</button>
        <button type="button" className={mode === 'both' ? 'primary-btn active' : 'secondary-btn'} onClick={onPanel}>Panel</button>
      </div>
    </div>
  );
}
