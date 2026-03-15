const express = require('express');
const projectController = require('../controllers/projectController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

router.post('/', projectController.create);
router.get('/', projectController.list);
router.get('/:id', projectController.getById);
router.put('/:id', projectController.update);
router.delete('/:id', projectController.delete);

// Owner
router.post('/:id/set-owner', projectController.setOwner);

// Reminder
router.put('/:id/reminder', projectController.configureReminder);
router.post('/:id/reminder/toggle', projectController.toggleReminder);
router.get('/:id/reminder/logs', projectController.getReminderLogs);

// Members
router.post('/:id/members', projectController.addMember);
router.put('/:id/members/:memberId', projectController.updateMember);
router.delete('/:id/members/:memberId', projectController.removeMember);

module.exports = router;
