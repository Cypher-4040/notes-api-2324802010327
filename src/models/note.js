
const { Schema, model } = require('mongoose');

const noteSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },

    content: {
      type: String,
      default: '',
      maxlength: [50000, 'Content cannot exceed 50000 characters']
    },

    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) =>
          tags.length <= 20 &&
          tags.every(tag => tag.trim().length > 0 && tag.length <= 50),
        message: 'Tags must contain 1-50 characters and cannot exceed 20 tags'
      }
    },

    attachmentUrl: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (url) => {
          if (!url) return true;

          try {
            const parsed = new URL(url);
            return ['http:', 'https:'].includes(parsed.protocol);
          } catch {
            return false;
          }
        },
        message: 'Attachment URL must be a valid HTTP or HTTPS URL'
      }
    },

    owner: {
      type: String,
      required: [true, 'Owner is required'],
      trim: true,
      index: true
    }
  },
  {
    timestamps: true,
    strict: 'throw'
  }
);

// Indexes
noteSchema.index({ owner: 1, tags: 1 });
noteSchema.index({ owner: 1, createdAt: -1 });

module.exports = model('Note', noteSchema);
