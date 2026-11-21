# Support Desk

A small customer support web app.

- Frontend: Next.js (port 3000)
- Backend: Node.js + Express (port 4000)
- Database: PostgreSQL
- AI feature: suggests answers to customer questions using the OpenAI API

## Run it

1. Start PostgreSQL and create a database called `support`
2. Backend:   `cd backend && npm install && node server.js`
3. Frontend:  `cd frontend && npm install && npm run build && npm start`

## Deploy to the server

1. SSH into the server
2. `git pull`
3. Restart the backend and the frontend by hand
