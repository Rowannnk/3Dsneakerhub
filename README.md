# SneakerX

A marketplace for used sneakers. By default everything runs on your own computer and costs nothing.

## Run it

You need Docker Desktop, Node 22 and pnpm.

```sh
pnpm install
pnpm db:up   # starts Postgres and the fake 3D service in Docker, and updates the database
pnpm seed    # adds sample listings and a demo seller
pnpm dev     # http://localhost:3000
```

`pnpm db:down` stops the database and keeps its data. `pnpm db:reset` deletes all listings and accounts, then starts empty.

## What is real and what is faked

| Part | Now |
|---|---|
| Accounts, listings, wear, search | Real, stored in Postgres |
| Photos | Real, stored in `data/uploads` |
| AI condition check | Faked by default: always the same sample answer (`fake/fal.mjs`) |
| 3D preview | Faked by default: a small local service returns the same sample shoe for every pair (`fake/fal.mjs`) |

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

## Try-on from a phone

`pnpm phone` builds the app and prints an https address for phones on the same Wi-Fi. The phone warns about the certificate because it's homemade. Continue past the warning, then open a sneaker with a 3D preview and choose "Try on your feet".

Foot tracking runs on the phone. No video is sent anywhere.

## Credits

`public/try-on` holds [WebAR.rocks.hand](https://github.com/WebAR-rocks/WebAR.rocks.hand) (MIT, see the licence file there) and three.js r131 (MIT).


`public/samples/shoe.glb` is [Materials Variants Shoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe) from Khronos glTF Sample Assets, licensed CC BY 4.0. The photos in `seed/` are renders of it.
