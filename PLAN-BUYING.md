# Buying and selling plan

Goal: a buyer can pay for a pair in the app, the seller can ship it, and both can see what happens next. Payments use Stripe test mode, so no real money moves.

Status on 2026-12-16: waiting for Patrick's approval. Nothing here is built.

Left out on purpose: paying sellers real money, chat, reviews, live courier prices and tracking.

## The main decision: who knows if a pair can be bought?

- A. The listing does. It gets new states (`reserved`, `sold`), and orders are stored separately. Every step must update both, and a missed update sells a pair twice or locks it forever.
- **B. The orders do. Chosen.** A pair is taken when it has a live order, and the database refuses a second live order for the same pair. The listing only stores what the seller wants: on sale or not.

Tested on a scratch database: of 30 buyers asking for one pair at the same moment, exactly 1 got it. In 40 rounds of two buyers with the same two pairs in opposite order, there were no deadlocks and no split carts.

**One order is one pair.** Every pair is unique, so an order never needs a quantity or a list of items. Buying three pairs is one payment and three orders. Shipping, cancelling, refunding and reporting a problem then always mean one pair.

## Order states

```
held ──paid──> paid ──ship──> shipped ──buyer confirms, or 14 days──> received
  │              │               │                                       │
  └─> released   └─> cancelled   └──────────> refunded <─────────────────┘
      (not paid)     (refunded)               (after a problem report)
```

- Live: `held`, `paid`, `shipped`, `received`. Only one live order per pair.
- Over: `released`, `cancelled`, `refunded`.

| Who | Can do | When |
|---|---|---|
| Buyer | Cancel, with a full refund | Before it ships |
| Buyer | Confirm it arrived | After it ships |
| Buyer | Report a problem | After it ships, until 3 days after it's received |
| Seller | Mark as shipped, with courier and tracking number | When paid |
| Seller | Cancel, with a full refund. The pair goes off sale | Before it ships |
| Seller | Accept a problem report (refund) or disagree, with a reason | After a report |

If the seller disagrees, the person running SneakerX decides, with `pnpm order:refund <order>`. There is no admin page.

## Checkout, step by step

1. The cart is in the browser and holds only pair ids. The cart page asks the server for today's prices and which pairs are gone.
2. The buyer signs in and enters name, phone and address. Shipping is a flat ฿100 per pair.
3. The server checks the prices again. If the total isn't what the buyer saw, it stops and shows the new one.
4. The server holds every pair at once, or none. It then opens a Stripe payment page that closes after 31 minutes. Stripe's minimum is 30.
5. The buyer pays on Stripe's page. Card details never reach our server.
6. `settleCheckout` asks Stripe whether the payment went through, then marks the orders paid.
7. If the buyer backs out or time runs out, the pairs are released.

`settleCheckout` is the only code that turns a payment into orders. Stripe's message, the "thank you" page and the next buyer who wants a pair whose hold ran out all call it. It is safe to call many times, because Stripe can repeat messages and send them out of order. It also means no timer is needed to release pairs.

If money arrives for an order that was already released, it is refunded automatically.

## Data

```sql
-- 007-orders.sql
checkouts (id, buyer_id, stripe_session unique, payment_intent, total_thb,
           name, phone, address, expires_at, created_at)
orders    (id, checkout_id, listing_id, buyer_id, seller_id,
           title, size_us, condition, price_thb, shipping_thb,  -- copied, so later edits can't change a sale
           status, courier, tracking,
           refund_id, refund_status,                            -- null | pending | done | failed
           paid_at, shipped_at, received_at, ended_at)
create unique index one_live_order on orders (listing_id)
  where status in ('held', 'paid', 'shipped', 'received');
-- listings.status: 'active' | 'sold' becomes 'active' | 'off'

-- 008-problems.sql
problems  (order_id primary key, reason, photo, seller_reply, status, created_at)
-- 009-saved.sql
saved     (user_id, listing_id, primary key (user_id, listing_id))
-- 010-password-resets.sql
password_resets (token_hash primary key, user_id, expires_at)
```

## Code shape

