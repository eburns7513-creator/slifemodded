# Mobile App API Documentation

## Authentication

All endpoints require an API key passed in the `x-api-key` header.

```
x-api-key: <MOBILE_APP_API_KEY>
```

---

## GET /api/mobile/screen-time-rewards/:childUserId

Retrieves all unredeemed screen time rewards for a child account.

### Request

```http
GET /api/mobile/screen-time-rewards/abc123-child-user-id HTTP/1.1
Host: your-domain.replit.app
x-api-key: your-mobile-app-api-key
```

### Response (Success - 200)

```json
{
  "childUserId": "abc123-child-user-id",
  "unredeemedCount": 2,
  "rewards": [
    {
      "purchaseId": "purchase-uuid-1",
      "itemId": "item-uuid-1",
      "itemName": "30 Minutes Screen Time",
      "screenTimeMinutes": 30,
      "icon": "timer",
      "purchasedAt": "2026-01-04T20:30:00.000Z"
    },
    {
      "purchaseId": "purchase-uuid-2",
      "itemId": "item-uuid-2",
      "itemName": "60 Minutes Screen Time",
      "screenTimeMinutes": 60,
      "icon": "timer",
      "purchasedAt": "2026-01-03T15:45:00.000Z"
    }
  ]
}
```

### Response (No unredeemed rewards - 200)

```json
{
  "childUserId": "abc123-child-user-id",
  "unredeemedCount": 0,
  "rewards": []
}
```

### Response (Invalid API Key - 401)

```json
{
  "error": "Invalid API key"
}
```

### Response (Server Error - 500)

```json
{
  "error": "Failed to fetch screen time rewards"
}
```

---

## POST /api/mobile/redeem-screen-time

Redeems a screen time reward when the child uses it from the mobile app. Sends a notification to the parent.

### Request

```http
POST /api/mobile/redeem-screen-time HTTP/1.1
Host: your-domain.replit.app
Content-Type: application/json
x-api-key: your-mobile-app-api-key

{
  "purchaseId": "purchase-uuid-1",
  "childUserId": "abc123-child-user-id"
}
```

### Response (Success - 200)

```json
{
  "success": true,
  "redemptionId": "redemption-uuid-1",
  "redeemedAt": "2026-01-04T21:00:00.000Z",
  "itemName": "30 Minutes Screen Time",
  "screenTimeMinutes": 30
}
```

### Response (Invalid API Key - 401)

```json
{
  "error": "Invalid API key"
}
```

### Response (Missing Parameters - 400)

```json
{
  "error": "purchaseId and childUserId are required"
}
```

### Response (Purchase Not Found - 404)

```json
{
  "error": "Purchase not found for this child"
}
```

### Response (Not a Screen Time Reward - 400)

```json
{
  "error": "This purchase is not a screen time reward"
}
```

### Response (Already Redeemed - 400)

```json
{
  "error": "This reward has already been redeemed"
}
```

### Response (Server Error - 500)

```json
{
  "error": "Failed to redeem screen time reward"
}
```

---

## Notes

- The `icon` field returns `"timer"` for default screen time rewards, or a URL path for custom uploaded images.
- When a reward is redeemed via the mobile app, the parent receives a notification indicating the child used the reward from the mobile app.
- Each purchase can only be redeemed once.
