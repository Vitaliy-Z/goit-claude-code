# Notes

## Feature 1

### Prompt

Створи сторінку-каталог з картками покемонів, на яких буде відображений покемон, його назва та короткі характеристики. На сторінці відображається 40 карток. Вкінці каталогу є кнопка завантажити ще. При натискані на неї в кінець каталогу додаються наступні ще 40 карток. Використовуй готові компоненти з бібліотеки. При завантажені сторінки чи довантажені карток показується лоудер (індекатор завантаження).
  Дані бери з  PokeAPI.
  Документація https://pokeapi.co/v2.
  Стек: React+Vite+Shadcn.
  Готово, коли на сторінці видно 40 карток з вказаним мною змістом. При завантажені сторінки та при довантажені карток показується лоудер. Після довантаження карток вони додаються до існуючих в кінець списку. При помилці відображається тостер з зрозумілим описом помилки.
  Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
  Якщо в консолі є помилки, наведи їх.
  Перед планом спитай мене про все, що незрозуміло.
  Після затвердження плану спершу створи в NOTES.md розділ «Feature 1» з підрозділами Prompt, Plan changes і Plan.
  У Prompt встав цей промпт без змін.
  У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
  У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

- Перевірити, чи документація справді знаходиться за `https://pokeapi.co/docs/v2`. Після перевірки в плані виправлено адресу документації на `https://pokeapi.co/v2` (`https://pokeapi.co/docs/v2` повертає 404).

### Plan

#### План: каталог покемонів (React + Vite + shadcn/ui, PokeAPI)

##### Context

Репозиторій майже порожній: є лише `NOTES.md` (`# Notes`). Потрібна сторінка-каталог із картками покемонів. Дані беремо з PokeAPI: база API `https://pokeapi.co/api/v2`, документація `https://pokeapi.co/v2` (перевірено: HTTP 200, «API V2 | PokéAPI»; `https://pokeapi.co/docs/v2` повертає 404). За документацією списки підтримують `limit` і `offset`, а у відповіді є поле `next`. Спершу на сторінці 40 карток. Кнопка «Load more» додає ще 40 у кінець списку. Під час завантаження видно лоудер. Помилку показує тостер.

Рішення з відповідей:
- Картка: зображення, назва, типи (бейджі), зріст і вага, HP / Attack / Defense.
- Текст інтерфейсу англійською.
- Проєкт у корені репозиторію.
- Лоудер: Skeleton-картки при першому завантаженні, Spinner при довантаженні.

##### Кроки

###### 1. NOTES.md
Додати розділ `## Feature 1` з підрозділами `### Prompt` (промпт без змін), `### Plan changes` (українською або `None`), `### Plan` (цей план, заголовки на три рівні нижче: `#` → `####`, `##` → `#####`, `###` → `######`).

###### 2. Створення проєкту
- `npm create vite@latest` з шаблоном `react-ts` у тимчасову папку в scratchpad. Потім скопіювати файли в корінь. Так `NOTES.md` і `.git` не зачепить запит про непорожню папку.
- `npm install`.
- Tailwind CSS v4 через `tailwindcss` і `@tailwindcss/vite` (потрібен для shadcn). Додати alias `@` → `src` у `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json` за офіційною інструкцією shadcn для Vite.
- `npx shadcn@latest init`.
- `npx shadcn@latest add card badge button skeleton spinner sonner`. Перед цим перевірити в документації shadcn, що `spinner` доступний у поточній версії. Якщо ні — взяти іконку `Loader2` з `lucide-react` (ставиться разом із shadcn) з класом `animate-spin`.
- `sonner` встановить shadcn; це і є бібліотека тостів.

###### 3. Робота з API — `src/lib/pokeapi.ts`
- `fetchPokemonPage(offset, limit = 40, signal)`:
  1. `GET /pokemon?limit=40&offset=…` → `results` (name, url) і `next`.
  2. `Promise.all` по `GET /pokemon/{name}` для кожного з 40.
  3. Повертає `{ items: Pokemon[], hasMore: next !== null }`.
