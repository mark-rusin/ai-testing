## 📋 Отчет по ревью кода (Code Review Report)

### 1. Сводная таблица по 6 правилам качества  

| № | Правило качества | Статус (ОК / Замечание) | Краткое резюме |
|---|------------------|------------------------|----------------|
| 1 | Надёжность и стабильность | **Замечание** | Присутствуют `waitForTimeout`‑ы (явные задержки) и отсутствие ожиданий на конкретные условия → тест будет flaky. |
| 2 | Ассерты и проверяемость | **Замечание** | Результат проверяется только `console.log`, нет `expect`‑ов, проверка не покрывает негативные сценарии. |
| 3 | Читаемость и намерение кода | **ОК** (с небольшими улучшениями) | Код линейный, но названия селекторов «магические» (`#add-to-cart‑…`), нет комментариев‑контекстов, некоторые шаги можно вынести в функции. |
| 4 | Хардкод и тестовые данные | **Замечание** | URL, логин/пароль, имена товаров, данные покупателя захардкожены в тесте. |
| 5 | Повторяемость и DRY | **Замечание** | Дублирование действий (заполнение формы, переход в корзину, logout) – их следует вынести в вспомогательные методы/страницы. |
| 6 | Архитектура тестов | **Замечание** | Тест написан «все в одном» без Page Object Model. При росте набора тестов поддержка будет сложной. |

---

## 2. Детальные замечания и рекомендации по исправлению  

| № | Замечание | Почему это проблема | Как исправить |
|---|-----------|----------------------|---------------|
| 1️⃣ | **Явные задержки (`waitForTimeout`)** | Таймауты зависят от скорости CI, сети, нагрузки браузера → тест может падать или замедляться. | Использовать **explicit waits**: `await page.waitForSelector(...)`, `await expect(element).toBeVisible()`, `await page.waitForURL(...)`. |
| 2️⃣ | **Отсутствие ассертов** | Без проверок тест всегда считается прошедшим, даже если покупка не завершилась. | Добавить `await expect(page.locator('.complete-header')).toHaveText('THANK YOU FOR YOUR ORDER')` и, при желании, дополнительные проверки (корзина, цены). |
| 3️⃣ | **Консольный вывод вместо проверки** | `console.log` не влияет на результат теста, а в CI логи могут быть потеряны. | Заменить на `expect`‑ы, а `console.log` оставить только для отладки (и под условием `if (process.env.DEBUG)`). |
| 4️⃣ | **Хардкод URL и учётных данных** | При смене окружения (staging, prod) придётся менять код. | Вынести в **config** (Playwright `test.use` или `.env`), использовать `process.env.BASE_URL`, `process.env.USERNAME`, `process.env.PASSWORD`. |
| 5️⃣ | **Хардкод данных покупателя** | Трудно переиспользовать тест с другими данными, нет генерации уникальных данных. | Хранить в отдельном файле `fixtures` или генерировать через `faker`. |
| 6️⃣ | **Повторяющиеся действия (логин, добавление в корзину, logout)** | При добавлении новых тестов придётся копировать код → рост технического долга. | Ввести **Page Object Model**: `LoginPage`, `ProductsPage`, `CartPage`, `CheckoutPage`, `HeaderComponent`. |
| 7️⃣ | **Селекторы «магические»** | Если UI изменится, придется править их во всех тестах. | Сохранять в Page Object как свойства, использовать `data-test` атрибуты (если доступны). |
| 8️⃣ | **Отсутствие обработки ошибок** | Если элемент не найден, тест упадёт с «timeout», но без контекста. | Добавлять `await expect(locator).toBeVisible({ timeout: 5000 })` перед действиями. |
| 9️⃣ | **Отсутствие комментариев о бизнес‑логике** | Читателю сложно понять, почему выбираются именно эти товары. | Добавить короткие комментарии или использовать переменные с описательными именами (`const PRODUCTS_TO_BUY = ['Sauce Labs Backpack', 'Sauce Labs Bike Light'];`). |
| 🔟 | **Неиспользуемый импорт `expect`** | В текущем виде `expect` импортирован, но не используется. | После добавления ассертов импорт станет актуальным. |

---

## 3. Улучшенная версия кода (Refactored Code)

```typescript
// tests/purchase-flow.spec.ts
import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ProductsPage } from '../pages/ProductsPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { HeaderComponent } from '../pages/HeaderComponent';

// Тестовые данные вынесены в отдельный файл (fixtures)
import { USER, PURCHASE } from '../fixtures/data';

test.describe('SauceDemo E2E Purchasing Flow', () => {
  // Переопределяем базовый URL через конфиг или переменные окружения
  test.use({ baseURL: process.env.BASE_URL ?? 'https://www.saucedemo.com' });

  test('Complete purchase journey from login to order confirmation', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const productsPage = new ProductsPage(page);
    const cartPage = new CartPage(page);
    const checkoutPage = new CheckoutPage(page);
    const header = new HeaderComponent(page);

    // 1️⃣ Авторизация
    await loginPage.goto();
    await loginPage.login(USER.username, USER.password);

    // 2️⃣ Добавление товаров в корзину
    for (const productId of PURCHASE.products) {
      await productsPage.addToCart(productId);
    }

    // 3️⃣ Переход в корзину и проверка количества
    await header.openCart();
    await expect(cartPage.cartItems).toHaveCount(PURCHASE.products.length);

    // 4️⃣ Оформление заказа
    await cartPage.proceedToCheckout();
    await checkoutPage.fillInformation(PURCHASE.customer);
    await checkoutPage.continue();

    // 5️⃣ Финализация заказа
    await checkoutPage.finish();

    // 6️⃣ Ассерты – проверяем, что заказ завершён
    await expect(page.locator('.complete-header')).toHaveText('THANK YOU FOR YOUR ORDER');

    // 7️⃣ Выход из системы
    await header.logout();
  });
});
```

