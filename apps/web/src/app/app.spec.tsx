import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

import App from './app';

describe('App MVP flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  it('should render successfully', () => {
    const { baseElement } = render(<App />);
    expect(baseElement).toBeTruthy();
  });

  it('renders personalized account-holder journal title instead of static Marcus branding', async () => {
    render(<App />);
    expect(screen.getAllByText("Trader's Journal").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Marcus/i)).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: /^settings$/i })[0]);
    const fullNameInput = screen.getByLabelText(/full name/i);
    fireEvent.change(fullNameInput, { target: { value: 'Roghith Anjai' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getAllByText("Roghith's Journal").length).toBeGreaterThan(0);
    });
  });

  it('can log a new trade and persist it to trade history', async () => {
    render(<App />);

    const logButtons = screen.getAllByRole('button', { name: /log trade/i });
    fireEvent.click(logButtons[0]);

    const symbolInput = screen.getByLabelText(/symbol \*/i);
    fireEvent.change(symbolInput, { target: { value: 'GBPJPY' } });

    const entryInput = screen.getByLabelText(/entry price \*/i);
    fireEvent.change(entryInput, { target: { value: '192.500' } });

    const exitInput = screen.getByLabelText(/exit price/i);
    fireEvent.change(exitInput, { target: { value: '193.100' } });

    const volumeInput = screen.getByLabelText(/volume \(lots\) \*/i);
    fireEvent.change(volumeInput, { target: { value: '0.5' } });

    const saveButton = screen.getByRole('button', { name: /save trade/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getAllByText('GBPJPY').length).toBeGreaterThan(0);
    });
  });

  it('can navigate across all MVP pages', () => {
    render(<App />);

    fireEvent.click(screen.getAllByRole('button', { name: /^accounts$/i })[0]);
    expect(screen.getByRole('heading', { name: /trading accounts/i })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /^trade history$/i })[0]);
    expect(screen.getByRole('heading', { name: /trade history/i })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /^analytics$/i })[0]);
    expect(screen.getByRole('heading', { name: /analytics & path breakdown/i })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /^strategies$/i })[0]);
    expect(screen.getByRole('heading', { name: /strategies & tags/i })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /^settings$/i })[0]);
    expect(screen.getByRole('heading', { name: /settings/i })).toBeTruthy();
  });

  it('supports switching to All Accounts combined view', () => {
    render(<App />);
    const accountSelect = screen.getByLabelText(/select trading account/i);
    fireEvent.change(accountSelect, { target: { value: 'all' } });
    expect(screen.getAllByText(/All Accounts \(3\)/i).length).toBeGreaterThan(1);
  });
});
