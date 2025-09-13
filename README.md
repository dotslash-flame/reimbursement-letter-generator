Reimbursement Letter Generator for FLAME University clubs.

Features
- Form to enter events and purchased items, people to be reimbursed, and upload bill/screenshot images.
- Generates a `.docx` letter saved to `letters/` on the server.
- Uses environment variables for Treasurer and Club details.
- Dark/light theme toggle with `next-themes` and shadcn-like UI.

Getting Started
1) Copy `.env.example` to `.env.local` and fill the values.
2) Install deps:

```powershell
pnpm install
```

3) Run the dev server:

```powershell
pnpm dev
```

4) Open `http://localhost:3000` and fill the form. Click "Generate Letter". The server saves the DOCX under `letters/` and returns the relative path.

Notes
- Only the server saves to disk; no files are returned to the browser by default.
- The API expects multipart form-data with fields: `dateOfSubmission`, `events` (JSON), `people` (JSON), `totalAmount` (number), and optional `images` files.
