# Show E-Stock as a demo

The demo runs on your own computer and costs nothing. It fills an example shop with 3 locations,
13 products and a month of purchases and sales. All of it is invented, and your own companies do not
change.

## Prepare

1. Start the app, as in the [README](../README.md#start-the-app).
2. Open a second PowerShell window in the same folder, and run:

   ```powershell
   pnpm demo
   ```

3. Open http://localhost:5173 and sign in with one of these accounts. The password for all three is
   `umurava-demo`.

| Account              | Role     | What this person sees                               |
| -------------------- | -------- | --------------------------------------------------- |
| `owner@demo.test`    | Owner    | Everything, with costs, reports, users and activity |
| `manager@demo.test`  | Manager  | The work in all three locations                     |
| `employee@demo.test` | Employee | Only Kimironko Shop, without purchase prices        |

To show two people at once, open a private browser window for the second one.

## Show it in ten minutes

1. **Owner, Dashboard.** See the value of the stock, and the three products that need attention.
2. **Employee, New sale.** Add _Milk powder 400 g_ and try to sell 20. The app refuses, because the
   shop has only 7. Change it to 2, and confirm the sale.
3. **Owner, Stock.** Milk powder went down from 7 to 5 by itself.
4. **Owner, Transfers.** Open TR-3, which the Employee asked for. Approve it, and send the goods.
5. **Employee, Transfers.** Open TR-3 and receive the goods.
6. **Owner, Sales.** Open the cancelled sale. The mistake and its correction both stay visible.
7. **Owner, Reports.** Open the sales report. Under _From_, choose a day one month ago, and show the
   totals for each product. Print it, or open it in Excel.
8. **Owner, Activity.** See who did each of these steps.

Then ask what is missing for their business, and write down the answers. The table at the end of
[these steps](pilot-checklist.md#tell-us) helps with that.

## Good to know

- Run `pnpm demo` again for a new, clean shop. It is named _Umurava General Store 2_, and so on. The
  old one stays, because stock history is never deleted.
- The dates of the purchases and sales go back a month. The stock movements and the activity show
  the moment when you ran the command.
- Only this computer can open the demo. To show it to someone far away, share your screen.
- Do not use these accounts for a real business, because everyone can read their password here.
