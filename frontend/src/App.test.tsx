import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { renderWithProviders } from './test/renderWithProviders.tsx';

describe('App entry', () => {
  it('renders the Stub editorial box office masthead on /login', () => {
    renderWithProviders(<App />, { initialEntries: ['/login'] });
    expect(screen.getByRole('heading', { name: /Sign in to Stub/i })).toBeInTheDocument();
  });
});
