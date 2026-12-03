import { Component } from 'react';
import { TriangleAlert } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';

// If a page crashes (or its code fails to download), show a message instead of a blank screen.
// `resetKey` (the current URL) clears the error when the user navigates elsewhere.
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page error:', error, info?.componentStack);
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <EmptyState
        icon={TriangleAlert}
        title="This page could not be shown"
        description="Something went wrong while displaying this page. Reloading usually fixes it. If it keeps happening, tell the administrator."
        action={
          <div className="flex gap-2">
            <Button onClick={() => window.location.reload()}>Reload the page</Button>
            <Button variant="outline" onClick={() => this.setState({ error: null })}>
              Try again
            </Button>
          </div>
        }
      />
    );
  }
}
