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

Auth (Google OAuth via Auth.js)
- Create a Google OAuth 2.0 Client ID (Web) in Google Cloud Console.
- Add authorized redirect URI: `http://localhost:3000/api/auth/callback/google` (and your production URL later).
- Set environment variables in `.env.local`:

```dotenv
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=generate-a-strong-secret
# Optional: restrict sign-ins to your workspace domain
ALLOWED_GOOGLE_DOMAIN=flame.edu.in
```

Restart the dev server after setting environment variables.
