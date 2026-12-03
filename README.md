# Banking Transaction Management System with BankLang Compiler

A role-based banking system (administrator, teller, customer) with a built-in
compiler for **BankLang**, a small language for banking calculations. The
compiler runs lexing, parsing, semantic analysis, three-address code (TAC),
optimization and target code generation, and the web IDE shows every phase.

## Project structure

```
BankingTransactionSystem/
├── backend/     Express API, JWT auth, BankLang compiler, Jest tests
├── frontend/    React + Vite + Tailwind app, Monaco editor, Vitest tests
├── database/    Prisma schema (schema.prisma) and seed script (seed.js)
├── docs/        Project documentation
└── .env.example Example environment variables
```

## Requirements

- Node.js 18 or newer, and npm
- The database named in `DATABASE_URL` (see `database/schema.prisma` for the provider)
- Git Bash, or any terminal

## Setup

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env` (copy from the root `.env.example` and fill in the values):

| Variable         | Purpose                                               |
| ---------------- | ----------------------------------------------------- |
| `DATABASE_URL`   | Database connection string                            |
| `JWT_SECRET`     | Long random secret used to sign login tokens          |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1d`                      |
| `BCRYPT_ROUNDS`  | Password hashing cost, for example `10`               |
| `PORT`           | API port                                              |
| `NODE_ENV`       | `development` or `production`                         |
| `CLIENT_URL`     | Frontend address allowed by CORS: `http://localhost:5173` |

Create the database tables and demo data:

```bash
npm run db:migrate
npm run db:seed
```

Start the API:

```bash
npm run dev      # development, restarts on changes
npm start        # production
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend needs the backend running.

## Demo accounts

The login page has a dashed "dev box" with one-click buttons for the
**Administrator**, **Teller** and **Customer** demo accounts. The administrator
is `admin@bank.local`. The passwords come from `database/seed.js`.

## Scripts

| Where      | Command            | What it does                          |
| ---------- | ------------------ | ------------------------------------- |
| `backend`  | `npm run dev`      | Start API with nodemon                |
| `backend`  | `npm start`        | Start API                             |
| `backend`  | `npm test`         | Run Jest tests                        |
| `backend`  | `npm run db:migrate` | Apply database migrations           |
| `backend`  | `npm run db:seed`  | Load demo data                        |
| `backend`  | `npm run db:reset` | Wipe and recreate the database        |
| `backend`  | `npm run db:studio`| Open Prisma Studio                    |
| `frontend` | `npm run dev`      | Start Vite dev server                 |
| `frontend` | `npm test`         | Run Vitest tests (76 tests)           |
| `frontend` | `npm run build`    | Production build into `frontend/dist` |

## Roles

| Role          | Can do                                                                                  |
| ------------- | --------------------------------------------------------------------------------------- |
| Administrator | Dashboard, users, audit logs, suspend/activate accounts, all customers and transactions |
| Teller        | Register customers, open accounts, deposit and withdraw, receipts, transaction CSV      |
| Customer      | Own accounts and transactions, statement download                                       |

Pages a role may not use show "You do not have access to this page".

## The BankLang compiler

Open **Compiler** in the sidebar. Write or pick an example program and click
**Run**. Tabs show each phase:

1. Tokens (lexer)
2. Parse tree (parser)
3. Symbol table (semantic analysis)
4. Three-address code
5. Optimized code
6. Target code
7. Execution result

Errors appear with their line numbers. Run history is kept per user. The Monaco
editor is bundled locally, so it works without internet.

## Troubleshooting

- **"Server unreachable" badge:** the backend is not running, or `CLIENT_URL`
  in `backend/.env` is not `http://localhost:5173`.
- **Login says "Invalid email or password":** the browser may have autofilled
  another site's login. Use the demo buttons or an Incognito window.
- **`npm` says "Missing script":** you are not in the right folder. Run `pwd`
  and move into `backend/` or `frontend/`.
