const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const FILE = path.join(__dirname, 'data', 'collection.json');
const STATUSES = ['Reading', 'Completed', 'Want to Read'];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helpers: read and write the JSON "database"
function load() {
  try {
    const raw = fs.readFileSync(FILE, 'utf8');
    return raw.trim() ? JSON.parse(raw) : [];
  } catch (err) {
    return [];
  }
}
function save(data) {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

// READ: get the saved collection
app.get('/api/collection', (req, res) => {
  res.json(load());
});

// CREATE: add a book to the collection
app.post('/api/collection', (req, res) => {
  const { workKey, title, author, year, coverId, status } = req.body;
  if (!workKey || !title) {
    return res.status(400).json({ error: 'title and workKey are required' });
  }
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const data = load();
  if (data.some(b => b.workKey === workKey)) {
    return res.status(409).json({ error: 'Book already in your collection' });
  }
  const book = {
    id: Date.now(),
    workKey,
    title,
    author: author || 'Unknown author',
    year: year || null,
    coverId: coverId || null,
    status,
    rating: 0,
    notes: ''
  };
  data.push(book);
  save(data);
  res.status(201).json(book);
});

// UPDATE: edit a saved book
app.put('/api/collection/:id', (req, res) => {
  const data = load();
  const i = data.findIndex(b => b.id == req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Book not found' });
  if (req.body.status && !STATUSES.includes(req.body.status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  data[i] = { ...data[i], ...req.body, id: data[i].id };
  save(data);
  res.json(data[i]);
});

// DELETE: remove a saved book
app.delete('/api/collection/:id', (req, res) => {
  const data = load();
  const next = data.filter(b => b.id != req.params.id);
  if (next.length === data.length) {
    return res.status(404).json({ error: 'Book not found' });
  }
  save(next);
  res.status(204).end();
});

app.get('/api/collection/:id', (req, res) => {
  const book = load().find(b => b.id == req.params.id);
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json(book);
});

app.listen(PORT, () => {
  console.log(`LOOK Library running at http://localhost:${PORT}`);
});