- Тип `Pokemon`: `id`, `name`, `image` (`sprites.other['official-artwork'].front_default`, запасний — `sprites.front_default`, далі `null`), `types: string[]`, `height` (м, = dm / 10), `weight` (кг, = hg / 10), `hp`, `attack`, `defense` (з `stats`).
- Партія «все або нічого»: якщо хоч один запит упав, партія не додається. Так у списку немає дір і порядок зберігається.
- Клас `PokeApiError` з людським текстом:
  - мережа (`TypeError` з `fetch`): "Could not connect to PokeAPI. Check your internet connection and try again."
  - HTTP-статус: "PokeAPI returned an error (HTTP {status}). Please try again later."
  - некоректний JSON: "PokeAPI returned unexpected data. Please try again later."
  - `AbortError` ігнорується (не тост).

###### 4. Стан — `src/hooks/usePokemonList.ts`
- Стан: `pokemon[]`, `status: 'initial-loading' | 'loading-more' | 'idle'`, `hasMore`.
- Перше завантаження в `useEffect` з `AbortController` (щоб StrictMode не дублював дані).
- `loadMore()`: offset = `pokemon.length`; результат додається в кінець (`[...prev, ...items]`). Повторний клік під час завантаження блокується.
- На помилку — `toast.error(title, { description })`. Наявні картки лишаються. Кнопка знову активна, тож можна повторити.
- Якщо перше завантаження впало — під тостом показати кнопку «Try again».

###### 5. Компоненти
- `src/components/PokemonCard.tsx` — shadcn `Card`: зображення (`loading="lazy"`, `alt` = назва, заглушка при `null`), `#id`, назва з великої літери, `Badge` для типів, рядок Height / Weight, три стати.
- `src/components/PokemonCardSkeleton.tsx` — `Card` + `Skeleton` того ж розміру.
- `src/App.tsx` — заголовок «Pokédex», адаптивна сітка (`grid-cols-1 sm:2 md:3 lg:4`), при `initial-loading` — 40 skeleton-карток, внизу `Button` «Load more» зі `Spinner` і текстом «Loading…» при `loading-more`. Кнопку сховати, коли `hasMore === false`.
- `src/main.tsx` — додати `<Toaster />` з `@/components/ui/sonner`.
- Видалити демо-вміст шаблону Vite (лічильник, логотипи, `App.css`).

##### Файли
- Нові: `package.json`, `vite.config.ts`, `tsconfig*.json`, `components.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/lib/pokeapi.ts`, `src/lib/utils.ts` (від shadcn), `src/hooks/usePokemonList.ts`, `src/components/PokemonCard.tsx`, `src/components/PokemonCardSkeleton.tsx`, `src/components/ui/*` (від shadcn).
- Змінюється: `NOTES.md`.

