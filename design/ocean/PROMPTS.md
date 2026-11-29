# Тема «Оушен-драйв»: промпты для картинок

Новая светлая тема со стеклом по макету ChatGPT. Картинки генерируются по промптам ниже. Я сам обрезаю их, переводю в WebP и сжимаю.

## Как генерировать

- Генерируй в самом большом размере, какой даёт сервис. Нужная пропорция указана у каждой картинки; если её нет, бери ближайшую (16:9 → 3:2, 3:1 → 3:2), я обрежу.
- В конец каждого промпта добавляй один и тот же блок стиля (ниже), чтобы все картинки были из одного мира.
- Слова «GTA», «Rockstar», «Vice City» в промпт не пиши: нужен свой стиль, а не копия чужого арта.
- Если на картинке появились буквы, вывески с текстом, логотипы или люди — перегенерируй.
- Готовые файлы клади в `design/ocean/raw/` с именами из списка.

## Блок стиля (добавлять в конец каждого промпта)

```
Style: vibrant retro Florida pop-art digital illustration, smooth painterly gradients, crisp clean silhouettes, sunset palette of hot pink, coral, peach and soft orange with teal and violet accents, warm glow, high detail. No text, no letters, no signs with writing, no logos, no watermark, no people.
```

## 1. Фоны

**bg-desktop.png** — фон за окном на ноутбуке, 16:9 (лучше 2560×1440)
```
Wide panoramic view of a tropical bay at sunset. Calm ocean fills the lower third with long glittering pink and orange reflections. A large soft sun touches the horizon in the left third. A small distant city skyline of art-deco hotels and modern towers on the far right, a smaller one on the far left, their windows starting to glow. Tall palm tree silhouettes frame the extreme left and right edges, fronds reaching into the top corners. The center of the image is open sky and water with no objects, because an app window will cover it. Sky gradient from violet at the top through magenta and pink to peach at the horizon, a few thin streaky clouds.
```

**bg-mobile.png** — фон на телефоне, 9:16
```
Tall vertical view of a tropical bay at sunset. Horizon at about 60% of the height, a large soft sun sitting on it in the center. A low distant city skyline of art-deco hotels and modern towers along the horizon. Two palm tree silhouettes lean in from the top-left and top-right corners. Calm ocean at the bottom with long pink and orange reflections. The middle of the image is open sky with no objects. Sky gradient from violet at the top through magenta and pink to peach at the horizon.
```

**bg-night.png** — ночная версия для «Майами» (по желанию), 16:9
```
Wide panoramic view of a tropical bay just after dusk. Deep violet and navy sky with the last magenta glow at the horizon and a few stars. A city skyline of art-deco hotels and modern towers on the far right and far left, glowing with neon pink and teal lights, their reflections shimmering on the calm black-violet water. Palm tree silhouettes frame the extreme left and right edges. The center of the image is open sky and water with no objects, because an app window will cover it.
```

## 2. Силуэты (одноцветные — я переведу их в вектор с прозрачным фоном)

**palms.png** — пальмы переднего плана, 2:3 (правые получу отражением)
```
Two tall coconut palm trees leaning slightly to the right, a single solid flat black silhouette with no shading, on a plain pure white background. Trunks rise from the bottom-left corner, fronds spread across the top-left. Clean sharp vector-like edges, no ground, no other objects.
```

**skyline.png** — силуэт города для шапки, 3:1 (или 3:2)
```
Long horizontal silhouette of a coastal city skyline: art-deco hotels and modern glass towers of varied heights with a few palm trees between them. One single solid flat black shape on a plain pure white background, flat bottom edge, no reflections, no sky, clean sharp vector-like edges.
```

## 3. Обложки заметок — 8–12 штук, 3:2 (обрежу до 3:1)

Общее начало для всех обложек (ставь перед описанием сюжета):
```
Composition: the main subject sits in the middle horizontal band of the frame; the top quarter is simple sky and the bottom quarter is simple water or sand, so the image can be cropped to a wide strip.
```

- **cover-palms.png**
  ```
  A pair of tall palm trees on a quiet sandy beach at sunset, the sun low behind them, gentle waves.
  ```
- **cover-skyline.png**
  ```
  A city skyline of art-deco hotels and glass towers across the bay at dusk, warm window lights reflecting in the water.
  ```
- **cover-lifeguard.png**
  ```
  A pastel pink and teal wooden lifeguard tower on an empty beach at sunset, a small flag on its roof.
  ```
- **cover-pier.png**
  ```
  A long wooden pier stretching into a calm ocean, the sun low over the horizon at the end of the pier.
  ```
- **cover-deco.png**
  ```
  A pastel art-deco hotel facade with rounded corners and glowing neon trim at dusk, a palm tree in front. Any signs are blank, with no writing.
  ```
- **cover-car.png**
  ```
  A retro 1980s convertible parked on a coastal road by the ocean at sunset, palm trees along the road. No brand logos, a blank license plate.
  ```
- **cover-flamingo.png**
  ```
  Two pink flamingos standing in a shallow lagoon at sunset, their reflections in the still water.
  ```
- **cover-marina.png**
  ```
  A sleek white speedboat on turquoise water near a marina at golden hour, palm trees on the shore.
  ```
- **cover-highway.png**
  ```
  An empty highway running along the coast lined with palm trees, the sun setting at the end of the road.
  ```
- **cover-bridge.png**
  ```
  A long low causeway bridge across a bay at dusk, its lights reflecting in the water, a skyline far behind.
  ```
- **cover-mangrove.png**
  ```
  Calm swamp channels with mangrove trees and tall grass at golden hour, a small airboat on the water.
  ```
- **cover-surf.png**
  ```
  Colorful surfboards stuck in the sand on a beach at sunset, rolling waves behind them.
  ```

## 4. Плашки разделов — 7 штук, 3:2 (обрежу до узкой полосы 5:1)

Общее начало для всех плашек:
```
Small scene for a narrow banner. The subject is placed in the right third of the frame, sitting on the horizon line at mid-height. The left two thirds are only a smooth empty sunset sky gradient over calm water, with no objects at all. Bold simple shapes and low detail, so it reads at a very small size.
```

| Файл | Раздел | Сюжет (вставить после общего начала) |
|---|---|---|
| plate-tasks.png | Задачи | `Subject: a single palm tree next to a large setting sun with horizontal stripes.` |
| plate-today.png | Сегодня | `Subject: a big bright sun rising from the ocean with rays of light.` |
| plate-board.png | Доска | `Subject: the end of a wooden pier with a small lamp post.` |
| plate-notes.png | Заметки | `Subject: a small city skyline of art-deco towers with glowing windows.` |
| plate-tags.png | Теги | `Subject: one pink flamingo standing in shallow water.` |
| plate-calendar.png | Календарь | `Subject: a row of three striped beach umbrellas on the sand.` |
| plate-done.png | Сделано | `Subject: a small lifeguard tower with a flag on top.` |

## Что делаю сам (промпты не нужны)

- Росчерк под названием спейса (SVG).
- Значок приложения в цветах заката (перекрашу «Букву M»).
- Шрифт названия: сравню Lobster, Pacifico и Rubik Black Italic на нашем тексте.
- Зерно для стекла, стекло, свечение, бирюзовые обводки — в CSS.

## Обложка заметки

По умолчанию каждая заметка получает обложку из набора, всегда одну и ту же (выбор по номеру заметки). Если в заметке есть своя картинка, на обложку встаёт она.
