import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthPage } from './AuthPage';

describe('AuthPage', () => {
  it('renders Sign In mode by default and switches to Create Account and Reset Password', () => {
    render(<AuthPage />);

    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(screen.getByLabelText(/email address/i)).toBeTruthy();
    expect(screen.getByLabelText(/^password$/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /continue with google/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /sign in with test account/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText('Create your journal')).toBeTruthy();
    expect(screen.getByLabelText(/full name/i)).toBeTruthy();
    expect(screen.getByLabelText(/confirm password/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /back to sign in/i }));
    fireEvent.click(screen.getByRole('button', { name: /forgot password\?/i }));
    expect(screen.getByText('Reset password')).toBeTruthy();
  });
});
