# Espalier

A vocabulary tree. Add a word you have come across and it is looked up in a dictionary, then grafted onto the branch where its meaning belongs, next to words you already know.

An espalier is a fruit tree trained flat along wires on a wall.

Open `index.html` in a browser. There is nothing to install. Looking words up needs the internet; everything else works offline.

## How it works

- **Leaves grow when you remember a word.** Each word comes back after 1, 3, 7, 16, 35 and then 80 days. Questions start as multiple choice and turn into typing from memory, often with a gap in a sentence you wrote yourself.
- **Blossoms open when you use a word.** Every day the tree picks a word and a small task for it. Each day you use a word opens one petal, up to five.
- **It stays small.** A round is at most eight words. Only three new words start each day (you can pick one or five); the rest wait as closed buds. After a break, returning words come first and new ones hold back. There are no streaks, and nothing dies.
- **It leads to more words.** Each word suggests others that could grow beside it.

Yellow leaves are ready to practise. If a word is on the wrong branch, move it under "Move or change".

## Your words

They are kept in this browser only. Use "Pace and backup" to download a copy, or to move the tree to another browser.

Words you look up are sent to [dictionaryapi.dev](https://dictionaryapi.dev), [Datamuse](https://www.datamuse.com/api/) and [Wiktionary](https://en.wiktionary.org). Your sentences and notes are never sent anywhere.

## Code

Plain JavaScript with no dependencies. Run the tests with `npm test` (Node.js 22 or later).

| File | What it does |
| --- | --- |
| `js/growth.js` | When words come back, and how many are asked in a day |
| `js/boughs.js` | Which branch a word joins, and beside which word |
| `js/dictionary.js` | Looking words up |
| `js/practice.js` | Questions and daily tasks |
| `js/tree.js` | Laying out and drawing the tree |
| `js/store.js` | Saving and backups |
| `js/app.js` | The page itself |

## License

The code is under the [MIT License](LICENSE). Definitions and origins come from Wiktionary (CC BY-SA). The Alegreya fonts are under the SIL Open Font License, in `fonts/OFL.txt`.
