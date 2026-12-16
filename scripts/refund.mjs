// pnpm order:refund <order id>
// For the person running SneakerX: refunds a buyer after the seller disagreed with their problem report.
import postgres from "postgres";
import { databaseUrl } from "../src/lib/config.ts";
import { sendRefund } from "../src/lib/refunds.ts";

const id = process.argv[2];
if (!id) throw new Error("Give the order id. It's at the end of the order page's address.");
const sql = postgres(databaseUrl);
await sql`
  update orders o set status = 'refunded', ended_at = now(), refund_status = 'pending'
  where id = ${id} and status in ('shipped', 'received') and exists (select 1 from problems p where p.order_id = o.id and p.status = 'rejected')`;
await sql`update listings set status = 'off' where id = (select listing_id from orders where id = ${id} and status = 'refunded')`;
await sendRefund(sql, id);
const [order] = await sql`select status, refund_status from orders where id = ${id}`;
console.log(order.refund_status ? `Order is ${order.status}, refund is ${order.refund_status}.` : "Nothing changed. The seller must have disagreed with a report first.");
await sql.end();
