const express = require('express');
const conversationController = require('../controllers/conversationController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

router.post('/', conversationController.create);
router.get('/', conversationController.list);
router.get('/:id', conversationController.getById);
router.put('/:id', conversationController.update);
router.delete('/:id', conversationController.delete);

// Participants
router.post('/:id/participants', conversationController.addParticipant);
router.delete('/:id/participants/:participantId', conversationController.removeParticipant);

// Messages - DEPRECATED: These endpoints are kept for backward compatibility
// Please use /api/v1/messages instead for new implementations
router.get('/:id/messages', conversationController.getMessages);
router.post('/:id/messages', conversationController.sendMessage);

module.exports = router;