```ts
// src/lib/stripe.ts: the only file that knows Stripe. Refuses to start with a live key.
openPayment(checkout): Promise<{ sessionId: string; url: string }>;
readPayment(sessionId): Promise<{ state: "open" | "expired" } | { state: "paid"; paymentIntent: string; totalThb: number }>;
closePayment(sessionId): Promise<void>;
refund(orderId, paymentIntent, amountThb): Promise<{ id: string; status: "pending" | "done" | "failed" }>;
readEvent(rawBody, signature): StripeEvent | null;        // null: not really from Stripe

// src/lib/checkout.ts: owns checkouts, and holding or releasing pairs
startCheckout(buyerId, listingIds, address, totalSeen):
  Promise<{ ok: true; url: string } | { ok: false; reason: "gone" | "price_changed" | "own_pair" | "payment_down" }>;
settleCheckout(sessionId): Promise<"paid" | "open" | "released">;

// src/lib/orders.ts: owns every change after payment
type Action = { do: "ship"; courier: string; tracking: string } | { do: "cancel" } | { do: "confirm" }
            | { do: "report"; reason: string } | { do: "accept_report" } | { do: "reject_report"; reply: string };
act(orderId, userId, action): Promise<{ ok: true } | { ok: false; error: string }>;
allowedActions(order, userId): Action["do"][];             // the page and act() use the same rules

// src/lib/cart.ts (browser): pair ids in localStorage, shared between tabs
```

## Changes to what exists

| Now | Change | Why |
|---|---|---|
| "Mark as sold" | Becomes "Take off sale" | Sold now means paid for |
| Delete a listing | Refused once it has an order. It can be taken off sale | The buyer still needs to see what they bought |
| Off-sale and delete buttons | Refused while the pair has a live order | Someone may be paying right now |
| Sign-in only returns to `/sell` or `/my` | Also returns to the cart, or the pair you were saving | Buyers sign in halfway through |
| "Contact seller" is the main button | "Add to cart" is. Contact becomes a small link | Buying is now the point of the page |
| Lowest price ฿1 | ฿10 | Stripe's minimum |
| Lists show every active pair | Pairs with a live order are hidden. Old links say "On hold" or "Sold" | |

## Pages

- `/cart`: opened from a white cart icon in the header, next to **+**
- `/checkout`: address, summary, then Stripe
- `/orders/[id]`: one page for buyer and seller, with a progress line and only the buttons that person can use
- `/my`: tabs for **Buying**, **Sales**, **Listings** and **Saved**. Sales shows a count of pairs to ship

## Phases

Each phase ends with a check and a commit. Don't start the next one until it passes.

### B0. Live photos
Finish the storage settings from README, "Put it online". Check: photos load on the live site.

### B1. Cart
Cart icon, cart page, "Add to cart". Check: survives a reload, shows changed prices and gone pairs, refuses your own pair.

### B2. Checkout, holding and payment
Tables, `stripe.ts`, `checkout.ts`, Stripe's messages, and a small fake Stripe in Docker for automated tests. Check:
- two browsers buy the same pair at once, and only one gets a payment page
- repeated and out-of-order messages change nothing
- closing the tab right after paying still creates the orders
- a declined card, backing out and running out of time all release the pair
- a fake message without Stripe's signature is refused
- one full purchase with real Stripe test mode

### B3. Orders and sales
Order page, account tabs, ship, confirm. Check: two accounts take a pair from paid to received. A third account can't open the order. The seller sees the address only after payment.

**After B3 the loop is closed and can be demoed.**

### B4. Cancel and refund
Check: refunding one pair from a three-pair payment returns only that pair's price and shipping. Pressing twice refunds once. A failed refund shows as failed and can be retried.

### B5. Edit a listing
Price, size, description and extra wear. Photos and what the AI found stay fixed, because the check belongs to those exact photos. Check: can't edit a pair with a live order, and past orders keep their old price.

### B6. Report a problem
Reason and one photo. The seller accepts or disagrees. Check: both outcomes, and the 3-day limit.

### B7. Saved pairs
A heart on cards and the pair page. Check: same list on phone and computer. Pairs that are gone say so.

### B8. Password reset
A link that works once and lasts 30 minutes. It signs out other devices. The page gives the same answer whether or not the email has an account. A fake mailbox in Docker for tests. Check: old, used and made-up links are refused.

## Settings to add

| Setting | Value |
|---|---|
| `STRIPE_SECRET_KEY` | Starts with `sk_test_`. The app refuses a live key |
| `STRIPE_WEBHOOK_SECRET` | Starts with `whsec_`. Made when we tell Stripe the live site's address |

The publishable key isn't needed, because payment happens on Stripe's own page.

## Risks

- PromptPay only works if the Stripe account is registered in Thailand. Otherwise buyers pay by test card. The code is the same.
- Password reset needs a way to send email. Email services usually want a domain you own, and `vercel.app` addresses don't count.
- Email addresses aren't verified at sign-up, so a mistyped one can't be recovered.

## Stripe facts (checked in Stripe's docs, 2026-12-16)

- A payment page can stay open from 30 minutes to 24 hours, and can be closed early while it is open.
- Messages can arrive twice or out of order. In test mode, failed ones are retried three times over a few hours.
- The "thank you" page alone isn't enough to confirm a payment. Stripe requires handling the message too.
- One payment can be refunded in several parts. A refund can still fail later.
- The smallest payment is ฿10.
