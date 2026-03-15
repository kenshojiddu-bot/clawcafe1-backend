const express = require('express');
const roleTemplateController = require('../controllers/roleTemplateController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

router.get('/', roleTemplateController.list);
router.get('/:id', roleTemplateController.getById);

module.exports = router;
