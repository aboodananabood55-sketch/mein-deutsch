# Mein Deutsch

My German course website: everything from the A1 course (Netzwerk neu A1, Chapters 1–6), interactive.

- **Lernen**: the complete review, by topic
- **Üben**: exercises with answers and short explanations (exam practice + pocket workbook)
- **Lesen & Hören**: short texts read aloud sentence by sentence
- **Aussprache**: letters, umlauts and combinations with audio
- **Karteikarten**: random flashcards
- **Probetest**: a random 20-question test + writing task
- **Links**: DW videos, dictionaries, extra practice

Audio uses the browser's built-in German voice (Web Speech API). Progress is stored in the browser.

## Structure
```
index.html        app shell
sheet.css, app.css   styles

app.js            router and all pages
learn.js, practice.js, reading.js, cards.js, sounds.js, links.js   content
```
New lessons and levels (A2 …) are added as data files.

Hosted with GitHub Pages: Settings → Pages → Deploy from branch → `main` / root.
