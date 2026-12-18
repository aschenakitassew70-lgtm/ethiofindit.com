import { OmniverseCommandCenter } from './OmniverseCommandCenter';

export function OmniverseApp() {
  const handleExit = () => {
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return <OmniverseCommandCenter apiBase="/api/omniverse" onExit={handleExit} />;
}

export default OmniverseApp;
