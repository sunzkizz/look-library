# LOOK Library

A book collection manager built for ITE 109 (Systems Integration and Architecture).
Search books from the Open Library API, then add them to a personal shelf and track
Reading / Completed / Want to Read.

## Tech stack
- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Node.js + Express
- Storage: JSON file (`data/collection.json`)
- Third-party API: Open Library (Search and Covers endpoints)

## How CRUD works
| Operation | Endpoint | Source |
|---|---|---|
| Read (search) | `GET https://openlibrary.org/search.json` | Open Library |
| Read (shelf) | `GET /api/collection` | Own backend |
| Create | `POST /api/collection` | Own backend |
| Update | `PUT /api/collection/:id` | Own backend |
| Delete | `DELETE /api/collection/:id` | Own backend |

## Run it locally
1. Install Node.js from https://nodejs.org
2. Clone the repo: `git clone <your-repo-url>`
3. Go into the folder: `cd look-library`
4. Install dependencies: `npm install`
5. Start the server: `node server.js`
6. Open http://localhost:3000

## Postman
Collection name: LOOK Library (folders: Open Library, LOOK API).

## Team
| Member               | Role                 |
|---|---|
| Ermi Shayne Cagadas  | | Ermi Shayne Cagadas  |API Testing & Backend/Documentation Developer          |
| Sofia May Esmaya     | Project Lead & API Integration Developer           |
| Zoe Anna Dalion      | Frontend Developer / UI Designer           |