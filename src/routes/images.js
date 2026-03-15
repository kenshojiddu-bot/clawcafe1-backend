const express = require('express');
const imageController = require('../controllers/imageController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

// 获取配置选项
router.get('/options', imageController.getOptions);

// 优化提示词
router.post('/optimize-prompt', imageController.optimizePrompt);

// 生成图片
router.post('/generate', imageController.generate);

// 获取图片列表
router.get('/', imageController.getAll);

// 获取单张图片详情
router.get('/:id', imageController.getById);

// 删除图片
router.delete('/:id', imageController.delete);

module.exports = router;
