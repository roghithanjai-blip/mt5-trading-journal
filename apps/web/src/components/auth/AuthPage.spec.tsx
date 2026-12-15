import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthPage, TEST_ACCOUNT_CREDENTIALS } from './AuthPage';

describe('AuthPage', () => {
  it('renders Sign In mode, Google Sign-In button, and Test Account helper', () => {
    render(<AuthPage />);

    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(screen.getByLabelText(/email address/i)).toBeTruthy();
    expect(screen.getByLabelText(/^password$/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /sign in with test account/i })).toBeTruthy();
    expect(screen.getByText(new RegExp(TEST_ACCOUNT_CREDENTIALS.email))).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText('Create your journal')).toBeTruthy();
    expect(screen.getByLabelText(/full name/i)).toBeTruthy();
    expect(screen.getByLabelText(/confirm password/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /back to sign in/i }));
    fireEvent.click(screen.getByRole('button', { name: /forgot password\?/i }));
    expect(screen.getByText('Reset password')).toBeTruthy();
  });
});
