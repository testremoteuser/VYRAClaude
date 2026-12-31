import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page">
        <h1 className="text-3xl">Er ging iets mis</h1>
        <p className="my-3">Je gegevens staan nog op dit apparaat. Herlaad de app om verder te gaan.</p>
        <button className="btn" onClick={() => location.reload()}>Herladen</button>
      </main>
    );
  }
}

registerSW({ immediate: true });
createRoot(document.getElementById('root')!).render(<StrictMode><Boundary><App /></Boundary></StrictMode>);
