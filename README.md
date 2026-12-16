# SneakerX

A marketplace for used sneakers. Everything runs on your own computer, with no outside accounts or keys.

## Run it

You need Docker Desktop, Node 22 and pnpm.

```sh
pnpm install
pnpm db:up   # starts Postgres in Docker on port 5435
pnpm seed    # adds sample listings and a demo seller
pnpm dev     # http://localhost:3000
```

`pnpm db:down` stops the database and keeps its data. `pnpm db:reset` deletes all listings and accounts, then starts empty.

## What is real and what is faked

| Part | Now |
|---|---|
| Accounts, listings, wear, search | Real, stored in Postgres |
| Photos | Real, stored in `data/uploads` |
| 3D preview | Faked: every pair gets the same sample shoe (`src/lib/model-3d.ts`) |

## Credits

`public/samples/shoe.glb` is [Materials Variants Shoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe) from Khronos glTF Sample Assets, licensed CC BY 4.0. The photos in `seed/` are renders of it.
