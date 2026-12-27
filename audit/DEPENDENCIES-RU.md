# Зависимости — актуальный итог второго этапа

`pnpm audit --json`: {"info": 0, "low": 0, "moderate": 1, "high": 2, "critical": 0}. Это advisory-совпадения, не доказательство эксплуатации и не гарантия отсутствия других ошибок. Исходный audit давал 67: 2 critical / 42 high / 20 moderate / 3 low; полный исходный отчёт сохранён в логах первого этапа.

## Применённые меры

Electron 43.5.0 в прежнем major, Vue/compiler/runtime 3.5.42, Vitest/coverage 4.1.11, Tinypool 2.1.2; Electron Builder/app-builder-lib 26.15.0 — обоснованная смена packaging tool major. Также адресные исправленные undici, builder-util-runtime, PostCSS, brace-expansion по major, nanoid, tar, xmldom, markdown-it и другие overrides в pnpm-workspace.yaml. Vite и TypeScript не заменены на другой major. Lockfile согласован frozen-install, реальная Linux unpacked упаковка прошла. Glob и AJV не подменяются неподходящим major через union override. Защитная policy exotic deps не отключалась; legacy Discord дубликат/зависимость удалены с разрешения пользователя.

## Остались

| Пакет | Уровень | Уязвимый диапазон | Исправление по advisory | Источник |
| --- | --- | --- | --- | --- |
| http-cache-semantics | high | <=4.2.0 | >=4.2.1 | https://github.com/advisories/GHSA-ch52-4w7c-c8xp |
| braces | high | <=3.0.3 | >=3.0.4 | https://github.com/advisories/GHSA-vfj7-8cjw-p6xm |
| sprintf-js | moderate | <=1.1.3 | >=1.1.4 | https://github.com/advisories/GHSA-hp3w-g68c-fv3c |

Проверка registry: http-cache-semantics 4.2.1, braces 3.0.4 и sprintf-js 1.1.4 недоступны (404) на момент работы. Нельзя прописывать несуществующие версии ради зелёного отчёта. Детали npm JSON включены в отдельные логи. Проверяйте заново перед выпуском: база advisory и registry меняются.

http-cache-semantics присутствует в runtime manifest и transitive builder chains; явных импортов в application sources и модулей в esbuild meta main bundle не найдено. Это сужает подтверждённую область достижения, но не основание объявлять пакет безопасным. Braces приходит через fast-glob/micromatch для i18n tooling, sprintf-js — через builder/@electron/get/global-agent/roarr. Не отключайте audit: high сейчас блокируют security job и создание draft. Временные vendor-патчи без проверенного upstream fix не внесены.

Неиспользуемые/дублирующие зависимости не удалялись массово: отдельный discord-rpc доказанно дублировал штатный workspace RPC. Совет builder убрать @electron/rebuild неприменим вслепую: build.ts использует его напрямую. Deprecated legacy tools отмечены, но не заменены несовместимыми API ради уменьшения числа предупреждений.
