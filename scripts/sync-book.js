// Копирует текст книги из мира в data/book.js.
// Запуск: node scripts/sync-book.js ["путь к .md"]
const fs = require('fs');
const path = require('path');

const DEFAULT_SOURCE = 'C:/Users/Guy/Desktop/днд/мир днд/дерево/игровой мир/книги/Пять лиц одной смерти.md';
const source = process.argv[2] || DEFAULT_SOURCE;
const target = path.join(__dirname, '..', 'data', 'book.js');

const md = fs.readFileSync(source, 'utf8').replace(/\r\n/g, '\n');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, 'window.ARGON_BOOK_MD = ' + JSON.stringify(md) + ';\n', 'utf8');
console.log('Записано', target, '(' + md.length + ' символов)');