##### Перевірка
1. `npm run build` і `npm run lint` — без помилок.
2. `npm run dev`, відкрити сторінку в Chrome (Claude in Chrome).
3. Під час першого завантаження видно skeleton-картки (скриншот; якщо надто швидко — перевірити через уповільнення мережі або JS-затримку `fetch`).
4. Після завантаження: рівно 40 карток (`document.querySelectorAll('[data-slot="card"]').length` або окремий `data-testid`), у кожній зображення, назва, типи, зріст/вага, HP/Attack/Defense. Перша — Bulbasaur (#1), остання — #40 Wigglytuff.
5. Клік «Load more»: у кнопці видно Spinner, потім 80 карток; перші 40 не змінились, #41 Zubat іде після #40.
6. Помилка: через `javascript_tool` підмінити `window.fetch` на відхилений проміс, клікнути «Load more» → тостер з текстом про з'єднання; картки лишились (80). Повернути `fetch`, повторний клік працює.
7. Прочитати консоль (`read_console_messages`) і навести всі помилки.
8. У звіті: що перевірив, що побачив, чого не перевірив (наприклад, мобільну ширину, реальний офлайн, кінець списку при `hasMore === false`).

Тести (Vitest тощо) не додаю: їх не просили, а це нова залежність. Коміт не роблю без окремого запиту.

### Code review

- `/code-review` не знайшов жодної проблеми: результат — порожній список. Рішень щодо знахідок не було, бо знахідок немає.
- Застереження: нові файли проєкту ще не додані в git. Тому не відомо, чи рев'ю переглянуло весь код, чи лише зміни в `NOTES.md`.

### After review

- Перевірити сторінку на мобільній і планшетній ширині.
- Збільшити кнопку «Load more» до 44 px заввишки.
- Пояснити, навіщо створено файл `src/lib/utils.ts` і де він використовується.

### Browser check

1. Відкрив http://localhost:5173 і зробив скриншот: картки вже завантажені, зображення ще не з'явились.
2. Перевірив DOM через JS: 40 карток, перша #001 Bulbasaur, остання #040 Wigglytuff, у кожній картці є зображення, на сторінці кнопка «Load more».
3. Завантажив сторінку в iframe і перевіряв DOM кожні 10 мс: 40 skeleton-карток видно ~70 мс, потім з'являються картки.
4. Завантажив сторінку в iframe з `fetch`, затриманим на 4 с, і зробив скриншот: видно 40 skeleton-карток.
5. Прибрав iframe і зробив скриншот: картки із зображенням, номером, назвою, типами, зростом, вагою, HP, Attack і Defense.
6. Затримав `fetch` на 3 с і клікнув «Load more» (через JS): кнопка неактивна, у ній спінер і текст «Loading…», потім 80 карток з номерами 1–80 підряд, Zubat після Wigglytuff.
7. Підмінив `fetch` на запит, що падає, і клікнув «Load more»: тостер «Network error — Could not connect to PokeAPI. Check your internet connection and try again.», 80 карток лишились, кнопка знову активна.
8. Підмінив `fetch` на відповідь HTTP 500 і клікнув «Load more»: тостер «Server error — PokeAPI returned an error (HTTP 500). Please try again later.».
9. Повернув справжній `fetch` і клікнув «Load more»: 120 карток, порядок правильний.
10. Завантажив сторінку в iframe з `fetch`, що падає: тостер «Network error», 0 карток, кнопка «Try again».
11. Повернув справжній `fetch` і клікнув «Try again»: 40 карток і кнопка «Load more».
12. Прочитав консоль: помилок немає, лише службові повідомлення Vite і React DevTools.
13. Перезавантажив сторінку і відкрив її в iframe шириною 375, 639, 640, 768 і 1024 px: 1, 1, 2, 3 і 4 колонки, усі картки 390 px заввишки, горизонтального скролу і тексту за межами немає, кнопка 91 × 36 px по центру.
14. Поставив поруч iframe 375 і 768 px з рамкою і зробив скриншот: на 768 px лише 2 колонки, бо рамка зменшила ширину до 766 px.
15. Прибрав рамку і зробив скриншот: на 768 px 3 колонки, на 375 px одна, вигляд правильний.
16. У iframe 375 px прокрутив донизу, затримав `fetch` і клікнув «Load more»: у кнопці спінер і «Loading…», потім 80 карток.
17. У iframe 375 px підмінив `fetch` на запит, що падає, і клікнув «Load more»: тостер на всю ширину з відступами 16 px, текст видно повністю, горизонтального скролу немає.
18. Прочитав консоль: помилок немає; не впевнений, що інструмент бачить повідомлення з iframe.
19. Після зміни кнопки перезавантажив сторінку, відкрив її в iframe 375 і 1024 px і клікнув «Load more» із затримкою `fetch`: кнопка 111 × 44 px, під час завантаження 113 × 44 px, з класів висоти є лише `h-11`.
20. Прокрутив до кнопки «Load more» і зробив скриншот: кнопка вища, ніж раніше; у консолі помилок немає.
