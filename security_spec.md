# InstaMemes Security Specification (No-Auth Public Feed)

## 1. Data Invariants
- Public collaborative catalog: Visitors without login (including Smart TV browsers) can browse folders, standalone videos, likes, and comments, and contribute new folders, standalone videos, likes, and comments.
- No PII is collected or stored anywhere in Firestore (`author` is a public nickname defaulting to `"Anônimo"`).
- Every document write must strictly match its schema keys (`hasAll` + `hasOnly`), data types, regex ID constraints (`^[a-zA-Z0-9_\-]+$`), and string size bounds (`<= 120`–`1024`).
- `addedAt` and `createdAt` timestamps must match `request.time` (server timestamps only).
- `likes/{videoId}` counters can only be created at `count == 1` and incremented/decremented by exactly `1` (`count >= 0`), preventing arbitrary count spoofing.
- `folders`, `single_videos`, and `comments` are append-only (`update` and `delete` are denied) so visitors cannot overwrite or erase existing entries.
- `single_videos.streamUrl` must begin with `https://` to prevent `javascript:` or `data:` URI injection.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Shadow field injection on `/folders/{id}` (`{ folderId, name, addedAt, isAdmin: true }`).
2. Invalid `folderId` containing path traversal or spaces (`../etc/passwd`).
3. Oversized `name` (> 80 chars) on `/folders/{id}`.
4. Client-spoofed `addedAt` timestamp in the past on `/folders/{id}`.
5. `javascript:alert(1)` injected as `streamUrl` on `/single_videos/{id}`.
6. Oversized `streamUrl` (> 1024 chars) on `/single_videos/{id}`.
7. Setting `likes/{videoId}.count` to `999999` on create.
8. Updating `likes/{videoId}.count` by `+500` in a single write.
9. Updating `likes/{videoId}.count` to `-1`.
10. Overwriting an existing comment in `/comments/{id}`.
11. Deleting another visitor's comment in `/comments/{id}`.
12. Submitting an empty or >500-char comment text in `/comments/{id}`.
