# Skill Specification: test-design (v1.0)

## 1. Purpose
Скилл `test-design` предназначен для автоматического проектирования структурированной тестовой модели и генерации исполняемого набора тест-кейсов (Test Suite) для системы управления тестированием **Qase TMS** на основе бизнес-требований Confluence, контрактов REST API и отчета об аудите требований (`requirements_review.md`).

Скилл обеспечивает 100% покрытие требований (`REQ-ID`) и выявленных рисков (`RISK-ID`), строгое разграничение позитивных, негативных и граничных сценариев, а также гарантирует атомарность негативных проверок.

---

## 2. Inputs
* **`requirements_spec`** (Markdown): Исходная спецификация требований Confluence.
* **`requirements_review`** (Markdown): Отчет статического анализа требований `/workspace/out/requirements_review.md`.
* **`qase_config`** (JSON): Параметры проекта Qase TMS (`project_code`, `suite_id`).
* **`prompt_playbook_patterns`**: Паттерны RBAC Pairwise, Few-shot, Self-Verification из `qa-prompt-playbook-v2.md`.

---

## 3. Procedure (Алгоритм выполнения)

### Этап 1. Анализ и выбор техник тест-дизайна
1.1. Проанализировать все требования `REQ-*` и контракты REST API.
1.2. Применить классические техники тест-дизайна:
   * **Equivalence Partitioning (Эквивалентное разделение):** для валидации полей (Email, Password, Phone).
   * **Boundary Value Analysis (Граничные значения):** длина пароля (7, 8, 64, 65 символов), срок жизни токенов (`exp`), лимит попыток ввода пароля.
   * **RBAC/ABAC Pairwise Testing:** пересечение 5 ролей (`INTERN`, `RESIDENT`, `ATTENDING`, `CHIEF`, `ADMIN`) и 5 HTTP-методов (`GET`, `POST`, `PATCH`, `DELETE`, `EXPORT`).
   * **State Transition Testing:** сброс 2FA саппортом и ротация Refresh-токенов.

### Этап 2. Проектирование проверок по правилу «Atomic Negative Tests Rule»
2.1. Для каждого негативного сценария менять **строго ОДНУ переменную** (One Mutated Variable):
   * Пример: При проверке недопустимого токена сохранять валидными все остальные поля JSON-тела и заголовков.
2.2. Зафиксировать точные ожидания по HTTP Status Codes:
   * `200 OK` / `201 Created` / `204 No Content` — для валидных бизнес-транзакций.
   * `400 Bad Request` — ошибка валидации полей JSON-тела/Query.
   * `401 Unauthorized` — отсутствие, повреждение или истечение срока действия JWT-токена (`exp`).
   * `403 Forbidden` — нехватка прав роли, недостаточный Scope или доступ к чужому пациенту (`assignedDoctorId != doctorId`).
   * `423 Locked` — заблокированный аккаунт при Brute-force.

### Этап 3. Сборка и Self-Verification Qase JSON
3.1. Сформировать древовидную структуру тест-сюитов в Qase TMS (`Registration`, `Authentication & 2FA`, `RBAC & ABAC Access Control`, `Audit & HIPAA`).
3.2. Выполнить этап **Self-Verification**:
   * Проверить отсутствие дублирующих проверок.
   * Убедиться в маскировании персональных данных (`***`).
   * Проверить валидность JSON-схемы Qase TMS.

---

## 4. Rules & Constraints (Правила и ограничения)

1. **Atomic Negative Tests Rule:** Запрещено комбинировать несколько невалидных условий в одном негативном тесте. Одно изменение за один тест.
2. **Strict HTTP Status Code Mapping:** Ожидаемый результат любого API-теста должен содержать точный HTTP Status Code (`200`, `201`, `401`, `403`, `400`, `423`). Запрещено писать размытые формулировки вида «возвращается ошибка».
3. **Traceability Guarantee:** Каждый тест-кейс обязан содержать явные привязки `REQ-ID` и `RISK-ID`.
4. **No Unstated Features:** Запрещено генерировать тесты на функционал, отсутствующий в спецификации.
5. **PII/PHI Sanitization:** Запрещено использовать реальные персональные или медицинские данные в preconditions и тестовых шагах. Все Bearer-токены и API-ключи маскируются `***`.

---

## 5. Output Contract (Спецификация артефакта)

Результат сохраняется в файл `/workspace/out/qase_test_suite.json` со следующей структурой:

```json
{
  "project_code": "MEDTECH",
  "total_suites": 4,
  "total_cases": 12,
  "suites": [
    {
      "id": 101,
      "title": "RBAC & ABAC Access Control",
      "description": "Тесты разграничения доступа по ролям и атрибутам (REQ-CLINIC-*)",
      "cases": [
        {
          "id": "TC-SEC-01",
          "title": "Проверка запрета доступа роли ADMIN к клиническим данным (PHI)",
          "req_id": "REQ-CLINIC-01",
          "risk_id": "RISK-SEC-01",
          "severity": "critical",
          "type": "negative",
          "preconditions": "В системе зарегистрирован администратор с Bearer-токеном роли ADMIN (***)",
          "postconditions": "Лог аудита содержит запись попытки несанкционированного доступа",
          "steps": [
            {
              "position": 1,
              "action": "Отправить GET /api/v1/measurements с заголовком Authorization: Bearer <ADMIN_TOKEN>",
              "input_data": "Header Authorization: Bearer ***",
              "expected_result": "HTTP 403 Forbidden. Доступ к клиническим данным запрещен для роли ADMIN."
            }
          ]
        }
      ]
    }
  ]
}
```

---

## 6. Completion Criteria (Критерии завершения)
* [x] Файл `/workspace/out/qase_test_suite.json` успешно создан и валиден по JSON-схеме Qase TMS.
* [x] 100% требований `REQ-*` покрыты хотя бы 1 позитивным и 1 негативным тест-кейсом.
* [x] Все выявленные в `requirements_review.md` риски высокой критичности (`High`) имеют покрывающие негативные проверки.
* [x] Соблюдено правило `Atomic Negative Tests Rule` во всех негативных сценариях.
* [x] Все токены и PII-данные маскированы `***`.
