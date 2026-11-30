import { test, expect } from '@playwright/test';
import { CUSTOMER, login } from './helpers';

test.describe('public homepage', () => {
  test('is reachable while signed out and links to the auth pages', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: /Everyday essentials/ })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
    await expect(page.getByRole('link', { name: 'Register' })).toHaveAttribute(
      'href',
      '/register'
    );

    // Featured products come from the public catalogue endpoint.
    await expect(page.getByRole('heading', { name: 'E2E Product 01' })).toBeVisible();
  });
});

test.describe('product details and persistent cart', () => {
  test('opens a product from the catalogue and returns to it', async ({ page }) => {
    await login(page, CUSTOMER, '/user');
    await page.goto('/user/products');

    await page.getByRole('link', { name: 'E2E Product 01' }).first().click();
    await expect(page).toHaveURL(/\/user\/products\/\d+$/);
    await expect(page.getByRole('heading', { name: 'E2E Product 01' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Back to catalogue/ })).toBeVisible();

    await page.getByRole('link', { name: /Back to catalogue/ }).click();
    await expect(page).toHaveURL(/\/user\/products$/);
    await expect(page.getByRole('heading', { name: 'E2E Product 01' })).toBeVisible();
  });

  test('keeps the cart and its badge across a reload, then checks out from it', async ({ page }) => {
    await login(page, CUSTOMER, '/user');
    await page.goto('/user/products');

    await expect(page.getByRole('link', { name: 'Cart, 0 items' })).toBeVisible();

    await page.getByRole('link', { name: 'E2E Product 01' }).first().click();
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await page.getByRole('button', { name: 'Increase quantity' }).click();

    await expect(page.getByRole('link', { name: 'Cart, 2 items' })).toBeVisible();

    await page.reload();
    // After a reload the badge AND the details-page quantity come back from storage.
    await expect(page.getByRole('link', { name: 'Cart, 2 items' })).toBeVisible();
    await expect(page.getByText('Quantity in cart')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Decrease quantity' })).toBeEnabled();

    await page.getByRole('link', { name: 'Cart, 2 items' }).click();
    await expect(page).toHaveURL(/\/user\/place-order$/);
    // The persisted cart hydrated the existing checkout.
    await expect(page.getByRole('spinbutton')).toHaveValue('2');
  });

  test('clears the cart after a successful order and downloads the invoice JSON', async ({
    page,
  }) => {
    await login(page, CUSTOMER, '/user');
    await page.goto('/user/place-order');

    await expect(page.getByRole('heading', { name: 'E2E Product 01' })).toBeVisible();
    await page.getByRole('button', { name: 'Add to Order' }).first().click();
    await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible();

    await page.getByPlaceholder('Enter customer name').fill('E2E Cart Buyer');
    await page.getByPlaceholder('customer@example.com').fill('cart-buyer@e2e.test');
    await page.getByPlaceholder('Enter complete shipping address').fill('4 Cart Lane');
    await page.getByRole('button', { name: /Place Order/ }).click();

    await expect(page.getByText('Order placed successfully')).toBeVisible();
    // Cart is cleared only once the server confirmed the order.
    await expect(page.getByRole('link', { name: 'Cart, 0 items' })).toBeVisible();

    await page.getByRole('button', { name: /Pay Now/ }).click();
    await expect(page.getByText('Payment successful')).toBeVisible();
    await page.getByRole('button', { name: 'View Invoice' }).click();

    // Print is still available next to the new JSON download.
    await expect(page.getByRole('button', { name: /Print Invoice/i })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download JSON/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^invoice-[A-Za-z0-9._-]+\.json$/);
  });
});
