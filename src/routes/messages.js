const express = require('express');
const messageController = require('../controllers/messageController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

// Create message (with mentions support)
router.post('/', messageController.create);

// Get messages by conversation - RESTful style
router.get('/conversation/:conversationId', messageController.getByConversation);

// Mark messages as read
router.post('/conversation/:conversationId/read', messageController.markAsRead);

// Get message by ID
router.get('/:id', messageController.getById);

// Update message
router.put('/:id', messageController.update);

// Delete message (soft delete)
router.delete('/:id', messageController.delete);

module.exports = router;
