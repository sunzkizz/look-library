/* LOOK Library: front-end logic
   READ   -> GET  Open Library search.json (third-party API)
   CREATE -> POST /api/collection   (own backend, stores Open Library fields)
   UPDATE -> PUT  /api/collection/:id
   DELETE -> DELETE /api/collection/:id
*/
const OL_SEARCH = 'https://openlibrary.org/search.json';
const OL_FIELDS = 'key,title,author_name,first_publish_year,cover_i';
const API = '/api/collection';

let saved = [];          // books in my collection
let filter = 'All';      // current status filter
let pendingDeleteId = null;
let editingId = null;

const $ = (id) => document.getElementById(id);

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const coverUrl = (id, size = 'M') => (id ? `https://covers.openlibrary.org/b/id/${id}-${size}.jpg` : 'img/no-cover.png');
const stars = (n) => (n > 0 ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');

function toast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function showSkeleton(container, count = 8) {
  container.innerHTML = '<div class="skeleton"></div>'.repeat(count);
}

// Calls my own backend and returns parsed JSON (or null for 204). Throws with a clear message on failure.
async function api(path, options = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

/* ---------- navigation ---------- */
document.querySelectorAll('.nav-btn').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b === btn));
    $('view-discover').hidden = btn.dataset.view !== 'discover';
    $('view-collection').hidden = btn.dataset.view !== 'collection';
  })
);

/* ---------- READ: search Open Library ---------- */
$('searchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const term = $('searchInput').value.trim();
  if (!term) return toast('Type a title or author to search.', 'error');

  const params = new URLSearchParams({ [$('searchMode').value]: term, limit: 12, fields: OL_FIELDS });
  showSkeleton($('results'));
  $('resultsInfo').textContent = 'Searching Open Library…';

  try {
    const res = await fetch(`${OL_SEARCH}?${params}`);
    if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
    const { docs, numFound } = await res.json();

    // Data mapping: Open Library field -> app field
    const books = docs.map((d) => ({
      workKey: d.key,                                   // "/works/OL27448W"
      title: d.title,
      author: (d.author_name || ['Unknown author']).join(', '), // array -> string
      year: d.first_publish_year || null,
      coverId: d.cover_i || null,                       // number -> cover URL when displayed
    }));
    renderResults(books);
    $('resultsInfo').textContent = books.length
      ? `Showing ${books.length} of ${numFound.toLocaleString()} results for “${term}”.`
      : '';
  } catch (err) {
    $('results').innerHTML = '<div class="empty">Could not reach Open Library. Check your internet connection and search again.</div>';
    $('resultsInfo').textContent = '';
    toast(err.message, 'error');
  }
});

function renderResults(books) {
  const box = $('results');
  if (!books.length) {
    box.innerHTML = '<div class="empty">No books found. Try a different title or author.</div>';
    return;
  }
  box.innerHTML = books.map((b, i) => {
    const inShelf = saved.some((s) => s.workKey === b.workKey);
    return `
      <article class="card">
        <img class="cover" src="${coverUrl(b.coverId)}" alt="Cover of ${esc(b.title)}" loading="lazy" onerror="this.onerror=null;this.src='img/no-cover.png'">
        <h3>${esc(b.title)}</h3>
        <p class="meta">${esc(b.author)}${b.year ? ` (${b.year})` : ''}</p>
        <div class="row">
          <select aria-label="Status for ${esc(b.title)}" id="status-${i}">
            <option>Want to Read</option><option>Reading</option><option>Completed</option>
          </select>
          <button class="mini fill" data-add="${i}" ${inShelf ? 'disabled' : ''}>${inShelf ? 'On shelf' : 'Add'}</button>
        </div>
      </article>`;
  }).join('');

  box.querySelectorAll('[data-add]').forEach((btn) =>
    btn.addEventListener('click', () => addBook(books[btn.dataset.add], $(`status-${btn.dataset.add}`).value, btn))
  );
}

/* ---------- CREATE ---------- */
async function addBook(book, status, btn) {
  btn.disabled = true;
  try {
    const created = await api(API, { method: 'POST', body: JSON.stringify({ ...book, status }) });
    saved.push(created);
    btn.textContent = 'On shelf';
    toast(`Added “${created.title}” to your shelf.`);
    renderCollection();
  } catch (err) {
    btn.disabled = false;
    toast(err.message, 'error');
  }
}

