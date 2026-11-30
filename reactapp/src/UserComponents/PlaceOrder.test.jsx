import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import PlaceOrder from './PlaceOrder';
import CartProvider from '../cart/CartProvider';
import { CART_STORAGE_KEY } from '../cart/cartStorage';
import { renderWithRouter } from '../test/test-utils';

const fetchProductsPaged = vi.fn();
const getProduct = vi.fn();
const createOrder = vi.fn();
const payOrder = vi.fn();
const fetchInvoice = vi.fn();
vi.mock('../utils/api', () => ({
  fetchProductsPaged: (...args) => fetchProductsPaged(...args),
  getProduct: (...args) => getProduct(...args),
  createOrder: (...args) => createOrder(...args),
  validateCoupon: vi.fn(),
  payOrder: (...args) => payOrder(...args),
  fetchInvoice: (...args) => fetchInvoice(...args),
}));

const laptop = { id: 1, name: 'Laptop', description: 'Fast laptop', price: 100, category: 'Electronics', stockQuantity: 5 };
const mouse = { id: 2, name: 'Mouse', description: 'Wireless mouse', price: 50, category: 'Electronics', stockQuantity: 8 };

const page = (content, extra = {}) => ({
  data: {
    content,
    page: 0,
    size: 12,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
    ...extra,
  },
});

const renderCheckout = () =>
  renderWithRouter(
    <CartProvider>
      <PlaceOrder />
    </CartProvider>
  );

const seedCart = (items) =>
  localStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify({ version: 1, items })
  );

const fillCustomerFields = async (user) => {
  await user.type(screen.getByPlaceholderText('Enter customer name'), 'Ada');
  await user.type(screen.getByPlaceholderText('customer@example.com'), 'ada@example.test');
  await user.type(screen.getByPlaceholderText('Enter complete shipping address'), '1 Test Lane');
};

