import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ShoppingBag } from 'lucide-react';
import Login from './Login';
import CartProvider from '../cart/CartProvider';
import { CART_STORAGE_KEY } from '../cart/cartStorage';
import StoreShell from '../design/layout/StoreShell';
import { renderWithRouter } from '../test/test-utils';

const navigate = vi.fn();
const loginUser = vi.fn();
vi.mock('../utils/api', () => ({ loginUser: (...args) => loginUser(...args) }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

describe('Login', () => {
  beforeEach(() => { navigate.mockReset(); loginUser.mockReset(); });

  it('renders required credentials and submits a successful admin login', async () => {
    loginUser.mockResolvedValue({ token: 'test-token', role: 'ADMIN', userId: 7 });
    const user = userEvent.setup();
    renderWithRouter(<Login />);
    await user.type(screen.getByPlaceholderText('Email'), 'admin@example.test');
    await user.type(screen.getByPlaceholderText('Password'), 'Password@123');
    await user.click(screen.getByRole('button', { name: 'Login' }));
    await waitFor(() => expect(loginUser).toHaveBeenCalledWith('admin@example.test', 'Password@123'));
    expect(navigate).toHaveBeenCalledWith('/admin/products');
  });

  /**
   * Regression (Phase 22-B, Medium): a successful sign-in must clear the cart in
   * memory as well as in storage. A StoreShell badge is rendered next to the form
   * so the assertion is about what the customer actually sees, not just the key.
   */
  describe('cart isolation on sign-in', () => {
    const CART_NAV = [
      { to: '/user/place-order', icon: ShoppingBag, label: 'Cart', cartBadge: true },
    ];

    const renderLoginWithBadge = () =>
      renderWithRouter(
        <CartProvider>
          <Login />
          <StoreShell navItems={CART_NAV}>
            <div>Shop body</div>
          </StoreShell>
        </CartProvider>
      );

    const submit = async (user) => {
      await user.type(screen.getByPlaceholderText('Email'), 'customer@example.test');
      await user.type(screen.getByPlaceholderText('Password'), 'Password@123');
      await user.click(screen.getByRole('button', { name: 'Login' }));
    };

    beforeEach(() => {
      localStorage.clear();
      // A previous session ended without Logout, so its cart is still on disk.
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ version: 1, items: [{ productId: 1, quantity: 2 }] })
      );
    });

    it('clears the persisted cart and the on-screen badge after a successful login', async () => {
      loginUser.mockResolvedValue({ token: 'jwt', role: 'USER', userId: 5 });
      const user = userEvent.setup();
      renderLoginWithBadge();

      // The stale session's cart is visible before signing in.
      expect(screen.getByRole('link', { name: 'Cart, 2 items' })).toBeInTheDocument();

      await submit(user);

      await waitFor(() => expect(navigate).toHaveBeenCalledWith('/user'));
      // Cleared in memory immediately (no reload) and removed from storage.
      expect(screen.getByRole('link', { name: 'Cart, 0 items' })).toBeInTheDocument();
      expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    });

    it('keeps the cart when the login fails', async () => {
      loginUser.mockRejectedValue({ response: { data: { message: 'Account is deactivated.' } } });
      const user = userEvent.setup();
      renderLoginWithBadge();

      await submit(user);

      expect(await screen.findByText('Account is deactivated.')).toBeInTheDocument();
      expect(navigate).not.toHaveBeenCalled();
      expect(screen.getByRole('link', { name: 'Cart, 2 items' })).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)).items).toEqual([
        { productId: 1, quantity: 2 },
      ]);
    });
  });

  it('shows the API error without navigating', async () => {
    loginUser.mockRejectedValue({ response: { data: { message: 'Account is deactivated.' } } });
    const user = userEvent.setup();
    renderWithRouter(<Login />);
    await user.type(screen.getByPlaceholderText('Email'), 'user@example.test');
    await user.type(screen.getByPlaceholderText('Password'), 'Password@123');
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(await screen.findByText('Account is deactivated.')).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });
});
