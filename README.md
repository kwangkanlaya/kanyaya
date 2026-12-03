This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
to the Vercel project under **Settings → Environment Variables** for each
environment you deploy, then redeploy. Use values from the same Supabase project.
For local development, define them in the project-root `.env.local` file.
Never put the Supabase service-role key in the browser.

New accounts use a username and password. Supabase Auth does not natively
support username/password, so the app maps each normalized username to a
non-deliverable internal email address and lets Supabase handle password
verification. In the Supabase Dashboard, enable the Email provider and turn
off email confirmation (**Authentication → Providers → Email → Confirm email**)
so signup can create a session without sending mail. These accounts have no
email address for password recovery. Usernames are 3-32 letters, numbers,
periods, underscores, or hyphens; they may start with a letter or number.

Existing email/password accounts can still sign in using the **อีเมลเดิม**
option, and existing phone accounts can use the phone OTP option.

Run `supabase/migrations/20261203104500_places_and_favorites.sql` in the
Supabase SQL Editor to create and seed the `places` and `favorites` tables with
row-level security enabled. Add the local and deployed `/auth/callback` URLs to
Supabase Auth's allowed redirect URLs only if email confirmation is enabled for
existing email-based accounts.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