describe('PlaceOrder', () => {
  beforeEach(() => {
    localStorage.clear();
    fetchProductsPaged.mockReset();
    getProduct.mockReset();
    createOrder.mockReset();
    payOrder.mockReset();
    fetchInvoice.mockReset();
    fetchProductsPaged.mockResolvedValue(page([laptop]));
    getProduct.mockResolvedValue({ data: laptop });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('adds, updates, removes cart items and calculates the subtotal', async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
    expect(screen.getAllByText('₹100').length).toBeGreaterThan(1);
    const quantity = screen.getByRole('spinbutton');
    fireEvent.change(quantity, { target: { value: '2' } });
    expect((await screen.findAllByText('₹200')).length).toBeGreaterThan(1);
    await user.click(screen.getByRole('button', { name: /^Remove / }));
    expect(screen.getByText('No items selected yet')).toBeInTheDocument();
  });

  it('submits required checkout data and shows API failures', async () => {
    createOrder.mockRejectedValue({ response: { data: { message: 'Stock changed' } } });
    const user = userEvent.setup();
    renderCheckout();
    await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
    await user.type(screen.getByPlaceholderText('Enter customer name'), 'Ada');
    await user.type(screen.getByPlaceholderText('customer@example.com'), 'ada@example.test');
    await user.type(screen.getByPlaceholderText('Enter complete shipping address'), '1 Test Lane');
    await user.click(screen.getByRole('button', { name: /Place Order/ }));
    await waitFor(() => expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({
      customerName: 'Ada', customerEmail: 'ada@example.test', orderItems: [{ productId: 1, quantity: 1 }],
    })));
    expect(await screen.findByText(/Stock changed/)).toBeInTheDocument();
  });

  it('pages the catalogue on the server and keeps earlier cart lines', async () => {
    fetchProductsPaged
      .mockResolvedValueOnce(page([laptop], { totalPages: 2, last: false }))
      .mockResolvedValueOnce(page([mouse], { page: 1, totalPages: 2, first: false, last: true }));
    const user = userEvent.setup();
    renderCheckout();

    await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(fetchProductsPaged).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }))
    );

    // Mouse is now available; the Laptop added on page 1 is still in the summary.
    await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
    // Each product appears twice: once in the picker and once in the order summary.
    expect(screen.getAllByText('Laptop').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mouse').length).toBeGreaterThan(0);

    await fillCustomerFields(user);
    await user.click(screen.getByRole('button', { name: /Place Order/ }));

    await waitFor(() =>
      expect(createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          orderItems: [
            { productId: 1, quantity: 1 },
            { productId: 2, quantity: 1 },
          ],
          totalAmount: 150,
        })
      )
    );
  });

  it('hydrates the checkout from the persisted cart', async () => {
    seedCart([{ productId: 1, quantity: 3 }]);
    renderCheckout();

    expect(await screen.findByRole('spinbutton')).toHaveValue(3);
    // Price comes from the API product, never from storage.
    expect(screen.getAllByText('₹300').length).toBeGreaterThan(0);
  });

  it('drops a persisted line whose product no longer exists', async () => {
    seedCart([{ productId: 99, quantity: 2 }]);
    getProduct.mockRejectedValue({ response: { status: 404 } });
    renderCheckout();

    expect(await screen.findByText('No items selected yet')).toBeInTheDocument();
    await waitFor(() =>
      expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull()
    );
  });

  it('clears the cart only after the order is created', async () => {
    createOrder.mockResolvedValue({ data: { id: 42, status: 'PENDING', totalAmount: 100 } });
    const user = userEvent.setup();
    renderCheckout();
    await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
    await fillCustomerFields(user);
    await user.click(screen.getByRole('button', { name: /Place Order/ }));

    expect(await screen.findByText('Order placed successfully')).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull());
  });

  it('keeps the cart when order creation fails', async () => {
    createOrder.mockRejectedValue({ response: { data: { message: 'Insufficient stock' } } });
    const user = userEvent.setup();
    renderCheckout();
    await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
    await fillCustomerFields(user);
    await user.click(screen.getByRole('button', { name: /Place Order/ }));

    expect(await screen.findByText(/Insufficient stock/)).toBeInTheDocument();
    expect(screen.getByRole('spinbutton')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
    expect(stored.items).toEqual([{ productId: 1, quantity: 1 }]);
  });

  describe('invoice download', () => {
    const invoice = {
      invoiceNumber: 'INV-2026-00042',
      orderId: 42,
      customer: 'Ada',
      customerEmail: 'ada@example.test',
      shippingAddress: '1 Test Lane',
      orderDate: '2026-11-29T10:00',
      status: 'PENDING',
      currency: 'INR',
      items: [{ product: 'Laptop', quantity: 1, unitPrice: 100, lineTotal: 100 }],
      subtotal: 100,
      discount: 0,
      couponCode: null,
      total: 100,
    };

    let downloadedName = null;
    let createObjectURL;

    beforeEach(() => {
      downloadedName = null;
      createObjectURL = vi.fn(() => 'blob:invoice');
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
        downloadedName = this.download;
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      delete URL.createObjectURL;
      delete URL.revokeObjectURL;
    });

    const openInvoice = async () => {
      createOrder.mockResolvedValue({ data: { id: 42, status: 'PENDING', totalAmount: 100 } });
      payOrder.mockResolvedValue({ data: { amount: 100, status: 'SUCCESS', transactionRef: 'MOCK-1', invoiceNumber: 'INV-2026-00042' } });
      fetchInvoice.mockResolvedValue({ data: invoice });

      const user = userEvent.setup();
      renderCheckout();
      await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
      await fillCustomerFields(user);
      await user.click(screen.getByRole('button', { name: /Place Order/ }));
      await user.click(await screen.findByRole('button', { name: /Pay Now/ }));
      await user.click(await screen.findByRole('button', { name: 'View Invoice' }));
      return user;
    };

    // jsdom's Blob has no text(); FileReader is available and reads it as text.
    const readBlob = (blob) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });

    it('downloads the authorized invoice payload as JSON', async () => {
      const user = await openInvoice();

      await user.click(screen.getByRole('button', { name: /Download JSON/i }));

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0][0];
      expect(blob.type).toBe('application/json');
      expect(await readBlob(blob)).toContain('"invoiceNumber": "INV-2026-00042"');
      expect(downloadedName).toBe('invoice-INV-2026-00042.json');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:invoice');
    });

    it('falls back to the order id when the invoice number is missing', async () => {
      fetchInvoice.mockResolvedValue({ data: { ...invoice, invoiceNumber: null } });
      createOrder.mockResolvedValue({ data: { id: 42, status: 'PENDING', totalAmount: 100 } });
      payOrder.mockResolvedValue({ data: { amount: 100, status: 'SUCCESS', transactionRef: 'MOCK-1', invoiceNumber: null } });

      const user = userEvent.setup();
      renderCheckout();
      await user.click(await screen.findByRole('button', { name: /^Add to Order/ }));
      await fillCustomerFields(user);
      await user.click(screen.getByRole('button', { name: /Place Order/ }));
      await user.click(await screen.findByRole('button', { name: /Pay Now/ }));
      await user.click(await screen.findByRole('button', { name: 'View Invoice' }));

      await user.click(screen.getByRole('button', { name: /Download JSON/i }));
      expect(downloadedName).toBe('invoice-order-42.json');
    });

    it('reports a failed download without losing the invoice', async () => {
      createObjectURL.mockImplementation(() => {
        throw new Error('blob unavailable');
      });
      const user = await openInvoice();

      await user.click(screen.getByRole('button', { name: /Download JSON/i }));

      expect(await screen.findByText('Could not download the invoice. Please try again.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Print Invoice/i })).toBeInTheDocument();
    });
  });

  it('gives every checkout control a product-qualified accessible name', async () => {
    fetchProductsPaged.mockResolvedValue(page([laptop, mouse]));
    getProduct.mockImplementation(async (id) => ({
      data: String(id) === String(mouse.id) ? mouse : laptop,
    }));
    seedCart([
      { productId: laptop.id, quantity: 1 },
      { productId: mouse.id, quantity: 1 },
    ]);

    renderCheckout();

    // Quantity fields: same visible "Qty" label, unique spoken names.
    expect(
      await screen.findByRole('spinbutton', { name: 'Qty for Laptop' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('spinbutton', { name: 'Qty for Mouse' })
    ).toBeInTheDocument();
    const quantityNames = screen
      .getAllByRole('spinbutton')
      .map((el) => el.getAttribute('aria-label'));
    expect(new Set(quantityNames).size).toBe(quantityNames.length);

    // Remove buttons: unique per product, visible text preserved.
    const removeLaptop = screen.getByRole('button', { name: 'Remove Laptop' });
    const removeMouse = screen.getByRole('button', { name: 'Remove Mouse' });
    expect(removeLaptop).toHaveTextContent('Remove');
    expect(removeMouse).toHaveTextContent('Remove');

    // Add buttons stay visible as "Add to Order"/"Added ✓" but are qualified.
    expect(screen.getByRole('button', { name: 'Added: Laptop' })).toHaveTextContent('Added');
    expect(screen.getByRole('button', { name: 'Added: Mouse' })).toHaveTextContent('Added');

    await userEvent.setup().click(removeMouse);
    expect(
      screen.getByRole('button', { name: /^Add to Order/ })
    ).toHaveAttribute('aria-label', 'Add to Order: Mouse');
  });
});
