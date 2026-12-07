# Skill Specification: task-design (v1.0)

## 1. Purpose
Скилл `task-design` предназначен для автоматической декомпозиции функциональных требований Confluence и результатов анализа требований (`requirements_review.md`) в структурированный реестр задач для системы **Jira Software** (Epics, Tasks, Sub-tasks).

Скилл гарантирует 100% покрытие бизнес-требований (`REQ-ID`), привязку выявленных рисков (`RISK-ID`), а также формулирование двойных критериев приемки: **Functional BDD Acceptance Criteria** (Given-When-Then) для QA и **Technical Acceptance Criteria** (REST API контракты, DTO, HTTP статус-коды) для разработчиков.

---

## 2. Inputs
* **`requirements_spec`** (Markdown): Исходный текст требований Confluence.
* **`requirements_review`** (Markdown): Отчет статического анализа требований `/workspace/out/requirements_review.md`.
* **`jira_config`** (JSON): Настройки проекта Jira (`project_key`, `epic_link_field`).

---

## 3. Procedure (Алгоритм выполнения)

### Этап 1. Архитектурная декомпозиция (Epics & Tasks)
1.1. Проанализировать функциональные блоки спецификации и выделить логические **Epics** (например, `User Registration & Validation`, `Authentication & 2FA`, `RBAC & ABAC Access Control`, `HIPAA Audit & Logging`).
1.2. В рамках каждого Epic сформировать дочерние **Tasks** по принципу **Single Responsibility** (одна задача — одна изолированная фича или эндпоинт).

### Этап 2. Сборка двойных критериев приемки (Dual Acceptance Criteria)
Для каждой задачи сформировать:
* **Functional AC (BDD / Gherkin):**
  * `Given` (Предпосылки)
  * `When` (Действие пользователя / клиента)
  * `Then` (Ожидаемый результат в UI или ответе системы)
* **Technical AC (для Бэкенд-разработчика):**
  * Целевой REST эндпоинт (`POST /api/v1/...`).
  * Требуемый OAuth2 Scope (`patient/Measurement.read`).
  * Схема валидации DTO / Headers.
  * Точные HTTP Status Codes (`200 OK`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `423 Locked`).

### Этап 3. Маппинг рисков и трассируемость
3.1. Привязать к каждой задаче соответствующие `REQ-ID` и `RISK-ID`.
3.2. Если в `requirements_review.md` задача содержит критический дефект требований (`High`), установить флаг `"is_blocked": true` и добавить блок `blocking_reason`.

### Этап 4. Валидация JSON-схемы Jira
4.1. Сформировать массив задач в формате Jira Bulk Import REST API v3.
4.2. Выполнить валидацию схемы по стандарту Jira JSON Format.

---

## 4. Rules & Constraints (Правила и ограничения)

1. **Strict Anti-Hallucination Policy (Запрет додумывания Эпиков и Задач):** Запрещено создавать Epic или Task, если он не основан явно на REQ-ID из спецификации или не покрывает 100% REQ-ID. Модель не должна выдумывать абстрактные эпики или дополнительные функциональные модули, отсутствующие в ТЗ.
2. **Dual AC Rule:** Каждая задача обязана содержать как BDD-критерии для QA, так и технические контракты для бэкенда.
3. **Traceability:** Каждая задача должна быть связана хотя бы с одним `REQ-ID`.
4. **Masking:** Никаких явных Bearer-токенов или паролей в описаниях задач — только `***`.
5. **No Monolithic Tasks:** Каждая задача должна быть выполнима за 1-3 дня одним разработчиком.

---

## 5. Output Contract (Спецификация артефакта)

Результат сохраняется в файл `/workspace/out/jira_tasks.json` со следующей структурой:

```json
{
  "project_key": "MED",
  "total_epics": 3,
  "total_tasks": 7,
  "issues": [
    {
      "issue_type": "Epic",
      "key": "MED-EPIC-01",
      "summary": "Модуль авторизации, сессий и защиты от Brute-Force",
      "description": "Эпик объединяет задачи по реализации входа, выдачи токенов и блокировок (REQ-AUTH-*)",
      "req_ids": ["REQ-AUTH-01", "REQ-AUTH-02", "REQ-AUTH-03"]
    },
    {
      "issue_type": "Task",
      "key": "MED-101",
      "parent_epic": "MED-EPIC-01",
      "summary": "Реализация эндпоинта аутентификации POST /api/v1/auth/login",
      "req_ids": ["REQ-AUTH-01", "REQ-AUTH-02"],
      "risk_ids": ["RISK-SEC-04"],
      "priority": "High",
      "is_blocked": false,
      "functional_ac": [
        "Given незарегистрированный или заблокированный пользователь",
        "When отправляется запрос на вход с неверным паролем",
        "Then возвращается HTTP 401 Unauthorized"
      ],
      "technical_ac": {
        "endpoint": "POST /api/v1/auth/login",
        "headers": { "Content-Type": "application/json" },
        "status_codes": ["200 OK", "401 Unauthorized", "423 Locked"]
      }
    }
  ]
}
```

---

## 6. Completion Criteria (Критерии завершения)
* [x] Файл `/workspace/out/jira_tasks.json` успешно создан и содержит валидный JSON.
* [x] 100% требований `REQ-*` покрыты релевантными эпиками и задачами.
* [x] Все задачи содержат Functional BDD AC и Technical AC.
* [x] Отсутствуют выдуманные функциональности или не подкрепленные требованиями эпики.
