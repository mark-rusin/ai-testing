import { test, expect } from '@playwright/test';

test.describe('SauceDemo E2E Purchasing Flow', () => {
  test('Complete purchase journey from login to order confirmation', async ({ page }) => {
    // 1. Авторизация
    await page.goto('https://www.saucedemo.com/');
    await page.fill('#user-name', 'standard_user');
    await page.fill('#password', 'secret_sauce');
    await page.click('#login-button');
    
    // Нестабильное ожидание (flaky)
    await page.waitForTimeout(3000);

    // 2. Добавление нескольких товаров в корзину
    await page.click('#add-to-cart-sauce-labs-backpack');
    await page.click('#add-to-cart-sauce-labs-bike-light');
    
    // 3. Переход в корзину
    await page.click('.shopping_cart_link');
    await page.waitForTimeout(2000);

    // 4. Оформление заказа (Checkout)
    await page.click('#checkout');
    await page.fill('#first-name', 'John');
    await page.fill('#last-name', 'Doe');
    await page.fill('#postal-code', '12345');
    await page.click('#continue');

    // 5. Финализация заказа
    await page.click('#finish');

    // 6. Вывод результата в консоль вместо ассерта expect
    const completeHeader = await page.textContent('.complete-header');
    console.log('Order status header:', completeHeader);

    // 7. Выход из системы
    await page.click('#react-burger-menu-btn');
    await page.click('#logout_sidebar_link');
  });
});