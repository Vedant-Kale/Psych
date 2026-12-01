'use client';

import { Component, type ReactNode } from 'react';

/** Anything that throws in the 3D layer (a driver fault, a chunk that will not load) leaves the still picture. */
export class KeepTheStill extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
