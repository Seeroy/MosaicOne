<p align="center">
  <img src="docs/design/brand/wordmark-plate.svg" alt="MosaicOne" height="84">
</p>

<div align="center">

**Личный ИИ-хаб на вашем сервере.**

Он ведёт заметки, задачи, напоминания и календарь, а ИИ-помощник во всём этом помогает.
Общаться с ним можно в браузере или в Telegram.

[![CI](https://github.com/Seeroy/MosaicOne/actions/workflows/ci.yml/badge.svg)](https://github.com/Seeroy/MosaicOne/actions/workflows/ci.yml)
[![Images](https://github.com/Seeroy/MosaicOne/actions/workflows/images.yml/badge.svg)](https://github.com/Seeroy/MosaicOne/actions/workflows/images.yml)
[![Release](https://img.shields.io/github/v/release/Seeroy/MosaicOne?logo=github)](https://github.com/Seeroy/MosaicOne/releases)
[![GHCR](https://img.shields.io/badge/ghcr.io-seeroy%2Fmosaicone-blue?logo=docker)](https://github.com/Seeroy?tab=packages&repo_name=MosaicOne)

[English](README.md) · **Русский**

[Возможности](#возможности) · [Быстрый старт](#быстрый-старт) · [Первый вход](#первый-вход) · [Настройка](#настройка) · [Обновление](#обновление) · [Бэкап и сброс](#бэкап-и-сброс) · [Разработка](#разработка) · [Документация](#документация)

</div>

## Возможности

### Один разговор

- Напишите «напомни в пятницу позвонить стоматологу» или «что у меня осталось на этой неделе», и помощник разберётся.
- Кроме главного разговора можно заводить другие чаты. В каждом выбирается, что помощнику доступно: всё, только память и
  поиск в интернете или вообще ничего.
- Перед тем как что-то поменять, он спросит или оставит кнопку «Отменить». В режиме «Авто» спрашивает только об удалении и
  рискованных вещах, в «Авто+» не спрашивает совсем.
- Может составить план для большой задачи, а результат показать списком, таблицей, графиком или доской.
- Читает картинки, PDF, Word, Excel и CSV, понимает голосовые, рисует.
- Видно, что он делает и сколько стоил каждый ответ. Можно попросить ответить другую модель.

### Telegram

- Тот же разговор в боте: с голосовыми, фото и файлами.
- Быстрые команды, которые работают без ИИ: `/note`, `/task`, `/remind` и `/cal`.
- Напоминания, которые можно отложить, тихие часы и режим фокуса.
- Mini App с экранами хаба.

### Модули

- Заметки, задачи и напоминания есть сразу.
- Дополнительные модули из [каталога](https://github.com/Seeroy/mosaicone-modules) устанавливаются и обновляются в настройках.
- Можно [написать свой модуль](docs/module-sdk.md).
- Перед установкой видно, к чему модуль просит доступ. Модули, скиллы и локальные MCP-серверы пока не изолированы от
  системы, поэтому ставьте только те, которым доверяете.

### Календарь, память и файлы

- Календарь с повторами, часовыми поясами и видами от дня до года. В нём же видны сроки задач и напоминания.
- Всё, что помощник о вас знает, лежит в файлах Markdown. Их можно читать, править и возвращать к старой версии.
- Всё, что вы загрузили и что сделал помощник, собрано в одной библиотеке с версиями и корзиной. Публичных ссылок нет.

### Задания и интернет

- «Каждое утро смотри новости про Bun и присылай главное». Задание только читает: если нужно что-то поменять, оно спросит.
  Расходы на задания можно ограничить.
- Поиск в интернете работает сразу, без ключей. Ещё помощник умеет искать в Википедии, arXiv, GitHub, Reddit, Hacker News и
  RSS-лентах.

### Любой ИИ

- Ключ нужен свой: OpenAI, Anthropic, Google Gemini, DeepSeek, OpenRouter, Polza.ai, AITunnel, ProxyAPI, VseGPT, GPTunnel,
  Cloud.ru, Yandex AI Studio, Yandex SpeechKit или любой сервис, совместимый с API OpenAI или Anthropic. Локальные модели в
  Ollama тоже подойдут. Это не реклама, просто популярные сервисы.
- Для чата, картинок и голоса можно взять разные модели, а на случай сбоя указать запасные.
- Без ИИ хаб тоже работает: у всего есть обычные экраны.

### Ваши данные

- Вход через Telegram, можно добавить второй фактор.
- Можно позвать семью или друзей. Каждый видит только своё, если сам чем-то не поделился.
- В журнале видно каждое изменение, а API-токены открывают только то, что вы выберете.
- Все данные можно выгрузить или удалить.
- Темы оформления, в том числе сделанные помощником. Интерфейс на русском и английском.
- Один раз хаб спросит, можно ли отправлять анонимную статистику. Если отказаться, он ничего не отправит.

## Быстрый старт

Нужны Docker с Compose, аккаунт в Telegram и бот, созданный в [@BotFather](https://t.me/BotFather).

```bash
git clone https://github.com/Seeroy/MosaicOne.git
cd MosaicOne/docker
cp .env.example .env
```

Откройте `.env` и заполните две строки:

- `OWNER_TELEGRAM_ID`: ваш id в Telegram, это число. Его подскажет [@userinfobot](https://t.me/userinfobot).
- `TELEGRAM_BOT_TOKEN`: токен, который выдал BotFather.

Потом сгенерируйте пароли и запустите хаб:

```bash
for key in POSTGRES_PASSWORD REDIS_PASSWORD SEARXNG_SECRET RUSTFS_SECRET_KEY; do
  sed -i.bak "s|^$key=.*|$key=$(openssl rand -hex 24)|" .env
done
sed -i.bak "s|^SECRETS_ENCRYPTION_KEY=.*|SECRETS_ENCRYPTION_KEY=$(openssl rand -base64 32)|" .env

docker compose up -d
```

Через минуту хаб откроется на http://localhost:3000. Сохраните куда-нибудь копию `SECRETS_ENCRYPTION_KEY`: без него не
получится прочитать сохранённые ключи ИИ.

Что запустится:

| Сервис | Что делает |
| --- | --- |
| `web` | сайт и Mini App |
| `api` | сервер и бот в Telegram |
| `worker` | помощник, задания и уведомления |
| `postgres` | база данных |
| `redis` | очереди |
| `s3` | хранилище файлов |
| `searxng` | поиск в интернете |
| `migrate` | обновляет базу и выключается |

Образы собраны для `linux/amd64` и `linux/arm64`. Чтобы собрать их самому, выполните `docker compose up -d --build`.

Все команды ниже, до раздела [«Разработка»](#разработка), выполняются в папке `docker`.

### HTTPS и домен

Сразу после установки хаб открывается только на той машине, где запущен. Чтобы заходить откуда угодно, поставьте перед ним
веб-сервер с HTTPS (Caddy, nginx, Traefik) и впишите свой адрес в `.env`:

```bash
PUBLIC_URL=https://hub.acme.test
```

Веб-сервер должен передавать запросы на `127.0.0.1:3000`. Для Caddy хватит такого конфига:

```
hub.acme.test {
  reverse_proxy 127.0.0.1:3000
}
```

Для nginx добавьте строку ниже, чтобы хаб видел настоящий адрес посетителя. Нужен именно `$remote_addr`: с
`$proxy_add_x_forwarded_for` адрес можно подделать.

```
proxy_set_header X-Forwarded-For $remote_addr;
```

Traefik и Dokploy передают адрес сами, только не включайте `forwardedHeaders.insecure`.

Если перед веб-сервером стоит ещё и Cloudflare или другой CDN, задайте `TRUSTED_PROXIES=2`. Это число прокси между интернетом
и хабом. Если указать больше, чем есть, посетители смогут подделать адрес. Если меньше, у всех будет один адрес и общий
лимит попыток входа. Вместо числа можно дать список адресов.

Когда HTTPS заработает, можно включить Mini App в «Настройки > Telegram» и задать `TELEGRAM_MODE=webhook`. Обычному режиму
`polling` HTTPS не нужен, для домашнего сервера его достаточно.

Чтобы открыть хаб только в домашней сети, веб-сервер не нужен:

```bash
WEB_BIND=0.0.0.0
PUBLIC_URL=http://192.168.1.10:3000
```

После любых изменений в `.env` выполните `docker compose up -d`.

## Первый вход

Паролей нет, вход идёт через Telegram:

1. Откройте хаб и нажмите кнопку входа. На странице появятся шесть цифр и ссылка на бота.
2. Откройте бота по этой ссылке.
3. Отправьте ему эти шесть цифр.
4. Страница сама впустит вас, и начнётся короткая настройка.

### Если не получается войти

Сначала посмотрите `docker compose ps` и `docker compose logs api`.

Если `api` постоянно перезапускается, не задана или неверна обязательная настройка. Какая именно, написано в логе.

Если страница говорит, что бот недоступен, или бот молчит, проверьте `TELEGRAM_BOT_TOKEN`. Ещё проверьте, не стоит ли
`TELEGRAM_MODE=webhook` без https в `PUBLIC_URL`.

Если видите «Запрос пришёл с чужого адреса», значит, `PUBLIC_URL` не совпадает с адресом в браузере.

Если починить бота сейчас нельзя, нажмите кнопку входа и подтвердите этот вход в базе:

```bash
docker compose exec postgres psql -U mosaic -d mosaic -c "UPDATE login_challenge SET status = 'confirmed' \
  , user_id = (SELECT id FROM \"user\" WHERE role = 'administrator') \
  WHERE id = (SELECT id FROM login_challenge WHERE status = 'pending' AND expires_at > now() ORDER BY created_at DESC LIMIT 1)"
```

Если потерян Telegram администратора, менять `OWNER_TELEGRAM_ID` бесполезно: он читается, только пока администратора нет.
Впишите новый id в базу и завершите все сеансы:

```bash
docker compose exec postgres psql -U mosaic -d mosaic -c "UPDATE \"user\" SET telegram_id = 123456789 WHERE role = 'administrator'" \
  -c "UPDATE session SET revoked_at = now() WHERE revoked_at IS NULL"
```

### Как позвать других людей

Сам зарегистрироваться никто не может. Отправьте приглашение из «Настройки > Пользователи». Там же выбирается, какими
модулями и моделями ИИ человек может пользоваться, сколько денег потратить и сколько места занять.

## Настройка

Все они в `docker/.env`. Провайдеры ИИ, модули, темы и бот настраиваются в интерфейсе после входа.

Эти заполнить обязательно:

| Настройка | Что это |
| --- | --- |
| `OWNER_TELEGRAM_ID` | id первого администратора в Telegram |
| `TELEGRAM_BOT_TOKEN` | токен бота, без него никто не войдёт |
| `SECRETS_ENCRYPTION_KEY` | шифрует сохранённые ключи ИИ и токен бота, 32 байта в base64 |
| `POSTGRES_PASSWORD` | пароль базы, только буквы и цифры |
| `REDIS_PASSWORD` | пароль Redis, только буквы и цифры |
| `SEARXNG_SECRET` | секрет встроенного поисковика |
| `RUSTFS_SECRET_KEY` | пароль встроенного хранилища файлов |

Остальные можно не трогать:

| Настройка | По умолчанию | Что это |
| --- | --- | --- |
| `MOSAIC_VERSION` | `edge` | `edge` - самый свежий код, `latest` - последний выпуск, или точная версия |
| `PUBLIC_URL` | `http://localhost:3000` | адрес, по которому вы открываете хаб; изменения с других адресов не принимаются |
| `WEB_PORT`, `WEB_BIND` | `3000`, `127.0.0.1` | порт и адрес, на которых хаб открывается |
| `API_PORT` | `4000` | порт API, если веб-сервер направляет `/api` прямо в него |
| `TRUSTED_PROXIES` | `1` | сколько прокси стоит перед хабом |
| `TELEGRAM_MODE` | `polling` | `polling`, `webhook` или `off`; выбранное в «Настройки > Telegram» важнее |
| `ARTIFACT_QUOTA_GB` | `10` | сколько места могут занять файлы вместе с корзиной |
| `BUNDLED_S3` | `1` | `0` выключает встроенное хранилище файлов |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | пусто | [свой S3](#хранилище-файлов) |
| `S3_BUCKET`, `S3_REGION` | `mosaic-artifacts`, пусто | бакет и регион S3 |
| `UPDATE_CHECKS` | `on` | `off` выключает проверку новых версий |
| `MODULE_CATALOG_URL` | пусто | адрес другого каталога модулей или `off`, чтобы скрыть каталог |
| `MOSAIC_TELEMETRY` | пусто | `off` полностью выключает анонимную статистику |
| `MOSAIC_TELEMETRY_URL` | пусто | куда слать статистику вместо `statscol.seeeroy.ru` автора |

### Данные

В четырёх томах Docker:

| Том | Что в нём |
| --- | --- |
| `postgres` | база данных |
| `s3` | ваши файлы и выгрузки |
| `data` | установленные модули и скиллы |
| `redis` | очереди |

### Хранилище файлов

Файлы лежат во встроенном хранилище, настраивать его не нужно. Чтобы взять AWS, Yandex Object Storage, MinIO или другой S3,
добавьте в `.env`:

```bash
S3_ENDPOINT=https://s3.acme.test
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_BUCKET=mosaic-artifacts
S3_REGION=
BUNDLED_S3=0
```

Регион нужен, только если его требует хранилище. Ключам нужны права на чтение, запись, удаление и список файлов. Если бакета
нет, хаб попробует его создать.

Проверьте настройки и перезапустите хаб:

```bash
docker compose run --rm -w /app/packages/artifacts api bun src/cli.ts check
docker compose up -d
```

Старые файлы сами не переедут. Скопируйте их, например, через `rclone sync` и не меняйте имена.

## Обновление

Когда выйдет новая версия, рядом с «Настройками» появится стрелка. Что нового, написано в «Настройки > О хабе».

Сначала сделайте [резервную копию](#бэкап-и-сброс): без неё вернуться на старую версию нельзя.

```bash
git pull
docker compose pull
docker compose up -d
```

База и встроенные модули обновятся сами.

## Бэкап и сброс

Сохранить нужно четыре вещи: базу, тома `s3` и `data` и файл `.env`.

```bash
umask 077
docker compose exec -T postgres pg_dumpall -U mosaic --clean --if-exists > mosaic.sql
docker compose stop api worker s3
docker run --rm -v mosaic_data:/data -v "$PWD":/backup alpine tar czf /backup/mosaic-data.tgz -C /data .
docker run --rm -v mosaic_s3:/data -v "$PWD":/backup alpine tar czf /backup/mosaic-s3.tgz -C /data .
docker compose up -d
```

Файл `.env` держите отдельно, например в менеджере паролей. В нём ключ шифрования, а с ключом и базой любой прочитает ваши
ключи ИИ и токен бота.

Если у вас свой S3, тома `mosaic_s3` нет. Вместо него сохраняйте бакет.

Чтобы восстановить всё на пустом сервере, верните на место `.env` и выполните:

```bash
docker compose up -d --wait postgres
docker compose exec -T postgres psql -U mosaic -d postgres -q < mosaic.sql
docker run --rm -v mosaic_data:/data -v "$PWD":/backup alpine tar xzf /backup/mosaic-data.tgz -C /data
docker run --rm -v mosaic_s3:/data -v "$PWD":/backup alpine tar xzf /backup/mosaic-s3.tgz -C /data
docker compose up -d
```

Сообщение «current user cannot be dropped» - это нормально.

### Смена ключа шифрования

Сделайте резервную копию. В `.env` перенесите старый ключ в `SECRETS_ENCRYPTION_KEY_PREVIOUS`, а в `SECRETS_ENCRYPTION_KEY`
впишите новый, из команды `openssl rand -base64 32`. Потом:

```bash
docker compose stop api worker
docker compose run --rm api bun /app/packages/instance/scripts/rotate-secrets.ts
docker compose up -d
```

Вторую команду не пропускайте, без неё не запустятся модули. Если что-то не расшифруется, она скажет, что именно. Когда она
закончит без ошибок, очистите `SECRETS_ENCRYPTION_KEY_PREVIOUS` и ещё раз выполните `docker compose up -d`.

Если хаб запущен для разработки, остановите `bun run dev`, так же поменяйте `.env` и выполните `bun run secrets:rotate`.

### Сброс

Удалить свои данные можно в «Настройки > Мои данные». А так стирается весь хаб вместе с базой и файлами:

```bash
docker compose down -v
docker compose up -d
```

Отменить это нельзя. Файл `.env` и ваш бакет S3 останутся.

## Разработка

Нужны [Bun](https://bun.sh) 1.4 и Docker. Если пользуетесь MCP-серверами или скиллами на Python, поставьте ещё
[uv](https://docs.astral.sh/uv/) и Python 3.

```bash
bun install
bun run setup          # создаёт .env, потом впишите в него OWNER_TELEGRAM_ID
bun run infra:up       # Postgres, Redis и S3
bun run db:deploy
bun run dev            # откроется на http://localhost:3000
bun run auth:confirm   # подтверждает вход без бота
```

Проверки перед пулреквестом:

```bash
bun run typecheck
bun run lint
bun run knip
bun run format:check
bun run test           # test:changed проверяет только то, что вы поменяли
```

Тесты запускают свои контейнеры и вашу базу не трогают. Сбросить базу:

```bash
docker compose -f docker/compose.dev.yml down -v
rm -rf .data
bun run infra:up && bun run db:deploy
```

Собрать образы:

```bash
docker build -f docker/Dockerfile --target api -t mosaicone-api .
docker build -f docker/Dockerfile --target worker -t mosaicone-worker .
docker build -f docker/Dockerfile --target web -t mosaicone-web .
```

## Документация

- [Оглавление документации](docs/README.md)
- [SDK модулей](docs/module-sdk.md) — как написать модуль
- [Встроенные инструменты агента](docs/tools.md)
- [Дизайн-гайд](docs/design/GUIDELINES.md)
- [Архитектурные решения (ADR)](docs/adr/)
- [AGENTS.md](AGENTS.md) — правила разработки
- [Как прислать изменения](CONTRIBUTING.md)
- [Как сообщить об уязвимости](SECURITY.md)

Документация на английском.

## Лицензия

[MIT](LICENSE)
