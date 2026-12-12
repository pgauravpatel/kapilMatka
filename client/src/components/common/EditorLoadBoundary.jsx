import { Component } from 'react';

export default class EditorLoadBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Forum editor failed to load', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rich-text-editor-loading" role="alert">
          <p>The post editor could not be loaded.</p>
          <button
            className="secondary-btn"
            onClick={() => window.location.reload()}
            type="button"
          >
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
