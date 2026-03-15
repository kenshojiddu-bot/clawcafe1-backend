const express = require('express');
const aiEmployeeController = require('../controllers/aiEmployeeController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

router.post('/', aiEmployeeController.create);
router.get('/', aiEmployeeController.list);
router.get('/:id', aiEmployeeController.getById);
router.put('/:id', aiEmployeeController.update);
router.delete('/:id', aiEmployeeController.delete);

module.exports = router;
