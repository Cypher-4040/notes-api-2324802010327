
const express = require('express');
const multer = require('multer');
const mongoose = require('mongoose');

const Note = require('../models/note');
const { bucket } = require('../storage');

const router = express.Router();

// Middleware xác thực JWT
const auth = require('../middleware/auth');

// Upload file: RAM, giới hạn 2 MB
const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1
  },
  fileFilter: (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(new Error('Loại file không được hỗ trợ'));
    }

    cb(null, true);
  }
});

// Kiểm tra MongoDB ID
const validId = (id) => mongoose.isValidObjectId(id);

// Lấy ID người dùng đã xác thực
const getOwner = (req) => req.user.sub;

// Áp dụng xác thực cho tất cả routes
router.use(auth);

// 1. READ - Lấy danh sách ghi chú của người dùng
router.get('/', async (req, res, next) => {
  try {
    const filter = {
      owner: getOwner(req)
    };

    if (req.query.tag) {
      filter.tags = String(req.query.tag);
    }

    const notes = await Note.find(filter)
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(notes);
  } catch (error) {
    next(error);
  }
});

// 2. READ - Lấy một ghi chú
router.get('/:id', async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        error: 'ID ghi chú không hợp lệ'
      });
    }

    const note = await Note.findOne({
      _id: req.params.id,
      owner: getOwner(req)
    });

    if (!note) {
      return res.status(404).json({
        error: 'Không tìm thấy ghi chú'
      });
    }

    res.json(note);
  } catch (error) {
    next(error);
  }
});

// 3. CREATE - Tạo ghi chú
router.post('/', async (req, res, next) => {
  try {
    const { title, content, tags } = req.body ?? {};

    const note = await Note.create({
      title,
      content,
      tags,
      owner: getOwner(req)
    });

    res.status(201).json(note);
  } catch (error) {
    next(error);
  }
});

// 4. UPDATE - Cập nhật ghi chú
router.put('/:id', async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        error: 'ID ghi chú không hợp lệ'
      });
    }

    const { title, content, tags } = req.body ?? {};

    const update = {};

    if (title !== undefined) update.title = title;
    if (content !== undefined) update.content = content;
    if (tags !== undefined) update.tags = tags;

    const note = await Note.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: getOwner(req)
      },
      { $set: update },
      {
        new: true,
        runValidators: true
      }
    );

    if (!note) {
      return res.status(404).json({
        error: 'Không tìm thấy ghi chú'
      });
    }

    res.json(note);
  } catch (error) {
    next(error);
  }
});

// 5. DELETE - Xóa ghi chú
router.delete('/:id', async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        error: 'ID ghi chú không hợp lệ'
      });
    }

    const note = await Note.findOneAndDelete({
      _id: req.params.id,
      owner: getOwner(req)
    });

    if (!note) {
      return res.status(404).json({
        error: 'Không tìm thấy ghi chú'
      });
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

// 6. UPLOAD - Tải tệp đính kèm
router.post(
  '/:id/attachment',
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({
          error: 'ID ghi chú không hợp lệ'
        });
      }

      if (!req.file) {
        return res.status(400).json({
          error: 'Thiếu tệp ở trường "file"'
        });
      }

      // Chỉ cho phép upload vào ghi chú của chính mình
      const note = await Note.findOne({
        _id: req.params.id,
        owner: getOwner(req)
      });

      if (!note) {
        return res.status(404).json({
          error: 'Không tìm thấy ghi chú'
        });
      }

      const safeName = req.file.originalname
        .normalize('NFD')
        .replace(/[^\w.-]/g, '_')
        .slice(-100);

      const path =
        `${note._id}/${Date.now()}-${safeName}`;

      const { error } = await bucket().upload(
        path,
        req.file.buffer,
        {
          contentType: req.file.mimetype,
          upsert: false
        }
      );

      if (error) throw error;

      note.attachmentUrl =
        bucket().getPublicUrl(path).data.publicUrl;

      await note.save();

      res.json(note);
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
