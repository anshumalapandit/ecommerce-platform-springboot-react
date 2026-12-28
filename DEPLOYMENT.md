# E-Shop deployment and verification

Live demo: https://anshu-ecommerce.vercel.app
Backend: https://anshu-ecommerce-api.onrender.com

This is a portfolio/test deployment, not a live-money storefront. Keep Stripe test keys in the existing Render and Vercel environment variables. Never commit API keys, database credentials, or the admin password.

## Changes in the polish release
- Customer order history uses the authenticated customer's own orders via GET /api/users/orders. It is read-only. Admin and seller management have distinct routes and APIs, and seller product/order modifications enforce ownership on the server. Orders containing products from several sellers are editable only by admin because the current schema has one order-level status.
- Sign-out clears the server cookie and browser state. Session verification prevents old roles from being used on reload. The bootstrap admin has only ADMIN, rather than unnecessary user/seller roles.
- The dashboard accepts JPEG, PNG, WebP and AVIF up to 20 MB; it converts photos to JPEG and resizes the longest side to at most 1200 px. Uploaded JPEG/PNG images are independently validated, resized, and stored in a dedicated PostgreSQL table with bounded size. The existing /images/ URLs remain valid. This avoids Render's ephemeral filesystem without another paid service/account for a small catalog; object storage is preferable for a large catalog. Existing files baked into the Docker image still work. Earlier uploaded images lost by Render cannot be recovered from its disk; re-upload those images once using the admin/seller upload action. Missing images have a placeholder.
- Product creation accepts an optional image, cart feedback and quantity handling are consistent, and email validation accepts common dotted/plus addresses and domain suffixes.
- Checkout uses Stripe test cards; amount and currency come from the server cart, the payment intent is tied to the buyer/cart/address, confirmation verifies Stripe's result, and repeated confirmation of an existing payment returns its order. The UI displays success only after the backend confirms.
- The checkout footer no longer covers the payment form, and order amounts are displayed in USD to match the existing Stripe payment currency.

## Verify before pushing
From the repository root on Windows CMD:

    mvnw.cmd -Dtest=AuthServiceRoleTests,BootstrapRoleIntegrationTests,OrderAccessTests,ProductOwnershipTests,PaymentVerificationTests,OrderAuthorizationIntegrationTests test
    cd frontend
    npm ci
    node --test tests/order-state.test.mjs
    npm run build
    cd ..

The selected Spring tests use mocks or an isolated H2 in-memory database, not the Neon database. No live Stripe request is made in those tests.

After the tests pass, commit and push the patch to main. Both Render and Vercel should redeploy automatically. Wait for the latest deployment on each service. Do not reset or delete the Neon database. Hibernate's existing update configuration creates the image table.

## Post-deployment smoke test (test data only)
1. Sign out and sign in again; check the new admin/seller/customer routes.
2. Admin can create categories, sellers, and products. Seller can create and update their own product only. A customer cannot enter management routes.
3. Re-upload the missing catalog photos, including the previously uploaded mascara and headphones images, and test after Render restarts or idles. Use images you own or have permission to use.
4. Sign up with a dotted email; add a product to cart, increase quantity once, remove and re-add. Add an address belonging to that account.
5. Complete a Stripe sandbox card payment with the published test card, not a real card. Verify order confirmation and customer My Orders immediately, after refresh, and after logging out/in.
6. Verify admin sees the order, the relevant seller sees their order items, and another seller does not. Check cross-account permissions using test accounts only. Check small viewport checkout scrolling and the Pay button.
7. Check the Stripe sandbox payment status and product stock. No real money should be charged.

Render's free instance may still be slow to wake after inactivity. The release improves the demo but is not a claim of production readiness: production commerce needs further testing, durable webhook processing, inventory concurrency handling, and operational monitoring.
