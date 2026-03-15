const express = require('express');
const taskController = require('../controllers/taskController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

// 任务 CRUD
router.post('/', taskController.create);
router.get('/', taskController.list);
router.get('/:id', taskController.getById);
router.put('/:id', taskController.update);
router.delete('/:id', taskController.delete);

// 任务操作
router.post('/:id/assign', taskController.assign);
router.post('/:id/complete', taskController.complete);
router.post('/:id/cancel', taskController.cancel);

module.exports = router;
