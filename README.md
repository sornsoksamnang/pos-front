# POS front end

The cashier and back-office screens for [`pos_system`](../pos_system), the Spring Boot API.
Built with Next.js 16 (App Router) and Tailwind CSS 4.

| Screen | Who | What it does |
|---|---|---|
| Overview | everyone | today at a glance: takings, latest sales; admins also see the 7-day trend and low stock |
| Register | everyone | open a shift first; search, scan a barcode or IMEI, or filter by brand; add a customer; discount one item or the whole sale (above the limit an admin signs in); spend points; VAT; take cash in dollars and/or riel (change shown in both), card or QR, or split over two; hold a sale and continue it on any till; print an 80 mm receipt; keep selling for cash without a connection; admins can record a sale for an earlier time |
| Orders | everyone | orders from the online shop: call the customer, confirm, mark ready, ring up when they collect (cash $/riel, card, QR) or cancel with a reason; the tab shows how many are new |
| Sales | everyone | sales history by date (admins can filter by cashier) and reprinting receipts; admins refund, exchange or void, and download CSVs |
| Shifts | everyone | open the drawer with a count, close it with a dollar + riel count and see if it's over or short; put cash in or take it out with a reason; admins see every shift |
| Customers | everyone | find or add customers, see what they've bought and spent; admins edit them |
| Inventory | admin | stock, prices and barcodes; open a product for its stock history and stock per branch, receive or correct stock, turn on IMEI tracking and warranty, discontinue it, or export to CSV |
| Catalog | admin | brands (search, add, rename), their models, colours; add a product from any model |
| Reports | admin | revenue after refunds, VAT to pay, profit breakdown, daily trend, payment split, expenses and net profit, sales by staff, best sellers, low stock, CSV exports |
| Find an IMEI | everyone (user menu) | when a phone was sold, to whom, and if it is under warranty |
| Purchases, Promotions, Expenses | admin (user menu) | suppliers and orders received in parts; a percent off a product, a brand or everything for some days; money spent, optionally from the drawer |
| Stock count, Branches, Activity log | admin (user menu) | count the shelf and correct differences; branches and moving stock between them; who refunded, changed prices, stock, settings or staff |
| Staff, Store settings | admin (user menu) | staff accounts; store name, address and phone for receipts, VAT rate, riel exchange rate, the cashier discount limit, points |
| Change password | everyone | change your own password |

### Online shop (`/shop`, no sign-in)

Customers browse what's in stock (by brand or search, prices in dollars and riel), add up to 5 of each to a cart,
and reserve for pickup with their name and phone. They get an order code and a page that shows its progress
(placed, confirmed, ready, collected) and updates by itself. Nothing is paid online. Staff open it from the user
menu with "Open the online shop"; share `https://<your-site>/shop` with customers.

On phones and tablets the menu moves to a bar along the bottom, and the ticket opens as a sheet from the
"Review sale" bar.

## Khmer

The user menu switches between English and Khmer on that device. The menus, register, receipt and most labels are
translated in `lib/km.ts`; messages with numbers or names in them, and errors from the server, are still in English.
To translate more, add the English text to `lib/km.ts`: `Button`, `Text`, `Badge`, field labels, titles and table
heads look it up by themselves; elsewhere use `t("…")` from `lib/i18n.ts`.

## Selling without a connection

The register keeps a copy of the products and settings on the device (`lib/offline.ts`) and a copy of its own page
(`public/sw.js`). Without a connection it still takes plain cash sales, prints a slip without a number, and sends the
sales when the connection is back. Every sale carries its own id, so one sent twice is sold once. A sale the server
refuses, for example because the stock ran out, stays in the list at the top until someone sorts it out.

- Needs a production build (`npm run build && npm start`) over **https** (or localhost); browsers don't allow it on plain http.
- The device must have opened the register once while online, and the person must still be signed in.
- Waiting sales live only on that device, for up to 7 days: don't clear the browser's data before they are sent.
- Card, QR, points, exchanges and discounts above the limit need a connection.

## Run it

Start the API first (from `../pos_system`):

```bash
./gradlew bootRun --args='--spring.profiles.active=dev'
```

Then the front end:

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with the dev admin, `admin` / `admin12345`.

## How it talks to the API

The browser never calls Spring Boot directly. Requests go to `/api/*` on this app and
`next.config.ts` rewrites them to the API, so there is no CORS setup to maintain.
`proxy.ts` drops the browser's `Origin` header on those requests for the same reason.

| Variable | Default | |
|---|---|---|
| `POS_API_URL` | `http://localhost:8080` | where the API runs; read when the app starts (`next dev`) or is built (`next build`) |
| `NEXT_PUBLIC_STORE_NAME` | `POS` | printed at the top of receipts |

Copy `.env.example` to `.env.local` to change them.

Sign-in uses the API's JWT: the token is kept in `localStorage` and sent as
`Authorization: Bearer …`. A `401` from any request signs the user out, and so does the
token's expiry time. The app also asks `/auth/me` who is signed in when it opens and when the
tab comes back into view, so a changed role or a disabled account takes effect without a new sign-in.

## Code layout

```
app/(pos)/<screen>/page.tsx   route, metadata
app/(pos)/<screen>/*.tsx      the screen itself (client components)
components/                   app shell, sign-in, dialogs, buttons, receipt
lib/api.ts                    `api.get/post/put/delete/save`: token, errors, 401 handling
lib/endpoints.ts              one typed function per API endpoint
lib/use-submit.ts             `useAction` and `useSubmit`: busy, error and toast for a form or button
lib/types.ts                  response shapes, matching the Java DTOs
```

## Shared components

Screens are built from `components/ui`; import from `@/components/ui`. Colours are defined once, in `app/globals.css`,
and used through a **tone** that says what they mean: `go` (good, done), `warn` (needs attention), `stop` (a problem),
`neutral`.

| Component | Use it for |
|---|---|
| `Text` | coloured text: `<Text tone="stop" size="sm" weight="semibold">Sold out</Text>`; also `soft` and `muted` tones, and `as="span"` inside a line |
| `Badge` | a status pill: `<Badge tone="go">Paid</Badge>` |
| `Notice`, `ErrorNote` | a message in a coloured box; `ErrorNote` shows nothing while there is no error |
| `Button`, `ButtonLink`, `TextLink` | an action; a page link that looks like a button; a link in text |
| `Page`, `PageHeader`, `Card`, `StatCard` | the frame of a staff screen, its title, a panel, one headline figure |
| `Stat`, `DetailList` | a small figure in a grey box; label and value rows, in popups and side sheets |
| `Table`, `EmptyRow`, `Pager` | lists |
| `Field`, `SelectField`, `Input`, `QuantityStepper` | forms and quantities |
| `SearchField`, `Checkbox`, `Choice` | a search box; a tick box with its label; pick one of a few options in view |
| `FormActions`, `TextButton` | the Cancel and submit buttons of a form; a quiet action that reads as text |
| `Dialog`, `Loading`, `Spinner` | popups, side sheets and waiting |