/* ---------- READ: my collection ---------- */
async function loadCollection() {
  showSkeleton($('collection'), 4);
  try {
    saved = await api(API);
    renderCollection();
  } catch (err) {
    $('collection').innerHTML = '<div class="empty">Could not load your shelf. Make sure the server is running (node server.js).</div>';
    toast(err.message, 'error');
  }
}

function renderCollection() {
  const list = filter === 'All' ? saved : saved.filter((b) => b.status === filter);
  $('navCount').textContent = saved.length;
  const done = saved.filter((b) => b.status === 'Completed').length;
  $('stats').textContent = `${saved.length} book${saved.length === 1 ? '' : 's'} · ${done} completed`;

  if (!list.length) {
    $('collection').innerHTML = saved.length
      ? `<div class="empty">No books marked “${esc(filter)}” yet.</div>`
      : '<div class="empty">Your shelf is empty. Go to Discover, search a book, and add it.</div>';
    return;
  }
  $('collection').innerHTML = list.map((b) => `
    <article class="card">
      <img class="cover" src="${coverUrl(b.coverId)}" alt="Cover of ${esc(b.title)}" loading="lazy" onerror="this.onerror=null;this.src='img/no-cover.png'">
      <h3>${esc(b.title)}</h3>
      <p class="meta">${esc(b.author)}${b.year ? ` (${b.year})` : ''}</p>
      <span class="status ${esc(b.status).replace(/ /g, '')}">${esc(b.status)}</span>
      ${b.rating ? `<span class="stars" aria-label="${b.rating} out of 5">${stars(b.rating)}</span>` : ''}
      <div class="row">
        <button class="mini" data-edit="${b.id}">Edit</button>
        <button class="mini del" data-del="${b.id}">Delete</button>
      </div>
    </article>`).join('');

  $('collection').querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openEdit(b.dataset.edit)));
  $('collection').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => openDelete(b.dataset.del)));
}

document.querySelectorAll('.chip').forEach((chip) =>
  chip.addEventListener('click', () => {
    filter = chip.dataset.status;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderCollection();
  })
);

/* ---------- UPDATE ---------- */
function openEdit(id) {
  const book = saved.find((b) => String(b.id) === String(id));
  if (!book) return;
  editingId = book.id;
  const f = $('editForm');
  f.title.value = book.title;
  f.author.value = book.author || '';
  f.status.value = book.status;
  f.rating.value = book.rating || 0;
  f.notes.value = book.notes || '';
  $('editDialog').showModal();
}
$('editCancel').addEventListener('click', () => $('editDialog').close());
$('editForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const rating = Number(f.rating.value);
  if (!Number.isInteger(rating) || rating < 0 || rating > 5) return toast('Rating must be a whole number from 0 to 5.', 'error');
  if (!f.title.value.trim()) return toast('Title cannot be empty.', 'error');
  try {
    const updated = await api(`${API}/${editingId}`, {
      method: 'PUT',
      body: JSON.stringify({ title: f.title.value.trim(), author: f.author.value.trim(), status: f.status.value, rating, notes: f.notes.value.trim() }),
    });
    saved = saved.map((b) => (b.id === updated.id ? updated : b));
    $('editDialog').close();
    renderCollection();
    toast(`Saved changes to “${updated.title}”.`);
  } catch (err) {
    toast(err.message, 'error');
  }
});

/* ---------- DELETE ---------- */
function openDelete(id) {
  const book = saved.find((b) => String(b.id) === String(id));
  if (!book) return;
  pendingDeleteId = book.id;
  $('deleteText').textContent = `“${book.title}” will be removed from your shelf.`;
  $('deleteDialog').showModal();
}
$('deleteCancel').addEventListener('click', () => $('deleteDialog').close());
$('deleteConfirm').addEventListener('click', async () => {
  try {
    await api(`${API}/${pendingDeleteId}`, { method: 'DELETE' });
    saved = saved.filter((b) => b.id !== pendingDeleteId);
    $('deleteDialog').close();
    renderCollection();
    toast('Book removed from your shelf.');
  } catch (err) {
    toast(err.message, 'error');
  }
});

loadCollection();
