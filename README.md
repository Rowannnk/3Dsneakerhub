# SneakerX

A marketplace for used sneakers. By default everything runs on your own computer and costs nothing.

## Run it

You need Docker Desktop, Node 22 and pnpm.

```sh
pnpm install
pnpm db:up   # starts Postgres, file storage and the fake services in Docker, and updates the database
pnpm seed    # adds sample listings and a demo seller
pnpm dev     # http://localhost:3000
```

`pnpm db:down` stops the database and keeps its data. `pnpm db:reset` deletes all listings, accounts and photos, then starts empty.

## What is real and what is faked

| Part | Now |
|---|---|
| Accounts, listings, wear, search | Real, stored in Postgres |
| Photos and 3D models | Real, stored in a private bucket in Docker (RustFS, which works like Amazon S3) |
| Cart, orders, shipping, refunds, saved pairs | Real, stored in Postgres. The cart is kept in the browser |
| Card payments | Faked by a local payment page (`fake/stripe.mjs`). With a Stripe test key, it's Stripe's own page. No real money either way |
| Email | Caught by a fake mailbox. Read it at http://localhost:5440 |
| Paying sellers, courier tracking | Not built. The seller types in a tracking number |
| AI condition check | Faked by default: always the same sample answer (`fake/fal.mjs`) |
| 3D preview | Faked by default: a small local service returns the same sample shoe for every pair (`fake/fal.mjs`) |

## Payments

Put your Stripe **test** key in `.env.local` as `STRIPE_SECRET_KEY` to use Stripe's own payment page. Without it, the fake page is used. The app refuses a live key, so it can't take real money. Pay with card `4242 4242 4242 4242`, any future date and any CVC.

Set `KEEP_STOCK=1` while testing. Paid pairs then stay on sale, so you can buy the same pair again without listing and scanning it again. The order itself is normal. A pair is still on hold while someone is on the payment page. Without the flag, a paid pair is sold.

If a seller disagrees with a problem report, you decide. `pnpm order:refund <order id>` refunds the buyer, and `pnpm online:refund <order id>` does it on the live site. The order id is at the end of the order page's address. To side with the seller, do nothing.

`PLAN-BUYING.md` explains how buying works.

## Real 3D models

Each real model costs $0.30 of [fal.ai](https://fal.ai) credit. Put these lines in `.env.local`:

```sh
FAL_KEY=your-key
FAL_LIVE=1       # without this, the fake service is used
AI_BUDGET_USD=4  # total the app may ever spend, 4 if left out
```

Each person can request 3 models a day. Failed jobs count, because fal may have charged for them.

## AI condition check

With `FAL_LIVE=1`, the sell form's "Check my photos" sends the four photos to `google/gemini-3.8-flash` through fal. It costs 1 to 3 cents a pair, and each person gets 10 checks a day. Set `CONDITION_MODEL` to try another model. Without `FAL_LIVE=1` the answer is a fixed sample.

The check has only been tried on one worn shoe and one clean one, so its accuracy isn't known.

## Shoe cut-outs

When a pair is published, the app cuts the shoe out of its right photo for the cards. It runs inside the app and costs nothing. The photos on the pair's page stay untouched. `models/shoe-cutout.onnx` is "silueta", a smaller U²-Net (Apache 2.0), from [rembg](https://github.com/danielgatis/rembg).

## Put it online

The app runs on Vercel. Neon holds both the database and the files. The code is the same as on your computer, and only the settings change.

1. In Neon, make a project in **AWS US East 2 (Ohio)**. The app runs next to it, in Cleveland (`cle1` in `vercel.json`). If your project is somewhere else, change `cle1` to the closest Vercel region, or every page gets slower.
2. Put the settings below in a file called `.env.neon`. Git and Vercel ignore this file, and Next.js doesn't read it, so your local app keeps using Docker.
3. Run `pnpm online:setup`. It makes the tables and the private file bucket. Later changes to the tables in `db/` are applied by each Vercel deploy.
4. Run `pnpm online:seed` if you want the demo seller and sample listings online.
5. Add the same settings to the Vercel project, except `DEMO_PASSWORD`. Then deploy.

| Setting | Value |
|---|---|
| `DATABASE_URL` | Neon, Connect, the **pooled** connection string |
| `AWS_ENDPOINT_URL_S3` | Neon, Connect, Storage tab |
| `AWS_REGION` | Same place. `us-east-2` for Ohio |
| `AWS_ACCESS_KEY_ID` | Same place |
| `AWS_SECRET_ACCESS_KEY` | Same place, after "Reveal credential" |
| `FAL_KEY` | Your fal.ai key |
| `FAL_LIVE` | `1`. Without it, AI checks and 3D previews are unavailable online |
| `AI_BUDGET_USD` | The most the site may spend on AI in total, for example `3` |
| `STRIPE_SECRET_KEY` | Your Stripe test key, `sk_test_...`. Without it, nobody can check out online |
| `KEEP_STOCK` | Optional. `1` keeps paid pairs on sale, for testing |
| `SMTP_URL` | Optional. Without it, "Forgot your password?" is hidden online. For Gmail, make an [app password](https://myaccount.google.com/apppasswords) and use `smtps://you%40gmail.com:app-password@smtp.gmail.com` |
| `DEMO_PASSWORD` | A private password for the demo seller. Only `pnpm online:seed` needs it |

The `AWS_` names are the standard ones for this kind of storage. You don't need an Amazon account.

In Stripe, under Developers, Webhooks (test mode), add `https://your-site/api/stripe` with the events `checkout.session.completed`, `checkout.session.expired`, `refund.updated` and `refund.failed`. This confirms an order even when the buyer closes the tab right after paying.

If a database or storage setting is missing, the Vercel build and the `online:` commands stop and name it.

## Try-on from a phone

`pnpm phone` builds the app and prints an https address for phones on the same Wi-Fi. The phone warns about the certificate because it's homemade. Continue past the warning, then open a sneaker with a 3D preview and choose "Try on your feet".

Foot tracking runs on the phone. No video is sent anywhere.

## Credits

`public/try-on/v1` holds [WebAR.rocks.hand](https://github.com/WebAR-rocks/WebAR.rocks.hand) (MIT, see the licence file there) and three.js r131 (MIT). Browsers keep these files for a year, so rename the folder when you change one.


`public/samples/shoe.glb` is [Materials Variants Shoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe) from Khronos glTF Sample Assets, licensed CC BY 4.0. This copy was changed: it keeps one of the three colours, with smaller textures. The photos in `seed/` are renders of the original.

Brand logos are from [Simple Icons](https://simpleicons.org) (CC0). They belong to their owners and only label the brands.
