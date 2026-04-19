# Auth Testing Playbook (MediVue)

Note: This is a React Native / Expo mobile app. Auth uses **JWT Bearer tokens in Authorization header**
(stored in AsyncStorage on the client). We do NOT rely on httpOnly cookies for the mobile client.

## Step 1: MongoDB Verification
```
mongosh
use test_database
db.users.find().pretty()
```
Verify:
- bcrypt hash starts with `$2b$`
- Unique index on `users.email`

## Step 2: API Testing (curl)
Register:
```
curl -X POST http://localhost:8001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@medivue.com","password":"test1234","name":"Test User"}'
```
Response must include `access_token` and user object.

Login:
```
curl -X POST http://localhost:8001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@medivue.com","password":"test1234"}'
```

Me:
```
curl http://localhost:8001/api/auth/me -H "Authorization: Bearer <token>"
```

## Error rendering
Always coerce `detail` (which can be string or array of validation errors) into a string
before rendering on the UI to prevent React crashes.
