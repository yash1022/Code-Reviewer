
import mongoose from "mongoose";

const repositorySchema = new mongoose.Schema(
  {
    // Repository owner in your application
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // GitHub repository identity
    githubRepoId: {
      type: String,
      required: true,
    },

    owner: {
      type: String,
      required: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    defaultBranch: {
      type: String,
      default: "main",
    },

    // RAG indexing metadata
    indexingStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
      ],
      default: "pending",
      index: true,
    },

    // The commit represented by the completed index
    indexedCommitSha: {
      type: String,
      default: null,
    },

    // Progress information
    totalEligibleFiles: {
      type: Number,
      default: 0,
      min: 0,
    },

    processedFiles: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastIndexedAt: {
      type: Date,
      default: null,
    },

    indexingError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// A user should not import the same GitHub repository twice.
repositorySchema.index(
  { userId: 1, githubRepoId: 1 },
  { unique: true }
);

const Repository = mongoose.model(
  "Repository",
  repositorySchema
);

export default Repository;
