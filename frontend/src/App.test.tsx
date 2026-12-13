import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';

describe('App scaffold', () => {
  it('renders the Stub title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /stub/i })).toBeInTheDocument();
  });
});
