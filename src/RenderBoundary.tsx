import { Component, type ReactNode } from 'react';
export default class RenderBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="game-panel" role="alert">
        <h1>Halaman belum bisa dibuka</h1>
        <p>
          Coba muat ulang. Jawaban yang sudah terkirim tetap tersimpan di
          server.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Muat ulang halaman
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
