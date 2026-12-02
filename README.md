# Support Desk

## Client's Description
<img width="1917" height="970" alt="image" src="https://github.com/user-attachments/assets/cf5e86af-0183-4d1f-9dce-2871a54a4f87" />

### You can check it out from here: https://www.upwork.com/jobs/Fix-web-app-deployment-and-stop-the-feature-from-crashing-AWS-Docker_~022119209176886635653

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
