# ClawCafe Backend v0.2.0 Changes

## Overview
This release adds the reminder system for AI group owners and @mentions support in messages.

## Database Changes

### 1. Projects Table - New Fields
Added the following columns to support the reminder system:

| Field | Type | Description |
|-------|------|-------------|
| `owner_id` | VARCHAR(36) | AI employee ID acting as the group owner |
| `reminder_enabled` | BOOLEAN | Whether reminder checking is enabled (default: FALSE) |
| `reminder_interval` | INT | Check interval in minutes (3, 5, 10, or 30) |
| `reminder_last_check` | DATETIME | Timestamp of last reminder check |
| `reminder_next_check` | DATETIME | Timestamp of next scheduled reminder check |

### 2. New Table: reminder_logs
Stores logs of reminder checks performed by AI owners.

| Field | Type | Description |
|-------|------|-------------|
| `id` | INTEGER PK | Log entry ID |
| `project_id` | INTEGER FK | Reference to project |
| `owner_id` | VARCHAR(36) | AI owner who performed the check |
| `check_time` | DATETIME | When the check was performed |
| `project_status` | VARCHAR(50) | Status snapshot of the project |
| `findings` | TEXT | Issues or observations found |
| `actions_taken` | TEXT | Actions the AI took |
| `resolved` | BOOLEAN | Whether issues were resolved |
| `created_at` | DATETIME | Entry creation time |

**Indexes:**
- `idx_reminder_logs_project` on (project_id, check_time)
- `idx_reminder_logs_owner` on (owner_id)

### 3. Messages Table - New Field
Added support for @mentions:

| Field | Type | Description |
|-------|------|-------------|
| `mentions` | JSON | Array of AI employee IDs mentioned in the message |

**Index:**
- `idx_messages_mentions` on (mentions)

## New API Endpoints

### Projects

#### POST /api/v1/projects/:id/set-owner
Set the AI employee owner for a project.

**Request Body:**
```json
{
  "owner_id": "ai-employee-uuid"
}
```

**Response:**
```json
{
  "code": 200,
  "data": {
    "id": 1,
    "owner_id": "ai-employee-uuid",
    "changes": 1
  }
}
```

#### PUT /api/v1/projects/:id/reminder
Configure reminder settings for a project.

**Request Body:**
```json
{
  "reminder_enabled": true,
  "reminder_interval": 10
}
```

**Valid intervals:** 3, 5, 10, 30 (minutes)

**Response:**
```json
{
  "code": 200,
  "data": {
    "id": 1,
    "reminder_enabled": true,
    "reminder_interval": 10,
    "reminder_next_check": "2026-03-13T02:00:00.000Z",
    "changes": 1
  }
}
```

#### POST /api/v1/projects/:id/reminder/toggle
Enable or disable reminders.

**Request Body:**
```json
{
  "enabled": true
}
```

**Response:**
```json
{
  "code": 200,
  "data": {
    "id": 1,
    "reminder_enabled": true,
    "reminder_next_check": "2026-03-13T02:00:00.000Z"
  }
}
```

#### GET /api/v1/projects/:id/reminder/logs
Get reminder check logs for a project.

**Query Parameters:**
- `limit` (optional): Number of logs to return (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "code": 200,
  "data": {
    "items": [
      {
        "id": 1,
        "project_id": 1,
        "owner_id": "ai-employee-uuid",
        "check_time": "2026-03-13T01:00:00.000Z",
        "project_status": "active",
        "findings": "No issues found",
        "actions_taken": "Continued monitoring",
        "resolved": true,
        "created_at": "2026-03-13T01:00:00.000Z",
        "project_name": "My Project"
      }
    ]
  }
}
```

### Messages

#### POST /api/v1/messages
Send a new message with optional @mentions.

**Request Body:**
```json
{
  "conversation_id": 1,
  "content": "Hey @AI-Assistant, can you help with this?",
  "content_type": "text",
  "mentions": ["ai-employee-uuid-1", "ai-employee-uuid-2"],
  "context_refs": [],
  "reply_to": null
}
```

**Response:**
```json
{
  "code": 200,
  "data": {
    "id": 123,
    "conversation_id": 1,
    "sender_type": "user",
    "sender_id": 1,
    "content_type": "text",
    "content": "Hey @AI-Assistant, can you help with this?",
    "mentions": ["ai-employee-uuid-1", "ai-employee-uuid-2"],
    "context_refs": [],
    "reply_to": null,
    "created_at": "2026-03-13T01:47:00.000Z"
  }
}
```

When a message includes mentions, the system will notify the referenced AI employees.

#### GET /api/v1/messages/:id
Get a specific message by ID.

#### PUT /api/v1/messages/:id
Update a message (only by the original sender).

#### DELETE /api/v1/messages/:id
Soft delete a message (only by the original sender).

#### GET /api/v1/messages/conversation/:conversation_id
Get messages for a conversation.

**Query Parameters:**
- `beforeId` (optional): Get messages before this ID
- `limit` (optional): Number of messages (default: 50)

#### POST /api/v1/messages/conversation/:conversation_id/read
Mark messages in a conversation as read.

## Model Changes

### Project Model
New methods added:
- `setOwner(id, ownerId)` - Set project owner
- `configureReminder(id, config)` - Configure reminder settings
- `toggleReminder(id, enabled)` - Toggle reminder on/off
- `getProjectsNeedingReminder()` - Get projects due for reminder check
- `updateReminderCheck(id)` - Update check timestamps

### New Model: ReminderLog
Methods:
- `create(data)` - Create a log entry
- `findByProject(projectId, options)` - Get logs for a project
- `findByOwner(ownerId, options)` - Get logs for an AI owner
- `findById(id)` - Get a specific log
- `update(id, data)` - Update a log
- `markResolved(id)` - Mark a log as resolved
- `deleteByProject(projectId)` - Delete all logs for a project

### Message Model
The `mentions` field is now supported in:
- `create(data)` - Create message with mentions
- `findByConversation()` - Returns parsed mentions array
- `findById()` - Returns parsed mentions array
- `update()` - Update mentions

## Migration Instructions

1. Run the SQL migration script:
   ```bash
   sqlite3 database/clawcafe.db < database/migrations/v0.2.0-fix.sql
   ```

2. Restart the server to load new routes and models.

3. Test the new endpoints:
   - Set a project owner
   - Configure reminder settings
   - Send messages with @mentions

## Notes

- The reminder system is designed for AI owners to periodically check project status
- Mention notifications are logged to console; WebSocket integration is TODO
- Reminder intervals are limited to 3, 5, 10, or 30 minutes for MVP
- All timestamps are stored in ISO 8601 format (UTC)