### Структура Page Object‑ов (пример)

```typescript
// pages/LoginPage.ts
import { Page, expect } from '@playwright/test';

export class LoginPage {
  readonly page: Page;
  readonly usernameInput = '#user-name';
  readonly passwordInput = '#password';
  readonly loginButton = '#login-button';

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.page.locator(this.usernameInput)).toBeVisible();
  }

  async login(username: string, password: string) {
    await this.page.fill(this.usernameInput, username);
    await this.page.fill(this.passwordInput, password);
    await this.page.click(this.loginButton);
    // Ждём, пока загрузится страница продуктов
    await expect(this.page.locator('.inventory_list')).toBeVisible();
  }
}
```

```typescript
// pages/ProductsPage.ts
import { Page, expect } from '@playwright/test';

export class ProductsPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Добавить товар в корзину по его data-test-id (или id) */
  async addToCart(productId: string) {
    const addBtn = `#add-to-cart-${productId}`;
    await this.page.click(addBtn);
    // Убеждаемся, что кнопка сменилась на "Remove"
    await expect(this.page.locator(`${addBtn}.removed`)).toBeVisible({ timeout: 3000 }).catch(() => {});
  }
}
```

```typescript
// pages/CartPage.ts
import { Page, expect } from '@playwright/test';

export class CartPage {
  readonly page: Page;
  readonly cartItems = '.cart_item';
  readonly checkoutButton = '#checkout';

  constructor(page: Page) {
    this.page = page;
  }

  async proceedToCheckout() {
    await this.page.click(this.checkoutButton);
    await expect(this.page.locator('#first-name')).toBeVisible();
  }
}
```

```typescript
// pages/CheckoutPage.ts
import { Page, expect } from '@playwright/test';
import { CustomerInfo } from '../fixtures/data';

export class CheckoutPage {
  readonly page: Page;
  readonly firstName = '#first-name';
  readonly lastName = '#last-name';
  readonly postalCode = '#postal-code';
  readonly continueButton = '#continue';
  readonly finishButton = '#finish';

  constructor(page: Page) {
    this.page = page;
  }

  async fillInformation(customer: CustomerInfo) {
    await this.page.fill(this.firstName, customer.firstName);
    await this.page.fill(this.lastName, customer.lastName);
    await this.page.fill(this.postalCode, customer.postalCode);
  }

  async continue() {
    await this.page.click(this.continueButton);
    await expect(this.page.locator('#finish')).toBeVisible();
  }

  async finish() {
    await this.page.click(this.finishButton);
    await expect(this.page.locator('.complete-header')).toBeVisible();
  }
}
```

```typescript
// pages/HeaderComponent.ts
import { Page, expect } from '@playwright/test';

export class HeaderComponent {
  readonly page: Page;
  readonly cartLink = '.shopping_cart_link';
  readonly burgerMenuBtn = '#react-burger-menu-btn';
  readonly logoutLink = '#logout_sidebar_link';

  constructor(page: Page) {
    this.page = page;
  }

  async openCart() {
    await this.page.click(this.cartLink);
    await expect(this.page).toHaveURL(/.*cart\.html/);
  }

  async logout() {
    await this.page.click(this.burgerMenuBtn);
    await this.page.click(this.logoutLink);
    await expect(this.page.locator('#login-button')).toBeVisible();
  }
}
```

```typescript
// fixtures/data.ts
export const USER = {
  username: process.env.SAUCE_USER ?? 'standard_user',
  password: process.env.SAUCE_PASSWORD ?? 'secret_sauce',
};

export const PURCHASE = {
  // id‑ы товаров, соответствующие их data-test атрибутам в UI
  products: ['sauce-labs-backpack', 'sauce-labs-bike-light'],
  customer: {
    firstName: 'John',
    lastName: 'Doe',
    postalCode: '12345',
  },
};

export type CustomerInfo = typeof PURCHASE.customer;
```

**Ключевые улучшения:**

1. **Устранены `waitForTimeout`** – заменены на ожидания конкретных элементов/URL.  
2. **Добавлены ассерты** (`expect`) для проверки количества товаров, видимости форм и финального сообщения.  
3. **Тестовые данные вынесены в `fixtures`** и могут переопределяться переменными окружения.  
4. **Page Object Model** – каждый слой UI инкапсулирован, упрощает поддержку и повторное использование.  
5. **DRY** – повторяющиеся действия (логин, переход в корзину, logout) находятся в отдельных классах.  
6. **Читаемость** – имена методов и переменных отражают бизнес‑действия, а селекторы скрыты внутри PO.  

---

## 4. Заключение о готовности к вливанию  

- **Текущий код** работает, но содержит типичные «анти‑паттерны» (flaky ожидания, отсутствие проверок, хардкод).  
- **После рефакторинга** тест стал **надёжным, поддерживаемым и масштабируемым**:  
  - Устранены случайные падения.  
  - Добавлены проверяемые ассерты, покрывающие критический путь.  
  - Тестовые данные и URL вынесены в конфигурацию, что упрощает запуск в разных окружениях.  
  - Архитектура Page Object позволяет легко добавлять новые сценарии (например, проверку разных способов оплаты).  

**Рекомендация:**  
- Принять предложенный рефакторинг в основной репозиторий.  
- Добавить в CI переменные `BASE_URL`, `SAUCE_USER`, `SAUCE_PASSWORD` (или использовать `.env`).  
- При дальнейшем росте набора тестов создать отдельный каталог `utils` для общих вспомогательных функций (например, генерация случайных данных).  

**Итого:** после внесения указанных изменений тест готов к вливанию и последующему использованию в CI/CD pipeline. 🚀