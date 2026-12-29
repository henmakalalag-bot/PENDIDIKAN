# Security Specification — HM Creatife Studio Payment & Access Control

## 1. Data Invariants
1. **Default Deny**: Seluruh dokumen yang tidak memiliki aturan eksplisit ditolak secara default (`allow read, write: if false;`).
2. **Owner Identity**: Hanya pengguna Google terverifikasi dengan `email == 'henmakalalag@gmail.com' && email_verified == true` atau memiliki dokumen di `/admins/{uid}` yang memiliki hak owner/admin.
3. **Self-Registration Integrity**: Dokumen `/users/{userId}` hanya bisa dibuat oleh pemiliknya sendiri (`uid == request.auth.uid == userId`), dengan `commandsUsed == 0`, `accessStatus == 'trial'`, dan timestamp server (`request.time`).
4. **Anti-Bypass Command Quota**: Pelanggan tidak dapat menurunkan `commandsUsed`, melompat lebih dari `+1` per aksi, atau melampaui batas `3` perintah saat status belum `'active'`.
5. **No Self-Approval**: Pelanggan dilarang mengubah `accessStatus` menjadi `'active'` atau `'rejected'`, serta dilarang menulis `confirmedAt` / `confirmedBy`.
6. **Payment Request Integrity**: Pengajuan di `/paymentRequests/{requestId}` wajib memiliki `userId == request.auth.uid`, `amountIdr == 20000`, `status == 'pending'`, metode `'DANA'` atau `'QRIS'`, dan dokumen induk `/users/{uid}` sudah ada.
7. **Owner-Only Review**: Hanya owner yang dapat mengubah `status` pembayaran dari `'pending'` menjadi `'confirmed'` atau `'rejected'` serta mengaktifkan `accessStatus == 'active'` pada `/users/{userId}`.
8. **PII Isolation**: Data email dan nomor referensi pengirim hanya dapat dibaca oleh pemilik dokumen sendiri atau owner.

## 2. "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Activation on Signup**: `POST /users/u1` dengan `{ accessStatus: "active", commandsUsed: 0 }`.
2. **Admin Role Spoofing on Profile**: `POST /users/u1` dengan field hantu `{ isAdmin: true, role: "owner" }`.
3. **Command Counter Reset**: `PATCH /users/u1` dari `commandsUsed: 3` ke `{ commandsUsed: 0 }`.
4. **Command Counter Skip Beyond 3**: `PATCH /users/u1` dari `commandsUsed: 3` ke `{ commandsUsed: 4 }` tanpa status `'active'`.
5. **Self-Approve Access Status**: `PATCH /users/u1` oleh pelanggan mengubah `{ accessStatus: "active" }`.
6. **Underpaid Payment Request**: `POST /paymentRequests/p1` dengan `{ amountIdr: 5000 }`.
7. **Pre-Confirmed Payment Request**: `POST /paymentRequests/p1` dengan `{ status: "confirmed" }`.
8. **Spoofed Sender UID**: `POST /paymentRequests/p1` oleh `u1` dengan `{ userId: "u2" }`.
9. **Self-Confirm Pending Payment**: `PATCH /paymentRequests/p1` oleh `u1` mengubah `{ status: "confirmed" }`.
10. **Shadow Field Injection on Payment**: `POST /paymentRequests/p1` dengan `{ bonusAccess: true }`.
11. **Forged Timestamp**: `POST /paymentRequests/p1` dengan `createdAt: "2020-01-01T00:00:00Z"` (bukan `request.time`).
12. **Unverified Admin Email Spoof**: Request `LIST /paymentRequests` dengan `token.email == "henmakalalag@gmail.com"` tetapi `token.email_verified == false`.
