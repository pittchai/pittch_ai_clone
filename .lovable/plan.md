

# Fix: Redirect Loop Between SubscriptionGuard and Subscribe Page

## Root Cause

The `SubscriptionProvider` fetches subscription data **once on mount** and never refreshes it during route changes. This creates an infinite loop:

```text
/brands (SubscriptionGuard)          /subscribe (Subscribe.tsx)
   |                                      |
   | stale context = non-active           |
   |------- navigate("/subscribe") ------>|
   |                                      | calls check-subscription
   |                                      | Stripe confirms active
   |                                      | updates DB
   |<------ navigate("/brands") ----------|
   |                                      |
   | context STILL stale = non-active     |
   |------- navigate("/subscribe") ------>|
   |                                      |
   (loop forever)
```

## Fix

Two changes to break the loop:

### 1. `src/pages/Subscribe.tsx` -- Call `refetch()` before redirecting to /brands

At line 77-79, the Stripe verification confirms active and redirects. Add `await refetch()` first so the SubscriptionContext has fresh data before SubscriptionGuard runs:

```typescript
// Before
if (data?.subscribed === true) {
  navigate("/brands", { replace: true });
  return;
}

// After
if (data?.subscribed === true) {
  await refetch();  // Update context BEFORE navigating
  navigate("/brands", { replace: true });
  return;
}
```

Same change at line 94-98 (the `hasActiveAccess` redirect) -- this one already has fresh context so is less critical, but it's good practice.

### 2. `src/components/SubscriptionGuard.tsx` -- Add loop protection

Add a ref-based guard to prevent the redirect from firing more than once. If the redirect has already been attempted, show a recovery option instead of spinning forever:

- Track redirect attempts with a `useRef` counter
- If `navigate("/subscribe")` has been called more than 2 times, force a full page reload to `/subscribe` using `window.location.href` (breaks out of stale React state)
- This ensures users are never stuck on "Redirecting..." indefinitely

### Result
- `Subscribe.tsx` refreshes the context before sending users back, so SubscriptionGuard sees the correct status
- SubscriptionGuard has a safety valve: if somehow the loop still occurs (e.g., network issues), it breaks out after 2 attempts with a hard navigation
