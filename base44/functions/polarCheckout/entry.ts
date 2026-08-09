import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Cloud Klepto Premium — one Polar product, two catalog prices (monthly / annual).
// Product/price ids are looked up by name each call (cheap, idempotent) rather than
// hardcoded, so this keeps working if the product is ever recreated in Polar.
const PRODUCT_NAME = 'Cloud Klepto Premium';
const MONTHLY_PRICE_CENTS = 499; // $4.99/mo
const ANNUAL_PRICE_CENTS = 2999; // $29.99/yr

async function polarApi(token, path, init = {}) {
  const res = await fetch(`https://api.polar.sh/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Polar API ${res.status}: ${text}`);
  }
  return res.status === 204 ? null : res.json();
}

async function getOrgId(token) {
  const orgs = await polarApi(token, '/organizations/');
  const org = orgs?.items?.[0];
  if (!org) throw new Error('No Polar organization found for this account');
  return org.id;
}

// Find-or-create the premium product with its monthly + annual recurring prices.
async function ensureProduct(token) {
  const orgId = await getOrgId(token);
  const existing = await polarApi(token, `/products/?organization_id=${orgId}&query=${encodeURIComponent(PRODUCT_NAME)}&is_archived=false`);
  const found = existing?.items?.find((p) => p.name === PRODUCT_NAME);
  if (found) {
    const monthly = found.prices?.find((p) => p.recurring_interval === 'month' && !p.is_archived);
    const annual = found.prices?.find((p) => p.recurring_interval === 'year' && !p.is_archived);
    if (monthly && annual) {
      return { productId: found.id, monthlyPriceId: monthly.id, annualPriceId: annual.id };
    }
  }

  const created = await polarApi(token, '/products/', {
    method: 'POST',
    body: JSON.stringify({
      organization_id: orgId,
      name: PRODUCT_NAME,
      description: 'Unlimited active loans, Google Sheets export, and priority reminders for Cloud Klepto.',
      recurring_interval: 'month',
      prices: [
        { amount_type: 'fixed', price_amount: MONTHLY_PRICE_CENTS, price_currency: 'usd', recurring_interval: 'month' },
        { amount_type: 'fixed', price_amount: ANNUAL_PRICE_CENTS, price_currency: 'usd', recurring_interval: 'year' },
      ],
    }),
  });
  const monthly = created.prices.find((p) => p.recurring_interval === 'month');
  const annual = created.prices.find((p) => p.recurring_interval === 'year');
  return { productId: created.id, monthlyPriceId: monthly.id, annualPriceId: annual.id };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'checkout';

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('polar');
    if (!accessToken) {
      return Response.json({ error: 'Polar is not connected yet' }, { status: 503 });
    }

    if (action === 'status') {
      return Response.json({ subscription_tier: user.subscription_tier || 'free' });
    }

    if (action === 'checkout') {
      const interval = body.interval === 'year' ? 'year' : 'month';
      const { monthlyPriceId, annualPriceId } = await ensureProduct(accessToken);
      const priceId = interval === 'year' ? annualPriceId : monthlyPriceId;

      const origin = req.headers.get('origin') || req.headers.get('referer') || '';
      const successUrl = origin ? `${origin.replace(/\/$/, '')}/profile?upgraded=1` : undefined;

      const checkout = await polarApi(accessToken, '/checkouts/', {
        method: 'POST',
        body: JSON.stringify({
          products: [priceId],
          customer_email: user.email,
          success_url: successUrl,
          metadata: { base44_user_email: user.email },
        }),
      });

      return Response.json({ url: checkout.url });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
